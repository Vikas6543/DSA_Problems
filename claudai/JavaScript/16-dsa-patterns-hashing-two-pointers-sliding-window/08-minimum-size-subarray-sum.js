/**
 * ==========================================================================
 * DSA Patterns (Sliding Window) | Q08: Minimum Size Subarray Sum
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array of POSITIVE integers `nums` and a positive integer
 *    `target`, return the minimal length of a contiguous subarray whose sum
 *    is GREATER THAN OR EQUAL to target. If there is none, return 0.
 *
 *    Examples:
 *      minSubArrayLen(7, [2, 3, 1, 2, 4, 3])      -> 2   ([4, 3])
 *      minSubArrayLen(4, [1, 4, 4])               -> 1   ([4])
 *      minSubArrayLen(11, [1, 1, 1, 1, 1, 1, 1])  -> 0
 *
 *    Constraints: 1 <= n <= 10^5, 1 <= nums[i] <= 10^4, 1 <= target <= 10^9.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE THE PATTERN (Variable Sliding Window — "shortest valid"):
 *      Signals in the problem statement:
 *        - "Smallest / shortest / minimum length CONTIGUOUS subarray" such
 *          that a condition holds.
 *        - All numbers are POSITIVE (or non-negative). This is critical:
 *          adding an element can only increase the sum, removing can only
 *          decrease it, so "grow until valid, shrink while valid" works.
 *        - If negatives are allowed, sliding window BREAKS -> use prefix sums
 *          (+ monotonic deque) instead. Always check the sign of the numbers!
 *      Compare with Q07: there we shrink while the window is INVALID and
 *      record the LONGEST; here we shrink while the window is VALID and
 *      record the SHORTEST.
 *
 *    - Understanding the question: ">= target" or "== target"? (>=.) Are
 *      numbers positive? Return length or the subarray? 0 when impossible?
 *    - Identifying the expected output: a number (0 if none).
 *    - Thinking about a solution: Every start, extend until sum >= target ->
 *      O(n^2). Better: one window, expand right, and whenever valid, record
 *      and shrink from the left -> O(n). Another: prefix sums + binary search
 *      -> O(n log n).
 *    - Edge cases: no valid subarray, single element >= target, whole array
 *      needed, target hit exactly.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE
// ==========================================================================
/*
 * Logic: for each start i, add elements until sum >= target; record the
 * length j - i + 1 and stop (longer subarrays from i can't be shorter).
 *
 * Dry run: target 7, [2, 3, 1, 2, 4, 3]
 *   i=0: 2,5,6,8 -> len 4     i=1: 3,4,6,10 -> len 4
 *   i=2: 1,3,7 -> len 3       i=3: 2,6,9 -> len 3
 *   i=4: 4,7 -> len 2         i=5: 3 -> never  -> answer 2
 *
 * Time: O(n^2) — n starts, up to n steps each. Space: O(1).
 */
function minSubArrayLenBrute(target, nums) {
  let best = Infinity;
  for (let i = 0; i < nums.length; i++) {
    let sum = 0;
    for (let j = i; j < nums.length; j++) {
      sum += nums[j];
      if (sum >= target) {
        best = Math.min(best, j - i + 1);
        break;
      }
    }
  }
  return best === Infinity ? 0 : best;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Sliding Window)
// ==========================================================================
/*
 * Why improve: when we move from start i to i+1, brute force throws away the
 * sum it already computed. With positive numbers we can reuse it.
 *
 * Logic:
 *   for end in 0..n-1:
 *     sum += nums[end]                       (expand)
 *     while (sum >= target):                 (window valid -> try to shrink)
 *       best = min(best, end - start + 1)
 *       sum -= nums[start]; start++
 *
 * WHY it works (positivity!): if [start..end] is valid, then any window
 * [start..end+x] is also valid but LONGER — never useful for a minimum. So
 * once start's best partner is found, start can be dropped forever.
 *
 * Dry run: target 7, [2, 3, 1, 2, 4, 3]
 *   | end | add | sum | shrink steps (record len)           | start | best |
 *   |  0  |  2  |  2  | -                                    |  0    |  inf |
 *   |  1  |  3  |  5  | -                                    |  0    |  inf |
 *   |  2  |  1  |  6  | -                                    |  0    |  inf |
 *   |  3  |  2  |  8  | len 4, -2 -> sum 6                   |  1    |  4   |
 *   |  4  |  4  | 10  | len 4, -3 -> 7; len 3, -1 -> 6       |  3    |  3   |
 *   |  5  |  3  |  9  | len 3, -2 -> 7; len 2, -4 -> 3       |  5    |  2   |
 *   -> 2
 *
 * Time: O(n) — start and end each move at most n times.
 * Space: O(1).
 */
function minSubArrayLenSliding(target, nums) {
  let start = 0;
  let sum = 0;
  let best = Infinity;

  for (let end = 0; end < nums.length; end++) {
    sum += nums[end];
    while (sum >= target) {
      best = Math.min(best, end - start + 1);
      sum -= nums[start];
      start++;
    }
  }
  return best === Infinity ? 0 : best;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Prefix sums + binary search — O(n log n) time, O(n) space.
 *     prefix[i] = sum of the first i numbers (strictly increasing because
 *     numbers are positive). For each start i, binary-search the smallest j
 *     with prefix[j] >= prefix[i] + target; length = j - i.
 *     Pros: a classic follow-up ("can you do O(n log n)?" on LeetCode 209).
 *     Cons: slower and more memory than the window.
 */
function minSubArrayLenBinarySearch(target, nums) {
  const prefix = [0];
  for (const x of nums) prefix.push(prefix[prefix.length - 1] + x);
  let best = Infinity;
  for (let i = 0; i < nums.length; i++) {
    const need = prefix[i] + target;
    let lo = i + 1;
    let hi = prefix.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (prefix[mid] >= need) {
        found = mid;
        hi = mid - 1;
      } else lo = mid + 1;
    }
    if (found !== -1) best = Math.min(best, found - i);
  }
  return best === Infinity ? 0 : best;
}

/*
 * (b) Return the subarray, not just the length — same window, remember
 *     where the best window started.
 */
function minSubArray(target, nums) {
  let start = 0;
  let sum = 0;
  let best = { len: Infinity, from: 0 };
  for (let end = 0; end < nums.length; end++) {
    sum += nums[end];
    while (sum >= target) {
      if (end - start + 1 < best.len) best = { len: end - start + 1, from: start };
      sum -= nums[start++];
    }
  }
  return best.len === Infinity ? [] : nums.slice(best.from, best.from + best.len);
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   The sliding window (O(n), O(1)). Explicitly say "this works because all
 *   numbers are positive" — that sentence shows you understand WHEN the
 *   pattern is valid. Keep prefix + binary search as the follow-up answer.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. What if the array has negative numbers? -> Window breaks (shrinking
 *     could INCREASE the sum). Use prefix sums + monotonic deque (LeetCode
 *     862, O(n)).
 * Q2. Exactly equal to target (positives)? -> Same window, record only when
 *     sum === target. With negatives -> prefix sum + Map (see Q10).
 * Q3. Longest subarray with sum <= target (positives)? -> Shrink while
 *     sum > target, record the LONGEST after shrinking.
 * Q4. Count subarrays with product < k (LeetCode 713)? -> Window on product;
 *     each end adds (end - start + 1) subarrays.
 * Q5. Why `while` and not `if` when shrinking? -> After removing one element
 *     the window may still be valid and even shorter.
 */
function longestSubarrayAtMost(target, nums) {
  let start = 0;
  let sum = 0;
  let best = 0;
  for (let end = 0; end < nums.length; end++) {
    sum += nums[end];
    while (sum > target) sum -= nums[start++];
    best = Math.max(best, end - start + 1);
  }
  return best;
}

function numSubarrayProductLessThanK(nums, k) {
  if (k <= 1) return 0;
  let product = 1;
  let start = 0;
  let count = 0;
  for (let end = 0; end < nums.length; end++) {
    product *= nums[end];
    while (product >= k) product /= nums[start++];
    count += end - start + 1;
  }
  return count;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using `if (sum >= target)` instead of `while` — misses shorter windows
 *    ([1, 1, 1, 10], target 10: the window must shrink 3 times to [10]).
 * 2. Initialising best = 0 and using Math.min — always returns 0. Use
 *    Infinity and convert back to 0 at the end.
 * 3. Recording length AFTER shrinking (the window may no longer be valid).
 * 4. Applying this window to arrays with negative numbers.
 * 5. Off-by-one: length is end - start + 1.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const approaches = {
  brute: minSubArrayLenBrute,
  sliding: minSubArrayLenSliding,
  binarySearch: minSubArrayLenBinarySearch,
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: classic`, fn(7, [2, 3, 1, 2, 4, 3]), 2);
  check(`${name}: single element`, fn(4, [1, 4, 4]), 1);
  check(`${name}: impossible`, fn(11, [1, 1, 1, 1, 1, 1, 1]), 0);
  check(`${name}: whole array`, fn(15, [1, 2, 3, 4, 5]), 5);
  check(`${name}: shrink many`, fn(10, [1, 1, 1, 10]), 1);
  check(`${name}: empty`, fn(3, []), 0);
}

console.log('\n--- follow-ups ---');
check('return subarray', minSubArray(7, [2, 3, 1, 2, 4, 3]), [4, 3]);
check('return subarray (none)', minSubArray(100, [1, 2]), []);
check('longest with sum <= 5', longestSubarrayAtMost(5, [1, 2, 1, 0, 1, 1, 0]), 6);
check('product < 100', numSubarrayProductLessThanK([10, 5, 2, 6], 100), 8);
