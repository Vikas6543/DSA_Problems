/**
 * Regenerates README.md from the question files' headers.
 *
 *   npm run readme
 *
 * Reads src/NN-topic/NN-question.(jsx|tsx|md):
 *   .jsx/.tsx header comment:  "* Hooks | Q01: Title", "* Difficulty: X", "* Interview Importance: Y"
 *   .md header:                "# Hooks | Q01: Title", "**Difficulty:** X", "**Interview Importance:** Y"
 *
 * Ticked checkboxes ("- [x]") in the existing README are kept: questions are
 * matched by file path, checklist items by their text.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');
const readmePath = path.join(root, 'README.md');

// ---------------------------------------------------------------------------
// Static content
// ---------------------------------------------------------------------------
const TOPICS = {
  '01-react-fundamentals': 'JSX, components, props, events, lists and keys, forms',
  '02-state-and-rendering': 'State snapshots, immutability, re-renders, batching, reconciliation',
  '03-hooks': 'Every built-in hook, its pitfalls, and how hooks work internally',
  '04-custom-hooks': 'The custom hooks interviewers ask you to write',
  '05-advanced-patterns': 'HOCs, render props, compound components, portals, error boundaries, Suspense',
  '06-performance': 'Diagnosing and fixing re-renders, context splitting, virtualization',
  '07-state-management': 'Context + reducer, Redux Toolkit, a mini Zustand, TanStack Query',
  '08-react-19-features': 'Actions, useActionState, useOptimistic, use(), React Compiler',
  '09-routing': 'React Router essentials and a router built from scratch',
  '10-testing': 'React Testing Library, async tests, testing hooks, test strategy',
  '11-typescript-with-react': 'Typing props, hooks, events, generic components, unions',
  '12-machine-coding': 'Timed React UI builds, as in a real interview round',
  '13-nextjs': 'App Router, Server Components, data fetching and caching, rendering strategies',
  '14-interview-theory': 'Rapid-fire Q&A, debugging scenarios, frontend system design',
};

const PHASES = [
  ['Phase 1 — React foundations', 'Weeks 1–2', ['01', '02'],
    'How React renders, what state really is, and why components re-render.'],
  ['Phase 2 — Hooks', 'Weeks 3–4', ['03', '04'],
    'The most-asked area. Know every built-in hook and be able to write custom hooks live.'],
  ['Phase 3 — Patterns, performance and state', 'Weeks 5–6', ['05', '06', '07'],
    'What separates a 4-year developer from a junior: reusable component APIs, profiling, choosing state tools.'],
  ['Phase 4 — Modern React and the ecosystem', 'Weeks 7–8', ['08', '09', '10', '11'],
    'React 19, routing, testing and TypeScript: the daily-work questions.'],
  ['Phase 5 — Machine coding', 'Weeks 9–10', ['12'],
    'Build each one in 60–90 minutes before reading the solution.'],
  ['Phase 6 — Next.js', 'Week 11', ['13'],
    'Rendering strategies, Server vs Client Components, caching. Asked whenever Next.js is on your CV.'],
  ['Phase 7 — Interview theory and revision', 'Week 12', ['14'],
    'Rapid-fire revision, debugging scenarios and system design basics.'],
];

const READINESS = {
  'React core': [
    'I can explain the virtual DOM, reconciliation and why keys matter',
    'I can predict the result of batched and functional state updates',
    'I can list exactly what causes a component to re-render',
    'I avoid redundant state and derive values during render',
  ],
  'Hooks': [
    'I can explain useEffect timing, cleanup, and why it runs twice in StrictMode',
    'I can fix stale closures and fetch race conditions in effects',
    'I know when useMemo, useCallback and React.memo help and when they are pointless',
    'I can write useFetch, useDebounce, useLocalStorage and useClickOutside from scratch',
    'I can explain the rules of hooks and how React stores hook state',
  ],
  'Architecture and performance': [
    'I can build compound components and explain HOC vs render props vs hooks',
    'I can use error boundaries, Suspense and lazy loading correctly',
    'I can profile a slow screen and fix it (colocation, memo, context splitting, virtualization)',
    'I can choose between context, Redux Toolkit, Zustand and TanStack Query and justify it',
  ],
  'Next.js': [
    'I can compare CSR, SSR, SSG, ISR and streaming, and pick one for a given page',
    'I can explain the Server vs Client Component boundary and what can cross it',
    'I can explain Next.js caching and revalidation for the version I use',
    'I can debug a hydration mismatch',
  ],
  'Machine coding': [
    'I can build an autocomplete, modal, data table and infinite scroll in 60–90 minutes',
    'My components are accessible (labels, roles, keyboard support, focus management)',
    'I clarify requirements and sketch the component tree and state before coding',
  ],
  'Testing and TypeScript': [
    'I can test components with React Testing Library using role-based queries',
    'I can type props, hooks, events and generic components without `any`',
  ],
};

// ---------------------------------------------------------------------------
// Read the question files
// ---------------------------------------------------------------------------
function parseHeader(text, file) {
  const head = text.slice(0, 2500);
  const title = (head.match(/\|\s*Q\d+\s*:\s*(.+)/) || [])[1];
  const difficulty = (head.match(/Difficulty:\**\s*(Beginner|Intermediate|Advanced)/) || [])[1];
  const importance = (head.match(/Importance:\**\s*(Frequently Asked|Moderately Asked|Less Common)/) || [])[1];
  if (!title || !difficulty || !importance) {
    throw new Error(`Header missing title/difficulty/importance in ${file}`);
  }
  return { title: title.trim(), difficulty, importance };
}

const folders = fs
  .readdirSync(srcDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && /^\d{2}-/.test(d.name))
  .map((d) => d.name)
  .sort();

const topics = folders.map((folder) => {
  const files = fs
    .readdirSync(path.join(srcDir, folder))
    .filter((f) => /^\d{2}-.*\.(jsx|tsx|md)$/.test(f) && !/\.test\./.test(f))
    .sort();
  const questions = files.map((file) => {
    const rel = `src/${folder}/${file}`;
    const text = fs.readFileSync(path.join(srcDir, folder, file), 'utf8');
    const kind = file.endsWith('.md') ? 'read' : 'demo';
    return { rel, num: file.slice(0, 2), kind, ...parseHeader(text, rel) };
  });
  return { folder, questions };
});

const all = topics.flatMap((t) => t.questions);

// ---------------------------------------------------------------------------
// Keep existing ticks
// ---------------------------------------------------------------------------
const existing = fs.existsSync(readmePath) ? fs.readFileSync(readmePath, 'utf8') : '';
const tickedPaths = new Set();
const tickedText = new Set();
for (const line of existing.split('\n')) {
  const m = line.match(/^\s*- \[[xX]\]\s*(.*)$/);
  if (!m) continue;
  const link = m[1].match(/\]\((src\/[^)]+)\)/);
  if (link) tickedPaths.add(link[1]);
  else tickedText.add(m[1].trim());
}
const box = (done) => (done ? '[x]' : '[ ]');

// ---------------------------------------------------------------------------
// Build markdown
// ---------------------------------------------------------------------------
const count = (list, key, value) => list.filter((q) => q[key] === value).length;
const out = [];
const p = (s = '') => out.push(s);

p('# React & Next.js Interview Preparation');
p();
p('A structured path from React basics to advanced React, Next.js and machine-coding rounds, aimed at frontend developers with 3–5 years of experience. It continues the vanilla-JS repo in [`../claudai`](../claudai/README.md).');
p();
p(`**${all.length} questions** across **${topics.length} topics**: **${count(all, 'kind', 'demo')}** runnable demos with tests and **${count(all, 'kind', 'read')}** theory notes.`);
p();
p('Each **demo** question is a `.jsx`/`.tsx` file containing:');
p();
p('1. Problem statement, plus mentor notes on how to think about it');
p('2. Approach 1: the naive or buggy version, with its problem visible in the demo');
p('3. Approach 2: the correct or optimized version, and why it works');
p('4. Approach 3: alternatives, and which to use in an interview');
p('5. Follow-up questions');
p('6. Common mistakes');
p('7. A live demo and a sibling `.test.jsx` file');
p();
p('Each **theory** note (`.md`) has a 30-second answer, a deep explanation with code, trade-offs, follow-ups, common mistakes and practice tasks.');
p();
p('## How to use this repo');
p();
p('```bash');
p('npm install          # first time only');
p('npm run dev          # open the gallery: every question, demos running live');
p('npm test             # run every test');
p('npx vitest run src/03-hooks       # test one topic');
p('npm run readme       # refresh this README (keeps your ticks)');
p('```');
p();
p('**For each question:**');
p();
p('1. Read the problem statement and mentor notes. Close the file.');
p('2. Build it yourself in a scratch component, or answer out loud for theory notes. Spend 15–25 minutes.');
p('3. Open the demo in the gallery and compare Approach 1 with Approach 2. Make sure you can explain the bug.');
p('4. Read the approaches, follow-ups and common mistakes.');
p('5. Read the test file. Could you have written those tests?');
p('6. Tick the box below. Rebuild it from scratch 3 days later.');
p();
p('Do the **Frequently Asked** questions in every topic first.');
p();

p('## Learning roadmap');
p();
for (const [name, when, nums, why] of PHASES) {
  const phaseTopics = topics.filter((t) => nums.includes(t.folder.slice(0, 2)));
  const n = phaseTopics.reduce((s, t) => s + t.questions.length, 0);
  p(`### ${name} (${when}, ${n} questions)`);
  p();
  p(why);
  p();
  for (const t of phaseTopics) {
    p(`- [\`${t.folder}\`](#${t.folder}): ${TOPICS[t.folder] || ''} (${t.questions.length})`);
  }
  p();
}

p('## Difficulty distribution');
p();
p('| Topic | Beginner | Intermediate | Advanced | Frequently Asked | Total |');
p('|---|---:|---:|---:|---:|---:|');
for (const t of topics) {
  const q = t.questions;
  p(`| ${t.folder} | ${count(q, 'difficulty', 'Beginner')} | ${count(q, 'difficulty', 'Intermediate')} | ${count(q, 'difficulty', 'Advanced')} | ${count(q, 'importance', 'Frequently Asked')} | ${q.length} |`);
}
p(`| **Total** | **${count(all, 'difficulty', 'Beginner')}** | **${count(all, 'difficulty', 'Intermediate')}** | **${count(all, 'difficulty', 'Advanced')}** | **${count(all, 'importance', 'Frequently Asked')}** | **${all.length}** |`);
p();
p(`By interview importance: **${count(all, 'importance', 'Frequently Asked')}** Frequently Asked, **${count(all, 'importance', 'Moderately Asked')}** Moderately Asked, **${count(all, 'importance', 'Less Common')}** Less Common.`);
p();

const done = all.filter((q) => tickedPaths.has(q.rel)).length;
p('## Progress tracker');
p();
p(`**Completed: ${done} / ${all.length}.** Tick a box when you can do the question from scratch. The count updates when you run \`npm run readme\`. A 📖 marks a theory note; everything else has a live demo.`);
p();
for (const t of topics) {
  const tDone = t.questions.filter((q) => tickedPaths.has(q.rel)).length;
  p(`### ${t.folder}`);
  p();
  p(`${TOPICS[t.folder] || ''}. ${tDone} / ${t.questions.length} done.`);
  p();
  for (const q of t.questions) {
    const icon = q.kind === 'read' ? ' 📖' : '';
    p(`- ${box(tickedPaths.has(q.rel))} [Q${q.num}: ${q.title}](${q.rel})${icon} · ${q.difficulty} · ${q.importance}`);
  }
  p();
}

p('## Daily practice schedule');
p();
p('This plan takes about 2 hours on weekdays and covers the repo in about 12 weeks. You can run it alongside the JS repo: alternate days, or do 1 hour of each.');
p();
p('| Time | Activity |');
p('|---|---|');
p('| 15 min | **Revise.** Rebuild one demo from 3 days ago without looking, or answer one theory note out loud. |');
p('| 60 min | **Learn.** Do 2 new questions using the 6-step method above. |');
p('| 30 min | **Explain.** Explain one question as if to an interviewer, including the bug in Approach 1 and the follow-ups. |');
p('| 15 min | **Track.** Tick the boxes and note weak spots. |');
p();
p('**Weekends (2–3 hours):**');
p();
p('- Saturday: one machine-coding problem, timed (60–90 min), then compare with the file.');
p('- Sunday: a mock round with 10 rapid-fire questions from `14-interview-theory` plus one debugging scenario, then review the week.');
p();
p('**Short on time (2–3 weeks)?** Do only the **Frequently Asked** questions, in topic order, 4–5 a day.');
p();

p('## Interview readiness checklist');
p();
for (const [section, items] of Object.entries(READINESS)) {
  p(`### ${section}`);
  p();
  for (const item of items) p(`- ${box(tickedText.has(item))} ${item}`);
  p();
}

fs.writeFileSync(readmePath, out.join('\n'));
console.log(`README.md written: ${all.length} questions in ${topics.length} topics, ${done} ticked.`);
