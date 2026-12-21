/**
 * ==========================================================================
 * JS Fundamentals | Q05: Get the Exact Type of Any Value — getType()
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write getType(value) that returns an accurate, lowercase type name.
 *
 *      getType(null)            -> 'null'        (typeof says 'object'!)
 *      getType([1, 2])          -> 'array'       (typeof says 'object')
 *      getType(new Date())      -> 'date'
 *      getType(/abc/)           -> 'regexp'
 *      getType(new Map())       -> 'map'
 *      getType(() => {})        -> 'function'
 *      getType(NaN)             -> 'number'      (optionally 'nan')
 *
 *    Constraints: must work for primitives, built-in objects, class
 *    instances, and objects from another realm (iframe) ideally.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: `typeof` only knows 8 answers:
 *      'undefined','boolean','number','string','bigint','symbol','function',
 *      'object'. Everything else (null, arrays, dates...) is 'object'.
 *      Ask the interviewer: lowercase or capitalised? Should NaN be special?
 *      Should class instances return the class name?
 *    - Identifying the expected output: a lowercase string.
 *    - Thinking about a solution: three tools exist —
 *        1. typeof                          -> good for primitives + function
 *        2. instanceof / Array.isArray      -> checks the prototype chain
 *        3. Object.prototype.toString.call  -> returns "[object Type]" using
 *           the internal tag (Symbol.toStringTag). Most reliable for built-ins.
 *    - Edge cases: null, undefined, NaN, boxed primitives (new String('a')),
 *      Object.create(null), class instances, async/generator functions,
 *      typed arrays, Promise, Error, arguments object, cross-realm arrays.
 *
 *    WHY typeof null === 'object'? A bug from JS v1: values were stored with
 *    a type tag, object's tag was 0, and null was the NULL pointer (all
 *    zeros) -> read as tag 0 -> 'object'. It can never be fixed (would break
 *    the web).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (typeof + instanceof chain of ifs)
// ==========================================================================
/*
 * Logic: handle null first, then use typeof for primitives/functions, then
 * a ladder of instanceof checks for known object types.
 *
 * Code explanation: each `if` handles one case. Order matters: check null
 * before typeof (since typeof null is 'object').
 *
 * Problems:
 *   - Long and incomplete: every new type needs a new `if`.
 *   - instanceof fails across realms (an array from an iframe is not an
 *     instance of THIS window's Array).
 *   - instanceof can be fooled: Object.setPrototypeOf({}, Array.prototype).
 *
 * Dry run getTypeBrute(new Date()):
 *   | check                | result  |
 *   |----------------------|---------|
 *   | === null?            | no      |
 *   | typeof !== 'object'? | no      |
 *   | Array.isArray?       | no      |
 *   | instanceof Date?     | yes ->  'date' |
 *
 * Time: O(k) where k = number of checks (constant, so effectively O(1)).
 * Space: O(1).
 */
function getTypeBrute(value) {
  if (value === null) return 'null';
  const t = typeof value;
  if (t !== 'object') return t; // undefined, boolean, number, string, bigint, symbol, function
  if (Array.isArray(value)) return 'array'; // realm-safe
  if (value instanceof Date) return 'date';
  if (value instanceof RegExp) return 'regexp';
  if (value instanceof Map) return 'map';
  if (value instanceof Set) return 'set';
  if (value instanceof WeakMap) return 'weakmap';
  if (value instanceof WeakSet) return 'weakset';
  if (value instanceof Promise) return 'promise';
  if (value instanceof Error) return 'error';
  return 'object';
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Object.prototype.toString)
// ==========================================================================
/*
 * Why approach 1 can be improved: we want ONE generic rule instead of a
 * growing if-ladder, and we want it to work across realms.
 *
 * Optimized logic:
 *   Object.prototype.toString.call(value) returns "[object <Tag>]" where Tag
 *   is the value's internal "class" (or its Symbol.toStringTag).
 *     [] -> "[object Array]", new Map() -> "[object Map]",
 *     null -> "[object Null]", undefined -> "[object Undefined]"
 *   We slice out the Tag and lowercase it.
 *
 * Why .call? Arrays, Dates, etc. OVERRIDE toString ([1,2].toString() is
 * "1,2"). We borrow the ORIGINAL Object.prototype version and run it with
 * `this` = our value.
 *
 * Dry run getType([1,2]):
 *   | step                                        | value             |
 *   |---------------------------------------------|-------------------|
 *   | Object.prototype.toString.call([1,2])       | "[object Array]"  |
 *   | .slice(8, -1)                               | "Array"           |
 *   | .toLowerCase()                              | "array"           |
 *
 * Time: O(1). Space: O(1).
 * WHY it works: every built-in has an internal tag set by the engine, so it
 * is consistent across realms and can't be faked by changing prototypes
 * (only by deliberately setting Symbol.toStringTag).
 */
function getType(value) {
  return Object.prototype.toString.call(value).slice(8, -1).toLowerCase();
}

/*
 * Production variant with options:
 *   - NaN reported as 'nan' (often useful in validation)
 *   - class instances reported by constructor name ('person')
 */
function getTypeDetailed(value) {
  if (typeof value === 'number' && Number.isNaN(value)) return 'nan';
  const tag = getType(value);
  if (tag === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto === null) return 'object'; // Object.create(null)
    const ctor = proto.constructor;
    if (typeof ctor === 'function' && ctor !== Object && ctor.name) {
      return ctor.name.toLowerCase();
    }
  }
  return tag;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) constructor.name — simple, returns class names too.
 *     Cons: crashes on null/undefined (guard needed), fails for
 *     Object.create(null), can be overwritten, and minifiers may rename
 *     classes in production builds.
 */
function getTypeByConstructor(value) {
  if (value === null || value === undefined) return String(value);
  const ctor = value.constructor;
  return ctor && ctor.name ? ctor.name.toLowerCase() : 'object';
}

/*
 * (b) Map of tags (lookup table) — same idea as approach 2 but explicit,
 *     handy if you want custom names (e.g. 'asyncfunction' -> 'function').
 */
const TAG_ALIASES = {
  asyncfunction: 'function',
  generatorfunction: 'function',
  asyncgeneratorfunction: 'function',
};
function getTypeNormalized(value) {
  const tag = getType(value);
  return TAG_ALIASES[tag] || tag;
}

/*
 * (c) Symbol.toStringTag — your own classes can customise approach 2.
 */
class Person {
  constructor(name) {
    this.name = name;
  }
}
class Money {
  get [Symbol.toStringTag]() {
    return 'Money';
  }
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Write approach 2 (one line) and explain WHY .call is needed and why
 *   typeof/instanceof are not enough. Mention Array.isArray as the standard
 *   for arrays specifically, and the cross-realm issue with instanceof.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Why is typeof null 'object'?  Historic bug (type tag 0), never fixed.
 * Q2: Why prefer Array.isArray over instanceof Array?
 *     instanceof breaks across iframes/realms; Array.isArray checks the
 *     internal "is array exotic object" flag.
 * Q3: typeof of a class?  'function' — classes are special functions.
 * Q4: How to check for a plain object ({} or Object.create(null))?
 *     getType(v) === 'object' && (proto === Object.prototype || proto === null).
 * Q5: typeof new String('a')?  'object' (boxed primitive). getType -> 'string'.
 * Q6: How does instanceof work internally?
 *     It walks value.__proto__ chain looking for Ctor.prototype
 *     (or calls Ctor[Symbol.hasInstance] if defined).
 * Q7: typeof undeclaredVariable?  'undefined', no error (unless in TDZ).
 */
function isPlainObject(v) {
  if (getType(v) !== 'object') return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function myInstanceOf(value, Ctor) {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return false;
  let proto = Object.getPrototypeOf(value);
  while (proto !== null) {
    if (proto === Ctor.prototype) return true;
    proto = Object.getPrototypeOf(proto);
  }
  return false;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using typeof to detect arrays or null (both 'object').
 * 2. Calling value.toString() instead of Object.prototype.toString.call(value):
 *      [1,2].toString() -> "1,2", not "[object Array]".
 * 3. Accessing value.constructor without guarding null/undefined -> TypeError.
 * 4. Assuming typeof NaN is 'nan' (it's 'number').
 * 5. Relying on constructor.name in minified production code.
 * 6. Forgetting to lowercase / slice correctly (slice(8, -1)).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const cases = [
  ['null', null, 'null'],
  ['undefined', undefined, 'undefined'],
  ['number', 42, 'number'],
  ['NaN', NaN, 'number'],
  ['string', 'hi', 'string'],
  ['boolean', true, 'boolean'],
  ['bigint', 10n, 'bigint'],
  ['symbol', Symbol('s'), 'symbol'],
  ['array', [1, 2], 'array'],
  ['object', { a: 1 }, 'object'],
  ['date', new Date(), 'date'],
  ['regexp', /abc/g, 'regexp'],
  ['map', new Map(), 'map'],
  ['set', new Set(), 'set'],
  ['weakmap', new WeakMap(), 'weakmap'],
  ['promise', Promise.resolve(), 'promise'],
  ['error', new TypeError('x'), 'error'],
  ['function', () => {}, 'function'],
];

for (const [label, value, expected] of cases) {
  check(`getType(${label})`, getType(value), expected);
  check(`getTypeBrute(${label})`, getTypeBrute(value), expected);
}

check('getType(async fn)', getType(async () => {}), 'asyncfunction');
check('getTypeNormalized(async fn)', getTypeNormalized(async () => {}), 'function');
check('getType(Uint8Array)', getType(new Uint8Array(2)), 'uint8array');
check('getType(boxed string)', getType(new String('a')), 'string');
check('getType(Object.create(null))', getType(Object.create(null)), 'object');
check('getType(arguments)', (function () { return getType(arguments); })(), 'arguments');
check('getType(Symbol.toStringTag class)', getType(new Money()), 'money');

check('getTypeDetailed(NaN)', getTypeDetailed(NaN), 'nan');
check('getTypeDetailed(class instance)', getTypeDetailed(new Person('a')), 'person');
check('getTypeDetailed(plain object)', getTypeDetailed({}), 'object');
check('getTypeDetailed(null-proto)', getTypeDetailed(Object.create(null)), 'object');

check('getTypeByConstructor(null)', getTypeByConstructor(null), 'null');
check('getTypeByConstructor([])', getTypeByConstructor([]), 'array');
check('getTypeByConstructor(Person)', getTypeByConstructor(new Person('a')), 'person');

// instanceof can be fooled, the internal tag cannot
const fakeArray = Object.setPrototypeOf({}, Array.prototype);
check('fake array: instanceof says', fakeArray instanceof Array, true);
check('fake array: getType says', getType(fakeArray), 'object');
check('fake array: Array.isArray says', Array.isArray(fakeArray), false);

check('isPlainObject', [isPlainObject({}), isPlainObject(Object.create(null)), isPlainObject([]), isPlainObject(new Person('x'))], [true, true, false, false]);
check('myInstanceOf', [myInstanceOf([], Array), myInstanceOf([], Object), myInstanceOf({}, Array), myInstanceOf(null, Object)], [true, true, false, false]);
check('typeof null / class', [typeof null, typeof Person], ['object', 'function']);
