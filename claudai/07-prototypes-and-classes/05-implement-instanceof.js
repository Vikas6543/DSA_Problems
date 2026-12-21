/**
 * ==========================================================================
 * Prototypes & Classes | Q05: Implement `instanceof`
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write myInstanceOf(value, Constructor) that behaves like
 *    `value instanceof Constructor`.
 *
 *      class Animal {}  class Dog extends Animal {}
 *      const d = new Dog();
 *      myInstanceOf(d, Dog)      -> true
 *      myInstanceOf(d, Animal)   -> true   (walks up the chain)
 *      myInstanceOf(d, Object)   -> true
 *      myInstanceOf(d, Array)    -> false
 *      myInstanceOf(5, Number)   -> false  (primitives are never instances)
 *      myInstanceOf(Object.create(null), Object) -> false
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: `a instanceof F` does NOT check "who
 *      created a". It asks: "Does F.prototype appear ANYWHERE in a's
 *      prototype chain?" So it's a linked-list search:
 *          node = Object.getPrototypeOf(a)
 *          while node: if node === F.prototype -> true; node = next
 *          -> false
 *    - Identifying the expected output: boolean (or a TypeError when the
 *      right side is not callable, like the real operator).
 *    - Thinking about a solution: the loop above is the whole answer. Then
 *      polish: primitives -> false, validate the right-hand side, mention
 *      Symbol.hasInstance (which lets a class override instanceof) and
 *      bound functions.
 *    - Edge cases to consider: primitives (5, 'a', null, undefined),
 *      Object.create(null) (chain ends immediately), functions as the left
 *      side (functions ARE objects), right side not a function (TypeError),
 *      right side's prototype not an object (TypeError), prototype changed
 *      after creation, cross-realm objects (iframes) -> false.
 */

// ==========================================================================
// 2. APPROACH 1 — NAIVE IMPLEMENTATION
// ==========================================================================
/*
 * Logic (first attempt): compare the object's constructor property.
 *     return value.constructor === Constructor;
 *
 * What's wrong:
 *   - Doesn't walk the chain: a Dog is not reported as an Animal.
 *   - `constructor` is just a normal, writable property — it can be
 *     missing (Object.create(null)), overwritten, or wrong after someone
 *     replaces F.prototype = {...} without restoring constructor.
 *   - Primitives: (5).constructor === Number is true, but
 *     5 instanceof Number is false.
 *   - Crashes on null/undefined.
 *
 * Dry run myInstanceOfNaive(new Dog(), Animal):
 *   dog.constructor -> Dog (found on Dog.prototype)
 *   Dog === Animal -> false   (real instanceof: true)
 *
 * Time: O(1). Space: O(1). Fast, but wrong.
 */
function myInstanceOfNaive(value, Constructor) {
  if (value === null || value === undefined) return false;
  return value.constructor === Constructor;
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT IMPLEMENTATION (walk the prototype chain)
// ==========================================================================
/*
 * Spec steps (OrdinaryHasInstance), simplified:
 *   1. If Constructor is not callable -> TypeError.
 *   2. If value is not an object (primitive) -> false.
 *   3. proto = Constructor.prototype; if it's not an object -> TypeError.
 *   4. Walk: node = getPrototypeOf(value); repeat:
 *        node === null  -> false   (end of chain)
 *        node === proto -> true
 *        node = getPrototypeOf(node)
 *
 * Code explanation:
 *   - "is an object" means typeof 'object' (not null) OR typeof 'function'.
 *   - Object.getPrototypeOf is the safe way to read [[Prototype]]
 *     (__proto__ is legacy and missing on Object.create(null) objects).
 *
 * Dry run myInstanceOf(dog, Animal):
 *   proto = Animal.prototype
 *   | step | node              | === Animal.prototype? |
 *   |------|-------------------|-----------------------|
 *   | 1    | Dog.prototype     | no                    |
 *   | 2    | Animal.prototype  | YES -> true           |
 *
 * Dry run myInstanceOf(dog, Array):
 *   Dog.prototype -> Animal.prototype -> Object.prototype -> null -> false
 *
 * Time: O(h) where h = depth of the prototype chain (usually < 5).
 * Space: O(1) — just one pointer moving up the chain.
 */
function isObjectLike(v) {
  return (typeof v === 'object' && v !== null) || typeof v === 'function';
}

function myInstanceOf(value, Constructor) {
  if (typeof Constructor !== 'function') {
    throw new TypeError("Right-hand side of 'instanceof' is not callable");
  }
  if (!isObjectLike(value)) return false;

  const proto = Constructor.prototype;
  if (!isObjectLike(proto)) {
    throw new TypeError("Function has non-object prototype in instanceof check");
  }

  let node = Object.getPrototypeOf(value);
  while (node !== null) {
    if (node === proto) return true;
    node = Object.getPrototypeOf(node);
  }
  return false;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Recursive version — the chain is a linked list, recursion reads nicely.
 *     Pros: short. Cons: recursion for something a loop does fine.
 */
function myInstanceOfRecursive(value, Constructor) {
  if (!isObjectLike(value)) return false;
  const next = Object.getPrototypeOf(value);
  if (next === null) return false;
  if (next === Constructor.prototype) return true;
  return myInstanceOfRecursive(next, Constructor);
}

/*
 * (b) Using isPrototypeOf — the built-in that does exactly this walk:
 *       Constructor.prototype.isPrototypeOf(value)
 *     Pros: one line, no TypeError on weird inputs.
 *     Cons: interviewers want the loop; also doesn't respect Symbol.hasInstance.
 */
function myInstanceOfIsPrototypeOf(value, Constructor) {
  return Object.prototype.isPrototypeOf.call(Constructor.prototype, value);
}

/*
 * (c) Full spec version: honour Symbol.hasInstance and bound functions.
 *     The real `x instanceof F` first checks F[Symbol.hasInstance]; if it
 *     exists, it calls it and converts the result to boolean. Every function
 *     inherits Function.prototype[Symbol.hasInstance], which does the
 *     ordinary chain walk. Classes can override it with `static [Symbol.hasInstance]`.
 *     Bound functions have no `prototype`; instanceof uses the TARGET function.
 *     We can't read a bound function's target from JS, so this version
 *     defers to the built-in default (via Function.prototype[Symbol.hasInstance])
 *     only for that case.
 */
function myInstanceOfSpec(value, Constructor) {
  if (!isObjectLike(Constructor)) {
    throw new TypeError("Right-hand side of 'instanceof' is not an object");
  }
  const custom = Constructor[Symbol.hasInstance];
  const defaultHasInstance = Function.prototype[Symbol.hasInstance];
  if (custom !== undefined && custom !== defaultHasInstance) {
    return Boolean(custom.call(Constructor, value));
  }
  if (typeof Constructor !== 'function') {
    throw new TypeError("Right-hand side of 'instanceof' is not callable");
  }
  if (!Object.hasOwn(Constructor, 'prototype')) {
    // bound functions (and arrow functions): use the engine's default
    return defaultHasInstance.call(Constructor, value);
  }
  return myInstanceOf(value, Constructor);
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Approach 2. Say the one-sentence definition first ("is
 *   Constructor.prototype somewhere in value's prototype chain?"), write the
 *   while loop, then add: primitives -> false, TypeError for non-callables,
 *   and mention Symbol.hasInstance as the "bonus".
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why is `5 instanceof Number` false but `new Number(5) instanceof
 *     Number` true? Primitives have no prototype chain of their own; only the
 *     wrapper OBJECT does. Auto-boxing happens for property access, not
 *     for instanceof.
 * Q2. Why can `[] instanceof Array` be false? Arrays from another realm
 *     (iframe, vm context) have a different Array.prototype. Use
 *     Array.isArray — it works across realms.
 * Q3. How can instanceof be "lied to"? Object.setPrototypeOf(obj,
 *     X.prototype), or a static [Symbol.hasInstance] on the class.
 * Q4. instanceof vs typeof? typeof gives the primitive type tag; instanceof
 *     checks the prototype chain. typeof [] === 'object' while
 *     [] instanceof Array === true.
 * Q5. If I reassign F.prototype after creating obj, is obj instanceof F?
 *     No — obj still points at the OLD prototype object.
 * Q6. Is every object instanceof Object? Almost — not Object.create(null)
 *     objects (their chain is empty).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Comparing value.constructor (see approach 1) — doesn't walk the chain.
 * 2. Comparing against the Constructor itself instead of
 *    Constructor.prototype:   if (node === Constructor) ...  // always false
 * 3. Starting the walk at `value` instead of getPrototypeOf(value):
 *    myInstanceOf(Animal.prototype, Animal) would wrongly return true.
 * 4. Using value.__proto__: undefined for Object.create(null) objects, so
 *    the loop condition breaks in confusing ways.
 * 5. Not returning false for primitives — Object.getPrototypeOf(5) returns
 *    Number.prototype (it boxes), so the loop would say true.
 * 6. Forgetting that functions are objects: (function () {}) instanceof
 *    Function is true and Object is true.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

class Animal {}
class Dog extends Animal {}
function Legacy() {}
const dog = new Dog();
const bare = Object.create(null);
const legacy = new Legacy();

const cases = [
  ['dog, Dog', dog, Dog],
  ['dog, Animal', dog, Animal],
  ['dog, Object', dog, Object],
  ['dog, Array', dog, Array],
  ['[], Array', [], Array],
  ['[], Object', [], Object],
  ['5, Number', 5, Number],
  ['"a", String', 'a', String],
  ['new Number(5), Number', new Number(5), Number],
  ['null, Object', null, Object],
  ['undefined, Object', undefined, Object],
  ['Object.create(null), Object', bare, Object],
  ['legacy, Legacy', legacy, Legacy],
  ['fn, Function', function () {}, Function],
  ['fn, Object', () => {}, Object],
  ['Animal.prototype, Animal', Animal.prototype, Animal],
  ['new Date(), Date', new Date(), Date],
];

for (const [label, value, C] of cases) {
  const native = value instanceof C;
  check(`myInstanceOf(${label}) === native (${native})`, myInstanceOf(value, C), native);
  check(`recursive(${label})`, myInstanceOfRecursive(value, C), native);
  check(`isPrototypeOf(${label})`, myInstanceOfIsPrototypeOf(value, C), native);
  check(`spec(${label})`, myInstanceOfSpec(value, C), native);
}

check('naive BUG: dog not seen as Animal', myInstanceOfNaive(dog, Animal), false);
check('naive BUG: primitive 5 seen as Number', myInstanceOfNaive(5, Number), true);

function errorName(fn) {
  try {
    fn();
    return 'no error';
  } catch (e) {
    return e.constructor.name;
  }
}
check('non-callable right side throws TypeError', errorName(() => myInstanceOf({}, {})), 'TypeError');
check('native also throws TypeError', errorName(() => ({}) instanceof {}), 'TypeError');
function WeirdProto() {}
WeirdProto.prototype = 5;
check('non-object prototype throws', errorName(() => myInstanceOf({}, WeirdProto)), 'TypeError');
check('native also throws for non-object prototype', errorName(() => ({}) instanceof WeirdProto), 'TypeError');

// Prototype reassigned after creation
function Car() {}
const oldCar = new Car();
Car.prototype = {};
check('reassigned prototype: old instance is no longer instanceof', myInstanceOf(oldCar, Car), oldCar instanceof Car);

// Lying with setPrototypeOf
const fake = {};
Object.setPrototypeOf(fake, Dog.prototype);
check('setPrototypeOf makes plain object a Dog', myInstanceOf(fake, Dog), true);

// Symbol.hasInstance override
class Even {
  static [Symbol.hasInstance](n) {
    return n % 2 === 0;
  }
}
check('native respects Symbol.hasInstance', 4 instanceof Even, true);
check('spec version respects Symbol.hasInstance', myInstanceOfSpec(4, Even), true);
check('spec version: 3 is not Even', myInstanceOfSpec(3, Even), false);

// Bound functions
const BoundDog = Dog.bind(null);
check('bound constructor (native)', dog instanceof BoundDog, true);
check('bound constructor (spec version)', myInstanceOfSpec(dog, BoundDog), true);
