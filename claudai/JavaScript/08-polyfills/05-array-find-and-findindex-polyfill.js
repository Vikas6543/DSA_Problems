/**
 * ==========================================================================
 * Polyfills | Q05: Array.prototype.find and findIndex Polyfills
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Array.prototype.myFind and Array.prototype.myFindIndex.
 *
 *    [5, 12, 8].myFind(x => x > 10)        -> 12
 *    [5, 12, 8].myFindIndex(x => x > 10)   -> 1
 *    [1, 2].myFind(x => x > 5)             -> undefined
 *    [1, 2].myFindIndex(x => x > 5)        -> -1
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - Callback args: (element, index, array). thisArg becomes `this`.
 *    - Stops at the FIRST element whose callback result is truthy.
 *    - find returns that element, or undefined if nothing matches.
 *      findIndex returns its index, or -1.
 *    - HOLES ARE NOT SKIPPED! Unlike forEach/map/filter (ES5 methods),
 *      find/findIndex (ES2015) visit every index 0..len-1 and pass
 *      `undefined` for holes. So [ , 1].find(x => x === undefined) -> undefined
 *      at index 0, and findIndex returns 0.
 *    - Length read once.
 *    - TypeError if callback not a function / `this` null or undefined.
 *    - Related: findLast / findLastIndex (ES2023) scan from the end.
 *
 *    WHY WE DON'T OVERWRITE NATIVE find / findIndex:
 *    Built-ins are shared by all code on the page. A buggy replacement
 *    (e.g. skipping holes) silently changes results in libraries that rely
 *    on the spec. Polyfills install only if missing; we use "my" names.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: linear search with a custom test; early exit.
 *    - Identifying the expected output: an element/undefined, or index/-1.
 *    - Thinking about a solution: loop, return as soon as test passes.
 *      Write findIndex first, then find can reuse the same loop.
 *    - Edge cases: no match, empty array, match is a falsy value (0, ""),
 *      holes, array with undefined, callback not a function.
 *      Note: find returning undefined is ambiguous (no match vs matched
 *      undefined) — use findIndex when you need to know.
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
 * Logic: use filter and take the first item: this.filter(cb)[0].
 *
 * Limitations:
 *   - No early exit: it tests EVERY element even if the first matches.
 *     O(n) always, and callback side effects run too many times.
 *   - filter skips holes, find does not -> different results on sparse arrays.
 *   - Allocates a whole new array just to read index 0.
 *
 * Dry run: [5, 12, 8, 130].filter(x => x > 10) -> [12, 130] -> [0] = 12
 *   (4 callback calls; native find makes only 2.)
 *
 * Time: O(n) always. Space: O(k) for the filtered array.
 */
define("myFindNaive", function (cb) {
  return this.filter(cb)[0];
});

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (spec-faithful implementation)
// ==========================================================================
/*
 * Logic (findIndex):
 *   guard this, O = Object(this), len once, validate callback;
 *   for k in 0..len-1 (NO `k in O` check — holes are visited):
 *     if (callback.call(thisArg, O[k], k, O)) return k;
 *   return -1.
 *
 * find: same loop, but return O[k] (the value) and undefined at the end.
 *
 * Dry run: [5, 12, 8].myFindIndex(x => x > 10)
 *   k=0: 5 > 10 false
 *   k=1: 12 > 10 true -> return 1   (k=2 never visited: early exit)
 *
 * Time: O(n) worst case, but stops early — best case O(1).
 * Space: O(1).
 * WHY: early return avoids extra work, and visiting every index matches
 * the ES2015 spec.
 */
function findIndexCore(O, callback, thisArg) {
  const len = toLength(O.length);
  if (typeof callback !== "function") {
    throw new TypeError(callback + " is not a function");
  }
  for (let k = 0; k < len; k++) {
    const value = O[k]; // holes read as undefined
    if (callback.call(thisArg, value, k, O)) return { index: k, value };
  }
  return { index: -1, value: undefined };
}

define("myFindIndex", function myFindIndex(callback, thisArg) {
  if (this == null) throw new TypeError("Array.prototype.myFindIndex called on null or undefined");
  return findIndexCore(Object(this), callback, thisArg).index;
});

define("myFind", function myFind(callback, thisArg) {
  if (this == null) throw new TypeError("Array.prototype.myFind called on null or undefined");
  return findIndexCore(Object(this), callback, thisArg).value;
});

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) findLast / findLastIndex: same idea, loop from len-1 down to 0.
 *
 * B) Using some() for early exit:
 *      let found; arr.some((x, i) => cb(x, i) && ((found = x), true)); return found;
 *    Pros: early exit. Cons: some() skips holes, so not spec-exact.
 *
 * C) for...of with entries(): for (const [i, x] of arr.entries()) ...
 *    Pros: readable, iterators also yield holes as undefined (matches find).
 *    Cons: uses the iterator protocol, slower, not for array-likes without
 *    Symbol.iterator.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 — a plain loop with early
 * return. Mention the hole difference to show depth.
 */
define("myFindLast", function myFindLast(callback, thisArg) {
  const O = Object(this);
  for (let k = toLength(O.length) - 1; k >= 0; k--) {
    if (callback.call(thisArg, O[k], k, O)) return O[k];
  }
  return undefined;
});

function findWithEntries(arr, cb) {
  for (const [i, x] of arr.entries()) if (cb(x, i, arr)) return x;
  return undefined;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. find vs filter? find returns first element & stops; filter returns all.
 * Q2. findIndex vs indexOf? indexOf compares with ===; findIndex takes a predicate
 *     (so it can find objects by property, or NaN via Number.isNaN).
 * Q3. How do you tell "not found" from "found undefined"? Use findIndex (-1).
 * Q4. Do find/findIndex skip holes? No (ES2015 methods treat holes as undefined).
 * Q5. Implement findLastIndex. Loop backwards, return k or -1.
 * Q6. Complexity of searching many times? Build a Map once (O(n)) then O(1) lookups.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using filter()[0] — no early exit.
 * 2. Returning `null` instead of undefined / -1.
 * 3. Writing `if (k in O)` — skips holes, but find must visit them.
 * 4. Returning the callback result instead of the element.
 * 5. `if (arr.find(fn))` to test existence — fails when the found element is 0 or "".
 *    Use some() or findIndex() !== -1.
 * 6. Forgetting thisArg.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
  if (!ok) console.log("   expected:", expected, " got:", actual);
}
const S = (v) => (v === undefined ? "undefined" : v); // make undefined visible in JSON

const gt10 = (x) => x > 10;
check("find match", [5, 12, 8, 130].myFind(gt10), [5, 12, 8, 130].find(gt10));
check("findIndex match", [5, 12, 8, 130].myFindIndex(gt10), [5, 12, 8, 130].findIndex(gt10));
check("find no match", S([1, 2].myFind(gt10)), S([1, 2].find(gt10)));
check("findIndex no match", [1, 2].myFindIndex(gt10), [1, 2].findIndex(gt10));
check("empty", [[].myFind(gt10), [].myFindIndex(gt10)].map(S), [[].find(gt10), [].findIndex(gt10)].map(S));
check("falsy match (0)", [3, 0, 4].myFind((x) => x === 0), [3, 0, 4].find((x) => x === 0));

const isUndef = (x) => x === undefined;
check("holes visited (findIndex)", [1, , 3].myFindIndex(isUndef), [1, , 3].findIndex(isUndef));

let calls = 0;
[5, 12, 8, 130].myFind((x) => { calls++; return x > 10; });
check("early exit (2 calls)", calls, 2);
calls = 0;
[5, 12, 8, 130].myFindNaive((x) => { calls++; return x > 10; });
check("naive makes 4 calls (limitation)", calls, 4);

const users = [{ id: 1, n: "A" }, { id: 2, n: "B" }];
check(
  "thisArg",
  users.myFind(function (u) { return u.id === this.id; }, { id: 2 }),
  users.find(function (u) { return u.id === this.id; }, { id: 2 })
);
check("findLast", [1, 12, 30, 4].myFindLast(gt10), [1, 12, 30, 4].findLast(gt10));
check("entries alternative", findWithEntries([5, 12], gt10), 12);

function errName(fn) { try { fn(); return "no error"; } catch (e) { return e.name; } }
check("bad callback TypeError", errName(() => [1].myFind()), errName(() => [1].find()));
check("null this TypeError", errName(() => Array.prototype.myFindIndex.call(null, gt10)), "TypeError");
