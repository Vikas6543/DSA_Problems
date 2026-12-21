/**
 * ==========================================================================
 * Closures, Scope, this & Currying | Q02: Closures in Loops with setTimeout (var vs let)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Predict the output and explain WHY:
 *
 *      for (var i = 0; i < 3; i++) {
 *        setTimeout(() => console.log(i), 100);
 *      }
 *      // Output: 3 3 3
 *
 *      for (let i = 0; i < 3; i++) {
 *        setTimeout(() => console.log(i), 100);
 *      }
 *      // Output: 0 1 2
 *
 *    Then: fix the `var` version WITHOUT changing `var` to `let`
 *    (IIFE, extra function, setTimeout 3rd argument, bind).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: Two concepts mix here: (1) the event loop —
 *      setTimeout callbacks run AFTER the loop finishes; (2) scope — how many
 *      `i` variables exist? One (var) or one per iteration (let)?
 *    - Identifying the expected output: the exact printed sequence.
 *    - Thinking about a solution: Ask yourself two questions:
 *        a) WHEN does the callback run? -> after the loop (macrotask queue),
 *           even with delay 0.
 *        b) WHICH `i` does it read? -> the one in its closure. With var there
 *           is a single function-scoped `i` whose final value is 3. With let,
 *           the spec creates a NEW binding for each iteration, copying the
 *           current value.
 *    - Edge cases: delay 0 still prints 3 3 3; `i * 1000` delays don't change
 *      the values; using `let` declared OUTSIDE the loop (`let i; for (i=0;..)`)
 *      behaves like var (single binding!).
 *
 *    INTERNAL BEHAVIOUR
 *      var version:
 *        - `var i` is hoisted to the function/global scope -> ONE variable.
 *        - Loop runs synchronously: registers 3 timers, i becomes 3, loop
 *          exits (condition 3 < 3 false).
 *        - Call stack empties; event loop pulls the 3 timer callbacks from
 *          the macrotask (timer) queue. Each callback looks up `i` through
 *          its scope chain -> finds the single `i` -> 3.
 *      let version:
 *        - `let` in a for-head is special: per iteration, the engine creates
 *          a fresh lexical environment and copies the current `i` into it
 *          (CreatePerIterationEnvironment in the spec). Each arrow function
 *          closes over a DIFFERENT environment -> 0, 1, 2.
 */

// To keep this file deterministic we collect output in arrays and check them
// after all timers fire. Delays are tiny (0-30ms).

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (the buggy `var` loop)
// ==========================================================================
/*
 * Logic: what most people write first.
 *
 * Dry run:
 *   | step              | i  | timers queued      |
 *   |-------------------|----|--------------------|
 *   | iter 1            | 0  | cb#1               |
 *   | iter 2            | 1  | cb#1, cb#2         |
 *   | iter 3            | 2  | cb#1, cb#2, cb#3   |
 *   | i++ -> 3, 3<3 no  | 3  | loop ends          |
 *   | cb#1, cb#2, cb#3 run -> each reads the shared i -> 3, 3, 3 |
 *
 * Time: O(n) to schedule n timers. Space: O(n) callbacks, but only ONE `i`.
 */
function varLoopBuggy(n, out) {
  for (var i = 0; i < n; i++) {
    setTimeout(() => out.push(i), 0);
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (use `let` — block scoped, per-iteration binding)
// ==========================================================================
/*
 * Why improve: we need each callback to capture its OWN value of i.
 * Logic: `let` creates a new binding per iteration.
 *
 * Dry run:
 *   iter 1: env1 { i: 0 }  cb#1 -> env1
 *   iter 2: env2 { i: 1 }  cb#2 -> env2   (i++ happens on the NEW copy)
 *   iter 3: env3 { i: 2 }  cb#3 -> env3
 *   callbacks print 0, 1, 2
 *
 * Time: O(n). Space: O(n) — n small environments kept alive by n closures.
 * WHY it works: each closure points to a different environment record.
 */
function letLoopFixed(n, out) {
  for (let i = 0; i < n; i++) {
    setTimeout(() => out.push(i), 0);
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS (keeping `var`)
// ==========================================================================
/*
 * (a) IIFE — Immediately Invoked Function Expression.
 *     Each IIFE call creates a NEW function scope with parameter `j`
 *     holding a COPY of the current i (primitives are passed by value).
 *     Pros: works in ES5 (classic pre-2015 answer). Cons: noisy syntax.
 */
function varLoopIIFE(n, out) {
  for (var i = 0; i < n; i++) {
    (function (j) {
      setTimeout(() => out.push(j), 0);
    })(i);
  }
}

/*
 * (b) Named helper function (same idea, more readable than IIFE).
 */
function varLoopHelper(n, out) {
  function schedule(j) { setTimeout(() => out.push(j), 0); }
  for (var i = 0; i < n; i++) schedule(i);
}

/*
 * (c) setTimeout's 3rd+ arguments are passed to the callback.
 *     The VALUE of i is evaluated now and stored by the timer.
 *     Pros: no closure trick needed. Cons: less known.
 */
function varLoopTimeoutArg(n, out) {
  for (var i = 0; i < n; i++) {
    setTimeout((j) => out.push(j), 0, i);
  }
}

/*
 * (d) bind — fixes the argument value at bind time.
 */
function varLoopBind(n, out) {
  for (var i = 0; i < n; i++) {
    setTimeout(function (j) { out.push(j); }.bind(null, i), 0);
  }
}

/*
 * (e) TRAP: `let` declared OUTSIDE the loop is a single binding -> 3 3 3.
 */
function letOutsideLoop(n, out) {
  let i;
  for (i = 0; i < n; i++) {
    setTimeout(() => out.push(i), 0);
  }
}

/*
 * (f) forEach — each callback invocation has its own parameter scope.
 */
function forEachLoop(n, out) {
  [...Array(n).keys()].forEach((i) => setTimeout(() => out.push(i), 0));
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Explain the var output first (single binding + event loop), then give
 *   `let` as the modern fix, then the IIFE fix to show you understand WHY
 *   (new function scope = new variable). Mention the setTimeout 3rd-arg
 *   trick as a bonus.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. What if the delay is `i * 1000`?
 *     A: var version prints 3, 3, 3 at 0s, 1s, 2s. Delay is computed during
 *        the loop (0,1,2 seconds) but the VALUE read later is still 3.
 *
 * Q2. What if delay is 0? Does it print immediately?
 *     A: No. setTimeout always queues a macrotask; it runs only after the
 *        current synchronous code (the whole loop) finishes. Still 3 3 3.
 *
 * Q3. What does this print?
 *       for (var i = 0; i < 3; i++) {}  console.log(i);   -> 3
 *       for (let j = 0; j < 3; j++) {}  console.log(j);   -> ReferenceError
 *
 * Q4. Same bug with event listeners?
 *     A: Yes — attaching click handlers in a `var` loop makes every button
 *        log the last index. Same fixes apply.
 *
 * Q5. What about `const` in a for loop?
 *     A: `for (const i = 0; i < 3; i++)` throws TypeError on i++ (after the
 *        first iteration). `for (const x of arr)` is fine — new binding each
 *        iteration, no reassignment.
 *
 * Q6. Print 1,2,3 each one second apart with var?
 *     A: IIFE + setTimeout(..., j * 1000) or async/await with a sleep.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Answering "0 1 2" for var — forgetting the callbacks run after the loop.
 * 2. Answering "2 2 2" — forgetting that i++ runs once more and makes i = 3
 *    before the condition fails.
 * 3. IIFE that doesn't pass i:  (function(){ setTimeout(() => log(i)) })()
 *    -> still reads the shared i -> 3 3 3. The IIFE must take a parameter.
 * 4. Writing setTimeout(log(i), 100) — calls log IMMEDIATELY and passes
 *    undefined as the callback.
 * 5. Thinking `let` outside the loop fixes it — it doesn't (see letOutsideLoop).
 * 6. Saying "closures copy the value" — they capture the variable (binding).
 *    `let` works because there are many bindings, not because of copying.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const results = {
  varBuggy: [], letFixed: [], iife: [], helper: [], timeoutArg: [],
  bind: [], letOutside: [], forEach: [],
};

varLoopBuggy(3, results.varBuggy);
letLoopFixed(3, results.letFixed);
varLoopIIFE(3, results.iife);
varLoopHelper(3, results.helper);
varLoopTimeoutArg(3, results.timeoutArg);
varLoopBind(3, results.bind);
letOutsideLoop(3, results.letOutside);
forEachLoop(3, results.forEach);

// Synchronous check: nothing has run yet, proving timers wait for the loop.
check('no callback ran synchronously', results.varBuggy.length, 0);

// Event-loop order demo: sync -> microtask -> macrotask
const order = [];
setTimeout(() => order.push('timeout'), 0);
Promise.resolve().then(() => order.push('microtask'));
order.push('sync');

setTimeout(() => {
  check('var loop (buggy) prints 3 3 3', results.varBuggy, [3, 3, 3]);
  check('let loop prints 0 1 2', results.letFixed, [0, 1, 2]);
  check('IIFE fix', results.iife, [0, 1, 2]);
  check('helper function fix', results.helper, [0, 1, 2]);
  check('setTimeout 3rd arg fix', results.timeoutArg, [0, 1, 2]);
  check('bind fix', results.bind, [0, 1, 2]);
  check('let declared outside loop is still buggy', results.letOutside, [3, 3, 3]);
  check('forEach fix', results.forEach, [0, 1, 2]);
  check('event loop order', order, ['sync', 'microtask', 'timeout']);

  // var leaks out of the loop, let doesn't
  for (var k = 0; k < 3; k++) { /* empty */ }
  check('var leaks after loop', k, 3);
  let leaked = 'no';
  try {
    for (let m = 0; m < 3; m++) { /* empty */ }
    // eslint-disable-next-line no-undef
    leaked = m;
  } catch (e) { leaked = e.constructor.name; }
  check('let does not leak (ReferenceError)', leaked, 'ReferenceError');
}, 30);
