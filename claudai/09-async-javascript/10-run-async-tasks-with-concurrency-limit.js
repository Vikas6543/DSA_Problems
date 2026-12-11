/**
 * ==========================================================================
 * Async JavaScript | Q10: Run Async Tasks with a Concurrency Limit
 * Difficulty: Advanced
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array of TASKS (functions that return promises) and a number
 *    `limit`, run them so that AT MOST `limit` tasks are running at any time.
 *    As soon as one finishes, start the next one. Resolve with all results in
 *    the ORIGINAL order (like Promise.all).
 *
 *    Example (limit = 2):
 *      tasks: A(30ms) B(10ms) C(10ms) D(10ms)
 *      t=0   start A, B
 *      t=10  B done -> start C
 *      t=20  C done -> start D
 *      t=30  A done, D done -> resolve [A, B, C, D]
 *
 *      runWithLimit([], 3)           -> []
 *      runWithLimit(tasks, 100)      -> behaves like Promise.all
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: this is a "promise pool" (like p-limit /
 *      async.mapLimit). Used for uploading 100 files 3 at a time, crawling,
 *      batch API calls without hitting rate limits.
 *      Ask: "Tasks or promises?" (MUST be functions — a promise has already
 *      started!) "Fail fast or collect errors? Keep order?"
 *    - Identifying the expected output: Promise<results[]> in input order.
 *    - Thinking about a solution:
 *        Simple: split into batches of `limit` and Promise.all each batch. Easy,
 *        but a slow task blocks its whole batch.
 *        Better: a POOL — start `limit` "workers"; each worker takes the next
 *        index from a shared counter until none are left. No idle slots.
 *    - Edge cases: empty list; limit <= 0 (throw) or > length; a task rejects;
 *      tasks that throw synchronously; results must be stored by index.
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Instrumented task factory so tests can verify "max running at once".
function makeTasks(durations, tracker, failAt = -1) {
  return durations.map((ms, i) => async () => {
    tracker.running++;
    tracker.max = Math.max(tracker.max, tracker.running);
    tracker.started.push(i);
    await sleep(ms);
    tracker.running--;
    if (i === failAt) throw new Error(`task ${i} failed`);
    return `r${i}`;
  });
}
const newTracker = () => ({ running: 0, max: 0, started: [] });

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (fixed batches)
// ==========================================================================
/*
 * Logic: slice tasks into chunks of size `limit`; run each chunk with
 * Promise.all; wait for the chunk before starting the next.
 *
 * Problem: a batch is as slow as its SLOWEST task. With A=30ms in batch 1,
 * B finishes at 10ms but its slot sits idle for 20ms.
 *
 * Dry run (limit 2, A30 B10 C10 D10):
 *   batch [A,B] -> done at 30
 *   batch [C,D] -> done at 40      (pool version finishes at 30)
 *
 * Time: sum over batches of the slowest task in each batch.
 * Space: O(n) results.
 */
async function runInBatches(tasks, limit) {
  const results = [];
  for (let i = 0; i < tasks.length; i += limit) {
    const batch = tasks.slice(i, i + limit).map((task) => task());
    results.push(...(await Promise.all(batch)));
  }
  return results;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (worker pool)
// ==========================================================================
/*
 * Logic:
 *   - `nextIndex` is a shared counter (safe: JS is single threaded, so
 *     `const i = nextIndex++` can't race).
 *   - Start min(limit, n) workers. Each worker loops:
 *       take index i, run tasks[i], store results[i], repeat until no tasks.
 *   - Promise.all(workers) resolves when every worker has drained the queue.
 *   - Fail fast: if a task rejects, its worker rejects -> Promise.all rejects.
 *
 * Dry run (limit 2, A30 B10 C10 D10):
 *   | t  | worker 1     | worker 2      | nextIndex |
 *   |----|--------------|---------------|-----------|
 *   | 0  | A start      | B start       | 2         |
 *   | 10 | (A running)  | B done, C     | 3         |
 *   | 20 | (A running)  | C done, D     | 4         |
 *   | 30 | A done, stop | D done, stop  | 4         |
 *
 * Time: close to optimal — no slot is idle while tasks remain.
 *   Total ≈ (sum of durations) / limit in the best case.
 * Space: O(n) results + O(limit) workers.
 * WHY it works: each worker pulls work as soon as it is free (pull-based),
 * instead of waiting for a whole batch (push-based).
 */
async function runWithLimit(tasks, limit) {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError('limit must be >= 1');
  const results = new Array(tasks.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < tasks.length) {
      const i = nextIndex++;
      results[i] = await tasks[i](); // store by index -> original order
    }
  }

  const workers = Array.from({ length: Math.min(limit, tasks.length) }, worker);
  await Promise.all(workers);
  return results;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Recursive "launch next on finish" with a manual counter, written with
 *     raw promises (common interview version). Shows the mechanism clearly.
 *
 * (b) allSettled-style pool: never rejects; returns {status, value|reason}.
 *     Useful for uploads where some may fail.
 *
 * (c) `createLimiter(limit)` (like the p-limit library): returns a function
 *     `limit(fn)` you can call anywhere; it queues fn when the pool is full.
 *     Pros: works for tasks that arrive over time (not a fixed array).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: the worker pool (Approach 2) — short and
 * correct. If they ask "tasks arrive dynamically", build createLimiter.
 */
function runWithLimitRecursive(tasks, limit) {
  return new Promise((resolve, reject) => {
    const results = new Array(tasks.length);
    let next = 0;
    let done = 0;
    let failed = false;
    if (tasks.length === 0) return resolve(results);

    function launch() {
      if (failed || next >= tasks.length) return;
      const i = next++;
      Promise.resolve()
        .then(() => tasks[i]()) // also catches sync throws
        .then((value) => {
          results[i] = value;
          done++;
          if (done === tasks.length) resolve(results);
          else launch();
        })
        .catch((err) => {
          failed = true;
          reject(err);
        });
    }
    for (let k = 0; k < Math.min(limit, tasks.length); k++) launch();
  });
}

async function runWithLimitSettled(tasks, limit) {
  const wrapped = tasks.map((task) => () =>
    Promise.resolve()
      .then(task)
      .then(
        (value) => ({ status: 'fulfilled', value }),
        (reason) => ({ status: 'rejected', reason: reason.message })
      )
  );
  return runWithLimit(wrapped, limit);
}

function createLimiter(limit) {
  let active = 0;
  const queue = [];
  const runNext = () => {
    if (active >= limit || queue.length === 0) return;
    active++;
    const { fn, resolve, reject } = queue.shift();
    Promise.resolve()
      .then(fn)
      .then(resolve, reject)
      .finally(() => {
        active--;
        runNext();
      });
  };
  return (fn) =>
    new Promise((resolve, reject) => {
      queue.push({ fn, resolve, reject });
      runNext();
    });
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Why must input be functions, not promises?  A: A promise is already
 *    running when created; you cannot limit something that already started.
 * Q: Is `nextIndex++` thread-safe?  A: Yes; JS runs one callback at a time,
 *    and there's no await between reading and incrementing.
 * Q: On failure, should other tasks stop?  A: Fail-fast stops STARTING new
 *    tasks (recursive version), running ones finish. For true cancel, pass an
 *    AbortSignal to tasks.
 * Q: How to add a per-task timeout or retry?  A: Wrap each task (Q08/Q09)
 *    before giving it to the pool.
 * Q: Rate limit (N per second) vs concurrency limit?  A: Different! Rate
 *    limiting needs a token bucket / time windows.
 * Q: Priority?  A: Use a priority queue instead of FIFO in createLimiter (Q13).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Passing promises (`urls.map(fetch)`) — all start immediately.
 * 2. `results.push(value)` — results end up in completion order.
 * 3. Batching and calling it a pool (idle slots).
 * 4. Forgetting the empty-array case -> Promise never resolves (recursive
 *    version without the early return).
 * 5. Launching `limit` workers when tasks.length < limit is fine for the pool,
 *    but in the recursive version be careful not to call resolve twice.
 * 6. Not handling sync throws inside a task (wrap with Promise.resolve().then).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)}`}`);
}

(async () => {
  const durations = [80, 15, 15, 15, 15];
  const expected = ['r0', 'r1', 'r2', 'r3', 'r4'];

  for (const [name, fn] of [
    ['batches', runInBatches],
    ['pool', runWithLimit],
    ['recursive', runWithLimitRecursive],
  ]) {
    const tr = newTracker();
    const start = Date.now();
    const res = await fn(makeTasks(durations, tr), 2);
    const ms = Date.now() - start;
    console.log(`  ${name}: took ~${ms}ms, max concurrent = ${tr.max}`);
    check(`${name}: results in order`, res, expected);
    check(`${name}: never more than 2 at once`, tr.max <= 2, true);
    check(`${name}: empty list`, await fn([], 3), []);
  }

  // Pool beats batches when one task is slow
  let t = Date.now();
  await runInBatches(makeTasks(durations, newTracker()), 2);
  const batchMs = Date.now() - t;
  t = Date.now();
  await runWithLimit(makeTasks(durations, newTracker()), 2);
  const poolMs = Date.now() - t;
  check('pool is faster than batches here', poolMs < batchMs, true);

  // limit bigger than the list -> like Promise.all
  const big = newTracker();
  check('limit > n', await runWithLimit(makeTasks([5, 5, 5], big), 10), ['r0', 'r1', 'r2']);
  check('limit > n runs all at once', big.max, 3);

  // limit = 1 -> sequential
  const one = newTracker();
  await runWithLimit(makeTasks([5, 5, 5], one), 1);
  check('limit 1 is sequential', one.max, 1);

  // invalid limit
  check('limit 0 throws', await runWithLimit([], 0).catch((e) => e.name), 'RangeError');

  // failure: fail fast
  const failing = await runWithLimit(makeTasks([5, 5, 5], newTracker(), 1), 2).catch((e) => e.message);
  check('pool fails fast', failing, 'task 1 failed');
  const failing2 = await runWithLimitRecursive(makeTasks([5, 5, 5], newTracker(), 1), 2).catch((e) => e.message);
  check('recursive fails fast', failing2, 'task 1 failed');
  await sleep(20); // let any in-flight tasks finish

  // settled pool
  const settled = await runWithLimitSettled(makeTasks([5, 5, 5], newTracker(), 1), 2);
  check('settled pool', settled, [
    { status: 'fulfilled', value: 'r0' },
    { status: 'rejected', reason: 'task 1 failed' },
    { status: 'fulfilled', value: 'r2' },
  ]);

  // limiter for dynamic tasks
  const limiter = createLimiter(2);
  const lt = newTracker();
  const tasks = makeTasks([15, 15, 15, 15], lt);
  const res = await Promise.all(tasks.map((task) => limiter(task)));
  check('createLimiter results', res, ['r0', 'r1', 'r2', 'r3']);
  check('createLimiter max 2', lt.max, 2);
  check('createLimiter propagates errors', await limiter(async () => { throw new Error('x'); }).catch((e) => e.message), 'x');
})();
