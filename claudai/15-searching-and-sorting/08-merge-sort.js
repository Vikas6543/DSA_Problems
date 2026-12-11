/**
 * ==========================================================================
 * Searching & Sorting | Q08: Merge Sort
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Sort an array of numbers in ascending order in O(n log n) using
 *    Merge Sort, without Array.prototype.sort.
 *
 *    Examples:
 *      [38, 27, 43, 3, 9, 82, 10] -> [3, 9, 10, 27, 38, 43, 82]
 *      [5, 2, 4, 6, 1, 3]         -> [1, 2, 3, 4, 5, 6]
 *      []                         -> []
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "Stable needed?" (merge sort is
 *      stable), "Memory limits?" (it uses O(n) extra), "Linked list or
 *      array?" (merge sort is THE sort for linked lists).
 *
 *    - Identifying the expected output: a new sorted array.
 *
 *    - Thinking about a solution — DIVIDE AND CONQUER:
 *        1. DIVIDE: split the array into two halves.
 *        2. CONQUER: sort each half recursively (trust the recursion).
 *        3. COMBINE: MERGE two sorted halves into one sorted array — easy
 *           with two pointers: repeatedly take the smaller front element.
 *      Base case: an array of 0 or 1 elements is already sorted.
 *
 *                     [38 27 43 3 9 82 10]
 *                    /                    \
 *             [38 27 43]               [3 9 82 10]
 *              /      \                 /        \
 *           [38]   [27 43]          [3 9]      [82 10]
 *                  /    \           /   \      /    \
 *               [27]   [43]       [3]   [9]  [82]  [10]
 *      ---------------- merge back up ----------------
 *           [38]   [27 43]          [3 9]      [10 82]
 *             [27 38 43]               [3 9 10 82]
 *                  [3 9 10 27 38 43 82]
 *
 *    - Edge cases to consider: empty, one element, two elements, odd
 *      length, duplicates (stability), already sorted, negatives.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (slice + shift-based merge)
// ==========================================================================
/*
 * Logic: the "first attempt" most people write:
 *   mergeSort(arr) = merge(mergeSort(left half), mergeSort(right half))
 *   merge uses left.shift() / right.shift() to take the smaller front.
 *
 * Problem: Array.prototype.shift() is O(n) — it re-indexes every element.
 * So the merge step becomes O(n^2) in the worst case, and the "O(n log n)"
 * sort is secretly much slower on big inputs.
 *
 * Time: up to O(n^2) because of shift(); Space: O(n log n) total
 * allocations from slicing at every level (O(n) live at once).
 */
function mergeShift(left, right) {
  const result = [];
  while (left.length && right.length) {
    result.push(left[0] <= right[0] ? left.shift() : right.shift()); // <= keeps it stable
  }
  return [...result, ...left, ...right];
}

function mergeSortNaive(arr) {
  if (arr.length <= 1) return arr;
  const mid = Math.floor(arr.length / 2);
  return mergeShift(mergeSortNaive(arr.slice(0, mid)), mergeSortNaive(arr.slice(mid)));
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (index-based merge, O(n log n))
// ==========================================================================
/*
 * Fix: merge with two INDEX pointers i and j instead of shift().
 *
 * merge(left, right):
 *   i = 0, j = 0, result = []
 *   while i < left.length and j < right.length:
 *     take the smaller of left[i], right[j] (use <= for stability), advance it
 *   append whatever is left in either array (already sorted)
 *
 * Dry run merge([27, 38, 43], [3, 9, 10, 82]):
 *   | i | j | compare   | take | result                    |
 *   | 0 | 0 | 27 vs 3   |  3   | [3]                       |
 *   | 0 | 1 | 27 vs 9   |  9   | [3, 9]                    |
 *   | 0 | 2 | 27 vs 10  |  10  | [3, 9, 10]                |
 *   | 0 | 3 | 27 vs 82  |  27  | [3, 9, 10, 27]            |
 *   | 1 | 3 | 38 vs 82  |  38  | [.., 38]                  |
 *   | 2 | 3 | 43 vs 82  |  43  | [.., 43]                  |
 *   left done -> append [82] -> [3, 9, 10, 27, 38, 43, 82]
 *
 * Time: O(n log n) in ALL cases. Why: the array is halved log2(n) times
 * (the tree height), and at each LEVEL the merges together touch all n
 * elements once. n work * log n levels. 1M elements ≈ 20M steps instead
 * of 1 trillion for O(n^2).
 * Space: O(n) for the merge buffers + O(log n) recursion stack.
 * Stable: YES, because ties take from the LEFT half first (`<=`).
 *
 * WHY it works: merging two sorted lists by always taking the smaller
 * front element produces a sorted list (the smallest remaining element is
 * always at one of the two fronts). Induction does the rest.
 */
function merge(left, right) {
  const result = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i] <= right[j]) result.push(left[i++]);
    else result.push(right[j++]);
  }
  while (i < left.length) result.push(left[i++]);
  while (j < right.length) result.push(right[j++]);
  return result;
}

function mergeSort(arr) {
  if (arr.length <= 1) return arr.slice(); // return a copy for consistency
  const mid = Math.floor(arr.length / 2);
  return merge(mergeSort(arr.slice(0, mid)), mergeSort(arr.slice(mid)));
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Index-range merge sort with ONE auxiliary buffer — no slicing.
 *    Sort arr[lo..hi] in place using a shared temp array. Fewer
 *    allocations; this is what you'd write in a performance-sensitive
 *    setting.
 *
 * B) Bottom-up (iterative) merge sort — no recursion. Merge runs of size
 *    1, then 2, 4, 8, ... until the run size >= n. Pros: no stack; this is
 *    the idea behind TimSort's run merging. Cons: index math is fiddly.
 *
 * C) Generic merge sort with a comparator — sort objects stably by key.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: approach 2 (clean, recursive,
 * index-based merge). Draw the split/merge tree and explain why it's
 * n log n. Mention the shift() trap and that merge sort is stable and
 * the standard choice for linked lists / external sorting.
 */
function mergeSortInPlaceBuffer(input) {
  const arr = [...input];
  const temp = new Array(arr.length);
  function sort(lo, hi) {
    if (lo >= hi) return;
    const mid = lo + Math.floor((hi - lo) / 2);
    sort(lo, mid);
    sort(mid + 1, hi);
    if (arr[mid] <= arr[mid + 1]) return; // small optimisation: halves already in order
    let i = lo;
    let j = mid + 1;
    let k = lo;
    while (i <= mid && j <= hi) temp[k++] = arr[i] <= arr[j] ? arr[i++] : arr[j++];
    while (i <= mid) temp[k++] = arr[i++];
    while (j <= hi) temp[k++] = arr[j++];
    for (let x = lo; x <= hi; x++) arr[x] = temp[x];
  }
  sort(0, arr.length - 1);
  return arr;
}

function mergeSortBottomUp(input) {
  let arr = [...input];
  const n = arr.length;
  for (let size = 1; size < n; size *= 2) {
    const next = [];
    for (let lo = 0; lo < n; lo += 2 * size) {
      const left = arr.slice(lo, lo + size);
      const right = arr.slice(lo + size, lo + 2 * size);
      next.push(...merge(left, right));
    }
    arr = next;
  }
  return arr;
}

function mergeSortWith(arr, cmp = (a, b) => a - b) {
  if (arr.length <= 1) return arr.slice();
  const mid = Math.floor(arr.length / 2);
  const left = mergeSortWith(arr.slice(0, mid), cmp);
  const right = mergeSortWith(arr.slice(mid), cmp);
  const out = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) out.push(cmp(left[i], right[j]) <= 0 ? left[i++] : right[j++]);
  return out.concat(left.slice(i), right.slice(j));
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Merge two sorted arrays (LeetCode 88)?
 *    -> The merge step alone. In-place variant: fill from the END.
 *
 * 2. Count inversions in an array?
 *    -> During merge, when right[j] < left[i], ALL remaining left elements
 *       (left.length - i) form inversions with right[j]. O(n log n).
 *
 * 3. Merge sort vs quick sort?
 *    -> Merge: always O(n log n), stable, O(n) extra memory.
 *       Quick: O(n log n) average, O(n^2) worst, in place, not stable,
 *       usually faster in practice (cache-friendly).
 *
 * 4. Sort a linked list (LeetCode 148)?
 *    -> Merge sort: find middle with slow/fast pointers, merge with O(1)
 *       extra space by relinking nodes.
 *
 * 5. Sort data that doesn't fit in memory?
 *    -> External merge sort: sort chunks, write to disk, k-way merge (heap).
 *
 * 6. What does Array.prototype.sort use in V8?
 *    -> TimSort (since V8 7.0 / 2018): merge sort + insertion sort hybrid,
 *       stable, O(n) on already-sorted data.
 */
function countInversions(input) {
  let count = 0;
  function sortCount(arr) {
    if (arr.length <= 1) return arr;
    const mid = Math.floor(arr.length / 2);
    const left = sortCount(arr.slice(0, mid));
    const right = sortCount(arr.slice(mid));
    const out = [];
    let i = 0;
    let j = 0;
    while (i < left.length && j < right.length) {
      if (left[i] <= right[j]) out.push(left[i++]);
      else {
        count += left.length - i; // all remaining left items are > right[j]
        out.push(right[j++]);
      }
    }
    return out.concat(left.slice(i), right.slice(j));
  }
  sortCount(input);
  return count;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using shift() in merge -> hidden O(n^2).
 *
 * 2. Using `<` instead of `<=` when comparing left vs right -> equal
 *    elements from the right go first -> NOT stable.
 *
 * 3. Forgetting to append the leftovers after the main merge loop.
 *
 * 4. Wrong base case: `if (arr.length === 0)` -> a 1-element array splits
 *    into [] and [x] forever -> stack overflow.
 *
 * 5. mid = arr.length / 2 without flooring -> slice handles it, but
 *    index-range versions break. Always floor.
 *
 * 6. `result.push(...hugeArray)` — spreading huge arrays as arguments can
 *    exceed the argument limit; use loops or concat for big data.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const cases = [[38, 27, 43, 3, 9, 82, 10], [5, 2, 4, 6, 1, 3], [], [1], [2, 1], [3, 1, 2, 3, 1], [-4, 0, -9, 7], [1, 2, 3, 4, 5]];
const fns = { mergeSortNaive: (a) => mergeSortNaive([...a]), mergeSort, mergeSortInPlaceBuffer, mergeSortBottomUp, mergeSortWith };
for (const [name, fn] of Object.entries(fns)) {
  for (const input of cases) check(`${name}(${JSON.stringify(input)})`, fn(input), [...input].sort((a, b) => a - b));
}

let allOk = true;
for (let t = 0; t < 50; t++) {
  const arr = Array.from({ length: 1 + Math.floor(Math.random() * 60) }, () => Math.floor(Math.random() * 100) - 50);
  const want = JSON.stringify([...arr].sort((a, b) => a - b));
  for (const fn of Object.values(fns)) if (JSON.stringify(fn(arr)) !== want) allOk = false;
}
check('50 random arrays sorted correctly by all versions', allOk, true);

console.log('--- stability, merge, inversions ---');
const people = [
  { n: 'A', age: 30 },
  { n: 'B', age: 20 },
  { n: 'C', age: 30 },
  { n: 'D', age: 20 },
];
check('stable by age', mergeSortWith(people, (a, b) => a.age - b.age).map((p) => p.n), ['B', 'D', 'A', 'C']);
check('merge([1,4,7],[2,3,9])', merge([1, 4, 7], [2, 3, 9]), [1, 2, 3, 4, 7, 9]);
check('countInversions([2,4,1,3,5]) = 3', countInversions([2, 4, 1, 3, 5]), 3);
check('countInversions([5,4,3,2,1]) = 10', countInversions([5, 4, 3, 2, 1]), 10);

console.log('--- timing: naive (shift) vs optimized on 20k elements ---');
const big = Array.from({ length: 20000 }, () => Math.random());
let t0 = Date.now();
mergeSortNaive([...big]);
const naiveMs = Date.now() - t0;
t0 = Date.now();
const res = mergeSort(big);
const fastMs = Date.now() - t0;
console.log(`naive: ${naiveMs} ms, optimized: ${fastMs} ms (numbers vary by machine)`);
check('optimized result is sorted', res.every((x, i) => i === 0 || res[i - 1] <= x), true);
