/**
 * ==========================================================================
 * Async JavaScript | Q09: Retry with Exponential Backoff
 * Difficulty: Advanced
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `retry(fn, options)` where `fn` is an async function (e.g. an
 *    API call that sometimes fails). If `fn` rejects, call it again, up to
 *    `retries` extra times, waiting longer before each attempt:
 *      delay = baseDelay * 2^(attempt-1)   ->  e.g. 10ms, 20ms, 40ms, ...
 *    Resolve with the first success; if every attempt fails, reject with the
 *    LAST error.
 *
 *    Examples:
 *      fn fails 2 times then returns 'ok', retries = 3  -> 'ok' (3 calls total)
 *      fn always fails, retries = 2                      -> rejects (3 calls total)
 *      fn succeeds first time                            -> no waiting at all
 *
 *    Options often requested: maxDelay cap, jitter, shouldRetry(err) (e.g. do
 *    not retry 4xx errors), onRetry callback for logging, AbortSignal.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "retries = 3" means 1 initial attempt + 3
 *      retries = 4 calls max. Confirm this with the interviewer!
 *      Ask: "Which errors are retryable? Max delay? Add jitter? Do we need to
 *      cancel?" Real systems retry on network errors / 5xx / 429, NOT on 400.
 *    - Identifying the expected output: Promise<result of fn>, or rejection with
 *      the last error (optionally with the attempt count attached).
 *    - Thinking about a solution: a loop: try { return await fn() } catch { if
 *      out of attempts throw; await sleep(delay); delay *= 2 }.
 *    - WHY exponential? If a server is overloaded, hammering it every 10ms makes
 *      it worse. Doubling the wait gives it time to recover. JITTER (randomness)
 *      prevents thousands of clients from retrying at the SAME moment
 *      ("thundering herd").
 *    - Edge cases: retries = 0 (just one attempt); fn throws synchronously;
 *      non-retryable error must fail immediately; delay grows huge (cap it).
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Helper: create a flaky async function that fails `failTimes` then succeeds.
function makeFlaky(failTimes, value = 'ok', errorFactory = (n) => new Error(`fail #${n}`)) {
  let calls = 0;
  const fn = async () => {
    calls++;
    if (calls <= failTimes) throw errorFactory(calls);
    return value;
  };
  fn.calls = () => calls;
  return fn;
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (recursive retry, fixed delay)
// ==========================================================================
/*
 * Logic: call fn; on failure, if retries left, wait a FIXED delay and call
 * retry again recursively with retries - 1.
 *
 * Limitations: fixed delay (no backoff), every error is retried, no jitter.
 *
 * Dry run (fails 2 times, retries 3, delay 10):
 *   | call | result  | retries left after | action           |
 *   |------|---------|--------------------|------------------|
 *   | 1    | fail #1 | 3 -> 2             | wait 10, retry   |
 *   | 2    | fail #2 | 2 -> 1             | wait 10, retry   |
 *   | 3    | 'ok'    | -                  | resolve 'ok'     |
 *
 * Time: O(r) attempts, total wait r * delay. Space: O(r) — each recursive
 * call keeps a promise chain alive (small, but grows with r).
 */
async function retryBrute(fn, retries = 3, delayMs = 10) {
  try {
    return await fn();
  } catch (err) {
    if (retries <= 0) throw err;
    await sleep(delayMs);
    return retryBrute(fn, retries - 1, delayMs);
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (loop + exponential backoff + options)
// ==========================================================================
/*
 * Logic:
 *   for attempt = 1 .. retries+1:
 *     try return await fn(attempt)
 *     catch err:
 *       if last attempt OR !shouldRetry(err) -> throw err
 *       delay = min(maxDelay, baseDelay * 2^(attempt-1))
 *       if jitter -> delay = random between 0 and delay ("full jitter")
 *       onRetry(err, attempt, delay); await sleep(delay)
 *
 * Code explanation:
 *   - A loop instead of recursion: flat, easy to read, O(1) extra space.
 *   - `fn(attempt)`: passing the attempt number lets fn log or vary behaviour.
 *   - shouldRetry: e.g. retry only if err.status >= 500.
 *   - signal: stop retrying when the user navigates away.
 *
 * Dry run (fails 3 times, base 10, retries 4, no jitter):
 *   attempt 1 fail -> wait 10
 *   attempt 2 fail -> wait 20
 *   attempt 3 fail -> wait 40
 *   attempt 4 ok   -> resolve   (total wait 70ms)
 *
 * Time: O(r) attempts; total waiting = base * (2^r - 1) (geometric series),
 *   capped by maxDelay per step. Space: O(1).
 */
async function retry(fn, options = {}) {
  const {
    retries = 3,
    baseDelay = 10,
    maxDelay = 1000,
    factor = 2,
    jitter = false,
    shouldRetry = () => true,
    onRetry = () => {},
    signal,
  } = options;

  for (let attempt = 1; ; attempt++) {
    if (signal?.aborted) throw signal.reason;
    try {
      return await fn(attempt);
    } catch (err) {
      const isLast = attempt > retries;
      if (isLast || !shouldRetry(err)) {
        err.attempts = attempt;
        throw err;
      }
      let wait = Math.min(maxDelay, baseDelay * factor ** (attempt - 1));
      if (jitter) wait = Math.random() * wait; // "full jitter"
      onRetry(err, attempt, wait);
      await sleep(wait);
    }
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Promise-chain version (no async/await): build the chain with .catch.
 *     Pros: works in old code. Cons: harder to read.
 *
 * (b) Higher-order wrapper: `withRetry(fn, opts)` returns a NEW function with
 *     the same signature that retries automatically. Pros: reusable, wraps
 *     API clients nicely. Cons: one more layer.
 *
 * (c) Retry + per-attempt timeout: each attempt wrapped in a timeout so a
 *     hanging request counts as a failure (combine with Q08).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (loop). Talk through jitter,
 * maxDelay and shouldRetry — that's what separates senior answers.
 */
function retryChain(fn, retries = 3, baseDelay = 10) {
  const attempt = (n) =>
    Promise.resolve()
      .then(() => fn(n))
      .catch((err) => {
        if (n > retries) throw err;
        return sleep(baseDelay * 2 ** (n - 1)).then(() => attempt(n + 1));
      });
  return attempt(1);
}

function withRetry(fn, options) {
  return function (...args) {
    return retry(() => fn.apply(this, args), options);
  };
}

function withAttemptTimeout(fn, ms) {
  return (...args) => {
    let id;
    const timeout = new Promise((_, rej) => {
      id = setTimeout(() => rej(new Error(`attempt timed out after ${ms}ms`)), ms);
    });
    return Promise.race([fn(...args), timeout]).finally(() => clearTimeout(id));
  };
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Why add jitter?  A: Avoid synchronized retries from many clients
 *    (thundering herd) after an outage.
 * Q: Which HTTP errors should be retried?  A: Network errors, 408, 429 (respect
 *    Retry-After header), 5xx. NOT 400/401/403/404 — retrying won't help.
 * Q: Is it safe to retry a POST?  A: Only if the operation is idempotent (or
 *    uses an idempotency key), otherwise you may create duplicates.
 * Q: How do you stop retries when the component unmounts?  A: Pass an
 *    AbortSignal; check it before each attempt and abort the sleep.
 * Q: Total time bound?  A: Add a global deadline / overall timeout.
 * Q: What's a circuit breaker?  A: After many failures, stop calling the
 *    service for a while and fail fast; then try again ("half-open").
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Off-by-one: confusing "retries" with "attempts".
 * 2. Forgetting `await` in `return await fn()` inside try -> rejections skip
 *    the catch and are never retried.
 * 3. Retrying non-retryable errors (validation, auth).
 * 4. Unbounded delay growth (no maxDelay) -> waits of minutes/hours.
 * 5. Swallowing the final error / throwing a generic one (lose root cause).
 * 6. Calling `fn` once and retrying the SAME promise — a promise can't be
 *    re-run; you must call the function again.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)}`}`);
}
const settle = (p) => p.then((v) => v, (e) => `rejected: ${e.message}`);

(async () => {
  // Brute
  let f = makeFlaky(2);
  check('brute: succeeds after 2 failures', await retryBrute(f, 3, 5), 'ok');
  check('brute: called 3 times', f.calls(), 3);
  f = makeFlaky(10);
  check('brute: gives up with last error', await settle(retryBrute(f, 2, 5)), 'rejected: fail #3');

  // Optimized
  f = makeFlaky(0);
  check('opt: first try success', await retry(f), 'ok');
  check('opt: only 1 call', f.calls(), 1);

  f = makeFlaky(3);
  const delays = [];
  const result = await retry(f, { retries: 4, baseDelay: 5, onRetry: (e, a, d) => delays.push(d) });
  check('opt: success after 3 failures', result, 'ok');
  check('opt: exponential delays', delays, [5, 10, 20]);

  f = makeFlaky(10);
  const err = await retry(f, { retries: 2, baseDelay: 1 }).catch((e) => e);
  check('opt: last error after all attempts', [err.message, err.attempts, f.calls()], ['fail #3', 3, 3]);

  f = makeFlaky(10);
  check('opt: retries 0 = single attempt', await settle(retry(f, { retries: 0 })), 'rejected: fail #1');

  // maxDelay cap
  f = makeFlaky(4);
  const capped = [];
  await retry(f, { retries: 5, baseDelay: 4, maxDelay: 10, onRetry: (e, a, d) => capped.push(d) });
  check('opt: maxDelay caps delays', capped, [4, 8, 10, 10]);

  // jitter stays within bounds
  f = makeFlaky(3);
  const jit = [];
  await retry(f, { retries: 3, baseDelay: 8, jitter: true, onRetry: (e, a, d) => jit.push(d) });
  check('opt: jitter within [0, exp]', jit.every((d, i) => d >= 0 && d <= 8 * 2 ** i), true);

  // shouldRetry: do not retry 4xx
  const httpErr = (status) => Object.assign(new Error(`HTTP ${status}`), { status });
  f = makeFlaky(5, 'ok', () => httpErr(404));
  await retry(f, { retries: 3, baseDelay: 1, shouldRetry: (e) => e.status >= 500 }).catch(() => {});
  check('opt: 404 not retried', f.calls(), 1);
  f = makeFlaky(2, 'ok', () => httpErr(503));
  check('opt: 503 retried', await retry(f, { retries: 3, baseDelay: 1, shouldRetry: (e) => e.status >= 500 }), 'ok');

  // abort signal
  const ac = new AbortController();
  f = makeFlaky(10);
  const pending = retry(f, { retries: 10, baseDelay: 15, signal: ac.signal });
  setTimeout(() => ac.abort(new Error('user left')), 20);
  check('opt: abort stops retrying', await settle(pending), 'rejected: user left');

  // Chain version
  f = makeFlaky(2);
  check('chain: success', await retryChain(f, 3, 2), 'ok');
  f = makeFlaky(9);
  check('chain: gives up', await settle(retryChain(f, 1, 2)), 'rejected: fail #2');

  // Wrapper keeps args
  let n = 0;
  const flakyAdd = async (a, b) => {
    if (++n < 2) throw new Error('flaky');
    return a + b;
  };
  check('withRetry wrapper', await withRetry(flakyAdd, { baseDelay: 1 })(2, 3), 5);

  // Per-attempt timeout: first attempt hangs, second is fast
  let tries = 0;
  const sometimesHangs = () => (++tries === 1 ? sleep(200).then(() => 'slow') : Promise.resolve('fast'));
  check('retry + attempt timeout', await retry(withAttemptTimeout(sometimesHangs, 15), { baseDelay: 1 }), 'fast');
})();
