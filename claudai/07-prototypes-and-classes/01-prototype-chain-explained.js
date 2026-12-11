/**
 * ==========================================================================
 * Prototypes & Classes | Q01: The Prototype Chain Explained
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Explain how property lookup works in JavaScript, the difference between
 *    `__proto__` and `prototype`, and answer typical "predict the output"
 *    questions. Then write a helper getPrototypeChain(obj) that returns the
 *    list of constructor names on an object's chain, and findOwner(obj, key)
 *    that tells WHICH object in the chain actually owns a property.
 *
 *    Examples:
 *      getPrototypeChain([])        -> ["Array", "Object"]
 *      getPrototypeChain(new Dog()) -> ["Dog", "Animal", "Object"]
 *      findOwner([], "map")         -> Array.prototype
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: every object has a hidden internal slot
 *      [[Prototype]] pointing to another object (or null). When you read
 *      obj.x and obj has no OWN x, the engine follows [[Prototype]] and
 *      looks there, then that object's [[Prototype]], ... until null.
 *      That linked list is the PROTOTYPE CHAIN.
 *    - The three names people mix up:
 *        obj.__proto__              -> getter for obj's [[Prototype]]
 *                                      (legacy; prefer Object.getPrototypeOf)
 *        Fn.prototype               -> a normal property that ONLY functions
 *                                      (constructors/classes) have. It is the
 *                                      object that becomes [[Prototype]] of
 *                                      instances created with `new Fn()`.
 *        Object.getPrototypeOf(obj) -> the standard way to read [[Prototype]].
 *      Key identity: new Fn().__proto__ === Fn.prototype.
 *    - Identifying the expected output: explanations + small helpers that
 *      return arrays/objects.
 *    - Thinking about a solution: walk with Object.getPrototypeOf until null.
 *    - Edge cases to consider: Object.create(null) (no chain at all),
 *      primitives (auto-boxed: "abc".toUpperCase works via String.prototype),
 *      shadowing (own property hides the prototype one), WRITES never go up
 *      the chain (they create an own property) unless a setter exists.
 */

// ==========================================================================
// 2. APPROACH 1 — NAIVE MENTAL MODEL (and why it's wrong)
// ==========================================================================
/*
 * Naive belief: "methods are copied into each object" or "obj.prototype is
 * the object's parent". Let's test both.
 *
 *   function Person(name) { this.name = name; }
 *   Person.prototype.greet = function () { return "Hi " + this.name; };
 *   const p = new Person("Asha");
 *
 *   p.prototype                     -> undefined (instances don't have it!)
 *   p.hasOwnProperty("greet")       -> false     (not copied)
 *   p.__proto__ === Person.prototype -> true     (linked, not copied)
 *
 * Lookup of p.greet — dry run:
 *   | step | object looked at       | own "greet"? |
 *   |------|------------------------|--------------|
 *   | 1    | p                      | no           |
 *   | 2    | Person.prototype       | YES -> use   |
 *
 * Lookup of p.toString:
 *   p (no) -> Person.prototype (no) -> Object.prototype (YES)
 *
 * Lookup of p.fly:
 *   p -> Person.prototype -> Object.prototype -> null => undefined
 *
 * Time of a lookup: O(chain length) in theory; engines cache it with
 * "inline caches" so in practice it's very fast. Space: methods are stored
 * ONCE on the prototype, shared by all instances.
 */
function Person(name) {
  this.name = name;
}
Person.prototype.greet = function () {
  return 'Hi ' + this.name;
};

// Naive "chain walker" using __proto__ (works for normal objects, but
// __proto__ is a legacy getter that does not exist on Object.create(null)
// objects or anything whose chain skips Object.prototype; it also assumes
// every prototype has a `constructor`).
function getChainNaive(obj) {
  const names = [];
  let cur = obj.__proto__;
  while (cur) {
    names.push(cur.constructor.name);
    cur = cur.__proto__;
  }
  return names;
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT, PRODUCTION-QUALITY HELPERS
// ==========================================================================
/*
 * - Use Object.getPrototypeOf (standard, works for null-proto objects).
 * - Use Object.hasOwn / hasOwnProperty.call to check OWN properties safely.
 * - Read `constructor` defensively (a prototype may not have one, or it may
 *   have been overwritten).
 *
 * Dry run getPrototypeChain(new Dog()):
 *   cur = Dog.prototype     -> "Dog"
 *   cur = Animal.prototype  -> "Animal"
 *   cur = Object.prototype  -> "Object"
 *   cur = null              -> stop
 *
 * Time: O(d), d = chain depth. Space: O(d) for the result.
 */
function getPrototypeChain(obj) {
  const names = [];
  let cur = Object.getPrototypeOf(Object(obj)); // Object() boxes primitives
  while (cur !== null) {
    const ctor = Object.hasOwn(cur, 'constructor') ? cur.constructor : null;
    names.push(ctor && ctor.name ? ctor.name : '(anonymous)');
    cur = Object.getPrototypeOf(cur);
  }
  return names;
}

function findOwner(obj, key) {
  let cur = Object(obj);
  while (cur !== null) {
    if (Object.hasOwn(cur, key)) return cur;
    cur = Object.getPrototypeOf(cur);
  }
  return null;
}

class Animal {
  constructor(name) {
    this.name = name;
  }
  speak() {
    return `${this.name} makes a sound`;
  }
}
class Dog extends Animal {
  speak() {
    return `${this.name} barks`;
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE WAYS TO SET / INSPECT THE CHAIN
// ==========================================================================
/*
 * (a) Object.create(proto) — make an object whose [[Prototype]] is proto.
 *     Cleanest way to see the chain without constructors.
 * (b) Object.setPrototypeOf(obj, proto) — change it later. Works, but slow:
 *     engines de-optimise objects whose prototype changes. Avoid in hot code.
 * (c) Object literal __proto__ key: { __proto__: proto, x: 1 } — allowed in
 *     literals (standardised), sets the prototype at creation.
 * (d) proto.isPrototypeOf(obj) — "is proto anywhere on obj's chain?"
 *     This is what instanceof uses under the hood (with Fn.prototype).
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Explain with Object.create first (no `new`, no `this` noise), draw the
 *   chain as boxes with arrows, then connect it to constructors/classes:
 *   "class methods live on Class.prototype; instances link to it".
 */
const base = {
  hello() {
    return 'hello from base';
  },
};
const child = Object.create(base);
child.own = 1;
const literalChild = { __proto__: base, x: 1 };

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS (predict the output)
// ==========================================================================
/*
 * Q1. Function.prototype.__proto__ === Object.prototype ?  -> true
 * Q2. Object.__proto__ === Function.prototype ?            -> true (Object is a function)
 * Q3. Object.prototype.__proto__ ?                         -> null (end of chain)
 * Q4. typeof Function.prototype ?                          -> "function" (special case)
 * Q5. Shadowing:
 *       const proto = { x: 1 }; const o = Object.create(proto);
 *       o.x = 2;  -> creates an OWN x on o; proto.x is still 1.
 * Q6. Mutating a shared array on the prototype:
 *       function T() {} T.prototype.list = [];
 *       const a = new T(), b = new T(); a.list.push(1);
 *       b.list -> [1]  (READ of a.list found the shared array, push mutated it)
 * Q7. Replacing Fn.prototype AFTER creating instances:
 *       old instances keep the OLD prototype; new ones get the new one.
 * Q8. Why does "abc".toUpperCase() work on a primitive? -> the engine wraps
 *     it in a temporary String object whose [[Prototype]] is String.prototype.
 */
function SharedList() {}
SharedList.prototype.list = [];

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Thinking instances have a `.prototype` property. Only functions do.
 * 2. Putting mutable data (arrays/objects) on the prototype -> shared by all
 *    instances (Q6). Initialise per-instance data in the constructor.
 * 3. Overwriting Fn.prototype = { ... } and losing `constructor`
 *    (new Fn().constructor becomes Object). Restore it if needed.
 * 4. Using for...in and getting inherited enumerable props. Use
 *    Object.keys or Object.hasOwn.
 * 5. Using obj.hasOwnProperty(k) on Object.create(null) objects -> TypeError
 *    (no such method). Use Object.hasOwn(obj, k).
 * 6. Using Object.setPrototypeOf in performance-sensitive code.
 * 7. Arrow functions as constructors: they have NO prototype property and
 *    cannot be called with new.
 */

// ==========================================================================
// 7. RUN & TEST   (node 01-prototype-chain-explained.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const p = new Person('Asha');
check('instance has no .prototype', p.prototype, undefined);
check('greet is not own', Object.hasOwn(p, 'greet'), false);
check('__proto__ === Person.prototype', p.__proto__ === Person.prototype, true);
check('getPrototypeOf === Person.prototype', Object.getPrototypeOf(p) === Person.prototype, true);
check('greet via chain', p.greet(), 'Hi Asha');
check('toString found on Object.prototype', findOwner(p, 'toString') === Object.prototype, true);
check('missing prop -> undefined', p.fly, undefined);

check('naive chain', getChainNaive(new Dog('Rex')), ['Dog', 'Animal', 'Object']);
check('chain of Dog', getPrototypeChain(new Dog('Rex')), ['Dog', 'Animal', 'Object']);
check('chain of []', getPrototypeChain([]), ['Array', 'Object']);
check('chain of primitive string', getPrototypeChain('abc'), ['String', 'Object']);
check('chain of null-proto object', getPrototypeChain(Object.create(null)), []);
check('chain of function', getPrototypeChain(() => {}), ['Function', 'Object']);
check('owner of map', findOwner([], 'map') === Array.prototype, true);
check('owner of speak (overridden)', findOwner(new Dog('x'), 'speak') === Dog.prototype, true);
check('override wins', new Dog('Rex').speak(), 'Rex barks');

// obj -> (null-proto object) -> null. obj has no __proto__ getter (it lives on
// Object.prototype, which is not in this chain), so the naive walker silently
// reports NO prototypes, which is wrong.
check('naive walker silently wrong without Object.prototype', getChainNaive(Object.create(Object.create(null))), []);
check('correct walker handles it', getPrototypeChain(Object.create(Object.create(null))), ['(anonymous)']);

check('Object.create chain', [child.hello(), Object.getPrototypeOf(child) === base], ['hello from base', true]);
check('literal __proto__', Object.getPrototypeOf(literalChild) === base, true);
check('isPrototypeOf', [base.isPrototypeOf(child), Animal.prototype.isPrototypeOf(new Dog('d'))], [true, true]);

// Follow-ups
check('Q1', Function.prototype.__proto__ === Object.prototype, true);
check('Q2', Object.__proto__ === Function.prototype, true);
check('Q3', Object.prototype.__proto__, null);
check('Q4', typeof Function.prototype, 'function');

const proto = { x: 1 };
const o = Object.create(proto);
o.x = 2;
check('Q5 shadowing', [o.x, proto.x, Object.hasOwn(o, 'x')], [2, 1, true]);

const s1 = new SharedList();
const s2 = new SharedList();
s1.list.push(1);
check('Q6 shared mutable on prototype', s2.list, [1]);

function Thing() {}
const before = new Thing();
Thing.prototype = { tag: 'new' };
const after = new Thing();
check('Q7 replaced prototype', [before.tag, after.tag, after.constructor === Object], [undefined, 'new', true]);

check('arrow has no prototype', (() => {}).prototype, undefined);
