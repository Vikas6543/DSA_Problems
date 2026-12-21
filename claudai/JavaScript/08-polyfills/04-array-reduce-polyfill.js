/**
 * ==========================================================================
 * Polyfills | Q04: Array.prototype.reduce Polyfill
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Array.prototype.myReduce that behaves like native reduce.
 *
 *    [1, 2, 3].myReduce((acc, x) => acc + x, 0)   -> 6
 *    [1, 2, 3].myReduce((acc, x) => acc + x)      -> 6  (acc starts as 1, loop starts at index 1)
 *    [].myReduce((a, b) => a + b)                 -> TypeError: Reduce of empty array with no initial value
 *    [].myReduce((a, b) => a + b, 10)             -> 10 (callback never called)
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - Callback args: (accumulator, currentValue, currentIndex, array).
 *    - NO thisArg parameter (unlike map/filter). The 2nd param is initialValue.
 *    - "Was an initial value passed?" is decided by ARGUMENT COUNT
 *      (arguments.length >= 2), NOT by `initialValue !== undefined`.
 *      So [1,2].reduce(fn, undefined) really starts with acc = undefined.
 *    - No initial value: acc = first EXISTING element (holes skipped), and
 *      the loop starts at the index after it.
 *    - Empty array (or only holes) + no initial value -> TypeError.
 *    - One element + no initial value -> that element is returned, callback
 *      is never called.
 *    - Holes are skipped. Length read once.
 *    - TypeError if callback is not a function or `this` is null/undefined.
 *    - Returns the final accumulator (any type).
 *
 *    WHY WE DON'T OVERWRITE NATIVE reduce:
 *    Overwriting a built-in changes it for all code on the page (frameworks,
 *    libraries). Any difference from the spec (e.g. the `undefined` initial
 *    value case) would cause hard-to-trace bugs. Polyfills only fill gaps:
 *    `if (!Array.prototype.reduce)`. We name ours myReduce to compare.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "fold" the array into ONE value by
 *      repeatedly combining acc with the next item.
 *    - Identifying the expected output: anything — number, object, array.
 *    - Thinking about a solution: acc = initial; loop; acc = cb(acc, x, i, arr).
 *      Then handle the tricky part: no initial value.
 *    - Edge cases: empty array with/without initial, single element, holes
 *      at the start ([, , 5]), initialValue explicitly undefined, non-function.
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
 * Logic:
 *   let acc = initial === undefined ? this[0] : initial;
 *   start at 1 if no initial, else 0.
 *
 * Limitations:
 *   - `initial === undefined` check is WRONG: reduce(fn, undefined) should
 *     start with acc = undefined at index 0.
 *   - Empty array without initial returns undefined instead of throwing.
 *   - Holes at the start: [, 5].reduce(fn) should start with acc = 5.
 *
 * Dry run on [1, 2, 3], (a, b) => a + b, no initial:
 *   acc = 1 (index 0), i=1: acc = 1+2 = 3, i=2: acc = 3+3 = 6 -> 6
 *
 * Time: O(n). Space: O(1) (besides whatever the accumulator holds).
 */
Object.defineProperty(Array.prototype, "myReduceNaive", {
  value: function (cb, initial) {
    let acc = initial === undefined ? this[0] : initial;
    let start = initial === undefined ? 1 : 0;
    for (let i = start; i < this.length; i++) acc = cb(acc, this[i], i, this);
    return acc;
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
 *   1. Guard `this`, O = Object(this), len once, validate callback.
 *   2. hasInitial = arguments.length >= 2.
 *   3. If hasInitial -> acc = initialValue, k = 0.
 *      Else -> scan forward to the first index that EXISTS. If none,
 *      throw TypeError("Reduce of empty array with no initial value").
 *      acc = O[thatIndex], k = thatIndex + 1.
 *   4. For remaining k: if (k in O) acc = cb(acc, O[k], k, O).
 *   5. Return acc.
 *
 *   Note: we use a regular `function` (not arrow) so `arguments` works.
 *   Using rest params `(callback, ...rest)` + rest.length is a clean alternative.
 *
 * Dry run: [, , 5, 6].myReduce((a, b) => a + b)
 *   hasInitial = false
 *   k=0 hole, k=1 hole, k=2 exists -> acc = 5, k = 3
 *   k=3 exists -> acc = 5 + 6 = 11
 *   return 11
 *
 * Dry run: [].myReduce(fn)  -> scan finds nothing -> TypeError.
 *
 * Time: O(n). Space: O(1).
 * WHY it works: it copies the spec's exact two decisions — "was an initial
 * value supplied (by count)?" and "find the first present element".
 */
if (!Array.prototype.myReduce) {
  Object.defineProperty(Array.prototype, "myReduce", {
    value: function myReduce(callback /*, initialValue */) {
      if (this == null) {
        throw new TypeError("Array.prototype.myReduce called on null or undefined");
      }
      const O = Object(this);
      const len = toLength(O.length);
      if (typeof callback !== "function") {
        throw new TypeError(callback + " is not a function");
      }
      let k = 0;
      let acc;
      if (arguments.length >= 2) {
        acc = arguments[1];
      } else {
        while (k < len && !(k in O)) k++;
        if (k >= len) {
          throw new TypeError("Reduce of empty array with no initial value");
        }
        acc = O[k];
        k++;
      }
      for (; k < len; k++) {
        if (k in O) {
          acc = callback(acc, O[k], k, O);
        }
      }
      return acc;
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
 * A) reduceRight polyfill: same logic but iterate from len-1 down to 0.
 *    Common follow-up. Shown below.
 *
 * B) Recursive reduce (functional style):
 *      const rec = (arr, fn, acc, i = 0) => i >= arr.length ? acc : rec(arr, fn, fn(acc, arr[i], i, arr), i + 1);
 *    Pros: elegant. Cons: stack overflow for big arrays; ignores holes rule.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 loop. Say out loud
 * "I check arguments.length, not undefined" — interviewers look for that.
 */
function reduceRight(arr, callback, ...rest) {
  const O = Object(arr);
  const len = toLength(O.length);
  if (typeof callback !== "function") throw new TypeError(callback + " is not a function");
  let k = len - 1;
  let acc;
  if (rest.length >= 1) {
    acc = rest[0];
  } else {
    while (k >= 0 && !(k in O)) k--;
    if (k < 0) throw new TypeError("Reduce of empty array with no initial value");
    acc = O[k--];
  }
  for (; k >= 0; k--) if (k in O) acc = callback(acc, O[k], k, O);
  return acc;
}

function reduceRecursive(arr, fn, acc, i = 0) {
  return i >= arr.length ? acc : reduceRecursive(arr, fn, fn(acc, arr[i], i, arr), i + 1);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Implement map / filter using reduce. (acc.push(fn(x)) / if (pred(x)) acc.push(x)).
 * Q2. Group by with reduce: arr.reduce((g, x) => ((g[key(x)] ||= []).push(x), g), {}).
 * Q3. Why always pass an initial value? Safer: avoids the empty-array
 *     TypeError and type confusion (e.g. summing objects' prices).
 * Q4. Why no thisArg? Spec design: reduce's 2nd param is the initial value.
 *     Use an arrow or .bind if you need `this`.
 * Q5. Compose functions with reduce: fns.reduce((f, g) => (...a) => f(g(...a))).
 * Q6. Run promises in sequence with reduce:
 *     tasks.reduce((p, t) => p.then(t), Promise.resolve()).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `if (initialValue === undefined)` to detect "no initial value".
 * 2. Not throwing for empty array without initial value.
 * 3. Starting at index 0 even when acc was taken from index 0 (double counting).
 * 4. Taking acc = this[0] when index 0 is a hole.
 * 5. Forgetting to RETURN acc inside the user callback (user mistake, but
 *    common: acc becomes undefined on next step).
 * 6. Using an arrow function for the method — no `this`, no `arguments`.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
  if (!ok) console.log("   expected:", expected, " got:", actual);
}
function errMsg(fn) { try { return fn(); } catch (e) { return `${e.name}: ${e.message}`; } }

const sum = (a, b) => a + b;
check("with initial", [1, 2, 3].myReduce(sum, 0), [1, 2, 3].reduce(sum, 0));
check("without initial", [1, 2, 3].myReduce(sum), [1, 2, 3].reduce(sum));
check("empty + initial", [].myReduce(sum, 10), [].reduce(sum, 10));
check("empty no initial -> TypeError", errMsg(() => [].myReduce(sum)), errMsg(() => [].reduce(sum)));
check("only holes no initial -> TypeError", errMsg(() => [, ,].myReduce(sum)), errMsg(() => [, ,].reduce(sum)));
check("single element, no initial", [42].myReduce(() => "never"), [42].reduce(() => "never"));
check("leading holes", [, , 5, 6].myReduce(sum), [, , 5, 6].reduce(sum));
check("initial explicitly undefined", [1, 2].myReduce((a, b) => String(a) + b, undefined), [1, 2].reduce((a, b) => String(a) + b, undefined));
const trace = (arr, m) => { const t = []; arr[m]((a, x, i) => { t.push(i); return a; }); return t; };
check("indexes visited (no initial)", trace([5, 6, 7], "myReduce"), trace([5, 6, 7], "reduce"));
check(
  "group by",
  ["apple", "avocado", "banana"].myReduce((g, w) => ((g[w[0]] ||= []).push(w), g), {}),
  { a: ["apple", "avocado"], b: ["banana"] }
);
check("reduceRight", reduceRight(["a", "b", "c"], sum), ["a", "b", "c"].reduceRight(sum));
check("reduceRight empty TypeError", errMsg(() => reduceRight([], sum)), errMsg(() => [].reduceRight(sum)));
check("recursive alternative", reduceRecursive([1, 2, 3], sum, 0), 6);
check("naive: undefined initial bug (limitation)", [1, 2].myReduceNaive((a, b) => String(a) + b, undefined), "12");
check("naive: empty returns undefined instead of throwing", String([].myReduceNaive(sum)), "undefined");
check("bad callback TypeError", errMsg(() => [1].myReduce(1)).split(":")[0], "TypeError");
