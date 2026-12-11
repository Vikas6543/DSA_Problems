/**
 * ==========================================================================
 * Searching & Sorting | Q01: Linear Search
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array `arr` and a value `target`, return the index of the
 *    FIRST occurrence of target, or -1 if it is not present.
 *    The array is NOT sorted.
 *
 *    Examples:
 *      linearSearch([4, 2, 7, 2], 2) -> 1
 *      linearSearch([4, 2, 7], 9)    -> -1
 *      linearSearch([], 1)           -> -1
 *
 *    Constraints: arr can hold any values; compare with strict equality.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "Is the array sorted?" (if yes, binary
 *      search is better), "First or last occurrence? Or all indices?",
 *      "What should I return if not found?" (-1 is the JS convention,
 *      like indexOf), "What about NaN or objects?"
 *
 *    - Identifying the expected output: a number — an index or -1.
 *
 *    - Thinking about a solution: Without order, there is no shortcut: the
 *      target could be anywhere, so in the worst case you MUST look at every
 *      element. Walk left to right, return as soon as you find it.
 *      The "optimisation" interviewers look for is about early exit,
 *      knowing the built-ins and their quirks (NaN), and knowing WHEN to
 *      switch to a Set/Map or binary search.
 *
 *    - Edge cases to consider: empty array, target at index 0, target at
 *      the last index, duplicates, not present, NaN, objects (compared by
 *      reference), sparse arrays.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (classic for loop)
// ==========================================================================
/*
 * Logic: check arr[0], arr[1], ... ; return the index on the first match;
 * if the loop ends, return -1.
 *
 * Dry run linearSearch([4, 2, 7, 2], 2):
 *   | i | arr[i] | arr[i] === 2 ? |
 *   | 0 |   4    |      no        |
 *   | 1 |   2    |      YES -> return 1 (stop early)
 *
 * Time: O(n) — worst case (not found / last) checks all n elements; if the
 * array doubles, the work doubles. Best case O(1) (first element).
 * Average: about n/2 checks, still O(n).
 * Space: O(1) — one loop counter.
 */
function linearSearch(arr, target) {
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] === target) return i; // early exit
  }
  return -1;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (handle NaN, search from both ends, use a Set/Map for repeated lookups)
// ==========================================================================
/*
 * For ONE search on unsorted data, O(n) is optimal — you cannot do better.
 * What we CAN improve:
 *
 * a) Correctness for NaN: NaN === NaN is false, so approach 1 can never
 *    find NaN. Use Object.is (or Number.isNaN) for a "SameValueZero" check —
 *    the same rule Array.prototype.includes uses.
 *
 * b) Two-pointer search from both ends: checks arr[left] and arr[right]
 *    each iteration — about n/2 iterations. Still O(n) (constants don't
 *    matter in Big O) but returns faster if the target is near the end.
 *    Note: must still return the FIRST occurrence, so we only return early
 *    from the left side; a right-side match is remembered as a candidate.
 *
 * c) MANY searches on the same data: build a Map value -> first index once
 *    (O(n)), then every lookup is O(1). This is the real-world optimisation
 *    ("Did you search inside a loop? Use a Map/Set").
 *
 * Time: a) O(n)  b) O(n) with ~n/2 iterations  c) O(n) build + O(1) per query
 * Space: a) O(1) b) O(1) c) O(n) for the Map.
 */
function sameValueZero(a, b) {
  return a === b || (Number.isNaN(a) && Number.isNaN(b));
}

function linearSearchSafe(arr, target) {
  for (let i = 0; i < arr.length; i++) {
    if (sameValueZero(arr[i], target)) return i;
  }
  return -1;
}

function linearSearchTwoEnds(arr, target) {
  let left = 0;
  let right = arr.length - 1;
  let found = -1; // best index seen from the right side
  while (left <= right) {
    if (sameValueZero(arr[left], target)) return left; // left match is always the first
    if (sameValueZero(arr[right], target)) found = right; // remember, keep looking left
    left++;
    right--;
  }
  return found;
}

function buildIndexMap(arr) {
  const map = new Map();
  arr.forEach((value, i) => {
    if (!map.has(value)) map.set(value, i); // keep FIRST index (Map uses SameValueZero, so NaN works)
  });
  return (target) => (map.has(target) ? map.get(target) : -1);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) arr.indexOf(target)   — uses ===, so indexOf(NaN) is ALWAYS -1.
 * B) arr.includes(target)  — returns boolean; uses SameValueZero, finds NaN.
 * C) arr.findIndex(fn)     — search by condition: arr.findIndex(u => u.id === 3).
 *    Also find(), findLast(), findLastIndex() (ES2023).
 * D) Recursion — linearSearchRec(arr, target, i) — teaching only; O(n) stack.
 * E) Find ALL indices — loop and collect, or reduce.
 *
 * Pros/cons: built-ins are shortest and well-optimised; hand-written loops
 * show you understand the algorithm. Objects are compared by REFERENCE:
 * [{a:1}].indexOf({a:1}) === -1 — use findIndex with a condition.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write the for loop (approach 1) in 30
 * seconds, state O(n)/O(1), then mention NaN + indexOf vs includes, and
 * "if we search many times, build a Map/Set first" — that's what
 * separates a 4-YOE answer from a junior one.
 */
const linearSearchIndexOf = (arr, target) => arr.indexOf(target);
const linearSearchFindIndex = (arr, target) => arr.findIndex((x) => sameValueZero(x, target));

function linearSearchRec(arr, target, i = 0) {
  if (i >= arr.length) return -1; // base: ran out
  if (sameValueZero(arr[i], target)) return i; // base: found
  return linearSearchRec(arr, target, i + 1);
}

function findAllIndices(arr, target) {
  return arr.reduce((acc, x, i) => (sameValueZero(x, target) ? [...acc, i] : acc), []);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. When would you use linear search over binary search?
 *    -> Unsorted data, tiny arrays, linked lists (no random access), or a
 *       single search (sorting first costs O(n log n) > O(n)).
 *
 * 2. Why does [NaN].indexOf(NaN) return -1 but [NaN].includes(NaN) true?
 *    -> indexOf uses ===; includes uses SameValueZero (treats NaN as equal).
 *
 * 3. How to search an array of objects by property?
 *    -> findIndex / find with a predicate.
 *
 * 4. Search for many targets in the same array?
 *    -> Build a Set (existence) or Map (index) once: O(n + q) instead of O(n*q).
 *
 * 5. What's a "sentinel" linear search?
 *    -> Put the target at the end so the loop needn't check `i < n` each
 *       time; a micro-optimisation from C. Don't do it in JS (mutates input).
 *
 * 6. Last occurrence? -> loop from the end, or arr.lastIndexOf / findLastIndex.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Returning -1 inside the loop:
 *      for (...) { if (arr[i] === t) return i; else return -1; }  // only checks index 0!
 *
 * 2. Using `if (arr.indexOf(x))` as a boolean — index 0 is falsy and -1 is
 *    truthy. Use `!== -1` or includes().
 *
 * 3. Using == instead of === : linearSearch([0], '') would match with ==.
 *
 * 4. Expecting indexOf to find objects by content.
 *
 * 5. Calling indexOf/includes inside another loop -> hidden O(n^2).
 *    Convert to a Set first.
 *
 * 6. Using for...in on arrays — iterates string keys and inherited props.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const cases = [
  [[4, 2, 7, 2], 2, 1],
  [[4, 2, 7], 9, -1],
  [[], 1, -1],
  [[5], 5, 0],
  [[1, 2, 3, 4, 5], 5, 4],
  [[1, 2, 3, 2, 1], 1, 0],
  [['a', 'b'], 'b', 1],
];
const fns = { linearSearch, linearSearchSafe, linearSearchTwoEnds, linearSearchIndexOf, linearSearchFindIndex, linearSearchRec };
for (const [name, fn] of Object.entries(fns)) {
  for (const [arr, t, expected] of cases) check(`${name}(${JSON.stringify(arr)}, ${JSON.stringify(t)})`, fn(arr, t), expected);
}

console.log('--- NaN handling ---');
check('linearSearch([1, NaN], NaN) (=== fails)', linearSearch([1, NaN], NaN), -1);
check('indexOf NaN', [1, NaN].indexOf(NaN), -1);
check('includes NaN', [1, NaN].includes(NaN), true);
check('linearSearchSafe([1, NaN], NaN)', linearSearchSafe([1, NaN], NaN), 1);
check('linearSearchTwoEnds([NaN, 1, NaN], NaN)', linearSearchTwoEnds([NaN, 1, NaN], NaN), 0);

console.log('--- Map for repeated lookups ---');
const lookup = buildIndexMap([10, 20, 30, 20, NaN]);
check('lookup(20) first index', lookup(20), 1);
check('lookup(99)', lookup(99), -1);
check('lookup(NaN)', lookup(NaN), 4);

console.log('--- misc ---');
check('findAllIndices([1,2,1,3,1], 1)', findAllIndices([1, 2, 1, 3, 1], 1), [0, 2, 4]);
const users = [{ id: 1 }, { id: 3 }];
check('indexOf object literal is -1', users.indexOf({ id: 3 }), -1);
check('findIndex by property', users.findIndex((u) => u.id === 3), 1);
