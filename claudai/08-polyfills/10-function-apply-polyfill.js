/**
 * ==========================================================================
 * Polyfills | Q10: Function.prototype.apply Polyfill
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Function.prototype.myApply(thisArg, argsArray).
 *
 *    function intro(city, age) { return `${this.name}, ${city}, ${age}`; }
 *    intro.myApply({ name: "Ravi" }, ["Pune", 30])  -> "Ravi, Pune, 30"
 *    Math.max.myApply(null, [1, 9, 4])              -> 9
 *    (function () { return arguments.length }).myApply(null)  -> 0
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - fn.apply(thisArg, argArray): calls fn NOW with args taken from an
 *      array or ARRAY-LIKE object ({0: "a", length: 1}, arguments, NodeList).
 *    - argArray null or undefined -> called with NO arguments.
 *    - argArray is a primitive (e.g. 5 or "ab") -> TypeError
 *      ("CreateListFromArrayLike called on non-object").
 *    - `this` rules same as call: strict fn gets thisArg as-is; sloppy fn
 *      gets globalThis for null/undefined and boxed primitives.
 *    - Return value: whatever fn returns.
 *    - TypeError if the target is not callable.
 *
 *    WHY WE DON'T OVERWRITE NATIVE apply:
 *    apply is a core building block used by libraries (and by older code for
 *    variadic calls like Math.max.apply). A JS polyfill can't exactly match
 *    the engine (e.g. frozen objects, strict-mode primitive `this`), so
 *    replacing it globally would introduce subtle bugs. We use myApply.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: same as call, but args come as ONE
 *      array-like. Key idea again: implicit binding via a temp property.
 *    - Identifying the expected output: the function's return value.
 *    - Thinking about a solution: convert argsArray to a real list, then
 *      ctx[sym](...list). Validate argsArray first.
 *    - Edge cases: argsArray missing/null, array-like, primitive argsArray
 *      (TypeError), sparse args (holes become undefined), huge arrays
 *      (engine argument limits), thisArg null/primitive.
 */
"use strict"; // strict mode: `this` stays null/undefined instead of becoming globalThis

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive first attempt)
// ==========================================================================
/*
 * Logic: context.fn = this; context.fn(...args); delete.
 *
 * Problems:
 *   - `...args` fails for array-likes without Symbol.iterator
 *     ({0:1, length:1} is not iterable -> TypeError).
 *   - Crashes when args is undefined (spread of undefined).
 *   - Same problems as naive call: "fn" key clash, null context crash.
 *
 * Dry run: Math.max.myApplyNaive({}, [1, 9, 4])
 *   ctx.fn = Math.max; ctx.fn(1, 9, 4) -> 9; delete ctx.fn
 *
 * Time: O(n) in number of args. Space: O(n).
 */
Object.defineProperty(Function.prototype, "myApplyNaive", {
  value: function (context, args) {
    context.fn = this;
    const result = context.fn(...args);
    delete context.fn;
    return result;
  },
  writable: true, configurable: true, enumerable: false,
});

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (production-quality implementation)
// ==========================================================================
/*
 * Steps:
 *   1. typeof this !== "function" -> TypeError.
 *   2. argsArray == null -> list = []. Else if it's not an object/function
 *      -> TypeError. Else copy indexes 0..length-1 into a real array
 *      (CreateListFromArrayLike) — this handles array-likes and holes.
 *   3. ctx = globalThis for null/undefined, else Object(thisArg).
 *   4. Symbol key + try/finally (same as myCall).
 *
 * Dry run: intro.myApply({ name: "Ravi" }, { 0: "Pune", 1: 30, length: 2 })
 *   list = ["Pune", 30]
 *   ctx[sym] = intro -> ctx[sym]("Pune", 30) -> "Ravi, Pune, 30"
 *   delete ctx[sym]
 *
 * Time: O(n) to copy args. Space: O(n).
 * WHY: copying by index (instead of spreading the input) works for every
 * array-like, just like the spec's CreateListFromArrayLike.
 */
function createListFromArrayLike(obj) {
  if (obj === null || obj === undefined) return [];
  if (typeof obj !== "object" && typeof obj !== "function") {
    throw new TypeError("CreateListFromArrayLike called on non-object");
  }
  const len = Math.max(0, Math.trunc(Number(obj.length)) || 0);
  const list = new Array(len);
  for (let i = 0; i < len; i++) list[i] = obj[i];
  return list;
}

Object.defineProperty(Function.prototype, "myApply", {
  value: function myApply(thisArg, argsArray) {
    if (typeof this !== "function") {
      throw new TypeError("Function.prototype.myApply was called on a non-function");
    }
    const args = createListFromArrayLike(argsArray);
    const ctx = thisArg === null || thisArg === undefined ? globalThis : Object(thisArg);
    const key = Symbol("fn");
    ctx[key] = this;
    try {
      return ctx[key](...args);
    } finally {
      delete ctx[key];
    }
  },
  writable: true, configurable: true, enumerable: false,
});

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) apply on top of call (if you already wrote myCall):
 *      fn.call(thisArg, ...createListFromArrayLike(argsArray))
 *    Pros: reuses code, shows the relationship. Shown below with native call.
 *
 * B) Reflect.apply(fn, thisArg, argsArray) — exact semantics, but usually
 *    disallowed in "write the polyfill" interviews. Note: Reflect.apply
 *    THROWS when argsArray is undefined (unlike Function#apply).
 *
 * C) Modern code doesn't need apply for variadic calls: Math.max(...arr).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2, pointing out the
 * array-like handling and the null/undefined args case.
 */
function applyViaCall(fn, thisArg, argsArray) {
  return fn.call(thisArg, ...createListFromArrayLike(argsArray));
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. When would you still use apply today? Forwarding `arguments` in old
 *     code: fn.apply(this, arguments) — e.g. inside debounce/throttle.
 * Q2. Max of a huge array with apply? Engines limit arg count (~100k+);
 *     Math.max.apply(null, hugeArray) can throw RangeError — use a loop/reduce.
 * Q3. What happens with fn.apply(obj, "ab")? TypeError — strings are primitives.
 * Q4. Difference between apply and spread? Spread needs an iterable; apply
 *     takes array-likes (no iterator needed).
 * Q5. Write apply using myCall. fn.myCall(ctx, ...list).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Spreading argsArray directly -> fails for undefined and non-iterable array-likes.
 * 2. Accepting a string as argsArray (native throws TypeError).
 * 3. Using `arguments` inside an arrow function polyfill (arrows have no own `arguments`).
 * 4. Forgetting to return the result / delete the temp key.
 * 5. Using a fixed key name like "fn".
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
  if (!ok) console.log("   expected:", expected, " got:", actual);
}

function intro(city, age) { return `${this.name}, ${city}, ${age}`; }
const p = { name: "Ravi" };
check("basic", intro.myApply(p, ["Pune", 30]), intro.apply(p, ["Pune", 30]));
check("array-like args", intro.myApply(p, { 0: "Goa", 1: 25, length: 2 }), intro.apply(p, { 0: "Goa", 1: 25, length: 2 }));
function count() { return arguments.length; }
check("undefined args -> no args", count.myApply(null), count.apply(null));
check("null args -> no args", count.myApply(null, null), count.apply(null, null));
check("Math.max", Math.max.myApply(null, [1, 9, 4]), Math.max.apply(null, [1, 9, 4]));
check("empty array Math.max", Math.max.myApply(null, []), Math.max.apply(null, []));
function argTypes() { return Array.from(arguments, (a) => typeof a); }
check("holes become undefined", argTypes.myApply(null, [1, , 3]), argTypes.apply(null, [1, , 3]));
check("forward arguments", (function () { return count.myApply(this, arguments); })(1, 2, 3), 3);
check("apply via call", applyViaCall(intro, p, ["Delhi", 40]), "Ravi, Delhi, 40");

function errName(fn) { try { fn(); return "no error"; } catch (e) { return e.name; } }
check("primitive argsArray TypeError", errName(() => count.myApply(null, "ab")), errName(() => count.apply(null, "ab")));
check("non-function TypeError", errName(() => Function.prototype.myApply.call(5)), errName(() => Function.prototype.apply.call(5)));
check("naive fails on array-like (limitation)", errName(() => count.myApplyNaive({}, { 0: 1, length: 1 })), "TypeError");
check("naive fails on undefined args (limitation)", errName(() => count.myApplyNaive({})), "TypeError");
