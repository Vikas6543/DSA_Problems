/**
 * ==========================================================================
 * JS Fundamentals | Q02: Hoisting and the Temporal Dead Zone (TDZ)
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    "What is hoisting? What is the Temporal Dead Zone?" followed by
 *    predict-the-output snippets.
 *
 *    Example A:  console.log(a); var a = 5;          -> undefined
 *    Example B:  console.log(b); let b = 5;          -> ReferenceError
 *    Example C:  greet(); function greet() {...}     -> works
 *    Example D:  hi(); var hi = function () {...}    -> TypeError: hi is not a function
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: JS code runs in TWO phases per scope:
 *        Phase 1 — CREATION (memory) phase: the engine scans the scope and
 *                  registers every declaration.
 *        Phase 2 — EXECUTION phase: runs line by line.
 *      "Hoisting" is just the visible effect of phase 1. Nothing physically
 *      moves; declarations are known before the code runs.
 *    - What each declaration gets in phase 1:
 *        | Declaration                 | Value after creation phase          |
 *        |-----------------------------|-------------------------------------|
 *        | function foo() {}           | the WHOLE function (fully usable)   |
 *        | var x                       | undefined                           |
 *        | let x / const x             | uninitialised (TDZ) -> ReferenceErr |
 *        | class X {}                  | uninitialised (TDZ)                 |
 *        | var f = function(){} / ()=> | f is undefined (only var hoisted)   |
 *    - Identifying the expected output: for each snippet, the exact printed
 *      value or the exact error type.
 *    - Thinking about a solution: always do the creation phase on paper
 *      first (write a little memory table), then execute line by line.
 *    - Edge cases: function vs var with the same name, hoisting inside
 *      functions (local scope), typeof on a TDZ variable, default params TDZ.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive mental model: "code runs top to bottom")
// ==========================================================================
/*
 * The naive model says "you can't use anything before its line". That's
 * wrong for var and function declarations.
 *
 * Code explanation: varHoisting() reads `a` before `var a = 5`. In the
 * creation phase `a` was registered with undefined, so we get undefined.
 *
 * Dry run of varHoisting:
 *   Creation phase: memory = { a: undefined, before: undefined }
 *   | line                  | memory                       |
 *   |-----------------------|------------------------------|
 *   | var before = a;       | before = undefined           |
 *   | var a = 5;            | a = 5                        |
 *   | return [before, a]    | [undefined, 5]               |
 *
 * Time / space complexity: O(1) — the creation phase cost is proportional to
 * the number of declarations in the scope, which is fixed per function.
 */
function varHoisting() {
  var before = a; // a is hoisted with undefined
  var a = 5;
  return [before, a]; // [undefined, 5]
}

function functionDeclarationHoisting() {
  return greet(); // works: whole function is hoisted
  function greet() {
    return 'hello';
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (complete, correct model including TDZ)
// ==========================================================================
/*
 * let/const/class ARE hoisted (the engine knows about them — that's why an
 * inner `let x` shadows an outer `x` even before its line), but they are
 * NOT initialised. The time between entering the scope and reaching the
 * declaration line is the Temporal Dead Zone. Any access -> ReferenceError.
 *
 * Proof that let IS hoisted (tdzShadowProof): the outer `x` exists, yet
 * reading `x` inside the block throws, because the block's own `x` is
 * already registered (in TDZ) and shadows the outer one.
 *
 * Function expressions: `var hi = function(){}` — only the VAR is hoisted
 * (undefined). Calling undefined() -> TypeError "hi is not a function".
 * With `const hi = () => {}` -> ReferenceError (TDZ).
 *
 * Dry run of functionExpressionWithVar:
 *   Creation: { hi: undefined }
 *   hi()  -> undefined() -> TypeError
 *
 * Why this design is good: TDZ catches "use before declare" bugs early
 * instead of silently giving undefined.
 *
 * Time / space: O(1).
 */
function captureError(fn) {
  try {
    return fn();
  } catch (e) {
    return e.constructor.name;
  }
}

function letTDZ() {
  return captureError(() => {
    const v = b; // TDZ
    let b = 5;
    return v;
  }); // 'ReferenceError'
}

function tdzShadowProof() {
  let x = 'outer';
  return captureError(() => {
    {
      const read = x; // inner x is hoisted & in TDZ -> ReferenceError
      let x = 'inner';
      return read + x;
    }
  });
}

function functionExpressionWithVar() {
  return captureError(() => {
    hi(); // hi is undefined here
    var hi = function () {
      return 'hi';
    };
  }); // 'TypeError'
}

function arrowWithConst() {
  return captureError(() => {
    hey(); // TDZ
    const hey = () => 'hey';
  }); // 'ReferenceError'
}

function typeofInTDZ() {
  // typeof is "safe" for undeclared variables, but NOT for TDZ ones
  const undeclared = typeof someNeverDeclaredVariable; // 'undefined'
  const tdz = captureError(() => {
    const t = typeof z;
    let z = 1;
    return t;
  }); // 'ReferenceError'
  return [undeclared, tdz];
}

function classHoisting() {
  return captureError(() => {
    new Person(); // TDZ
    class Person {}
  }); // 'ReferenceError'
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS (trickier output questions)
// ==========================================================================
/*
 * (a) Function and var with the same name:
 *     In the creation phase, function declarations win over var
 *     declarations (var without a value doesn't overwrite). But the
 *     ASSIGNMENT `var foo = 1` runs in the execution phase and DOES overwrite.
 */
function functionVsVarSameName() {
  const first = typeof foo; // 'function'
  var foo = 1;
  function foo() {}
  const second = typeof foo; // 'number'
  return [first, second];
}

/*
 * (b) Local hoisting shadows the global:
 *     var name = 'global';
 *     function f() { console.log(name); var name = 'local'; }
 *     f(); // undefined  (NOT 'global') — local `name` is hoisted
 */
var shadowName = 'global';
function localHoistShadowsGlobal() {
  const seen = shadowName; // local var is hoisted -> undefined
  var shadowName = 'local';
  return seen;
}

/*
 * (c) Two function declarations with the same name: the LAST one wins,
 *     because both are processed in the creation phase in order.
 */
function lastDeclarationWins() {
  return calc();
  function calc() {
    return 1;
  }
  // eslint-disable-next-line no-func-assign, no-redeclare
  function calc() {
    return 2;
  }
}

/*
 * (d) Default parameters have their own TDZ:
 *     function f(a = b, b = 1) {}  f()  -> ReferenceError (b not yet initialised)
 */
function defaultParamTDZ() {
  function f(a = b, b = 1) {
    return [a, b];
  }
  return [captureError(() => f()), f(5)]; // ['ReferenceError', [5, 1]]
}

/*
 * (e) Classic interview combo:
 *     var x = 1;
 *     function test() { if (false) { var x = 2; } return x; }
 *     -> undefined. The `var x` inside the never-run if-block is STILL
 *        hoisted to the top of test().
 */
var comboX = 1;
function hoistInsideDeadIf() {
  if (false) {
    // eslint-disable-next-line no-unreachable
    var comboX = 2;
  }
  return comboX; // undefined
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Explain with the two-phase model + the memory table. Say clearly:
 *   "let/const ARE hoisted but not initialised (TDZ)". That single sentence
 *   is what interviewers are looking for. Then walk through one var example
 *   and one function-expression example.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Are arrow functions hoisted?
 *     Only the variable holding them is. With const/let -> TDZ error; with
 *     var -> TypeError "is not a function".
 * Q2: Why does TDZ exist?
 *     To catch bugs (using a variable before it has a value) and to make
 *     const meaningful (a const should never be observed as undefined).
 * Q3: Is `typeof` always safe?
 *     Safe for undeclared names, NOT for variables in TDZ.
 * Q4: Are function declarations inside blocks hoisted?
 *     In strict mode they are block-scoped. In sloppy mode behaviour is
 *     legacy/quirky — avoid declaring functions in blocks; use const fn = ...
 * Q5: What is an execution context?
 *     The environment where code runs: it holds the variable environment,
 *     the lexical environment (scope chain) and `this`. A new one is created
 *     for each function call; global one at program start.
 * Q6: Does hoisting move code?
 *     No. It's a mental model for the creation phase.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Saying "let and const are not hoisted" — they are; they're in TDZ.
 * 2. Expecting `var f = function(){}` to be callable earlier (TypeError).
 * 3. Forgetting a local var shadows the global for the WHOLE function,
 *    even lines above its declaration (example b).
 * 4. Thinking a var inside `if (false)` is never created (example e).
 * 5. Confusing ReferenceError (TDZ/undeclared) with TypeError (calling
 *    undefined).
 * 6. Assuming `typeof x` never throws.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

check('var hoisting gives undefined', varHoisting(), [undefined, 5]);
check('function declaration hoisted', functionDeclarationHoisting(), 'hello');
check('let in TDZ', letTDZ(), 'ReferenceError');
check('TDZ shadows outer variable', tdzShadowProof(), 'ReferenceError');
check('var function expression', functionExpressionWithVar(), 'TypeError');
check('const arrow function', arrowWithConst(), 'ReferenceError');
check('typeof: undeclared vs TDZ', typeofInTDZ(), ['undefined', 'ReferenceError']);
check('class in TDZ', classHoisting(), 'ReferenceError');
check('function vs var same name', functionVsVarSameName(), ['function', 'number']);
check('local hoist shadows global', localHoistShadowsGlobal(), undefined);
check('last function declaration wins', lastDeclarationWins(), 2);
check('default param TDZ', defaultParamTDZ(), ['ReferenceError', [5, 1]]);
check('var inside dead if is hoisted', hoistInsideDeadIf(), undefined);
