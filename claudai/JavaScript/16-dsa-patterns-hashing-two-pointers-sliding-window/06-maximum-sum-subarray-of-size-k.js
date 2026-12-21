/**
 * ==========================================================================
 * DSA Patterns (Sliding Window) | Q06: Maximum Sum Subarray of Size K
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array of numbers and a positive integer k, return the maximum
 *    sum of any CONTIGUOUS subarray of exactly k elements.
 *    If the array has fewer than k elements, return null.
 *
 *    Examples:
 *      maxSumK([2, 1, 5, 1, 3, 2], 3)  -> 9    ([5, 1, 3])
 *      maxSumK([2, 3, 4, 1, 5], 2)     -> 7    ([3, 4])
 *      maxSumK([-1, -2, -3], 2)        -> -3   ([-1, -2])
 *      maxSumK([1, 2], 3)              -> null
 *
 *    Constraints: 1 <= k, n up to 10^5, values may be negative.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE THE PATTERN (Fixed-size Sliding Window):
 *      Signals in the problem statement:
 *        - "CONTIGUOUS subarray / substring" (not subsequence!).
 *        - "of size k" / "every window of k elements" / "k consecutive days".
 *        - Asking for max / min / average / count over each such window.
 *      Picture a frame of width k sliding one step right: one element enters
 *      on the right, one leaves on the left. Update the answer in O(1)
 *      instead of recomputing the whole window.
 *      Frontend analogy: a "moving average of the last k FPS samples" or
 *      "requests in the last k seconds" (rate limiting).
 *
 *    - Understanding the question: Exactly k, or at most k? Can numbers be
 *      negative? (Yes -> start max at -Infinity, not 0.) What if n < k?
 *    - Identifying the expected output: a number (or null).
 *    - Thinking about a solution: sum every window from scratch -> O(n*k).
 *      Notice consecutive windows share k-1 elements -> slide -> O(n).
 *    - Edge cases: n < k, n === k, k === 1, all negatives, empty array.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE
// ==========================================================================
/*
 * Logic: for every start index i (0..n-k), add up arr[i..i+k-1] and track max.
 *
 * Dry run: [2, 1, 5, 1, 3, 2], k = 3
 *   i=0: 2+1+5 = 8   max 8
 *   i=1: 1+5+1 = 7
 *   i=2: 5+1+3 = 9   max 9
 *   i=3: 1+3+2 = 6   -> 9
 *
 * Time: O(n * k) — (n - k + 1) windows, k additions each. With n = 10^5 and
 *       k = 5 * 10^4 that's billions of additions.
 * Space: O(1).
 */
function maxSumKBrute(arr, k) {
  if (k <= 0 || arr.length < k) return null;
  let max = -Infinity;
  for (let i = 0; i <= arr.length - k; i++) {
    let sum = 0;
    for (let j = i; j < i + k; j++) sum += arr[j];
    max = Math.max(max, sum);
  }
  return max;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Sliding Window)
// ==========================================================================
/*
 * Why improve: window [i..i+k-1] and window [i+1..i+k] share k-1 elements.
 * Re-adding them is wasted work.
 *
 * Logic:
 *   1. Sum the first k elements -> windowSum. max = windowSum.
 *   2. For i from k to n-1:
 *        windowSum += arr[i]        (element entering on the right)
 *        windowSum -= arr[i - k]    (element leaving on the left)
 *        max = Math.max(max, windowSum)
 *
 * Dry run: [2, 1, 5, 1, 3, 2], k = 3
 *   | i | enters | leaves | windowSum     | max |
 *   | - |   -    |   -    | 2+1+5 = 8     |  8  |
 *   | 3 |   1    |   2    | 8 + 1 - 2 = 7 |  8  |
 *   | 4 |   3    |   1    | 7 + 3 - 1 = 9 |  9  |
 *   | 5 |   2    |   5    | 9 + 2 - 5 = 6 |  9  |
 *
 * Time: O(n) — every element is added once and removed once, regardless of
 *       k. Double n -> double the work.
 * Space: O(1).
 *
 * WHY it works: the sum of a window is fully determined by the previous
 * window's sum plus what changed — this is the core of every sliding window.
 */
function maxSumKSliding(arr, k) {
  if (k <= 0 || arr.length < k) return null;

  let windowSum = 0;
  for (let i = 0; i < k; i++) windowSum += arr[i];
  let max = windowSum;

  for (let i = k; i < arr.length; i++) {
    windowSum += arr[i] - arr[i - k];
    max = Math.max(max, windowSum);
  }
  return max;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Single loop with explicit windowStart (the "template" style you will
 *     reuse for VARIABLE windows in Q07/Q08). Same O(n)/O(1).
 *     Pros: the same skeleton works for all window problems.
 */
function maxSumKTemplate(arr, k) {
  if (k <= 0 || arr.length < k) return null;
  let windowStart = 0;
  let windowSum = 0;
  let max = -Infinity;
  for (let windowEnd = 0; windowEnd < arr.length; windowEnd++) {
    windowSum += arr[windowEnd]; // expand
    if (windowEnd - windowStart + 1 === k) {
      max = Math.max(max, windowSum); // window is full: record
      windowSum -= arr[windowStart]; // shrink by one for the next step
      windowStart++;
    }
  }
  return max;
}

/*
 * (b) Prefix sums — sum(i..j) = prefix[j+1] - prefix[i]. O(n) time but
 *     O(n) space. Pros: answers MANY range-sum queries in O(1) each.
 *     Cons: extra memory for a single question.
 */
function maxSumKPrefix(arr, k) {
  if (k <= 0 || arr.length < k) return null;
  const prefix = [0];
  for (const x of arr) prefix.push(prefix[prefix.length - 1] + x);
  let max = -Infinity;
  for (let i = 0; i + k <= arr.length; i++) max = Math.max(max, prefix[i + k] - prefix[i]);
  return max;
}

/*
 * (c) slice + reduce — readable but O(n*k) and allocates a new array per
 *     window. Fine for tiny inputs, bad in an interview.
 *     arr.slice(i, i + k).reduce((a, b) => a + b, 0)
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 (or the template (a)). State brute force O(n*k), then "the
 *   windows overlap, so I'll add the new element and subtract the old one".
 *   Learn the template — Q07 and Q08 use the same skeleton with a while-loop
 *   shrink instead of an if.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Return the subarray itself, not just the sum? -> Remember the start
 *     index whenever max improves; slice at the end.
 * Q2. Average of every window of size k? -> Same loop, push windowSum / k.
 * Q3. Max sum subarray of ANY size (Kadane's algorithm)? -> Different
 *     pattern: cur = Math.max(x, cur + x). Not a fixed window.
 * Q4. Maximum of each window (not sum)? -> Sliding Window Maximum needs a
 *     monotonic deque (O(n)); a sum can be "un-added", a max cannot.
 * Q5. Count windows of size k whose average >= threshold? -> Compare
 *     windowSum >= threshold * k (avoid floating point).
 * Q6. Data arrives as a stream? -> Keep a queue of the last k values and a
 *     running sum (see the moving average below).
 */
function averagesOfWindows(arr, k) {
  const result = [];
  let sum = 0;
  for (let i = 0; i < arr.length; i++) {
    sum += arr[i];
    if (i >= k) sum -= arr[i - k];
    if (i >= k - 1) result.push(sum / k);
  }
  return result;
}

function createMovingAverage(k) {
  const window = [];
  let sum = 0;
  return function next(value) {
    window.push(value);
    sum += value;
    if (window.length > k) sum -= window.shift(); // fine for small k
    return sum / window.length;
  };
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Initialising max = 0 — fails for all-negative arrays ([-1,-2,-3], k=2
 *    would return 0). Use -Infinity or the first window's sum.
 * 2. Off-by-one in the loop bound: `i < arr.length - k` misses the last
 *    window. The last valid start is n - k, so use `i <= arr.length - k`.
 * 3. Subtracting arr[i - k + 1] instead of arr[i - k] (removes the wrong
 *    element).
 * 4. Recording the answer before the first window is full.
 * 5. Confusing "subarray" (contiguous) with "subsequence" (any picks) —
 *    sliding window only works for contiguous ranges.
 * 6. Not handling n < k (returns -Infinity or crashes).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const approaches = {
  brute: maxSumKBrute,
  sliding: maxSumKSliding,
  template: maxSumKTemplate,
  prefix: maxSumKPrefix,
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: classic`, fn([2, 1, 5, 1, 3, 2], 3), 9);
  check(`${name}: k=2`, fn([2, 3, 4, 1, 5], 2), 7);
  check(`${name}: all negative`, fn([-1, -2, -3], 2), -3);
  check(`${name}: n < k`, fn([1, 2], 3), null);
  check(`${name}: n === k`, fn([4, 5, 6], 3), 15);
  check(`${name}: k=1`, fn([3, 9, 2], 1), 9);
  check(`${name}: empty`, fn([], 1), null);
}

console.log('\n--- follow-ups ---');
check('averages of windows', averagesOfWindows([1, 3, 2, 6, -1, 4, 1, 8, 2], 5), [2.2, 2.8, 2.4, 3.6, 2.8]);
const ma = createMovingAverage(3);
check('moving average stream', [1, 10, 3, 5].map((v) => ma(v)), [1, 5.5, 14 / 3, 6]);
