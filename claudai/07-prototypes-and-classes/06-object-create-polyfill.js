/**
 * ==========================================================================
 * Prototypes & Classes | Q06: Object.create Polyfill
 * Difficulty: Advanced
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement objectCreate(proto, propertiesObject?) that behaves like
 *    Object.create:
 *
 *      const animal = { speak() { return this.name + ' makes a sound'; } };
 *      const cat = objectCreate(animal);
 *      cat.name = 'Tom';
 *      cat.speak()                              -> "Tom makes a sound"
 *      Object.getPrototypeOf(cat) === animal    -> true
 *
 *      objectCreate(null)                       -> object with NO prototype
 *      objectCreate(animal, { age: { value: 3, enumerable: true } }).age -> 3
 *      objectCreate(5)                          -> TypeError
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: Object.create does ONE job — make a new
 *      empty object whose [[Prototype]] is `proto`. It does NOT run any
 *      constructor. Optionally it defines properties using property
 *      descriptors (same format as Object.defineProperties).
 *    - Identifying the expected output: a new object.
 *    - Thinking about a solution: before ES5 there was no way to set
 *      [[Prototype]] directly, so Douglas Crockford's classic trick was:
 *          function F() {}  F.prototype = proto;  return new F();
 *      `new` links the new object to F.prototype — which we just pointed
 *      at proto. That's the polyfill interviewers expect. Then handle
 *      validation, the second argument, and null.
 *    - Edge cases to consider: proto = null (the F trick can't do it:
 *      `new F()` falls back to Object.prototype when F.prototype is not an
 *      object), proto is a primitive (TypeError), proto is undefined
 *      (TypeError), propertiesObject is undefined (skip), propertiesObject
 *      is null (TypeError), descriptors defaults (writable/enumerable/
 *      configurable default to FALSE).
 */

// ==========================================================================
// 2. APPROACH 1 — NAIVE IMPLEMENTATION (Crockford's trick only)
// ==========================================================================
/*
 * Logic: an empty constructor F whose prototype is proto; `new F()` makes
 * an object linked to proto.
 *
 * How `new F()` works internally (see Q04):
 *   1. create {}   2. link it to F.prototype (= proto)
 *   3. run F (does nothing)   4. return the object
 *
 * Dry run objectCreateNaive(animal):
 *   F.prototype = animal
 *   obj = new F()  -> obj.[[Prototype]] = animal
 *   obj.speak -> not own -> found on animal
 *
 * What's wrong / limited:
 *   - objectCreateNaive(null) returns an object linked to Object.prototype
 *     (spec rule: if F.prototype is not an object, new uses
 *     Object.prototype). So it has toString, hasOwnProperty, etc.
 *   - No validation: objectCreateNaive(5) silently returns a plain object.
 *   - Ignores the second argument.
 *   - obj.constructor is now proto.constructor (fine, same as native).
 *
 * Time: O(1). Space: O(1).
 */
function objectCreateNaive(proto) {
  function F() {}
  F.prototype = proto;
  return new F();
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT IMPLEMENTATION
// ==========================================================================
/*
 * Steps:
 *   1. Validate proto: must be an object, a function, or null. Otherwise
 *      TypeError ("Object prototype may only be an Object or null").
 *   2. Create the object:
 *        - proto is an object -> Crockford's trick (works in ES3 engines).
 *        - proto is null      -> we need an object with NO prototype. In a
 *          real ES3 polyfill this is impossible (old polyfills documented
 *          "null not supported"). In modern JS we use
 *          Object.setPrototypeOf(obj, null) — mention this honestly.
 *   3. If propertiesObject !== undefined -> Object.defineProperties(obj, it).
 *      (defineProperties throws TypeError for null, matching native.)
 *   4. Return obj.
 *
 * Dry run objectCreate(animal, { age: { value: 3, enumerable: true } }):
 *   validate -> animal is an object
 *   obj = new F()                  -> linked to animal
 *   defineProperties(obj, {...})   -> obj.age = 3 (enumerable, NOT writable,
 *                                     NOT configurable: defaults are false)
 *   return obj
 *
 * Time: O(1) for the link + O(k) for k property descriptors.
 * Space: O(k) for the defined properties.
 */
function objectCreate(proto, propertiesObject) {
  const isValidProto = proto === null || typeof proto === 'object' || typeof proto === 'function';
  if (!isValidProto) {
    throw new TypeError('Object prototype may only be an Object or null: ' + String(proto));
  }

  let obj;
  if (proto === null) {
    obj = {};
    Object.setPrototypeOf(obj, null);
  } else {
    function F() {}
    F.prototype = proto;
    obj = new F();
  }

  if (propertiesObject !== undefined) {
    Object.defineProperties(obj, propertiesObject);
  }
  return obj;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Object.setPrototypeOf for every case (ES2015+).
 *     Pros: handles null uniformly, very short.
 *     Cons: changing [[Prototype]] of an existing object deoptimises it in
 *     engines (they assume prototypes don't change) — Crockford's trick
 *     creates the object with the right prototype from the start.
 */
function objectCreateSetProto(proto, propertiesObject) {
  if (proto !== null && typeof proto !== 'object' && typeof proto !== 'function') {
    throw new TypeError('Object prototype may only be an Object or null');
  }
  const obj = Object.setPrototypeOf({}, proto);
  if (propertiesObject !== undefined) Object.defineProperties(obj, propertiesObject);
  return obj;
}

/*
 * (b) __proto__ in an object literal: { __proto__: proto }.
 *     This literal form is standard (Annex B) and works with null too.
 *     Pros: shortest. Cons: relies on legacy syntax; not something you'd
 *     write as a "polyfill" since it needs a modern engine anyway.
 */
function objectCreateProtoLiteral(proto) {
  if (proto !== null && typeof proto !== 'object' && typeof proto !== 'function') {
    throw new TypeError('Object prototype may only be an Object or null');
  }
  return { __proto__: proto };
}

/*
 * (c) Installing it as a real polyfill: only add it if missing, and make
 *     it non-enumerable like built-ins.
 *
 *     if (typeof Object.create !== 'function') {
 *       Object.defineProperty(Object, 'create', {
 *         value: objectCreate, writable: true, configurable: true,
 *       });
 *     }
 *     (Node always has Object.create, so we don't run this here.)
 *
 * (d) Classic use: prototypal inheritance before `class`.
 *       Child.prototype = Object.create(Parent.prototype);
 *       Child.prototype.constructor = Child;
 *     We test this pattern with our polyfill below.
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Approach 2: start with Crockford's F trick (that's the "aha"), then
 *   say clearly why null can't be done that way and how you'd handle it,
 *   then add validation and defineProperties.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Object.create(proto) vs new Constructor()? Object.create only links;
 *     new also runs the constructor body (initialises fields).
 * Q2. Object.create(null) — why use it? A "pure dictionary": no inherited
 *     keys like toString/constructor/__proto__, so `'toString' in dict` is
 *     false and user-supplied keys can't collide or pollute. (Map is often
 *     even better.)
 * Q3. Object.create(Object.prototype) vs {}? Equivalent.
 * Q4. Why must we reset Child.prototype.constructor after
 *     Child.prototype = Object.create(Parent.prototype)? Otherwise
 *     child.constructor points to Parent (inherited from Parent.prototype).
 * Q5. What are the default descriptor flags in the second argument? All
 *     false: writable, enumerable, configurable. So the property is
 *     read-only and hidden unless you say otherwise.
 * Q6. Shallow clone with prototype and descriptors preserved?
 *       Object.create(Object.getPrototypeOf(o), Object.getOwnPropertyDescriptors(o))
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Setting F.prototype = proto AFTER calling new F() -> the object is
 *    linked to the old default prototype.
 * 2. Writing obj.prototype = proto — creates a normal property named
 *    "prototype"; [[Prototype]] is unchanged.
 * 3. Claiming the F trick supports null — it silently gives
 *    Object.prototype instead.
 * 4. Copying properties from proto onto the new object (Object.assign)
 *    instead of LINKING — later changes to proto won't show up, and that's
 *    a copy, not inheritance.
 * 5. Treating the second argument as plain values:
 *      objectCreate(p, { age: 3 })  -> TypeError (3 is not a descriptor).
 *    It must be { age: { value: 3 } }.
 * 6. Forgetting that descriptor flags default to false, then being
 *    surprised that obj.age = 4 silently fails (or throws in strict mode).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}
function errorName(fn) {
  try {
    fn();
    return 'no error';
  } catch (e) {
    return e.constructor.name;
  }
}

const animal = {
  speak() {
    return this.name + ' makes a sound';
  },
};

for (const [label, impl] of [
  ['naive', objectCreateNaive],
  ['objectCreate', objectCreate],
  ['setProto', objectCreateSetProto],
  ['protoLiteral', objectCreateProtoLiteral],
]) {
  const cat = impl(animal);
  cat.name = 'Tom';
  check(`${label}: inherits method`, cat.speak(), 'Tom makes a sound');
  check(`${label}: prototype link`, Object.getPrototypeOf(cat) === animal, true);
  check(`${label}: no own speak`, Object.hasOwn(cat, 'speak'), false);
  animal.extra = 'live';
  check(`${label}: link is live (not a copy)`, cat.extra, 'live');
  delete animal.extra;
}

// null prototype
const dict = objectCreate(null);
check('objectCreate(null): no prototype', Object.getPrototypeOf(dict), null);
check('objectCreate(null): no toString', 'toString' in dict, false);
check('native Object.create(null) agrees', Object.getPrototypeOf(Object.create(null)), null);
check('setProto(null)', Object.getPrototypeOf(objectCreateSetProto(null)), null);
check('protoLiteral(null)', Object.getPrototypeOf(objectCreateProtoLiteral(null)), null);
check('naive LIMITATION: null -> Object.prototype', Object.getPrototypeOf(objectCreateNaive(null)) === Object.prototype, true);

// validation
for (const bad of [5, 'str', undefined, true]) {
  check(`objectCreate(${String(bad)}) throws`, errorName(() => objectCreate(bad)), 'TypeError');
  check(`native Object.create(${String(bad)}) throws`, errorName(() => Object.create(bad)), 'TypeError');
}
check('naive LIMITATION: no validation', errorName(() => objectCreateNaive(5)), 'no error');

// second argument (property descriptors)
const withProps = objectCreate(animal, {
  age: { value: 3, enumerable: true },
  secret: { value: 'hidden' },
});
check('descriptor value', withProps.age, 3);
check('enumerable keys', Object.keys(withProps), ['age']);
check('secret exists but hidden', [withProps.secret, Object.keys(withProps).includes('secret')], ['hidden', false]);
withProps.age = 99; // silently ignored (sloppy mode) because writable defaults to false
check('writable defaults to false', withProps.age, 3);
check('matches native descriptor', Object.getOwnPropertyDescriptor(withProps, 'age'), Object.getOwnPropertyDescriptor(Object.create(animal, { age: { value: 3, enumerable: true } }), 'age'));
check('null propertiesObject throws', errorName(() => objectCreate({}, null)), 'TypeError');
check('plain value instead of descriptor throws', errorName(() => objectCreate({}, { age: 3 })), 'TypeError');

// classic inheritance pattern
function Shape(name) {
  this.name = name;
}
Shape.prototype.describe = function () {
  return `I am a ${this.name}`;
};
function Square(side) {
  Shape.call(this, 'square');
  this.side = side;
}
Square.prototype = objectCreate(Shape.prototype);
Square.prototype.constructor = Square;
Square.prototype.area = function () {
  return this.side ** 2;
};
const sq = new Square(4);
check('inheritance: own method', sq.area(), 16);
check('inheritance: parent method', sq.describe(), 'I am a square');
check('inheritance: instanceof both', [sq instanceof Square, sq instanceof Shape], [true, true]);
check('inheritance: constructor restored', sq.constructor === Square, true);

// clone with prototype + descriptors
const original = objectCreate(animal, { name: { value: 'Rex', enumerable: true } });
const clone = objectCreate(Object.getPrototypeOf(original), Object.getOwnPropertyDescriptors(original));
check('clone keeps prototype and descriptors', [clone.speak(), Object.getOwnPropertyDescriptor(clone, 'name').writable], ['Rex makes a sound', false]);
