/**
 * ==========================================================================
 * Prototypes & Classes | Q03: Inheritance — Prototypal (ES5) vs ES6 class
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement this hierarchy TWICE: once with constructor functions +
 *    Object.create (ES5), once with class / extends / super (ES6).
 *
 *      Animal(name)           -> speak(): "<name> makes a sound"
 *                                describe(): "I am <name>"
 *      Dog(name, breed) : Animal
 *                             -> speak(): "<name> barks"   (override)
 *                                describe(): parent's describe + " (<breed>)"
 *
 *    Expected:
 *      const d = new Dog("Rex", "Lab");
 *      d.speak()        -> "Rex barks"
 *      d.describe()     -> "I am Rex (Lab)"
 *      d instanceof Dog && d instanceof Animal -> true
 *      d.constructor === Dog -> true
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: inheritance in JS = TWO links:
 *        1) instance data: the child constructor must run the parent
 *           constructor on `this`  -> Animal.call(this, name)  / super(name)
 *        2) shared methods: Dog.prototype's [[Prototype]] must be
 *           Animal.prototype     -> Object.create(Animal.prototype) / extends
 *      (ES6 classes ALSO link Dog itself to Animal, so static methods are
 *       inherited: Object.getPrototypeOf(Dog) === Animal.)
 *    - Identifying the expected output: two working hierarchies with the same
 *      behaviour; be ready to explain what `class` does under the hood.
 *    - Thinking about a solution: first the classic WRONG attempts (they are
 *      common interview traps), then the correct ES5 recipe, then class.
 *    - Edge cases to consider: forgetting to restore `constructor`, calling
 *      `this` before super() in a class, static inheritance, method calling
 *      the parent version (super.method()), class bodies are strict mode,
 *      classes are not hoisted like functions (TDZ).
 */

// ==========================================================================
// 2. APPROACH 1 — NAIVE ATTEMPTS (and what's wrong)
// ==========================================================================
/*
 * Wrong #1: Dog.prototype = Animal.prototype
 *   Both constructors now share ONE prototype object. Adding Dog.prototype.speak
 *   overwrites Animal's speak too -> every animal barks.
 *
 * Wrong #2: Dog.prototype = new Animal()
 *   Works-ish (old tutorials), but it CALLS the Animal constructor just to
 *   build the prototype: runs side effects, needs fake arguments, and puts
 *   instance fields (name: undefined) on the prototype.
 *
 * Wrong #3: forgetting Animal.call(this, name) -> dog.name is undefined.
 */
function AnimalBad(name) {
  this.name = name;
}
AnimalBad.prototype.speak = function () {
  return `${this.name} makes a sound`;
};
function DogBad(name) {
  AnimalBad.call(this, name);
}
DogBad.prototype = AnimalBad.prototype; // WRONG #1: shared object
DogBad.prototype.speak = function () {
  return `${this.name} barks`;
};

// ==========================================================================
// 3. APPROACH 2 — CORRECT ES5 PROTOTYPAL INHERITANCE
// ==========================================================================
/*
 * Recipe (memorise these 3 lines):
 *   function Child(...) { Parent.call(this, ...); ...own fields... }
 *   Child.prototype = Object.create(Parent.prototype);
 *   Child.prototype.constructor = Child;
 *
 * Calling the parent's method from an override:
 *   Parent.prototype.method.call(this, ...args)
 *
 * Resulting chain for d = new Dog5("Rex","Lab"):
 *   d { name, breed }
 *     -> Dog5.prototype { constructor: Dog5, speak, describe }
 *        -> Animal5.prototype { constructor: Animal5, speak, describe }
 *           -> Object.prototype -> null
 *
 * Dry run d.describe():
 *   lookup describe: d (no) -> Dog5.prototype (yes)
 *   inside: Animal5.prototype.describe.call(this) -> "I am Rex"
 *   + " (Lab)" -> "I am Rex (Lab)"
 *
 * Time: method lookup walks the chain (depth d), cached by the engine.
 * Space: methods stored once per prototype.
 */
function Animal5(name) {
  this.name = name;
}
Animal5.prototype.speak = function () {
  return `${this.name} makes a sound`;
};
Animal5.prototype.describe = function () {
  return `I am ${this.name}`;
};
Animal5.create = function (name) {
  return new this(name); // `this` = the constructor it was called on
};

function Dog5(name, breed) {
  Animal5.call(this, name); // 1) parent initialises instance fields on THIS object
  this.breed = breed;
}
Dog5.prototype = Object.create(Animal5.prototype); // 2) link prototypes
Dog5.prototype.constructor = Dog5; // 3) restore constructor
Object.setPrototypeOf(Dog5, Animal5); // optional: inherit statics like ES6 does
Dog5.prototype.speak = function () {
  return `${this.name} barks`;
};
Dog5.prototype.describe = function () {
  return `${Animal5.prototype.describe.call(this)} (${this.breed})`;
};

// ==========================================================================
// 4. APPROACH 3 — ES6 CLASS (and other alternatives)
// ==========================================================================
/*
 * (a) class / extends / super — same prototype chain, nicer syntax, plus:
 *     - `extends` sets BOTH links: Dog.prototype -> Animal.prototype and
 *       Dog -> Animal (static inheritance).
 *     - super(...) MUST be called before using `this` in a derived
 *       constructor (the parent actually creates the object).
 *     - super.method() calls the parent's version.
 *     - class methods are non-enumerable; class body is strict mode;
 *       calling a class without `new` throws; classes are in TDZ until
 *       their declaration runs.
 */
class Animal {
  constructor(name) {
    this.name = name;
  }
  speak() {
    return `${this.name} makes a sound`;
  }
  describe() {
    return `I am ${this.name}`;
  }
  static create(name) {
    return new this(name);
  }
}

class Dog extends Animal {
  constructor(name, breed) {
    super(name); // must come before `this`
    this.breed = breed;
  }
  speak() {
    return `${this.name} barks`;
  }
  describe() {
    return `${super.describe()} (${this.breed})`;
  }
}

/*
 * (b) Pure prototypal (no constructors): objects inherit from objects.
 *     Pros: shows the real model; simple. Cons: no `instanceof`, manual init.
 */
const animalProto = {
  init(name) {
    this.name = name;
    return this;
  },
  speak() {
    return `${this.name} makes a sound`;
  },
};
const dogProto = Object.create(animalProto);
dogProto.speak = function () {
  return `${this.name} barks`;
};

/*
 * (c) Extending built-ins works properly only with class syntax:
 *       class Stack extends Array { peek() { return this[this.length - 1]; } }
 *     With ES5 Array.call(this) you don't get the magic `length` behaviour.
 */
class Stack extends Array {
  peek() {
    return this[this.length - 1];
  }
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Write the class version for real code, but be ready to write the ES5
 *   recipe and say: "class is mostly syntax sugar over this prototype setup;
 *   differences: super, static inheritance, TDZ, strict mode, non-enumerable
 *   methods, and it must be called with new."
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why Object.create(Parent.prototype) and not new Parent()?
 *     -> No constructor side effects, no junk fields on the prototype.
 * Q2. What happens if you use `this` before super()? -> ReferenceError
 *     ("Must call super constructor in derived class before accessing 'this'").
 * Q3. Do you need a constructor in a subclass? -> No; the default one is
 *     constructor(...args) { super(...args); }.
 * Q4. Are classes hoisted? -> The binding is hoisted but in the TDZ; using a
 *     class before its declaration throws ReferenceError.
 * Q5. typeof Dog? -> "function". Classes are special functions.
 * Q6. Multiple inheritance? -> Not supported; use mixins/composition (Q08).
 * Q7. Inheritance vs composition? -> prefer composition for "has-a"/"can-do"
 *     behaviour; deep hierarchies are brittle (gorilla-banana problem).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Dog.prototype = Animal.prototype (shared object, see Wrong #1).
 * 2. Forgetting Dog.prototype.constructor = Dog -> d.constructor === Animal.
 * 3. Forgetting Parent.call(this, ...) -> missing fields.
 * 4. Adding methods to Dog.prototype BEFORE replacing it with Object.create
 *    -> those methods are thrown away.
 * 5. In a class: forgetting super() in the constructor, or using arrow
 *    functions as methods when you want super.method() (arrow class fields
 *    live on the instance and can't be overridden through super).
 * 6. Calling Parent.prototype.method() without .call(this) -> wrong `this`.
 */

// ==========================================================================
// 7. RUN & TEST   (node 03-inheritance-prototypal-vs-es6-class.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

// Wrong #1 demo: Animal now barks
check('WRONG shared prototype: animal barks', new AnimalBad('Cat').speak(), 'Cat barks');

for (const [label, A, D] of [
  ['ES5', Animal5, Dog5],
  ['ES6', Animal, Dog],
]) {
  const d = new D('Rex', 'Lab');
  const a = new A('Cat');
  check(`${label}: dog speak`, d.speak(), 'Rex barks');
  check(`${label}: animal speak unaffected`, a.speak(), 'Cat makes a sound');
  check(`${label}: describe with parent call`, d.describe(), 'I am Rex (Lab)');
  check(`${label}: instanceof both`, [d instanceof D, d instanceof A], [true, true]);
  check(`${label}: constructor`, d.constructor === D, true);
  check(`${label}: own fields`, Object.keys(d), ['name', 'breed']);
  check(`${label}: prototype link`, Object.getPrototypeOf(D.prototype) === A.prototype, true);
  check(`${label}: static inherited`, D.create('Pup') instanceof D, true);
}

check('ES6: typeof class', typeof Dog, 'function');
check('ES6: methods non-enumerable', Object.keys(Dog.prototype), []);
check('ES5: methods enumerable', Object.keys(Dog5.prototype).sort(), ['constructor', 'describe', 'speak']);

let err = '';
try {
  Dog('x');
} catch (e) {
  err = e.constructor.name;
}
check('ES6: calling class without new throws', err, 'TypeError');

class BadDog extends Animal {
  constructor(name) {
    try {
      this.x = 1; // before super -> ReferenceError
    } catch (e) {
      BadDog.lastError = e.constructor.name;
    }
    super(name);
  }
}
new BadDog('b');
check('ES6: this before super', BadDog.lastError, 'ReferenceError');

let tdz = '';
try {
  // eslint-disable-next-line no-use-before-define
  new Later();
} catch (e) {
  tdz = e.constructor.name;
}
class Later {}
check('ES6: class TDZ', tdz, 'ReferenceError');
check('Later usable after declaration', new Later() instanceof Later, true);

const rex = Object.create(dogProto).init('Rex');
check('pure prototypal', [rex.speak(), animalProto.isPrototypeOf(rex)], ['Rex barks', true]);

const st = Stack.from([1, 2, 3]);
st.push(4);
check('extends Array', [st.peek(), st.length, Array.isArray(st)], [4, 4, true]);
