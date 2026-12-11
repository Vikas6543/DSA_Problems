/**
 * ==========================================================================
 * Arrays | Q02: Find the Second Largest Element
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array of numbers, return the second largest DISTINCT value.
 *    If it does not exist, return null.
 *
 *    Examples:
 *      [12, 35, 1, 10, 34, 1] -> 34
 *      [10, 10, 10]           -> null   (no distinct second value)
 *      [5, 9, 9, 7]           -> 7      (duplicates of the max don't count)
 *
 *    Constraints:
 *      - Negative numbers allowed.
 *      - Array length can be 0, 1 or very large.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "the number that would be in 2nd place if
 *      we ranked unique values". ASK: should duplicates count? For [9, 9, 7]
 *      is the answer 9 or 7? Most interviewers mean DISTINCT -> 7. Also ask
 *      what to return when it doesn't exist (null / -1 / -Infinity).
 *    - Identifying the expected output: a single number or null.
 *    - Thinking about a solution: sort descending and pick the first value that
 *      is different from the max -> O(n log n). Better: one pass keeping two
 *      variables `first` and `second` -> O(n).
 *    - Edge cases to consider: empty array, one element, all equal, max
 *      appears multiple times, negative numbers, second largest is at index 0.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (sort descending, skip duplicates of max)
// ==========================================================================
/*
 * Logic: Sort from big to small. The first element is the max. Walk forward
 * until you find a value smaller than the max — that is the second largest.
 *
 * Code explanation:
 *   - Copy + sort descending (b - a).
 *   - Loop from index 1, return the first value !== sorted[0].
 *   - If none found, return null.
 *
 * Dry run on [5, 9, 9, 7]:
 *   sorted = [9, 9, 7, 5]
 *   i=1: 9 === 9 -> skip
 *   i=2: 7 !== 9 -> return 7
 *
 * NOTE: the very common "return sorted[1]" is WRONG for [9, 9, 7] (returns 9).
 *
 * Time complexity: O(n log n) because of sort.
 * Space complexity: O(n) for the copy.
 */
function secondLargestBrute(arr) {
  if (arr.length < 2) return null;
  const sorted = [...arr].sort((a, b) => b - a);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] !== sorted[0]) return sorted[i];
  }
  return null;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (single pass, two trackers)
// ==========================================================================
/*
 * Why improve: sorting orders ALL elements; we only need the top two.
 *
 * Logic: keep `first` (largest so far) and `second` (second largest so far),
 * both starting at -Infinity. For each number n:
 *   - n > first           -> old first becomes second, n becomes first.
 *   - first > n > second  -> n becomes second. (strictly less than first,
 *                            so duplicates of max are ignored)
 *   - otherwise ignore.
 *
 * Dry run on [12, 35, 1, 10, 34, 1]:
 *   | n  | first | second |
 *   |----|-------|--------|
 *   | -  | -Inf  | -Inf   |
 *   | 12 | 12    | -Inf   |
 *   | 35 | 35    | 12     |
 *   | 1  | 35    | 12     |
 *   | 10 | 35    | 12     |
 *   | 34 | 35    | 34     |
 *   | 1  | 35    | 34     |  -> 34
 *
 * Time complexity: O(n) — one pass. Space: O(1) — two variables.
 *
 * WHY it works: at every step `first` and `second` are the top two distinct
 * values of the prefix we have seen. Each new number can only change those
 * two slots in the ways listed above, so the invariant holds until the end.
 */
function secondLargestOptimized(arr) {
  let first = -Infinity;
  let second = -Infinity;
  for (const n of arr) {
    if (n > first) {
      second = first;
      first = n;
    } else if (n > second && n < first) {
      second = n;
    }
  }
  return second === -Infinity ? null : second;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Set + sort — remove duplicates first, then index 1.
 *     Pros: very short, obviously correct about duplicates.
 *     Cons: O(n log n), extra memory.
 */
function secondLargestSet(arr) {
  const unique = [...new Set(arr)].sort((a, b) => b - a);
  return unique.length >= 2 ? unique[1] : null;
}

/*
 * (b) Two passes — find max, then find the largest value that is < max.
 *     Pros: very easy to explain, still O(n), O(1) space.
 *     Cons: reads the array twice (still linear).
 */
function secondLargestTwoPass(arr) {
  let max = -Infinity;
  for (const n of arr) if (n > max) max = n;
  let second = -Infinity;
  for (const n of arr) if (n < max && n > second) second = n;
  return second === -Infinity ? null : second;
}

/*
 * (c) reduce — same logic as Approach 2 in functional form.
 */
function secondLargestReduce(arr) {
  const [, second] = arr.reduce(
    ([first, second], n) => {
      if (n > first) return [n, first];
      if (n < first && n > second) return [first, n];
      return [first, second];
    },
    [-Infinity, -Infinity]
  );
  return second === -Infinity ? null : second;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Approach 2 (single pass). Clarify the duplicate rule first, then say
 *   "brute force is sort, but that's O(n log n); I can do it in one pass".
 *   The two-pass version is a great fallback if you get nervous — still O(n).
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: What if duplicates SHOULD count ([9, 9, 7] -> 9)?
 *     A: Change `n > second && n < first` to `n > second` (and handle n === first
 *        by pushing into second). Or simply sorted[1].
 * Q2: Find the k-th largest?
 *     A: Sort (O(n log n)), or a min-heap of size k (O(n log k)), or
 *        Quickselect (average O(n)).
 * Q3: Find the second smallest?
 *     A: Mirror the logic with Infinity and `<`.
 * Q4: What if the array contains -Infinity as a real value?
 *     A: Using -Infinity as "not found" breaks. Use null/undefined sentinels
 *        or a `found` flag.
 * Q5: Return the index instead of the value?
 *     A: Track firstIdx / secondIdx instead of values.
 * Q6: Do it on a stream of numbers (can't store them)?
 *     A: Approach 2 works perfectly — it only needs O(1) memory.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `return arr.sort((a,b)=>b-a)[1]` -> wrong when max is duplicated, and
 *    mutates the input.
 * 2. Initialising first/second with 0 -> wrong for negative arrays.
 * 3. Forgetting to move old `first` into `second` when a new max appears:
 *      if (n > first) first = n;   // second never gets the old max
 * 4. Using `n >= first` -> duplicates of max push the max into second.
 * 5. Missing the `n < first` check in the else-if -> duplicates of the max
 *    become second (if first was set later).
 * 6. Not handling "no second largest" (all equal / length < 2).
 */

// ==========================================================================
// 7. RUN & TEST   (node 02-find-second-largest.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const approaches = {
  secondLargestBrute,
  secondLargestOptimized,
  secondLargestSet,
  secondLargestTwoPass,
  secondLargestReduce,
};

const cases = [
  [[12, 35, 1, 10, 34, 1], 34],
  [[10, 10, 10], null],
  [[5, 9, 9, 7], 7],
  [[-1, -5, -3], -3],
  [[7], null],
  [[], null],
  [[34, 35], 34],
  [[1, 2, 2, 2], 1],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}(${JSON.stringify(input)})`, fn(input), expected);
  }
}
