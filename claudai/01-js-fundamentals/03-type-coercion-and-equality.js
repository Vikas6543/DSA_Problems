/**
 * ==========================================================================
 * JS Fundamentals | Q03: Type Coercion and Equality (== vs === vs Object.is)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    "What is the difference between == and ===? What will these print?"
 *
 *      "5" - 2            -> 3
 *      "5" + 2            -> "52"
 *      [] + {}            -> "[object Object]"
 *      null == undefined  -> true
 *      null == 0          -> false
 *      NaN === NaN        -> false
 *      [] == ![]          -> true   (the famous one)
 *
 *    Bonus: implement `looseEquals(a, b)` that behaves like `==` by following
 *    the spec algorithm, to PROVE you understand coercion.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "coercion" = JS converting a value from one
 *      type to another automatically. There are only 3 target conversions:
 *        ToString, ToNumber, ToBoolean (+ ToPrimitive for objects).
 *    - The operator decides the conversion:
 *        +        : if EITHER side (after ToPrimitive) is a string -> string
 *                   concatenation; otherwise numeric addition.
 *        - * / %  : always ToNumber.
 *        ==       : the "Abstract Equality" algorithm (below).
 *        ===      : no coercion. Same type AND same value (NaN !== NaN, +0 === -0).
 *        Object.is: like === but Object.is(NaN, NaN) true, Object.is(0, -0) false.
 *        if / ! / && / || : ToBoolean.
 *    - Falsy values (memorise): false, 0, -0, 0n, "", null, undefined, NaN.
 *      EVERYTHING else is truthy, including [], {}, "0", "false".
 *    - ToNumber table: "" -> 0, " 12 " -> 12, "12px" -> NaN, true -> 1,
 *      false -> 0, null -> 0, undefined -> NaN, [] -> 0, [5] -> 5,
 *      [1,2] -> NaN, {} -> NaN.
 *    - ToPrimitive(object): call [Symbol.toPrimitive] if present, otherwise
 *      valueOf() then toString() (Date prefers toString). For plain objects
 *      and arrays valueOf returns the object itself, so toString is used:
 *      [] -> "", [1,2] -> "1,2", {} -> "[object Object]".
 *    - Edge cases: NaN, -0, null vs 0, objects compared by REFERENCE,
 *      BigInt, Symbol (cannot be implicitly converted to string/number).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive: memorise outputs)
// ==========================================================================
/*
 * The first-attempt approach is to memorise a list of weird outputs. It
 * works for the famous ones but breaks on any new variation. Still, you MUST
 * know these by heart. Each line has the reason.
 *
 * Dry run of [] == ![]:
 *   | step                         | expression       |
 *   |------------------------------|------------------|
 *   | ![] -> [] is truthy -> false | [] == false      |
 *   | boolean -> ToNumber          | [] == 0          |
 *   | object -> ToPrimitive        | "" == 0          |
 *   | string -> ToNumber           | 0 == 0 -> true   |
 *
 * Time / space: O(1) per expression.
 */
function famousOutputs() {
  return {
    'stringMinusNumber': '5' - 2, // 3: "-" forces ToNumber
    'stringPlusNumber': '5' + 2, // "52": "+" with a string concatenates
    'numberPlusString': 1 + 2 + '3', // "33": left to right: 3 + "3"
    'stringPlusNumbers': '1' + 2 + 3, // "123"
    'arrayPlusObject': [] + {}, // "" + "[object Object]"
    'arrayPlusArray': [] + [], // "" + "" = ""
    'truePlusOne': true + 1, // 2
    'unaryPlusEmptyArray': +[], // 0
    'unaryPlusObject': +{}, // NaN
    'nullPlusOne': null + 1, // 1 (null -> 0)
    'undefinedPlusOne': undefined + 1, // NaN
    'banana': 'b' + 'a' + +'a' + 'a', // "baNaNa": +'a' is NaN
    'typeofNaN': typeof NaN, // "number"
  };
}

function famousEqualities() {
  return {
    'null == undefined': null == undefined, // true (special rule)
    'null == 0': null == 0, // false (null only == undefined)
    'null >= 0': null >= 0, // true!  relational ops use ToNumber: 0 >= 0
    'undefined == 0': undefined == 0, // false
    'NaN == NaN': NaN == NaN, // false: NaN is not equal to anything
    '"" == 0': '' == 0, // true: "" -> 0
    '"0" == false': '0' == false, // true: false -> 0, "0" -> 0
    '"false" == false': 'false' == false, // false: "false" -> NaN
    '[] == ![]': [] == ![], // true (see dry run)
    '[1] == 1': [1] == 1, // true: [1] -> "1" -> 1
    '[1,2] == "1,2"': [1, 2] == '1,2', // true
    '{} == {}': {} == {}, // false: different references
  };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (understand the algorithm: implement == yourself)
// ==========================================================================
/*
 * Instead of memorising, learn the Abstract Equality algorithm
 * (IsLooselyEqual in the spec). With it you can answer ANY == question.
 *
 *   looseEquals(x, y):
 *   1. Same type?                      -> return x === y
 *   2. null/undefined on both sides?   -> true
 *      null/undefined on one side only -> false
 *   3. number vs string                -> compare number with ToNumber(string)
 *   4. boolean on either side          -> convert boolean ToNumber, repeat
 *   5. object vs primitive             -> ToPrimitive(object), repeat
 *   6. anything else                   -> false
 *
 * Dry run looseEquals('0', false):
 *   | step | x     | y     | rule applied          |
 *   |------|-------|-------|-----------------------|
 *   | 1    | '0'   | false | 4: boolean -> number  |
 *   | 2    | '0'   | 0     | 3: string -> number   |
 *   | 3    | 0     | 0     | 1: same type -> true  |
 *
 * Time: O(1) — at most a few recursive steps (each step removes a "kind" of
 * mismatch). Space: O(1).
 *
 * WHY this works: == is not magic, it's a fixed recipe that always pushes
 * both sides toward NUMBERS (booleans and strings become numbers, objects
 * become primitives first).
 */
function toPrimitive(obj) {
  if (typeof obj[Symbol.toPrimitive] === 'function') {
    return obj[Symbol.toPrimitive]('default');
  }
  // Date objects prefer toString for the "default" hint
  const order = obj instanceof Date ? ['toString', 'valueOf'] : ['valueOf', 'toString'];
  for (const method of order) {
    if (typeof obj[method] === 'function') {
      const result = obj[method]();
      if (result === null || (typeof result !== 'object' && typeof result !== 'function')) {
        return result;
      }
    }
  }
  throw new TypeError('Cannot convert object to primitive value');
}

function isObjectLike(v) {
  return (typeof v === 'object' && v !== null) || typeof v === 'function';
}

function looseEquals(x, y) {
  // 1. same type -> strict equality
  if (typeof x === typeof y && (x === null) === (y === null)) return x === y;
  // 2. null / undefined
  const xNullish = x === null || x === undefined;
  const yNullish = y === null || y === undefined;
  if (xNullish || yNullish) return xNullish && yNullish;
  // 3. number vs string
  if (typeof x === 'number' && typeof y === 'string') return x === Number(y);
  if (typeof x === 'string' && typeof y === 'number') return Number(x) === y;
  // 4. boolean -> number
  if (typeof x === 'boolean') return looseEquals(Number(x), y);
  if (typeof y === 'boolean') return looseEquals(x, Number(y));
  // 5. object vs primitive
  if (isObjectLike(x) && !isObjectLike(y)) return looseEquals(toPrimitive(x), y);
  if (!isObjectLike(x) && isObjectLike(y)) return looseEquals(x, toPrimitive(y));
  // 6. everything else (e.g. symbol vs number)
  return false;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Object.is polyfill — "SameValue" equality.
 *     Differences from ===: NaN equals NaN, and +0 does NOT equal -0.
 *     Trick: 1/+0 = Infinity, 1/-0 = -Infinity.
 *     Used internally by React (useState / useEffect deps comparison).
 */
function objectIsPolyfill(a, b) {
  if (a === b) {
    // distinguish +0 and -0
    return a !== 0 || 1 / a === 1 / b;
  }
  // only NaN is not equal to itself
  return a !== a && b !== b;
}

/*
 * (b) Explicit conversion (what you should write in real code):
 *       Number("42"), String(42), Boolean(""), parseInt("42px", 10)
 *     Number("42px") -> NaN but parseInt("42px", 10) -> 42 (parses prefix).
 *
 * (c) Custom coercion with Symbol.toPrimitive — lets an object decide what
 *     it becomes for 'number', 'string' or 'default' hints.
 */
const money = {
  amount: 100,
  [Symbol.toPrimitive](hint) {
    if (hint === 'number') return this.amount;
    if (hint === 'string') return `$${this.amount}`;
    return `${this.amount} USD`; // 'default' (used by + and ==)
  },
};

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Say: "I always use === (or Object.is when NaN/-0 matter). The only == I
 *   allow is `x == null` to check null OR undefined in one go." Then prove
 *   your understanding by walking through [] == ![] using the algorithm.
 */
function isNullish(x) {
  return x == null; // intentional: true for null and undefined only
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Why is 0.1 + 0.2 !== 0.3?
 *     Binary floating point can't represent 0.1 exactly. Compare with a
 *     tolerance: Math.abs(a - b) < Number.EPSILON.
 * Q2: How do you check for NaN?
 *     Number.isNaN(x). Global isNaN("abc") is true because it coerces first.
 * Q3: What does {} + [] print in the console?
 *     As a STATEMENT, {} is parsed as an empty block, so it's +[] -> 0.
 *     As an expression ( ({} + []) ) it's "[object Object]".
 * Q4: Why does null >= 0 give true but null == 0 false?
 *     Relational operators use ToNumber (null -> 0). == has a special rule:
 *     null only equals undefined.
 * Q5: What does React use to compare state?  Object.is.
 * Q6: Can you add a Symbol to a string?  `Symbol('a') + ''` -> TypeError.
 *     Use String(sym) or sym.toString() explicitly.
 * Q7: 1 < 2 < 3 and 3 > 2 > 1?
 *     true and false. (3 > 2) is true -> true > 1 -> 1 > 1 -> false.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. if (arr == true) — [] == true is false ([] -> "" -> 0 vs 1). Use arr.length.
 * 2. Using global isNaN(): isNaN('hello') is true. Use Number.isNaN.
 * 3. `value || defaultValue` when 0 or "" are valid values -> use ?? instead.
 *      const count = 0 || 10;  // 10 (bug)   const count = 0 ?? 10; // 0
 * 4. Comparing objects/arrays with == or === and expecting content compare.
 * 5. Reading form input ("5") and doing input + 1 -> "51". Convert first.
 * 6. Forgetting the radix: parseInt("08") is fine today, but always pass 10.
 * 7. Thinking "0" or "false" is falsy — non-empty strings are truthy.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const out = famousOutputs();
check('"5" - 2', out.stringMinusNumber, 3);
check('"5" + 2', out.stringPlusNumber, '52');
check('1 + 2 + "3"', out.numberPlusString, '33');
check('"1" + 2 + 3', out.stringPlusNumbers, '123');
check('[] + {}', out.arrayPlusObject, '[object Object]');
check('[] + []', out.arrayPlusArray, '');
check('true + 1', out.truePlusOne, 2);
check('+[]', out.unaryPlusEmptyArray, 0);
check('+{} is NaN', Number.isNaN(out.unaryPlusObject), true);
check('null + 1', out.nullPlusOne, 1);
check('undefined + 1 is NaN', Number.isNaN(out.undefinedPlusOne), true);
check('baNaNa', out.banana, 'baNaNa');
check('typeof NaN', out.typeofNaN, 'number');

const eq = famousEqualities();
const expectedEq = {
  'null == undefined': true,
  'null == 0': false,
  'null >= 0': true,
  'undefined == 0': false,
  'NaN == NaN': false,
  '"" == 0': true,
  '"0" == false': true,
  '"false" == false': false,
  '[] == ![]': true,
  '[1] == 1': true,
  '[1,2] == "1,2"': true,
  '{} == {}': false,
};
for (const key of Object.keys(expectedEq)) check(key, eq[key], expectedEq[key]);

// looseEquals must agree with the real == on many pairs
const values = [0, -0, 1, '', '0', '1', 'a', ' ', true, false, null, undefined, NaN, [], [0], [1], [1, 2], '1,2', {}, new Date(0)];
let mismatches = 0;
for (const a of values) {
  for (const b of values) {
    // eslint-disable-next-line eqeqeq
    if (looseEquals(a, b) !== (a == b)) mismatches++;
  }
}
check(`looseEquals matches == on ${values.length * values.length} pairs`, mismatches, 0);
check('looseEquals([], ![])', looseEquals([], ![]), true);

check('Object.is(NaN, NaN)', [Object.is(NaN, NaN), objectIsPolyfill(NaN, NaN)], [true, true]);
check('Object.is(0, -0)', [Object.is(0, -0), objectIsPolyfill(0, -0)], [false, false]);
check('Object.is(1, 1)', objectIsPolyfill(1, 1), true);
check('NaN === NaN', NaN === NaN, false);
check('0 === -0', 0 === -0, true);

check('Symbol.toPrimitive number', +money, 100);
check('Symbol.toPrimitive string', `${money}`, '$100');
check('Symbol.toPrimitive default', money + '', '100 USD');
check('x == null for null/undefined/0', [isNullish(null), isNullish(undefined), isNullish(0)], [true, true, false]);
check('1 < 2 < 3, 3 > 2 > 1', [1 < 2 < 3, 3 > 2 > 1], [true, false]);
check('0.1 + 0.2 === 0.3', 0.1 + 0.2 === 0.3, false);
check('0.1 + 0.2 ~= 0.3', Math.abs(0.1 + 0.2 - 0.3) < Number.EPSILON, true);
