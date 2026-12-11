/**
 * ==========================================================================
 * Searching & Sorting | Q04: Search in a Rotated Sorted Array
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A sorted array of DISTINCT numbers was rotated at an unknown pivot,
 *    e.g. [0,1,2,4,5,6,7] -> [4,5,6,7,0,1,2]. Given the rotated array and a
 *    target, return its index or -1. Must be O(log n). (LeetCode 33)
 *
 *    Examples:
 *      [4,5,6,7,0,1,2], target 0 -> 4
 *      [4,5,6,7,0,1,2], target 3 -> -1
 *      [1], target 0             -> -1
 *
 *    Constraints: values distinct; array may be rotated 0 times (fully sorted).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "Distinct values?" (duplicates make it
 *      O(n) worst case — LeetCode 81), "Could it be not rotated at all?",
 *      "Rotated left or right?" (doesn't matter).
 *
 *    - Identifying the expected output: an index or -1.
 *
 *    - Thinking about a solution:
 *      Linear scan is O(n) — always works, never what's asked.
 *      KEY INSIGHT: cut a rotated array anywhere at `mid` and AT LEAST ONE
 *      of the two halves is normally sorted.
 *
 *        [4, 5, 6, 7, 0, 1, 2]      mid = 3 (value 7)
 *         \_______/  \_____/
 *         sorted     contains the "drop"
 *
 *      How to tell which? If arr[lo] <= arr[mid], the LEFT half is sorted;
 *      otherwise the RIGHT half is sorted.
 *      For the sorted half we can check with a simple range test whether
 *      target lies inside it: if yes go there, if not go to the other half.
 *
 *    - Edge cases to consider: no rotation, rotation by n-1, one or two
 *      elements, target at the pivot, target at the ends, target absent,
 *      empty array.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (linear scan)
// ==========================================================================
/*
 * Logic: check every element.
 * Time: O(n). Space: O(1).
 * Mention it as a baseline only: "This ignores the structure. Since most
 * of the array is sorted, we can do O(log n)."
 */
function searchRotatedLinear(arr, target) {
  for (let i = 0; i < arr.length; i++) if (arr[i] === target) return i;
  return -1;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (one-pass modified binary search)
// ==========================================================================
/*
 * Logic:
 *   while lo <= hi:
 *     mid = lo + floor((hi - lo) / 2)
 *     if arr[mid] === target -> return mid
 *     if arr[lo] <= arr[mid]:                 // LEFT half [lo..mid] is sorted
 *        if arr[lo] <= target < arr[mid]: hi = mid - 1   (target in left)
 *        else:                           lo = mid + 1   (must be right)
 *     else:                                   // RIGHT half [mid..hi] is sorted
 *        if arr[mid] < target <= arr[hi]: lo = mid + 1   (target in right)
 *        else:                            hi = mid - 1
 *
 * Why `<=` in arr[lo] <= arr[mid]? When lo === mid (2-element range) the
 * left "half" is a single element — it IS sorted. Using `<` here is the
 * classic bug that fails on [3, 1] target 1.
 *
 * Dry run [4,5,6,7,0,1,2], target 0:
 *   | lo | hi | mid | arr[mid] | sorted half | target in it? | move     |
 *   |  0 |  6 |  3  |    7     | left 4..7   | 0 in [4,7)? no| lo = 4   |
 *   |  4 |  6 |  5  |    1     | left 0..1   | 0 in [0,1)? Y | hi = 4   |
 *   |  4 |  4 |  4  |    0     | FOUND -> 4                              |
 *
 * Time: O(log n) — each step discards half, just like normal binary search.
 * Space: O(1).
 *
 * WHY it works: in the sorted half, "is target in range?" is a reliable
 * yes/no question because sorted ranges are contiguous. If the answer is
 * no, target can only be in the other half. Either way we throw away half.
 */
function searchRotated(arr, target) {
  let lo = 0;
  let hi = arr.length - 1;
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (arr[mid] === target) return mid;

    if (arr[lo] <= arr[mid]) {
      // left half sorted
      if (arr[lo] <= target && target < arr[mid]) hi = mid - 1;
      else lo = mid + 1;
    } else {
      // right half sorted
      if (arr[mid] < target && target <= arr[hi]) lo = mid + 1;
      else hi = mid - 1;
    }
  }
  return -1;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Two-phase: (1) find the pivot = index of the MINIMUM with binary
 *    search (LeetCode 153); (2) normal binary search in the correct sorted
 *    part [0..pivot-1] or [pivot..n-1].
 *    Finding the min: if arr[mid] > arr[hi], the min is to the right
 *    (lo = mid + 1); else it is at mid or left (hi = mid).
 *    Pros: reuses plain binary search, easy to reason about, and the pivot
 *    also tells you the rotation count. Cons: two passes (still O(log n)).
 *
 * B) Duplicates allowed (LeetCode 81): when arr[lo] === arr[mid] ===
 *    arr[hi] you can't tell which half is sorted -> shrink both ends
 *    (lo++, hi--). Worst case O(n), e.g. [1,1,1,1,1,2,1,1].
 *
 * WHICH ONE TO USE IN AN INTERVIEW: the one-pass version (approach 2) is
 * the expected answer. If you are nervous about the conditions, the
 * two-phase version is a perfectly good, more mechanical alternative —
 * say why both are O(log n).
 */
function findMinIndex(arr) {
  let lo = 0;
  let hi = arr.length - 1;
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (arr[mid] > arr[hi]) lo = mid + 1; // drop is to the right of mid
    else hi = mid; // mid could be the min
  }
  return lo;
}

function binarySearchRange(arr, target, lo, hi) {
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

function searchRotatedTwoPhase(arr, target) {
  if (arr.length === 0) return -1;
  const pivot = findMinIndex(arr); // index of smallest element
  const n = arr.length;
  // Right part [pivot..n-1] holds the small values; left part [0..pivot-1] the big ones.
  if (target >= arr[pivot] && target <= arr[n - 1]) return binarySearchRange(arr, target, pivot, n - 1);
  return binarySearchRange(arr, target, 0, pivot - 1);
}

function searchRotatedWithDuplicates(arr, target) {
  let lo = 0;
  let hi = arr.length - 1;
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (arr[mid] === target) return true;
    if (arr[lo] === arr[mid] && arr[mid] === arr[hi]) {
      lo++; // can't decide: shrink both sides
      hi--;
    } else if (arr[lo] <= arr[mid]) {
      if (arr[lo] <= target && target < arr[mid]) hi = mid - 1;
      else lo = mid + 1;
    } else {
      if (arr[mid] < target && target <= arr[hi]) lo = mid + 1;
      else hi = mid - 1;
    }
  }
  return false;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Find the minimum in a rotated sorted array? -> findMinIndex (O(log n)).
 *
 * 2. How many times was the array rotated? -> the index of the minimum.
 *
 * 3. What if duplicates are allowed? -> searchRotatedWithDuplicates,
 *    worst case O(n); explain why (can't tell which half is sorted).
 *
 * 4. Why compare arr[mid] with arr[hi] (not arr[lo]) when finding the min?
 *    -> With arr[lo], a non-rotated array [1,2,3] is ambiguous; arr[hi]
 *       always tells you on which side the drop is.
 *
 * 5. Find the peak element / search in a bitonic array?
 *    -> Same family: compare arr[mid] with arr[mid+1] to know which slope
 *       you're on, then binary search.
 *
 * 6. Can you do this with recursion? -> Yes, pass lo/hi; O(log n) stack.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `arr[lo] < arr[mid]` instead of `<=` -> fails when lo === mid:
 *      [3, 1], target 1: lo=0, mid=0: 3 < 3 false -> treats right as sorted
 *      -> checks 3 < 1 ... -> goes left -> returns -1. Wrong!
 *
 * 2. Using strict `<` on both ends of the range test:
 *      arr[lo] < target  -> misses target === arr[lo].
 *
 * 3. Including mid in the range test (target <= arr[mid]) — harmless but
 *    confusing since mid was already checked; be consistent.
 *
 * 4. Finding the pivot with arr[mid] > arr[lo] — breaks for unrotated input.
 *
 * 5. Assuming the duplicates version is still O(log n).
 *
 * 6. Forgetting the empty-array case in the two-phase approach
 *    (arr[pivot] would be undefined).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const r = [4, 5, 6, 7, 0, 1, 2];
const cases = [
  [r, 0, 4],
  [r, 3, -1],
  [r, 4, 0],
  [r, 2, 6],
  [r, 7, 3],
  [[1], 0, -1],
  [[1], 1, 0],
  [[3, 1], 1, 1],
  [[1, 3], 3, 1],
  [[1, 2, 3, 4, 5], 4, 3], // not rotated
  [[5, 1, 2, 3, 4], 5, 0], // rotated by n-1
  [[], 5, -1],
];
const fns = { searchRotatedLinear, searchRotated, searchRotatedTwoPhase };
for (const [name, fn] of Object.entries(fns)) {
  for (const [arr, t, expected] of cases) check(`${name}(${JSON.stringify(arr)}, ${t})`, fn(arr, t), expected);
}

console.log('--- exhaustive: every rotation of [0..9], every target -1..10 ---');
let allOk = true;
const base = [...Array(10).keys()];
for (let k = 0; k < base.length; k++) {
  const rotated = [...base.slice(k), ...base.slice(0, k)];
  for (let t = -1; t <= 10; t++) {
    const want = rotated.indexOf(t);
    if (searchRotated(rotated, t) !== want || searchRotatedTwoPhase(rotated, t) !== want) allOk = false;
  }
}
check('all rotations agree with indexOf', allOk, true);

console.log('--- min / duplicates ---');
check('findMinIndex([4,5,6,7,0,1,2])', findMinIndex(r), 4);
check('findMinIndex([1,2,3]) (no rotation)', findMinIndex([1, 2, 3]), 0);
check('dupes: [2,5,6,0,0,1,2] has 0', searchRotatedWithDuplicates([2, 5, 6, 0, 0, 1, 2], 0), true);
check('dupes: [2,5,6,0,0,1,2] has 3', searchRotatedWithDuplicates([2, 5, 6, 0, 0, 1, 2], 3), false);
check('dupes: [1,1,1,1,1,2,1,1] has 2', searchRotatedWithDuplicates([1, 1, 1, 1, 1, 2, 1, 1], 2), true);
