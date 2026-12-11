/**
 * ==========================================================================
 * Closures, Scope, this & Currying | Q06: `this` Keyword — Binding Rules & Output Questions
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Explain how JavaScript decides the value of `this`, then predict the
 *    output of many snippets (default, implicit, explicit, new, arrow
 *    binding, "lost this", strict mode, callbacks, setTimeout, classes).
 *
 *    Example:
 *      const user = { name: 'Asha', greet() { return this.name; } };
 *      user.greet();              // 'Asha'      (implicit binding)
 *      const g = user.greet; g(); // undefined / TypeError (lost this)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: `this` is NOT where a function is written
 *      (that's lexical scope). For normal functions, `this` is decided at
 *      CALL TIME by HOW the function is called. Arrow functions are the
 *      exception: they have no own `this` and take it lexically.
 *    - Identifying the expected output: for each snippet, the printed value.
 *    - Thinking about a solution — ask these questions IN ORDER (priority):
 *        1. Is it an ARROW function?   -> `this` of the enclosing scope. Stop.
 *        2. Called with `new`?          -> the brand-new object.
 *        3. Called with call/apply/bind? -> the given object
 *                                          (bind wins over call/apply later).
 *        4. Called as obj.method()?     -> obj (the thing left of the dot,
 *                                          at the moment of the call).
 *        5. Plain call fn()?            -> undefined in strict mode,
 *                                          globalThis in sloppy mode.
 *    - Edge cases: method extracted into a variable, passed as a callback,
 *      setTimeout, nested functions inside methods, arrow functions as object
 *      methods, bind on an arrow (ignored), bind twice (first wins), `new` on
 *      a bound function (new wins), classes (always strict mode), call with
 *      null in sloppy mode (becomes globalThis).
 *
 *    INTERNALS
 *      Each execution context has a ThisBinding. On a normal call the
 *      engine computes the "thisValue" from the call expression: for
 *      `a.b()` the reference's base object `a` becomes this; for `b()` the
 *      base is undefined. In sloppy mode undefined/null are replaced by
 *      globalThis and primitives get boxed. Arrow functions have
 *      [[ThisMode]] = lexical, so no ThisBinding is created and lookup walks
 *      the scope chain like a normal variable.
 *
 *    NOTE: Node runs this .js file as CommonJS -> top-level `this` is
 *    `module.exports` ({}), not globalThis. In a browser <script> it is
 *    `window`. In ES modules it is undefined.
 */

'use strict'; // NOTE: a directive only counts at the very top of a file. Since
// comments come first it still counts (comments are not statements). So
// this whole file runs in STRICT mode, and we use helpers to show sloppy mode.

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE ("naive mental model": this = the object the
//    function was written in) — and why it fails
// ==========================================================================
/*
 * Many beginners think `this` = the object in which the function is
 * DEFINED. Counter-example: define once, call in different ways ->
 * different `this`. Dry run:
 *
 *   | call expression              | rule      | this           |
 *   |------------------------------|-----------|----------------|
 *   | user.greet()                 | implicit  | user           |
 *   | const g = user.greet; g()    | default   | undefined      |
 *   | user.greet.call(admin)       | explicit  | admin          |
 *   | other.greet = user.greet;    |           |                |
 *   |   other.greet()              | implicit  | other          |
 *
 * Complexity is not relevant for a concept question; the "cost" here is
 * correctness: the naive model predicts 'Asha' for all four — wrong 3 times.
 */
function naiveModelDemo() {
  const user = { name: 'Asha', greet() { return this ? this.name : undefined; } };
  const admin = { name: 'Admin' };
  const other = { name: 'Other', greet: user.greet };
  const g = user.greet;
  return [user.greet(), g(), user.greet.call(admin), other.greet()];
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (the correct model: 5 rules in priority order)
// ==========================================================================
/*
 * Each rule below is a tiny runnable function returning what `this` resolves to.
 */

// Rule 5: DEFAULT binding — plain call.
function defaultStrict() { return this; }                    // strict -> undefined
const defaultSloppy = new Function('return this === globalThis;'); // Function ctor code is sloppy

// Rule 4: IMPLICIT binding — obj.method()
const implicitObj = { name: 'implicit', who() { return this.name; } };

// Nested object: only the LAST object before the call matters.
const outer = { name: 'outer', inner: { name: 'inner', who() { return this.name; } } };

// Rule 3: EXPLICIT binding — call / apply / bind
function introduce(greeting, punct) { return `${greeting}, ${this.name}${punct}`; }
const asha = { name: 'Asha' };
const ravi = { name: 'Ravi' };

// Rule 2: NEW binding
function Person(name) {
  // with `new`: 1) create {} 2) link its [[Prototype]] to Person.prototype
  // 3) bind this to it 4) return it (unless an object is explicitly returned)
  this.name = name;
}

// Rule 1: ARROW — lexical this
const arrowHolder = {
  name: 'holder',
  regular() {
    const arrow = () => this.name; // takes `this` from regular()
    return arrow();
  },
  arrowMethod: () => typeof this, // `this` of module scope (module.exports in CJS)
};

/*
 * Priority check:  new > bind > implicit > default
 */
const boundToAsha = introduce.bind(asha);
function Box(v) { this.v = v; }
const BoundBox = Box.bind({ v: 'ignored' });

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS (ways to FIX "lost this")
// ==========================================================================
/*
 * Problem: passing a method as a callback loses its object.
 *   setTimeout(user.greet, 0)  -> greet is called as a plain function.
 *
 * Fix (a) bind:          setTimeout(user.greet.bind(user), 0)
 * Fix (b) wrapper arrow: setTimeout(() => user.greet(), 0)
 * Fix (c) class field arrow:  greet = () => this.name   (bound per instance)
 * Fix (d) `const self = this` (pre-ES6 pattern)
 *
 * Pros/cons: bind creates a new function (fine); wrapper arrow is the
 * clearest; class-field arrows cost one function per instance but are
 * popular in React class components.
 */
class Timer {
  constructor() { this.ticks = 0; }
  tickRegular() { return this ? ++this.ticks : 'this is undefined'; }
  tickArrow = () => ++this.ticks; // class field -> lexical this = instance
}

function selfPattern() {
  const obj = {
    n: 1,
    run() {
      const self = this;
      return [1, 2].map(function () { return self.n; });
    },
  };
  return obj.run();
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Walk the 5 rules in priority order out loud for every snippet. For
 *   fixes, prefer an arrow wrapper or bind; mention class-field arrows.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS (OUTPUT SNIPPETS)
// ==========================================================================
/*
 * Each "OQ" (output question) is executed in section 7 so you can verify.
 *
 * OQ1:  const obj = { a: 10, f() { return this.a; } };
 *       const f = obj.f; f();                -> TypeError in strict
 *                                               (this undefined), undefined
 *                                               in sloppy browser (window.a)
 * OQ2:  const obj = { a: 10, f: () => this.a };  obj.f()
 *                                            -> undefined (arrow -> module this)
 * OQ3:  const obj = { a: 1, f() { return [1].map(function () { return this; }); } }
 *                                            -> [undefined] (callback is a plain call)
 *       ...map(function(){...}, obj)          -> [obj]  (thisArg parameter)
 * OQ4:  fn.bind(a).bind(b)()                 -> this = a (bind is permanent)
 * OQ5:  arrowFn.call({x: 1})                 -> call is ignored for arrows
 * OQ6:  new (fn.bind(obj))()                 -> new wins; this = new object
 * OQ7:  (obj.f)()                            -> obj  (parentheses keep the reference)
 *       (0, obj.f)()                         -> undefined (comma operator returns
 *                                               the bare function value)
 *       (obj.f = obj.f)()                    -> undefined (assignment returns value)
 * OQ8:  constructor returning an object      -> that object, not `this`
 * OQ9:  function called with call(null) in sloppy mode -> globalThis;
 *       in strict mode -> null
 * OQ10: setTimeout(obj.method, 0)            -> this is NOT obj (in Node it's
 *                                               the Timeout object; in browsers window)
 * OQ11: getter / prototype method            -> this = the object through which
 *                                               it was accessed (child, not proto)
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using arrow functions as object methods expecting `this` = the object.
 * 2. Passing `this.handleClick` as a callback without binding (React classes).
 * 3. Expecting bind on an arrow function to change its `this`.
 * 4. Expecting nested regular functions inside a method to inherit `this`.
 * 5. Thinking `this` refers to the function itself or its lexical scope.
 * 6. Forgetting classes and ES modules are ALWAYS strict -> default `this`
 *    is undefined, not window.
 * 7. Calling bind twice and expecting the second to win.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}
function errName(fn) { try { fn(); return 'no error'; } catch (e) { return e.name; } }

console.log('--- Approach 1: naive model fails ---');
check('same function, 4 call styles', naiveModelDemo(), ['Asha', undefined, 'Admin', 'Other']);

console.log('--- Approach 2: the 5 rules ---');
check('default binding (strict) -> undefined', defaultStrict(), undefined);
check('default binding (sloppy) -> globalThis', defaultSloppy(), true);
check('implicit binding', implicitObj.who(), 'implicit');
check('nested object: nearest object wins', outer.inner.who(), 'inner');
check('call', introduce.call(asha, 'Hi', '!'), 'Hi, Asha!');
check('apply (args as array)', introduce.apply(ravi, ['Hello', '.']), 'Hello, Ravi.');
check('bind returns new function', boundToAsha('Hey', '?'), 'Hey, Asha?');
check('bind beats call', boundToAsha.call(ravi, 'Yo', ''), 'Yo, Asha');
check('new binding', new Person('Neha').name, 'Neha');
check('new beats bind (OQ6)', new BoundBox('real').v, 'real');
check('arrow uses enclosing this', arrowHolder.regular(), 'holder');
check('arrow as method -> module this (object in CJS)', arrowHolder.arrowMethod(), 'object');

console.log('--- Approach 3: fixing lost this ---');
const t = new Timer();
const detachedRegular = t.tickRegular;
check('detached class method -> this undefined', detachedRegular(), 'this is undefined');
const detachedArrow = t.tickArrow;
check('class field arrow keeps this', [detachedArrow(), detachedArrow()], [1, 2]);
check('bind fix', t.tickRegular.bind(t)(), 3);
check('self = this pattern', selfPattern(), [1, 1]);

console.log('--- Section 5: output questions ---');
const oq1 = { a: 10, f() { return this.a; } };
const f1 = oq1.f;
check('OQ1 extracted method throws in strict', errName(() => f1()), 'TypeError');

const oq2 = { a: 10, f: () => (this === undefined ? 'undefined this' : this.a) };
check('OQ2 arrow method', oq2.f(), undefined);

const oq3 = {
  a: 1,
  plain() { return [1].map(function () { return this; }); },
  withThisArg() { return [1].map(function () { return this.a; }, this); },
  withArrow() { return [1].map(() => this.a); },
};
check('OQ3 callback plain function', oq3.plain(), [undefined]);
check('OQ3 map thisArg', oq3.withThisArg(), [1]);
check('OQ3 arrow callback', oq3.withArrow(), [1]);

function whoName() { return this.name; }
check('OQ4 bind twice -> first wins', whoName.bind(asha).bind(ravi)(), 'Asha');

const arrowWho = () => (this && this.name) || 'no name';
check('OQ5 call ignored for arrow', arrowWho.call(asha), 'no name');

const oq7 = { name: 'seven', f() { return this ? this.name : 'undefined'; } };
check('OQ7 (obj.f)()', (oq7.f)(), 'seven');
check('OQ7 (0, obj.f)()', (0, oq7.f)(), 'undefined');
check('OQ7 (obj.f = obj.f)()', (oq7.f = oq7.f)(), 'undefined');

function Weird() { this.a = 1; return { b: 2 }; }
function Weird2() { this.a = 1; return 42; } // primitive return ignored
check('OQ8 constructor returns object', new Weird(), { b: 2 });
check('OQ8 constructor returns primitive -> ignored', new Weird2(), { a: 1 });

const sloppyCallNull = new Function('return this === globalThis;');
function strictCallNull() { return this; }
check('OQ9 sloppy call(null) -> globalThis', sloppyCallNull.call(null), true);
check('OQ9 strict call(null) -> null', strictCallNull.call(null), null);

const proto = { get desc() { return `I am ${this.name}`; }, hello() { return this.name; } };
const child = Object.create(proto);
child.name = 'child';
check('OQ11 getter on prototype uses child', child.desc, 'I am child');
check('OQ11 proto method uses child', child.hello(), 'child');

const oq10 = { name: 'timer-obj', method() { return this === oq10; } };
setTimeout(function () {
  check('OQ10 setTimeout(obj.method) loses obj', oq10.method.call(this), false);
}, 0);
setTimeout(() => check('OQ10 fix with arrow wrapper', oq10.method(), true), 0);
