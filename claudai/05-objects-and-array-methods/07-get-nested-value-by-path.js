/**
 * ==========================================================================
 * Objects & Array Methods | Q07: Get Nested Value by Path (lodash _.get)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement get(obj, path, defaultValue) like lodash:
 *      - path can be a string "a.b[0].c" or an array ["a", "b", 0, "c"]
 *      - if any step is null/undefined, return defaultValue
 *      - if the final value is undefined, return defaultValue
 *
 *    Examples:
 *      const obj = { a: { b: [{ c: 42 }] } };
 *      get(obj, "a.b[0].c")          -> 42
 *      get(obj, ["a", "b", 0, "c"])  -> 42
 *      get(obj, "a.x.y", "N/A")      -> "N/A"
 *      get({ a: null }, "a.b", 0)    -> 0
 *      get({ a: { b: null } }, "a.b", 5) -> null   (null is a real value!)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: walk down the object one key at a time.
 *      If we fall off (null/undefined in the middle), stop safely. Ask: what
 *      if the found value is null — return null or default? (lodash: null.)
 *      Should it support "a['b']" or quoted keys?
 *    - Identifying the expected output: any value, or defaultValue.
 *    - Thinking about a solution: 1) convert the path to an array of keys,
 *      2) loop, 3) bail out on null/undefined. The parsing is the tricky part.
 *    - Edge cases to consider: empty path (return obj), keys with numbers,
 *      falsy values (0, "", false must be RETURNED, not replaced with
 *      default), obj itself null, path "a..b", strings ("abc.length" -> 3).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (split on "." + falsy check)
// ==========================================================================
/*
 * Logic: split "a.b.c" on dots, walk with `current = current[key]`, and use
 * `current || defaultValue` style checks.
 *
 * Dry run: getBrute({a:{b:{c:0}}}, "a.b.c", "D")
 *   keys = [a,b,c]
 *   a -> {b:{c:0}} ; b -> {c:0} ; c -> 0
 *   return 0 || "D" -> "D"        <-- BUG: 0 is a real value!
 *
 * Also "a.b[0].c" splits into ["a","b[0]","c"] -> obj.b["b[0]"] is undefined.
 *
 * Time: O(L) where L = path length. Space: O(L) for the split array.
 */
function getBrute(obj, path, defaultValue) {
  const keys = path.split('.');
  let current = obj;
  for (const key of keys) {
    if (!current) return defaultValue;
    current = current[key];
  }
  return current || defaultValue;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (proper path parsing + nullish checks)
// ==========================================================================
/*
 * Fixes:
 *   1. toPath parses dots, [0], ["key"], ['key'] into an array of keys.
 *   2. Use `== null` (null OR undefined) to bail out, not falsiness.
 *   3. Only the FINAL undefined becomes defaultValue (lodash behaviour);
 *      null, 0, "" and false are returned as-is.
 *   4. Accept an array path directly (no parsing, keys may contain dots).
 *
 * toPath regex: /[^.[\]]+|\[(?:(["'])(.*?)\1|(\d+))\]/g  — explained:
 *   [^.[\]]+            -> a plain name (anything except . [ ])
 *   \[ (["'])(.*?)\1 \] -> a quoted key inside brackets, e.g. ["x.y"]
 *   \[ (\d+) \]         -> a numeric index, e.g. [0]
 *
 * Dry run: get(obj, "a.b[0].c") with obj = { a: { b: [{ c: 42 }] } }
 *   toPath -> ["a","b","0","c"]
 *   | step | key | current          |
 *   |------|-----|------------------|
 *   | 0    | -   | obj              |
 *   | 1    | a   | { b: [...] }     |
 *   | 2    | b   | [{ c: 42 }]      |
 *   | 3    | 0   | { c: 42 }        |
 *   | 4    | c   | 42               |  -> return 42
 *
 * Time: O(L) — one pass over the path string + one step per key.
 * Space: O(k) for the keys array (k segments).
 */
function toPath(path) {
  if (Array.isArray(path)) return path;
  if (typeof path === 'number' || typeof path === 'symbol') return [path];
  const keys = [];
  const re = /[^.[\]]+|\[(?:(["'])(.*?)\1|(\d+))\]/g;
  let m;
  while ((m = re.exec(path)) !== null) {
    if (m[2] !== undefined) keys.push(m[2]); // quoted key
    else if (m[3] !== undefined) keys.push(m[3]); // index
    else keys.push(m[0]); // plain name
  }
  return keys;
}

function get(obj, path, defaultValue) {
  const keys = toPath(path);
  let current = obj;
  for (let i = 0; i < keys.length; i++) {
    if (current == null) return defaultValue; // null or undefined in the middle
    current = current[keys[i]];
  }
  return current === undefined ? defaultValue : current;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) reduce one-liner with optional chaining.
 *     Pros: short, popular answer. Cons: the simple regex split does not
 *     handle quoted keys; keep the same nullish rules.
 */
function getReduce(obj, path, defaultValue) {
  const keys = Array.isArray(path) ? path : path.replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
  const result = keys.reduce((acc, key) => acc?.[key], obj);
  return result === undefined ? defaultValue : result;
}

/*
 * (b) Recursive version. Pros: shows recursion thinking. Cons: no benefit
 *     over the loop, uses stack frames.
 */
function getRecursive(obj, keys, defaultValue) {
  if (keys.length === 0) return obj === undefined ? defaultValue : obj;
  if (obj == null) return defaultValue;
  return getRecursive(obj[keys[0]], keys.slice(1), defaultValue);
}

/*
 * (c) Native optional chaining when the path is KNOWN at write time:
 *       obj?.a?.b?.[0]?.c ?? "default"
 *     Pros: built in, fast, type-safe in TS. Cons: path cannot be dynamic,
 *     and ?? replaces null too (unlike lodash get).
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Approach 2. Show the path parser (or the simpler replace+split from 3a
 *   if time is short), use `== null` and `=== undefined` deliberately, and
 *   explain why `||` is wrong.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why not `current || default`? -> 0, "", false, NaN are valid values.
 * Q2. Difference between `?.` + `??` and lodash get? -> `??` also replaces
 *     null; lodash returns null if the value is null.
 * Q3. Support keys containing dots? -> array path ["a.b", "c"] or bracket
 *     quotes 'a["x.y"].c'.
 * Q4. Implement `has(obj, path)`? -> same walk, but check
 *     Object.prototype.hasOwnProperty.call(current, key) at each step.
 * Q5. Memoize path parsing? -> cache toPath results in a Map (lodash does
 *     this with memoizeCapped) for hot paths in render loops.
 * Q6. TypeScript typing of get? -> needs template-literal types to infer
 *     the value type from the path string; usually typed as unknown.
 */
function has(obj, path) {
  const keys = toPath(path);
  let current = obj;
  for (const key of keys) {
    if (current == null || !Object.prototype.hasOwnProperty.call(Object(current), key)) return false;
    current = current[key];
  }
  return true;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `return current || defaultValue` -> loses 0 / "" / false.
 * 2. `if (!current) return defaultValue` in the loop -> get({a:0}, "a.toFixed")
 *    would bail although 0 has methods (minor, but shows sloppy checks).
 * 3. Splitting only on "." -> "b[0]" is treated as one key.
 * 4. Using `typeof current === "object"` to continue -> breaks for strings
 *    ("abc.length") and functions with properties.
 * 5. Not handling obj === null/undefined at the start.
 * 6. Returning default when the value is null (differs from lodash) without
 *    asking the interviewer which behaviour they want.
 */

// ==========================================================================
// 7. RUN & TEST   (node 07-get-nested-value-by-path.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const obj = { a: { b: [{ c: 42 }], zero: 0, empty: '', no: false, nil: null, 'x.y': 'dotted' } };

check('toPath', toPath('a.b[0].c'), ['a', 'b', '0', 'c']);
check('toPath quoted', toPath('a["x.y"]'), ['a', 'x.y']);

check('get string path', get(obj, 'a.b[0].c'), 42);
check('get array path', get(obj, ['a', 'b', 0, 'c']), 42);
check('get missing -> default', get(obj, 'a.x.y', 'N/A'), 'N/A');
check('get null in middle -> default', get({ a: null }, 'a.b', 0), 0);
check('get returns null value', get(obj, 'a.nil', 5), null);
check('get keeps 0', get(obj, 'a.zero', 'D'), 0);
check('get keeps ""', get(obj, 'a.empty', 'D'), '');
check('get keeps false', get(obj, 'a.no', 'D'), false);
check('get quoted dotted key', get(obj, 'a["x.y"]'), 'dotted');
check('get on string', get({ s: 'abc' }, 's.length'), 3);
check('get empty path returns obj', get(obj, '') === obj, true);
check('get null obj', get(null, 'a.b', 'D'), 'D');

check('brute works on simple path', getBrute(obj, 'a.nil', 'D'), 'D');
check('brute BUG: loses 0', getBrute(obj, 'a.zero', 'D'), 'D');
check('brute BUG: no bracket support', getBrute(obj, 'a.b[0].c', 'D'), 'D');

check('reduce', getReduce(obj, 'a.b[0].c'), 42);
check('reduce keeps 0', getReduce(obj, 'a.zero', 'D'), 0);
check('reduce missing', getReduce(obj, 'q.w.e', 'D'), 'D');
check('recursive', getRecursive(obj, toPath('a.b[0].c')), 42);
check('recursive missing', getRecursive(obj, toPath('a.q.r'), 'D'), 'D');

check('optional chaining', obj?.a?.b?.[0]?.c ?? 'D', 42);
check('?? replaces null (differs from get)', obj.a.nil ?? 'D', 'D');

check('has true', has(obj, 'a.b[0].c'), true);
check('has with undefined-valued key', has({ a: { u: undefined } }, 'a.u'), true);
check('has false', has(obj, 'a.b[1]'), false);
