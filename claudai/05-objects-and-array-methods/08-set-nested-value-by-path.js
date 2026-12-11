/**
 * ==========================================================================
 * Objects & Array Methods | Q08: Set Nested Value by Path (lodash _.set)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement set(obj, path, value): write `value` at `path`, creating any
 *    missing objects/arrays along the way. Return the object.
 *      - path: "a.b[0].c" or ["a", "b", 0, "c"]
 *      - a numeric next segment creates an ARRAY, otherwise an OBJECT.
 *
 *    Examples:
 *      set({}, "a.b.c", 1)        -> { a: { b: { c: 1 } } }
 *      set({}, "a.list[1].x", 5)  -> { a: { list: [ <empty>, { x: 5 } ] } }
 *      set({ a: 1 }, "a.b", 2)    -> { a: { b: 2 } }      (primitive replaced)
 *
 *    Also write an IMMUTABLE version setIn(obj, path, value) that returns a
 *    NEW object and leaves the original untouched (Redux / React state style).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: this is get() but at every step we must
 *      CREATE what is missing. Ask: mutate or return a copy? replace
 *      primitives in the way or throw? Is __proto__ allowed? (No!)
 *    - Identifying the expected output: the same object (mutable) or a new
 *      object sharing untouched branches (immutable).
 *    - Thinking about a solution: parse the path into keys, walk all keys
 *      but the last, creating containers; assign at the last key.
 *    - Edge cases to consider: empty path, obj is null/primitive, existing
 *      primitive in the middle, array index paths, dangerous keys
 *      ("__proto__", "constructor", "prototype"), frozen objects.
 */

// Shared path parser (same idea as Q07).
function toPath(path) {
  if (Array.isArray(path)) return path.map(String);
  return String(path)
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .filter((k) => k !== '');
}
const isIndex = (k) => /^(0|[1-9]\d*)$/.test(String(k));
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (dots only, always {} )
// ==========================================================================
/*
 * Logic: split on ".", create {} when missing, assign at the end.
 *
 * Dry run: setBrute({}, "a.b", 1)
 *   keys [a,b]; a missing -> obj.a = {} ; step into a ; set a.b = 1
 *
 * Problems: "list[0]" is one key; arrays never created; a primitive in the
 * way ("a": 1 then "a.b") -> assigning a property on a number silently does
 * nothing in sloppy mode / throws in strict mode; __proto__ pollution.
 *
 * Time: O(L) path length. Space: O(L) for the split.
 */
function setBrute(obj, path, value) {
  const keys = path.split('.');
  let node = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (node[keys[i]] === undefined) node[keys[i]] = {};
    node = node[keys[i]];
  }
  node[keys[keys.length - 1]] = value;
  return obj;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (lodash-like mutable set)
// ==========================================================================
/*
 * Logic:
 *   keys = toPath(path)
 *   node = obj
 *   for each key except the last:
 *     if node[key] is not an object (missing OR primitive):
 *        node[key] = isIndex(nextKey) ? [] : {}
 *     node = node[key]
 *   node[lastKey] = value
 *
 * Dry run: set({}, "a.list[1].x", 5) -> keys [a, list, 1, x]
 *   | key  | next | node[key] before | action          |
 *   |------|------|------------------|-----------------|
 *   | a    | list | undefined        | create {}       |
 *   | list | 1    | undefined        | create []       |
 *   | 1    | x    | undefined        | create {}       |
 *   | x    | -    | -                | assign 5        |
 *
 * Time: O(k) for k segments. Space: O(k) for keys + any created containers.
 */
function set(obj, path, value) {
  if (obj === null || typeof obj !== 'object') return obj; // lodash: no-op on primitives
  const keys = toPath(path);
  if (keys.length === 0) return obj;
  let node = obj;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (UNSAFE.has(key)) throw new Error(`Refusing to set unsafe key "${key}"`);
    if (i === keys.length - 1) {
      node[key] = value;
      break;
    }
    const next = node[key];
    if (next === null || (typeof next !== 'object' && typeof next !== 'function')) {
      node[key] = isIndex(keys[i + 1]) ? [] : {};
    }
    node = node[key];
  }
  return obj;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) IMMUTABLE setIn — "copy on the path". Only the objects ALONG the path
 *     are shallow-copied; every other branch is shared by reference.
 *     This is how Redux reducers, Immer's output and React state updates
 *     work: React compares references, so changed branches get new refs.
 *
 *     Dry run: setIn({ a: { b: 1 }, z: {...} }, "a.b", 2)
 *       new root = { ...root, a: setIn(root.a, ["b"], 2) }
 *       new a    = { ...a, b: 2 }
 *       z is the SAME reference in old and new root.
 *
 *     Time: O(k * w) where w = width (keys) of objects on the path being
 *     copied. Space: same — only the path is copied, not the whole tree.
 */
function setIn(obj, path, value) {
  const keys = Array.isArray(path) ? path.map(String) : toPath(path);
  if (keys.length === 0) return value;
  const [key, ...rest] = keys;
  if (UNSAFE.has(key)) throw new Error(`Refusing to set unsafe key "${key}"`);
  const base = obj !== null && typeof obj === 'object' ? obj : isIndex(key) ? [] : {};
  const copy = Array.isArray(base) ? [...base] : { ...base };
  copy[key] = setIn(base[key], rest, value);
  return copy;
}

/*
 * (b) reduce version of the mutable set — compact, same rules.
 */
function setReduce(obj, path, value) {
  const keys = toPath(path);
  keys.reduce((node, key, i) => {
    if (UNSAFE.has(key)) throw new Error(`Refusing to set unsafe key "${key}"`);
    if (i === keys.length - 1) node[key] = value;
    else if (node[key] == null || typeof node[key] !== 'object') node[key] = isIndex(keys[i + 1]) ? [] : {};
    return node[key];
  }, obj);
  return obj;
}

/*
 * (c) structuredClone(obj) + set — simple immutable version.
 *     Pros: trivial. Cons: copies the WHOLE tree (O(n)) and breaks
 *     reference equality for unchanged branches -> unnecessary React
 *     re-renders. setIn is better.
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Write the mutable `set` (Approach 2), then if they mention React/Redux,
 *   show `setIn` and explain structural sharing.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why block "__proto__"? -> set({}, "__proto__.isAdmin", true) would
 *     add isAdmin to Object.prototype -> every object in the app is "admin".
 * Q2. How do React state updates relate? -> setState needs a NEW reference
 *     for changed objects; setIn produces exactly that with minimal copying.
 * Q3. How does Immer do it? -> Proxies record writes on a draft, then it
 *     builds a copy-on-write result like setIn.
 * Q4. What about frozen objects? -> assignment silently fails (sloppy) or
 *     throws (strict mode / modules). Check Object.isFrozen or use setIn.
 * Q5. Implement `unset(obj, path)`? -> walk to the parent, `delete parent[last]`.
 * Q6. Implement `update(obj, path, fn)`? -> set(obj, path, fn(get(obj, path))).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using `if (!node[key]) node[key] = {}` -> replaces 0 / "" / false.
 *    Arguably fine for intermediate nodes, but be explicit and intentional.
 * 2. Always creating {} even when the next key is an index.
 * 3. Shallow copying only the root for "immutable" updates:
 *      const copy = { ...state }; copy.a.b = 2;  // mutates state.a!
 * 4. Deep cloning everything for each update (slow, breaks memoization).
 * 5. Forgetting to return the object (callers chain set calls).
 * 6. No guard against prototype-pollution keys.
 */

// ==========================================================================
// 7. RUN & TEST   (node 08-set-nested-value-by-path.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

check('brute simple', setBrute({}, 'a.b.c', 1), { a: { b: { c: 1 } } });
check('brute: arrays become objects', setBrute({}, 'a.0', 'x'), { a: { 0: 'x' } });

check('set simple', set({}, 'a.b.c', 1), { a: { b: { c: 1 } } });
const s = set({}, 'a.list[1].x', 5);
check('set creates array', Array.isArray(s.a.list) && s.a.list.length === 2, true);
check('set array content', s, { a: { list: [null, { x: 5 }] } }); // hole stringifies as null
check('set array path', set({}, ['a', 0, 'b'], 1), { a: [{ b: 1 }] });
check('set replaces primitive in the way', set({ a: 1 }, 'a.b', 2), { a: { b: 2 } });
check('set keeps siblings', set({ a: { keep: true } }, 'a.new', 1), { a: { keep: true, new: 1 } });
check('set returns same ref', (() => { const o = {}; return set(o, 'x', 1) === o; })(), true);
check('set empty path no-op', set({ a: 1 }, '', 9), { a: 1 });
check('set on primitive no-op', set(5, 'a', 1), 5);
check('setReduce', setReduce({}, 'a[0].b', 1), { a: [{ b: 1 }] });

let msg = '';
try {
  set({}, '__proto__.polluted', true);
} catch (e) {
  msg = e.message;
}
check('pollution blocked', msg, 'Refusing to set unsafe key "__proto__"');
check('Object.prototype clean', {}.polluted, undefined);

// Immutable setIn: structural sharing
const state = { user: { name: 'A', address: { city: 'Pune' } }, settings: { theme: 'dark' } };
const next = setIn(state, 'user.address.city', 'Delhi');
check('setIn new value', next.user.address.city, 'Delhi');
check('setIn original untouched', state.user.address.city, 'Pune');
check('setIn root is new ref', next !== state, true);
check('setIn changed path new refs', next.user !== state.user && next.user.address !== state.user.address, true);
check('setIn untouched branch shared', next.settings === state.settings, true);
check('setIn creates missing', setIn({}, 'a[0].b', 1), { a: [{ b: 1 }] });
check('setIn on array root', setIn([1, 2, 3], '1', 'x'), [1, 'x', 3]);

const frozen = Object.freeze({ a: 1 });
check('setIn works on frozen object', setIn(frozen, 'a', 2), { a: 2 });
