/**
 * ==========================================================================
 * Polyfills | Q08: Array.prototype.includes and indexOf Polyfills
 * Difficulty: Beginner
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Array.prototype.myIncludes(value, fromIndex) and
 *    Array.prototype.myIndexOf(value, fromIndex).
 *
 *    [1, 2, 3].myIncludes(2)        -> true
 *    [1, 2, 3].myIndexOf(3)         -> 2
 *    [NaN].myIncludes(NaN)          -> true
 *    [NaN].myIndexOf(NaN)           -> -1     <- the famous difference
 *    [1, 2, 3].myIncludes(1, -2)    -> false  (search starts at index 1)
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - No callback, no thisArg. Args: (searchElement, fromIndex = 0).
 *    - fromIndex: converted to integer. Negative -> len + fromIndex
 *      (clamped to 0). If fromIndex >= len -> includes false / indexOf -1.
 *    - COMPARISON:
 *        indexOf  uses Strict Equality (===)  -> NaN !== NaN, so never found.
 *        includes uses SameValueZero          -> NaN equals NaN; +0 equals -0.
 *    - HOLES:
 *        indexOf skips holes (HasProperty check) -> [ , ].indexOf(undefined) = -1
 *        includes reads holes as undefined      -> [ , ].includes(undefined) = true
 *    - Return: includes -> boolean; indexOf -> index or -1.
 *    - Errors: TypeError only if `this` is null/undefined.
 *
 *    WHY WE DON'T OVERWRITE NATIVE includes / indexOf:
 *    These are used everywhere (string checks, guards, dedupe). Changing the
 *    NaN or hole behaviour globally would silently change other code. Real
 *    polyfills only install when missing; we use "my" names to compare.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: linear search with a start position.
 *      Ask: should NaN be found? negative fromIndex?
 *    - Identifying the expected output: boolean vs number.
 *    - Thinking about a solution: compute start index, loop, compare.
 *      The ONLY real differences between the two are: comparison algorithm,
 *      hole handling and return type.
 *    - Edge cases: NaN, -0 vs +0, negative fromIndex, fromIndex beyond length,
 *      holes, undefined values, objects (compared by reference).
 */
"use strict"; // strict mode: `this` stays null/undefined instead of becoming globalThis

function toLength(value) {
  const n = Math.trunc(Number(value)) || 0;
  return Math.min(Math.max(n, 0), Number.MAX_SAFE_INTEGER);
}
function toIntegerOrInfinity(v) {
  const n = Number(v);
  if (Number.isNaN(n) || n === 0) return 0;
  if (!Number.isFinite(n)) return n;
  return Math.trunc(n);
}
function startIndex(fromIndex, len) {
  let n = toIntegerOrInfinity(fromIndex);
  if (n < 0) n = Math.max(len + n, 0);
  return n;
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
 * Logic: loop from 0, compare with ===, return index / true.
 *
 * Limitations:
 *   - Ignores fromIndex.
 *   - includes built on === cannot find NaN.
 *
 * Dry run: [1, 2, 3] indexOf 3: i=0 no, i=1 no, i=2 yes -> 2
 *
 * Time: O(n) — doubles when the array doubles. Space: O(1).
 */
define("myIndexOfNaive", function (value) {
  for (let i = 0; i < this.length; i++) if (this[i] === value) return i;
  return -1;
});
define("myIncludesNaive", function (value) {
  return this.myIndexOfNaive(value) !== -1;
});

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (spec-faithful implementation)
// ==========================================================================
/*
 * SameValueZero(a, b): a === b || (a !== a && b !== b)
 *   (`x !== x` is only true for NaN — a classic trick; Number.isNaN also works.)
 *
 * indexOf:
 *   len == 0 -> -1; k = startIndex(fromIndex); if k >= len -> -1
 *   for k..len-1: if (k in O && O[k] === value) return k
 * includes:
 *   same, but NO `k in O` check and uses sameValueZero.
 *
 * Dry run: [1, NaN, 3].myIncludes(NaN)
 *   k=0: SVZ(1, NaN) false
 *   k=1: SVZ(NaN, NaN) -> NaN !== NaN && NaN !== NaN -> true -> return true
 * Dry run: [1, 2, 3].myIndexOf(1, -2)
 *   len 3, fromIndex -2 -> 3 + (-2) = 1 -> search from index 1 -> -1
 *
 * Time: O(n). Space: O(1).
 * WHY: we copy the two spec differences precisely (comparison + holes).
 */
function sameValueZero(a, b) {
  return a === b || (a !== a && b !== b);
}

define("myIndexOf", function myIndexOf(searchElement, fromIndex) {
  if (this == null) throw new TypeError("Array.prototype.myIndexOf called on null or undefined");
  const O = Object(this);
  const len = toLength(O.length);
  if (len === 0) return -1;
  let k = startIndex(fromIndex, len);
  for (; k < len; k++) {
    if (k in O && O[k] === searchElement) return k;
  }
  return -1;
});

define("myIncludes", function myIncludes(searchElement, fromIndex) {
  if (this == null) throw new TypeError("Array.prototype.myIncludes called on null or undefined");
  const O = Object(this);
  const len = toLength(O.length);
  if (len === 0) return false;
  let k = startIndex(fromIndex, len);
  for (; k < len; k++) {
    if (sameValueZero(O[k], searchElement)) return true;
  }
  return false;
});

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) lastIndexOf: search backwards; negative fromIndex also counts from end.
 *
 * B) includes via some(): arr.some(x => Object.is(x, v) || (x === 0 && v === 0))
 *    Cons: some skips holes, so [ , ].includes(undefined) would differ.
 *
 * C) Set for MANY lookups: new Set(arr).has(v) — Set also uses
 *    SameValueZero. O(n) build once, then O(1) per lookup.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2, then mention the Set trick
 * if they ask "what if we search a lot?".
 */
function lastIndexOf(arr, value, fromIndex) {
  const len = toLength(arr.length);
  if (len === 0) return -1;
  let k = fromIndex === undefined ? len - 1 : toIntegerOrInfinity(fromIndex);
  k = k >= 0 ? Math.min(k, len - 1) : len + k;
  for (; k >= 0; k--) if (k in arr && arr[k] === value) return k;
  return -1;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why does [NaN].indexOf(NaN) return -1? indexOf uses ===, and NaN is
 *     never === to anything, even itself.
 * Q2. Object.is vs SameValueZero? Object.is(+0, -0) is false; SameValueZero
 *     treats them equal. includes uses SameValueZero.
 * Q3. Can includes find objects? Only the same reference: [{a:1}].includes({a:1}) is false.
 * Q4. How to find an object by property? findIndex / some with a predicate.
 * Q5. String.prototype.includes — different method: substring search, throws
 *     on RegExp argument.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Implementing includes with === -> NaN not found.
 * 2. Using Object.is -> -0 and +0 treated as different (wrong for includes).
 * 3. Ignoring negative fromIndex or not clamping it to 0.
 * 4. `if (arr.indexOf(x))` -> index 0 is falsy! Use `!== -1` or includes.
 * 5. Skipping holes in includes (it should see them as undefined).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
  if (!ok) console.log("   expected:", expected, " got:", actual);
}

const obj = { a: 1 };
const tests = [
  [[1, 2, 3], 2],
  [[1, 2, 3], 4],
  [[NaN], NaN],
  [[0], -0],
  [[-0], 0],
  [[1, , 3], undefined],
  [[undefined], undefined],
  [[obj], obj],
  [[{ a: 1 }], { a: 1 }],
  [[], 1],
];
for (const [arr, v] of tests) {
  const label = `${JSON.stringify(arr)} / ${String(v)}`;
  check(`includes ${label}`, arr.myIncludes(v), arr.includes(v));
  check(`indexOf  ${label}`, arr.myIndexOf(v), arr.indexOf(v));
}
for (const from of [-2, -10, 1, 3, 10, "1", NaN, 1.7]) {
  check(`fromIndex ${String(from)} includes`, [1, 2, 3].myIncludes(1, from), [1, 2, 3].includes(1, from));
  check(`fromIndex ${String(from)} indexOf`, [1, 2, 3, 1].myIndexOf(1, from), [1, 2, 3, 1].indexOf(1, from));
}
check("lastIndexOf", lastIndexOf([1, 2, 1, 2], 2), [1, 2, 1, 2].lastIndexOf(2));
check("lastIndexOf negative from", lastIndexOf([1, 2, 1, 2], 2, -2), [1, 2, 1, 2].lastIndexOf(2, -2));
check("Set uses SameValueZero too", new Set([NaN]).has(NaN), true);
check("naive includes misses NaN (limitation)", [NaN].myIncludesNaive(NaN), false);
check("array-like", Array.prototype.myIncludes.call({ 0: "x", length: 1 }, "x"), true);

function errName(fn) { try { fn(); return "no error"; } catch (e) { return e.name; } }
check("null this TypeError", errName(() => Array.prototype.myIncludes.call(null, 1)), "TypeError");
