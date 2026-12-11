/**
 * ==========================================================================
 * Closures, Scope, this & Currying | Q08: Currying — sum(1)(2)(3) with Fixed Arguments
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `sum` so that:
 *      sum(1)(2)(3)   -> 6
 *      sum(10)(20)(30) -> 60
 *    i.e. it takes exactly THREE arguments, one at a time.
 *    Then generalise: sumN(n) returns a curried sum that waits for n args.
 *
 *    What is currying?
 *      Transforming f(a, b, c) into f(a)(b)(c): a chain of functions that
 *      each take ONE argument and return the next function, until all
 *      arguments are collected, then the original logic runs.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: each call returns a FUNCTION until the
 *      last one, which returns a NUMBER. Ask: "Exactly 3 args? Or any number?"
 *      (any number = infinite currying, next question Q09).
 *    - Identifying the expected output: a number after the 3rd call.
 *    - Thinking about a solution: nest 3 functions; inner ones close over a
 *      and b. Then think "what if n is variable?" -> accumulate args in an
 *      array in a closure and count.
 *    - Edge cases: non-number input, calling with 2 args at once sum(1, 2)
 *      (fixed version ignores extra), reusing a partial (const add1 = sum(1)
 *      must be reusable — don't mutate shared state!).
 *
 *    WHY IT WORKS (closures): sum(1) returns a function whose
 *    [[Environment]] holds a = 1. Calling it with 2 creates another
 *    environment with b = 2 whose OUTER is the a = 1 environment. The final
 *    function sees a, b, c through the scope chain.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (hard-coded nesting)
// ==========================================================================
/*
 * Logic: three nested functions.
 *
 * Dry run: sum(1)(2)(3)
 *   | call    | returns             | closure holds |
 *   |---------|---------------------|---------------|
 *   | sum(1)  | fn(b)               | a=1           |
 *   | (2)     | fn(c)               | a=1, b=2      |
 *   | (3)     | 1 + 2 + 3 = 6       |               |
 *
 * Time: O(1). Space: O(1) — 3 small closures.
 * Limitation: only works for exactly 3 arguments.
 */
function sumBrute(a) {
  return function (b) {
    return function (c) {
      return a + b + c;
    };
  };
}

// Same thing with arrows — very common one-liner answer:
const sumArrow = (a) => (b) => (c) => a + b + c;

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (generic for any fixed count n)
// ==========================================================================
/*
 * Why improve: interviewers immediately ask "what if it's 5 numbers?"
 *
 * Logic:
 *   - sumN(n) returns a function `collect` that builds a NEW array of args
 *     on each call (immutable — so partials are reusable).
 *   - When collected.length >= n, return the total; else return another
 *     collector bound to the new args.
 *   - Allow several args per call too: sumN(3)(1, 2)(3).
 *
 * Dry run: const s = sumN(3); s(1)(2)(3)
 *   | call  | args so far | length>=3? | returns       |
 *   |-------|-------------|------------|---------------|
 *   | s(1)  | [1]         | no         | collector     |
 *   | (2)   | [1,2]       | no         | collector     |
 *   | (3)   | [1,2,3]     | yes        | 6             |
 *
 * Time: O(n) total (array copies are O(k) each, so strictly O(n^2) for
 * n one-arg calls — fine for small n; use a counter+running total for O(n)).
 * Space: O(n) for the collected args.
 *
 * WHY immutable args: if we pushed into one shared array, then
 *   const add1 = s(1); add1(2)(3); add1(10)(20)
 * would see leftover numbers from the first chain. Copying avoids that.
 */
function sumN(n) {
  function collect(prevArgs) {
    return function (...newArgs) {
      const args = [...prevArgs, ...newArgs];
      if (args.length >= n) return args.slice(0, n).reduce((acc, x) => acc + x, 0);
      return collect(args);
    };
  }
  return collect([]);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Running total instead of an args array (O(1) per step).
 */
function sumNRunning(n, total = 0) {
  return function (x) {
    const next = total + x;
    return n === 1 ? next : sumNRunning(n - 1, next);
  };
}

/*
 * (b) Using a general curry helper (see Q10) on a normal function.
 */
function simpleCurry(fn) {
  return function curried(...args) {
    if (args.length >= fn.length) return fn(...args);
    return (...more) => curried(...args, ...more);
  };
}
const add3 = (a, b, c) => a + b + c;
const curriedAdd3 = simpleCurry(add3);

/*
 * (c) Practical currying: configuration first, data last.
 *     const log = (level) => (module) => (msg) => `[${level}] ${module}: ${msg}`
 */
const logger = (level) => (module) => (msg) => `[${level}] ${module}: ${msg}`;
const errorLog = logger('ERROR');
const authError = errorLog('auth');

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Write the arrow one-liner first (shows you know it), explain closures,
 *   then generalise with sumN (immutable args) when asked for n arguments.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Make sum(1)(2)(3)(4)... work for ANY length, ending with ()?
 *     A: Infinite currying — see Q09.
 * Q2. Currying vs partial application?
 *     A: Currying always produces unary steps until complete; partial
 *        application fixes SOME args once and returns a function of the rest.
 * Q3. Why is currying useful?
 *     A: Reuse (create specialised functions like errorLog), composition
 *        (pipe/compose need unary functions), cleaner event handlers in React:
 *        onClick={handleSelect(id)}.
 * Q4. What does sum(1)(2) return (fixed 3)?
 *     A: A function, not a number — printing it shows [Function].
 * Q5. How does fn.length help?
 *     A: It tells how many declared params a function expects (ignores
 *        default/rest params), used by generic curry to know when to stop.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Shared mutable array across calls -> reusing a partial gives wrong sums.
 * 2. Forgetting to `return` the inner function -> TypeError: sum(...) is not a function.
 * 3. Writing sum(1, 2, 3) when the curried version expects sum(1)(2)(3).
 * 4. Using `arguments` inside arrow functions (they don't have their own).
 * 5. Confusing currying with "calling a function multiple times".
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

console.log('--- Approach 1 ---');
check('sumBrute(1)(2)(3)', sumBrute(1)(2)(3), 6);
check('sumArrow(10)(20)(30)', sumArrow(10)(20)(30), 60);
check('partial is a function', typeof sumBrute(1)(2), 'function');
const add1 = sumArrow(1);
check('partial reusable', [add1(2)(3), add1(10)(10)], [6, 21]);
check('negative numbers', sumArrow(-1)(-2)(3), 0);

console.log('--- Approach 2: sumN ---');
const s3 = sumN(3);
check('sumN(3) one at a time', s3(1)(2)(3), 6);
check('sumN(3) mixed grouping', s3(1, 2)(3), 6);
check('sumN(3) all at once', s3(1, 2, 3), 6);
check('sumN(5)', sumN(5)(1)(2)(3)(4)(5), 15);
const p = s3(100);
check('sumN partial reusable (immutable args)', [p(1)(1), p(2)(2)], [102, 104]);
check('extra args ignored', s3(1, 2, 3, 4), 6);

console.log('--- Approach 3: alternatives ---');
check('running total', sumNRunning(4)(1)(2)(3)(4), 10);
check('curry helper', [curriedAdd3(1)(2)(3), curriedAdd3(1, 2)(3), curriedAdd3(1)(2, 3)], [6, 6, 6]);
check('practical logger currying', authError('token expired'), '[ERROR] auth: token expired');
