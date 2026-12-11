/**
 * ==========================================================================
 * Closures, Scope, this & Currying | Q10: Generic curry(fn)
 * Difficulty: Advanced
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `curry(fn)` that converts any function of N parameters into a
 *    curried function. The curried function must accept arguments in ANY
 *    grouping and call fn once N arguments are collected.
 *
 *      const join = (a, b, c) => `${a}_${b}_${c}`;
 *      const curried = curry(join);
 *      curried(1)(2)(3)   -> '1_2_3'
 *      curried(1, 2)(3)   -> '1_2_3'
 *      curried(1)(2, 3)   -> '1_2_3'
 *      curried(1, 2, 3)   -> '1_2_3'
 *
 *    Bonus: placeholder support (curried(_, 2)(1)(3)), preserve `this`.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "How do we know when we have enough?"
 *      -> fn.length (number of declared parameters). Ask: "Should extra args
 *      be passed through?", "What about functions with default/rest params
 *      (fn.length is smaller)?" -> allow an explicit arity argument.
 *    - Identifying the expected output: a function; final call returns
 *      fn's result.
 *    - Thinking about a solution: a function `curried(...args)`:
 *        if args.length >= arity -> return fn(...args)
 *        else return (...next) => curried(...args, ...next)
 *      The collected args live in closures; never mutate a shared array so
 *      partial results can be reused.
 *    - Edge cases: arity 0 (call immediately), curried() with no args
 *      (returns itself — no progress), extra args, reuse of partials,
 *      `this` for methods, fn.length with defaults:
 *        ((a, b = 2) => {}).length === 1, ((...r) => {}).length === 0.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (one argument per call only, shared array)
// ==========================================================================
/*
 * Logic: push each argument into one array until it has fn.length items.
 *
 * Bugs/limits:
 *   - Only ONE arg per call: curried(1, 2)(3) loses the 2.
 *   - Shared `collected` array: after one complete chain it still contains
 *     old values unless reset, and partials can't be reused.
 *
 * Dry run join: curried(1) -> [1]; (2) -> [1,2]; (3) -> [1,2,3] -> call.
 *   reuse: const p = curried(9) after a reset... any second chain from p
 *   sees the same mutated array. -> broken.
 * Time: O(n). Space: O(n).
 */
function curryBrute(fn) {
  let collected = [];
  return function curried(arg) {
    collected.push(arg);
    if (collected.length >= fn.length) {
      const result = fn(...collected);
      collected = [];
      return result;
    }
    return curried;
  };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (any grouping, immutable args, keeps `this`)
// ==========================================================================
/*
 * Why improve: support curried(1)(2, 3), reusable partials, explicit arity.
 *
 * Logic:
 *   - arity = explicit arity ?? fn.length
 *   - curried(...args): if enough args -> fn.apply(this, args)
 *     else return a new function that concatenates new args with old ones.
 *
 * Dry run: curried(1)(2, 3) with arity 3
 *   | call        | args      | enough? | returns               |
 *   |-------------|-----------|---------|-----------------------|
 *   | curried(1)  | [1]       | no      | fn(...next)           |
 *   | (2, 3)      | [1,2,3]   | yes     | join(1,2,3)='1_2_3'   |
 *
 * Time: O(n) argument copying per step (O(n^2) worst case for n single-arg
 * steps; n is tiny in practice). Space: O(n) for collected args.
 *
 * WHY it works: every partial call creates a NEW closure holding its own
 * args array, so different branches never interfere.
 */
function curry(fn, arity = fn.length) {
  return function curried(...args) {
    if (args.length >= arity) return fn.apply(this, args);
    return function (...next) {
      return curried.apply(this, [...args, ...next]);
    };
  };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Using bind for accumulation — bind pre-fills arguments.
 *     Pros: very short. Cons: `this` is fixed to null; harder to read.
 */
function curryBind(fn) {
  return function curried(...args) {
    return args.length >= fn.length ? fn(...args) : curried.bind(null, ...args);
  };
}

/*
 * (b) Placeholder support (like Lodash's _.curry with `_`).
 *     Placeholders reserve a slot that a later call fills.
 *     Logic: merge new args into placeholder slots first, then append.
 *     Complete when the first `arity` slots contain no placeholder.
 */
const _ = Symbol('placeholder');
function curryWithPlaceholder(fn, arity = fn.length) {
  return function curried(...args) {
    const ready = args.length >= arity && args.slice(0, arity).every((a) => a !== _);
    if (ready) return fn.apply(this, args);
    return function (...next) {
      const merged = args.map((a) => (a === _ && next.length ? next.shift() : a));
      return curried.apply(this, [...merged, ...next]);
    };
  };
}

/*
 * (c) Strict unary curry (exactly one argument per step) — what Haskell
 *     does; used for composition-heavy code.
 */
function curryUnary(fn, arity = fn.length, args = []) {
  return (x) => {
    const all = [...args, x];
    return all.length >= arity ? fn(...all) : curryUnary(fn, arity, all);
  };
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 — ~6 lines, handles any grouping, reusable, keeps `this`.
 *   Mention the fn.length gotcha (defaults/rest) and offer placeholders as
 *   an extension if time permits.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. What is fn.length for (a, b = 1, ...rest)?
 *     A: 1 — counts params before the first default/rest. Hence the arity arg.
 * Q2. Curry vs partial application?
 *     A: Curry keeps returning functions until all args arrive; partial
 *        application fixes some args once (fn.bind(null, a)) — see Q12.
 * Q3. Practical uses?
 *     A: Reusable predicates: const hasRole = curry((role, user) => ...);
 *        users.filter(hasRole('admin')). Redux middleware is curried:
 *        store => next => action => ...
 * Q4. How to "uncurry"?
 *     A: (...args) => args.reduce((f, a) => f(a), curriedFn).
 * Q5. What about variadic functions like Math.max?
 *     A: length is 0, so curry calls immediately; pass explicit arity, or
 *        use infinite currying with a terminator (Q09).
 * Q6. Performance?
 *     A: Each step allocates a closure + array; fine for app code, avoid in
 *        hot loops.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Shared mutable args array (curryBrute) — partials not reusable.
 * 2. Only accepting one arg per call when the interviewer asked for curried(1)(2,3).
 * 3. Comparing with `===` arity instead of `>=` — extra args break it.
 * 4. Forgetting to `return` the recursive call result.
 * 5. Using arrow + `arguments` (arrows don't have their own arguments).
 * 6. Losing `this` — fine for pure functions, but mention it.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}
const join = (a, b, c) => `${a}_${b}_${c}`;

console.log('--- Approach 1: brute ---');
const cb = curryBrute(join);
check('brute one-at-a-time works', cb(1)(2)(3), '1_2_3');
check('brute loses grouped args (bug)', typeof cb(1, 2)(3), 'function');

console.log('--- Approach 2: curry ---');
const curried = curry(join);
check('curried(1)(2)(3)', curried(1)(2)(3), '1_2_3');
check('curried(1, 2)(3)', curried(1, 2)(3), '1_2_3');
check('curried(1)(2, 3)', curried(1)(2, 3), '1_2_3');
check('curried(1, 2, 3)', curried(1, 2, 3), '1_2_3');
check('curried()(1)()(2)(3) empty calls ok', curried()(1)()(2)(3), '1_2_3');
const p1 = curried('x');
check('partials reusable', [p1('y')('z'), p1('a', 'b')], ['x_y_z', 'x_a_b']);
check('extra args passed', curry((a, b) => a + b)(1)(2, 99), 3);
check('arity 0 calls immediately', curry(() => 'now')(), 'now');
const withDefault = (a, b = 10) => a + b;
check('fn.length ignores defaults (calls early)', curry(withDefault)(5), 15);
check('explicit arity fixes it', curry(withDefault, 2)(5)(1), 6);

const calc = { base: 100, add: curry(function (a, b) { return this.base + a + b; }) };
check('this preserved on full call', calc.add(1, 2), 103);

const hasRole = curry((role, user) => user.role === role);
const users = [{ n: 'a', role: 'admin' }, { n: 'b', role: 'user' }, { n: 'c', role: 'admin' }];
check('practical: filter(hasRole("admin"))', users.filter(hasRole('admin')).map((u) => u.n), ['a', 'c']);

console.log('--- Approach 3: alternatives ---');
const viaBind = curryBind(join);
check('bind curry', [viaBind(1)(2)(3), viaBind(1, 2)(3), viaBind(1)(2, 3)], ['1_2_3', '1_2_3', '1_2_3']);
const ph = curryWithPlaceholder(join);
check('placeholder (_, 2)(1)(3)', ph(_, 2)(1)(3), '1_2_3');
check('placeholder (_, _, 3)(1)(2)', ph(_, _, 3)(1)(2), '1_2_3');
check('placeholder (_, 2)(1, 3)', ph(_, 2)(1, 3), '1_2_3');
check('placeholder no placeholders', ph(1)(2)(3), '1_2_3');
check('unary curry', curryUnary(join)(1)(2)(3), '1_2_3');
const uncurry = (fn) => (...args) => args.reduce((f, a) => f(a), fn);
check('uncurry', uncurry(curryUnary(join))(1, 2, 3), '1_2_3');
