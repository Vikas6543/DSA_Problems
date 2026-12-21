/**
 * ==========================================================================
 * Objects & Array Methods | Q05: Flatten a Nested Object
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Convert a deeply nested object into a single-level object whose keys
 *    are the "paths" joined by dots.
 *
 *      flatten({ a: { b: 1, c: { d: 2 } }, e: 3 })
 *        -> { "a.b": 1, "a.c.d": 2, "e": 3 }
 *
 *      flatten({ user: { tags: ["x", "y"] } })
 *        -> { "user.tags.0": "x", "user.tags.1": "y" }        (arrays by index)
 *
 *      flatten({ a: {}, b: [], c: null })
 *        -> { "a": {}, "b": [], "c": null }                   (empty containers kept)
 *
 *    Options often asked: custom separator ("_" or "/"), bracket notation for
 *    arrays ("tags[0]"), a prefix for the root.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: walk every path from the root to a LEAF
 *      (a value that is not a plain object/array) and record path -> value.
 *      Ask: how to treat arrays? Dates? null? empty objects? separator?
 *    - Identifying the expected output: a flat object, keys are strings.
 *    - Thinking about a solution: a tree walk. Recursion is natural: "flatten
 *      this child with the prefix extended by its key". An explicit stack
 *      avoids recursion-depth limits.
 *    - Edge cases to consider: null (typeof null === "object"!), Date / RegExp
 *      (objects but treat as leaves), empty {} and [] (would disappear unless
 *      we keep them), keys containing the separator, circular references.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive recursion)
// ==========================================================================
/*
 * Logic: for every key, if the value is an object, recurse and copy the
 * returned child-result into ours (prefixing keys); otherwise store it.
 *
 * Code explanation: each recursive call builds its OWN result object, and
 * the parent re-copies all of the child's keys -> lots of copying.
 *
 * Dry run on { a: { b: 1 }, e: 3 }:
 *   flattenNaive(root)
 *     key "a": value is object -> child = flattenNaive({b:1}) = { b: 1 }
 *              copy -> result["a.b"] = 1
 *     key "e": leaf -> result["e"] = 3
 *   => { "a.b": 1, e: 3 }
 *
 * What's wrong/limited:
 *   - typeof null === "object" -> crashes? (Object.keys(null) throws.) We
 *     guard null, but it still treats Dates as objects (Date has no own keys
 *     -> it vanishes) and drops empty {} / [].
 *   - Re-copying: a leaf at depth d is copied d times -> O(n * d).
 */
function flattenNaive(obj) {
  const result = {};
  for (const key of Object.keys(obj)) {
    const value = obj[key];
    if (typeof value === 'object' && value !== null) {
      const child = flattenNaive(value);
      for (const childKey of Object.keys(child)) {
        result[`${key}.${childKey}`] = child[childKey];
      }
    } else {
      result[key] = value;
    }
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (one shared result + prefix)
// ==========================================================================
/*
 * Improvements:
 *   1. Pass the prefix DOWN and write into ONE shared result -> each leaf is
 *      written exactly once.
 *   2. Only recurse into PLAIN objects and arrays (isContainer). Dates,
 *      RegExps, Maps, class instances, functions are leaves.
 *   3. Keep empty {} / [] as values, so unflatten can rebuild them.
 *   4. Detect cycles with a WeakSet (seen) -> throw a clear error.
 *   5. Options: separator, arrayFormat "dot" ("a.0") or "bracket" ("a[0]").
 *
 * Dry run on { a: { b: 1, c: [5] } } (dot):
 *   walk(root, "")
 *     a -> container, walk({b:1,c:[5]}, "a")
 *       b -> leaf -> out["a.b"] = 1
 *       c -> container, walk([5], "a.c")
 *         0 -> leaf -> out["a.c.0"] = 5
 *   => { "a.b": 1, "a.c.0": 5 }
 *
 * Time: O(N) where N = total number of keys/values in the whole tree (each
 * visited once). Building path strings costs O(depth) each, so strictly
 * O(N * d) characters, but no repeated object copying.
 * Space: O(d) recursion depth + O(L) output (L leaves).
 */
function isPlainObject(v) {
  if (v === null || typeof v !== 'object') return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}
const isContainer = (v) => Array.isArray(v) || isPlainObject(v);

function flatten(obj, { separator = '.', arrayFormat = 'dot' } = {}) {
  const out = {};
  const seen = new WeakSet();

  function makeKey(prefix, key, parentIsArray) {
    if (parentIsArray && arrayFormat === 'bracket') return `${prefix}[${key}]`;
    return prefix ? `${prefix}${separator}${key}` : String(key);
  }

  function walk(value, prefix) {
    if (seen.has(value)) throw new TypeError(`Circular reference at "${prefix}"`);
    seen.add(value);
    const keys = Object.keys(value);
    if (keys.length === 0 && prefix) {
      out[prefix] = Array.isArray(value) ? [] : {};
    }
    for (const key of keys) {
      const child = value[key];
      const path = makeKey(prefix, key, Array.isArray(value));
      if (isContainer(child)) walk(child, path);
      else out[path] = child;
    }
    seen.delete(value); // allow the same object in two sibling branches (not a cycle)
  }

  if (!isContainer(obj)) return obj;
  walk(obj, '');
  return out;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Iterative with an explicit stack — no recursion limit for very deep
 *     objects. Pros: safe for depth 10k+. Cons: output key order may differ
 *     because leaves are written immediately while nested containers wait
 *     on the stack (same entries, different order).
 */
function flattenIterative(obj, separator = '.') {
  const out = {};
  const stack = [[obj, '']];
  while (stack.length) {
    const [value, prefix] = stack.pop();
    const keys = Object.keys(value);
    if (keys.length === 0 && prefix) out[prefix] = Array.isArray(value) ? [] : {};
    for (let i = keys.length - 1; i >= 0; i--) {
      const key = keys[i];
      const path = prefix ? prefix + separator + key : key;
      const child = value[key];
      if (isContainer(child)) stack.push([child, path]);
      else out[path] = child;
    }
  }
  return out;
}

/*
 * (b) reduce-based functional version (popular in interviews).
 *     Pros: compact. Cons: spreads `acc` repeatedly -> O(n^2) copying on big
 *     objects; mention that trade-off.
 */
function flattenReduce(obj, prefix = '') {
  return Object.entries(obj).reduce((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (isContainer(value) && Object.keys(value).length > 0) {
      return { ...acc, ...flattenReduce(value, path) };
    }
    return { ...acc, [path]: value };
  }, {});
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Approach 2 (recursive walk with prefix into one result). Start by
 *   clarifying arrays/null/empty-object handling, then mention cycle
 *   detection and the iterative stack as follow-ups.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Reverse it (unflatten)? -> next question in this folder.
 * Q2. Keys that already contain "." (e.g. { "a.b": { c: 1 } })? -> ambiguous
 *     after flattening. Use a separator that cannot appear, or escape dots.
 * Q3. Circular object? -> WeakSet of ancestors; throw or write "[Circular]".
 * Q4. Limit depth (flatten only 1 level)? -> pass depth and treat containers
 *     as leaves once depth hits the limit.
 * Q5. Real use case? -> form libraries (field names "address.city"), i18n
 *     keys, query strings, MongoDB update paths, logging/analytics payloads.
 * Q6. Why not JSON.stringify tricks? -> loses undefined/functions/Dates and
 *     gives a string, not a structure.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. typeof value === "object" without a null check -> Object.keys(null) throws.
 * 2. Treating Date as a container -> Date has no own keys, it silently vanishes.
 * 3. Forgetting empty {} / [] -> they disappear from the output.
 * 4. Leading separator bug: ".a.b" because the root prefix was "" and the
 *    code always adds the separator.
 * 5. Using for...in without hasOwnProperty -> inherited keys get flattened.
 * 6. No cycle detection -> "Maximum call stack size exceeded".
 */

// ==========================================================================
// 7. RUN & TEST   (node 05-flatten-nested-object.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const nested = { a: { b: 1, c: { d: 2 } }, e: 3 };
const flatExpected = { 'a.b': 1, 'a.c.d': 2, e: 3 };
check('naive', flattenNaive(nested), flatExpected);
check('optimized', flatten(nested), flatExpected);
// Iterative version writes leaves before it visits deferred containers, so
// key ORDER differs; compare with sorted keys.
const sortKeys = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
check('iterative (same entries)', sortKeys(flattenIterative(nested)), sortKeys(flatExpected));
check('reduce', flattenReduce(nested), flatExpected);

check('arrays (dot)', flatten({ user: { tags: ['x', 'y'] } }), { 'user.tags.0': 'x', 'user.tags.1': 'y' });
check('arrays (bracket)', flatten({ user: { tags: ['x', { z: 1 }] } }, { arrayFormat: 'bracket' }), {
  'user.tags[0]': 'x',
  'user.tags[1].z': 1,
});
check('custom separator', flatten(nested, { separator: '_' }), { a_b: 1, a_c_d: 2, e: 3 });
check('empty containers & null kept', flatten({ a: {}, b: [], c: null }), { a: {}, b: [], c: null });
check('naive loses empty containers', flattenNaive({ a: {}, b: [] }), {});

const date = new Date('2024-01-01T00:00:00.000Z');
check('Date is a leaf (optimized)', flatten({ meta: { created: date } })['meta.created'] === date, true);
check('Date vanishes in naive', flattenNaive({ meta: { created: date } }), {});

check('empty root', flatten({}), {});

const shared = { x: 1 };
check('same object in two branches is not a cycle', flatten({ p: shared, q: shared }), { 'p.x': 1, 'q.x': 1 });

const circular = { a: 1 };
circular.self = circular;
let msg = '';
try {
  flatten(circular);
} catch (e) {
  msg = e.message;
}
check('circular detected', msg, 'Circular reference at "self"');

// deep object: iterative handles depth that might blow a small stack
let deep = { v: 1 };
for (let i = 0; i < 5000; i++) deep = { n: deep };
const deepFlat = flattenIterative(deep);
check('very deep (iterative)', Object.values(deepFlat), [1]);
