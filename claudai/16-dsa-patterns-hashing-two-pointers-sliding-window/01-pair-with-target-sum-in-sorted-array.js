/**
 * ==========================================================================
 * DSA Patterns (Two Pointers) | Q01: Pair With Target Sum in a Sorted Array
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array of numbers sorted in ASCENDING order and a target number,
 *    return the indices [i, j] (i < j) of two numbers that add up to target.
 *    If no such pair exists, return [-1, -1].
 *
 *    Examples:
 *      pairWithTargetSum([1, 2, 3, 4, 6], 6)   -> [1, 3]   (2 + 4 = 6)
 *      pairWithTargetSum([2, 5, 9, 11], 11)    -> [0, 2]   (2 + 9 = 11)
 *      pairWithTargetSum([1, 2, 3], 100)       -> [-1, -1]
 *
 *    Constraints: 0 <= n <= 10^5, array is sorted ascending, may contain
 *    negatives and duplicates. Return any one valid pair.
 *
 *    NOTE: "Two Sum" on an UNSORTED array (solved with a hash map) is covered
 *    in the arrays/hashing folder. This file is about what changes when the
 *    input is SORTED: we can drop the hash map and use O(1) extra space.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE THE PATTERN (Two Pointers, "opposite ends"):
 *      Signals in the problem statement:
 *        - The word "sorted" (or you are allowed to sort).
 *        - You need a PAIR (or triplet) that satisfies a condition on a SUM /
 *          DIFFERENCE / comparison.
 *        - "Do it in O(1) extra space" / "in-place".
 *      When you see "sorted array + pair + target", think: one pointer at the
 *      start, one at the end, move them towards each other.
 *
 *    - Understanding the question: Is the array sorted ascending? Indices or
 *      values? 0-based or 1-based (LeetCode 167 uses 1-based)? Can the same
 *      element be used twice? (No.) What if there are many pairs? (Any one.)
 *    - Identifying the expected output: an array of two indices, or [-1, -1].
 *    - Thinking about a solution: Simplest = try every pair (O(n^2)). Then
 *      notice: because the array is sorted, the sum of (smallest, largest)
 *      tells us which side to shrink. That gives O(n) with O(1) space.
 *    - Edge cases: empty array, single element, no pair, negative numbers,
 *      duplicates (e.g. [3, 3] target 6), target smaller than any sum.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE
// ==========================================================================
/*
 * Logic: check every pair (i, j) with i < j. If arr[i] + arr[j] === target,
 * return [i, j].
 *
 * Code explanation:
 *   - Outer loop picks the first number.
 *   - Inner loop picks every number AFTER it (so we never reuse an index).
 *   - Small early-exit: since the array is sorted, once arr[i] + arr[j] is
 *     bigger than target, no later j can work, so we break the inner loop.
 *
 * Dry run: arr = [1, 2, 3, 4, 6], target = 6
 *   i=0 (1): j=1 -> 3, j=2 -> 4, j=3 -> 5, j=4 -> 7 > 6 break
 *   i=1 (2): j=2 -> 5, j=3 -> 6  FOUND -> [1, 3]
 *
 * Time: O(n^2) — for each element we may scan all the others; if the array
 *       doubles, the work roughly quadruples.
 * Space: O(1) — only two loop variables.
 */
function pairWithTargetSumBrute(arr, target) {
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      const sum = arr[i] + arr[j];
      if (sum === target) return [i, j];
      if (sum > target) break; // sorted: bigger j only makes the sum bigger
    }
  }
  return [-1, -1];
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Two Pointers from both ends)
// ==========================================================================
/*
 * Why improve: brute force ignores most of the "sorted" information.
 *
 * Logic:
 *   left = 0 (smallest), right = n - 1 (largest).
 *   sum = arr[left] + arr[right]
 *     - sum === target -> done.
 *     - sum <  target  -> we need a BIGGER sum. The only way is to move left
 *                         forward (right is already the largest possible).
 *     - sum >  target  -> we need a SMALLER sum -> move right backward.
 *   Stop when the pointers meet.
 *
 * WHY it works (the key insight interviewers want to hear):
 *   When sum < target, arr[left] paired with ANY element (all are <= arr[right])
 *   gives a sum <= current sum < target. So arr[left] can never be part of an
 *   answer — it is safe to discard it. Same logic mirrored for right.
 *   Each step throws away one element that can't be in the answer, so we
 *   never miss a pair.
 *
 * Dry run: arr = [1, 2, 3, 4, 6], target = 6
 *   | step | left | right | arr[l]+arr[r] | action      |
 *   |  1   |  0   |  4    | 1 + 6 = 7     | too big, r--|
 *   |  2   |  0   |  3    | 1 + 4 = 5     | too small,l++|
 *   |  3   |  1   |  3    | 2 + 4 = 6     | FOUND [1,3] |
 *
 * Time: O(n) — each step moves one pointer, pointers move at most n times
 *       in total. Double the array, double the work.
 * Space: O(1) — two integers.
 */
function pairWithTargetSumTwoPointers(arr, target) {
  let left = 0;
  let right = arr.length - 1;

  while (left < right) {
    const sum = arr[left] + arr[right];
    if (sum === target) return [left, right];
    if (sum < target) left++;
    else right--;
  }
  return [-1, -1];
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Binary search for the complement — O(n log n) time, O(1) space.
 *     For each i, binary-search (target - arr[i]) in the range i+1..n-1.
 *     Pros: also uses "sorted". Cons: slower than two pointers; more code.
 */
function pairWithTargetSumBinarySearch(arr, target) {
  for (let i = 0; i < arr.length; i++) {
    const need = target - arr[i];
    let lo = i + 1;
    let hi = arr.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (arr[mid] === need) return [i, mid];
      if (arr[mid] < need) lo = mid + 1;
      else hi = mid - 1;
    }
  }
  return [-1, -1];
}

/*
 * (b) Hash map — O(n) time, O(n) space.
 *     Works even if NOT sorted (this is the classic Two Sum, see the
 *     arrays/hashing folder). Pros: general. Cons: wastes the sorted
 *     property and uses extra memory.
 */
function pairWithTargetSumMap(arr, target) {
  const seen = new Map(); // value -> index
  for (let i = 0; i < arr.length; i++) {
    const need = target - arr[i];
    if (seen.has(need)) return [seen.get(need), i];
    if (!seen.has(arr[i])) seen.set(arr[i], i);
  }
  return [-1, -1];
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Two pointers. Mention brute force in one sentence, then say "the array is
 *   sorted, so I can use two pointers for O(n) time and O(1) space", and
 *   explain WHY discarding an element is safe. If the interviewer then says
 *   "what if it's not sorted?", switch to the hash map (or sort first:
 *   O(n log n), but you lose the original indices unless you store them).
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Return ALL unique pairs (values) that sum to target?
 *     -> On match, record the pair, then move both pointers and skip
 *        duplicates on both sides (see pairsAllUnique below).
 * Q2. Array not sorted?
 *     -> Hash map O(n)/O(n), or sort + two pointers O(n log n)/O(1)-ish.
 * Q3. Count pairs with sum LESS than target?
 *     -> If arr[l] + arr[r] < target, then ALL pairs (l, l+1..r) work:
 *        count += r - l; l++. Else r--.
 * Q4. Pair with a given DIFFERENCE k?
 *     -> Two pointers moving in the SAME direction (i, j both from left):
 *        if diff < k, j++; if diff > k, i++.
 * Q5. Closest pair sum to target?
 *     -> Same loop, track min |sum - target|.
 * Q6. 1-based indices (LeetCode 167)?
 *     -> Return [left + 1, right + 1].
 * Q7. Extend to three numbers?
 *     -> Fix one number, run this two-pointer on the rest: see Q03 three-sum.
 */
function pairsAllUnique(arr, target) {
  const result = [];
  let l = 0;
  let r = arr.length - 1;
  while (l < r) {
    const sum = arr[l] + arr[r];
    if (sum === target) {
      result.push([arr[l], arr[r]]);
      l++;
      r--;
      while (l < r && arr[l] === arr[l - 1]) l++;
      while (l < r && arr[r] === arr[r + 1]) r--;
    } else if (sum < target) l++;
    else r--;
  }
  return result;
}

function countPairsLessThan(arr, target) {
  let count = 0;
  let l = 0;
  let r = arr.length - 1;
  while (l < r) {
    if (arr[l] + arr[r] < target) {
      count += r - l; // arr[l] pairs with every index l+1..r
      l++;
    } else r--;
  }
  return count;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using `while (left <= right)` — when left === right you would add an
 *    element to ITSELF. [3] with target 6 would wrongly return [0, 0].
 * 2. Moving the wrong pointer: sum too small -> move LEFT (to grow the sum),
 *    not right. Say it out loud during the interview.
 * 3. Using two pointers on an UNSORTED array — the "discard" logic is only
 *    valid because of sorting. [3, 1, 2] target 3 fails.
 * 4. Sorting the input to use two pointers and then returning indices of the
 *    SORTED array, which don't match the original positions.
 * 5. Forgetting the "no pair" return value (returning undefined).
 * 6. Using a nested loop "because it's easy" and not mentioning the O(n)
 *    approach — the whole point of the question is the sorted property.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const approaches = {
  brute: pairWithTargetSumBrute,
  twoPointers: pairWithTargetSumTwoPointers,
  binarySearch: pairWithTargetSumBinarySearch,
  map: pairWithTargetSumMap,
};

// For the "any valid pair" cases, verify the pair rather than exact indices.
function isValidPair(arr, target, [i, j]) {
  if (i === -1) return false;
  return i < j && arr[i] + arr[j] === target;
}

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: [1,2,3,4,6], 6 valid`, isValidPair([1, 2, 3, 4, 6], 6, fn([1, 2, 3, 4, 6], 6)), true);
  check(`${name}: [2,5,9,11], 11`, fn([2, 5, 9, 11], 11), [0, 2]);
  check(`${name}: no pair`, fn([1, 2, 3], 100), [-1, -1]);
  check(`${name}: empty`, fn([], 5), [-1, -1]);
  check(`${name}: single element`, fn([3], 6), [-1, -1]);
  check(`${name}: duplicates [3,3]`, fn([3, 3], 6), [0, 1]);
  check(`${name}: negatives`, isValidPair([-5, -2, 0, 3, 7], 1, fn([-5, -2, 0, 3, 7], 1)), true);
}

console.log('\n--- follow-ups ---');
check('all unique pairs', pairsAllUnique([1, 1, 2, 3, 4, 4, 5], 6), [[1, 5], [2, 4]]);
check('count pairs < 5 in [1,2,3,4]', countPairsLessThan([1, 2, 3, 4], 5), 2); // (1,2),(1,3)
