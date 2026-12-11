/**
 * ==========================================================================
 * JS Fundamentals | Q07: Deep Equal — isDeepEqual(a, b)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write isDeepEqual(a, b) that returns true when two values have the same
 *    structure and the same primitive values, even if they are different
 *    object references.
 *
 *      isDeepEqual({ a: [1, 2] }, { a: [1, 2] })     -> true
 *      isDeepEqual({ a: 1 }, { a: 1, b: undefined }) -> false (different keys)
 *      isDeepEqual(NaN, NaN)                         -> true
 *      isDeepEqual(new Date(0), new Date(0))         -> true
 *      isDeepEqual([1, 2], { 0: 1, 1: 2 })           -> false (array vs object)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: `===` compares references for objects.
 *      We need a STRUCTURAL comparison. Ask the interviewer:
 *        * Should NaN equal NaN? (usually yes)  Should +0 equal -0? (usually yes)
 *        * Do we need Date / RegExp / Map / Set support?
 *        * Should prototypes matter (class A vs plain object)?
 *        * Circular references possible?
 *    - Identifying the expected output: boolean.
 *    - Thinking about a solution: recursion again.
 *        "If both are primitives -> compare directly.
 *         If both are objects -> same kind? same keys? then compare each
 *         key's value recursively."
 *      Fail FAST: check cheap things (reference, type, key count) first.
 *    - Edge cases: null vs object, array vs object with numeric keys,
 *      different key ORDER (should still be equal), missing key vs key with
 *      undefined, NaN, Dates, nested arrays, cycles.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (JSON.stringify comparison)
// ==========================================================================
/*
 * Logic: turn both into JSON strings and compare the strings.
 *
 * Why it's flawed:
 *   - Key order matters: {a:1,b:2} vs {b:2,a:1} -> different strings -> false.
 *   - undefined keys disappear: {a:1} vs {a:1,b:undefined} -> true (wrong).
 *   - NaN becomes null: [NaN] vs [null] -> true (wrong).
 *   - Dates become strings, Map/Set become {} -> Map(1->2) equals Map() (wrong).
 *   - Circular refs throw.
 *
 * Dry run: isDeepEqualJSON({a:1,b:2}, {b:2,a:1})
 *   '{"a":1,"b":2}' vs '{"b":2,"a":1}' -> false   (but they ARE equal)
 *
 * Time: O(n) to stringify both. Space: O(n) for the strings.
 */
function isDeepEqualJSON(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (recursive structural comparison)
// ==========================================================================
/*
 * Logic step by step:
 *   1. Object.is(a, b) -> true. Covers same reference, equal primitives,
 *      NaN === NaN. (We also treat +0 and -0 as equal with a === check.)
 *   2. If either is not an object (or is null) -> false (they differ).
 *   3. Different prototypes -> false (array vs object, Date vs object).
 *   4. Date: compare getTime(). RegExp: compare source + flags.
 *   5. Map: same size; every key in a exists in b with a deep-equal value.
 *      Set: same size; every item of a has a deep-equal item in b.
 *   6. Arrays / objects: same number of own keys, every key of a exists
 *      in b, and values are deep-equal.
 *   7. Cycles: keep a WeakMap of pairs we are currently comparing; if we
 *      meet the same pair again, assume true (it's being checked higher up).
 *
 * Dry run isDeepEqual({ x: [1, 2] }, { x: [1, 2] }):
 *   | call                    | step                                  | result |
 *   |-------------------------|---------------------------------------|--------|
 *   | eq(objA, objB)          | not same ref, both objects, keys ['x']|        |
 *   |   eq([1,2], [1,2])      | both arrays, length 2                 |        |
 *   |     eq(1, 1)            | Object.is                             | true   |
 *   |     eq(2, 2)            | Object.is                             | true   |
 *   |   -> true               |                                       | true   |
 *   | -> true                 |                                       | true   |
 *
 * Time: O(n) — each nested value is compared once (n = total values).
 *       Sets with object items are O(n^2) in the worst case (we must search
 *       for a matching item).
 * Space: O(d) recursion depth + O(n) for the cycle-tracking WeakMap.
 */
function isDeepEqual(a, b, seen = new WeakMap()) {
  // 1. identical or both NaN (Object.is) or +0/-0 (===)
  if (a === b || Object.is(a, b)) return true;

  // 2. any primitive left means they differ
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;

  // 3. different kinds of object
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;

  // 7. cycle protection: are we already comparing a with b (higher up the
  //    call stack)? Then assume equal; the outer call decides the result.
  if (seen.get(a) === b) return true;
  seen.set(a, b);
  const result = compareObjects(a, b, seen);
  seen.delete(a); // the pair is no longer "in progress"
  return result;
}

function compareObjects(a, b, seen) {
  // 4. Date & RegExp
  if (a instanceof Date) return a.getTime() === b.getTime();
  if (a instanceof RegExp) return a.source === b.source && a.flags === b.flags;

  // 5. Map & Set
  if (a instanceof Map) {
    if (a.size !== b.size) return false;
    for (const [key, val] of a) {
      if (!b.has(key) || !isDeepEqual(val, b.get(key), seen)) return false;
    }
    return true;
  }
  if (a instanceof Set) {
    if (a.size !== b.size) return false;
    for (const item of a) {
      if (b.has(item)) continue; // fast path for primitives / same refs
      let found = false;
      for (const other of b) {
        if (isDeepEqual(item, other, seen)) {
          found = true;
          break;
        }
      }
      if (!found) return false;
    }
    return true;
  }

  // 6. arrays and plain objects
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
    if (!isDeepEqual(a[key], b[key], seen)) return false;
  }
  return true;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Minimal interview version — objects/arrays/primitives only, using
 *     every(). Short and readable; good as a FIRST answer, then extend.
 */
function isDeepEqualSimple(a, b) {
  if (a === b) return true;
  if (Number.isNaN(a) && Number.isNaN(b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  return (
    keysA.length === keysB.length &&
    keysA.every((k) => Object.prototype.hasOwnProperty.call(b, k) && isDeepEqualSimple(a[k], b[k]))
  );
}

/*
 * (b) Iterative with a queue of pairs (no recursion; safe for very deep
 *     data). Objects/arrays/primitives.
 */
function isDeepEqualIterative(x, y) {
  const queue = [[x, y]];
  while (queue.length) {
    const [a, b] = queue.pop();
    if (a === b || Object.is(a, b)) continue;
    if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    const keysA = Object.keys(a);
    if (keysA.length !== Object.keys(b).length) return false;
    for (const k of keysA) {
      if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
      queue.push([a[k], b[k]]);
    }
  }
  return true;
}

/*
 * (c) Node's built-in: require('node:util').isDeepStrictEqual — in real
 *     projects use lodash `isEqual` or the platform util. (Not used here to
 *     keep the file dependency-free.)
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Start with isDeepEqualSimple (5 minutes), explain each guard, then say
 *   how you'd extend it for Date/Map/Set/cycles (approach 2). Mention why
 *   JSON.stringify is wrong — key order & undefined are the killer examples.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Where is deep equality used in React?
 *     React itself uses SHALLOW comparison (React.memo, PureComponent).
 *     Deep comparisons are expensive; custom areEqual functions or
 *     useMemo/useCallback stability are preferred.
 * Q2: Write shallowEqual (one level) — used by React.memo.
 *     Same key count, and Object.is for each key's value. (See below.)
 * Q3: Should { a: undefined } equal {}?  By strict rules no (different key
 *     sets). Some libraries treat them equal — clarify with interviewer.
 * Q4: How to make the Set comparison faster?
 *     Primitives via has() (O(1)); only object items need the O(n) search.
 * Q5: How do you handle circular structures?
 *     Track pairs being compared (WeakMap a -> b); revisit -> assume true.
 * Q6: Should class instances with same data but different classes be equal?
 *     Usually no -> compare prototypes (we do).
 */
function shallowEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  const keysA = Object.keys(a);
  if (keysA.length !== Object.keys(b).length) return false;
  return keysA.every((k) => Object.prototype.hasOwnProperty.call(b, k) && Object.is(a[k], b[k]));
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting typeof null === 'object' -> Object.keys(null) throws.
 * 2. Checking only keys of `a` -> {a:1} vs {a:1,b:2} returns true. Always
 *    compare key COUNTS too.
 * 3. Using `b[key] !== undefined` instead of hasOwnProperty ->
 *    {a: undefined} vs {b: undefined} returns true.
 * 4. Treating [] and {} as equal (both have zero keys).
 * 5. NaN !== NaN -> isDeepEqual([NaN], [NaN]) wrongly false with ===.
 * 6. Comparing Dates via keys (Dates have no own keys -> all Dates "equal").
 * 7. Using JSON.stringify (key order / undefined / NaN problems).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const basicCases = [
  ['same primitives', 1, 1, true],
  ['different primitives', 1, 2, false],
  ['string vs number', '1', 1, false],
  ['NaN vs NaN', NaN, NaN, true],
  ['+0 vs -0', 0, -0, true],
  ['null vs null', null, null, true],
  ['null vs {}', null, {}, false],
  ['nested equal', { a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }, true],
  ['nested different', { a: [1, { b: 2 }] }, { a: [1, { b: 3 }] }, false],
  ['key order irrelevant', { a: 1, b: 2 }, { b: 2, a: 1 }, true],
  ['extra key', { a: 1 }, { a: 1, b: 2 }, false],
  ['undefined key vs missing', { a: 1 }, { a: 1, b: undefined }, false],
  ['undefined in different keys', { a: undefined }, { b: undefined }, false],
  ['array vs object', [1, 2], { 0: 1, 1: 2 }, false],
  ['empty array vs empty object', [], {}, false],
  ['arrays different length', [1, 2], [1, 2, 3], false],
  ['array of NaN', [NaN], [NaN], true],
];

for (const [label, a, b, expected] of basicCases) {
  check(`isDeepEqual: ${label}`, isDeepEqual(a, b), expected);
  check(`isDeepEqualSimple: ${label}`, isDeepEqualSimple(a, b), expected);
  check(`isDeepEqualIterative: ${label}`, isDeepEqualIterative(a, b), expected);
}

check('Date equal', isDeepEqual(new Date(0), new Date(0)), true);
check('Date different', isDeepEqual(new Date(0), new Date(1)), false);
check('RegExp', [isDeepEqual(/a/g, /a/g), isDeepEqual(/a/g, /a/i)], [true, false]);
check('Map equal', isDeepEqual(new Map([['k', { v: 1 }]]), new Map([['k', { v: 1 }]])), true);
check('Map different', isDeepEqual(new Map([['k', 1]]), new Map([['k', 2]])), false);
check('Set with objects', isDeepEqual(new Set([1, { a: 1 }]), new Set([{ a: 1 }, 1])), true);
check('Set different', isDeepEqual(new Set([1, 2]), new Set([1, 3])), false);
class A {
  constructor() {
    this.x = 1;
  }
}
check('class instance vs plain object', isDeepEqual(new A(), { x: 1 }), false);

const c1 = { name: 'c' };
c1.self = c1;
const c2 = { name: 'c' };
c2.self = c2;
check('circular structures equal', isDeepEqual(c1, c2), true);
const c3 = { name: 'd' };
c3.self = c3;
check('circular structures different', isDeepEqual(c1, c3), false);

// JSON approach failures (documented)
check('JSON fails on key order', isDeepEqualJSON({ a: 1, b: 2 }, { b: 2, a: 1 }), false);
check('JSON wrongly equal with undefined', isDeepEqualJSON({ a: 1 }, { a: 1, b: undefined }), true);
check('JSON wrongly equal NaN vs null', isDeepEqualJSON([NaN], [null]), true);

const shared = { z: 1 };
check('shallowEqual same refs', shallowEqual({ a: shared }, { a: shared }), true);
check('shallowEqual different nested refs', shallowEqual({ a: { z: 1 } }, { a: { z: 1 } }), false);
