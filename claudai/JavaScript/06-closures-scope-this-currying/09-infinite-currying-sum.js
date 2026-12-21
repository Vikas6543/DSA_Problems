/**
 * ==========================================================================
 * Closures, Scope, this & Currying | Q09: Infinite Currying — sum(1)(2)(3)...()
 * Difficulty: Advanced
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Part A: Implement `sum` that can be called any number of times and
 *    returns the total when called with NO arguments:
 *      sum(1)(2)(3)()      -> 6
 *      sum(5)()            -> 5
 *      sum(1)(2)(3)(4)(5)() -> 15
 *      sum()               -> 0
 *
 *    Part B (variant): no terminating () — the result should behave like a
 *    number when used as one:
 *      sum(1)(2)(3) + 0        -> 6
 *      `${sum(1)(2)}`          -> "3"
 *      sum(1)(2)(3) == 6       -> true   (loose equality triggers coercion)
 *      +sum(4)(5)              -> 9
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: we don't know how many calls will come,
 *      so we can't count arguments. We need a SIGNAL to stop:
 *        Part A: an empty call ().
 *        Part B: JavaScript's type coercion — when an object (functions are
 *        objects) is used as a primitive, the engine calls
 *        [Symbol.toPrimitive] -> valueOf() -> toString().
 *      Ask: "Can one call have multiple args, like sum(1, 2)(3)()?"
 *    - Identifying the expected output: Part A a number; Part B a function
 *      that coerces to a number.
 *    - Thinking about a solution: recursion + closure. Each call returns a
 *      new function that remembers the running total.
 *    - Edge cases: sum() with nothing, 0 as an argument (sum(0)(1)() must
 *      not stop at 0! check `arguments.length`/undefined, not truthiness),
 *      reusing partials, multiple args per call.
 *
 *    COERCION INTERNALS (Part B)
 *      For `obj + 0`, `obj == 6`, `+obj`, `${obj}` the engine runs
 *      ToPrimitive(obj, hint):
 *        1. If obj[Symbol.toPrimitive] exists -> call it with hint
 *           ('number' | 'string' | 'default').
 *        2. Else hint 'string': toString() then valueOf().
 *           hint 'number'/'default': valueOf() then toString().
 *      So overriding valueOf/toString on the returned function makes it
 *      "act" like a number. NOTE: console.log(fn) does NOT coerce — it
 *      prints the function — so this variant is a trick question.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (shared mutable total — buggy)
// ==========================================================================
/*
 * Logic: keep `total` in an outer variable, add every argument, reset on ().
 *
 * Bugs:
 *   - `if (!b)` stops on 0: sum(1)(0)(2)() returns early as 1 + ... wrong.
 *   - One global total: reusing partials or two interleaved chains mix up.
 *
 * Dry run sum(1)(2)(3)():
 *   total 0 -> +1 -> +2 -> +3 -> () returns 6 and resets to 0.
 * Time O(n), Space O(1).
 */
let sharedTotal = 0;
function sumBrute(a) {
  if (!a) { const t = sharedTotal; sharedTotal = 0; return t; }
  sharedTotal += a;
  return sumBrute;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (pure recursion + closure)
// ==========================================================================
/*
 * Why improve: no shared state, correct with 0, partials reusable.
 *
 * Logic (Part A):
 *   sum(a) returns inner(b):
 *     - if b is undefined (empty call) -> return a
 *     - else -> return sum(a + b)  (a NEW closure with the new total)
 *
 * Dry run: sum(1)(2)(3)()
 *   | call   | closure a | b         | action          |
 *   |--------|-----------|-----------|-----------------|
 *   | sum(1) | 1         |           | return inner    |
 *   | (2)    | 1         | 2         | return sum(3)   |
 *   | (3)    | 3         | 3         | return sum(6)   |
 *   | ()     | 6         | undefined | return 6        |
 *
 * Time: O(n) for n calls. Space: O(1) live closures (each step's old
 * closure can be GC'd once it returned), O(n) total allocated.
 *
 * WHY it works: each call creates a fresh closure with the updated total,
 * so nothing is shared between chains.
 */
function sum(a) {
  if (a === undefined) return 0; // sum() -> 0
  return function inner(b) {
    if (b === undefined) return a;
    return sum(a + b);
  };
}

// Multiple args per call: sumMulti(1, 2)(3)(4, 5)() -> 15
function sumMulti(...args) {
  const total = args.reduce((acc, x) => acc + x, 0);
  return function inner(...more) {
    if (more.length === 0) return total;
    return sumMulti(total, ...more);
  };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS (Part B: valueOf / toString)
// ==========================================================================
/*
 * (a) valueOf + toString on the returned function.
 *     Each call returns a function `next` that also knows the total.
 *     Pros: no terminating (). Cons: only works where coercion happens;
 *     `typeof` is still 'function'; `===` comparison fails (no coercion).
 */
function sumCoerce(...args) {
  const total = args.reduce((acc, x) => acc + x, 0);
  const next = (...more) => sumCoerce(total, ...more);
  next.valueOf = () => total;
  next.toString = () => String(total);
  return next;
}

/*
 * (b) Symbol.toPrimitive — single hook for all hints (modern & explicit).
 */
function sumPrimitive(...args) {
  const total = args.reduce((acc, x) => acc + x, 0);
  const next = (...more) => sumPrimitive(total, ...more);
  next[Symbol.toPrimitive] = (hint) => (hint === 'string' ? String(total) : total);
  return next;
}

/*
 * (c) Hybrid: supports both () termination AND coercion.
 */
function sumHybrid(...args) {
  const total = args.reduce((acc, x) => acc + x, 0);
  function next(...more) {
    if (more.length === 0) return total;
    return sumHybrid(total, ...more);
  }
  next.valueOf = () => total;
  next.toString = () => String(total);
  return next;
}

/*
 * (d) Generic infinite curry for any binary reducer: multiply, concat, etc.
 */
function infiniteCurry(reducer, initial) {
  function step(acc) {
    return function (x) {
      if (x === undefined) return acc;
      return step(reducer(acc, x));
    };
  }
  return step(initial);
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Part A: the recursive `sum` (check `=== undefined`, not truthiness).
 *   Part B: valueOf/toString (and mention Symbol.toPrimitive), and point out
 *   that console.log and === don't coerce.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why `b === undefined` and not `!b`?
 *     A: 0 is a valid number; !0 is true and would end the chain early.
 * Q2. Does sum(1)(2)(3) === 6 work in Part B?
 *     A: No. === never coerces; typeof is 'function'. Use ==, +, or Number().
 * Q3. Which is called for `${fn}` vs fn + 1?
 *     A: Template literal uses hint 'string' -> toString first. `+` uses hint
 *        'default' -> valueOf first. With Symbol.toPrimitive you receive the hint.
 * Q4. Generalise to multiply / any operation?
 *     A: Pass a reducer and initial value (infiniteCurry above).
 * Q5. What is the memory behaviour?
 *     A: Each step allocates a new function; intermediate ones are collectable
 *        once unused. Very long chains are fine (not recursion-depth bound,
 *        because each call returns before the next).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Shared outer total (sumBrute) — chains interfere, partials break.
 * 2. Truthiness check stops at 0.
 * 3. Returning `inner` itself instead of a NEW function with the new total.
 * 4. Using `arguments` inside an arrow function.
 * 5. Expecting console.log(sum(1)(2)) to print 3 in Part B — it prints a function.
 * 6. Forgetting sum() with no args at all.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

console.log('--- Approach 1: brute (buggy) ---');
check('sumBrute(1)(2)(3)()', sumBrute(1)(2)(3)(), 6);
check('sumBrute stops on 0 (bug: expected 3)', sumBrute(1)(0), 1);
sharedTotal = 0;

console.log('--- Approach 2: Part A ---');
check('sum(1)(2)(3)()', sum(1)(2)(3)(), 6);
check('sum(5)()', sum(5)(), 5);
check('sum(1)(2)(3)(4)(5)()', sum(1)(2)(3)(4)(5)(), 15);
check('sum()', sum(), 0);
check('zero in the middle', sum(1)(0)(2)(), 3);
const ten = sum(10);
check('partials reusable', [ten(1)(), ten(2)(), ten()], [11, 12, 10]);
check('sumMulti(1, 2)(3)(4, 5)()', sumMulti(1, 2)(3)(4, 5)(), 15);
check('sumMulti()()', sumMulti()(), 0);

console.log('--- Approach 3: Part B coercion ---');
check('sumCoerce + 0', sumCoerce(1)(2)(3) + 0, 6);
check('sumCoerce template literal', `${sumCoerce(1)(2)}`, '3');
// eslint-disable-next-line eqeqeq
check('sumCoerce == 6', sumCoerce(1)(2)(3) == 6, true);
check('sumCoerce === 6 is false (no coercion)', sumCoerce(1)(2)(3) === 6, false);
check('unary plus', +sumCoerce(4)(5), 9);
check('typeof still function', typeof sumCoerce(1), 'function');
check('Symbol.toPrimitive number', sumPrimitive(1)(2)(3) * 2, 12);
check('Symbol.toPrimitive string', String(sumPrimitive(7)(8)), '15');
check('hybrid with ()', sumHybrid(1)(2)(3)(), 6);
check('hybrid with coercion', sumHybrid(1)(2)(3) + 1, 7);
check('generic multiply', infiniteCurry((a, b) => a * b, 1)(2)(3)(4)(), 24);
check('generic concat', infiniteCurry((a, b) => a + b, '')('a')('b')('c')(), 'abc');
