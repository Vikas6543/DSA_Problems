/**
 * ==========================================================================
 * Polyfills | Q06: Array.prototype.some and every Polyfills
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Array.prototype.mySome and Array.prototype.myEvery.
 *
 *    [1, 3, 4].mySome(x => x % 2 === 0)    -> true   (at least one even)
 *    [1, 3, 4].myEvery(x => x % 2 === 0)   -> false  (not all even)
 *    [].mySome(() => true)                 -> false
 *    [].myEvery(() => false)               -> true   (vacuous truth!)
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - Callback args: (element, index, array). thisArg becomes `this`.
 *    - Callback result is tested for TRUTHINESS.
 *    - some: returns true as soon as one callback is truthy (short-circuit);
 *      otherwise false. Empty array -> false.
 *    - every: returns false as soon as one callback is falsy; otherwise true.
 *      Empty array -> true ("all zero items pass" — vacuous truth).
 *    - Return value is always a real boolean (true/false), never the
 *      callback's raw value.
 *    - Holes are SKIPPED (ES5 methods use HasProperty).
 *    - Length read once. TypeError for non-function callback or null `this`.
 *
 *    WHY WE DON'T OVERWRITE NATIVE some / every:
 *    Replacing a built-in changes it for every script on the page, and our
 *    version is slower than the engine's. Polyfills only fill a missing
 *    method (`if (!Array.prototype.some)`). We use mySome/myEvery to compare.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: some = logical OR over the array,
 *      every = logical AND over the array. Both short-circuit.
 *    - Identifying the expected output: a boolean.
 *    - Thinking about a solution: loop and return early. Then notice every
 *      is just "not some(not predicate)" (De Morgan's law).
 *    - Edge cases: empty array (false vs true), holes, truthy non-boolean
 *      returns, callback side effects (count calls to prove short-circuit).
 */
"use strict"; // strict mode: `this` stays null/undefined instead of becoming globalThis

function toLength(value) {
  const n = Math.trunc(Number(value)) || 0;
  return Math.min(Math.max(n, 0), Number.MAX_SAFE_INTEGER);
}
function define(name, fn) {
  if (!Array.prototype[name]) {
    Object.defineProperty(Array.prototype, name, {
      value: fn, writable: true, configurable: true, enumerable: false,
    });
  }
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive first attempt)
// ==========================================================================
/*
 * Logic: use filter and compare lengths.
 *   some  -> this.filter(cb).length > 0
 *   every -> this.filter(cb).length === this.length
 *
 * Limitations:
 *   - No short-circuit: always calls the callback for every element.
 *   - every is WRONG for sparse arrays: [1, , 3].every(x => x > 0) is true
 *     natively, but filter gives length 2 !== 3 -> false.
 *
 * Dry run: [1, 3, 4] some(isEven): filter -> [4] length 1 > 0 -> true (3 calls)
 *
 * Time: O(n) always. Space: O(k) for the filtered array.
 */
define("mySomeNaive", function (cb) { return this.filter(cb).length > 0; });
define("myEveryNaive", function (cb) { return this.filter(cb).length === this.length; });

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (spec-faithful implementation)
// ==========================================================================
/*
 * some:
 *   for each EXISTING k: if (callback.call(thisArg, O[k], k, O)) return true;
 *   return false;
 * every:
 *   for each EXISTING k: if (!callback.call(thisArg, O[k], k, O)) return false;
 *   return true;
 *
 * Dry run: [2, 4, 5, 6].myEvery(isEven)
 *   k=0 2 even -> continue
 *   k=1 4 even -> continue
 *   k=2 5 odd  -> return false   (k=3 never checked)
 *
 * Time: O(n) worst case, best case O(1) thanks to early exit. Space: O(1).
 * WHY: short-circuiting is exactly how || and && behave — stop as soon as
 * the answer is known.
 */
function prepare(self, callback, name) {
  if (self == null) throw new TypeError(`Array.prototype.${name} called on null or undefined`);
  const O = Object(self);
  const len = toLength(O.length);
  if (typeof callback !== "function") throw new TypeError(callback + " is not a function");
  return { O, len };
}

define("mySome", function mySome(callback, thisArg) {
  const { O, len } = prepare(this, callback, "mySome");
  for (let k = 0; k < len; k++) {
    if (k in O && callback.call(thisArg, O[k], k, O)) return true;
  }
  return false;
});

define("myEvery", function myEvery(callback, thisArg) {
  const { O, len } = prepare(this, callback, "myEvery");
  for (let k = 0; k < len; k++) {
    if (k in O && !callback.call(thisArg, O[k], k, O)) return false;
  }
  return true;
});

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) every via some (De Morgan): every(p) === !some(x => !p(x))
 *    Pros: shows logical reasoning, reuses code.
 *    Cons: one extra function call per element (negligible).
 *
 * B) Using find/findIndex: some(p) === arr.findIndex(p) !== -1
 *    Cons: findIndex visits holes, some does not -> differs on sparse arrays.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 — two tiny loops. Then say
 * "every is also !some(not p)" as a bonus.
 */
function everyViaSome(arr, p, thisArg) {
  return !arr.mySome(function (x, i, a) { return !p.call(thisArg, x, i, a); });
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why does [].every(fn) return true? Vacuous truth: there is no element
 *     that fails, so "all pass" holds. [].some(fn) is false: none passes.
 * Q2. How to break out of a loop early with array methods? Use some (return
 *     true to stop) or every (return false to stop) instead of forEach.
 * Q3. some vs includes? includes checks a value with SameValueZero; some
 *     takes a predicate.
 * Q4. Check if all fields of a form are filled: Object.values(form).every(Boolean).
 * Q5. Does some return the matching element? No — boolean only; use find for that.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Returning the callback value instead of true/false.
 * 2. Getting the empty-array results backwards.
 * 3. No early return -> loses the main benefit.
 * 4. every via filter().length === length -> wrong with holes.
 * 5. Arrow function as the method -> wrong `this`.
 * 6. Using every on a huge array and returning undefined from the callback
 *    by accident (missing `return` in a block body) -> every returns false.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
  if (!ok) console.log("   expected:", expected, " got:", actual);
}

const isEven = (x) => x % 2 === 0;
const cases = [[1, 3, 4], [2, 4], [1, 3], [], [2, , 4], [1, , 3]];
for (const c of cases) {
  check(`some  ${JSON.stringify(c)}`, c.mySome(isEven), c.some(isEven));
  check(`every ${JSON.stringify(c)}`, c.myEvery(isEven), c.every(isEven));
}
check("returns real boolean", [1].mySome(() => "yes"), [1].some(() => "yes"));

let calls = 0;
[2, 4, 5, 6].myEvery((x) => { calls++; return isEven(x); });
check("every short-circuits (3 calls)", calls, 3);
calls = 0;
[1, 2, 3].mySome((x) => { calls++; return isEven(x); });
check("some short-circuits (2 calls)", calls, 2);

check(
  "thisArg",
  [5, 6].mySome(function (x) { return x > this.min; }, { min: 5 }),
  [5, 6].some(function (x) { return x > this.min; }, { min: 5 })
);
check("every via some", [everyViaSome([2, 4], isEven), everyViaSome([2, 3], isEven)], [true, false]);
check("naive every wrong on holes (limitation)", [1, , 3].myEveryNaive((x) => x > 0), false);
check("native every on same input", [1, , 3].every((x) => x > 0), true);

function errName(fn) { try { fn(); return "no error"; } catch (e) { return e.name; } }
check("bad callback TypeError", errName(() => [1].mySome({})), errName(() => [1].some({})));
check("null this TypeError", errName(() => Array.prototype.myEvery.call(null, isEven)), "TypeError");
