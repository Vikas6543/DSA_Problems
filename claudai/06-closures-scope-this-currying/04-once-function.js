/**
 * ==========================================================================
 * Closures, Scope, this & Currying | Q04: Implement once(fn)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `once(fn)` which returns a new function that calls `fn` at
 *    most ONE time. Every later call returns the result of the first call.
 *    It must forward arguments and `this`.
 *
 *    Example:
 *      const init = once(() => { console.log('init!'); return 42; });
 *      init();  // logs 'init!' -> 42
 *      init();  // no log      -> 42
 *
 *      const add = once((a, b) => a + b);
 *      add(2, 3) -> 5;  add(10, 10) -> 5   (still the first result)
 *
 *    Real use: initialise SDK/analytics once, attach a one-time listener,
 *    prevent double "Pay" button submissions.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: we need memory BETWEEN calls -> closure.
 *      Ask: "What should later calls return — undefined or first result?"
 *      "What if fn throws the first time — should we retry?"
 *    - Identifying the expected output: a wrapper FUNCTION.
 *    - Thinking about a solution: keep a boolean `called` and `result` in
 *      the closure. Use a regular `function` wrapper (not arrow) so we can
 *      forward `this` with fn.apply(this, args).
 *    - Edge cases: fn returns undefined (don't use `result === undefined`
 *      as the "called" check!), fn throws, methods that use `this`,
 *      recursive call inside fn, releasing fn for GC after first call.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (first attempt and its bugs)
// ==========================================================================
/*
 * Logic: "if we don't have a result yet, call fn".
 *
 * Bugs:
 *   1. Uses `result === undefined` as the flag -> if fn returns undefined
 *      (very common: init functions!), fn runs EVERY time.
 *   2. Arrow function wrapper + fn(...args) -> `this` is lost.
 *
 * Dry run with fn = () => { count++ } (returns undefined):
 *   call 1: result undefined -> call fn -> count 1, result undefined
 *   call 2: result undefined -> call fn AGAIN -> count 2   <- BUG
 *
 * Time: O(1) overhead. Space: O(1).
 */
function onceNaive(fn) {
  let result;
  return (...args) => {
    if (result === undefined) result = fn(...args);
    return result;
  };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (correct, production quality)
// ==========================================================================
/*
 * Why improve: use an explicit boolean flag and forward `this`.
 *
 * Logic:
 *   - `called` flag set BEFORE calling fn (so a recursive call from inside
 *     fn won't run it twice).
 *   - `fn.apply(this, args)` keeps the caller's `this`.
 *   - After the first call set fn = null so the original function (and
 *     everything IT closes over) can be garbage collected.
 *
 * Dry run: const add = once((a,b) => a+b)
 *   | call         | called before | action        | result |
 *   |--------------|---------------|---------------|--------|
 *   | add(2, 3)    | false         | run fn -> 5   | 5      |
 *   | add(10, 10)  | true          | skip          | 5      |
 *
 * Time: O(1) overhead per call. Space: O(1) — flag + cached result.
 * WHY it works: the flag and result live in the closure created by ONE
 * call to once(), shared across all calls of the returned wrapper.
 */
function once(fn) {
  if (typeof fn !== 'function') throw new TypeError('Expected a function');
  let called = false;
  let result;
  return function (...args) {
    if (!called) {
      called = true;
      result = fn.apply(this, args);
      fn = null; // allow GC
    }
    return result;
  };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) onceRetryOnError: if fn throws, DON'T mark as called, so the next call
 *     retries. Useful for "connect once" where the first attempt may fail.
 */
function onceRetryOnError(fn) {
  let done = false;
  let result;
  return function (...args) {
    if (!done) {
      result = fn.apply(this, args); // if this throws, done stays false
      done = true;
    }
    return result;
  };
}

/*
 * (b) Generalisation: before(n, fn) — call fn at most n-1 times (Lodash's
 *     _.before semantic is "less than n"). Here: callAtMost(n, fn).
 */
function callAtMost(n, fn) {
  let count = 0;
  let last;
  return function (...args) {
    if (count < n) {
      count++;
      last = fn.apply(this, args);
    }
    return last;
  };
}

/*
 * (c) Promise version: onceAsync caches the PROMISE so concurrent callers
 *     share one in-flight request (classic "init SDK once" helper).
 */
function onceAsync(asyncFn) {
  let promise = null;
  return function (...args) {
    if (!promise) promise = Promise.resolve().then(() => asyncFn.apply(this, args));
    return promise;
  };
}

/*
 * (d) DOM alternative: element.addEventListener('click', handler, { once: true })
 *     The browser removes the listener after the first event. Only for events.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2. Say out loud: explicit flag (not undefined check), regular
 *   function to keep `this`, apply with args, and release fn for GC. Then
 *   mention the "throws" variant and { once: true } for listeners.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. What if fn throws on the first call?
 *     A: Decide: with `once` the flag is already true, so later calls return
 *        undefined. With onceRetryOnError, later calls retry.
 *
 * Q2. How is once related to memoize?
 *     A: once = memoize that ignores arguments (cache size 1, any key).
 *
 * Q3. Can you add a reset()?
 *     A: Attach wrapper.reset = () => { called = false; } — but then don't
 *        null out fn.
 *
 * Q4. How would you prevent double form submission in React?
 *     A: Disable the button while submitting / keep an isSubmitting ref.
 *        once() is good for page-lifetime actions, not per-click flows.
 *
 * Q5. Why use `function` and not an arrow for the wrapper?
 *     A: Arrow functions take `this` from the scope where once() was called,
 *        not from the object the wrapper is called on.
 *
 * Q6. Implement `after(n, fn)` (run only on the n-th call onwards)?
 *     A: Counter in closure; `if (++count >= n) return fn.apply(this, args)`.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `if (!result)` / `if (result === undefined)` as the flag — breaks for
 *    falsy results (0, '', false, undefined).
 * 2. Setting the flag AFTER calling fn — a recursive/re-entrant call inside
 *    fn would run it twice.
 * 3. Using an arrow wrapper -> `this` lost for object methods.
 * 4. Calling fn(args) instead of fn(...args)/apply -> arguments arrive as
 *    one array.
 * 5. Declaring `called` outside once() — then ALL once-wrapped functions
 *    share one flag.
 * 6. Not returning the cached result on later calls (returning undefined).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

console.log('--- Approach 1: naive (buggy) ---');
let naiveCount = 0;
const naiveInit = onceNaive(() => { naiveCount++; });
naiveInit(); naiveInit(); naiveInit();
check('naive runs fn every time when it returns undefined (bug)', naiveCount, 3);

console.log('--- Approach 2: once ---');
let count = 0;
const init = once(() => { count++; return 42; });
check('first call result', init(), 42);
check('second call cached', init(), 42);
check('fn ran exactly once', count, 1);

const add = once((a, b) => a + b);
check('args forwarded', add(2, 3), 5);
check('later args ignored', add(10, 10), 5);

let undefCount = 0;
const undefFn = once(() => { undefCount++; });
undefFn(); undefFn();
check('fn returning undefined still runs once', undefCount, 1);

const zeroFn = once(() => 0);
check('falsy result cached', [zeroFn(), zeroFn()], [0, 0]);

const obj = { name: 'widget', init: once(function () { return `hello ${this.name}`; }) };
check('this forwarded', obj.init(), 'hello widget');

let reentrant = 0;
const selfCalling = once(function () { reentrant++; selfCalling(); return 'ok'; });
check('re-entrant call does not run twice', [selfCalling(), reentrant], ['ok', 1]);

let threw = '';
try { once(123); } catch (e) { threw = e.name; }
check('non-function throws TypeError', threw, 'TypeError');

console.log('--- Approach 3: alternatives ---');
let attempts = 0;
const flaky = onceRetryOnError(() => { attempts++; if (attempts < 2) throw new Error('fail'); return 'connected'; });
try { flaky(); } catch (e) { /* first attempt fails */ }
check('retry after error', [flaky(), flaky(), attempts], ['connected', 'connected', 2]);

let n = 0;
const thrice = callAtMost(3, () => ++n);
check('callAtMost(3)', [thrice(), thrice(), thrice(), thrice(), thrice()], [1, 2, 3, 3, 3]);

let asyncCalls = 0;
const loadSdk = onceAsync(async () => { asyncCalls++; return 'sdk-ready'; });
Promise.all([loadSdk(), loadSdk(), loadSdk()]).then((vals) => {
  check('onceAsync shares one promise', [vals, asyncCalls], [['sdk-ready', 'sdk-ready', 'sdk-ready'], 1]);
});
