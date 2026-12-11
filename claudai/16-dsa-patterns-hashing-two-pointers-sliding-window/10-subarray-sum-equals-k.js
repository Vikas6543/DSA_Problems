/**
 * ==========================================================================
 * DSA Patterns (Prefix Sum + Hash Map) | Q10: Subarray Sum Equals K
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an integer array nums (may contain NEGATIVES and zeros) and an
 *    integer k, return the NUMBER of contiguous subarrays whose sum equals k.
 *
 *    Examples:
 *      subarraySum([1, 1, 1], 2)        -> 2   ([1,1] twice)
 *      subarraySum([1, 2, 3], 3)        -> 2   ([1,2] and [3])
 *      subarraySum([1, -1, 0], 0)       -> 3   ([1,-1], [-1,0]... see tests)
 *      subarraySum([3, 4, 7, 2, -3, 1, 4, 2], 7) -> 4
 *
 *    Constraints: 1 <= n <= 2 * 10^4, -1000 <= nums[i] <= 1000,
 *    -10^7 <= k <= 10^7.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE THE PATTERN (Prefix Sum + Hash Map of "seen prefix sums"):
 *      Signals in the problem statement:
 *        - "COUNT the subarrays" (or "longest subarray") with sum EXACTLY k.
 *        - The array may contain NEGATIVE numbers or zeros -> sliding window
 *          does NOT work (shrinking might increase the sum; zeros make many
 *          windows valid). This is the #1 signal to switch patterns.
 *        - Anything of the form "sum of range [i..j] equals / divisible by
 *          something".
 *      Key identity:
 *          sum(i..j) = prefix[j] - prefix[i-1]
 *          sum(i..j) === k   <=>   prefix[i-1] === prefix[j] - k
 *      So at each j, ask: "how many earlier prefix sums equal prefix[j] - k?"
 *      — that's a Map lookup. It's Two Sum, but on prefix sums.
 *
 *    - Understanding the question: Count or existence? Contiguous? Can k be
 *      0 or negative? Do zeros/negatives appear? (Yes -> no sliding window.)
 *    - Identifying the expected output: an integer count.
 *    - Thinking about a solution: All (i, j) pairs with a running sum ->
 *      O(n^2). Better: prefix sums + Map of counts -> O(n).
 *    - Edge cases: k = 0, zeros in the array (many overlapping answers),
 *      negatives, a subarray starting at index 0 (needs the {0: 1} seed),
 *      single element equal to k, no answer.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (running sum for every start)
// ==========================================================================
/*
 * Logic: for every start i, extend end j and keep a running sum; every time
 * the running sum equals k, count++. (Don't break — negatives/zeros later
 * may bring the sum back to k.)
 *
 * Dry run: [1, 2, 3], k = 3
 *   i=0: 1, 3 (count 1), 6
 *   i=1: 2, 5
 *   i=2: 3 (count 2)        -> 2
 *
 * Time: O(n^2) — n starts, up to n extensions. (The naive version that
 *       re-sums every subarray would be O(n^3).)
 * Space: O(1).
 */
function subarraySumBrute(nums, k) {
  let count = 0;
  for (let i = 0; i < nums.length; i++) {
    let sum = 0;
    for (let j = i; j < nums.length; j++) {
      sum += nums[j];
      if (sum === k) count++;
    }
  }
  return count;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Prefix Sum + Map)
// ==========================================================================
/*
 * Logic:
 *   - prefix = running sum of nums[0..j].
 *   - seen = Map { prefixSum -> how many times we've seen it }.
 *     Seed it with {0: 1}: "an empty prefix with sum 0 exists before index 0".
 *     This lets a subarray that starts at index 0 be counted.
 *   - For each number:
 *       prefix += num
 *       count += seen.get(prefix - k) || 0   (every earlier prefix equal to
 *                                              prefix - k marks a start
 *                                              where the subarray sums to k)
 *       seen.set(prefix, (seen.get(prefix) || 0) + 1)
 *   ORDER MATTERS: look up BEFORE adding the current prefix, otherwise with
 *   k = 0 you'd count the empty subarray [j+1..j].
 *
 * Dry run: [1, 2, 3], k = 3
 *   | num | prefix | need = prefix-k | seen before          | count |
 *   |  1  |   1    |      -2         | {0:1}                |   0   |
 *   |  2  |   3    |       0         | {0:1, 1:1}           |   1   | ([1,2])
 *   |  3  |   6    |       3         | {0:1, 1:1, 3:1}      |   2   | ([3])
 *
 * WHY it works: every subarray ending at j corresponds to exactly one
 * earlier prefix (the one just before its start). Counting matching earlier
 * prefixes counts exactly the subarrays ending at j with sum k. Summing over
 * all j counts every subarray once.
 *
 * Time: O(n) — one pass, O(1) average Map operations.
 * Space: O(n) — up to n different prefix sums in the Map.
 */
function subarraySumPrefixMap(nums, k) {
  const seen = new Map([[0, 1]]);
  let prefix = 0;
  let count = 0;

  for (const num of nums) {
    prefix += num;
    count += seen.get(prefix - k) || 0;
    seen.set(prefix, (seen.get(prefix) || 0) + 1);
  }
  return count;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Prefix-sum ARRAY + double loop — O(n^2) time, O(n) space.
 *     sum(i..j) = prefix[j + 1] - prefix[i]. Pros: introduces the identity
 *     used by the optimal solution; useful when you need MANY range queries.
 *     Cons: still quadratic for this question.
 */
function subarraySumPrefixArray(nums, k) {
  const prefix = [0];
  for (const x of nums) prefix.push(prefix[prefix.length - 1] + x);
  let count = 0;
  for (let i = 0; i < nums.length; i++) {
    for (let j = i; j < nums.length; j++) {
      if (prefix[j + 1] - prefix[i] === k) count++;
    }
  }
  return count;
}

/*
 * (b) Sliding window — ONLY valid when all numbers are POSITIVE.
 *     Included to show WHY it fails in general: with negatives, shrinking
 *     can raise the sum, so the window logic misses answers.
 *     Pros: O(1) space for positive-only input. Cons: wrong for this problem.
 */
function subarraySumSlidingPositiveOnly(nums, k) {
  let start = 0;
  let sum = 0;
  let count = 0;
  for (let end = 0; end < nums.length; end++) {
    sum += nums[end];
    while (sum > k && start <= end) sum -= nums[start++];
    if (sum === k) count++;
  }
  return count;
}

/*
 * (c) Plain object instead of Map — works (keys become strings like "-3"),
 *     but Map is cleaner, has no prototype keys, and is faster for frequent
 *     inserts. Prefer Map.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Prefix sum + Map. Say: "the array has negatives, so sliding window
 *   doesn't apply; I'll use prefix sums: sum(i..j) = P[j] - P[i-1], so I need
 *   to count earlier prefixes equal to P[j] - k". Then explain the {0: 1}
 *   seed — interviewers often probe exactly that line.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. LONGEST subarray with sum k? -> Map prefix -> FIRST index seen (don't
 *     overwrite); length = j - firstIndex[prefix - k]. Seed {0: -1}.
 * Q2. Count subarrays with sum divisible by k (LeetCode 974)? -> Map of
 *     prefix % k (normalise negatives: ((p % k) + k) % k).
 * Q3. Does ANY subarray sum to 0? -> A prefix sum repeats (Set).
 * Q4. Contiguous array: longest subarray with equal 0s and 1s? -> Replace 0
 *     with -1, then longest subarray with sum 0.
 * Q5. Why is {0: 1} needed? -> Without it, subarrays starting at index 0
 *     are never counted: [3], k = 3 would return 0.
 * Q6. 2D version (submatrix sum = k)? -> Fix a pair of rows, compress columns
 *     into a 1D array, run this algorithm: O(rows^2 * cols).
 */
function longestSubarraySumK(nums, k) {
  const firstIndex = new Map([[0, -1]]);
  let prefix = 0;
  let best = 0;
  for (let j = 0; j < nums.length; j++) {
    prefix += nums[j];
    if (firstIndex.has(prefix - k)) best = Math.max(best, j - firstIndex.get(prefix - k));
    if (!firstIndex.has(prefix)) firstIndex.set(prefix, j);
  }
  return best;
}

function subarraysDivByK(nums, k) {
  const seen = new Map([[0, 1]]);
  let prefix = 0;
  let count = 0;
  for (const x of nums) {
    prefix += x;
    const mod = ((prefix % k) + k) % k;
    count += seen.get(mod) || 0;
    seen.set(mod, (seen.get(mod) || 0) + 1);
  }
  return count;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting the seed {0: 1} -> misses subarrays starting at index 0.
 * 2. Adding the current prefix to the Map BEFORE the lookup:
 *        seen.set(prefix, ...); count += seen.get(prefix - k) || 0; // WRONG
 *    With k = 0 every element counts itself as an empty subarray.
 * 3. Using sliding window because "it's a subarray sum" — fails with
 *    negatives: [1, -1, 1], k = 1 should be 3.
 * 4. Storing only "seen or not" (a Set) instead of COUNTS — with zeros and
 *    negatives the same prefix appears many times ([0, 0, 0], k = 0 -> 6).
 * 5. Breaking out of the brute-force inner loop when sum === k — later
 *    zeros/negatives can make more valid subarrays.
 * 6. For the "longest" variant, overwriting the first index with later ones
 *    (gives shorter lengths).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const approaches = {
  brute: subarraySumBrute,
  prefixMap: subarraySumPrefixMap,
  prefixArray: subarraySumPrefixArray,
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: [1,1,1] k=2`, fn([1, 1, 1], 2), 2);
  check(`${name}: [1,2,3] k=3`, fn([1, 2, 3], 3), 2);
  check(`${name}: [1,-1,0] k=0`, fn([1, -1, 0], 0), 3); // [1,-1], [-1? no] -> [1,-1], [0], [1,-1,0]
  check(`${name}: longer`, fn([3, 4, 7, 2, -3, 1, 4, 2], 7), 4);
  check(`${name}: zeros k=0`, fn([0, 0, 0], 0), 6);
  check(`${name}: negatives`, fn([1, -1, 1], 1), 3);
  check(`${name}: single`, fn([3], 3), 1);
  check(`${name}: none`, fn([1, 2], 10), 0);
}

console.log('\n--- why sliding window is wrong here ---');
check('sliding window on negatives (expected to be WRONG: 2 vs 3)', subarraySumSlidingPositiveOnly([1, -1, 1], 1) !== 3, true);
check('sliding window on positives (works)', subarraySumSlidingPositiveOnly([1, 2, 3], 3), 2);

console.log('\n--- follow-ups ---');
check('longest with sum k', longestSubarraySumK([1, -1, 5, -2, 3], 3), 4);
check('divisible by 5', subarraysDivByK([4, 5, 0, -2, -3, 1], 5), 7);
