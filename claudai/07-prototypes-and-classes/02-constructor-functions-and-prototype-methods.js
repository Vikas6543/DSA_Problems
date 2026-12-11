/**
 * ==========================================================================
 * Prototypes & Classes | Q02: Constructor Functions & Prototype Methods
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a `Counter` "class" WITHOUT the class keyword (pre-ES6 style):
 *      const c = new Counter(5);
 *      c.increment(); c.increment(); c.decrement();
 *      c.value()  -> 6
 *      c.reset(); c.value() -> 5   (back to the start value)
 *
 *    Then answer: what is the difference between defining methods INSIDE the
 *    constructor (this.increment = function(){}) and on Counter.prototype?
 *    Which uses less memory, and when would you still choose the inside way?
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a constructor function is a normal
 *      function called with `new`. `new` does 4 things:
 *        1) creates an empty object
 *        2) links its [[Prototype]] to Counter.prototype
 *        3) calls Counter with `this` = that object
 *        4) returns the object (unless the function returns another object)
 *      Data that differs per instance goes on `this`. Behaviour that is the
 *      same for all instances goes on Counter.prototype (stored once).
 *    - Identifying the expected output: instances with working methods; and
 *      a clear explanation of the memory trade-off.
 *    - Thinking about a solution: start with everything in the constructor
 *      (simple, but every instance gets its own function copies), then move
 *      methods to the prototype.
 *    - Edge cases to consider: calling without `new` (this = undefined in
 *      strict mode / globalThis in sloppy mode), losing `this` when passing
 *      a method as a callback, overwriting the prototype object (lost
 *      constructor), true privacy needs closures.
 */
'use strict';

// ==========================================================================
// 2. APPROACH 1 — METHODS INSIDE THE CONSTRUCTOR
// ==========================================================================
/*
 * Logic: every call to `new CounterInside(5)` creates the object AND four
 * new function objects attached to it.
 *
 * Code explanation: `start` and `count` are local variables -> closures
 * capture them -> they are TRULY private (no one can do c.count = 999).
 *
 * Dry run: new CounterInside(5)
 *   | step | what happens                                       |
 *   |------|----------------------------------------------------|
 *   | 1    | {} created, linked to CounterInside.prototype      |
 *   | 2    | local count = 5                                    |
 *   | 3    | 4 NEW functions created, closing over count/start  |
 *   | 4    | object returned                                    |
 *
 * Memory: 1,000 counters -> 4,000 function objects.
 * Time per creation: O(m) where m = number of methods. Space: O(n * m) for n
 * instances.
 * Pros: real privacy via closure. Cons: memory, methods not shared, can't
 * patch all instances by changing the prototype.
 */
function CounterInside(start = 0) {
  let count = start;
  this.increment = function () {
    count++;
    return this;
  };
  this.decrement = function () {
    count--;
    return this;
  };
  this.value = function () {
    return count;
  };
  this.reset = function () {
    count = start;
    return this;
  };
}

// ==========================================================================
// 3. APPROACH 2 — METHODS ON THE PROTOTYPE (recommended)
// ==========================================================================
/*
 * Logic: per-instance DATA on `this` (start, count). Shared BEHAVIOUR on
 * Counter.prototype, created exactly ONCE when the file loads.
 *
 * When c.increment() runs:
 *   lookup "increment": c (own? no) -> Counter.prototype (yes)
 *   call it with this = c (because it was called as c.increment())
 *
 * Dry run: const a = new Counter(5), b = new Counter(0)
 *   a = { start: 5, count: 5 } --[[Prototype]]--> Counter.prototype
 *   b = { start: 0, count: 0 } --[[Prototype]]--> Counter.prototype
 *   Counter.prototype = { constructor, increment, decrement, value, reset }
 *   a.increment === b.increment  -> true (same function object)
 *
 * Memory: 1,000 counters -> 4 function objects total.
 * Time per creation: O(1). Space: O(n) data + O(m) methods once.
 * Trade-off: count is a public property (c.count = 999 is possible). Use
 * a naming convention (_count), a WeakMap, or class #private fields.
 *
 * Guard against forgetting `new`: `new.target` is undefined when a function
 * is called normally -> we re-call it with new.
 */
function Counter(start = 0) {
  if (!new.target) return new Counter(start);
  this.start = start;
  this.count = start;
}
Counter.prototype.increment = function () {
  this.count++;
  return this; // returning this enables chaining: c.increment().increment()
};
Counter.prototype.decrement = function () {
  this.count--;
  return this;
};
Counter.prototype.value = function () {
  return this.count;
};
Counter.prototype.reset = function () {
  this.count = this.start;
  return this;
};
// "Static" method: lives on the constructor itself, not on instances.
Counter.from = function (otherCounter) {
  return new Counter(otherCounter.value());
};

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Assigning a whole new prototype object — shorter, but you MUST put
 *     `constructor` back, otherwise instance.constructor === Object.
 */
function Timer(ms) {
  this.ms = ms;
}
Timer.prototype = {
  constructor: Timer, // restore!
  seconds() {
    return this.ms / 1000;
  },
};

/*
 * (b) Private data with a WeakMap + prototype methods: memory-friendly AND
 *     private. WeakMap entries are garbage-collected with the instance.
 */
const _count = new WeakMap();
function SafeCounter(start = 0) {
  _count.set(this, start);
}
SafeCounter.prototype.increment = function () {
  _count.set(this, _count.get(this) + 1);
  return this;
};
SafeCounter.prototype.value = function () {
  return _count.get(this);
};

/*
 * (c) ES6 class — syntax sugar over (2). Methods go on the prototype
 *     automatically, `new` is mandatory, and #private fields give real
 *     privacy. (Note: arrow-function CLASS FIELDS like `inc = () => {}` are
 *     per-instance again, like approach 1 — popular in React for binding.)
 */
class CounterClass {
  #count;
  constructor(start = 0) {
    this.#count = start;
  }
  increment() {
    this.#count++;
    return this;
  }
  value() {
    return this.#count;
  }
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Approach 2 for the constructor-function question, explaining WHY: shared
 *   methods on the prototype = one copy in memory. Mention closures (1),
 *   WeakMap (3b) or #private (3c) when they ask about privacy.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. What happens if you call Counter(5) without new?
 *     -> Without the new.target guard: in strict mode `this` is undefined
 *        -> TypeError; in sloppy mode `this` is globalThis -> you create
 *        global variables by accident.
 * Q2. What does a constructor return if it `return`s a primitive? -> ignored,
 *     the new object is returned. If it returns an OBJECT, that object wins.
 * Q3. Why does `setTimeout(c.increment, 0)` break? -> method extracted from
 *     its object; `this` is lost. Use c.increment.bind(c) or an arrow.
 * Q4. Can you add a method to all existing instances later?
 *     -> Yes with prototype methods: Counter.prototype.double = ... works for
 *        old instances too (they look it up live). Not possible with approach 1.
 * Q5. Instance methods vs static methods? -> instance on Fn.prototype (need
 *     an instance), static on Fn itself (utility/factory, e.g. Array.from).
 * Q6. How to check if a property is own or inherited? -> Object.hasOwn(c, "increment").
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Arrow functions on the prototype:
 *      Counter.prototype.inc = () => { this.count++ }  // `this` is NOT the instance
 * 2. Forgetting `new` (see Q1).
 * 3. Replacing Counter.prototype = {...} without restoring constructor.
 * 4. Storing per-instance arrays/objects on the prototype -> shared state.
 * 5. Replacing the prototype AFTER creating instances -> old instances keep
 *    the old methods.
 * 6. Losing `this` when passing methods as callbacks (Q3).
 */

// ==========================================================================
// 7. RUN & TEST   (node 02-constructor-functions-and-prototype-methods.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const ci = new CounterInside(5);
ci.increment().increment().decrement();
check('inside: value', ci.value(), 6);
check('inside: reset', ci.reset().value(), 5);
check('inside: count is private', ci.count, undefined);
check('inside: methods NOT shared', new CounterInside().increment === new CounterInside().increment, false);

const c = new Counter(5);
c.increment().increment().decrement();
check('prototype: value', c.value(), 6);
check('prototype: reset', c.reset().value(), 5);
check('prototype: methods shared', new Counter().increment === new Counter().increment, true);
check('prototype: increment not own', Object.hasOwn(c, 'increment'), false);
check('prototype: own data', Object.keys(c), ['start', 'count']);
check('works without new (new.target guard)', Counter(3) instanceof Counter, true);
check('static from', Counter.from(c).value(), 5);
check('static not on instances', c.from, undefined);

// Add a method later -> existing instances get it
Counter.prototype.double = function () {
  this.count *= 2;
  return this;
};
check('late-added method visible to old instance', c.double().value(), 10);

// Losing this
let lostThisError = '';
const extracted = c.increment;
try {
  extracted();
} catch (e) {
  lostThisError = e.constructor.name;
}
check('extracted method loses this (strict mode)', lostThisError, 'TypeError');
const bound = c.increment.bind(c);
bound();
check('bind fixes this', c.value(), 11);

// Memory comparison: count distinct function objects for 1000 instances
const insideFns = new Set();
const protoFns = new Set();
for (let i = 0; i < 1000; i++) {
  insideFns.add(new CounterInside(i).increment);
  protoFns.add(new Counter(i).increment);
}
check('1000 instances -> distinct increment fns (inside)', insideFns.size, 1000);
check('1000 instances -> distinct increment fns (prototype)', protoFns.size, 1);

check('Timer constructor restored', new Timer(1500).constructor === Timer, true);
check('Timer seconds', new Timer(1500).seconds(), 1.5);

const sc = new SafeCounter(1);
sc.increment();
check('WeakMap counter value', sc.value(), 2);
check('WeakMap counter has no public data', Object.keys(sc), []);

const cc = new CounterClass(2);
check('class version', cc.increment().value(), 3);
check('class methods on prototype', Object.hasOwn(CounterClass.prototype, 'increment'), true);

// Constructor returning an object vs primitive
function ReturnsObj() {
  this.a = 1;
  return { b: 2 };
}
function ReturnsPrim() {
  this.a = 1;
  return 42;
}
check('Q2 return object wins', new ReturnsObj(), { b: 2 });
check('Q2 return primitive ignored', new ReturnsPrim(), { a: 1 });
