/**
 * ==========================================================================
 * Closures, Scope, this & Currying | Q11: compose() and pipe()
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement:
 *      compose(f, g, h)(x) === f(g(h(x)))   -> runs RIGHT to LEFT
 *      pipe(f, g, h)(x)    === h(g(f(x)))   -> runs LEFT to RIGHT
 *
 *    Example:
 *      const add2 = (x) => x + 2, double = (x) => x * 2, square = (x) => x * x;
 *      pipe(add2, double, square)(3)    -> square(double(add2(3)))  = (5*2)^2 = 100
 *      compose(add2, double, square)(3) -> add2(double(square(3)))  = 9*2+2  = 20
 *      pipe()(7) -> 7   (no functions = identity)
 *
 *    Bonus: first function may take several args; async version (pipeAsync).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "output of one function becomes input of
 *      the next". Ask: "Can the first function take multiple arguments?",
 *      "Can any function be async?", "Empty list -> identity?"
 *    - Identifying the expected output: compose/pipe return a FUNCTION;
 *      calling it returns the final value.
 *    - Thinking about a solution: a loop over the functions with a running
 *      value -> that's exactly Array.prototype.reduce. pipe = reduce,
 *      compose = reduceRight.
 *    - Edge cases: zero functions, one function, non-function in the list
 *      (validate early), multiple initial args, `this`, async functions
 *      (reduce will pass a Promise to the next function -> need await).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (fixed nesting / manual loop)
// ==========================================================================
/*
 * Logic: hard-coded nesting works for exactly 3 functions:
 *   const compose3 = (f, g, h) => (x) => f(g(h(x)));
 * Generalise with a loop: start with x; for each fn (from the right for
 * compose) set value = fn(value).
 *
 * Dry run composeLoop(add2, double, square)(3):
 *   | i | fn      | value before | value after |
 *   |---|---------|--------------|-------------|
 *   | 2 | square  | 3            | 9           |
 *   | 1 | double  | 9            | 18          |
 *   | 0 | add2    | 18           | 20          |
 *
 * Time: O(k) for k functions (plus their own cost). Space: O(1) extra.
 */
const compose3 = (f, g, h) => (x) => f(g(h(x)));

function composeLoop(...fns) {
  return function (x) {
    let value = x;
    for (let i = fns.length - 1; i >= 0; i--) value = fns[i](value);
    return value;
  };
}

function pipeLoop(...fns) {
  return function (x) {
    let value = x;
    for (const fn of fns) value = fn(value);
    return value;
  };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (reduce / reduceRight, multi-arg first fn, validation)
// ==========================================================================
/*
 * Why improve: idiomatic, supports multiple initial args, validates input,
 * forwards `this`.
 *
 * Logic (pipe):
 *   - Validate every item is a function (fail fast at creation time).
 *   - If no functions -> identity (return first arg).
 *   - First function receives ALL args; the rest receive one value.
 *   - reduce over the remaining functions.
 *
 * Dry run pipe(add2, double, square)(3):
 *   first = add2(3) = 5
 *   reduce: double(5) = 10 -> square(10) = 100
 *
 * Time: O(k). Space: O(1) extra (the reduce accumulator).
 * WHY it works: reduce is exactly "carry a value through a list of steps".
 */
function assertFunctions(fns) {
  fns.forEach((fn, i) => {
    if (typeof fn !== 'function') throw new TypeError(`Argument at index ${i} is not a function`);
  });
}

function pipe(...fns) {
  assertFunctions(fns);
  if (fns.length === 0) return (x) => x;
  const [first, ...rest] = fns;
  return function (...args) {
    return rest.reduce((acc, fn) => fn.call(this, acc), first.apply(this, args));
  };
}

function compose(...fns) {
  // compose is just pipe with the order reversed
  return pipe(...[...fns].reverse());
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Classic one-liners (very common answer):
 *     Pros: short. Cons: first function receives only one argument.
 */
const pipeOneLiner = (...fns) => (x) => fns.reduce((v, f) => f(v), x);
const composeOneLiner = (...fns) => (x) => fns.reduceRight((v, f) => f(v), x);

/*
 * (b) Redux-style compose: reduce into a single nested function.
 *     compose(f, g, h) => (...args) => f(g(h(...args)))
 */
function composeRedux(...funcs) {
  if (funcs.length === 0) return (arg) => arg;
  if (funcs.length === 1) return funcs[0];
  return funcs.reduce((a, b) => (...args) => a(b(...args)));
}

/*
 * (c) Async pipe — each step may return a Promise.
 *     Start with Promise.resolve(x) and chain .then for each fn.
 */
const pipeAsync = (...fns) => (x) => fns.reduce((p, fn) => p.then(fn), Promise.resolve(x));

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Write the reduce/reduceRight one-liners first, then upgrade to the
 *   validated multi-arg version (Approach 2). Mention pipeAsync and that
 *   Redux's compose / lodash's flow are real-world examples.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why are compose/pipe easier with curried functions?
 *     A: Every step must take ONE input. Currying turns multi-arg functions
 *        into unary ones: pipe(map(trim), filter(nonEmpty)).
 * Q2. Where is compose used in React/Redux?
 *     A: Redux: compose(applyMiddleware(...), devTools). HOCs:
 *        compose(withRouter, connect(...))(Component).
 * Q3. How to debug a pipeline?
 *     A: Insert a tap helper: const tap = (label) => (x) => (console.log(label, x), x).
 * Q4. What if a function throws?
 *     A: The error propagates out of the composed function; wrap in try/catch
 *        or use a Result/Either style.
 * Q5. Difference compose vs pipe?
 *     A: Only order: compose = mathematical (right to left), pipe = reading
 *        order (left to right). Most people find pipe easier to read.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Mixing up the order (compose uses reduceRight).
 * 2. Not returning a function: compose(f, g) should return a function, not
 *    call immediately.
 * 3. reduce without initial value on an empty list -> TypeError.
 * 4. Using sync pipe with async functions -> the next fn receives a Promise.
 * 5. Mutating the fns array with .reverse() in place (affects caller) — copy first.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}
const add2 = (x) => x + 2;
const double = (x) => x * 2;
const square = (x) => x * x;

console.log('--- Approach 1 ---');
check('compose3', compose3(add2, double, square)(3), 20);
check('composeLoop', composeLoop(add2, double, square)(3), 20);
check('pipeLoop', pipeLoop(add2, double, square)(3), 100);

console.log('--- Approach 2 ---');
check('pipe(add2, double, square)(3)', pipe(add2, double, square)(3), 100);
check('compose(add2, double, square)(3)', compose(add2, double, square)(3), 20);
check('pipe() identity', pipe()(7), 7);
check('compose() identity', compose()(7), 7);
check('single function', pipe(double)(4), 8);
check('multi-arg first function', pipe((a, b) => a + b, double)(3, 4), 14);
let err = '';
try { pipe(add2, 'oops'); } catch (e) { err = e.message; }
check('validation', err, 'Argument at index 1 is not a function');
const fns = [add2, double];
compose(...fns);
check('caller array not mutated', fns.map((f) => f.name), ['add2', 'double']);
const slugify = pipe(
  (s) => s.trim(),
  (s) => s.toLowerCase(),
  (s) => s.replace(/[^a-z0-9]+/g, '-'),
);
check('real-world slugify', slugify('  Hello World JS  '), 'hello-world-js');

console.log('--- Approach 3 ---');
check('pipeOneLiner', pipeOneLiner(add2, double, square)(3), 100);
check('composeOneLiner', composeOneLiner(add2, double, square)(3), 20);
check('composeRedux', composeRedux(add2, double, square)(3), 20);
check('composeRedux single', composeRedux(double)(5), 10);
const fetchUser = async (id) => ({ id, name: 'asha' });
const upperName = (u) => ({ ...u, name: u.name.toUpperCase() });
pipeAsync(fetchUser, upperName, (u) => `${u.id}:${u.name}`)(7).then((r) => check('pipeAsync', r, '7:ASHA'));
