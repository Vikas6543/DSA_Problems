/**
 * ==========================================================================
 * Objects & Array Methods | Q12: Compare Two Objects and Find the Diff
 * Difficulty: Advanced
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an old and a new version of an object, report what changed:
 *      - added:   keys only in the new object
 *      - removed: keys only in the old object
 *      - changed: keys in both with different values (with from/to)
 *    Nested objects should be compared deeply and reported by PATH.
 *
 *    Example:
 *      diff(
 *        { name: "Asha", age: 25, address: { city: "Pune", zip: "411" }, tags: ["a"] },
 *        { name: "Asha", age: 26, address: { city: "Delhi", zip: "411" }, tags: ["a", "b"], email: "x@y" }
 *      )
 *      -> [
 *           { type: "changed", path: "age",          from: 25,     to: 26 },
 *           { type: "changed", path: "address.city", from: "Pune", to: "Delhi" },
 *           { type: "added",   path: "tags.1",                     to: "b" },
 *           { type: "added",   path: "email",                      to: "x@y" },
 *         ]
 *
 *    Also implement isEqual(a, b) (deep equality) since diff builds on it.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: walk both objects at the same time. At
 *      each key decide: added / removed / both-containers (recurse) /
 *      both-leaves (compare). Ask: report as nested object or list of paths?
 *      Compare arrays by index or as sets? Is NaN equal to NaN? Dates?
 *    - Identifying the expected output: an array of change records with
 *      paths (easy to log, render in an audit UI, or send as a PATCH).
 *    - Thinking about a solution: start with a SHALLOW diff (one level,
 *      ===). Then make it recursive. Then handle types properly.
 *    - Edge cases to consider: identical refs (fast exit), null vs {},
 *      type changes (object -> number), NaN, Dates (compare getTime()),
 *      arrays of different length, key order (must not matter), undefined
 *      value vs missing key, circular references.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (shallow diff + JSON.stringify compare)
// ==========================================================================
/*
 * Logic: union of top-level keys; for each key, compare values with
 * JSON.stringify. Report changed values as whole objects.
 *
 * Dry run on address change:
 *   key "address": stringify({city:"Pune",zip:"411"}) !== stringify({city:"Delhi",...})
 *   -> one "changed" record for the WHOLE address (not "address.city").
 *
 * Problems with JSON.stringify comparison:
 *   - key order matters: {a:1,b:2} vs {b:2,a:1} -> "different"!
 *   - undefined, functions disappear; NaN becomes null (NaN "equals" null)
 *   - Dates become strings; Map/Set become {}.
 *   - Not deep in the report (no paths).
 *
 * Time: O(n * s) where s = size of stringified values. Space: O(s).
 */
function diffShallow(oldObj, newObj) {
  const changes = [];
  const keys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);
  for (const key of keys) {
    const inOld = key in oldObj;
    const inNew = key in newObj;
    if (!inNew) changes.push({ type: 'removed', path: key, from: oldObj[key] });
    else if (!inOld) changes.push({ type: 'added', path: key, to: newObj[key] });
    else if (JSON.stringify(oldObj[key]) !== JSON.stringify(newObj[key])) {
      changes.push({ type: 'changed', path: key, from: oldObj[key], to: newObj[key] });
    }
  }
  return changes;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (recursive, type-aware diff)
// ==========================================================================
/*
 * Helpers:
 *   isContainer(v): plain object or array -> we walk inside.
 *   sameLeaf(a, b): === for primitives (so +0 equals -0) plus a special
 *     check so NaN equals NaN, Dates by time,
 *     RegExps by source+flags, anything else by reference.
 *
 * Algorithm walk(a, b, path):
 *   if a and b are the same reference -> nothing changed (fast exit)
 *   if both are containers of the SAME kind (both arrays or both objects):
 *     for each key in union(keys(a), keys(b)):
 *        missing in b -> removed ; missing in a -> added ; else walk(child)
 *   else if !sameLeaf(a, b) -> changed
 *
 * Dry run (address.city):
 *   walk(old, new, "")
 *     "age":     25 vs 26 -> changed
 *     "address": both objects -> walk(..., "address")
 *        "city": "Pune" vs "Delhi" -> changed at "address.city"
 *        "zip":  same -> nothing
 *     "tags": both arrays -> walk -> "tags.1" missing in old -> added
 *     "email": missing in old -> added
 *
 * Time: O(N) where N = total number of keys in both objects (each visited
 * once). Space: O(depth) recursion + O(changes) output.
 */
function isPlainObject(v) {
  if (v === null || typeof v !== 'object') return false;
  const p = Object.getPrototypeOf(v);
  return p === Object.prototype || p === null;
}
const kindOf = (v) => (Array.isArray(v) ? 'array' : isPlainObject(v) ? 'object' : 'leaf');
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function sameLeaf(a, b) {
  if (a === b) return true; // also +0 === -0
  if (Number.isNaN(a) && Number.isNaN(b)) return true;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (a instanceof RegExp && b instanceof RegExp) return a.source === b.source && a.flags === b.flags;
  return false;
}

function diff(oldObj, newObj) {
  const changes = [];
  const seen = new WeakSet(); // guards against cycles in the OLD object

  function walk(a, b, path) {
    if (a === b) return;
    const ka = kindOf(a);
    const kb = kindOf(b);
    if (ka !== 'leaf' && ka === kb) {
      if (seen.has(a)) return;
      seen.add(a);
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
      for (const key of keys) {
        const childPath = path ? `${path}.${key}` : key;
        if (!hasOwn(b, key)) changes.push({ type: 'removed', path: childPath, from: a[key] });
        else if (!hasOwn(a, key)) changes.push({ type: 'added', path: childPath, to: b[key] });
        else walk(a[key], b[key], childPath);
      }
      return;
    }
    if (!sameLeaf(a, b)) changes.push({ type: 'changed', path: path || '(root)', from: a, to: b });
  }

  walk(oldObj, newObj, '');
  return changes;
}

// Deep equality built on the same rules (returns early on first difference).
function isEqual(a, b, seen = new WeakMap()) {
  if (a === b) return true;
  const ka = kindOf(a);
  if (ka === 'leaf' || ka !== kindOf(b)) return sameLeaf(a, b);
  if (seen.get(a) === b) return true; // already comparing this pair (cycle)
  seen.set(a, b);
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (!hasOwn(b, key) || !isEqual(a[key], b[key], seen)) return false;
  }
  return true;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Nested diff object instead of a path list:
 *       { age: { from: 25, to: 26 }, address: { city: { from, to } } }
 *     Pros: mirrors the data shape (nice for UI). Cons: harder to iterate.
 */
function diffNested(a, b) {
  const out = {};
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  for (const key of keys) {
    const va = a?.[key];
    const vb = b?.[key];
    if (isPlainObject(va) && isPlainObject(vb)) {
      const inner = diffNested(va, vb);
      if (Object.keys(inner).length) out[key] = inner;
    } else if (!isEqual(va, vb) || hasOwn(a, key) !== hasOwn(b, key)) {
      out[key] = { from: va, to: vb };
    }
  }
  return out;
}

/*
 * (b) Apply a diff (patch) to rebuild the new object — proves the diff is
 *     complete. This is the idea behind JSON Patch (RFC 6902) and React's
 *     reconciliation (diff old vs new, then apply minimal changes).
 */
function applyDiff(obj, changes) {
  const result = structuredClone(obj);
  for (const c of changes) {
    const parts = c.path.split('.');
    const last = parts.pop();
    const parent = parts.reduce((node, k) => node[k], result);
    if (c.type === 'removed') {
      if (Array.isArray(parent)) parent.length = Math.min(parent.length, Number(last));
      else delete parent[last];
    } else {
      parent[last] = c.to;
    }
  }
  return result;
}

/*
 * (c) Arrays as SETS (ignore order): compare with a Set of serialized items;
 *     useful for tags/permissions where order doesn't matter.
 */
function diffArrayAsSet(oldArr, newArr) {
  const oldSet = new Set(oldArr);
  const newSet = new Set(newArr);
  return {
    added: newArr.filter((x) => !oldSet.has(x)),
    removed: oldArr.filter((x) => !newSet.has(x)),
  };
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Approach 2. First clarify the output format and array rules, then write
 *   the recursive walk over the UNION of keys. Mention why JSON.stringify is
 *   not a reliable equality check (key order, undefined, NaN, Dates).
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why does {a:1,b:2} vs {b:2,a:1} fail with JSON.stringify? -> property
 *     order is insertion order; strings differ though data is equal.
 * Q2. Object.is vs ===? -> Object.is(NaN, NaN) is true; Object.is(0, -0) is
 *     false. === is the opposite for both.
 * Q3. Where is this used in frontend? -> "unsaved changes" warnings in forms
 *     (dirty fields), sending only changed fields in a PATCH request, audit
 *     logs, React.memo custom comparators, undo/redo.
 * Q4. Array diff by index gives noisy results when an item is inserted at
 *     the start. Better? -> match items by a stable id (like React keys), or
 *     use LCS (longest common subsequence) for minimal edits.
 * Q5. Performance on huge objects? -> reference check first (immutable data
 *     makes unchanged branches === so the walk skips them; that's why
 *     React/Redux like immutability).
 * Q6. Handle Map/Set? -> extend kindOf; compare sizes and entries.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Only iterating keys of ONE object -> misses added (or removed) keys.
 * 2. Using `a[key] === undefined` to mean "missing" -> confuses
 *    { x: undefined } with {}. Use hasOwnProperty / `in`.
 * 3. Recursing when one side is an object and the other an array/null ->
 *    wrong paths or crashes (Object.keys(null)). Check kinds match.
 * 4. typeof null === "object" -> treat null as a leaf.
 * 5. Comparing Dates with === -> always false for two Date objects.
 * 6. JSON.stringify for equality (see Q1).
 */

// ==========================================================================
// 7. RUN & TEST   (node 12-compare-objects-and-find-diff.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const oldUser = { name: 'Asha', age: 25, address: { city: 'Pune', zip: '411' }, tags: ['a'] };
const newUser = { name: 'Asha', age: 26, address: { city: 'Delhi', zip: '411' }, tags: ['a', 'b'], email: 'x@y' };

check('deep diff', diff(oldUser, newUser), [
  { type: 'changed', path: 'age', from: 25, to: 26 },
  { type: 'changed', path: 'address.city', from: 'Pune', to: 'Delhi' },
  { type: 'added', path: 'tags.1', to: 'b' },
  { type: 'added', path: 'email', to: 'x@y' },
]);
check('shallow diff (whole address)', diffShallow(oldUser, newUser).map((c) => c.path), ['age', 'address', 'tags', 'email']);
check('removed key', diff({ a: 1, b: 2 }, { a: 1 }), [{ type: 'removed', path: 'b', from: 2 }]);
check('no changes', diff(oldUser, structuredClone(oldUser)), []);
check('key order ignored', diff({ a: 1, b: 2 }, { b: 2, a: 1 }), []);
check('JSON.stringify trap (key order)', JSON.stringify({ a: 1, b: 2 }) === JSON.stringify({ b: 2, a: 1 }), false);
check('type change object -> number', diff({ a: { x: 1 } }, { a: 5 }), [{ type: 'changed', path: 'a', from: { x: 1 }, to: 5 }]);
check('null vs object', diff({ a: null }, { a: {} }).length, 1);
check('NaN equals NaN', diff({ n: NaN }, { n: NaN }), []);
check('Dates by time', diff({ d: new Date(0) }, { d: new Date(0) }), []);
check('Dates differ', diff({ d: new Date(0) }, { d: new Date(1000) }).length, 1);
check('undefined vs missing', diff({ u: undefined }, {}), [{ type: 'removed', path: 'u' }]);
check('root primitives', diff(1, 2), [{ type: 'changed', path: '(root)', from: 1, to: 2 }]);

check('isEqual deep true', isEqual(oldUser, structuredClone(oldUser)), true);
check('isEqual deep false', isEqual(oldUser, newUser), false);
check('isEqual array vs object', isEqual([1], { 0: 1 }), false);
check('isEqual NaN', isEqual([NaN], [NaN]), true);
const c1 = { v: 1 };
c1.self = c1;
const c2 = { v: 1 };
c2.self = c2;
check('isEqual cyclic', isEqual(c1, c2), true);

check('nested diff object', diffNested(oldUser, newUser), {
  age: { from: 25, to: 26 },
  address: { city: { from: 'Pune', to: 'Delhi' } },
  tags: { from: ['a'], to: ['a', 'b'] },
  email: { to: 'x@y' },
});

check('apply diff rebuilds new object', isEqual(applyDiff(oldUser, diff(oldUser, newUser)), newUser), true);
check('apply removed', applyDiff({ a: 1, b: 2, l: [1, 2, 3] }, diff({ a: 1, b: 2, l: [1, 2, 3] }, { a: 1, l: [1] })), { a: 1, l: [1] });

check('array as set', diffArrayAsSet(['read', 'write'], ['write', 'admin']), { added: ['admin'], removed: ['read'] });
