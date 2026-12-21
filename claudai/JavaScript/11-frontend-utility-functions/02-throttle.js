/**
 * ==========================================================================
 * Frontend Utility Functions | Q02: Implement throttle(fn, interval)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `throttle(fn, interval)`. The returned function runs `fn` AT
 *    MOST once every `interval` ms, no matter how often it is called.
 *
 *    Use case: scroll / mousemove / resize handlers fire 60+ times per
 *    second. Throttling to every 100ms keeps the page smooth (e.g. "show
 *    back-to-top button", infinite scroll check, analytics of scroll depth).
 *
 *    Example (interval = 100, calls every 20ms from t=0 to t=250):
 *      timestamp version: runs at t=0, t=100, t=200       (leading edge)
 *      timer version:     runs at t=100, t=200, t=300     (trailing edge)
 *      combined:          runs at t=0 ... and once more after the last call
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "rate limit" a function. Ask: "Should the
 *      first call run immediately (leading)?", "Should the LAST call be
 *      guaranteed to run (trailing)?" — for scroll position you usually want
 *      the final position, so trailing matters.
 *    - Identifying the expected output: a wrapper; fn runs at a steady rate.
 *    - Thinking about a solution — two classic ideas:
 *        1. TIMESTAMP: remember lastRun; if now - lastRun >= interval, run.
 *           Leading edge, but the final call in a burst may be dropped.
 *        2. TIMER (flag): if no timer is active, start one; fn runs when it
 *           fires; calls during the wait are ignored (or just update args).
 *           Trailing edge, first call is delayed.
 *        Combine both for leading + trailing.
 *    - Edge cases: `this`/args forwarding, very small interval, clock
 *      changes (use performance.now() in browsers), cancel on unmount.
 *
 *    DEBOUNCE vs THROTTLE in one line:
 *      debounce = "wait until they stop", throttle = "at most every X ms".
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (timestamp version, leading only)
// ==========================================================================
/*
 * Logic: keep lastTime in closure. On each call compare with Date.now().
 *
 * Dry run (interval 100):
 *   | t   | now - last | run? | last |
 *   |-----|------------|------|------|
 *   | 0   | inf        | yes  | 0    |
 *   | 40  | 40         | no   | 0    |
 *   | 100 | 100        | yes  | 100  |
 *   | 150 | 50         | no   | 100  |  <- last call of burst is LOST
 *
 * Time: O(1) per call. Space: O(1).
 * Limitation: if the user stops scrolling at t=150, the handler never sees
 * the final scroll position.
 */
function throttleTimestamp(fn, interval, now = () => Date.now()) {
  let lastTime = -Infinity;
  return function (...args) {
    const t = now();
    if (t - lastTime >= interval) {
      lastTime = t;
      fn.apply(this, args);
    }
  };
}

/*
 * Timer version (trailing only) — for comparison.
 * Dry run: call at 0 -> timer for 100; calls at 20..80 ignored (args
 * updated); t=100 fn runs with LATEST args; next call starts a new timer.
 * Limitation: first call waits `interval` ms (feels laggy for UI feedback).
 */
function throttleTimer(fn, interval) {
  let timerId = null;
  let lastArgs = null;
  let lastThis = null;
  return function (...args) {
    lastArgs = args;
    lastThis = this;
    if (timerId) return;
    timerId = setTimeout(() => {
      timerId = null;
      fn.apply(lastThis, lastArgs);
    }, interval);
  };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (leading + trailing, with cancel)
// ==========================================================================
/*
 * Why improve: we want instant feedback (leading) AND the final state
 * (trailing), and at most one call per interval.
 *
 * Logic:
 *   remaining = interval - (now - lastRun)
 *   - remaining <= 0: run now (leading), clear any pending trailing timer.
 *   - else: save latest args; if no trailing timer, schedule one for
 *     `remaining` ms that runs with the latest args.
 *
 * Dry run (interval 100, calls at 0, 30, 60, 90, 120; then silence):
 *   | t   | remaining | action                                 |
 *   |-----|-----------|----------------------------------------|
 *   | 0   | <=0       | run(args0), lastRun=0                  |
 *   | 30  | 70        | save args30, schedule trailing @100    |
 *   | 60  | 40        | save args60 (timer exists)             |
 *   | 90  | 10        | save args90                            |
 *   | 100 | timer     | run(args90), lastRun=100               |
 *   | 120 | 80        | save args120, schedule @200            |
 *   | 200 | timer     | run(args120) -> final position seen    |
 *
 * Time: O(1) per call. Space: O(1).
 * WHY it works: lastRun enforces the rate; the single trailing timer
 * guarantees the last call is not lost.
 */
function throttle(fn, interval = 100) {
  let lastRun = -Infinity;
  let timerId = null;
  let lastArgs = null;
  let lastThis = null;

  function invoke() {
    lastRun = Date.now();
    timerId = null;
    const args = lastArgs; const ctx = lastThis;
    lastArgs = lastThis = null;
    fn.apply(ctx, args);
  }

  function throttled(...args) {
    lastArgs = args;
    lastThis = this;
    const remaining = interval - (Date.now() - lastRun);
    if (remaining <= 0) {
      clearTimeout(timerId);
      invoke();
    } else if (!timerId) {
      timerId = setTimeout(invoke, remaining);
    }
  }

  throttled.cancel = () => {
    clearTimeout(timerId);
    timerId = null; lastArgs = lastThis = null; lastRun = -Infinity;
  };
  return throttled;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) requestAnimationFrame throttle — run at most once per frame (~16ms).
 *     Best for visual updates (positioning elements on scroll).
 *     Browser only; we fall back to setTimeout(16) in Node.
 */
function throttleRAF(fn) {
  const raf = typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame
    : (cb) => setTimeout(cb, 16);
  let scheduled = false;
  let lastArgs;
  return function (...args) {
    lastArgs = args;
    if (scheduled) return;
    scheduled = true;
    raf(() => { scheduled = false; fn.apply(this, lastArgs); });
  };
}

/*
 * (b) Browser-native alternatives:
 *     - IntersectionObserver for "is element visible / infinite scroll"
 *       (no scroll handler at all — best option).
 *     - { passive: true } scroll listeners so the browser can scroll without
 *       waiting for JS.
 *
 * DOM demo: Paste into the browser console / an HTML page to see the DOM part.
 */
function attachScrollLogger() {
  if (typeof document === 'undefined') return;
  document.body.style.height = '5000px';
  window.addEventListener('scroll', throttle(() => {
    console.log('scrollY:', window.scrollY);
  }, 200), { passive: true });
}
attachScrollLogger();

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Start with the timestamp version (easy to explain), point out the
 *   dropped last call, then write the leading+trailing version. Mention
 *   rAF and IntersectionObserver for real scroll work.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. When debounce, when throttle?
 *     A: Search/autosave/resize-end -> debounce. Scroll/mousemove/drag/
 *        game input/rate-limited API polling -> throttle.
 * Q2. Can throttle be built from debounce? (Lodash does)
 *     A: Yes: debounce with { leading: true, trailing: true, maxWait: wait }.
 * Q3. Why Date.now() vs performance.now()?
 *     A: performance.now() is monotonic (not affected by clock changes) and
 *        more precise. Either is fine in an interview.
 * Q4. What if fn is async and slow?
 *     A: Throttle limits START rate, not concurrency. Add an `inFlight` flag
 *        if you must not overlap.
 * Q5. How to throttle in React?
 *     A: useMemo/useRef to keep one throttled instance; cancel on unmount.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Confusing with debounce (resetting the timer on every call = debounce,
 *    which never fires during continuous scrolling!).
 * 2. Dropping the final call (timestamp-only) when the final state matters.
 * 3. Trailing call using the FIRST args instead of the LATEST.
 * 4. Losing `this` by using arrow wrapper / plain callback.
 * 5. Creating a new throttled function in every render / every event.
 * 6. Using setInterval to "throttle" — keeps running forever.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async function runTests() {
  console.log('--- Approach 1: timestamp (fake clock, deterministic) ---');
  let fakeNow = 0;
  const runs = [];
  const ts = throttleTimestamp((pos) => runs.push(pos), 100, () => fakeNow);
  for (let t = 0; t <= 250; t += 20) { fakeNow = t; ts(t); }
  check('timestamp runs at 0,100,200 (last call 240 lost)', runs, [0, 100, 200]);

  console.log('--- Approach 1b: timer (trailing) ---');
  const trailing = [];
  const tt = throttleTimer((pos) => trailing.push(pos), 40);
  tt(1); tt(2); tt(3);
  check('timer version: nothing runs immediately', trailing, []);
  await wait(60);
  check('timer version runs once with latest args', trailing, [3]);

  console.log('--- Approach 2: leading + trailing ---');
  const calls = [];
  const onScroll = throttle((y) => calls.push(y), 40);
  // simulate scroll events every ~10ms for ~100ms
  for (let y = 1; y <= 10; y++) { onScroll(y); await wait(10); }
  await wait(60);
  check('first call runs immediately (leading)', calls[0], 1);
  check('last call is delivered (trailing)', calls[calls.length - 1], 10);
  check('rate limited (far fewer than 10 runs)', calls.length >= 2 && calls.length <= 5, true);

  const ctxObj = { name: 'win', seen: [] };
  ctxObj.handler = throttle(function (v) { this.seen.push(`${this.name}:${v}`); }, 20);
  ctxObj.handler('a');
  check('this forwarded', ctxObj.seen, ['win:a']);

  const cancelled = [];
  const tc = throttle((v) => cancelled.push(v), 30);
  tc('first'); tc('second'); tc.cancel();
  await wait(50);
  check('cancel drops pending trailing call', cancelled, ['first']);

  console.log('--- Approach 3: rAF-style ---');
  const frames = [];
  const tr = throttleRAF((v) => frames.push(v));
  tr(1); tr(2); tr(3);
  await wait(40);
  check('one run per frame with latest args', frames, [3]);
})();
