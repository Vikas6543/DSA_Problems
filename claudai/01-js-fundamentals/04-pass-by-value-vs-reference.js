/**
 * ==========================================================================
 * JS Fundamentals | Q04: Pass by Value vs Pass by Reference
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    "Is JavaScript pass-by-value or pass-by-reference?" plus output questions.
 *
 *    Example A:
 *      let n = 1; function inc(x) { x++; } inc(n); console.log(n);   -> 1
 *    Example B:
 *      const o = { a: 1 }; function f(obj) { obj.a = 2; } f(o); o.a  -> 2
 *    Example C:
 *      const o = { a: 1 }; function g(obj) { obj = { a: 9 }; } g(o); o.a -> 1
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the precise answer is
 *        "JavaScript is ALWAYS pass-by-value. For objects, the value that is
 *         copied is a REFERENCE (an address). This is called
 *         'call by sharing'."
 *    - Mental picture: a variable is a box.
 *        primitive box -> holds the value itself (number, string, boolean,
 *                         null, undefined, symbol, bigint)
 *        object box    -> holds an ARROW pointing to an object in the heap
 *      Passing to a function = copying the box contents into a new box
 *      (the parameter). Copying an arrow gives two arrows to the SAME object.
 *    - So:
 *        MUTATING through the parameter (obj.a = 2) -> caller sees it.
 *        REASSIGNING the parameter (obj = {...})    -> only the local arrow
 *                                                     moves; caller unaffected.
 *    - Identifying the expected output: printed values after calls.
 *    - Edge cases: arrays (objects too), strings (primitive & immutable),
 *      const objects (still mutable), nested objects inside a spread copy,
 *      array methods that mutate (sort, push, splice, reverse).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive model: "objects are passed by reference")
// ==========================================================================
/*
 * The naive statement "objects are passed by reference" correctly predicts
 * mutation, but WRONGLY predicts reassignment. In true pass-by-reference
 * (like C++ `int&`), reassigning the parameter would change the caller's
 * variable. In JS it doesn't.
 *
 * Dry run of reassignParam(o) where o -> #A { a: 1 }:
 *   | step                       | caller o | param obj        |
 *   |----------------------------|----------|------------------|
 *   | call: copy the arrow       | -> #A    | -> #A            |
 *   | obj = { a: 9 }             | -> #A    | -> #B { a: 9 }   |
 *   | return; caller reads o.a   | 1        | (gone)           |
 *
 * Time / space: O(1).
 */
function incrementPrimitive(x) {
  x++; // changes the LOCAL copy only
  return x;
}

function mutateParam(obj) {
  obj.a = 2; // follows the arrow -> changes the shared object
}

function reassignParam(obj) {
  obj = { a: 9 }; // moves the LOCAL arrow only
  return obj;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (correct model: call by sharing + safe patterns)
// ==========================================================================
/*
 * Production-quality code avoids surprising callers: functions should NOT
 * mutate their inputs unless that is their documented job. Return a new
 * object instead ("immutable update" — exactly what React/Redux expects).
 *
 * Code explanation: addItemImmutable returns a NEW cart object with a NEW
 * items array. The original cart is untouched, so React sees a new
 * reference and re-renders.
 *
 * Dry run of addItemImmutable(cart, 'pen') where cart.items = ['book']:
 *   | step                             | cart.items | result.items     |
 *   |----------------------------------|------------|------------------|
 *   | spread cart -> new outer object  | ['book']   | (shared for now) |
 *   | items: [...cart.items, 'pen']    | ['book']   | ['book','pen']   |
 *
 * Time: O(n) — copying n items; double the items, double the copy work.
 * Space: O(n) for the new array.
 * WHY it's better: no hidden side effects, easy change detection (===).
 */
function addItemMutating(cart, item) {
  cart.items.push(item); // side effect on caller's data
  return cart;
}

function addItemImmutable(cart, item) {
  return { ...cart, items: [...cart.items, item] };
}

// Strings are primitives AND immutable: methods return new strings.
function upperCaseString(s) {
  s.toUpperCase(); // result thrown away; s unchanged
  return s;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS (more output-style scenarios)
// ==========================================================================
/*
 * (a) Swapping objects inside a function does NOT swap caller's variables.
 */
function trySwap(a, b) {
  const t = a;
  a = b;
  b = t; // only local arrows swapped
}

/*
 * (b) Mixed: mutate THEN reassign. The mutation sticks, later changes don't.
 */
function mutateThenReassign(arr) {
  arr.push(4); // affects caller
  arr = [100]; // local only
  arr.push(200); // affects the new local array only
  return arr;
}

/*
 * (c) Shallow copy pitfall: spread copies only one level. Nested objects
 *     are still shared (see Q06 for deep clone).
 */
function shallowCopyPitfall() {
  const original = { name: 'A', address: { city: 'Delhi' } };
  const copy = { ...original };
  copy.name = 'B'; // independent
  copy.address.city = 'Pune'; // SHARED nested object!
  return [original.name, original.address.city];
}

/*
 * (d) Array methods: mutating vs non-mutating.
 *     Mutating:     push, pop, shift, unshift, splice, sort, reverse, fill
 *     Non-mutating: map, filter, slice, concat, toSorted, toReversed, with
 */
function sortPitfall(arr) {
  const sorted = arr.sort((x, y) => x - y); // sorts IN PLACE and returns same ref
  return sorted === arr;
}
function sortSafe(arr) {
  return arr.toSorted((x, y) => x - y); // ES2023: returns new array
}

/*
 * (e) Comparing: === on objects compares references, not contents.
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Answer: "JS is pass-by-value; for objects the value is a reference, so
 *   mutation is visible to the caller but reassignment is not." Then show
 *   Example B and C side by side. Finish with the immutable-update pattern
 *   and connect it to React state — interviewers love that link.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Why does React require new objects for state updates?
 *     React compares old vs new state with Object.is (reference). Mutating
 *     keeps the same reference -> React thinks nothing changed.
 * Q2: How do you prevent a function from mutating an object?
 *     Object.freeze (shallow), pass a copy, or use structuredClone for deep.
 * Q3: Does `const` prevent mutation? No — only reassignment.
 * Q4: Output?  let a = { x: 1 }; let b = a; b.x = 2; a = { x: 3 }; b.x
 *     -> 2. b still points to the first object.
 * Q5: Are strings passed by reference for performance?
 *     Engines may share string memory internally, but semantically they
 *     behave as values because strings are immutable.
 * Q6: What about function arguments object in sloppy mode?
 *     In sloppy mode with simple params, `arguments[0]` and the first
 *     param are linked. Strict mode removes the link. Avoid `arguments`.
 */
function followUpQ4() {
  let a = { x: 1 };
  const b = a;
  b.x = 2;
  a = { x: 3 };
  return b.x;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Saying "objects are passed by reference" and then predicting that
 *    reassigning the parameter changes the caller (it doesn't).
 * 2. Mutating props/state in React:  state.items.push(x); setState(state);
 * 3. Using sort()/reverse() on a prop array -> silently mutates parent data.
 * 4. Expecting `{...obj}` to deep copy nested objects.
 * 5. Expecting str.toUpperCase() to change `str` in place.
 * 6. Comparing two different objects with the same content using ===.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

let n = 1;
check('primitive: function returns new value', incrementPrimitive(n), 2);
check('primitive: caller unchanged', n, 1);

const o1 = { a: 1 };
mutateParam(o1);
check('object mutation visible to caller', o1.a, 2);

const o2 = { a: 1 };
const returned = reassignParam(o2);
check('reassigning param does not affect caller', [o2.a, returned.a], [1, 9]);

const cart1 = { user: 'u1', items: ['book'] };
addItemMutating(cart1, 'pen');
check('mutating add changes original', cart1.items, ['book', 'pen']);

const cart2 = { user: 'u1', items: ['book'] };
const cart3 = addItemImmutable(cart2, 'pen');
check('immutable add keeps original', cart2.items, ['book']);
check('immutable add returns new data', cart3.items, ['book', 'pen']);
check('immutable add -> new references', [cart2 === cart3, cart2.items === cart3.items], [false, false]);

const s = 'hello';
check('strings are immutable', upperCaseString(s), 'hello');

let p = { id: 1 };
let q = { id: 2 };
trySwap(p, q);
check('swap inside function does nothing', [p.id, q.id], [1, 2]);

const nums = [1, 2, 3];
const local = mutateThenReassign(nums);
check('mutate then reassign: caller', nums, [1, 2, 3, 4]);
check('mutate then reassign: local', local, [100, 200]);

check('shallow copy shares nested', shallowCopyPitfall(), ['A', 'Pune']);

const toSort = [3, 1, 2];
check('sort returns same reference', sortPitfall(toSort), true);
check('sort mutated input', toSort, [1, 2, 3]);
const keep = [3, 1, 2];
check('toSorted returns new array', sortSafe(keep), [1, 2, 3]);
check('toSorted keeps input', keep, [3, 1, 2]);

check('follow-up Q4', followUpQ4(), 2);
check('=== compares references', [{ a: 1 } === { a: 1 }, o1 === o1], [false, true]);
