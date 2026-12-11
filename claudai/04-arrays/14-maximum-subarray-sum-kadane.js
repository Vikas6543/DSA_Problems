/**
 * ==========================================================================
 * Arrays | Q14: Maximum Subarray Sum (Kadane's Algorithm)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an integer array, find the CONTIGUOUS subarray (at least one
 *    element) with the largest sum. Return the sum — and, as a follow-up,
 *    the subarray itself.
 *
 *    Examples:
 *      [-2, 1, -3, 4, -1, 2, 1, -5, 4] -> sum 6, subarray [4, -1, 2, 1]
 *      [1]                             -> sum 1, subarray [1]
 *      [-3, -1, -2]                    -> sum -1, subarray [-1]  (all negative!)
 *
 *    Constraints: n up to 10^5 -> need O(n).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "contiguous" = elements next to each other
 *      (not a subsequence). ASK: can the subarray be empty (then answer >= 0)?
 *      Usually NOT empty — so all-negative arrays return the largest element.
 *      Return sum only, or indices/subarray too?
 *    - Identifying the expected output: a number (or { sum, subarray }).
 *    - Thinking about a solution: try every start/end -> O(n^2) with a
 *      running sum (O(n^3) if you re-sum each time). Kadane's insight: at
 *      each index, the best subarray ENDING here either extends the previous
 *      best one or starts fresh here. If the previous running sum is
 *      negative, it can only hurt — drop it.
 *    - Edge cases to consider: all negatives, single element, zeros, empty
 *      array (decide: return -Infinity / throw / 0), several equal maxima.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (every start, running sum to every end)
// ==========================================================================
/*
 * Logic: for each start i, grow the subarray to the right, adding one
 * element at a time, and remember the best sum and its boundaries.
 *
 * Dry run on [-2, 1, -3, 4] (partial):
 *   i=0: sums -2, -1, -4, 0
 *   i=1: sums 1, -2, 2
 *   i=2: sums -3, 1
 *   i=3: sums 4        -> best 4, subarray [4]
 *
 * Time complexity: O(n^2) — n starts x up to n ends. 10x input -> 100x work.
 * Space complexity: O(1) (plus the returned slice).
 */
function maxSubarrayBrute(nums) {
  if (nums.length === 0) return { sum: -Infinity, subarray: [] };
  let best = -Infinity;
  let bestStart = 0;
  let bestEnd = 0;
  for (let i = 0; i < nums.length; i++) {
    let sum = 0;
    for (let j = i; j < nums.length; j++) {
      sum += nums[j];
      if (sum > best) {
        best = sum;
        bestStart = i;
        bestEnd = j;
      }
    }
  }
  return { sum: best, subarray: nums.slice(bestStart, bestEnd + 1) };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Kadane's algorithm, with the subarray)
// ==========================================================================
/*
 * Why improve: brute force recomputes overlapping subarrays. Kadane keeps a
 * single running sum and decides at each step: continue or restart.
 *
 * Logic:
 *   current = best sum of a subarray that ENDS at index i.
 *   current = max(nums[i], current + nums[i])
 *     -> if current (before adding) is negative, start fresh at i.
 *   best = max(best, current)
 *   Track `start` (where current subarray began) and bestStart/bestEnd.
 *
 * Dry run on [-2, 1, -3, 4, -1, 2, 1, -5, 4]:
 *   | i | x  | restart? | current | start | best | bestStart..bestEnd |
 *   |---|----|----------|---------|-------|------|--------------------|
 *   | 0 | -2 | (init)   |  -2     |  0    |  -2  | 0..0 |
 *   | 1 |  1 | yes      |   1     |  1    |   1  | 1..1 |
 *   | 2 | -3 | no       |  -2     |  1    |   1  | 1..1 |
 *   | 3 |  4 | yes      |   4     |  3    |   4  | 3..3 |
 *   | 4 | -1 | no       |   3     |  3    |   4  | 3..3 |
 *   | 5 |  2 | no       |   5     |  3    |   5  | 3..5 |
 *   | 6 |  1 | no       |   6     |  3    |   6  | 3..6 |
 *   | 7 | -5 | no       |   1     |  3    |   6  | 3..6 |
 *   | 8 |  4 | no       |   5     |  3    |   6  | 3..6 |
 *   -> sum 6, subarray nums[3..6] = [4, -1, 2, 1]
 *
 * Time complexity: O(n) — one pass. Space: O(1) (besides output slice).
 *
 * WHY it works: any maximum subarray ends at SOME index. For each index we
 * know the best subarray ending there: either it's just nums[i], or it's
 * nums[i] glued to the best subarray ending at i-1 — whichever is larger.
 * A negative prefix can never make a sum bigger, so we drop it. Taking the
 * max over all end positions gives the global answer. (This is a tiny
 * dynamic-programming problem with O(1) state.)
 *
 * Initialising with nums[0] (not 0) makes all-negative arrays work.
 */
function maxSubarrayOptimized(nums) {
  if (nums.length === 0) return { sum: -Infinity, subarray: [] };
  let current = nums[0];
  let best = nums[0];
  let start = 0;
  let bestStart = 0;
  let bestEnd = 0;
  for (let i = 1; i < nums.length; i++) {
    if (current < 0) {
      current = nums[i]; // previous sum only hurts -> restart here
      start = i;
    } else {
      current += nums[i];
    }
    if (current > best) {
      best = current;
      bestStart = start;
      bestEnd = i;
    }
  }
  return { sum: best, subarray: nums.slice(bestStart, bestEnd + 1) };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Classic Kadane — sum only, the 4-line version everyone memorises.
 */
function maxSubarraySum(nums) {
  let current = nums[0];
  let best = nums[0];
  for (let i = 1; i < nums.length; i++) {
    current = Math.max(nums[i], current + nums[i]);
    best = Math.max(best, current);
  }
  return best;
}

/*
 * (b) Prefix sums: sum(i..j) = prefix[j+1] - prefix[i]. To maximise, for
 *     each j subtract the SMALLEST prefix seen before it. (Same idea as the
 *     stock problem: buy low, sell high on the prefix-sum "price chart".)
 *     O(n) time, O(1) space if done on the fly.
 */
function maxSubarrayPrefix(nums) {
  let prefix = 0;
  let minPrefix = 0;
  let best = -Infinity;
  for (const x of nums) {
    prefix += x;
    best = Math.max(best, prefix - minPrefix);
    minPrefix = Math.min(minPrefix, prefix);
  }
  return best;
}

/*
 * (c) Divide and conquer — best is in the left half, right half, or crosses
 *     the middle. O(n log n). Mentioned in CLRS; rarely coded in interviews
 *     but a good "any other way?" answer.
 */
function maxSubarrayDivide(nums, lo = 0, hi = nums.length - 1) {
  if (lo === hi) return nums[lo];
  const mid = (lo + hi) >> 1;
  let leftBest = -Infinity;
  let sum = 0;
  for (let i = mid; i >= lo; i--) {
    sum += nums[i];
    leftBest = Math.max(leftBest, sum);
  }
  let rightBest = -Infinity;
  sum = 0;
  for (let i = mid + 1; i <= hi; i++) {
    sum += nums[i];
    rightBest = Math.max(rightBest, sum);
  }
  return Math.max(
    maxSubarrayDivide(nums, lo, mid),
    maxSubarrayDivide(nums, mid + 1, hi),
    leftBest + rightBest
  );
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Kadane (Approach 2). Explain "extend or restart", initialise with
 *   nums[0], and be ready to return the subarray via start/bestStart/bestEnd.
 *   Mention brute force O(n^2) first so they see the improvement.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: What if all numbers are negative?
 *     A: Answer is the largest single element; init with nums[0], not 0.
 * Q2: What if an empty subarray is allowed?
 *     A: Init best = 0 and current = 0 -> answer is never negative.
 * Q3: Maximum PRODUCT subarray?
 *     A: Track both max and min ending here (a negative flips min to max).
 * Q4: Circular array (end wraps to start)?
 *     A: max(normal Kadane, total - minimum subarray), careful if all negative.
 * Q5: Subarray with sum exactly k?
 *     A: Prefix sums + Map of prefix -> count/index.
 * Q6: Maximum sum of a subarray of fixed size k?
 *     A: Sliding window, O(n).
 * Q7: Is this dynamic programming?
 *     A: Yes: dp[i] = max(nums[i], dp[i-1] + nums[i]); we keep only dp[i-1].
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Initialising best = 0 -> all-negative arrays return 0 (wrong).
 * 2. Resetting current to 0 BEFORE comparing with best ->
 *      current += x; if (current < 0) current = 0; best = max(best, current);
 *    also returns 0 for all negatives.
 * 3. Confusing subarray (contiguous) with subsequence (any elements):
 *    max subsequence sum is just the sum of positives.
 * 4. Forgetting to update `start` on restart -> wrong subarray returned.
 * 5. Updating bestStart when current restarts even if best doesn't improve.
 */

// ==========================================================================
// 7. RUN & TEST   (node 14-maximum-subarray-sum-kadane.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const cases = [
  [[-2, 1, -3, 4, -1, 2, 1, -5, 4], 6, [4, -1, 2, 1]],
  [[1], 1, [1]],
  [[-3, -1, -2], -1, [-1]],
  [[5, 4, -1, 7, 8], 23, [5, 4, -1, 7, 8]],
  [[0, 0, 0], 0, [0]],
  [[2, -10, 3], 3, [3]],
];

for (const [input, sum, sub] of cases) {
  const tag = JSON.stringify(input);
  check(`maxSubarrayBrute(${tag})`, maxSubarrayBrute(input), { sum, subarray: sub });
  check(`maxSubarrayOptimized(${tag})`, maxSubarrayOptimized(input), { sum, subarray: sub });
  check(`maxSubarraySum(${tag})`, maxSubarraySum(input), sum);
  check(`maxSubarrayPrefix(${tag})`, maxSubarrayPrefix(input), sum);
  check(`maxSubarrayDivide(${tag})`, maxSubarrayDivide(input), sum);
}

check("empty array", maxSubarrayOptimized([]), { sum: -Infinity, subarray: [] });
