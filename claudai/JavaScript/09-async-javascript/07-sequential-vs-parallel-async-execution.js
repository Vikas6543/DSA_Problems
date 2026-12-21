/**
 * ==========================================================================
 * Async JavaScript | Q07: Sequential vs Parallel Async Execution
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    You have an array of ids and an async function `fetchItem(id)` (each call
 *    takes some time). Write functions that fetch ALL items and return the
 *    results IN THE SAME ORDER as the ids:
 *      (a) sequentially — one request at a time,
 *      (b) in parallel  — all requests at once,
 *    and explain when to use which, with a timing comparison.
 *
 *    Example (fetch durations: id1 40ms, id2 5ms, id3 20ms):
 *      ids = [1, 2, 3]
 *      sequential -> ['item-1','item-2','item-3']   ~65ms  (40+5+20)
 *      parallel   -> ['item-1','item-2','item-3']   ~40ms  (max of 40,5,20)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "parallel" in JS means CONCURRENT waiting:
 *      the single thread starts all requests, and the waiting happens in the
 *      background (network/timers). Nothing runs at the same time on the CPU.
 *      Ask: "Do the calls depend on each other? Is there a rate limit? Should
 *      one failure cancel everything or should I collect partial results?"
 *    - Identifying the expected output: Promise<Array> in input order.
 *    - Thinking about a solution: `for...of` + `await` = sequential (total =
 *      sum of times). Start all promises first, then `Promise.all` = parallel
 *      (total = slowest one). Order is kept by Promise.all because it stores
 *      results by INDEX, not by finish time.
 *    - Edge cases: empty array; one request rejects (Promise.all rejects fast,
 *      allSettled keeps going); huge array (parallel can overwhelm the server —
 *      use a concurrency limit, see Q10); dependent steps MUST be sequential.
 */

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
// Simulated API: different ids take different time so we can see ordering.
const DURATIONS = { 1: 40, 2: 5, 3: 20 };
async function fetchItem(id) {
  await delay(DURATIONS[id] ?? 15);
  if (id === 'bad') throw new Error('bad id');
  return `item-${id}`;
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (sequential: for...of + await)
// ==========================================================================
/*
 * Logic: loop over ids; await each fetch before starting the next.
 *
 * Dry run (ids [1,2,3], durations 40,5,20):
 *   | t (ms) | action                      | results            |
 *   |--------|-----------------------------|--------------------|
 *   | 0      | start fetch 1               | []                 |
 *   | 40     | got item-1, start fetch 2   | [item-1]           |
 *   | 45     | got item-2, start fetch 3   | [item-1, item-2]   |
 *   | 65     | got item-3 -> return        | [item-1..3]        |
 *
 * Time: total time = SUM of all durations (n requests * average). If the
 *   array doubles, the wall-clock time doubles. Space: O(n) results.
 * Use when: each call depends on the previous, or you must not hit the
 *   server with many calls at once.
 */
async function fetchAllSequential(ids, fetcher = fetchItem) {
  const results = [];
  for (const id of ids) {
    results.push(await fetcher(id)); // waits here every iteration
  }
  return results;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (parallel: Promise.all)
// ==========================================================================
/*
 * Logic: `ids.map(fetcher)` CALLS every fetch immediately -> n promises
 * already running. `Promise.all` waits for all and returns values in the
 * order of the input array.
 *
 * Dry run (same input):
 *   t=0  start 1, 2, 3 together
 *   t=5  item-2 done (stored at index 1)
 *   t=20 item-3 done (index 2)
 *   t=40 item-1 done (index 0) -> all done -> ['item-1','item-2','item-3']
 *
 * Time: total = MAX duration (the slowest request), not the sum.
 * Space: O(n) — n promises in flight.
 * WHY it works: the requests' waiting overlaps; JS only spends tiny CPU time
 * starting them and handling results.
 * Downside: Promise.all is fail-fast — first rejection rejects the whole
 * thing (other requests still run, their results are just ignored).
 */
async function fetchAllParallel(ids, fetcher = fetchItem) {
  return Promise.all(ids.map((id) => fetcher(id)));
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) reduce chain (pre-async/await sequential pattern):
 *     each step waits for the previous accumulated promise. Pros: works with
 *     plain promises. Cons: harder to read.
 *
 * (b) Promise.allSettled — parallel, never rejects; returns
 *     {status, value|reason} for each. Pros: partial results. Cons: you must
 *     check each status.
 *
 * (c) Start-then-await pattern for a FIXED number of independent calls:
 *       const userP = getUser(); const postsP = getPosts();
 *       const user = await userP; const posts = await postsP;
 *     Pros: readable. Cons: if postsP rejects while awaiting userP you can get
 *     an "unhandled rejection" warning — prefer Promise.all.
 *
 * (d) Batches / concurrency limit (see Q10) — middle ground.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Promise.all for independent work,
 * for...of for dependent / rate-limited work; mention allSettled and a
 * concurrency limit to show depth.
 */
function fetchAllReduce(ids, fetcher = fetchItem) {
  return ids.reduce(
    (chain, id) => chain.then((results) => fetcher(id).then((r) => [...results, r])),
    Promise.resolve([])
  );
}

async function fetchAllSettled(ids, fetcher = fetchItem) {
  const settled = await Promise.allSettled(ids.map((id) => fetcher(id)));
  return settled.map((s) => (s.status === 'fulfilled' ? s.value : `error: ${s.reason.message}`));
}

async function fetchAllInBatches(ids, batchSize, fetcher = fetchItem) {
  const results = [];
  for (let i = 0; i < ids.length; i += batchSize) {
    const batch = ids.slice(i, i + batchSize);
    results.push(...(await Promise.all(batch.map((id) => fetcher(id)))));
  }
  return results;
}

// The WRONG "parallel" attempt: map + await inside does run in parallel, but
// people often then forget Promise.all and get an array of PROMISES.
async function fetchAllMapForgotAll(ids) {
  return ids.map(async (id) => await fetchItem(id)); // array of promises!
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Is Promise.all truly parallel?  A: Concurrent — the waiting overlaps;
 *    JS still runs callbacks one at a time on one thread.
 * Q: Does Promise.all cancel other requests when one fails?  A: No; they keep
 *    running. Use AbortController to cancel them.
 * Q: How do you keep order in parallel?  A: Promise.all already keeps input
 *    order. If you collect manually, write `results[i] = value`, not push.
 * Q: 1000 requests at once?  A: Don't; use a concurrency limit (Q10) or batches.
 * Q: How would you measure the time?  A: performance.now()/Date.now() before
 *    and after, or console.time / console.timeEnd.
 * Q: What does `for await...of` do over an array of promises?  A: Awaits them
 *    in order; but if they were all created first, they already run in parallel.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `ids.forEach(async id => results.push(await fetchItem(id)))` — returns
 *    immediately; results fill later in FINISH order, not input order.
 * 2. Sequential awaits for independent data -> slow page loads.
 * 3. `ids.map(async ...)` without Promise.all -> array of promises (shown above).
 * 4. Pushing results in completion order in a manual parallel version.
 * 5. Using Promise.all when you need partial results (use allSettled).
 * 6. Firing thousands of requests at once and getting rate-limited.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)}`}`);
}
async function timed(fn) {
  const start = Date.now();
  const value = await fn();
  return { value, ms: Date.now() - start };
}

(async () => {
  const ids = [1, 2, 3];
  const expected = ['item-1', 'item-2', 'item-3'];

  const seq = await timed(() => fetchAllSequential(ids));
  const par = await timed(() => fetchAllParallel(ids));
  const red = await timed(() => fetchAllReduce(ids));
  const bat = await timed(() => fetchAllInBatches(ids, 2));

  console.log(`Timing: sequential ~${seq.ms}ms, reduce ~${red.ms}ms, batches(2) ~${bat.ms}ms, parallel ~${par.ms}ms`);
  check('sequential result', seq.value, expected);
  check('parallel result (input order kept)', par.value, expected);
  check('reduce chain result', red.value, expected);
  check('batches result', bat.value, expected);
  check('sequential takes ~sum (>= 60ms)', seq.ms >= 60, true);
  check('parallel takes ~max (much less than sequential)', par.ms < seq.ms * 0.8, true);

  check('empty array sequential', await fetchAllSequential([]), []);
  check('empty array parallel', await fetchAllParallel([]), []);

  const failFast = await fetchAllParallel([1, 'bad', 3]).catch((e) => `rejected: ${e.message}`);
  check('Promise.all fails fast', failFast, 'rejected: bad id');
  check('allSettled keeps partial', await fetchAllSettled([1, 'bad', 3]), [
    'item-1',
    'error: bad id',
    'item-3',
  ]);

  const wrong = await fetchAllMapForgotAll([1]);
  check('forgot Promise.all gives promises', wrong[0] instanceof Promise, true);
  await Promise.all(wrong);

  // forEach bug: results in finish order and returned too early
  const out = [];
  ids.forEach(async (id) => out.push(await fetchItem(id)));
  check('forEach returns before anything finished', out.length, 0);
  await delay(60);
  check('forEach fills in FINISH order', out, ['item-2', 'item-3', 'item-1']);
})();
