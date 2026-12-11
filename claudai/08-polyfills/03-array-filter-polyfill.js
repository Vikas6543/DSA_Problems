/**
 * ==========================================================================
 * Polyfills | Q03: Array.prototype.filter Polyfill
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Array.prototype.myFilter that behaves like native filter.
 *
 *    [1, 2, 3, 4].myFilter(x => x % 2 === 0)       -> [2, 4]
 *    ["a", "", "b"].myFilter(Boolean)               -> ["a", "b"]
 *    [1, , 3].myFilter(() => true)                  -> [1, 3]   (holes dropped)
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - Callback args: (element, index, array). thisArg becomes `this`.
 *    - Callback result is converted to boolean (truthy / falsy). It does
 *      not need to return exactly true/false.
 *    - Returns a NEW, DENSE array (no holes) with the elements that passed,
 *      in original order. The ORIGINAL element is kept (not the callback's
 *      return value).
 *    - Holes are skipped -> they never appear in the result.
 *    - Length is read once.
 *    - Errors: TypeError for non-function callback / null-undefined `this`.
 *
 *    WHY WE DON'T OVERWRITE NATIVE filter:
 *    Global prototype changes affect every script on the page. If our
 *    version has a tiny difference (e.g. truthiness, holes), unrelated code
 *    breaks and it is very hard to debug. Polyfills install only when the
 *    method is missing; for practice we use the name myFilter.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "keep the items where the test passes".
 *    - Identifying the expected output: a new array, length <= original.
 *    - Thinking about a solution: loop; if callback returns truthy, push the
 *      element. Then add spec details: thisArg, holes, length caching.
 *    - Edge cases: empty array, no matches, all match, holes, callback that
 *      returns non-boolean truthy values (1, "yes", {}), callback mutating
 *      the element after it was tested.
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
 * Logic: loop, if (cb(this[i]) === true) push.
 *
 * Limitations:
 *   - `=== true` is wrong: native uses truthiness, so callbacks returning
 *     1 or "x" would be rejected here.
 *   - Holes become undefined and are passed to the callback.
 *   - No thisArg.
 *
 * Dry run on [1, 2, 3, 4], x => x % 2 === 0:
 *   i=0 1 -> false
 *   i=1 2 -> true  -> [2]
 *   i=2 3 -> false
 *   i=3 4 -> true  -> [2, 4]
 *
 * Time: O(n). Space: O(k) where k = number of kept elements (worst O(n)).
 */
Object.defineProperty(Array.prototype, "myFilterNaive", {
  value: function (cb) {
    const out = [];
    for (let i = 0; i < this.length; i++) {
      if (cb(this[i], i, this) === true) out.push(this[i]);
    }
    return out;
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
 *   1. Guard `this`, O = Object(this), len read once, validate callback.
 *   2. For each existing index k: read value = O[k] FIRST (spec reads it
 *      before calling the callback), then if callback returns truthy, push
 *      `value`.
 *   3. Return the dense result.
 *
 * Dry run: [1, , 0, 5].myFilter(x => x)   (truthiness)
 *   k=0 value 1  -> truthy -> [1]
 *   k=1 hole     -> skip
 *   k=2 value 0  -> falsy
 *   k=3 value 5  -> truthy -> [1, 5]
 *
 * Time: O(n). Space: O(k) for the result.
 * WHY: using `if (result)` (truthy) and `k in O` matches the spec exactly.
 * Pushing `value` (read before the callback) means that if the callback
 * replaces O[k], we still keep the value that was actually tested.
 */
if (!Array.prototype.myFilter) {
  Object.defineProperty(Array.prototype, "myFilter", {
    value: function myFilter(callback, thisArg) {
      if (this == null) {
        throw new TypeError("Array.prototype.myFilter called on null or undefined");
      }
      const O = Object(this);
      const len = toLength(O.length);
      if (typeof callback !== "function") {
        throw new TypeError(callback + " is not a function");
      }
      const result = [];
      for (let k = 0; k < len; k++) {
        if (k in O) {
          const value = O[k];
          if (callback.call(thisArg, value, k, O)) {
            result.push(value);
          }
        }
      }
      return result;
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
 * A) reduce-based:
 *      arr.reduce((acc, x, i, a) => (cb.call(thisArg, x, i, a) ? [...acc, x] : acc), [])
 *    Pros: one-liner. Cons: spreading every time is O(n^2); use acc.push instead.
 *
 * B) Two-pointer in-place filter (mutates! not a filter polyfill, but a
 *    common follow-up "remove items without extra array"):
 *    write index w, for each read index r: if keep, arr[w++] = arr[r]; then arr.length = w.
 *    Pros: O(1) extra space. Cons: mutates input.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Mention B only if the
 * interviewer asks about memory / in-place.
 */
function filterWithReduce(arr, cb, thisArg) {
  return arr.reduce((acc, x, i, a) => {
    if (cb.call(thisArg, x, i, a)) acc.push(x);
    return acc;
  }, []);
}

function filterInPlace(arr, cb) {
  let w = 0;
  for (let r = 0; r < arr.length; r++) {
    if (cb(arr[r], r, arr)) arr[w++] = arr[r];
  }
  arr.length = w;
  return arr;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. What does arr.filter(Boolean) do? Removes falsy values (0, "", null,
 *     undefined, NaN, false). Careful: it also removes 0!
 * Q2. Remove duplicates using filter? arr.filter((x, i, a) => a.indexOf(x) === i)
 *     — O(n^2); new Set is O(n).
 * Q3. Does filter return the callback's value? No, it returns the original element.
 * Q4. Is the result ever sparse? No, it is always dense.
 * Q5. Filter vs find? find returns the first match (or undefined) and stops early.
 * Q6. How to filter with an async predicate? Run all predicates with
 *     Promise.all(arr.map(pred)), then filter by the boolean results.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `if (cb(x) === true)` — should be truthiness.
 * 2. Pushing the callback's return value instead of the element.
 * 3. result[i] = x (index assignment) -> creates holes in the result.
 * 4. Arrow function as the prototype method (wrong `this`).
 * 5. Forgetting thisArg / validation.
 * 6. Using `[...acc, x]` inside reduce -> accidentally O(n^2).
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
check("basic", [1, 2, 3, 4].myFilter(isEven), [1, 2, 3, 4].filter(isEven));
check("empty", [].myFilter(isEven), [].filter(isEven));
check("Boolean filter", [0, "a", "", null, 5, NaN].myFilter(Boolean), [0, "a", "", null, 5, NaN].filter(Boolean));
check("holes dropped", [1, , 3].myFilter(() => true), [1, , 3].filter(() => true));
check("truthy non-boolean", [1, 2].myFilter(() => "yes"), [1, 2].filter(() => "yes"));
check(
  "thisArg",
  [1, 5, 10].myFilter(function (x) { return x > this.min; }, { min: 4 }),
  [1, 5, 10].filter(function (x) { return x > this.min; }, { min: 4 })
);
check("dedupe via filter", [1, 2, 1, 3, 2].myFilter((x, i, a) => a.indexOf(x) === i), [1, 2, 3]);
check("reduce alternative", filterWithReduce([1, 2, 3, 4], isEven), [2, 4]);
check("in-place alternative", filterInPlace([1, 2, 3, 4], isEven), [2, 4]);
check("naive rejects truthy (limitation)", [1, 2].myFilterNaive(() => 1), []);

function errName(fn) { try { fn(); return "no error"; } catch (e) { return e.name; } }
check("bad callback TypeError", errName(() => [1].myFilter("x")), errName(() => [1].filter("x")));
check("null this TypeError", errName(() => Array.prototype.myFilter.call(null, Boolean)), "TypeError");
