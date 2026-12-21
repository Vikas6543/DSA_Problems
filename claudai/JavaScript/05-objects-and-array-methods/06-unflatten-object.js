/**
 * ==========================================================================
 * Objects & Array Methods | Q06: Unflatten an Object
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    The reverse of flatten: turn dotted keys back into a nested object.
 *
 *      unflatten({ "a.b": 1, "a.c.d": 2, "e": 3 })
 *        -> { a: { b: 1, c: { d: 2 } }, e: 3 }
 *
 *      unflatten({ "user.tags.0": "x", "user.tags.1": "y" })
 *        -> { user: { tags: ["x", "y"] } }      (numeric segment -> array)
 *
 *      unflatten({ "a[0].b": 1 })                (bracket notation)
 *        -> { a: [{ b: 1 }] }
 *
 *    Constraints: do not mutate the input. Must be safe against
 *    "__proto__" keys (prototype pollution).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: for each flat key, split into path
 *      segments, then walk/create containers down the path and set the value
 *      at the last segment. Ask: should numeric segments create arrays?
 *      What separator? What if keys conflict ("a": 1 and "a.b": 2)?
 *    - Identifying the expected output: a nested plain object.
 *    - Thinking about a solution: simplest is "split and create {} as you go".
 *      Then improve: look at the NEXT segment to decide [] vs {}; support
 *      brackets; block dangerous keys.
 *    - Edge cases to consider: empty input, single-level keys, conflicts,
 *      "__proto__" / "constructor" / "prototype" segments, sparse array
 *      indexes ("a.5" -> array of length 6), keys like "a..b" (empty segment).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (objects only)
// ==========================================================================
/*
 * Logic: for each "a.b.c" key: split -> ["a","b","c"]. Start at result.
 * For every segment except the last, create {} if missing and step into it.
 * Assign the value at the last segment.
 *
 * Dry run on { "a.b": 1, "a.c": 2 }:
 *   | key   | parts     | actions                                 | result             |
 *   |-------|-----------|-----------------------------------------|--------------------|
 *   | a.b   | [a,b]     | create result.a = {}, set a.b = 1       | {a:{b:1}}          |
 *   | a.c   | [a,c]     | result.a exists, set a.c = 2            | {a:{b:1,c:2}}      |
 *
 * Limitations: arrays come back as objects { "0": "x" }; "__proto__" keys
 * can pollute Object.prototype; a primitive in the way ("a": 1 then "a.b")
 * silently fails.
 *
 * Time: O(total characters of all keys) ~ O(n * d) for n keys of depth d.
 * Space: O(n * d) for the output tree.
 */
function unflattenBrute(flat) {
  const result = {};
  for (const key of Object.keys(flat)) {
    const parts = key.split('.');
    let node = result;
    for (let i = 0; i < parts.length - 1; i++) {
      if (typeof node[parts[i]] !== 'object' || node[parts[i]] === null) node[parts[i]] = {};
      node = node[parts[i]];
    }
    node[parts[parts.length - 1]] = flat[key];
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (arrays, brackets, safety)
// ==========================================================================
/*
 * Improvements:
 *   1. parsePath handles both "a.b.0" and "a.b[0]" -> ["a","b","0"].
 *   2. When we must CREATE a container, look at the NEXT segment: if it is
 *      a non-negative integer -> [], else {}.
 *   3. Block "__proto__", "constructor", "prototype" -> throw. This prevents
 *      prototype pollution (a real CVE class in lodash, jQuery, etc.).
 *   4. If a primitive is in the way (conflict), throw a clear error instead
 *      of silently losing data.
 *
 * Dry run on { "user.tags.0": "x", "user.tags.1": "y" }:
 *   key1 parts [user,tags,0]
 *     user missing, next "tags" not numeric -> {}  ; step in
 *     tags missing, next "0" numeric       -> []  ; step in
 *     set [0] = "x"
 *   key2 parts [user,tags,1] -> containers exist -> set [1] = "y"
 *   => { user: { tags: ["x","y"] } }
 *
 * Time: O(n * d) — each key is split once and walked once.
 * Space: O(n * d) — the output; O(d) for the parts array per key.
 */
const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);
const isIndex = (s) => /^(0|[1-9]\d*)$/.test(s);

function parsePath(key, separator = '.') {
  // "a[0].b" -> "a.0.b", then split on separator
  return key
    .replace(/\[(\w+)\]/g, `${separator}$1`)
    .split(separator)
    .filter((p) => p !== '');
}

function unflatten(flat, separator = '.') {
  if (flat === null || typeof flat !== 'object') return flat;
  const keys = Object.keys(flat);
  if (keys.length === 0) return {};
  // Root itself is an array if every first segment is an index.
  const rootIsArray = keys.every((k) => isIndex(parsePath(k, separator)[0]));
  const result = rootIsArray ? [] : {};

  for (const key of keys) {
    const parts = parsePath(key, separator);
    let node = result;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (FORBIDDEN.has(part)) throw new Error(`Unsafe key segment "${part}" in "${key}"`);
      const isLast = i === parts.length - 1;
      if (isLast) {
        node[part] = flat[key];
        break;
      }
      const existing = node[part];
      if (existing === undefined) {
        node[part] = isIndex(parts[i + 1]) ? [] : {};
      } else if (existing === null || typeof existing !== 'object') {
        throw new Error(`Conflict at "${parts.slice(0, i + 1).join(separator)}": value ${JSON.stringify(existing)} is not an object`);
      }
      node = node[part];
    }
  }
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) reduce + a setter helper. Same algorithm, functional style. The
 *     setter is exactly the "set nested value by path" question (Q08).
 *     Pros: reuse. Cons: none really — this is how lodash does it
 *     (_.set in a loop).
 */
function setPath(target, parts, value) {
  parts.reduce((node, part, i) => {
    if (FORBIDDEN.has(part)) throw new Error(`Unsafe key segment "${part}"`);
    if (i === parts.length - 1) {
      node[part] = value;
      return node;
    }
    if (node[part] == null || typeof node[part] !== 'object') node[part] = isIndex(parts[i + 1]) ? [] : {};
    return node[part];
  }, target);
  return target;
}
function unflattenReduce(flat) {
  return Object.entries(flat).reduce((acc, [key, value]) => setPath(acc, parsePath(key), value), {});
}

/*
 * (b) Recursive grouping: group keys by first segment, recurse on the rest.
 *     Pros: elegant, purely functional. Cons: more allocation (new objects
 *     with sliced keys at every level), harder to add array detection, and
 *     key order changes (plain keys first, nested groups after).
 */
function unflattenRecursive(flat) {
  const out = {};
  const groups = {};
  for (const [key, value] of Object.entries(flat)) {
    const dot = key.indexOf('.');
    if (dot === -1) {
      out[key] = value;
    } else {
      const head = key.slice(0, dot);
      (groups[head] ||= {})[key.slice(dot + 1)] = value;
    }
  }
  for (const head of Object.keys(groups)) out[head] = unflattenRecursive(groups[head]);
  return out;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Approach 2 (or 3a, which is the same thing with a reusable setter).
 *   Say: "I look ahead at the next segment to decide array vs object, and I
 *   block __proto__ to avoid prototype pollution."
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. What is prototype pollution? -> Setting obj["__proto__"]["isAdmin"] =
 *     true modifies Object.prototype, so EVERY object now has isAdmin.
 *     Unflatten/merge/set functions fed with user JSON are the usual cause.
 * Q2. Is unflatten(flatten(x)) always equal to x? -> Only if flatten keeps
 *     empty containers, keys contain no separator, and arrays are restored.
 * Q3. Where is this used? -> parsing query strings like "filters[price][min]=10"
 *     (qs library), form data "address.city", env vars APP__DB__HOST.
 * Q4. Conflicting keys { a: 1, "a.b": 2 }? -> choose: throw, last wins, or
 *     first wins. Ask the interviewer.
 * Q5. Sparse indexes { "a.3": "x" }? -> array of length 4 with holes; could
 *     compact if required.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Always creating {} -> arrays come back as { "0": ..., "1": ... }.
 * 2. Checking `if (!node[part])` to create containers -> overwrites
 *    legitimate falsy values like 0 or "".
 * 3. Not blocking "__proto__":
 *      unflattenBrute({ "__proto__.polluted": true })  // pollutes everything
 * 4. Splitting "a[0].b" on "." only -> segment "a[0]" instead of "a","0".
 * 5. Mutating the input object while iterating it.
 */

// ==========================================================================
// 7. RUN & TEST   (node 06-unflatten-object.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const flat = { 'a.b': 1, 'a.c.d': 2, e: 3 };
const nested = { a: { b: 1, c: { d: 2 } }, e: 3 };
check('brute', unflattenBrute(flat), nested);
check('optimized', unflatten(flat), nested);
check('reduce + setPath', unflattenReduce(flat), nested);
// Recursive grouping writes leaf keys first, then groups -> key order differs.
check('recursive grouping', unflattenRecursive(flat), { e: 3, a: { b: 1, c: { d: 2 } } });

check('arrays restored', unflatten({ 'user.tags.0': 'x', 'user.tags.1': 'y' }), { user: { tags: ['x', 'y'] } });
check('brute gives objects for arrays', unflattenBrute({ 'tags.0': 'x' }), { tags: { 0: 'x' } });
check('bracket notation', unflatten({ 'a[0].b': 1, 'a[1].b': 2 }), { a: [{ b: 1 }, { b: 2 }] });
check('root array', unflatten({ 0: 'a', 1: 'b' }), ['a', 'b']);
check('empty input', unflatten({}), {});
check('falsy values kept', unflatten({ 'a.zero': 0, 'a.empty': '', 'a.no': false }), { a: { zero: 0, empty: '', no: false } });
check('empty containers as values', unflatten({ 'a.list': [], 'a.obj': {} }), { a: { list: [], obj: {} } });
check('custom separator', unflatten({ APP__DB__HOST: 'x' }, '__'), { APP: { DB: { HOST: 'x' } } });

let err = '';
try {
  unflatten({ '__proto__.polluted': true });
} catch (e) {
  err = e.message;
}
check('prototype pollution blocked', err.startsWith('Unsafe key segment'), true);
check('Object.prototype clean', {}.polluted, undefined);

err = '';
try {
  unflatten({ a: 1, 'a.b': 2 });
} catch (e) {
  err = e.message;
}
check('conflict detected', err, 'Conflict at "a": value 1 is not an object');

// Round trip with a mini flatten
function miniFlatten(o, p = '', out = {}) {
  for (const [k, v] of Object.entries(o)) {
    const path = p ? `${p}.${k}` : k;
    if (v && typeof v === 'object' && Object.keys(v).length) miniFlatten(v, path, out);
    else out[path] = v;
  }
  return out;
}
const original = { id: 1, profile: { name: 'A', skills: ['js', 'ts'], links: { gh: 'x' } } };
check('round trip', unflatten(miniFlatten(original)), original);
