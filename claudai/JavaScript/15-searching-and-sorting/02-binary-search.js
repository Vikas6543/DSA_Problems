/**
 * ==========================================================================
 * Searching & Sorting | Q02: Binary Search (Iterative & Recursive)
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given a SORTED (ascending) array of numbers and a target, return the
 *    index of target, or -1 if it is not present. Must run in O(log n).
 *    (LeetCode 704)
 *
 *    Examples:
 *      binarySearch([-1, 0, 3, 5, 9, 12], 9) -> 4
 *      binarySearch([-1, 0, 3, 5, 9, 12], 2) -> -1
 *      binarySearch([5], 5)                  -> 0
 *
 *    Constraints: array sorted ascending, values distinct (if duplicates,
 *    any matching index is acceptable — see Q03 for first/last).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "Sorted ascending?", "Duplicates?",
 *      "Return any index or the first?", "Empty array possible?"
 *
 *    - Identifying the expected output: an index or -1.
 *
 *    - Thinking about a solution: Linear search ignores the fact that the
 *      array is sorted. Like finding a word in a dictionary: open the
 *      middle; if your word comes later, throw away the left half. Each
 *      comparison throws away HALF the remaining elements.
 *        n = 1,000,000 -> at most ~20 comparisons (2^20 ≈ 1M).
 *
 *      The hard part is not the idea, it's the BOUNDARIES (off-by-one).
 *      Pick ONE convention and keep the "invariant" in your head:
 *        Closed interval [lo, hi]: target, if present, is in arr[lo..hi].
 *          loop while lo <= hi   (a 1-element range lo === hi is still valid)
 *          go right: lo = mid + 1  (mid already checked)
 *          go left:  hi = mid - 1
 *
 *    - Edge cases to consider: empty array, one element, target smaller
 *      than all / larger than all, target at first/last index, even vs odd
 *      length, huge indices (overflow-safe mid in other languages).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (linear scan)
// ==========================================================================
/*
 * Logic: check every element; since the array is sorted we can at least
 * stop early once arr[i] > target.
 *
 * Time: O(n) — 1M elements -> up to 1M comparisons.
 * Space: O(1).
 * This ignores the sorted property — the interviewer expects you to say
 * that and move on to binary search.
 */
function searchLinear(arr, target) {
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] === target) return i;
    if (arr[i] > target) break; // sorted: target can't appear later
  }
  return -1;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (iterative binary search)
// ==========================================================================
/*
 * Logic (closed interval [lo, hi]):
 *   lo = 0, hi = n - 1
 *   while lo <= hi:
 *     mid = lo + floor((hi - lo) / 2)
 *     if arr[mid] === target -> return mid
 *     if arr[mid] <  target  -> lo = mid + 1   (target is on the right)
 *     else                   -> hi = mid - 1   (target is on the left)
 *   return -1   (range became empty)
 *
 * OVERFLOW-SAFE MID:
 *   `(lo + hi) / 2` overflows in Java/C++ when lo + hi > 2^31 - 1 (a famous
 *   bug that lived in Java's library for ~9 years). `lo + (hi - lo) / 2`
 *   never exceeds hi. In JS, numbers are 64-bit floats so lo + hi is safe
 *   up to 2^53, BUT `(lo + hi) >> 1` uses 32-bit ints and DOES break above
 *   2^31. Writing the safe form shows you know the issue.
 *
 * Dry run binarySearch([-1, 0, 3, 5, 9, 12], 9):
 *   | lo | hi | mid | arr[mid] | action          |
 *   |  0 |  5 |  2  |    3     | 3 < 9 -> lo = 3 |
 *   |  3 |  5 |  4  |    9     | FOUND -> 4      |
 *
 * Dry run target 2 (not present):
 *   |  0 |  5 |  2  |    3     | 3 > 2 -> hi = 1 |
 *   |  0 |  1 |  0  |   -1     | -1 < 2 -> lo = 1|
 *   |  1 |  1 |  1  |    0     | 0 < 2 -> lo = 2 |
 *   lo(2) > hi(1) -> return -1
 *
 * Time: O(log n) — the range halves each step; doubling n adds just ONE step.
 * Space: O(1) — three variables.
 *
 * WHY it works: invariant "if target exists, it is within [lo, hi]".
 * Each step keeps the invariant (we only discard halves that can't contain
 * target, thanks to sorting) and strictly shrinks the range (mid ± 1), so
 * the loop ends.
 */
function binarySearch(arr, target) {
  let lo = 0;
  let hi = arr.length - 1;
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2); // overflow-safe
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Recursive binary search — same logic, the range is passed as params.
 *    Pros: mirrors the "divide" idea, short. Cons: O(log n) stack space
 *    (tiny — 1M elements = ~20 frames), slightly slower.
 *
 * B) Half-open interval [lo, hi) — hi = n, loop `while lo < hi`, go left
 *    with `hi = mid` (NOT mid - 1, because hi is exclusive). This style is
 *    used for "lower bound" (first index >= target), which is the base of
 *    first/last occurrence, insert position, etc.
 *
 * C) Lower-bound + check: find the first index with arr[i] >= target, then
 *    verify arr[i] === target. Handles duplicates (returns the FIRST one).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: the iterative closed-interval version.
 * Say the invariant out loud, use the safe mid, and dry-run a "not found"
 * case to prove there's no infinite loop. Know the recursive version if
 * asked, and lower bound for follow-ups.
 */
function binarySearchRecursive(arr, target, lo = 0, hi = arr.length - 1) {
  if (lo > hi) return -1; // base: empty range
  const mid = lo + Math.floor((hi - lo) / 2);
  if (arr[mid] === target) return mid; // base: found
  return arr[mid] < target
    ? binarySearchRecursive(arr, target, mid + 1, hi)
    : binarySearchRecursive(arr, target, lo, mid - 1);
}

// Returns the first index i such that arr[i] >= target (arr.length if none).
function lowerBound(arr, target) {
  let lo = 0;
  let hi = arr.length; // half-open [lo, hi)
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (arr[mid] < target) lo = mid + 1;
    else hi = mid; // mid might be the answer, keep it
  }
  return lo;
}

function binarySearchLowerBound(arr, target) {
  const i = lowerBound(arr, target);
  return i < arr.length && arr[i] === target ? i : -1;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Search insert position (LeetCode 35)?  -> lowerBound(arr, target).
 *
 * 2. First / last occurrence with duplicates? -> see Q03 (keep searching
 *    after a match).
 *
 * 3. Integer square root of x without Math.sqrt?
 *    -> Binary search on the ANSWER: largest m with m*m <= x.
 *
 * 4. Why is it O(log n)? -> n, n/2, n/4, ..., 1 -> log2(n) steps.
 *
 * 5. Can you binary search a linked list?
 *    -> Not efficiently: finding the middle is O(n), so total O(n).
 *
 * 6. Rotated sorted array? -> see Q04 (one half is always sorted).
 *
 * 7. "Binary search on answer" problems: Koko eating bananas, ship packages
 *    in D days, minimum capacity... — any monotonic yes/no condition.
 */
function mySqrt(x) {
  let lo = 0;
  let hi = x;
  let ans = 0;
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (mid * mid <= x) {
      ans = mid; // mid works, try bigger
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

// ==========================================================================
// 6. COMMON MISTAKES  (mostly OFF-BY-ONE)
// ==========================================================================
/*
 * 1. `while (lo < hi)` with closed interval -> misses the last single
 *    element: binarySearch([5], 5) would return -1.
 *
 * 2. `lo = mid` / `hi = mid` in the closed version -> infinite loop when
 *    lo and hi are adjacent (mid keeps equal to lo).
 *
 * 3. Mixing conventions: hi = arr.length with `while (lo <= hi)` ->
 *    reads arr[arr.length] (undefined).
 *
 * 4. Forgetting Math.floor: mid = (lo + hi) / 2 -> 2.5 -> arr[2.5] is
 *    undefined in JS (no error, just wrong!).
 *
 * 5. `(lo + hi) >> 1` for big indices > 2^31 -> negative number in JS.
 *
 * 6. Running binary search on UNSORTED data, or on data sorted with the
 *    default .sort() (string order: [1, 10, 2]).
 *
 * 7. Recursive version forgetting `return` before the recursive call.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const arr = [-1, 0, 3, 5, 9, 12];
const cases = [
  [arr, 9, 4],
  [arr, 2, -1],
  [arr, -1, 0],
  [arr, 12, 5],
  [arr, -5, -1],
  [arr, 100, -1],
  [[5], 5, 0],
  [[5], 6, -1],
  [[], 1, -1],
  [[1, 3], 3, 1],
];
const fns = { searchLinear, binarySearch, binarySearchRecursive, binarySearchLowerBound };
for (const [name, fn] of Object.entries(fns)) {
  for (const [a, t, expected] of cases) check(`${name}(${JSON.stringify(a)}, ${t})`, fn(a, t), expected);
}

console.log('--- exhaustive check vs indexOf on 0..199 (even numbers) ---');
const evens = Array.from({ length: 100 }, (_, i) => i * 2);
let allOk = true;
for (let t = -1; t < 202; t++) {
  if (binarySearch(evens, t) !== evens.indexOf(t) || binarySearchRecursive(evens, t) !== evens.indexOf(t)) allOk = false;
}
check('binary search agrees with indexOf for every target', allOk, true);

console.log('--- lowerBound / sqrt ---');
check('lowerBound([1,3,5,6], 5)', lowerBound([1, 3, 5, 6], 5), 2);
check('lowerBound([1,3,5,6], 2) (insert pos)', lowerBound([1, 3, 5, 6], 2), 1);
check('lowerBound([1,3,5,6], 7)', lowerBound([1, 3, 5, 6], 7), 4);
check('mySqrt(8)', mySqrt(8), 2);
check('mySqrt(2147395599)', mySqrt(2147395599), 46339);

console.log('--- overflow demo ---');
const bigLo = 2 ** 31 - 10;
const bigHi = 2 ** 31 + 10;
console.log('(lo + hi) >> 1          =', (bigLo + bigHi) >> 1, ' <- wrong (32-bit overflow)');
console.log('lo + floor((hi-lo)/2)   =', bigLo + Math.floor((bigHi - bigLo) / 2), ' <- correct');
