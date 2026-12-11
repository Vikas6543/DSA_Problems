/**
 * ==========================================================================
 * Promise Polyfills | Q03: Promise.race Polyfill
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Promise.myRace(iterable).
 *
 *    Promise.myRace([delay(30, "slow"), delay(10, "fast")])  -> "fast"
 *    Promise.myRace([delay(30, "ok"), fail(5, "err")])       -> rejects "err"
 *    Promise.myRace([])                                      -> pending FOREVER
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - Settles the SAME WAY as the first input to settle — fulfil OR reject.
 *    - Each item goes through Promise.resolve, so a plain value wins against
 *      any pending promise (it settles in the next microtask).
 *      If several items are already settled, the EARLIEST in input order wins
 *      (handlers are attached in order, and their microtasks run in order).
 *    - Empty iterable -> the returned promise stays pending forever.
 *    - Non-iterable -> rejected TypeError.
 *    - Losers keep running; their results are ignored (no cancellation).
 *    - Classic use: timeouts -> race(fetch(url), timeout(5000)).
 *
 *    WHY WE DON'T OVERWRITE NATIVE Promise.race:
 *    Timeout helpers and libraries rely on exact ordering semantics. A
 *    global replacement with subtly different microtask timing could change
 *    who "wins" and break code we don't own. We use Promise.myRace.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "whoever settles first decides".
 *    - Identifying the expected output: a promise with the first outcome.
 *    - Thinking about a solution: forward resolve and reject of the outer
 *      promise to EVERY item. The first call wins because a promise can
 *      only settle once — later calls are ignored automatically.
 *    - Edge cases: empty input (pending forever), plain values, already
 *      resolved promises, first-settled is a rejection, non-iterable.
 */
"use strict"; // strict mode: `this` stays null/undefined instead of becoming globalThis

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive first attempt)
// ==========================================================================
/*
 * Logic: keep a `done` flag; first callback sets it and resolves.
 *
 * Problems:
 *   - Calls p.then directly -> crashes on plain values.
 *   - Only handles fulfilment; a rejection that comes first is ignored and
 *     the race resolves with a later success instead (WRONG).
 *   - The `done` flag is unnecessary: resolve/reject are already one-shot.
 *
 * Dry run: [fail(5,"err"), delay(10,"ok")]
 *   5ms: rejection -> no handler -> ignored (and unhandled!)
 *   10ms: "ok" -> resolve("ok")   -> native would have rejected with "err"
 *
 * Time: O(n) to attach handlers. Space: O(1).
 */
function raceNaive(promises) {
  return new Promise((resolve) => {
    let done = false;
    promises.forEach((p) =>
      p.then((v) => {
        if (!done) {
          done = true;
          resolve(v);
        }
      }, () => { /* swallowed: the bug */ })
    );
  });
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (spec-faithful implementation)
// ==========================================================================
/*
 * Logic:
 *   return new Promise((resolve, reject) => {
 *     validate iterable (reject TypeError if not iterable)
 *     for (const item of iterable) Promise.resolve(item).then(resolve, reject)
 *   })
 *
 * WHY this works: the outer promise's resolve/reject functions can be
 * called many times, but only the FIRST call has any effect (the promise's
 * state changes from "pending" once and never again).
 *
 * Dry run: [delay(30, "slow"), delay(10, "fast")]
 *   attach handlers to both
 *   10ms: fast -> resolve("fast") -> outer fulfilled with "fast"
 *   30ms: slow -> resolve("slow") -> ignored (already settled)
 *
 * Time: O(n) to attach handlers; settles at the time of the FASTEST item.
 * Space: O(1) extra (besides the iteration).
 */
if (!Promise.myRace) {
  Promise.myRace = function myRace(iterable) {
    return new Promise((resolve, reject) => {
      if (iterable == null || typeof iterable[Symbol.iterator] !== "function") {
        reject(new TypeError(`${typeof iterable} is not iterable`));
        return;
      }
      for (const item of iterable) {
        Promise.resolve(item).then(resolve, reject);
      }
    });
  };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Timeout helper built with race (the #1 real-world use):
 *      withTimeout(promise, ms) -> race([promise, rejectAfter(ms)])
 *    Improvement: clear the timer when the main promise wins, so Node can
 *    exit and we don't leak timers.
 *
 * B) "First successful" race = Promise.any (next question) — ignores
 *    rejections until all fail.
 *
 * C) forEach instead of for...of — same thing; for...of works on any
 *    iterable directly without converting to an array.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (it's 5 lines), then
 * show withTimeout as the practical follow-up.
 */
function withTimeout(promise, ms, message = "Timed out") {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.myRace([promise, timeout]).finally(() => clearTimeout(timer));
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. What does Promise.race([]) return? A promise pending forever.
 * Q2. race vs any? race: first SETTLED (even a rejection). any: first
 *     FULFILLED; rejects only if all reject (AggregateError).
 * Q3. Does the losing fetch get cancelled? No. Use AbortController and call
 *     controller.abort() in the timeout branch.
 * Q4. Who wins race([Promise.resolve(1), 2])? 1 — both are ready, handlers
 *     run in input order.
 * Q5. Why clear the timeout? Otherwise the timer keeps the Node process
 *     (or a test runner) alive and wastes resources.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting to forward reject -> rejections are ignored.
 * 2. Expecting race([]) to resolve with undefined.
 * 3. Calling item.then without Promise.resolve (plain values crash).
 * 4. Adding a `settled` flag and thinking it's required (harmless, but shows
 *    you don't know resolve/reject are one-shot).
 * 5. Not clearing timers in timeout helpers.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
  if (!ok) console.log("   expected:", expected, " got:", actual);
}
const delay = (ms, value) => new Promise((res) => setTimeout(() => res(value), ms));
const fail = (ms, reason) => new Promise((_, rej) => setTimeout(() => rej(reason), ms));
const settle = (p) => p.then((v) => ["fulfilled", v], (e) => ["rejected", e instanceof Error ? e.message || e.name : e]);

async function runTests() {
  const a = () => [delay(30, "slow"), delay(10, "fast")];
  check("fastest fulfilment wins", await settle(Promise.myRace(a())), await settle(Promise.race(a())));
  const b = () => [delay(30, "ok"), fail(5, "err")];
  check("fastest rejection wins", await settle(Promise.myRace(b())), await settle(Promise.race(b())));
  const c = () => [delay(5, "promise"), "plain"];
  check("plain value wins", await settle(Promise.myRace(c())), await settle(Promise.race(c())));
  const d = () => [Promise.resolve(1), Promise.resolve(2)];
  check("already settled: input order", await settle(Promise.myRace(d())), await settle(Promise.race(d())));
  const e = () => [Promise.reject("first"), Promise.resolve("second")];
  check("already rejected first", await settle(Promise.myRace(e())), await settle(Promise.race(e())));

  const pending = await Promise.race([Promise.myRace([]).then(() => "settled"), delay(20, "pending")]);
  check("empty -> pending forever", pending, "pending");
  const errName = (p) => p.catch((e) => e.name);
  check("non-iterable -> TypeError", await errName(Promise.myRace(undefined)), await errName(Promise.race(undefined)));

  check("withTimeout success", await settle(withTimeout(delay(5, "data"), 50)), ["fulfilled", "data"]);
  check("withTimeout timeout", await settle(withTimeout(delay(50, "data"), 5, "Request timed out")), ["rejected", "Request timed out"]);

  check("naive ignores first rejection (limitation)", await settle(raceNaive([fail(5, "err"), delay(15, "ok")])), ["fulfilled", "ok"]);
}

runTests().catch((e) => console.log("FAIL - unexpected error", e));
