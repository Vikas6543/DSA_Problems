/**
 * ==========================================================================
 * Closures, Scope, this & Currying | Q07: Arrow Functions vs Regular Functions
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    "What are the differences between arrow functions and regular
 *    functions? When would you NOT use an arrow function?"
 *    Demonstrate each difference with running code.
 *
 *    Expected key differences:
 *      1. `this`        — arrow: lexical (from outside); regular: depends on call.
 *      2. `arguments`   — arrow: none (uses outer one); regular: has its own.
 *      3. `new`         — arrow: TypeError (not a constructor); regular: OK.
 *      4. `prototype`   — arrow: none; regular: has .prototype.
 *      5. call/apply/bind can't change an arrow's `this`.
 *      6. Hoisting      — function declarations are hoisted fully; arrow
 *                         functions are values in const/let (TDZ).
 *      7. Syntax        — implicit return, object literal needs ( ).
 *      8. No duplicate param names, can't be generators (no yield),
 *         no own `super` / `new.target`.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: it's not about syntax. The interviewer
 *      wants the BEHAVIOURAL differences, mostly `this`.
 *    - Identifying the expected output: a list of differences + when to use each.
 *    - Thinking about a solution: group the answer: (1) this, (2) arguments,
 *      (3) constructor/prototype, (4) hoisting, (5) syntax. Give one tiny
 *      example per point. Finish with "when to use which".
 *    - Edge cases: arrow as object method, arrow in class fields, arrow as
 *      event handler needing `this` = element, returning an object literal.
 *
 *    INTERNALS
 *      Regular functions have [[ThisMode]] = strict/global and get a
 *      [[Construct]] internal method -> can be called with `new`. Arrow
 *      functions have [[ThisMode]] = lexical and NO [[Construct]]. When an
 *      arrow body uses `this`/`arguments`, the engine resolves them through
 *      the scope chain like ordinary variables.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE ("just a shorter syntax" — the naive answer)
// ==========================================================================
/*
 * Naive belief: arrow = shorter function. Converting every function to an
 * arrow "for style" breaks code. Dry run of the classic break:
 *
 *   counter.inc()  (regular method) -> this = counter -> count 1
 *   counterArrow.inc() (arrow method) -> this = module scope ({} in CJS)
 *                                      -> this.count is NaN, counter untouched
 *
 * Complexity: not applicable — concept question.
 */
const counter = { count: 0, inc() { this.count++; return this.count; } };
const counterArrow = { count: 0, inc: () => { /* this !== counterArrow */ return this === counterArrow; } };

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (the correct, complete comparison with code)
// ==========================================================================

// (1) this — lexical vs dynamic
function makeTeam() {
  return {
    name: 'Frontend',
    members: ['A', 'B'],
    listRegular() {
      // inner regular callback: plain call -> this undefined (strict modules) / globalThis (sloppy)
      return this.members.map(function (m) { return `${m}:${this && this.name}`; });
    },
    listArrow() {
      // arrow callback: takes this from listArrow -> the team object
      return this.members.map((m) => `${m}:${this.name}`);
    },
  };
}

// (2) arguments
function regularArgs() { return arguments.length; }
function outerWithArrow() {
  const inner = () => arguments.length; // arguments of outerWithArrow!
  return inner(99); // 99 is ignored by `arguments` lookup
}
const arrowRest = (...args) => args.length; // the arrow way: rest params

// (3) new + prototype
function RegularCtor(x) { this.x = x; }
const ArrowCtor = (x) => ({ x });

// (4) hoisting
function hoistingDemo() {
  const before = typeof declared; // function declarations are hoisted completely
  let arrowError = null;
  try { notYet(); } catch (e) { arrowError = e.name; } // TDZ for const
  function declared() {}
  const notYet = () => 1;
  return [before, arrowError];
}

// (5) syntax: implicit return of object literal
const wrongObj = () => { id: 1 };       // block with a label "id", returns undefined
const rightObj = () => ({ id: 1 });     // parentheses -> object literal

// (6) call/apply/bind can't change arrow this
const arrowThis = () => this;
const regularThis = function () { return this; };

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS (when to use which)
// ==========================================================================
/*
 * USE ARROW FUNCTIONS FOR:
 *   - Callbacks inside methods (map/filter/then/setTimeout) that need the
 *     outer `this`.
 *   - Short pure helpers: const double = (x) => x * 2.
 *   - React function components & hooks callbacks.
 *   - Class field handlers: handleClick = () => {...} (auto-bound).
 *
 * USE REGULAR FUNCTIONS FOR:
 *   - Object methods that use `this`.
 *   - Constructors / prototype methods.
 *   - DOM event handlers that need `this === event.currentTarget`.
 *   - Generators (function*).
 *   - When you need `arguments` or hoisting (utility declared at bottom).
 *
 * Alternative to arrow for lexical this (pre-ES6): `const self = this` or
 * `.bind(this)`. Example below.
 */
function oldSchoolTeam() {
  const team = {
    name: 'Old',
    members: ['X'],
    list() {
      return this.members.map(function (m) { return `${m}:${this.name}`; }.bind(this));
    },
  };
  return team.list();
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Lead with `this` (most important), then arguments, new/prototype,
 *   hoisting, syntax. End with the "don't use arrows as object methods /
 *   constructors / DOM handlers needing this" rule.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Can you use `bind` on an arrow function?
 *     A: You can call it (it returns a new function and can pre-fill
 *        arguments) but the `this` argument is ignored.
 * Q2. Is an arrow function anonymous?
 *     A: It has no name syntax, but `const f = () => {}` infers f.name === 'f'.
 * Q3. Why are class-field arrow methods popular in React class components?
 *     A: They are created per instance with lexical `this` = instance, so
 *        `onClick={this.handleClick}` works without binding in the constructor.
 *        Cost: one function per instance, not on the prototype (can't be
 *        overridden via super easily).
 * Q4. Do arrow functions have `super` and `new.target`?
 *     A: No own ones — they use the enclosing function's.
 * Q5. Output:  const obj = { v: 1, get: () => this.v }; obj.get()
 *     A: undefined (in browsers: window.v; in Node CJS: module.exports.v).
 * Q6. Are arrow functions faster?
 *     A: Not meaningfully. Choose based on semantics, not speed.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Arrow as object method:  { n: 1, get: () => this.n }  -> undefined.
 * 2. Arrow on prototype:  Person.prototype.say = () => this.name  -> broken.
 * 3. Returning an object without parentheses: () => { a: 1 } returns undefined.
 * 4. `new` on an arrow -> TypeError: ... is not a constructor.
 * 5. Using `arguments` inside an arrow expecting its own arguments.
 * 6. addEventListener('click', () => this.classList.toggle('x')) — `this` is
 *    not the element; use event.currentTarget or a regular function.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

console.log('--- Approach 1: "just shorter syntax" breaks ---');
check('regular method updates object', counter.inc(), 1);
check('arrow method: this is not the object', counterArrow.inc(), false);

console.log('--- Approach 2: differences ---');
const team = makeTeam();
check('(1) regular callback loses this', team.listRegular().map((s) => s.split(':')[0]), ['A', 'B']);
check('(1) regular callback name is not team name', team.listRegular()[0] === 'A:Frontend', false);
check('(1) arrow callback keeps this', team.listArrow(), ['A:Frontend', 'B:Frontend']);
check('(2) regular has arguments', regularArgs(1, 2, 3), 3);
check('(2) arrow uses OUTER arguments', outerWithArrow('a', 'b'), 2);
check('(2) arrow uses rest params instead', arrowRest(1, 2, 3, 4), 4);
check('(3) new on regular', new RegularCtor(5).x, 5);
let newErr = null;
try { new ArrowCtor(5); } catch (e) { newErr = e.name; }
check('(3) new on arrow throws', newErr, 'TypeError');
check('(3) prototype property', [typeof RegularCtor.prototype, ArrowCtor.prototype], ['object', undefined]);
check('(4) hoisting: declaration hoisted, const arrow in TDZ', hoistingDemo(), ['function', 'ReferenceError']);
check('(5) object literal needs ()', [wrongObj(), rightObj()], [undefined, { id: 1 }]);
const target = { t: 'target' };
check('(6) call changes regular this', regularThis.call(target), target);
check('(6) call ignored for arrow', arrowThis.call(target) === target, false);
check('(6) bind ignored for arrow', arrowThis.bind(target)() === target, false);
check('name inference for arrow', rightObj.name, 'rightObj');

console.log('--- Approach 3: old-school bind alternative ---');
check('bind(this) on callback', oldSchoolTeam(), ['X:Old']);
