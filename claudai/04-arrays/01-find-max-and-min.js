/**
 * ==========================================================================
 * Arrays | Q01: Find Max and Min in an Array
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array of numbers, return the largest and the smallest value.
 *
 *    Examples:
 *      [3, 7, 1, 9, 4]     -> { max: 9, min: 1 }
 *      [-5, -2, -9]        -> { max: -2, min: -9 }
 *      [42]                -> { max: 42, min: 42 }
 *
 *    Constraints:
 *      - Array may contain negative numbers.
 *      - Array may be empty (decide what to return -> we return { max: undefined, min: undefined }).
 *      - Array can be very large (100k+ items).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "Look at every number once and remember the
 *      biggest and smallest seen so far." Ask the interviewer:
 *        * What should happen for an empty array? (undefined? throw? Infinity?)
 *        * Can the array contain non-numbers (strings, null, NaN)?
 *        * Do they want both values in one pass or two separate functions?
 *    - Identifying the expected output: an object { max, min } (or a tuple).
 *    - Thinking about a solution: simplest idea = sort and take ends (O(n log n)).
 *      Better = one loop tracking two variables (O(n)). The trick is to start
 *      with the FIRST element, not with 0 (0 breaks all-negative arrays).
 *    - Edge cases to consider: empty array, single element, all negatives,
 *      duplicates of the max, very large arrays (Math.max(...arr) stack limit),
 *      NaN inside the array (Math.max returns NaN).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (sort, then take both ends)
// ==========================================================================
/*
 * Logic: If the array is sorted ascending, the smallest number sits at index 0
 * and the largest at the last index.
 *
 * Code explanation:
 *   - Copy the array with [...arr] so we don't mutate the caller's data.
 *   - sort((a, b) => a - b) — numeric comparator. WITHOUT it, sort compares
 *     strings: [10, 9, 1].sort() -> [1, 10, 9].
 *   - Read first and last element.
 *
 * Dry run on [3, 7, 1, 9, 4]:
 *   sorted = [1, 3, 4, 7, 9]
 *   min = sorted[0] = 1, max = sorted[4] = 9
 *
 * Time complexity: O(n log n) — sorting does more work than needed; if the
 *   array doubles, work grows a bit more than double.
 * Space complexity: O(n) — we copy the array.
 */
function findMaxMinBrute(arr) {
  if (arr.length === 0) return { max: undefined, min: undefined };
  const sorted = [...arr].sort((a, b) => a - b);
  return { max: sorted[sorted.length - 1], min: sorted[0] };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (single loop)
// ==========================================================================
/*
 * Why improve: we don't need the whole order, only two numbers. Sorting does
 * extra work.
 *
 * Logic: Start with max = min = arr[0]. Walk the rest of the array; if a number
 * is bigger than max, it becomes the new max; if smaller than min, new min.
 *
 * Code explanation:
 *   - Guard empty array.
 *   - Initialise both trackers with arr[0] (NOT 0, NOT -Infinity is also ok but
 *     arr[0] is the cleanest because it is a real value from the array).
 *   - One for loop from index 1.
 *
 * Dry run on [3, 7, 1, 9, 4]:
 *   | i | arr[i] | max | min |
 *   |---|--------|-----|-----|
 *   | - |   -    |  3  |  3  |  (init)
 *   | 1 |   7    |  7  |  3  |
 *   | 2 |   1    |  7  |  1  |
 *   | 3 |   9    |  9  |  1  |
 *   | 4 |   4    |  9  |  1  |
 *
 * Time complexity: O(n) — each element is looked at once; double the array,
 *   double the work.
 * Space complexity: O(1) — only two variables, regardless of input size.
 *
 * WHY it works: max/min only depend on comparing each element with the best
 * seen so far — the "running best" pattern you will reuse in many problems
 * (Kadane, stock buy/sell, second largest...).
 */
function findMaxMinOptimized(arr) {
  if (arr.length === 0) return { max: undefined, min: undefined };
  let max = arr[0];
  let min = arr[0];
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] > max) max = arr[i];
    if (arr[i] < min) min = arr[i];
  }
  return { max, min };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Math.max / Math.min with spread
 *     Pros: one line, very readable, what most people write in real code.
 *     Cons: spread passes EVERY element as a function argument. Engines have a
 *       limit on the number of arguments (call stack size). With a few hundred
 *       thousand elements V8 throws "RangeError: Maximum call stack size exceeded".
 *       Also: Math.max() with no args = -Infinity, Math.min() = Infinity.
 *       Also two passes over the array (one for max, one for min).
 */
function findMaxMinSpread(arr) {
  if (arr.length === 0) return { max: undefined, min: undefined };
  return { max: Math.max(...arr), min: Math.min(...arr) };
}

/*
 * (b) reduce — functional style, single pass, no stack limit.
 *     Pros: no argument-count limit; one pass; looks "modern".
 *     Cons: slightly harder to read; creating a new object each step is
 *       wasteful (we mutate the accumulator instead — fine since it is ours).
 */
function findMaxMinReduce(arr) {
  if (arr.length === 0) return { max: undefined, min: undefined };
  return arr.reduce(
    (acc, n) => {
      if (n > acc.max) acc.max = n;
      if (n < acc.min) acc.min = n;
      return acc;
    },
    { max: arr[0], min: arr[0] }
  );
}

/*
 * (c) for...of version — same as Approach 2, just more readable.
 */
function findMaxMinForOf(arr) {
  let max = -Infinity;
  let min = Infinity;
  for (const n of arr) {
    if (n > max) max = n;
    if (n < min) min = n;
  }
  return arr.length ? { max, min } : { max: undefined, min: undefined };
}

/*
 * (d) Pair-comparison trick (fewer comparisons: ~1.5n instead of 2n).
 *     Compare elements in pairs: the bigger of the pair is compared only with
 *     max, the smaller only with min. Classic "what if comparisons are
 *     expensive?" follow-up. Same O(n) but a smaller constant.
 */
function findMaxMinPairs(arr) {
  const n = arr.length;
  if (n === 0) return { max: undefined, min: undefined };
  let max, min, i;
  if (n % 2 === 0) {
    max = Math.max(arr[0], arr[1]);
    min = Math.min(arr[0], arr[1]);
    i = 2;
  } else {
    max = min = arr[0];
    i = 1;
  }
  for (; i < n; i += 2) {
    const big = arr[i] > arr[i + 1] ? arr[i] : arr[i + 1];
    const small = arr[i] > arr[i + 1] ? arr[i + 1] : arr[i];
    if (big > max) max = big;
    if (small < min) min = small;
  }
  return { max, min };
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Write the single loop (Approach 2). Mention Math.max(...arr) as the
 *   one-liner you'd use for small arrays, and say WHY it can crash on huge
 *   arrays. That shows you know both the idiom and its limits.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Why not initialise max with 0?
 *     A: For [-5, -2] the answer would wrongly be 0. Use arr[0] or -Infinity.
 * Q2: Will Math.max(...arr) work for 1 million numbers?
 *     A: No, likely RangeError (too many arguments). Use a loop or reduce.
 *     Math.max.apply(null, arr) has the same problem.
 * Q3: What does Math.max() return with no arguments?
 *     A: -Infinity (and Math.min() returns Infinity) — identity values.
 * Q4: What if the array has NaN or strings?
 *     A: Math.max returns NaN if any value is NaN. Comparisons with NaN are
 *     always false, so the loop silently ignores NaN unless arr[0] is NaN.
 *     Filter with Number.isFinite first if input is dirty.
 * Q5: Return the INDEX of the max instead of the value?
 *     A: Track maxIndex instead; compare arr[i] > arr[maxIndex].
 * Q6: Find max in an array of objects, e.g. the oldest user?
 *     A: reduce((best, u) => (u.age > best.age ? u : best)).
 * Q7: Can you do it with fewer than 2n comparisons?
 *     A: Yes, pair comparison ~3n/2 (see findMaxMinPairs).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Initialising with 0:  let max = 0;  -> wrong for all-negative arrays.
 * 2. Sorting without comparator: [10, 9, 1].sort() -> [1, 10, 9] (string sort).
 * 3. Using else-if between max and min checks when initialised with
 *    -Infinity/Infinity: the first element must update BOTH.
 *      if (n > max) max = n; else if (n < min) min = n;  // bug for [5]: min stays Infinity
 * 4. Math.max(arr) (forgetting spread) -> NaN, because the array is converted
 *    to a single value.
 * 5. Spreading huge arrays -> RangeError: Maximum call stack size exceeded.
 * 6. Mutating input with arr.sort() — sort works in place; copy first.
 * 7. Not handling the empty array (returns -Infinity / Infinity silently).
 */

// ==========================================================================
// 7. RUN & TEST   (node 01-find-max-and-min.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const approaches = {
  findMaxMinBrute,
  findMaxMinOptimized,
  findMaxMinSpread,
  findMaxMinReduce,
  findMaxMinForOf,
  findMaxMinPairs,
};

const cases = [
  [[3, 7, 1, 9, 4], { max: 9, min: 1 }],
  [[-5, -2, -9], { max: -2, min: -9 }],
  [[42], { max: 42, min: 42 }],
  [[5, 5, 5], { max: 5, min: 5 }],
  [[2, 8], { max: 8, min: 2 }],
  [[], { max: undefined, min: undefined }],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}(${JSON.stringify(input)})`, fn(input), expected);
  }
}

// Stack-limit demonstration: Math.max(...huge) throws, the loop does not.
const huge = Array.from({ length: 1_000_000 }, (_, i) => (i * 7919) % 1_000_003);
try {
  Math.max(...huge);
  console.log("INFO - Math.max(...1e6 items) did not throw on this engine");
} catch (e) {
  console.log(`INFO - Math.max(...1e6 items) threw: ${e.constructor.name}: ${e.message}`);
}
const big = findMaxMinOptimized(huge);
check("findMaxMinOptimized on 1e6 items equals reduce result", big, findMaxMinReduce(huge));
