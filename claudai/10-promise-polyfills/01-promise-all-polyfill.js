/**
 * ==========================================================================
 * Promise Polyfills | Q01: Promise.all Polyfill
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Promise.myAll(iterable) that behaves like Promise.all.
 *
 *    Promise.myAll([p1(after 30ms -> 1), p2(after 10ms -> 2), 3])
 *      -> resolves to [1, 2, 3]      (ORDER of input, not order of finishing)
 *    Promise.myAll([ok, rejectsWith("boom"), slow])
 *      -> rejects with "boom" as soon as that one rejects (fast-fail)
 *    Promise.myAll([])  -> resolves to [] (synchronously decided)
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - Input: any ITERABLE (array, Set, generator, string). Non-iterable
 *      (e.g. a number) -> the returned promise REJECTS with a TypeError
 *      (it does not throw synchronously).
 *    - Each item is passed through Promise.resolve(item), so plain values
 *      (3, "x") and thenables ({ then(res) {...} }) work too.
 *    - Fulfils with an array of values in INPUT ORDER.
 *    - Rejects with the FIRST rejection reason (fast-fail). The other
 *      promises keep running (promises can't be cancelled); their results
 *      are just ignored.
 *    - Empty iterable -> fulfils with [] .
 *    - Always returns a promise, and its handlers run asynchronously
 *      (microtasks), never synchronously.
 *
 *    WHY WE DON'T OVERWRITE NATIVE Promise.all:
 *    Frameworks, fetch wrappers and async libraries depend on exact Promise
 *    semantics (timing, thenable handling, subclassing). Replacing it
 *    globally with a slightly different version causes heisenbugs that are
 *    almost impossible to trace. We add Promise.myAll and compare.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "wait for ALL, fail if ANY fails".
 *      Ask: order? non-promise values? empty input?
 *    - Identifying the expected output: a Promise of an array.
 *    - Thinking about a solution: return new Promise((resolve, reject) => ...);
 *      attach .then to each item; store result at its INDEX; count how many
 *      finished; resolve when count === total. Any rejection -> reject.
 *    - Edge cases: empty array, non-promise values, thenables, one rejects
 *      early, several reject (only first matters), iterables that are not
 *      arrays, non-iterable input, already-settled promises.
 */
"use strict"; // strict mode: `this` stays null/undefined instead of becoming globalThis

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive first attempt)
// ==========================================================================
/*
 * Logic: push each result into `results` when it resolves; resolve when
 * results.length === promises.length.
 *
 * Problems:
 *   - push() stores in FINISH order -> wrong order when promises finish
 *     out of order.
 *   - Empty array never resolves (no callback ever runs) -> hangs forever!
 *   - Calls item.then directly -> crashes for plain values (3.then is undefined).
 *
 * Dry run: [slow(1), fast(2)]
 *   fast resolves first -> results [2]
 *   slow resolves       -> results [2, 1]  -> WRONG ORDER
 *
 * Time: O(n) work to attach handlers (plus waiting for the slowest promise).
 * Space: O(n) for results.
 */
function promiseAllNaive(promises) {
  return new Promise((resolve, reject) => {
    const results = [];
    promises.forEach((p) => {
      p.then((value) => {
        results.push(value);
        if (results.length === promises.length) resolve(results);
      }, reject);
    });
  });
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (spec-faithful implementation)
// ==========================================================================
/*
 * Logic:
 *   return new Promise((resolve, reject) => {
 *     try { items = Array.from(iterable) } catch -> reject(TypeError)
 *     if items.length === 0 -> resolve([])
 *     results = new Array(n); remaining = n
 *     items.forEach((item, index) => {
 *       Promise.resolve(item).then(
 *         value => { results[index] = value; if (--remaining === 0) resolve(results) },
 *         reject           // first rejection wins; later calls are ignored
 *       )
 *     })
 *   })
 *
 *   Key ideas:
 *   - Store by INDEX (closure captures `index`) -> order preserved.
 *   - Use a COUNTER, not results.length (new Array(n).length is already n).
 *   - Promise.resolve(item) normalises values & thenables.
 *   - A promise can only settle once, so calling reject() many times or
 *     resolve() after reject() is harmless — the first call wins.
 *
 * Dry run: [delay(30, "A"), delay(10, "B"), "C"]
 *   t=micro: "C" -> results[2]="C", remaining 2
 *   t=10ms:  "B" -> results[1]="B", remaining 1
 *   t=30ms:  "A" -> results[0]="A", remaining 0 -> resolve(["A","B","C"])
 *
 * Time: O(n) to set up; total wait = time of the SLOWEST promise
 * (or the first rejection). Space: O(n) for results.
 */
if (!Promise.myAll) {
  Promise.myAll = function myAll(iterable) {
    return new Promise((resolve, reject) => {
      let items;
      try {
        if (iterable == null || typeof iterable[Symbol.iterator] !== "function") {
          throw new TypeError(`${typeof iterable} is not iterable`);
        }
        items = [...iterable]; // a generator could also throw here -> reject
      } catch (err) {
        reject(err);
        return;
      }
      const results = new Array(items.length);
      let remaining = items.length;
      if (remaining === 0) {
        resolve(results);
        return;
      }
      items.forEach((item, index) => {
        Promise.resolve(item).then((value) => {
          results[index] = value;
          remaining -= 1;
          if (remaining === 0) resolve(results);
        }, reject);
      });
    });
  };
}
// Note: we check Symbol.iterator explicitly instead of using Array.from,
// because Array.from(5) quietly returns [] (it treats 5 as an array-like
// with no length), while native Promise.all(5) rejects with a TypeError.

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) async/await + for...of — SEQUENTIAL await:
 *      for (const p of promises) results.push(await p)
 *    The promises were already created so they still run in parallel,
 *    BUT: if a later promise rejects while we are awaiting an earlier one,
 *    we only notice it late (no fast-fail), and Node may log an
 *    "unhandled rejection" for it. Good to discuss, not to ship.
 *
 * B) reduce-based chain:
 *      promises.reduce((acc, p) => acc.then(arr => Promise.resolve(p).then(v => [...arr, v])), Promise.resolve([]))
 *    Same late-failure issue; O(n^2) copying with spread.
 *
 * C) Concurrency-limited all ("run max K tasks at once") — a popular
 *    follow-up. Input must be FUNCTIONS returning promises (tasks), not
 *    already-started promises. Shown below as promiseAllLimit.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 — index + counter +
 * Promise.resolve. Say "fast-fail" and "order preserved" out loud.
 */
async function promiseAllAwait(promises) {
  const results = [];
  for (const p of promises) results.push(await p);
  return results;
}

function promiseAllLimit(tasks, limit) {
  return new Promise((resolve, reject) => {
    const results = new Array(tasks.length);
    let next = 0;
    let done = 0;
    if (tasks.length === 0) return resolve(results);
    const runNext = () => {
      if (next >= tasks.length) return;
      const index = next++;
      Promise.resolve()
        .then(() => tasks[index]())
        .then((value) => {
          results[index] = value;
          done += 1;
          if (done === tasks.length) resolve(results);
          else runNext();
        }, reject);
    };
    for (let i = 0; i < Math.min(limit, tasks.length); i++) runNext();
  });
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Does Promise.all cancel the other promises on failure? No — they keep
 *     running; use AbortController to actually cancel fetches.
 * Q2. How to get all results even if some fail? Promise.allSettled.
 * Q3. Why resolve([]) for empty input instead of never resolving? Spec says
 *     "all of zero promises are done" — also avoids hangs.
 * Q4. Limit concurrency to K requests at a time? promiseAllLimit (above).
 * Q5. Order of output when items finish in different order? Input order.
 * Q6. What does Promise.all("ab") return? ["a", "b"] — strings are iterable.
 * Q7. Run promises one after another instead? for...of with await on TASK
 *     functions, or reduce chaining.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. results.push(value) -> wrong order.
 * 2. `if (results.length === n)` with a pre-sized array -> resolves too early.
 * 3. Forgetting the empty-array case -> promise never settles.
 * 4. Calling item.then without Promise.resolve -> crashes on plain values.
 * 5. Using `var i` in a for loop with async callbacks -> every callback sees
 *    the final i (use let / forEach index).
 * 6. Throwing synchronously for bad input instead of returning a rejected promise.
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
// settle(p) never rejects, so we can compare outcomes safely
const settle = (p) => p.then((v) => ["fulfilled", v], (e) => ["rejected", e instanceof Error ? e.name : e]);

async function runTests() {
  const make = () => [delay(30, "A"), delay(10, "B"), "C"];
  check("order preserved + plain value", await settle(Promise.myAll(make())), await settle(Promise.all(make())));
  check("empty array", await settle(Promise.myAll([])), await settle(Promise.all([])));

  const thenable = { then(res) { res("T"); } };
  check("thenable", await settle(Promise.myAll([thenable, 1])), await settle(Promise.all([thenable, 1])));

  const makeFail = () => [delay(50, 1), fail(10, "boom"), fail(20, "second")];
  const start = Date.now();
  const r = await settle(Promise.myAll(makeFail()));
  const elapsed = Date.now() - start;
  check("fast-fail with first reason", r, await settle(Promise.all(makeFail())));
  check("fails before slowest finishes", elapsed < 45, true);

  check("iterable Set", await settle(Promise.myAll(new Set([delay(5, 1), 2]))), await settle(Promise.all(new Set([delay(5, 1), 2]))));
  check("string iterable", await settle(Promise.myAll("ab")), await settle(Promise.all("ab")));
  check("non-iterable -> rejected TypeError", await settle(Promise.myAll(5)), await settle(Promise.all(5)));
  check("returns a promise", Promise.myAll([]) instanceof Promise, true);

  check("naive: wrong order (limitation)", await promiseAllNaive([delay(20, "A"), delay(5, "B")]), ["B", "A"]);
  const hang = await Promise.race([promiseAllNaive([]).then(() => "resolved"), delay(20, "still pending")]);
  check("naive: empty array hangs (limitation)", hang, "still pending");

  check("await alternative", await promiseAllAwait([delay(10, 1), delay(5, 2)]), [1, 2]);

  let running = 0;
  let maxRunning = 0;
  const task = (v, ms) => () => {
    running++;
    maxRunning = Math.max(maxRunning, running);
    return delay(ms, v).then((x) => { running--; return x; });
  };
  const limited = await promiseAllLimit([task(1, 15), task(2, 5), task(3, 10), task(4, 5)], 2);
  check("concurrency limit results", limited, [1, 2, 3, 4]);
  check("never more than 2 running", maxRunning, 2);
}

runTests().catch((e) => console.log("FAIL - unexpected error", e));
