/**
 * ==========================================================================
 * Arrays | Q07: Find the Missing Number
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    An array contains n DISTINCT numbers taken from the range 0..n (so
 *    exactly one number of that range is missing). Return the missing number.
 *
 *    Examples:
 *      [3, 0, 1]                    -> 2     (n = 3, range 0..3)
 *      [0, 1]                       -> 2
 *      [9, 6, 4, 2, 3, 5, 7, 0, 1]  -> 8
 *
 *    Variant: numbers 1..n with one missing (array length n-1). Same ideas;
 *    just change the expected sum.
 *
 *    Constraints: O(n) time, O(1) extra space ideally.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: ASK: does the range start at 0 or 1? Are
 *      numbers distinct? Is exactly ONE missing? Is the array sorted?
 *    - Identifying the expected output: a single number.
 *    - Thinking about a solution:
 *        * For each candidate 0..n, search the array -> O(n^2).
 *        * Sort and look for a gap -> O(n log n).
 *        * Put everything in a Set, check 0..n -> O(n) time, O(n) space.
 *        * Math: expected sum - actual sum -> O(n) time, O(1) space.
 *        * XOR: x ^ x = 0, so XOR of indexes and values leaves the missing one.
 *    - Edge cases to consider: missing number is 0, missing number is n
 *      (the last one), array of length 1, very large n (sum overflow in other
 *      languages; JS numbers are safe up to 2^53).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (sort, then find the gap)
// ==========================================================================
/*
 * Logic: After sorting, index i should hold value i. The first index where
 * that's not true is the missing number. If all match, the missing one is n.
 *
 * Dry run on [3, 0, 1]:
 *   sorted = [0, 1, 3]
 *   i=0: 0 ok, i=1: 1 ok, i=2: 3 !== 2 -> return 2
 *
 * Time complexity: O(n log n) — sorting dominates.
 * Space complexity: O(n) — we copy before sorting.
 *
 * (Even more brute: for each k in 0..n, arr.includes(k) -> O(n^2).)
 */
function missingNumberBrute(arr) {
  const sorted = [...arr].sort((a, b) => a - b);
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i] !== i) return i;
  }
  return sorted.length;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (sum formula)
// ==========================================================================
/*
 * Why improve: we don't need order; we only need to know "what's absent".
 *
 * Logic: the sum of 0..n is n * (n + 1) / 2 (Gauss). Subtract the actual sum
 * of the array; the difference is exactly the missing number.
 *
 * Dry run on [3, 0, 1]:
 *   n = 3, expected = 3*4/2 = 6, actual = 3+0+1 = 4, missing = 6-4 = 2
 *
 * Time complexity: O(n) — one pass to sum.
 * Space complexity: O(1).
 *
 * WHY it works: the full range and the array contain the same numbers except
 * one, so all the shared numbers cancel out in the subtraction.
 *
 * Caveat: in languages with 32-bit ints the sum can overflow. JS numbers are
 * exact up to Number.MAX_SAFE_INTEGER (~9e15), so for n < ~1.3e8 it's safe.
 * XOR (below) has no overflow risk at all.
 */
function missingNumberOptimized(arr) {
  const n = arr.length;
  const expected = (n * (n + 1)) / 2;
  let actual = 0;
  for (const x of arr) actual += x;
  return expected - actual;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) XOR trick
 *     Facts: a ^ a = 0, a ^ 0 = a, XOR is order-independent.
 *     XOR all indexes 0..n and all values: every present number appears
 *     twice and cancels; the missing one appears once and survives.
 *
 *     Dry run [3, 0, 1], n = 3:
 *       start res = n = 3
 *       i=0: res = 3 ^ 0 ^ 3 = 0
 *       i=1: res = 0 ^ 1 ^ 0 = 1
 *       i=2: res = 1 ^ 2 ^ 1 = 2   -> 2
 *     Pros: O(n)/O(1), no overflow. Cons: less obvious; explain the facts.
 */
function missingNumberXor(arr) {
  let res = arr.length;
  for (let i = 0; i < arr.length; i++) {
    res ^= i ^ arr[i];
  }
  return res;
}

/*
 * (b) Set lookup
 *     Pros: very readable; easily extended to "find ALL missing numbers".
 *     Cons: O(n) extra space.
 */
function missingNumberSet(arr) {
  const set = new Set(arr);
  for (let k = 0; k <= arr.length; k++) {
    if (!set.has(k)) return k;
  }
  return -1; // unreachable for valid input
}

/*
 * (c) reduce version of the sum formula.
 */
function missingNumberReduce(arr) {
  const n = arr.length;
  return (n * (n + 1)) / 2 - arr.reduce((s, x) => s + x, 0);
}

/*
 * (d) Binary search — only if the array is ALREADY sorted.
 *     If arr[mid] === mid, the gap is to the right; otherwise left.
 *     O(log n). Great follow-up answer.
 */
function missingNumberSortedBinary(sortedArr) {
  let lo = 0;
  let hi = sortedArr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sortedArr[mid] === mid) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/*
 * (e) Variant: range 1..n with one missing (array length n - 1).
 */
function missingNumberOneToN(arr) {
  const n = arr.length + 1;
  return (n * (n + 1)) / 2 - arr.reduce((s, x) => s + x, 0);
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Sum formula first (everyone understands it), then mention XOR as the
 *   overflow-safe version. If the interviewer says "array is sorted",
 *   jump to binary search.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Two numbers are missing?
 *     A: Sum gives a+b, sum of squares gives a^2+b^2 -> solve. Or XOR gives
 *        a^b, split by a set bit. Or just use a Set.
 * Q2: The array is sorted?
 *     A: Binary search, O(log n).
 * Q3: Find ALL missing numbers in 1..n (with duplicates present)?
 *     A: Set, or in-place marking: for each v, make arr[|v|-1] negative;
 *        indexes still positive are missing.
 * Q4: One number is missing and one is duplicated?
 *     A: Use sum and sum of squares, or a count array.
 * Q5: Why can the sum overflow?
 *     A: In Java/C++ ints are 32-bit. In JS it's safe up to 2^53 — mention it.
 * Q6: Missing number in an arithmetic progression [2, 4, 8, 10]?
 *     A: step = (last - first) / n; find where arr[i+1] - arr[i] !== step.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using n = arr.length + 1 when the range is 0..n (or the opposite for
 *    1..n). Clarify the range first!
 * 2. Forgetting the case where the missing number is n (sorted loop must
 *    return arr.length at the end).
 * 3. Sorting without a comparator: [10, 9, 2].sort() -> [10, 2, 9].
 * 4. Starting XOR result at 0 instead of n (the index n is never visited).
 * 5. Assuming the array is sorted when it is not.
 */

// ==========================================================================
// 7. RUN & TEST   (node 07-find-missing-number.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const approaches = {
  missingNumberBrute,
  missingNumberOptimized,
  missingNumberXor,
  missingNumberSet,
  missingNumberReduce,
};

const cases = [
  [[3, 0, 1], 2],
  [[0, 1], 2],
  [[9, 6, 4, 2, 3, 5, 7, 0, 1], 8],
  [[1], 0],
  [[0], 1],
  [[1, 2, 3, 4], 0],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}(${JSON.stringify(input)})`, fn(input), expected);
  }
}

check("missingNumberSortedBinary([0,1,2,4,5])", missingNumberSortedBinary([0, 1, 2, 4, 5]), 3);
check("missingNumberSortedBinary([0,1,2])", missingNumberSortedBinary([0, 1, 2]), 3);
check("missingNumberSortedBinary([1,2])", missingNumberSortedBinary([1, 2]), 0);
check("missingNumberOneToN([1,2,4,5])", missingNumberOneToN([1, 2, 4, 5]), 3);
