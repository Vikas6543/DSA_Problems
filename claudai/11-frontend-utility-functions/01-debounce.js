/**
 * ==========================================================================
 * Frontend Utility Functions | Q01: Implement debounce(fn, delay)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `debounce(fn, delay)`. The returned function delays calling
 *    `fn` until `delay` ms have passed WITHOUT another call. Every new call
 *    restarts the wait. Only the LAST call's arguments are used.
 *
 *    Use case: search box — call the API only when the user STOPS typing.
 *      User types "r", "re", "rea", "reac", "react" within 300ms
 *      -> without debounce: 5 API calls
 *      -> with debounce(search, 300): 1 API call with "react"
 *
 *    Example (timeline, delay = 100):
 *      t=0   call('a')   -> timer set for t=100
 *      t=50  call('ab')  -> previous timer cleared, new one for t=150
 *      t=150 fn('ab') runs once
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "wait for a pause in activity". Ask:
 *      "Trailing only (default) or also leading?", "Need cancel/flush?"
 *      (see Q03), "Should it return fn's result?" (it can't synchronously —
 *      fn runs later).
 *    - Identifying the expected output: a wrapper function returning undefined.
 *    - Thinking about a solution: we need to remember the pending timer
 *      BETWEEN calls -> closure variable `timerId`. Each call:
 *        clearTimeout(timerId); timerId = setTimeout(() => fn(...), delay)
 *      Then make sure `this` and arguments of the LATEST call are forwarded.
 *    - Edge cases: delay 0, many independent debounced functions (each needs
 *      its own timer — create inside debounce, not globally), methods using
 *      `this`, event objects (React synthetic events in old React were pooled),
 *      component unmount (cancel pending timer to avoid setState on unmounted).
 *
 *    TIMERS & CLOSURES — INTERNALS
 *      - setTimeout registers a callback with the host (browser/Node timers).
 *        After the delay it is put in the macrotask queue; the event loop runs
 *        it when the call stack is empty. clearTimeout(id) removes it before
 *        it fires.
 *      - `timerId` lives in the closure created by ONE debounce() call; all
 *        calls to the returned function share it — that's how call #2 can
 *        cancel call #1's timer.
 *      - We use a regular `function` wrapper so `this` = whatever the caller
 *        used (e.g. input element / object). Inside setTimeout we use an
 *        ARROW callback so it inherits that `this` lexically.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive / buggy first attempts)
// ==========================================================================
/*
 * Bug A: timer variable INSIDE the returned function -> a new variable per
 * call, so clearTimeout clears nothing. Every call fires (just delayed).
 *
 * Bug B (shown in comments): arrow wrapper + fn(...args) in a plain
 * function callback -> `this` lost.
 *
 * Dry run debounceBroken(fn, 50): call x3 quickly
 *   call1: let t1 -> setTimeout   (t1 local)
 *   call2: let t2 (undefined) -> clearTimeout(undefined) -> setTimeout
 *   call3: same -> 3 timers fire -> fn runs 3 times (BUG)
 *
 * Time: O(1) per call. Space: O(k) pending timers (should be 1).
 */
function debounceBroken(fn, delay) {
  return function (...args) {
    let timerId; // WRONG: new variable for every call
    clearTimeout(timerId);
    timerId = setTimeout(() => fn(...args), delay);
  };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (correct trailing debounce)
// ==========================================================================
/*
 * Logic:
 *   - `timerId` in the closure of debounce (shared across calls).
 *   - On each call: clear the old timer, start a new one.
 *   - When the timer fires: call fn with the LATEST `this` and args.
 *
 * Dry run (delay 100):
 *   | time | event      | timerId action          | fn runs?     |
 *   |------|------------|-------------------------|--------------|
 *   | 0    | call('r')  | set T1 (fires @100)     |              |
 *   | 40   | call('re') | clear T1, set T2 (@140) |              |
 *   | 80   | call('rea')| clear T2, set T3 (@180) |              |
 *   | 180  | T3 fires   |                         | fn('rea')    |
 *
 * Time: O(1) per call. Space: O(1) — one timer + latest args.
 * WHY it works: because every call cancels the previous pending timer, only
 * the call followed by `delay` ms of silence survives.
 */
function debounce(fn, delay = 300) {
  if (typeof fn !== 'function') throw new TypeError('Expected a function');
  let timerId = null;
  return function debounced(...args) {
    clearTimeout(timerId);
    timerId = setTimeout(() => {
      timerId = null;
      fn.apply(this, args); // arrow callback -> `this` is debounced's this
    }, delay);
  };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Debounce returning a Promise of the result (handy with async search).
 *     Every caller gets resolved with the final result; superseded calls
 *     are resolved with the same final value (alternatively reject them).
 */
function debouncePromise(fn, delay = 300) {
  let timerId = null;
  let pending = [];
  return function (...args) {
    clearTimeout(timerId);
    return new Promise((resolve, reject) => {
      pending.push({ resolve, reject });
      timerId = setTimeout(async () => {
        const waiters = pending;
        pending = [];
        try {
          const result = await fn.apply(this, args);
          waiters.forEach((w) => w.resolve(result));
        } catch (e) {
          waiters.forEach((w) => w.reject(e));
        }
      }, delay);
    });
  };
}

/*
 * (b) Debounce with cancel() — minimal version (full version in Q03).
 */
function debounceWithCancel(fn, delay = 300) {
  let timerId = null;
  function debounced(...args) {
    clearTimeout(timerId);
    timerId = setTimeout(() => fn.apply(this, args), delay);
  }
  debounced.cancel = () => { clearTimeout(timerId); timerId = null; };
  return debounced;
}

/*
 * (c) React usage (explanation only):
 *     const debouncedSearch = useMemo(() => debounce(search, 300), []);
 *     useEffect(() => () => debouncedSearch.cancel(), [debouncedSearch]);
 *   Creating debounce inside render WITHOUT useMemo/useRef makes a new timer
 *   closure every render -> debounce never works.
 *
 * DOM demo (runs only in a browser):
 *   Paste into the browser console / an HTML page to see the DOM part.
 */
function attachSearchBox() {
  if (typeof document === 'undefined') return;
  const input = document.createElement('input');
  input.placeholder = 'Type to search (debounced 300ms)';
  document.body.appendChild(input);
  input.addEventListener('input', debounce(function (e) {
    console.log('API call for:', e.target.value, '| this is input?', this === input);
  }, 300));
}
attachSearchBox();

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2. Explain the closure-held timerId, clearTimeout on each call,
 *   and `this`/args forwarding. Offer cancel/leading (Q03) as extensions.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Debounce vs throttle?
 *     A: Debounce: run once after activity STOPS (search, resize end,
 *        autosave). Throttle: run at most once every X ms DURING activity
 *        (scroll, mousemove, drag).
 * Q2. Add `leading` option (fire immediately on first call)?
 *     A: If no timer is pending, call fn now; still set the timer to block
 *        further calls until silence. See Q03.
 * Q3. Why can't debounced return fn's result?
 *     A: fn runs later, asynchronously. Return a Promise (debouncePromise).
 * Q4. How to avoid stale responses in search even with debounce?
 *     A: Responses can arrive out of order — use AbortController to cancel
 *        the previous fetch, or ignore responses whose query != latest.
 * Q5. What is a good delay?
 *     A: 250-500ms for search inputs; 100-200ms for resize.
 * Q6. Why does debounce inside a React component sometimes not work?
 *     A: A new debounced function (new closure, new timerId) is created on
 *        every render. Memoize it with useMemo/useRef/useCallback.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Declaring timerId inside the returned function (debounceBroken).
 * 2. Calling the function instead of passing it:
 *       setTimeout(fn(...args), delay)   // runs immediately!
 * 3. Using `function () { fn.apply(this, args) }` inside setTimeout -> `this`
 *    becomes the Timeout object / window. Use an arrow callback.
 * 4. Using an arrow function as the RETURNED wrapper -> `this` is not the
 *    element/object it's called on.
 * 5. Not cancelling on unmount -> callback runs after component is gone.
 * 6. Debouncing the onChange that updates the input's own state -> the
 *    input lags. Debounce only the side effect (API call), not typing.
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
  console.log('--- Approach 1: broken ---');
  const brokenCalls = [];
  const broken = debounceBroken((q) => brokenCalls.push(q), 20);
  broken('r'); broken('re'); broken('rea');
  await wait(40);
  check('broken debounce fires every call (bug)', brokenCalls, ['r', 're', 'rea']);

  console.log('--- Approach 2: debounce ---');
  const apiCalls = [];
  const search = debounce((q) => apiCalls.push(q), 50);
  // simulate typing "react" quickly (10ms between keystrokes)
  for (const q of ['r', 're', 'rea', 'reac', 'react']) { search(q); await wait(5); }
  check('no call while typing', apiCalls, []);
  await wait(80);
  check('one call with last value after pause', apiCalls, ['react']);

  search('vue'); await wait(80);
  search('svelte'); await wait(80);
  check('separate bursts -> separate calls', apiCalls, ['react', 'vue', 'svelte']);

  const input = { value: 'hello', log: [] };
  input.onInput = debounce(function (suffix) { this.log.push(this.value + suffix); }, 10);
  input.onInput('!');
  await wait(25);
  check('`this` and args forwarded', input.log, ['hello!']);

  const a = []; const b = [];
  const dA = debounce(() => a.push(1), 10);
  const dB = debounce(() => b.push(1), 10);
  dA(); dB(); dA();
  await wait(25);
  check('independent debounced functions', [a.length, b.length], [1, 1]);

  console.log('--- Approach 3: alternatives ---');
  const dp = debouncePromise(async (q) => `results for ${q}`, 15);
  const results = await Promise.all([dp('a'), dp('ab'), dp('abc')]);
  check('debouncePromise resolves all with final result', results, ['results for abc', 'results for abc', 'results for abc']);

  const cancelled = [];
  const dc = debounceWithCancel(() => cancelled.push('ran'), 15);
  dc(); dc.cancel();
  await wait(30);
  check('cancel prevents call', cancelled, []);

  let threw = '';
  try { debounce(null); } catch (e) { threw = e.name; }
  check('non-function throws', threw, 'TypeError');
})();
