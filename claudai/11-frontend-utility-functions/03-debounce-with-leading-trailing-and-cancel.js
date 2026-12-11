/**
 * ==========================================================================
 * Frontend Utility Functions | Q03: Debounce with leading / trailing / maxWait / cancel / flush
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement a Lodash-like `debounce(fn, wait, options)`:
 *      options.leading  (default false) -> call fn on the FIRST call of a burst
 *      options.trailing (default true)  -> call fn after `wait` ms of silence
 *      options.maxWait  (optional)      -> fn must run at least every maxWait
 *                                          ms even if calls never stop
 *    The returned function also has:
 *      .cancel()  -> drop any pending call
 *      .flush()   -> run the pending call NOW and return its result
 *      .pending() -> true if a call is scheduled
 *
 *    Examples (wait = 100, calls at t=0, 30, 60, then silence):
 *      { leading:false, trailing:true }  -> runs once at t=160 with args@60
 *      { leading:true,  trailing:false } -> runs once at t=0 with args@0
 *      { leading:true,  trailing:true }  -> runs at t=0 AND at t=160
 *                                           (trailing only if called again
 *                                            after the leading call)
 *
 *    Use cases: leading = "Submit" button (react instantly, ignore double
 *    clicks); trailing = search; maxWait = autosave that must save at least
 *    every 2s while the user types continuously.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: this is a STATE MACHINE problem. State:
 *      timerId, lastArgs/lastThis (pending call?), lastCallTime,
 *      lastInvokeTime, result. Ask: "With leading+trailing and a single call,
 *      should fn run twice?" (Lodash: NO — trailing only if there were more
 *      calls after the leading one).
 *    - Identifying the expected output: wrapper fn + cancel/flush/pending.
 *    - Thinking about a solution: start from the simple trailing debounce,
 *      then add leading with an "is a burst active?" flag (timerId exists),
 *      then cancel/flush, then maxWait.
 *    - Edge cases: leading:false + trailing:false (never runs), single call
 *      with both true, flush with nothing pending (return last result),
 *      cancel then call again (fresh burst), `this`/args forwarding.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (leading flag bolted onto basic debounce)
// ==========================================================================
/*
 * Logic: if `immediate` and no timer -> call now. Always reset the timer;
 * when it fires, call fn (if !immediate) and clear the timer.
 *
 * Limitations:
 *   - Can't do leading AND trailing together.
 *   - No cancel/flush.
 *   - Continuous calls starve fn forever (no maxWait).
 *
 * Dry run (immediate=true, wait 100, calls at 0, 30, 60):
 *   t=0  no timer -> fn(args0); timer @100
 *   t=30 reset timer @130 ; t=60 reset @160 ; t=160 timer clears (no call)
 *
 * Time O(1) per call. Space O(1).
 */
function debounceImmediate(fn, wait, immediate = false) {
  let timerId = null;
  return function (...args) {
    const callNow = immediate && !timerId;
    clearTimeout(timerId);
    timerId = setTimeout(() => {
      timerId = null;
      if (!immediate) fn.apply(this, args);
    }, wait);
    if (callNow) fn.apply(this, args);
  };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (full options + cancel + flush + pending)
// ==========================================================================
/*
 * Logic (state):
 *   timerId      — trailing timer (null = no burst active)
 *   lastArgs     — args of the latest call NOT yet executed (null = nothing pending)
 *   lastThis     — matching `this`
 *   result       — last return value of fn
 *   maxTimerId   — timer enforcing maxWait during a burst
 *
 *   debounced(...args):
 *     save lastArgs/lastThis
 *     isNewBurst = timerId === null
 *     if isNewBurst && leading -> invoke() now (consumes lastArgs)
 *     if isNewBurst && maxWait -> start maxTimer: on fire, if pending, invoke
 *                                 and restart maxTimer (rolling window)
 *     restart trailing timer -> on fire: burst ends;
 *                               if trailing && lastArgs pending -> invoke
 *
 * Dry run {leading:true, trailing:true}, wait 100, calls @0 (a), @30 (b):
 *   | t   | event       | action                         | pending |
 *   |-----|-------------|--------------------------------|---------|
 *   | 0   | call(a)     | new burst -> invoke(a)         | null    |
 *   | 30  | call(b)     | save b, restart timer @130     | b       |
 *   | 130 | timer fires | trailing & pending -> invoke(b)| null    |
 *  Single call @0 only: timer fires @100, pending is null -> no 2nd call.
 *
 * Time: O(1) per call. Space: O(1).
 * WHY it works: "pending args" (lastArgs !== null) is the single source of
 * truth for "is there a call that hasn't run yet", so leading, trailing,
 * flush and maxWait never double-invoke the same call.
 */
function debounceAdvanced(fn, wait = 0, options = {}) {
  const { leading = false, trailing = true, maxWait } = options;
  let timerId = null;
  let maxTimerId = null;
  let lastArgs = null;
  let lastThis = null;
  let result;

  function invoke() {
    const args = lastArgs;
    const ctx = lastThis;
    lastArgs = lastThis = null;
    result = fn.apply(ctx, args);
    return result;
  }

  function endBurst() {
    clearTimeout(timerId);
    clearTimeout(maxTimerId);
    timerId = maxTimerId = null;
  }

  function onTrailingTimer() {
    const shouldInvoke = trailing && lastArgs !== null;
    endBurst();
    if (shouldInvoke) invoke();
    else lastArgs = lastThis = null;
  }

  function startMaxTimer() {
    maxTimerId = setTimeout(() => {
      if (lastArgs !== null) invoke();
      startMaxTimer(); // keep enforcing while the burst continues
    }, maxWait);
  }

  function debounced(...args) {
    lastArgs = args;
    lastThis = this;
    const isNewBurst = timerId === null;
    if (isNewBurst) {
      if (leading) invoke();
      if (maxWait !== undefined) startMaxTimer();
    }
    clearTimeout(timerId);
    timerId = setTimeout(onTrailingTimer, wait);
    return result;
  }

  debounced.cancel = function () {
    endBurst();
    lastArgs = lastThis = null;
  };

  debounced.flush = function () {
    if (timerId === null) return result;
    const hadPending = lastArgs !== null;
    endBurst();
    return hadPending ? invoke() : result;
  };

  debounced.pending = () => timerId !== null;

  return debounced;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Leading-only "button guard" (simplest useful variant):
 *     First click runs; further clicks are ignored until `wait` ms of quiet.
 */
function debounceLeading(fn, wait) {
  let timerId = null;
  return function (...args) {
    if (timerId === null) fn.apply(this, args);
    clearTimeout(timerId);
    timerId = setTimeout(() => { timerId = null; }, wait);
  };
}

/*
 * (b) Throttle expressed via this debounce (how Lodash builds throttle):
 *     throttle(fn, w) = debounceAdvanced(fn, w, { leading: true, trailing: true, maxWait: w })
 */
const throttleViaDebounce = (fn, wait) => debounceAdvanced(fn, wait, { leading: true, trailing: true, maxWait: wait });

/*
 * (c) AbortController-style cancel for async work: on each new call, abort
 *     the previous in-flight request (pairs nicely with debounced search).
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Build up live: basic trailing -> add leading via "new burst" check ->
 *   add cancel/flush -> mention maxWait. Approach 2 is the full answer;
 *   explain the "pending args" invariant.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. leading:true, trailing:true and only ONE call — how many runs?
 *     A: One. Trailing fires only if there was another call after the
 *        leading invocation (pending args).
 * Q2. Why maxWait?
 *     A: Without it, constant input (holding a key) can postpone fn forever.
 *        maxWait guarantees progress (autosave every N seconds).
 * Q3. What does flush do in React?
 *     A: On unmount/blur, flush the pending autosave so no edits are lost;
 *        cancel when the data should be discarded.
 * Q4. What should debounced() return?
 *     A: Lodash returns the result of the LAST invocation (may be stale).
 * Q5. How would you test this?
 *     A: Fake timers (jest.useFakeTimers / vi.useFakeTimers) and advance time.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. leading+trailing calling fn twice for a single call.
 * 2. Not clearing lastArgs after invoke -> flush or trailing runs stale args again.
 * 3. cancel() clearing the timer but leaving lastArgs -> next flush runs old call.
 * 4. Forgetting to reset state between bursts (timerId never set back to null
 *    -> leading never fires again).
 * 5. maxWait timer not cleared when burst ends -> fn runs after silence.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function burst(fnToCall, values, gap) {
  for (const v of values) { fnToCall(v); await wait(gap); }
}

(async function runTests() {
  console.log('--- Approach 1: immediate flag ---');
  const im = [];
  const dImm = debounceImmediate((v) => im.push(v), 40, true);
  await burst(dImm, ['a', 'b', 'c'], 5);
  await wait(60);
  check('immediate runs first call only', im, ['a']);

  console.log('--- Approach 2: options ---');
  const t1 = [];
  const trailingOnly = debounceAdvanced((v) => t1.push(v), 40);
  await burst(trailingOnly, ['a', 'b', 'c'], 5);
  check('trailing: nothing during burst', t1, []);
  await wait(70);
  check('trailing: last value after silence', t1, ['c']);

  const l1 = [];
  const leadingOnly = debounceAdvanced((v) => l1.push(v), 40, { leading: true, trailing: false });
  await burst(leadingOnly, ['a', 'b', 'c'], 5);
  await wait(70);
  check('leading only: first value', l1, ['a']);
  leadingOnly('d');
  check('leading fires again in a new burst', l1, ['a', 'd']);
  await wait(60);

  const both = [];
  const lt = debounceAdvanced((v) => both.push(v), 40, { leading: true, trailing: true });
  await burst(lt, ['a', 'b', 'c'], 5);
  await wait(70);
  check('leading + trailing: first and last', both, ['a', 'c']);
  lt('solo');
  await wait(70);
  check('single call with both -> runs once', both, ['a', 'c', 'solo']);

  const none = [];
  const neither = debounceAdvanced((v) => none.push(v), 20, { leading: false, trailing: false });
  neither(1); await wait(40);
  check('leading:false + trailing:false never runs', none, []);

  const c = [];
  const dc = debounceAdvanced((v) => c.push(v), 30);
  dc('x'); check('pending() true', dc.pending(), true);
  dc.cancel();
  check('pending() false after cancel', dc.pending(), false);
  await wait(50);
  check('cancel drops the call', c, []);

  const f = [];
  const df = debounceAdvanced((v) => { f.push(v); return v.toUpperCase(); }, 1000);
  df('save-me');
  check('flush runs now and returns result', df.flush(), 'SAVE-ME');
  check('flush with nothing pending returns last result', df.flush(), 'SAVE-ME');
  check('flush ran exactly once', f, ['save-me']);

  const ctx = { id: 7, out: [] };
  ctx.fn = debounceAdvanced(function (v) { this.out.push(this.id + v); }, 10);
  ctx.fn(1); await wait(30);
  check('this + args forwarded', ctx.out, [8]);

  const mw = [];
  const dmw = debounceAdvanced((v) => mw.push(v), 40, { maxWait: 50 });
  for (let i = 1; i <= 15; i++) { dmw(i); await wait(10); } // ~150ms of nonstop calls
  await wait(70);
  check('maxWait forces runs during nonstop calls', mw.length >= 3, true);
  check('final value still delivered', mw[mw.length - 1], 15);

  console.log('--- Approach 3: alternatives ---');
  const clicks = [];
  const guard = debounceLeading((v) => clicks.push(v), 40);
  await burst(guard, ['pay', 'pay', 'pay'], 5);
  check('button guard: one submission', clicks, ['pay']);

  const th = [];
  const tvd = throttleViaDebounce((v) => th.push(v), 30);
  for (let i = 1; i <= 10; i++) { tvd(i); await wait(10); }
  await wait(50);
  check('throttle via debounce: leading + trailing', [th[0], th[th.length - 1]], [1, 10]);
  check('throttle via debounce: rate limited', th.length < 10, true);
})();
