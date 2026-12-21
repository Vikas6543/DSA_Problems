/**
 * ==========================================================================
 * Async JavaScript | Q06: Implement a sleep / delay Function
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `sleep(ms)` that returns a Promise which resolves after `ms`
 *    milliseconds, so you can write:
 *
 *      console.log('a');
 *      await sleep(100);
 *      console.log('b');       // ~100ms later
 *
 *    Variants interviewers ask:
 *      - `sleep(ms, value)` resolves with a value.
 *      - a cancellable sleep (AbortSignal) — rejects when aborted.
 *      - "print 1, 2, 3 with 1 second between each".
 *
 *    Examples:
 *      await sleep(20)            -> undefined, after >= 20ms
 *      await sleep(10, 'done')    -> 'done'
 *      sleep(-5) / sleep(NaN)     -> treated as 0ms
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: JS has no blocking sleep on the main thread
 *      (and we don't WANT one — it would freeze the page). We want a NON-blocking
 *      pause: a promise that a timer resolves later; `await` suspends only the
 *      current async function.
 *      Ask: "Should it be cancellable? Should it resolve with a value? Do we
 *      need precise timing?" (Timers are minimum delays, never exact.)
 *    - Identifying the expected output: Promise<void> (or Promise<value>).
 *    - Thinking about a solution: `new Promise(resolve => setTimeout(resolve, ms))`.
 *      Then add value, validation, and cancellation.
 *    - Edge cases: negative / NaN / non-number ms; 0ms (still async!); very big
 *      ms (> 2^31-1 ~ 24.8 days overflows and fires immediately); aborting
 *      before or during the sleep.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (busy-wait: the WRONG way)
// ==========================================================================
/*
 * Logic: loop until Date.now() has advanced by ms.
 *
 * Why it is bad: it BLOCKS the single JS thread. During the loop nothing else
 * runs — no clicks, no rendering, no timers, no promise callbacks. In the
 * browser the page freezes. Interviewers show this to check you know why.
 *
 * Dry run: sleepBlocking(15) -> CPU spins ~15ms at 100% -> returns.
 * Time: O(ms) CPU time — work grows with the wait. Space: O(1).
 */
function sleepBlocking(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    /* spin — blocks everything */
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (promise + setTimeout)
// ==========================================================================
/*
 * Logic: create a promise; schedule `resolve` with setTimeout. Nothing blocks;
 * the timer is handled by the host, and when it fires the resolve callback
 * runs as a macrotask, which queues the `await` continuation as a microtask.
 *
 * Code explanation:
 *   - Normalize ms: non-finite or negative -> 0.
 *   - `setTimeout(resolve, ms, value)` — the 3rd+ args of setTimeout are passed
 *     to the callback, so resolve(value) is called.
 *
 * Dry run: await sleep(10, 'x')
 *   t=0   promise pending, timer registered, function suspended
 *   t=10  timer fires -> resolve('x') -> continuation microtask -> await gives 'x'
 *
 * Time: O(1) CPU (the waiting is free). Space: O(1).
 * WHY it works: waiting is delegated to the event loop instead of the CPU.
 */
function sleep(ms, value) {
  const safeMs = Number.isFinite(ms) && ms > 0 ? ms : 0;
  return new Promise((resolve) => setTimeout(resolve, safeMs, value));
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Cancellable sleep with AbortSignal (modern & composable):
 *     rejects with the signal's reason when aborted; clears the timer.
 * (b) Node built-in: `require('node:timers/promises').setTimeout(ms, value,
 *     { signal })` — mention it, but interviewers want you to write (a).
 * (c) Sleep returning a cancel function: `const { promise, cancel } = ...`.
 *     Pros: no AbortController needed. Cons: custom API.
 * (d) Print 1..n with a gap: a for loop with `await sleep()` (sequential).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 one-liner first, then offer (a)
 * if they ask about cancellation.
 */
function sleepWithSignal(ms, { signal } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const id = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(id);
      reject(signal.reason);
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function cancellableSleep(ms) {
  let id;
  let rejectFn;
  const promise = new Promise((resolve, reject) => {
    rejectFn = reject;
    id = setTimeout(resolve, ms);
  });
  const cancel = () => {
    clearTimeout(id);
    rejectFn(new Error('Sleep cancelled'));
  };
  return { promise, cancel };
}

async function printWithGap(items, gapMs, out) {
  for (const item of items) {
    out.push(item);
    await sleep(gapMs);
  }
  return out;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Why is sleep(0) still asynchronous?  A: setTimeout always queues a
 *    macrotask; code after `await sleep(0)` runs after current sync code AND
 *    all pending microtasks.
 * Q: Is sleep(100) exactly 100ms?  A: No, at least 100ms; it can be later if
 *    the thread is busy or the tab is in background (browsers throttle to 1s).
 * Q: How would you print 1,2,3 one second apart with a for loop + setTimeout
 *    and no await?  A: `setTimeout(() => log(i), i * 1000)` with `let i`
 *    (block scope per iteration) — classic closure question.
 * Q: How do you make a "real" blocking sleep?  A: `Atomics.wait` on a
 *    SharedArrayBuffer (workers / Node only) — almost never what you want.
 * Q: How would you test code that uses sleep without waiting?  A: Fake timers
 *    (jest.useFakeTimers / vi.useFakeTimers) or inject the sleep function.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `setTimeout(resolve(), ms)` — calls resolve IMMEDIATELY and passes its
 *    return value (undefined) as the callback.
 * 2. Busy-wait loops (Approach 1) — freezes UI.
 * 3. `items.forEach(async i => { await sleep(1000); log(i) })` — all print
 *    together after 1s, forEach doesn't wait.
 * 4. Forgetting to clear the timer on cancel -> it still fires later and keeps
 *    the Node process alive.
 * 5. Forgetting `await` -> `sleep(1000); next()` doesn't pause anything.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)}`}`);
}

(async () => {
  // Blocking version delays a 0ms timer
  let timerRanDuringBlock = false;
  setTimeout(() => (timerRanDuringBlock = true), 0);
  sleepBlocking(15);
  check('busy-wait blocks timers', timerRanDuringBlock, false);

  let t = Date.now();
  await sleep(20);
  check('sleep(20) waits >= ~20ms', Date.now() - t >= 18, true);

  check('sleep resolves with value', await sleep(5, 'done'), 'done');

  t = Date.now();
  await sleep(-5);
  await sleep(NaN);
  check('negative/NaN treated as 0', Date.now() - t < 50, true);

  // sleep(0) is still async
  const order = [];
  const p = sleep(0).then(() => order.push('after sleep'));
  order.push('sync');
  await p;
  check('sleep(0) is async', order, ['sync', 'after sleep']);

  // Abort during sleep
  const ac = new AbortController();
  setTimeout(() => ac.abort(new Error('aborted!')), 5);
  const r1 = await sleepWithSignal(200, { signal: ac.signal }).then(
    () => 'resolved',
    (e) => e.message
  );
  check('abort during sleep', r1, 'aborted!');

  // Already aborted
  const r2 = await sleepWithSignal(10, { signal: AbortSignal.abort(new Error('early')) }).then(
    () => 'resolved',
    (e) => e.message
  );
  check('already aborted', r2, 'early');
  check('signal sleep without abort', await sleepWithSignal(5).then(() => 'resolved'), 'resolved');

  const { promise, cancel } = cancellableSleep(200);
  setTimeout(cancel, 5);
  check('cancel function', await promise.catch((e) => e.message), 'Sleep cancelled');

  t = Date.now();
  const printed = await printWithGap([1, 2, 3], 10, []);
  check('print with gap order', printed, [1, 2, 3]);
  check('print with gap took >= ~30ms', Date.now() - t >= 28, true);
})();
