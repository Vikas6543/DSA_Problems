/**
 * ==========================================================================
 * Polyfills | Q02: Array.prototype.map Polyfill
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Array.prototype.myMap that behaves like the native map.
 *
 *    [1, 2, 3].myMap(x => x * 2)            -> [2, 4, 6]
 *    ["a", "b"].myMap((x, i) => x + i)      -> ["a0", "b1"]
 *    [1, , 3].myMap(x => x * 10)            -> [10, <1 empty item>, 30]
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - Callback args: (element, index, array).
 *    - thisArg (2nd param) becomes `this` in the callback (not for arrows).
 *    - Returns a NEW array with the SAME length as the original.
 *      The original array is not modified (unless the callback mutates it).
 *    - Holes: callback is NOT called for holes, and the hole is PRESERVED
 *      in the result (result has the same length, index stays empty).
 *    - Length is read once at the start.
 *    - Errors: TypeError if callback is not a function; TypeError if called
 *      on null/undefined.
 *    - (Advanced detail: native uses ArraySpeciesCreate, so subclasses of
 *      Array get a subclass instance back. We mention it, but we use
 *      `new Array(len)` which is what interviewers expect.)
 *
 *    WHY WE DON'T OVERWRITE NATIVE map:
 *    Array.prototype.map is used by nearly every library (React rendering
 *    lists, lodash, etc.). Replacing it globally risks subtle bugs and is
 *    slower than the engine's optimised C++ version. Real polyfills guard
 *    with `if (!Array.prototype.map)`. We use the name myMap so we can
 *    compare our result with the native one side by side.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "Make a new array where each slot is
 *      callback(old slot)". Ask: holes? thisArg? array-likes?
 *    - Identifying the expected output: a new array, same length.
 *    - Thinking about a solution: create empty result, loop, push the
 *      transformed value. Then notice push() breaks holes -> use index
 *      assignment into a pre-sized array.
 *    - Edge cases: empty array, holes, undefined elements (must be mapped!),
 *      callback not a function, callback mutating the array, array-likes.
 */
"use strict"; // strict mode: `this` stays null/undefined instead of becoming globalThis

function toLength(value) {
  const n = Math.trunc(Number(value)) || 0;
  return Math.min(Math.max(n, 0), Number.MAX_SAFE_INTEGER);
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive first attempt)
// ==========================================================================
/*
 * Logic: create [], loop over every index, push cb(this[i], i, this).
 *
 * Limitations:
 *   - push() compacts holes: [1, , 3] -> callback is called on the hole with
 *     undefined, and the result has no hole (differs from native).
 *   - No thisArg, no validation.
 *
 * Dry run on [1, 2, 3] with x => x * 2:
 *   i=0 push 2 -> [2]
 *   i=1 push 4 -> [2, 4]
 *   i=2 push 6 -> [2, 4, 6]
 *
 * Time: O(n) — one callback call per index.
 * Space: O(n) — the new result array grows with the input.
 */
Object.defineProperty(Array.prototype, "myMapNaive", {
  value: function (cb) {
    const result = [];
    for (let i = 0; i < this.length; i++) {
      result.push(cb(this[i], i, this));
    }
    return result;
  },
  writable: true,
  configurable: true,
  enumerable: false,
});

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (spec-faithful implementation)
// ==========================================================================
/*
 * Logic:
 *   1. Guard null/undefined `this`, convert with Object(this).
 *   2. len = length (once). Validate callback.
 *   3. A = new Array(len)  -> pre-sized, all holes initially.
 *   4. For each k that EXISTS (k in O): A[k] = cb.call(thisArg, O[k], k, O).
 *      Missing indexes stay holes in A -> holes preserved.
 *   5. Return A.
 *
 * Dry run: [1, , 3].myMap(x => x * 10)
 *   len = 3, A = [ <3 empty> ]
 *   k=0 exists -> A[0] = 10
 *   k=1 hole   -> skip, A[1] stays empty
 *   k=2 exists -> A[2] = 30
 *   result [10, <1 empty item>, 30]   (same as native)
 *
 * Time: O(n). Space: O(n) for the output.
 * WHY it works: pre-sizing + index assignment keeps positions aligned with
 * the source, which is exactly what map promises: "same shape, new values".
 */
if (!Array.prototype.myMap) {
  Object.defineProperty(Array.prototype, "myMap", {
    value: function myMap(callback, thisArg) {
      if (this == null) {
        throw new TypeError("Array.prototype.myMap called on null or undefined");
      }
      const O = Object(this);
      const len = toLength(O.length);
      if (typeof callback !== "function") {
        throw new TypeError(callback + " is not a function");
      }
      const A = new Array(len);
      for (let k = 0; k < len; k++) {
        if (k in O) {
          A[k] = callback.call(thisArg, O[k], k, O);
        }
      }
      return A;
    },
    writable: true,
    configurable: true,
    enumerable: false,
  });
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Using reduce:
 *      arr.reduce((acc, x, i, a) => { acc[i] = cb.call(thisArg, x, i, a); return acc; }, new Array(arr.length))
 *    Pros: short, shows you understand reduce. reduce also skips holes, and
 *    since we assign by index, holes are kept.
 *    Cons: depends on another built-in; interviewers usually ban that.
 *
 * B) Using forEach + index assignment: same as reduce, same caveat.
 *
 * C) Array.from(arr, cb): Array.from does NOT skip holes (treats them as
 *    undefined), so it differs from map on sparse arrays.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (plain loop). It has no
 * dependency on other array methods and you can explain each spec step.
 */
function mapWithReduce(arr, cb, thisArg) {
  return arr.reduce((acc, x, i, a) => {
    acc[i] = cb.call(thisArg, x, i, a);
    return acc;
  }, new Array(arr.length));
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Output of ["1", "2", "3"].map(parseInt)?
 *     [1, NaN, NaN] — map passes (value, index): parseInt("2", 1) -> NaN,
 *     parseInt("3", 2) -> NaN. Fix: .map(Number) or .map(s => parseInt(s, 10)).
 * Q2. Does map mutate the original array? No, unless the callback does.
 * Q3. map vs forEach? map returns a new array; use forEach only for side effects.
 * Q4. What does [, , ].map(() => 1) return? [ <2 empty items> ] — callback never runs.
 * Q5. How to map with async functions? await Promise.all(arr.map(async x => ...)).
 * Q6. How to make it chainable? It already is: it returns an array.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Arrow function as the method: `Array.prototype.myMap = (cb) => {...}`
 *    -> `this` is not the array.
 * 2. Using push() -> breaks hole positions.
 * 3. Forgetting to return the new array (returns undefined).
 * 4. Mutating `this` (this[i] = cb(...)) instead of building a new array.
 * 5. Skipping `undefined` elements with `if (this[i] !== undefined)` — real
 *    undefined values must be mapped; only holes are skipped.
 * 6. Ignoring thisArg.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
  if (!ok) console.log("   expected:", expected, " got:", actual);
}
// describe holes explicitly (JSON.stringify shows holes as null)
function shape(arr) {
  return Array.from({ length: arr.length }, (_, i) => (i in arr ? arr[i] : "<hole>"));
}

const double = (x) => x * 2;
check("basic", [1, 2, 3].myMap(double), [1, 2, 3].map(double));
check("empty", [].myMap(double), [].map(double));
check("holes preserved", shape([1, , 3].myMap(double)), shape([1, , 3].map(double)));
check("undefined element is mapped", [undefined].myMap((x) => typeof x), [undefined].map((x) => typeof x));
check("index + array args", ["a", "b"].myMap((x, i, a) => x + i + a.length), ["a", "b"].map((x, i, a) => x + i + a.length));

const ctx = { factor: 3 };
check(
  "thisArg",
  [1, 2].myMap(function (x) { return x * this.factor; }, ctx),
  [1, 2].map(function (x) { return x * this.factor; }, ctx)
);
check("parseInt trap same as native", ["1", "2", "3"].myMap(parseInt), ["1", "2", "3"].map(parseInt));
check("array-like", Array.prototype.myMap.call({ 0: 1, 1: 2, length: 2 }, double), [2, 4]);
check("reduce alternative", shape(mapWithReduce([1, , 3], double)), shape([1, , 3].map(double)));
check("naive breaks holes (limitation)", shape([1, , 3].myMapNaive(double)), [2, NaN, 6]);

const original = [1, 2];
original.myMap(double);
check("original unchanged", original, [1, 2]);

function errName(fn) { try { fn(); return "no error"; } catch (e) { return e.name; } }
check("bad callback TypeError", errName(() => [1].myMap(null)), errName(() => [1].map(null)));
check("null this TypeError", errName(() => Array.prototype.myMap.call(undefined, double)), "TypeError");
