/**
 * ==========================================================================
 * Polyfills | Q07: Array.prototype.flat Polyfill
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Array.prototype.myFlat(depth = 1).
 *
 *    [1, [2, [3, [4]]]].myFlat()          -> [1, 2, [3, [4]]]
 *    [1, [2, [3, [4]]]].myFlat(2)         -> [1, 2, 3, [4]]
 *    [1, [2, [3, [4]]]].myFlat(Infinity)  -> [1, 2, 3, 4]
 *    [1, , [2, , 3]].myFlat()             -> [1, 2, 3]   (holes removed)
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - No callback. Single optional argument `depth`:
 *        undefined -> 1; otherwise ToIntegerOrInfinity(depth)
 *        (so "2" -> 2, NaN -> 0, 1.9 -> 1, negative -> treated as 0).
 *      depth 0 -> a shallow copy (still removes holes at the top level!).
 *    - Only real arrays are flattened (IsArray check). Array-like objects
 *      ({0: 1, length: 1}) and strings are NOT spread.
 *    - Holes are SKIPPED at every level that is processed -> result is dense.
 *      `undefined` and `null` elements are kept.
 *    - Returns a NEW array; original untouched.
 *    - Errors: TypeError when `this` is null/undefined. (Deep nesting can
 *      cause a RangeError stack overflow in recursive implementations.)
 *    - Related: flatMap(fn) = map then flat(1).
 *
 *    WHY WE DON'T OVERWRITE NATIVE flat:
 *    It is used across libraries; a replacement with a slightly different
 *    depth or hole rule would break their output for everyone. (History:
 *    flat was almost called "flatten" but MooTools had already patched
 *    Array.prototype.flatten on many websites — "SmooshGate". That's exactly
 *    the danger of modifying built-ins.) We use the name myFlat.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: open up nested arrays up to `depth` levels.
 *      Ask: default depth? Infinity allowed? holes?
 *    - Identifying the expected output: a new, dense array.
 *    - Thinking about a solution: recursion is natural — for each item, if
 *      it's an array and depth > 0, flatten it with depth-1; else push it.
 *      Then improve: iterative stack to avoid stack overflow.
 *    - Edge cases: depth 0, negative depth, Infinity, string depth, holes,
 *      empty nested arrays [[]], array-likes, very deep nesting.
 */
"use strict"; // strict mode: `this` stays null/undefined instead of becoming globalThis

function define(name, fn) {
  if (!Array.prototype[name]) {
    Object.defineProperty(Array.prototype, name, {
      value: fn, writable: true, configurable: true, enumerable: false,
    });
  }
}
function toDepth(depth) {
  if (depth === undefined) return 1;
  const n = Number(depth);
  if (Number.isNaN(n)) return 0;
  if (n === Infinity) return Infinity;
  return Math.max(Math.trunc(n), 0) || 0; // -Infinity -> 0
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive first attempt)
// ==========================================================================
/*
 * Logic: fully flatten with recursion, ignoring depth:
 *   for each item: Array.isArray(item) ? push(...flatten(item)) : push(item)
 *
 * Limitations:
 *   - Ignores depth (always Infinity).
 *   - for...of yields holes as undefined -> holes become `undefined`
 *     in the result instead of disappearing.
 *   - push(...bigArray) can hit "Maximum call stack size" on huge arrays.
 *
 * Dry run: [1, [2, [3]]]
 *   1 -> [1]
 *   [2,[3]] -> recurse -> 2, [3] -> recurse -> 3  => [1, 2, 3]
 *
 * Time: O(N) where N = total number of elements at all levels.
 * Space: O(N) result + O(d) recursion stack (d = nesting depth).
 */
define("myFlatNaive", function () {
  const out = [];
  for (const item of this) {
    if (Array.isArray(item)) out.push(...item.myFlatNaive());
    else out.push(item);
  }
  return out;
});

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (spec-faithful implementation)
// ==========================================================================
/*
 * Logic (mirrors spec's FlattenIntoArray):
 *   helper(target, source, depth):
 *     for k in 0..source.length-1:
 *       if (!(k in source)) continue;            // skip holes
 *       el = source[k]
 *       if (depth > 0 && Array.isArray(el)) helper(target, el, depth - 1)
 *       else target.push(el)
 *   myFlat(depth) -> helper([], Object(this), toDepth(depth))
 *
 *   We pass the SAME target array down instead of returning new arrays and
 *   spreading them -> no extra copies.
 *
 * Dry run: [1, [2, [3, [4]]]].myFlat(2)
 *   depth 2: 1 -> push         target [1]
 *            [2,[3,[4]]] array, recurse depth 1
 *     depth 1: 2 -> push       target [1,2]
 *              [3,[4]] array, recurse depth 0
 *       depth 0: 3 -> push     target [1,2,3]
 *                [4] array but depth 0 -> push as-is  target [1,2,3,[4]]
 *
 * Time: O(N) — every element at the processed levels is touched once.
 * Space: O(N) for the result + O(d) recursion.
 * WHY better: depth support, holes skipped, no spread copies.
 */
function flattenInto(target, source, depth) {
  const len = source.length;
  for (let k = 0; k < len; k++) {
    if (!(k in source)) continue;
    const el = source[k];
    if (depth > 0 && Array.isArray(el)) {
      flattenInto(target, el, depth - 1);
    } else {
      target.push(el);
    }
  }
  return target;
}

define("myFlat", function myFlat(depth) {
  if (this == null) throw new TypeError("Array.prototype.myFlat called on null or undefined");
  return flattenInto([], Object(this), toDepth(depth));
});

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Iterative with an explicit stack (no recursion -> no stack overflow):
 *    Push [element, depth] pairs in REVERSE so we pop them in order.
 *    Pros: safe for 100k-level nesting. Cons: a bit harder to read.
 *
 * B) reduce + concat (classic one-liner):
 *      const flat = (arr, d = 1) => d > 0
 *        ? arr.reduce((acc, x) => acc.concat(Array.isArray(x) ? flat(x, d - 1) : x), [])
 *        : arr.slice();
 *    Pros: short, interview-friendly. Cons: concat creates a new array each
 *    step (O(N^2) worst case); slice() at depth 0 keeps holes (native removes them).
 *
 * C) toString trick: [1,[2,[3]]].toString().split(",").map(Number)
 *    Only works for numbers; breaks strings with commas, objects, etc. Avoid.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (recursive with depth).
 * If asked "what about very deep arrays?", switch to the iterative stack.
 */
function flatIterative(arr, depth = 1) {
  const d0 = toDepth(depth);
  const result = [];
  const stack = [];
  for (let i = arr.length - 1; i >= 0; i--) if (i in arr) stack.push([arr[i], d0]);
  while (stack.length) {
    const [el, d] = stack.pop();
    if (d > 0 && Array.isArray(el)) {
      for (let i = el.length - 1; i >= 0; i--) if (i in el) stack.push([el[i], d - 1]);
    } else {
      result.push(el);
    }
  }
  return result;
}

function flatReduce(arr, d = 1) {
  return d > 0
    ? arr.reduce((acc, x) => acc.concat(Array.isArray(x) ? flatReduce(x, d - 1) : [x]), [])
    : arr.slice();
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Implement flatMap. arr.myMap(fn, thisArg).myFlat(1) — only one level.
 * Q2. Flatten a nested OBJECT into dot-keys ({a:{b:1}} -> {"a.b":1})? Same
 *     recursion idea with a path prefix.
 * Q3. How to avoid stack overflow? Iterative stack (Approach 3A).
 * Q4. Does flat flatten array-likes or strings? No — only Array.isArray values.
 * Q5. What does [1, , 2].flat(0) return? [1, 2] — holes removed even at depth 0.
 * Q6. Flatten without knowing depth? Pass Infinity.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Ignoring depth (always flattening fully).
 * 2. `if (!depth) depth = 1` -> breaks depth 0 (0 is falsy!). Check undefined.
 * 3. Using `instanceof Array` -> fails for arrays from another iframe/realm;
 *    use Array.isArray.
 * 4. Keeping holes as undefined (for...of / spread turns holes into undefined).
 * 5. push(...hugeArray) -> RangeError for very large arrays.
 * 6. Mutating the original array (e.g. splice-based flatten).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
  if (!ok) console.log("   expected:", expected, " got:", actual);
}
function shape(arr) { // shows holes explicitly
  return Array.from({ length: arr.length }, (_, i) => (i in arr ? arr[i] : "<hole>"));
}

const nested = [1, [2, [3, [4]]]];
for (const d of [undefined, 0, 1, 2, Infinity, "2", -1, NaN, 1.9]) {
  check(`myFlat(${String(d)}) vs native`, nested.myFlat(d), nested.flat(d));
}
check("holes removed", shape([1, , [2, , 3]].myFlat()), shape([1, , [2, , 3]].flat()));
check("holes removed at depth 0", shape([1, , 2].myFlat(0)), shape([1, , 2].flat(0)));
check("undefined/null kept", shape([undefined, [null]].myFlat()), shape([undefined, [null]].flat()));
check("empty nested", [[], [[]]].myFlat(), [[], [[]]].flat());
const arrayLike = { 0: "x", length: 1 };
check("array-like not flattened", [arrayLike, "ab"].myFlat().length, [arrayLike, "ab"].flat().length);

for (const d of [1, 2, Infinity]) {
  check(`iterative depth ${d}`, flatIterative(nested, d), nested.flat(d));
}
check("iterative skips holes", shape(flatIterative([1, , [2, , 3]])), [1, 2, 3]);
check("reduce+concat alternative", flatReduce(nested, Infinity), [1, 2, 3, 4]);
check("naive ignores depth (limitation)", nested.myFlatNaive(), [1, 2, 3, 4]);
check("naive turns holes into undefined (limitation)", shape([1, , 2].myFlatNaive()).length, 3);

// very deep array: iterative handles it, recursion might overflow
let deep = [0];
for (let i = 0; i < 20000; i++) deep = [deep];
check("iterative handles 20000 levels", flatIterative(deep, Infinity), [0]);

function errName(fn) { try { fn(); return "no error"; } catch (e) { return e.name; } }
check("null this TypeError", errName(() => Array.prototype.myFlat.call(null)), "TypeError");
