/**
 * ==========================================================================
 * Prototypes & Classes | Q04: Implement the `new` Operator
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write myNew(Constructor, ...args) that behaves like `new Constructor(...args)`.
 *
 *      function Person(name) { this.name = name; }
 *      Person.prototype.hi = function () { return "Hi " + this.name; };
 *
 *      const p = myNew(Person, "Asha");
 *      p.name                 -> "Asha"
 *      p.hi()                 -> "Hi Asha"
 *      p instanceof Person    -> true
 *
 *    And the special return rule:
 *      function F() { this.a = 1; return { b: 2 }; }  myNew(F) -> { b: 2 }
 *      function G() { this.a = 1; return 42; }        myNew(G) -> { a: 1 }
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: list what `new` does, then code each step:
 *        1. Create a brand-new empty object.
 *        2. Set its [[Prototype]] to Constructor.prototype
 *           (if that's not an object, use Object.prototype).
 *        3. Call Constructor with `this` = the new object and the args.
 *        4. If the call returned an OBJECT (or function), return that;
 *           otherwise return the new object.
 *    - Identifying the expected output: an object, linked correctly.
 *    - Thinking about a solution: Object.create(Constructor.prototype) does
 *      steps 1+2. Function.prototype.apply does step 3. A type check does 4.
 *    - Edge cases to consider: constructor returns null (null is "object"
 *      by typeof but must be IGNORED), returns a function (counts as an
 *      object), Constructor is not a function / is an arrow function (no
 *      prototype -> should throw like real new), class constructors cannot
 *      be called via apply (they REQUIRE new) — explain the limitation and
 *      the Reflect.construct alternative.
 */

// ==========================================================================
// 2. APPROACH 1 — NAIVE IMPLEMENTATION
// ==========================================================================
/*
 * Logic: create {}, set __proto__, call, return the object.
 *
 * Dry run myNewNaive(Person, "Asha"):
 *   obj = {}
 *   obj.__proto__ = Person.prototype
 *   Person.apply(obj, ["Asha"]) -> obj.name = "Asha"
 *   return obj
 *
 * What's wrong:
 *   - Ignores the constructor's return value (F above returns {b:2}).
 *   - Uses __proto__ (legacy) and mutates the prototype after creation
 *     (slower than creating with the right prototype).
 *   - No validation: arrow functions silently "work".
 *
 * Time: O(1) + the constructor's own work. Space: O(1) extra.
 */
function myNewNaive(Constructor, ...args) {
  const obj = {};
  obj.__proto__ = Constructor.prototype;
  Constructor.apply(obj, args);
  return obj;
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT IMPLEMENTATION
// ==========================================================================
/*
 * Code explanation:
 *   - Validate: must be a function with a `prototype` property (arrow
 *     functions and methods don't have one -> real `new` throws TypeError).
 *   - proto: Constructor.prototype if it's an object, else Object.prototype
 *     (spec behaviour when someone sets F.prototype = 5).
 *   - Object.create(proto): new object already linked (steps 1+2).
 *   - result = Constructor.apply(obj, args) (step 3).
 *   - Return result if it's a non-null object or a function, else obj (4).
 *
 * Dry run myNew(F) where F returns { b: 2 }:
 *   obj = Object.create(F.prototype)
 *   result = F.apply(obj) -> obj.a = 1, returns {b:2}
 *   result is a non-null object -> return {b:2}   (obj is thrown away)
 *
 * Dry run myNew(G) where G returns 42:
 *   result = 42 -> primitive -> return obj ({a:1})
 *
 * Time: O(1) overhead. Space: O(1) overhead.
 */
function myNew(Constructor, ...args) {
  if (typeof Constructor !== 'function' || !Object.hasOwn(Constructor, 'prototype')) {
    throw new TypeError(`${String(Constructor && Constructor.name) || 'value'} is not a constructor`);
  }
  const proto = Constructor.prototype;
  const obj = Object.create(proto !== null && typeof proto === 'object' ? proto : Object.prototype);
  const result = Constructor.apply(obj, args);
  const isObjectLike = (result !== null && typeof result === 'object') || typeof result === 'function';
  return isObjectLike ? result : obj;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Reflect.construct(Constructor, args) — the built-in "new as a
 *     function". It's the ONLY way to construct ES6 classes dynamically
 *     (class constructors throw when called with apply/call). It also
 *     supports a third arg newTarget (for subclassing tricks).
 *     Pros: 100% spec behaviour. Cons: it IS new, so it doesn't show you
 *     understand the steps (interviewers want myNew written by hand).
 */
function myNewReflect(Constructor, ...args) {
  return Reflect.construct(Constructor, args);
}

/*
 * (b) Object.setPrototypeOf version (instead of Object.create).
 *     Works, but changing the prototype of an existing object is slower in
 *     engines; Object.create is preferred.
 */
function myNewSetProto(Constructor, ...args) {
  const obj = Object.setPrototypeOf({}, Constructor.prototype);
  const result = Constructor.apply(obj, args);
  return (result !== null && typeof result === 'object') || typeof result === 'function' ? result : obj;
}

/*
 * Why can't myNew support `class`? Class constructors have an internal
 * [[ConstructorKind]] check: calling them without `new` (apply does a normal
 * call) throws "Class constructor X cannot be invoked without 'new'". Also
 * `new.target` would be undefined inside a function called via apply.
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Approach 2. Recite the 4 steps first, then code them line by line. Be
 *   sure to handle the "returns an object" rule and the null case. Mention
 *   Reflect.construct for classes.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. What is new.target? -> inside a function, the constructor `new` was
 *     applied to (undefined for normal calls). myNew can't set it; only
 *     Reflect.construct can.
 * Q2. Why return the constructor's object result? -> lets constructors act as
 *     factories / singletons / return proxies.
 * Q3. What happens with `new` on an arrow function? -> TypeError: arrow
 *     functions have no [[Construct]] and no prototype.
 * Q4. What's the difference between Object.create(P) and new P()?
 *     -> Object.create only links the prototype; new also RUNS the
 *        constructor.
 * Q5. Implement a singleton with constructor return:
 *       function Single() { if (Single.inst) return Single.inst; Single.inst = this; }
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Ignoring the return value of the constructor.
 * 2. `typeof result === "object"` alone -> returns null when constructor
 *    returns null; real `new` ignores null and returns the new object.
 * 3. Forgetting functions count as objects for the return rule.
 * 4. Passing args incorrectly: Constructor.call(obj, args) passes ONE array
 *    argument; use apply(obj, args) or call(obj, ...args).
 * 5. Setting obj.prototype = Constructor.prototype (creates a normal
 *    property called "prototype", NOT the [[Prototype]] link).
 */

// ==========================================================================
// 7. RUN & TEST   (node 04-implement-new-operator.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

function Person(name, age) {
  this.name = name;
  this.age = age;
}
Person.prototype.hi = function () {
  return 'Hi ' + this.name;
};
function ReturnsObject() {
  this.a = 1;
  return { b: 2 };
}
function ReturnsPrimitive() {
  this.a = 1;
  return 42;
}
function ReturnsNull() {
  this.a = 1;
  return null;
}
function ReturnsFunction() {
  this.a = 1;
  return function inner() {};
}

for (const [label, impl] of [
  ['naive', myNewNaive],
  ['myNew', myNew],
  ['setProto', myNewSetProto],
  ['Reflect', myNewReflect],
]) {
  const p = impl(Person, 'Asha', 30);
  check(`${label}: fields`, [p.name, p.age], ['Asha', 30]);
  check(`${label}: prototype method`, p.hi(), 'Hi Asha');
  check(`${label}: instanceof`, p instanceof Person, true);
}

check('naive BUG: ignores returned object', myNewNaive(ReturnsObject), { a: 1 });
check('myNew: returned object wins', myNew(ReturnsObject), { b: 2 });
check('myNew: primitive return ignored', myNew(ReturnsPrimitive), { a: 1 });
check('myNew: null return ignored', myNew(ReturnsNull), { a: 1 });
check('myNew: function return wins', myNew(ReturnsFunction).name, 'inner');

// Compare with real `new`
check('matches real new (object)', JSON.stringify(myNew(ReturnsObject)) === JSON.stringify(new ReturnsObject()), true);
check('matches real new (null)', JSON.stringify(myNew(ReturnsNull)) === JSON.stringify(new ReturnsNull()), true);

function WeirdProto() {
  this.ok = true;
}
WeirdProto.prototype = 5; // not an object
check('non-object prototype -> Object.prototype', Object.getPrototypeOf(myNew(WeirdProto)) === Object.prototype, true);
check('same as real new', Object.getPrototypeOf(new WeirdProto()) === Object.prototype, true);

let arrowErr = '';
try {
  myNew(() => {});
} catch (e) {
  arrowErr = e.constructor.name;
}
check('arrow function rejected', arrowErr, 'TypeError');

class Car {
  constructor(brand) {
    this.brand = brand;
  }
}
let classErr = '';
try {
  myNew(Car, 'VW');
} catch (e) {
  classErr = e.message.includes("without 'new'") ? 'needs new' : e.message;
}
check('class cannot be called via apply', classErr, 'needs new');
check('Reflect.construct works with class', myNewReflect(Car, 'VW').brand, 'VW');

function Single() {
  if (Single.inst) return Single.inst;
  Single.inst = this;
}
check('singleton via constructor return', myNew(Single) === myNew(Single), true);
