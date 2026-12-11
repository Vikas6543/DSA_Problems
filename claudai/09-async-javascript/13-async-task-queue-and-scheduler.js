/**
 * ==========================================================================
 * Async JavaScript | Q13: Async Task Queue and Scheduler (priority, pause/resume)
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a `TaskQueue` that runs async tasks ONE BY ONE (or `concurrency`
 *    at a time) in the order they were added:
 *
 *      const q = new TaskQueue();
 *      q.add(() => fetchA());     // returns a promise for A's result
 *      q.add(() => fetchB());     // starts only after A finishes
 *
 *    Extensions (machine-coding style):
 *      - priority: `q.add(task, { priority: 10 })` — higher priority runs first
 *        among tasks that are WAITING (running tasks are not interrupted),
 *      - pause() / resume(),
 *      - onIdle(): promise that resolves when the queue is empty & idle,
 *      - an error in one task must not stop the queue.
 *
 *    Example (concurrency 1, queue paused while adding):
 *      add(low, p=1), add(high, p=5), add(mid, p=3) -> resume -> high, mid, low
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: it's a scheduler that decides WHEN each task
 *      starts. Real uses: upload queues, analytics batching, rate-limited APIs,
 *      animations that must not overlap, saving drafts in order.
 *      Ask: "Concurrency? Should add() return a promise of the task's result?
 *      Priority ties -> FIFO? What happens on error?"
 *    - Identifying the expected output: add() returns Promise<task result>;
 *      the queue processes tasks automatically.
 *    - Thinking about a solution: simplest = a promise chain: `tail =
 *      tail.then(task)`. Better = an explicit array queue + `running` counter +
 *      a `next()` function that starts tasks while `running < concurrency`.
 *    - Edge cases: task throws synchronously; task returns a non-promise;
 *      add() while paused; resume() when nothing queued; equal priorities must
 *      stay FIFO (stable); onIdle when already idle.
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (promise chain "mutex")
// ==========================================================================
/*
 * Logic: keep `tail`, the promise of the last task. Each add() chains the new
 * task after the tail: `tail = tail.then(() => task())`.
 * Catch errors on the stored tail so one failure doesn't break the chain,
 * but give the caller the real (possibly rejected) promise.
 *
 * Dry run: add(A 20ms), add(B 5ms)
 *   tail0 = resolved
 *   A: runA = tail0.then(A)        tail = runA (errors swallowed)
 *   B: runB = tail.then(B)         -> B starts only after A ends (t=20) -> 25
 *
 * Limitations: no priority (order fixed at add time), no pause, concurrency 1.
 * Time: O(1) per add. Space: O(1) (just the tail reference).
 */
function createSerialQueue() {
  let tail = Promise.resolve();
  return function add(task) {
    const run = tail.then(() => task());
    tail = run.catch(() => {}); // keep the chain alive after errors
    return run;
  };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (class with queue, priority, concurrency, pause)
// ==========================================================================
/*
 * Data:
 *   queue    : array of { task, priority, seq, resolve, reject }
 *   running  : how many tasks are executing now
 *   paused   : boolean
 *   idleWaiters : resolvers for onIdle()
 *
 * add(task, { priority }):
 *   wrap in a promise, push to queue, keep the queue sorted by
 *   (priority desc, seq asc) -> stable for ties. Then call _next().
 *
 * _next():
 *   while not paused AND running < concurrency AND queue not empty:
 *     take the first item, running++,
 *     Promise.resolve().then(item.task)   // catches sync throws
 *       .then(item.resolve, item.reject)
 *       .finally(() => { running--; _next(); check idle })
 *
 * Insertion: binary-search-free simple version — find the first index with a
 * lower priority and splice before it: O(n) per add, which is fine for UI-sized
 * queues. (A heap gives O(log n), see follow-ups.)
 *
 * Dry run (concurrency 1, paused, adds: low p1, high p5, mid p3):
 *   queue after adds: [high(5), mid(3), low(1)]
 *   resume -> run high -> done -> run mid -> done -> run low -> idle
 *
 * Time: add O(n) (sorted insert), start O(1). Space: O(n) waiting tasks.
 */
class TaskQueue {
  constructor({ concurrency = 1, autoStart = true } = {}) {
    this.concurrency = concurrency;
    this.paused = !autoStart;
    this.queue = [];
    this.running = 0;
    this.seq = 0;
    this.idleWaiters = [];
  }

  add(task, { priority = 0 } = {}) {
    return new Promise((resolve, reject) => {
      const item = { task, priority, seq: this.seq++, resolve, reject };
      const idx = this.queue.findIndex((q) => q.priority < priority);
      if (idx === -1) this.queue.push(item);
      else this.queue.splice(idx, 0, item); // before the first lower priority -> stable
      this._next();
    });
  }

  pause() {
    this.paused = true;
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this._next();
  }

  get size() {
    return this.queue.length;
  }

  onIdle() {
    if (this.running === 0 && this.queue.length === 0) return Promise.resolve();
    return new Promise((resolve) => this.idleWaiters.push(resolve));
  }

  clear() {
    // drop waiting tasks (running ones finish)
    for (const item of this.queue) item.reject(new Error('Task cleared'));
    this.queue = [];
  }

  _next() {
    while (!this.paused && this.running < this.concurrency && this.queue.length) {
      const item = this.queue.shift();
      this.running++;
      Promise.resolve()
        .then(item.task) // sync throw -> rejection
        .then(item.resolve, item.reject) // error isolated to this task
        .finally(() => {
          this.running--;
          this._next();
          if (this.running === 0 && this.queue.length === 0) {
            this.idleWaiters.splice(0).forEach((r) => r());
          }
        });
    }
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Async-loop consumer: one `async` worker that `while(queue.length)
 *     await queue.shift()()`; restarts when new work arrives. Pros: very
 *     readable. Cons: concurrency > 1 needs several workers.
 *
 * (b) Time-sliced scheduler (cooperative): run many SMALL sync jobs, but yield
 *     to the event loop every N ms (setTimeout 0 / scheduler.yield in modern
 *     browsers) so the UI stays responsive. That's how React's scheduler
 *     thinks about work (in spirit).
 *
 * (c) Heap-based priority queue for big queues: O(log n) insert/remove.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: start with the promise-chain mutex (2 min),
 * then build the class when they add priority / pause / concurrency.
 */
function createAsyncLoopQueue() {
  const queue = [];
  let working = false;
  async function work() {
    if (working) return;
    working = true;
    while (queue.length) {
      const { task, resolve, reject } = queue.shift();
      try {
        resolve(await task());
      } catch (e) {
        reject(e);
      }
    }
    working = false;
  }
  return (task) =>
    new Promise((resolve, reject) => {
      queue.push({ task, resolve, reject });
      work();
    });
}

// Time-sliced runner: processes sync jobs, yielding every `sliceMs`
async function runTimeSliced(jobs, sliceMs = 5) {
  const results = [];
  let sliceStart = Date.now();
  let yields = 0;
  for (const job of jobs) {
    results.push(job());
    if (Date.now() - sliceStart >= sliceMs) {
      await new Promise((r) => setTimeout(r, 0)); // let the event loop breathe
      yields++;
      sliceStart = Date.now();
    }
  }
  return { results, yields };
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: How is this different from the concurrency limiter (Q10)?  A: Same core
 *    (running counter + queue), plus scheduling policy (priority), lifecycle
 *    (pause/resume/clear) and events (onIdle).
 * Q: How would you add per-task timeout / retry?  A: Wrap the task before add()
 *    (Q08/Q09) or accept options per task.
 * Q: Starvation with priorities?  A: Low priority tasks may never run if high
 *    ones keep coming. Fix with "aging" (raise priority over time).
 * Q: Persisting a queue (offline-first)?  A: Store serialisable job
 *    descriptions in IndexedDB/localStorage, replay on reconnect.
 * Q: Why `Promise.resolve().then(item.task)` instead of `item.task()`?
 *    A: Converts sync throws and non-promise returns into a promise uniformly.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Storing promises instead of task functions (they start immediately).
 * 2. One rejected task breaks the chain (forgetting `.catch` on the tail).
 * 3. Unstable priority ordering (sort without tie-breaker in old engines).
 * 4. Forgetting to call _next() after resume() or after a task finishes.
 * 5. Decrementing `running` only on success -> queue stalls after an error.
 * 6. Resolving onIdle waiters while tasks are still queued but paused.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)}`}`);
}
const job = (log, name, ms, fail = false) => async () => {
  log.push(`start ${name}`);
  await sleep(ms);
  log.push(`end ${name}`);
  if (fail) throw new Error(`${name} failed`);
  return name;
};

(async () => {
  // Serial queue (promise chain)
  const log1 = [];
  const add = createSerialQueue();
  const r1 = await Promise.all([
    add(job(log1, 'A', 20)),
    add(job(log1, 'B', 5)).catch((e) => e.message),
    add(job(log1, 'C', 5, true)).catch((e) => e.message),
    add(job(log1, 'D', 5)),
  ]);
  check('serial: results', r1, ['A', 'B', 'C failed', 'D']);
  check('serial: strictly one by one', log1, ['start A', 'end A', 'start B', 'end B', 'start C', 'end C', 'start D', 'end D']);

  // Priority queue, started paused
  const log2 = [];
  const q = new TaskQueue({ concurrency: 1, autoStart: false });
  const ps = [
    q.add(job(log2, 'low', 5), { priority: 1 }),
    q.add(job(log2, 'high', 5), { priority: 5 }),
    q.add(job(log2, 'mid', 5), { priority: 3 }),
    q.add(job(log2, 'high2', 5), { priority: 5 }), // tie -> after 'high' (FIFO)
  ];
  check('priority: nothing runs while paused', [log2.length, q.size], [0, 4]);
  q.resume();
  await Promise.all(ps);
  check('priority: order', log2.filter((l) => l.startsWith('start')), ['start high', 'start high2', 'start mid', 'start low']);

  // Concurrency 2 + errors do not stop the queue
  const q2 = new TaskQueue({ concurrency: 2 });
  let maxRunning = 0;
  const watch = setInterval(() => (maxRunning = Math.max(maxRunning, q2.running)), 1);
  const log3 = [];
  const results = await Promise.all([
    q2.add(job(log3, 'a', 15)),
    q2.add(job(log3, 'b', 15, true)).catch((e) => e.message),
    q2.add(() => { throw new Error('sync boom'); }).catch((e) => e.message),
    q2.add(() => 42), // non-promise return
  ]);
  clearInterval(watch);
  check('concurrency: results & errors isolated', results, ['a', 'b failed', 'sync boom', 42]);
  check('concurrency: max 2 running', maxRunning <= 2, true);

  // pause in the middle
  const log4 = [];
  const q3 = new TaskQueue();
  q3.add(job(log4, 'one', 10));
  const p2 = q3.add(job(log4, 'two', 5));
  q3.pause(); // 'one' already running, 'two' must wait
  await sleep(40);
  check('pause: running task finishes, next waits', log4, ['start one', 'end one']);
  q3.resume();
  await p2;
  check('resume: continues', log4, ['start one', 'end one', 'start two', 'end two']);

  // onIdle
  const q4 = new TaskQueue({ concurrency: 3 });
  let finished = 0;
  for (let i = 0; i < 5; i++) q4.add(() => sleep(5).then(() => finished++));
  await q4.onIdle();
  check('onIdle after all tasks', finished, 5);
  check('onIdle when already idle resolves', await q4.onIdle().then(() => 'idle'), 'idle');

  // clear
  const q5 = new TaskQueue({ autoStart: false });
  const cleared = q5.add(() => 'never').catch((e) => e.message);
  q5.clear();
  check('clear rejects waiting tasks', await cleared, 'Task cleared');

  // Async-loop queue
  const log5 = [];
  const add2 = createAsyncLoopQueue();
  const r5 = await Promise.all([add2(job(log5, 'x', 10)), add2(job(log5, 'y', 5))]);
  check('async-loop queue', [r5, log5], [['x', 'y'], ['start x', 'end x', 'start y', 'end y']]);

  // Time slicing: a timer gets a chance to run in the middle of heavy work
  let timerRan = false;
  setTimeout(() => (timerRan = true), 0);
  const heavy = Array.from({ length: 200 }, (_, i) => () => {
    const end = Date.now() + 0.2;
    while (Date.now() < end);
    return i;
  });
  const { results: sliced, yields } = await runTimeSliced(heavy, 5);
  check('time slicing: all results', sliced.length, 200);
  check('time slicing: yielded to event loop', yields > 0 && timerRan, true);
})();
