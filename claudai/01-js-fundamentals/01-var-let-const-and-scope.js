/**
 * ==========================================================================
 * JS Fundamentals | Q01: var vs let vs const and Scope
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    "Explain the difference between var, let and const." Then the interviewer
 *    shows small snippets and asks: "What will this print?"
 *
 *    Example A:
 *      for (var i = 0; i < 3; i++) setTimeout(() => console.log(i));
 *      -> 3 3 3
 *    Example B:
 *      for (let i = 0; i < 3; i++) setTimeout(() => console.log(i));
 *      -> 0 1 2
 *    Example C:
 *      const user = { name: 'A' }; user.name = 'B';   // allowed
 *      user = {};                                      // TypeError
 *
 *    Constraints: explain scope, redeclaration, reassignment, hoisting/TDZ
 *    (covered deeply in Q02), and the global object.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: compare the three keywords on 5 axes:
 *        1) scope (function vs block)
 *        2) redeclaration in the same scope
 *        3) reassignment
 *        4) hoisting / TDZ
 *        5) does a top-level declaration become a property of `window`/globalThis?
 *    - Identifying the expected output: a clear comparison table + correct
 *      answers to "predict the output" snippets.
 *    - Thinking about a solution: for every snippet, ask yourself
 *      "Which SCOPE does this variable live in, and how many copies exist?"
 *      That one question solves 90% of scope puzzles.
 *    - Edge cases to consider: loops with closures, shadowing, `const` with
 *      objects (binding is constant, value is NOT frozen), switch-case blocks,
 *      variables declared without any keyword (accidental globals).
 *
 *    QUICK TABLE
 *    | Feature              | var              | let          | const        |
 *    |----------------------|------------------|--------------|--------------|
 *    | Scope                | function         | block        | block        |
 *    | Redeclare same scope | yes              | SyntaxError  | SyntaxError  |
 *    | Reassign             | yes              | yes          | TypeError    |
 *    | Hoisted              | yes, = undefined | yes, in TDZ  | yes, in TDZ  |
 *    | Must initialise      | no               | no           | yes          |
 *    | Global -> globalThis | yes (scripts)    | no           | no           |
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (the "first attempt" mental model)
// ==========================================================================
/*
 * The naive mental model many people carry: "var, let and const are all the
 * same, const just can't change." That model FAILS on loops and blocks.
 *
 * Logic: with `var`, there is only ONE variable per FUNCTION. Blocks `{ }`
 * (if, for, while) do NOT create a new scope for var.
 *
 * Code explanation: varLeaksOutOfBlock() declares `x` inside an if-block,
 * but reads it outside. With var this works, because the engine moved the
 * declaration to the top of the function (function scope).
 *
 * The loop problem (varLoopClosures): every arrow function closes over the
 * SAME `i`. By the time we call them, the loop has finished and i === 3.
 *
 * Dry run of varLoopClosures:
 *   | step          | i (single shared variable) | fns pushed          |
 *   |---------------|----------------------------|---------------------|
 *   | i=0, push fn  | 0                          | [f0]                |
 *   | i=1, push fn  | 1                          | [f0,f1]             |
 *   | i=2, push fn  | 2                          | [f0,f1,f2]          |
 *   | i=3, stop     | 3                          | all read SAME i = 3 |
 *   Result: [3, 3, 3]
 *
 * Time complexity: O(n) — one closure per iteration; double n, double work.
 * Space complexity: O(n) — we store n functions.
 */
function varLeaksOutOfBlock() {
  if (true) {
    var x = 10; // function-scoped, visible in the WHOLE function
  }
  return x; // 10 — var ignores the block
}

function varLoopClosures() {
  const fns = [];
  for (var i = 0; i < 3; i++) {
    fns.push(() => i); // all closures share ONE `i`
  }
  return fns.map((f) => f()); // [3, 3, 3]
}

// var allows redeclaration silently — a common source of bugs
function varRedeclare() {
  var count = 1;
  var count = 2; // no error, silently overwrites
  return count; // 2
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (correct, modern usage: let / const)
// ==========================================================================
/*
 * Why approach 1 can be improved: var leaks out of blocks and shares one
 * variable across loop iterations. let/const are BLOCK scoped.
 *
 * Internal behaviour (WHY it works):
 *   - When the engine enters a block `{}`, it creates a new "Lexical
 *     Environment" (a scope record). let/const live there.
 *   - In `for (let i = ...)`, the spec creates a FRESH binding of `i` for
 *     EVERY iteration and copies the last value into it. So each closure
 *     captures its own `i`.
 *
 * Dry run of letLoopClosures:
 *   | iteration | new binding created | closure captures |
 *   |-----------|---------------------|------------------|
 *   | 1         | i#1 = 0             | i#1 -> 0         |
 *   | 2         | i#2 = 1             | i#2 -> 1         |
 *   | 3         | i#3 = 2             | i#3 -> 2         |
 *   Result: [0, 1, 2]
 *
 * const: the BINDING cannot be reassigned, but the OBJECT it points to can
 * still be mutated. Use Object.freeze for (shallow) immutability.
 *
 * Time complexity: O(n). Space complexity: O(n) (one binding + closure per
 * iteration). The cost is identical to var; you just get correct behaviour.
 */
function letLoopClosures() {
  const fns = [];
  for (let i = 0; i < 3; i++) {
    fns.push(() => i); // each iteration has its own `i`
  }
  return fns.map((f) => f()); // [0, 1, 2]
}

function letIsBlockScoped() {
  let result;
  {
    let y = 5;
    result = typeof y; // 'number' inside the block
  }
  return [result, typeof y]; // ['number', 'undefined'] — y doesn't exist outside
}

function constBindingVsValue() {
  const user = { name: 'A' };
  user.name = 'B'; // allowed: mutating the object
  let reassignError = null;
  try {
    // eslint-disable-next-line no-const-assign
    user = {}; // TypeError: Assignment to constant variable.
  } catch (e) {
    reassignError = e.constructor.name;
  }
  return [user.name, reassignError]; // ['B', 'TypeError']
}

function shadowing() {
  let a = 'outer';
  {
    let a = 'inner'; // a NEW variable that hides (shadows) the outer one
    if (a !== 'inner') return 'wrong';
  }
  return a; // 'outer'
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Fixing the var-loop bug WITHOUT let — the pre-ES6 IIFE trick.
 *     Each IIFE call creates a new function scope with its own `j`.
 *     Pros: works in ES5. Cons: noisy; just use let today.
 */
function varLoopFixedWithIIFE() {
  var fns = [];
  for (var i = 0; i < 3; i++) {
    (function (j) {
      fns.push(function () {
        return j;
      });
    })(i);
  }
  return fns.map((f) => f()); // [0, 1, 2]
}

/*
 * (b) Fixing with a function that receives the value (forEach / bind).
 *     Pros: readable. Cons: still a workaround for var.
 */
function varLoopFixedWithBind() {
  var fns = [];
  for (var i = 0; i < 3; i++) {
    fns.push(((v) => v).bind(null, i)); // i is copied as an argument NOW
  }
  return fns.map((f) => f());
}

/*
 * (c) Global object difference (scripts in browsers):
 *       var g = 1;   window.g  -> 1
 *       let h = 1;   window.h  -> undefined
 *     In Node, each file is a module wrapped in a function, so neither
 *     becomes a property of globalThis. Demonstrated below with a function.
 *
 * (d) Accidental global: assigning to an undeclared variable in sloppy
 *     mode creates a global. In strict mode / ES modules it throws
 *     ReferenceError. Always declare variables.
 *
 * (e) switch-case gotcha: all `case` clauses share ONE block.
 *       switch (x) { case 1: let a = 1; break; case 2: let a = 2; } // SyntaxError
 *     Fix: wrap each case body in its own { }.
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Say: "Default to const. Use let only when you must reassign. Avoid var."
 *   Then explain WHY with the loop + setTimeout example, mentioning that let
 *   creates a new binding per iteration. Mention the IIFE fix to show you
 *   understand the history.
 */
function accidentalGlobalInStrictMode() {
  'use strict';
  try {
    // eslint-disable-next-line no-undef
    undeclaredVar = 5;
    return 'created global';
  } catch (e) {
    return e.constructor.name; // ReferenceError
  }
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Is const "immutable"?
 *     No. Only the binding is constant. `const arr = []; arr.push(1)` works.
 *     Use Object.freeze for shallow immutability.
 *
 * Q2: Are let and const hoisted?
 *     Yes, but they stay uninitialised in the Temporal Dead Zone until the
 *     declaration line runs. Accessing them earlier -> ReferenceError. (Q02)
 *
 * Q3: Output?  var a = 1; { var a = 2; } console.log(a);
 *     2 — the block doesn't create a scope for var; same variable.
 *
 * Q4: Output?  let a = 1; { let a = 2; } console.log(a);
 *     1 — the inner `a` is a different, block-scoped variable.
 *
 * Q5: Can you do `let x = 1; var x = 2;` in the same scope?
 *     No — SyntaxError: Identifier 'x' has already been declared.
 *
 * Q6: Why does `for (const i = 0; i < 3; i++)` fail but
 *     `for (const k of arr)` work?
 *     The classic for loop does i++ (reassignment) -> TypeError.
 *     for...of creates a NEW binding each iteration and never reassigns it.
 *
 * Q7: What is "scope chain"?
 *     When a variable is not found in the current scope, the engine looks in
 *     the outer (lexical) scope, then its outer scope... up to global. If not
 *     found -> ReferenceError.
 */
function forOfWithConst(arr) {
  const out = [];
  for (const k of arr) out.push(k * 2); // fine: new binding per iteration
  return out;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Thinking const makes objects read-only:
 *      const cfg = { debug: false }; cfg.debug = true;  // works!
 * 2. Using var in loops with async callbacks -> all callbacks see the final value.
 * 3. Expecting `if` blocks to scope var:
 *      if (true) { var secret = 1 } console.log(secret) // 1, leaked
 * 4. Declaring const without a value:  const x;  // SyntaxError
 * 5. Redeclaring with let in the same switch statement (shared block).
 * 6. Forgetting the keyword:  total = 0;  // accidental global (sloppy mode)
 * 7. Using `const` in a classic for loop counter: for (const i = 0; ...; i++)
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

check('var leaks out of block', varLeaksOutOfBlock(), 10);
check('var loop closures share one i', varLoopClosures(), [3, 3, 3]);
check('var redeclare silently overwrites', varRedeclare(), 2);
check('let loop: new binding per iteration', letLoopClosures(), [0, 1, 2]);
check('let is block scoped', letIsBlockScoped(), ['number', 'undefined']);
check('const binding vs value', constBindingVsValue(), ['B', 'TypeError']);
check('shadowing', shadowing(), 'outer');
check('IIFE fix', varLoopFixedWithIIFE(), [0, 1, 2]);
check('bind fix', varLoopFixedWithBind(), [0, 1, 2]);
check('accidental global in strict mode', accidentalGlobalInStrictMode(), 'ReferenceError');
check('for...of with const', forOfWithConst([1, 2, 3]), [2, 4, 6]);

// Classic setTimeout demo (prints asynchronously, exits quickly)
const varOut = [];
const letOut = [];
for (var t = 0; t < 3; t++) setTimeout(() => varOut.push(t), 0);
for (let u = 0; u < 3; u++) setTimeout(() => letOut.push(u), 0);
setTimeout(() => {
  check('setTimeout + var', varOut, [3, 3, 3]);
  check('setTimeout + let', letOut, [0, 1, 2]);
}, 5);
