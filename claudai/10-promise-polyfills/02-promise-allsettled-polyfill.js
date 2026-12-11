/**
 * ==========================================================================
 * Promise Polyfills | Q02: Promise.allSettled Polyfill
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Promise.myAllSettled(iterable).
 *
 *    Promise.myAllSettled([delay(20, 1), reject("x"), 3]) ->
 *      [ { status: "fulfilled", value: 1 },
 *        { status: "rejected",  reason: "x" },
 *        { status: "fulfilled", value: 3 } ]
 *    Promise.myAllSettled([]) -> []
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - Waits for EVERY input to settle (fulfil or reject). Never fast-fails.
 *    - The returned promise ALWAYS fulfils (never rejects) — except when the
 *      input itself is not iterable, which rejects with a TypeError.
 *    - Result objects (input order):
 *        { status: "fulfilled", value }   or   { status: "rejected", reason }
 *      Note the key name differs: `value` vs `reason`.
 *    - Plain values / thenables are normalised with Promise.resolve.
 *    - Empty iterable -> fulfils with [].
 *    - ES2020. Use case: dashboards loading several widgets, batch uploads —
 *      you want to show partial success instead of failing everything.
 *
 *    WHY WE DON'T OVERWRITE NATIVE Promise.allSettled:
 *    Shared global: any difference in shape (e.g. `error` instead of
 *    `reason`) or timing would break libraries that check result.status.
 *    A real polyfill guards with `if (!Promise.allSettled)`. We name ours
 *    Promise.myAllSettled to compare against native.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "Promise.all that never fails".
 *    - Identifying the expected output: Promise<Array<{status, value|reason}>>.
 *    - Thinking about a solution: same skeleton as Promise.all (index +
 *      counter), but BOTH the fulfil and reject handler store a result and
 *      decrement the counter. Simpler idea: map every promise to one that
 *      never rejects, then Promise.all them.
 *    - Edge cases: empty input, all reject, all fulfil, plain values,
 *      thenables, non-iterable input, rejection with undefined reason.
 */
"use strict"; // strict mode: `this` stays null/undefined instead of becoming globalThis

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive first attempt)
// ==========================================================================
/*
 * Logic: await each promise in a loop with try/catch.
 *
 * Problems:
 *   - Handlers are attached LATE: while we `await` a slow first promise,
 *     a later promise may reject with no handler attached yet. Node then
 *     reports an unhandled rejection (and by default CRASHES the process,
 *     ERR_UNHANDLED_REJECTION). Browsers log "Uncaught (in promise)".
 *   - Results only start being collected in input order, one at a time —
 *     fine for correctness, but the late handlers are a real bug.
 *
 * Dry run: [delay(10,1), Promise.reject("x")]
 *   await p0 -> {fulfilled, 1}; await p1 -> catch -> {rejected, "x"}
 *
 * Time: O(n) + time of the slowest promise. Space: O(n).
 */
async function allSettledNaive(promises) {
  const results = [];
  for (const p of promises) {
    try {
      results.push({ status: "fulfilled", value: await p });
    } catch (reason) {
      results.push({ status: "rejected", reason });
    }
  }
  return results;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (spec-faithful implementation)
// ==========================================================================
/*
 * Logic: like Promise.all, but both handlers record a result:
 *   Promise.resolve(item).then(
 *     value  => record(index, { status: "fulfilled", value }),
 *     reason => record(index, { status: "rejected", reason })
 *   )
 *   record stores at index, decrements remaining, resolves at 0.
 *   reject is only used for a non-iterable input.
 *
 *   Handlers are attached to ALL items immediately (synchronously), so no
 *   rejection is ever "unhandled".
 *
 * Dry run: [delay(20, "A"), fail(5, "x"), "C"]
 *   microtask: "C"  -> results[2] = fulfilled C   remaining 2
 *   5ms:       "x"  -> results[1] = rejected x    remaining 1
 *   20ms:      "A"  -> results[0] = fulfilled A   remaining 0 -> resolve
 *
 * Time: O(n) setup, total wait = slowest promise. Space: O(n).
 */
if (!Promise.myAllSettled) {
  Promise.myAllSettled = function myAllSettled(iterable) {
    return new Promise((resolve, reject) => {
      let items;
      try {
        if (iterable == null || typeof iterable[Symbol.iterator] !== "function") {
          throw new TypeError(`${typeof iterable} is not iterable`);
        }
        items = [...iterable];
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
      const record = (index, entry) => {
        results[index] = entry;
        remaining -= 1;
        if (remaining === 0) resolve(results);
      };
      items.forEach((item, index) => {
        Promise.resolve(item).then(
          (value) => record(index, { status: "fulfilled", value }),
          (reason) => record(index, { status: "rejected", reason })
        );
      });
    });
  };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Build on Promise.all (the most elegant answer):
 *      Promise.all([...iterable].map(p => Promise.resolve(p).then(
 *        value => ({ status: "fulfilled", value }),
 *        reason => ({ status: "rejected", reason }))))
 *    Every mapped promise FULFILS, so Promise.all never fast-fails.
 *    Pros: 5 lines, shows composition. Cons: relies on Promise.all.
 *
 * B) Same with async/await inside map:
 *      Promise.all(arr.map(async p => { try { return {status:"fulfilled", value: await p} } catch (reason) { return {status:"rejected", reason} } }))
 *
 * WHICH ONE TO USE IN AN INTERVIEW: start with A (shows you understand
 * "turn rejections into values"); if they forbid Promise.all, write Approach 2.
 */
function allSettledViaAll(iterable) {
  return Promise.all(
    [...iterable].map((p) =>
      Promise.resolve(p).then(
        (value) => ({ status: "fulfilled", value }),
        (reason) => ({ status: "rejected", reason })
      )
    )
  );
}

function allSettledAsyncMap(iterable) {
  return Promise.all(
    [...iterable].map(async (p) => {
      try {
        return { status: "fulfilled", value: await p };
      } catch (reason) {
        return { status: "rejected", reason };
      }
    })
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. all vs allSettled? all fast-fails with the first reason; allSettled
 *     always waits and reports every outcome.
 * Q2. How to get only successful values? results.filter(r => r.status ===
 *     "fulfilled").map(r => r.value).
 * Q3. Can allSettled reject? Only for invalid (non-iterable) input.
 * Q4. Retry only the failed requests? Keep the index of rejected entries and
 *     re-run those tasks.
 * Q5. Add a timeout per promise? Wrap each in Promise.race with a timer.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using `error` / `value` for rejected results — the key is `reason`.
 * 2. Calling reject() when an item rejects (that's Promise.all behaviour).
 * 3. push() instead of index assignment -> wrong order.
 * 4. Forgetting the empty-input case.
 * 5. Status strings typo: "resolved" instead of "fulfilled".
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
const settle = (p) => p.then((v) => ["fulfilled", v], (e) => ["rejected", e instanceof Error ? e.name : e]);

async function runTests() {
  const make = () => [delay(20, "A"), fail(5, "x"), "C", { then: (r) => r("T") }];
  check("mixed results in order", await Promise.myAllSettled(make()), await Promise.allSettled(make()));
  check("empty", await Promise.myAllSettled([]), await Promise.allSettled([]));
  const allFail = () => [fail(5, 1), fail(1, 2)];
  check("all reject -> still fulfils", await settle(Promise.myAllSettled(allFail())), await settle(Promise.allSettled(allFail())));
  check("non-iterable rejects TypeError", await settle(Promise.myAllSettled(42)), await settle(Promise.allSettled(42)));

  const errObj = new Error("bad");
  const withErr = await Promise.myAllSettled([Promise.reject(errObj)]);
  check("reason is the exact error object", withErr[0].reason === errObj, true);

  check("via Promise.all", await allSettledViaAll(make()), await Promise.allSettled(make()));
  check("via async map", await allSettledAsyncMap(make()), await Promise.allSettled(make()));
  // Safe order for the naive version: the rejection happens AFTER we start
  // awaiting it. With [delay(50, 1), fail(1, "r")] Node would crash with
  // ERR_UNHANDLED_REJECTION, because nobody listens to the 2nd promise yet.
  check("naive works when rejections come late", await allSettledNaive([delay(1, 1), fail(10, "r")]), [
    { status: "fulfilled", value: 1 },
    { status: "rejected", reason: "r" },
  ]);

  const results = await Promise.myAllSettled([delay(3, 1), fail(1, "e"), 3]);
  check(
    "extract successes",
    results.filter((r) => r.status === "fulfilled").map((r) => r.value),
    [1, 3]
  );
}

runTests().catch((e) => console.log("FAIL - unexpected error", e));
