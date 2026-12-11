/**
 * ==========================================================================
 * Polyfills | Q01: Array.prototype.forEach Polyfill
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write your own version of Array.prototype.forEach, called
 *    Array.prototype.myForEach, that behaves like the native method.
 *
 *    [1, 2, 3].myForEach((x, i) => console.log(i, x))
 *      -> logs "0 1", "1 2", "2 3"   returns undefined
 *    [1, , 3].myForEach(x => log(x))  -> logs 1, 3   (the hole is SKIPPED)
 *    [1, 2].myForEach(function () { log(this.tag) }, { tag: "T" })
 *      -> logs "T", "T"  (thisArg is used as `this`)
 *
 *    NATIVE SPEC BEHAVIOUR (what we must copy):
 *    - Callback is called with THREE args: (element, index, array).
 *    - Optional 2nd arg `thisArg` becomes `this` inside the callback
 *      (ignored by arrow functions, because arrows have lexical `this`).
 *    - Holes (sparse arrays) are skipped: spec checks `HasProperty(O, k)`.
 *    - Length is read ONCE at the start. Elements pushed during iteration
 *      are not visited; elements deleted before being reached are skipped.
 *    - Return value: always `undefined` (it is NOT chainable).
 *    - Errors: TypeError if callback is not a function. TypeError if
 *      called on null/undefined (e.g. Array.prototype.forEach.call(null)).
 *    - Cannot be stopped with `break`; only throwing an error stops it.
 *    - Works on array-likes too: Array.prototype.forEach.call({0:'a', length:1}, ...)
 *
 *    WHY WE DON'T OVERWRITE THE NATIVE METHOD:
 *    Writing `Array.prototype.forEach = ...` replaces the engine's fast,
 *    spec-correct version for EVERY library on the page. A small bug in our
 *    version would break code we don't own. A real polyfill only installs
 *    itself when missing: `if (!Array.prototype.forEach) { ... }`.
 *    In interviews we use a new name (myForEach) so both can be compared.
 *    Also: prefer Object.defineProperty with enumerable:false, otherwise
 *    `for...in` over any array will suddenly list "myForEach" as a key.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "Inside a prototype method, `this` is the
 *      array." Ask: should it handle sparse arrays? array-likes? thisArg?
 *    - Identifying the expected output: nothing (undefined); the effect is
 *      the callback being called once per existing element.
 *    - Thinking about a solution: a plain for-loop calling cb(this[i], i, this).
 *      Then improve: validate inputs, support thisArg, skip holes, cache length.
 *    - Edge cases: empty array, holes, callback not a function, array mutated
 *      during iteration, called on array-like objects, null/undefined `this`.
 */
"use strict"; // strict mode: `this` stays null/undefined instead of becoming globalThis

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive first attempt)
// ==========================================================================
/*
 * Logic: loop from 0 to this.length and call the callback.
 *
 * What's wrong / limited:
 *   - Ignores thisArg.
 *   - Visits holes (calls cb with undefined for [1, , 3]).
 *   - Re-reads this.length every iteration -> if callback pushes, it can loop
 *     forever (native would not).
 *   - No validation of the callback.
 *
 * Dry run on [10, 20]:
 *   i=0 -> cb(10, 0, arr)
 *   i=1 -> cb(20, 1, arr)
 *   i=2 -> stop (2 < 2 is false)
 *
 * Time: O(n) — if the array doubles, the number of callback calls doubles.
 * Space: O(1) — only a counter.
 */
function installForEachNaive() {
  Object.defineProperty(Array.prototype, "myForEachNaive", {
    value: function (cb) {
      for (let i = 0; i < this.length; i++) {
        cb(this[i], i, this);
      }
    },
    writable: true,
    configurable: true,
    enumerable: false,
  });
}
installForEachNaive();

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (spec-faithful implementation)
// ==========================================================================
/*
 * Logic (mirrors the spec steps):
 *   1. If `this` is null/undefined -> TypeError.
 *   2. O = Object(this)  (so it also works on strings / array-likes).
 *   3. len = O.length converted to a non-negative integer, read ONCE.
 *   4. If callback is not a function -> TypeError.
 *   5. For k from 0 to len-1: if (k in O) call cb.call(thisArg, O[k], k, O).
 *   6. Return undefined.
 *
 * Dry run: [1, , 3].myForEach(fn, ctx)
 *   len = 3
 *   k=0: 0 in O? yes -> fn.call(ctx, 1, 0, O)
 *   k=1: 1 in O? NO (hole) -> skip
 *   k=2: 2 in O? yes -> fn.call(ctx, 3, 2, O)
 *   return undefined
 *
 * Time: O(n). Space: O(1).
 * WHY it is better: matches native behaviour for holes, thisArg, mutations
 * and bad inputs, so code that switches between native and polyfill behaves
 * identically.
 */
function toLength(value) {
  const n = Math.trunc(Number(value)) || 0; // NaN -> 0
  return Math.min(Math.max(n, 0), Number.MAX_SAFE_INTEGER);
}

if (!Array.prototype.myForEach) {
  Object.defineProperty(Array.prototype, "myForEach", {
    value: function myForEach(callback, thisArg) {
      if (this == null) {
        throw new TypeError("Array.prototype.myForEach called on null or undefined");
      }
      const O = Object(this);
      const len = toLength(O.length);
      if (typeof callback !== "function") {
        throw new TypeError(callback + " is not a function");
      }
      for (let k = 0; k < len; k++) {
        if (k in O) {
          callback.call(thisArg, O[k], k, O);
        }
      }
      return undefined;
    },
    writable: true,
    configurable: true,
    enumerable: false, // keeps for...in clean, like native methods
  });
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Using Object.keys to visit only existing indexes:
 *      Object.keys(this).forEach(...)  -> cheating (uses forEach!) and also
 *      picks up non-index keys like arr.foo = 1. Not acceptable.
 *
 * B) while loop version (same logic, different loop) — shown below.
 *    Pros: some interviewers like seeing you aren't tied to one syntax.
 *    Cons: none really; purely stylistic.
 *
 * C) for...of version: `for (const x of this)` — WRONG for holes, because
 *    the iterator yields undefined for holes instead of skipping them,
 *    and you lose the index unless you use entries().
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Classic for-loop with
 * `k in O` check, cached length, `callback.call(thisArg, ...)`. Mention
 * the "only install if missing" guard and enumerable:false.
 */
function forEachWhile(arr, callback, thisArg) {
  const O = Object(arr);
  const len = toLength(O.length);
  let k = 0;
  while (k < len) {
    if (k in O) callback.call(thisArg, O[k], k, O);
    k++;
  }
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. How do you break out of forEach?
 *     You can't with `break`. Throw and catch an error, or use a for...of /
 *     some() / every() instead.
 * Q2. Does forEach wait for async callbacks?
 *     No. It ignores returned promises. Use for...of with await, or
 *     Promise.all(arr.map(async ...)).
 * Q3. What's the difference between forEach and map?
 *     forEach returns undefined (side effects only); map returns a new array.
 * Q4. Why `k in O` instead of `O[k] !== undefined`?
 *     [undefined] has a real element that must be visited; [ , ] has a hole
 *     that must be skipped. Only `in` tells them apart.
 * Q5. Why read length once?
 *     The spec does; it also prevents infinite loops when the callback pushes.
 * Q6. How would you make it work on NodeList / arguments?
 *     It already does via Array.prototype.myForEach.call(nodeList, fn) because
 *     we only use `length` and indexes.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using an arrow function for the method itself:
 *      Array.prototype.myForEach = (cb) => { this... }  // `this` is NOT the array
 * 2. Forgetting thisArg: calling cb(...) instead of cb.call(thisArg, ...).
 * 3. Passing only (element) to the callback; native passes (element, index, array).
 * 4. Returning the array "to make it chainable" — native returns undefined.
 * 5. Not skipping holes.
 * 6. Assigning directly (Array.prototype.myForEach = fn) -> becomes enumerable,
 *    so `for (const k in [1,2])` prints "0", "1", "myForEach".
 * 7. Overwriting Array.prototype.forEach itself — breaks everything on the page.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
  if (!ok) console.log("   expected:", expected, " got:", actual);
}

function collect(method, arr, thisArg) {
  const out = [];
  const ret = arr[method](function (x, i, a) {
    out.push([x, i, a === arr, this && this.tag]);
  }, thisArg);
  return { out, ret: ret === undefined ? "undefined" : ret };
}

const samples = [[1, 2, 3], [], [1, , 3], ["a", undefined, "c"]];
for (const s of samples) {
  check(
    `myForEach vs native on ${JSON.stringify(s)}`,
    collect("myForEach", s, { tag: "T" }),
    collect("forEach", s, { tag: "T" })
  );
}

// while version
const w = [];
forEachWhile([5, , 7], (x, i) => w.push(i));
check("forEachWhile skips holes", w, [0, 2]);

// naive version visits holes -> differs from native
const n = [];
[1, , 3].myForEachNaive((x) => n.push(x));
check("naive visits holes (wrong, shows limitation)", n.length, 3);

// mutation during iteration: pushes are not visited
const mut = [1, 2];
let calls = 0;
mut.myForEach(() => { calls++; mut.push(0); });
check("length cached (pushes ignored)", calls, 2);

// array-like
const al = [];
Array.prototype.myForEach.call({ 0: "a", 1: "b", length: 2 }, (x) => al.push(x));
check("works on array-like", al, ["a", "b"]);

// errors
function errName(fn) { try { fn(); return "no error"; } catch (e) { return e.name; } }
check("non-function callback throws TypeError", errName(() => [1].myForEach(123)), errName(() => [1].forEach(123)));
check("null this throws TypeError", errName(() => Array.prototype.myForEach.call(null, () => {})), "TypeError");

// enumerable check
const keys = [];
for (const k in [1]) keys.push(k);
check("for...in does not show myForEach", keys, ["0"]);
