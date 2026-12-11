/**
 * ==========================================================================
 * Frontend Utility Functions | Q06: classNames() utility (like the `classnames` / `clsx` packages)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `classNames(...args)` that builds a CSS class string from
 *    mixed inputs:
 *      - strings / numbers  -> included as-is (if truthy)
 *      - objects            -> keys whose values are truthy
 *      - arrays             -> flattened recursively with the same rules
 *      - falsy values (false, null, undefined, 0, '') -> ignored
 *
 *    Examples:
 *      classNames('btn', 'btn-primary')                     -> 'btn btn-primary'
 *      classNames('btn', { active: true, disabled: false }) -> 'btn active'
 *      classNames('a', ['b', { c: true, d: null }], [['e']]) -> 'a b c e'
 *      classNames(null, false, undefined, 0, '')            -> ''
 *
 *    Real use (React): className={classNames('btn', { 'btn--active': isActive })}
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: walk every argument, decide by TYPE.
 *      Ask: "Should duplicates be removed?", "Numbers allowed?" (classnames:
 *      yes, except 0), "Nested arrays?" (yes, any depth), "Functions?" (ignore).
 *    - Identifying the expected output: one space-separated string, no
 *      leading/trailing/double spaces.
 *    - Thinking about a solution: collect parts in an array, join(' ').
 *      Arrays -> recursion. Objects -> loop over OWN keys.
 *    - Edge cases: empty call, all falsy, nested arrays, objects with
 *      inherited keys (use own keys only), whitespace inside strings,
 *      duplicates, object with toString (classnames supports custom
 *      toString — mention only).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (strings + flat objects only, string concatenation)
// ==========================================================================
/*
 * Logic: concatenate with spaces; handle string and object only.
 * Problems: no arrays, numbers dropped, leading/trailing spaces need trim,
 * `for...in` includes inherited enumerable keys.
 *
 * Dry run: ('btn', { active: true, disabled: false })
 *   result = '' -> ' btn' -> ' btn active' -> trim -> 'btn active'
 *
 * Time: O(total keys) but string concatenation can copy repeatedly.
 * Space: O(output length).
 */
function classNamesBrute(...args) {
  let result = '';
  for (const arg of args) {
    if (typeof arg === 'string' && arg) result += ' ' + arg;
    else if (arg && typeof arg === 'object') {
      for (const key in arg) if (arg[key]) result += ' ' + key;
    }
  }
  return result.trim();
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (recursive, all types, parts array)
// ==========================================================================
/*
 * Logic: helper `collect(arg, parts)`:
 *   - falsy -> skip
 *   - string/number -> push
 *   - array -> collect each item (recursion handles any depth)
 *   - object -> push own keys with truthy values
 *   - anything else (function, symbol, boolean true) -> skip
 *  Finally parts.join(' ').
 *
 * Dry run: classNames('a', ['b', { c: true, d: null }], [['e']])
 *   'a'                -> ['a']
 *   ['b', {...}]       -> 'b' -> ['a','b']; {c:true,d:null} -> ['a','b','c']
 *   [['e']] -> ['e'] -> 'e' -> ['a','b','c','e']
 *   join -> 'a b c e'
 *
 * Time: O(N) where N = total number of strings/keys across all nested
 * inputs (each visited once). Space: O(N) for parts + O(depth) recursion.
 * WHY join is better than +=: one final allocation; no trailing-space bugs.
 */
const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function classNames(...args) {
  const parts = [];
  function collect(arg) {
    if (!arg) return;
    const type = typeof arg;
    if (type === 'string' || type === 'number') {
      parts.push(String(arg));
    } else if (Array.isArray(arg)) {
      arg.forEach(collect);
    } else if (type === 'object') {
      for (const key in arg) {
        if (hasOwn(arg, key) && arg[key]) parts.push(key);
      }
    }
  }
  args.forEach(collect);
  return parts.join(' ');
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Functional style with flat(Infinity) + flatMap.
 *     Pros: concise. Cons: creates intermediate arrays.
 */
function classNamesFunctional(...args) {
  return args
    .flat(Infinity)
    .flatMap((arg) => {
      if (!arg) return [];
      if (typeof arg === 'string' || typeof arg === 'number') return [String(arg)];
      if (typeof arg === 'object') return Object.entries(arg).filter(([, v]) => v).map(([k]) => k);
      return [];
    })
    .join(' ');
}

/*
 * (b) Deduplicated + whitespace-normalised version (later wins = "last
 *     toggle" semantics): an object value false REMOVES a class added earlier.
 *     Like the `classnames/dedupe` build.
 */
function classNamesDedupe(...args) {
  const set = new Set(); // Set keeps insertion order
  function collect(arg) {
    if (!arg) return;
    if (typeof arg === 'string' || typeof arg === 'number') {
      String(arg).split(/\s+/).filter(Boolean).forEach((c) => set.add(c));
    } else if (Array.isArray(arg)) {
      arg.forEach(collect);
    } else if (typeof arg === 'object') {
      for (const key of Object.keys(arg)) {
        if (arg[key]) set.add(key);
        else set.delete(key);
      }
    }
  }
  args.forEach(collect);
  return [...set].join(' ');
}

/*
 * (c) Template literal (no utility) — fine for 1 condition, unreadable for many:
 *     `btn ${isActive ? 'active' : ''}` -> leaves 'btn ' with trailing space.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 — recursion for arrays, own-keys for objects, parts.join.
 *   Mention dedupe as a variant and `clsx` as the tiny real-world lib.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. How to remove duplicates?
 *     A: Use a Set (classNamesDedupe) — also allows later `false` to remove.
 * Q2. Why own keys only?
 *     A: for...in walks the prototype chain; a polluted Object.prototype
 *        would inject classes.
 * Q3. Support CSS modules (styles.active)?
 *     A: classNames(styles.btn, { [styles.active]: isActive }) — computed keys.
 * Q4. Performance for hot render paths?
 *     A: Avoid flat(Infinity)/entries allocations; a simple loop + push
 *        (Approach 2) is what clsx does.
 * Q5. Typescript type for arguments?
 *     A: type ClassValue = string | number | null | undefined | boolean |
 *        Record<string, unknown> | ClassValue[];
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Leaving extra spaces: 'btn  active ' (string concatenation without trim).
 * 2. Dropping numbers or including 0 (0 is falsy -> skip).
 * 3. Not handling nested arrays.
 * 4. Including inherited keys via for...in without hasOwnProperty.
 * 5. Treating `true` as a class name ('true').
 * 6. Checking `typeof arg === 'object'` before the null check (typeof null
 *    is 'object').
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const cases = [
  ['two strings', ['btn', 'btn-primary'], 'btn btn-primary'],
  ['object toggles', ['btn', { active: true, disabled: false }], 'btn active'],
  ['nested arrays', ['a', ['b', { c: true, d: null }], [['e']]], 'a b c e'],
  ['all falsy', [null, false, undefined, 0, ''], ''],
  ['empty call', [], ''],
  ['numbers', ['col', 6, 0], 'col 6'],
  ['true ignored', [true, 'x'], 'x'],
  ['functions ignored', [() => 'nope', 'y'], 'y'],
  ['truthy non-boolean values in object', [{ a: 1, b: 'yes', c: 0, d: '' }], 'a b'],
];

const runAll = (name, fn, skip = []) => {
  for (const [label, input, exp] of cases) {
    if (skip.includes(label)) continue;
    check(`${name}: ${label}`, fn(...input), exp);
  }
};

console.log('--- Approach 1: brute (limited) ---');
check('brute basic', classNamesBrute('btn', { active: true, disabled: false }), 'btn active');
check('brute fails arrays (returns "a 0 1" junk)', classNamesBrute('a', ['b', 'c']) === 'a b c', false);
check('brute drops numbers', classNamesBrute('col', 6), 'col');

console.log('--- Approach 2: classNames ---');
runAll('classNames', classNames);
const proto = { inherited: true };
const child = Object.create(proto);
child.own = true;
check('own keys only', classNames(child), 'own');
const isActive = true; const styles = { btn: 'btn_x1', active: 'active_x2' };
check('CSS modules computed keys', classNames(styles.btn, { [styles.active]: isActive }), 'btn_x1 active_x2');

console.log('--- Approach 3: alternatives ---');
runAll('functional', classNamesFunctional);
check('dedupe removes duplicates', classNamesDedupe('a b', 'b', ['a', 'c']), 'a b c');
check('dedupe: later false removes class', classNamesDedupe('btn active', { active: false }), 'btn');
check('dedupe: normalises whitespace', classNamesDedupe('  a   b  '), 'a b');
