/**
 * Regenerates ../README.md from the question files' headers.
 *
 *   node _meta/build-readme.js      (run from the claudai folder)
 *
 * Every question file starts with a header like:
 *   * Strings | Q01: Reverse a String
 *   * Difficulty: Beginner
 *   * Interview Importance: Frequently Asked
 *
 * Ticked checkboxes ("- [x]") already in README.md are kept: question items are
 * matched by file path, checklist items by their text. So it is safe to re-run
 * after adding new questions.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const readmePath = path.join(root, 'README.md');

// ---------------------------------------------------------------------------
// Static content
// ---------------------------------------------------------------------------
const TOPICS = {
  '01-js-fundamentals': 'Scope, hoisting, coercion, references, cloning, equality',
  '02-logic-building-basics': 'Warm-up number problems that build loop and math intuition',
  '03-strings': 'The most common first-round problems',
  '04-arrays': 'Core array manipulation plus classic array algorithms',
  '05-objects-and-array-methods': 'map/filter/reduce, nested objects, data transformation',
  '06-closures-scope-this-currying': 'Closures, `this`, memoize, once, curry, compose',
  '07-prototypes-and-classes': 'Prototype chain, inheritance, `new`, `instanceof`',
  '08-polyfills': 'Array, function and object polyfills (map, reduce, bind, ...)',
  '09-async-javascript': 'Event loop, promises, async/await, retries, concurrency',
  '10-promise-polyfills': 'Promise.all / allSettled / race / any / finally and a custom Promise',
  '11-frontend-utility-functions': 'Debounce, throttle, event emitter, LRU cache, helpers',
  '12-dom-and-browser': 'Events, delegation, DOM traversal, storage, observers',
  '13-design-patterns': 'Singleton, observer, middleware, mini Redux',
  '14-recursion': 'Recursion and backtracking basics',
  '15-searching-and-sorting': 'Binary search variants and the classic sorts',
  '16-dsa-patterns-hashing-two-pointers-sliding-window': 'The three patterns behind most array/string questions',
  '17-stack-and-queue': 'Stack/queue problems, monotonic stack, undo/redo',
  '18-linked-list': 'Pointer manipulation essentials',
  '19-trees': 'DFS/BFS, BST, and nested-JSON trees (comments, menus)',
  '20-dynamic-programming-basics': 'Recursion -> memo -> tabulation on classic problems',
  '21-machine-coding': 'Vanilla-JS UI components built like a real interview round',
};

const PHASES = [
  ['Phase 1 — Foundations', 'Weeks 1–2', ['01', '02', '03', '04'],
    'Get fast and accurate with loops, strings and arrays. Most first rounds start here.'],
  ['Phase 2 — Core JavaScript', 'Weeks 3–4', ['05', '06', '07'],
    'The "do you really know JavaScript" questions: closures, `this`, prototypes, data transformation.'],
  ['Phase 3 — Async and polyfills', 'Weeks 5–6', ['08', '09', '10', '11'],
    'The most frontend-specific round: event loop, promises, polyfills, debounce/throttle.'],
  ['Phase 4 — Browser and architecture', 'Week 7', ['12', '13'],
    'DOM events, browser APIs, and the patterns behind libraries you already use.'],
  ['Phase 5 — DSA patterns', 'Weeks 8–10', ['14', '15', '16', '17', '18', '19', '20'],
    'Just enough DSA for a 3–5 YOE frontend role: recognise the pattern, then apply it.'],
  ['Phase 6 — Machine coding', 'Weeks 11–12', ['21'],
    'Timed UI builds. Do each one in 60–90 minutes without looking at the solution first.'],
];

const READINESS = {
  'JavaScript fundamentals': [
    'I can predict the output of scope, hoisting and TDZ snippets and explain why',
    'I can explain `==` vs `===` and common coercion results',
    'I can write a deep clone and a deep equal from scratch',
    'I can explain closures with a real use case (counter, memoize, once)',
    'I can apply the 4 `this` binding rules plus arrow functions to any snippet',
    'I can explain the prototype chain and implement `new` and `instanceof`',
  ],
  'Async JavaScript': [
    'I can order the logs of any setTimeout / Promise / async-await snippet',
    'I can implement Promise.all, allSettled, race and any',
    'I can write retry-with-backoff and a concurrency-limited task runner',
    'I can explain sequential vs parallel awaits and when to use each',
  ],
  'Polyfills and utilities': [
    'I can write map, filter, reduce and flat polyfills with correct edge cases',
    'I can write call, apply and bind polyfills',
    'I can write debounce and throttle, and explain the difference with a real example',
    'I can build an event emitter and an LRU cache',
  ],
  'Browser and machine coding': [
    'I can explain bubbling, capturing and event delegation',
    'I can build a todo list, autocomplete and nested checkboxes in vanilla JS within 60–90 minutes',
    'I think about accessibility (keyboard, ARIA) and performance in UI rounds',
  ],
  'DSA': [
    'I can recognise when to use a hash map, two pointers or a sliding window',
    'I can write binary search without off-by-one bugs',
    'I can do DFS and BFS on a tree and on nested JSON',
    'I can state time and space complexity for every solution I write',
  ],
  'Interview communication': [
    'I clarify requirements and edge cases before coding',
    'I say the brute force first, then optimise out loud',
    'I dry-run my code on an example before saying "done"',
    'I can answer the follow-up questions listed in each file',
  ],
};

// ---------------------------------------------------------------------------
// Read the question files
// ---------------------------------------------------------------------------
const folders = fs
  .readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory() && /^\d{2}-/.test(d.name))
  .map((d) => d.name)
  .sort();

const topics = folders.map((folder) => {
  const files = fs
    .readdirSync(path.join(root, folder))
    .filter((f) => /^\d{2}-.*\.js$/.test(f))
    .sort();
  const questions = files.map((file) => {
    const head = fs.readFileSync(path.join(root, folder, file), 'utf8').slice(0, 1500);
    const title = (head.match(/\|\s*Q\d+\s*:\s*(.+)/) || [])[1];
    const difficulty = (head.match(/Difficulty:\s*(Beginner|Intermediate|Advanced)/) || [])[1];
    const importance = (head.match(/Importance:\s*(Frequently Asked|Moderately Asked|Less Common)/) || [])[1];
    if (!title || !difficulty || !importance) {
      throw new Error(`Header missing title/difficulty/importance in ${folder}/${file}`);
    }
    return { folder, file, num: file.slice(0, 2), title: title.trim(), difficulty, importance };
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
  const link = m[1].match(/\]\(([^)]+\.js)\)/);
  if (link) tickedPaths.add(link[1]);
  else tickedText.add(m[1].trim());
}
const box = (done) => (done ? '[x]' : '[ ]');

// ---------------------------------------------------------------------------
// Build markdown
// ---------------------------------------------------------------------------
const count = (list, key, value) => list.filter((q) => q[key] === value).length;
const anchor = (folder) => '#' + folder.toLowerCase();
const out = [];
const p = (s = '') => out.push(s);

p('# JavaScript Interview Preparation');
p();
p('A structured path from beginner to advanced JavaScript coding interviews, aimed at frontend developers with 3–5 years of experience.');
p();
p(`**${all.length} questions** across **${topics.length} topics**. Each question is its own runnable \`.js\` file containing:`);
p();
p('1. Problem statement, with examples and constraints, plus mentor notes on how to think about it');
p('2. Approach 1: brute force, with a dry run and complexity');
p('3. Approach 2: optimized, explaining why it is faster');
p('4. Approach 3: meaningful alternatives, and which one to use in an interview');
p('5. Interview follow-up questions');
p('6. Common mistakes');
p('7. Tests you can run');
p();
p('## How to use this repo');
p();
p('```bash');
p('node 03-strings/01-reverse-a-string.js   # run one question (prints PASS/FAIL)');
p('node run-all.js                          # run every question');
p('node run-all.js 09-async                 # run one topic');
p('node _meta/build-readme.js               # refresh this README (keeps your ticks)');
p('```');
p();
p('**For each question:**');
p();
p('1. Read only the problem statement. Close the file.');
p('2. Spend 15–20 minutes solving it yourself in a scratch file, brute force first.');
p('3. Read the approaches. Compare them with yours: what did you miss?');
p('4. Type the optimized solution from memory, then run it.');
p('5. Answer the follow-up questions out loud.');
p('6. Tick the checkbox below. Re-solve it from scratch 3 days later.');
p();
p('Do the **Frequently Asked** questions in every topic first, then come back for the rest.');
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
    p(`- [\`${t.folder}\`](${anchor(t.folder)}): ${TOPICS[t.folder] || ''} (${t.questions.length})`);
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

const done = all.filter((q) => tickedPaths.has(`${q.folder}/${q.file}`)).length;
p('## Progress tracker');
p();
p(`**Completed: ${done} / ${all.length}.** Tick a box when you can solve the question from scratch. The count updates when you run \`node _meta/build-readme.js\`.`);
p();
for (const t of topics) {
  const tDone = t.questions.filter((q) => tickedPaths.has(`${q.folder}/${q.file}`)).length;
  p(`### ${t.folder}`);
  p();
  p(`${TOPICS[t.folder] || ''}. ${tDone} / ${t.questions.length} done.`);
  p();
  for (const q of t.questions) {
    const rel = `${q.folder}/${q.file}`;
    p(`- ${box(tickedPaths.has(rel))} [Q${q.num}: ${q.title}](${rel}) · ${q.difficulty} · ${q.importance}`);
  }
  p();
}

p('## Daily practice schedule');
p();
p('This plan takes about 2 hours on weekdays and covers the repo in about 12 weeks, plus a 2-week revision buffer.');
p();
p('| Time | Activity |');
p('|---|---|');
p("| 15 min | **Revise.** Re-solve one question from 3 days ago without looking. |");
p('| 60 min | **Learn.** Do 2 new questions using the 6-step method above. |');
p('| 30 min | **Explain.** Pick one question and explain it out loud as if to an interviewer: clarify, brute force, optimize, complexity, follow-ups. |');
p('| 15 min | **Track.** Tick finished boxes and note any weak concepts. |');
p();
p('**Weekends (2–3 hours):**');
p();
p('- Saturday: one machine-coding problem, timed (60–90 min), then compare with the file.');
p("- Sunday: a mock round with 2 random questions from completed topics in 45 minutes total, then review the week's mistakes.");
p();
p("**Short on time (2–3 weeks)?** Do only the **Frequently Asked** questions, in topic order, 4–5 a day.");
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
