/**
 * ==========================================================================
 * Searching & Sorting | Q03: First and Last Occurrence in a Sorted Array
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given a sorted (ascending) array that may contain DUPLICATES and a
 *    target, return [firstIndex, lastIndex] of target, or [-1, -1] if it
 *    is not present. Must run in O(log n). (LeetCode 34)
 *
 *    Examples:
 *      [5, 7, 7, 8, 8, 10], target 8 -> [3, 4]
 *      [5, 7, 7, 8, 8, 10], target 6 -> [-1, -1]
 *      [], target 0                  -> [-1, -1]
 *
 *    Constraints: 0 <= n <= 10^5, sorted ascending.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "Sorted? Ascending?", "Return format?",
 *      "Also asked: COUNT of occurrences" (= last - first + 1).
 *
 *    - Identifying the expected output: an array of two indices.
 *
 *    - Thinking about a solution:
 *      Simple: linear scan — O(n).
 *      Tempting: binary search to find ANY 8, then walk left/right — but
 *      if the whole array is 8s, walking is O(n) again.
 *      Correct: run binary search TWICE, and when you find target DON'T
 *      STOP:
 *        - for FIRST: record mid, keep searching LEFT  (hi = mid - 1)
 *        - for LAST : record mid, keep searching RIGHT (lo = mid + 1)
 *      Both runs are O(log n).
 *
 *    - Edge cases to consider: empty array, target absent, target smaller
 *      / larger than everything, all elements equal target, single element,
 *      target at both ends.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (linear scan)
// ==========================================================================
/*
 * Logic: walk the array; first time we see target set `first`; every time
 * we see it update `last`. Because the array is sorted, we can stop once
 * arr[i] > target.
 *
 * Dry run [5, 7, 7, 8, 8, 10], target 8:
 *   | i | arr[i] | first | last |
 *   | 3 |   8    |   3   |  3   |
 *   | 4 |   8    |   3   |  4   |
 *   | 5 |  10    | stop (10 > 8)
 *   -> [3, 4]
 *
 * Time: O(n) — e.g. an array of 100k identical values is fully scanned.
 * Space: O(1).
 */
function searchRangeLinear(arr, target) {
  let first = -1;
  let last = -1;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] === target) {
      if (first === -1) first = i;
      last = i;
    } else if (arr[i] > target) break;
  }
  return [first, last];
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (two modified binary searches)
// ==========================================================================
/*
 * Logic: one helper with a flag `findFirst`.
 *   result = -1
 *   while lo <= hi:
 *     mid = lo + floor((hi - lo) / 2)
 *     if arr[mid] === target:
 *        result = mid                    // a candidate answer
 *        if findFirst: hi = mid - 1       // maybe more on the left
 *        else:         lo = mid + 1       // maybe more on the right
 *     else if arr[mid] < target: lo = mid + 1
 *     else: hi = mid - 1
 *   return result
 *
 * Dry run FIRST, [5, 7, 7, 8, 8, 10], target 8:
 *   | lo | hi | mid | arr[mid] | action                       | result |
 *   |  0 |  5 |  2  |    7     | 7 < 8 -> lo = 3              |  -1    |
 *   |  3 |  5 |  4  |    8     | match, go left -> hi = 3     |   4    |
 *   |  3 |  3 |  3  |    8     | match, go left -> hi = 2     |   3    |
 *   lo > hi -> first = 3
 *
 * Dry run LAST:
 *   |  0 |  5 |  2  |    7     | lo = 3                       |  -1    |
 *   |  3 |  5 |  4  |    8     | match, go right -> lo = 5    |   4    |
 *   |  5 |  5 |  5  |   10     | 10 > 8 -> hi = 4             |   4    |
 *   lo > hi -> last = 4                         => [3, 4]
 *
 * Time: O(log n) — two binary searches = 2 * log n = O(log n).
 * Space: O(1).
 *
 * WHY it works: whenever we see the target we save it (so we never lose a
 * valid answer) and continue in the half that could contain a "more
 * extreme" occurrence. When the range is empty, the saved value is the
 * extreme one.
 */
function findBound(arr, target, findFirst) {
  let lo = 0;
  let hi = arr.length - 1;
  let result = -1;
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (arr[mid] === target) {
      result = mid;
      if (findFirst) hi = mid - 1;
      else lo = mid + 1;
    } else if (arr[mid] < target) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return result;
}

function searchRange(arr, target) {
  const first = findBound(arr, target, true);
  if (first === -1) return [-1, -1]; // not present, skip second search
  return [first, findBound(arr, target, false)];
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) lowerBound / upperBound (C++ STL style, half-open interval):
 *      lowerBound(t) = first index with arr[i] >= t
 *      upperBound(t) = first index with arr[i] >  t
 *      first = lowerBound(t);  last = upperBound(t) - 1
 *    Trick: upperBound(t) === lowerBound(t + 1) for integers.
 *    Pros: one reusable function; also gives count = upper - lower.
 *
 * B) Binary search once + expand left/right.
 *    Pros: simple. Cons: O(n) worst case (all duplicates) — mention it to
 *    show you know why it's not acceptable.
 *
 * C) Built-ins: [arr.indexOf(t), arr.lastIndexOf(t)] — O(n), fine for
 *    small UI arrays, not what's asked here.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: approach 2 (one helper with a flag) —
 * easy to explain and debug. Mention lower/upper bound as the general tool.
 */
function lowerBound(arr, t) {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (arr[mid] < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function upperBound(arr, t) {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (arr[mid] <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function searchRangeBounds(arr, target) {
  const lo = lowerBound(arr, target);
  if (lo === arr.length || arr[lo] !== target) return [-1, -1];
  return [lo, upperBound(arr, target) - 1];
}

function searchRangeExpand(arr, target) {
  let lo = 0;
  let hi = arr.length - 1;
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (arr[mid] === target) {
      let l = mid;
      let r = mid;
      while (l > 0 && arr[l - 1] === target) l--; // O(k) walk
      while (r < arr.length - 1 && arr[r + 1] === target) r++;
      return [l, r];
    }
    if (arr[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return [-1, -1];
}

const searchRangeBuiltin = (arr, t) => [arr.indexOf(t), arr.lastIndexOf(t)];

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Count occurrences of target in O(log n)?
 *    -> upperBound - lowerBound (0 if absent).
 *
 * 2. Why not stop at the first match like normal binary search?
 *    -> A match in the middle of a run of duplicates isn't the boundary.
 *
 * 3. Find the first element >= target (ceiling) / last element <= target (floor)?
 *    -> lowerBound gives ceiling index; upperBound - 1 gives floor index.
 *
 * 4. Array sorted in DESCENDING order?
 *    -> Flip the comparisons (< becomes >).
 *
 * 5. Find first 1 in a sorted binary array [0,0,0,1,1]?
 *    -> lowerBound(arr, 1). Same idea: "first true" in a monotonic array.
 *
 * 6. Infinite / unknown-length sorted stream?
 *    -> Exponential search: double hi (1, 2, 4, 8...) until arr[hi] >= t,
 *       then binary search inside.
 */
const countOccurrences = (arr, t) => upperBound(arr, t) - lowerBound(arr, t);

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Returning immediately on the first match -> returns a middle index.
 *
 * 2. Forgetting to store `result = mid` before moving on -> answer lost.
 *
 * 3. In the FIRST search moving right on a match (or vice versa) ->
 *    swapped answers.
 *
 * 4. Mixing half-open (hi = n, lo < hi, hi = mid) with closed
 *    (hi = n - 1, lo <= hi, hi = mid - 1) rules -> infinite loops or
 *    out-of-range reads.
 *
 * 5. lowerBound without checking arr[lo] === target -> reporting an
 *    insert position as if target was found.
 *
 * 6. "Binary search then expand" claimed as O(log n) — it's O(n) worst case.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const a = [5, 7, 7, 8, 8, 10];
const cases = [
  [a, 8, [3, 4]],
  [a, 6, [-1, -1]],
  [a, 5, [0, 0]],
  [a, 10, [5, 5]],
  [a, 7, [1, 2]],
  [a, 11, [-1, -1]],
  [a, 1, [-1, -1]],
  [[], 0, [-1, -1]],
  [[2, 2, 2, 2, 2], 2, [0, 4]],
  [[1], 1, [0, 0]],
];
const fns = { searchRangeLinear, searchRange, searchRangeBounds, searchRangeExpand, searchRangeBuiltin };
for (const [name, fn] of Object.entries(fns)) {
  for (const [arr, t, expected] of cases) check(`${name}(${JSON.stringify(arr)}, ${t})`, fn(arr, t), expected);
}

console.log('--- counting ---');
check('countOccurrences(a, 7)', countOccurrences(a, 7), 2);
check('countOccurrences(a, 9)', countOccurrences(a, 9), 0);
const bigSame = new Array(100000).fill(3);
check('count in 100k identical values', countOccurrences(bigSame, 3), 100000);
check('searchRange on 100k identical values', searchRange(bigSame, 3), [0, 99999]);
