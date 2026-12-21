/**
 * ==========================================================================
 * Async JavaScript | Q08: Promise with Timeout
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `withTimeout(promise, ms)` that returns a new promise which:
 *      - settles like `promise` if it settles within `ms` milliseconds,
 *      - otherwise REJECTS with an Error('Timed out after <ms>ms').
 *
 *    Examples:
 *      withTimeout(resolveAfter(10, 'ok'), 100)   -> 'ok'
 *      withTimeout(resolveAfter(200, 'ok'), 20)   -> rejects 'Timed out after 20ms'
 *      withTimeout(rejectAfter(10, 'boom'), 100)  -> rejects 'boom'
 *
 *    Bonus: a version that takes an async FUNCTION and ABORTS the real work
 *    (e.g. fetch) when the timeout hits.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: it's a race between "the work" and "a
 *      timer". Whoever settles first wins -> Promise.race.
 *      Ask: "Should the timer be cleared when the work finishes? Should the
 *      underlying work be cancelled? Custom error type/message?"
 *    - Identifying the expected output: a Promise with the same value, or a
 *      rejection with a timeout error the caller can recognise (name/class).
 *    - Thinking about a solution: Promise.race([promise, timeoutPromise]).
 *      Improve: clear the timer in finally (otherwise the timer keeps the Node
 *      process alive and wastes resources), use a custom TimeoutError.
 *    - Edge cases: promise settles exactly around ms; ms = 0; non-promise value
 *      passed (wrap with Promise.resolve); the original promise rejects later
 *      after timeout (must not cause unhandled rejection); timeout does NOT stop
 *      the original work unless we abort it.
 */

const resolveAfter = (ms, v) => new Promise((r) => setTimeout(r, ms, v));
const rejectAfter = (ms, msg) =>
  new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms));

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (race, but never clears the timer)
// ==========================================================================
/*
 * Logic: Promise.race([promise, new Promise((_, reject) => setTimeout(reject, ms))]).
 *
 * Problems:
 *   - The timer is never cleared. If the work finishes in 10ms and ms=10000,
 *     a pending 10s timer stays alive — in Node it keeps the process running;
 *     in a loop of many calls it leaks timers.
 *   - Generic error, hard to tell a timeout from a real failure.
 *
 * Dry run: withTimeoutBrute(resolveAfter(10,'ok'), 50)
 *   t=10 work resolves -> race resolves 'ok'
 *   t=50 timer fires -> reject() on an already-lost race promise (ignored),
 *        but the timer existed for 50ms for nothing.
 *
 * Time: O(1). Space: O(1) + one live timer until ms passes.
 */
function withTimeoutBrute(promise, ms) {
  const timeout = new Promise((_, reject) =>
    setTimeout(() => reject(new Error(`Timed out after ${ms}ms`)), ms)
  );
  return Promise.race([promise, timeout]);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (race + clearTimeout + TimeoutError)
// ==========================================================================
/*
 * Logic:
 *   1. Keep the timer id.
 *   2. Race the work against the timeout promise.
 *   3. `.finally(() => clearTimeout(id))` -> timer always cleaned up, whether
 *      the work won, lost or failed.
 *   4. A custom TimeoutError class so callers can do
 *      `if (err instanceof TimeoutError)` (show retry UI, etc).
 *   5. `Promise.resolve(promise)` also accepts plain values / thenables.
 *
 * Dry run:
 *   | case                    | winner     | result                    |
 *   |-------------------------|------------|---------------------------|
 *   | work 10ms, ms 100       | work       | 'ok', timer cleared       |
 *   | work 200ms, ms 20       | timer      | TimeoutError              |
 *   | work rejects 10ms       | work       | rejects 'boom', cleared   |
 *
 * Time: O(1). Space: O(1).
 * WHY it works: Promise.race settles with the FIRST settled input; the loser's
 * later settlement is ignored (and because race attached handlers to it, a
 * later rejection is NOT an unhandled rejection).
 */
class TimeoutError extends Error {
  constructor(ms) {
    super(`Timed out after ${ms}ms`);
    this.name = 'TimeoutError';
  }
}

function withTimeout(promise, ms) {
  let timerId;
  const timeout = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(new TimeoutError(ms)), ms);
  });
  return Promise.race([Promise.resolve(promise), timeout]).finally(() => clearTimeout(timerId));
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Manual "settle once" without Promise.race — shows you know what race
 *     does internally. Pros: no extra promise. Cons: more code.
 *
 * (b) Timeout that CANCELS the work: pass an AbortSignal to the task.
 *     `AbortSignal.timeout(ms)` exists in modern browsers & Node, or build it
 *     with AbortController + setTimeout. The task (fetch) listens to the
 *     signal and rejects early, freeing the connection.
 *
 * (c) Fallback value instead of error: `withTimeoutFallback(p, ms, fallback)`
 *     — useful for "show cached data if API is slow".
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2, then mention that race does not
 * cancel the work and show (b) if they ask "how do you really stop it?".
 */
function withTimeoutManual(promise, ms) {
  return new Promise((resolve, reject) => {
    const id = setTimeout(() => reject(new TimeoutError(ms)), ms);
    Promise.resolve(promise).then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      (e) => {
        clearTimeout(id);
        reject(e);
      }
    );
  });
}

// A "fetch-like" task that respects an AbortSignal
function fakeFetch(durationMs, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const id = setTimeout(() => resolve(`data after ${durationMs}ms`), durationMs);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(id); // the real work is cancelled
        reject(signal.reason);
      },
      { once: true }
    );
  });
}

function runWithAbortTimeout(task, ms) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(new TimeoutError(ms)), ms);
  return task(controller.signal).finally(() => clearTimeout(id));
}

function withTimeoutFallback(promise, ms, fallback) {
  return withTimeout(promise, ms).catch((err) => {
    if (err instanceof TimeoutError) return fallback;
    throw err; // real errors still propagate
  });
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Does the timeout stop the original request?  A: No! race only stops
 *    WAITING. Use AbortController to really cancel (approach 3b).
 * Q: Why clear the timer?  A: Avoid leaks and keep Node from staying alive;
 *    in UIs, avoid firing stale logic.
 * Q: Promise.race vs Promise.any?  A: race settles with the first SETTLED
 *    (even a rejection); any resolves with the first FULFILLED and rejects
 *    with AggregateError only if all reject.
 * Q: How to add a timeout to a retry function?  A: Wrap each attempt in
 *    withTimeout, and treat TimeoutError as retryable (see Q09).
 * Q: What if ms is 0?  A: Timer queues a macrotask; an already-resolved
 *    promise still wins because its reaction is a microtask.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Not clearing the timer (Approach 1).
 * 2. `Promise.race([p, setTimeout(...)])` — setTimeout returns an id, not a promise;
 *    a non-promise value in race resolves immediately!
 * 3. Thinking race cancels the loser.
 * 4. Rejecting with a string -> no stack, no way to detect timeout by class.
 * 5. Creating the timeout promise OUTSIDE the function (shared, starts early).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)}`}`);
}
const settle = (p) => p.then((v) => v, (e) => `${e.name}: ${e.message}`);

(async () => {
  for (const [name, fn] of [
    ['optimized', withTimeout],
    ['manual', withTimeoutManual],
  ]) {
    check(`${name}: fast work wins`, await settle(fn(resolveAfter(5, 'ok'), 100)), 'ok');
    check(`${name}: slow work times out`, await settle(fn(resolveAfter(150, 'ok'), 20)), 'TimeoutError: Timed out after 20ms');
    check(`${name}: work rejects first`, await settle(fn(rejectAfter(5, 'boom'), 100)), 'Error: boom');
    check(`${name}: plain value`, await settle(fn(42, 10)), 42);
    check(`${name}: resolved promise vs 0ms`, await settle(fn(Promise.resolve('instant'), 0)), 'instant');
  }

  // Brute works too — but leaves a timer running (process stays alive until it fires)
  check('brute: fast work wins', await settle(withTimeoutBrute(resolveAfter(5, 'ok'), 60)), 'ok');
  check('brute: slow times out', await settle(withTimeoutBrute(resolveAfter(100, 'x'), 20)), 'Error: Timed out after 20ms');

  // instanceof check
  const err = await withTimeout(resolveAfter(100), 10).catch((e) => e);
  check('error is TimeoutError', err instanceof TimeoutError, true);

  // Abort-based timeout really cancels the work
  check('abort timeout: fast', await settle(runWithAbortTimeout((s) => fakeFetch(5, s), 100)), 'data after 5ms');
  check('abort timeout: slow cancelled', await settle(runWithAbortTimeout((s) => fakeFetch(300, s), 20)), 'TimeoutError: Timed out after 20ms');

  // Built-in AbortSignal.timeout (Node 17.3+/modern browsers) throws a DOMException
  const builtIn = await fakeFetch(300, AbortSignal.timeout(20)).catch((e) => e.name);
  check('AbortSignal.timeout builtin', builtIn, 'TimeoutError');

  check('fallback on timeout', await withTimeoutFallback(resolveAfter(100, 'fresh'), 15, 'cached'), 'cached');
  check('fallback keeps real errors', await settle(withTimeoutFallback(rejectAfter(5, 'boom'), 100, 'cached')), 'Error: boom');
})();
