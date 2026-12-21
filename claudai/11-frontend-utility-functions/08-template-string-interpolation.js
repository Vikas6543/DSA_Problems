/**
 * ==========================================================================
 * Frontend Utility Functions | Q08: Template string interpolation — render("Hi {{user.name}}", data)
 * Difficulty: Intermediate
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `render(template, data)` that replaces every `{{ path }}`
 *    placeholder with the value found at that path in `data`.
 *      - Paths can be nested: user.name, items.0.title, items[0].title
 *      - Spaces inside braces are allowed: {{  user.name  }}
 *      - Missing values (undefined/null) render as '' (empty string)
 *      - 0 and false are REAL values and must render as '0' / 'false'
 *      - Optional: HTML-escape values so user data can't inject markup
 *
 *    Examples:
 *      render('Hi {{user.name}}!', { user: { name: 'Vikas' } })   -> 'Hi Vikas!'
 *      render('{{a}} + {{ b }} = {{c}}', { a: 1, b: 2, c: 3 })    -> '1 + 2 = 3'
 *      render('Hello {{user.age}}', { user: {} })                 -> 'Hello '
 *      render('Count: {{n}}', { n: 0 })                           -> 'Count: 0'
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: two sub-problems:
 *        (1) FIND placeholders in the string,
 *        (2) RESOLVE a dotted path against an object (the classic `get`).
 *      Ask: "Missing key -> '' or keep '{{x}}' or throw?", "Escape HTML?",
 *      "Support expressions like {{a + b}}?" (usually NO — never use eval).
 *    - Identifying the expected output: a new string; template unchanged.
 *    - Thinking about a solution: simplest is a loop over data keys with
 *      replaceAll — but it can't do nested paths. Better: ONE regex pass with
 *      String.prototype.replace and a callback that resolves each path.
 *    - Edge cases: missing key, null in the middle of a path (a.b.c where b
 *      is null), 0/false/'' values, objects as values ('[object Object]'),
 *      unclosed '{{name', literal braces the user wants to keep, values that
 *      themselves contain '{{x}}' (must NOT be re-rendered), HTML in values.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (loop over keys + replaceAll)
// ==========================================================================
/*
 * Logic: for every top-level key in data, replaceAll('{{key}}', value).
 *
 * Problems:
 *   - No nested paths ({{user.name}} never matches).
 *   - Spaces inside braces ({{ a }}) don't match.
 *   - Placeholders for missing keys are left in the output.
 *   - Re-rendering bug: if a value contains '{{b}}', a LATER iteration
 *     replaces it too (data injecting into the template).
 *
 * Dry run: render('{{a}}-{{b}}', { a: 'x', b: 'y' })
 *   key a -> 'x-{{b}}'
 *   key b -> 'x-y'
 *
 * Time: O(k * n), k = number of keys, n = template length (one scan per key).
 * Space: O(n) — a new string per replace.
 */
function renderBrute(template, data) {
  let out = template;
  for (const key of Object.keys(data)) {
    out = out.split(`{{${key}}}`).join(String(data[key]));
  }
  return out;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (single regex pass + path resolver)
// ==========================================================================
/*
 * Logic:
 *   1. Regex /\{\{\s*([^{}]+?)\s*\}\}/g finds each placeholder and captures
 *      the trimmed path (non-greedy, no braces inside).
 *   2. getPath(obj, 'items[0].title'):
 *        normalise brackets -> 'items.0.title', split('.'),
 *        walk; stop early (return undefined) if we hit null/undefined.
 *   3. Replacement: undefined/null -> '' ; otherwise String(value),
 *      optionally HTML-escaped.
 *   Because replace() scans the ORIGINAL template once, a value containing
 *   '{{x}}' is inserted as plain text and never processed again.
 *
 * Dry run: render('Hi {{ user.name }}, you have {{count}} msgs', data)
 *   data = { user: { name: 'Vikas' }, count: 0 }
 *   | match           | path       | value   | output piece |
 *   |-----------------|------------|---------|--------------|
 *   | '{{ user.name }}' | 'user.name' | 'Vikas' | 'Vikas'    |
 *   | '{{count}}'     | 'count'    | 0       | '0'  (0 is NOT missing) |
 *   result -> 'Hi Vikas, you have 0 msgs'
 *
 * Time: O(n + p*d): n = template length (one regex scan), p = number of
 *   placeholders, d = path depth. In plain English: we read the template
 *   once, and each placeholder costs a few property lookups.
 * Space: O(n) for the output string.
 * WHY it is better: one pass, nested paths, no double-rendering, and a
 *   clear rule for missing vs falsy values (check == null, not falsy).
 */
const PLACEHOLDER = /\{\{\s*([^{}]+?)\s*\}\}/g;

function getPath(obj, path) {
  const keys = path.replace(/\[(\w+)\]/g, '.$1').split('.').filter(Boolean);
  let current = obj;
  for (const key of keys) {
    if (current == null) return undefined; // null or undefined in the middle
    current = current[key];
  }
  return current;
}

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

function render(template, data, { escape = false } = {}) {
  return template.replace(PLACEHOLDER, (_match, path) => {
    const value = getPath(data, path);
    if (value == null) return ''; // missing -> empty (0/false are kept)
    return escape ? escapeHtml(value) : String(value);
  });
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Configurable missing-key behaviour + escaped literal braces.
 *     '\{{name}}' renders as literal '{{name}}'. onMissing: 'empty' | 'keep' | 'throw'.
 *     Pros: production-friendly (catches typos in i18n strings).
 *     Cons: more options to explain.
 */
function renderStrict(template, data, { onMissing = 'empty' } = {}) {
  return template.replace(/(\\)?\{\{\s*([^{}]+?)\s*\}\}/g, (match, escaped, path) => {
    if (escaped) return match.slice(1); // drop the backslash, keep braces
    const value = getPath(data, path);
    if (value != null) return String(value);
    if (onMissing === 'keep') return match;
    if (onMissing === 'throw') throw new Error(`Missing value for "${path}"`);
    return '';
  });
}

/*
 * (b) Manual scanner with indexOf (no regex).
 *     Pros: shows you understand parsing; easy to extend (e.g. {{#if}}).
 *     Cons: more code, easy to get off-by-one errors.
 */
function renderScanner(template, data) {
  let out = '';
  let i = 0;
  while (i < template.length) {
    const start = template.indexOf('{{', i);
    if (start === -1) break;
    const end = template.indexOf('}}', start + 2);
    if (end === -1) break; // unclosed: leave the rest as plain text
    out += template.slice(i, start);
    const value = getPath(data, template.slice(start + 2, end).trim());
    out += value == null ? '' : String(value);
    i = end + 2;
  }
  return out + template.slice(i);
}

/*
 * (c) new Function / eval with template literals: `new Function('d', 'return `' + tpl + '`')`.
 *     DON'T: it executes arbitrary code from the template (XSS / injection),
 *     and breaks under strict CSP. Mention it only to reject it.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 — one replace() with a callback + a small getPath helper.
 *   Then add the missing-key option (renderStrict) if they ask "what about typos?".
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. How do you prevent XSS when the result goes into innerHTML?
 *     A: Escape & < > " ' in VALUES (not in the template). Or use textContent.
 *        React escapes by default; dangerouslySetInnerHTML does not.
 * Q2. Support default values: {{ user.name | "Guest" }}?
 *     A: Split the captured text on '|', resolve the left, fall back to the
 *        right (strip quotes).
 * Q3. Support filters: {{ name | upper }}?
 *     A: Keep a filters map { upper: s => s.toUpperCase() }, apply in order.
 * Q4. Template rendered thousands of times — how to speed it up?
 *     A: "Compile" once: split the template into static parts + paths
 *        (an array), then rendering is just a join — no regex per render.
 * Q5. Where is this used in real frontend work?
 *     A: i18n messages ("Hello {{name}}"), email templates, CMS content,
 *        Mustache/Handlebars, i18next interpolation.
 * Q6. Why `value == null` instead of `!value`?
 *     A: `!value` treats 0, false and '' as missing — "Count: 0" becomes "Count: ".
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using `!value` for missing -> 0 and false disappear.
 * 2. Greedy regex /\{\{(.*)\}\}/ -> 'a {{x}} b {{y}}' captures 'x}} b {{y'.
 * 3. Forgetting the 'g' flag -> only the first placeholder is replaced.
 * 4. Looping replaceAll over data keys -> values containing '{{...}}' get
 *    rendered again (template injection) and nested paths never work.
 * 5. getPath crashing with "Cannot read properties of undefined" because it
 *    doesn't stop when the middle of the path is null/undefined.
 * 6. Using eval/new Function for "convenience" -> code injection.
 * 7. Escaping the whole output instead of only the values -> your own
 *    template markup gets escaped too.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const data = {
  user: { name: 'Vikas', address: null },
  count: 0,
  active: false,
  items: [{ title: 'First' }, { title: 'Second' }],
  html: '<b>"hi"</b>',
  tricky: '{{count}}',
};

console.log('--- Approach 1: brute (limited) ---');
check('brute flat keys', renderBrute('{{a}}-{{b}}', { a: 'x', b: 'y' }), 'x-y');
check('brute: nested path not supported', renderBrute('Hi {{user.name}}', data), 'Hi {{user.name}}');
check('brute: value re-rendered (bug)', renderBrute('{{a}}', { a: '{{b}}', b: 'oops' }), 'oops');

console.log('--- Approach 2: render ---');
check('nested path', render('Hi {{user.name}}!', data), 'Hi Vikas!');
check('spaces in braces', render('{{a}} + {{ b }} = {{  c  }}', { a: 1, b: 2, c: 3 }), '1 + 2 = 3');
check('missing key -> empty', render('Hello {{user.age}}', data), 'Hello ');
check('null in middle of path', render('[{{user.address.city}}]', data), '[]');
check('0 and false kept', render('{{count}} {{active}}', data), '0 false');
check('array index: dot and brackets', render('{{items.0.title}} / {{items[1].title}}', data), 'First / Second');
check('value with braces not re-rendered', render('{{tricky}}', data), '{{count}}');
check('escape html', render('<p>{{html}}</p>', data, { escape: true }), '<p>&lt;b&gt;&quot;hi&quot;&lt;/b&gt;</p>');
check('no placeholders', render('plain text', data), 'plain text');
check('unclosed braces left alone', render('Hi {{user.name', data), 'Hi {{user.name');
check('template not mutated (strings are immutable)', render('{{count}}', { count: 5 }), '5');

console.log('--- Approach 3: alternatives ---');
check('strict: keep missing', renderStrict('Hi {{nope}}', data, { onMissing: 'keep' }), 'Hi {{nope}}');
check('strict: escaped literal braces', renderStrict('Use \\{{name}} syntax, {{user.name}}', data), 'Use {{name}} syntax, Vikas');
let threw = false;
try { renderStrict('{{nope}}', data, { onMissing: 'throw' }); } catch (e) { threw = e.message === 'Missing value for "nope"'; }
check('strict: throw on missing', threw, true);
check('scanner nested', renderScanner('Hi {{ user.name }}, {{count}}', data), 'Hi Vikas, 0');
check('scanner unclosed', renderScanner('A {{x', { x: 1 }), 'A {{x');
