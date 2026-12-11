/**
 * ==========================================================================
 * Searching & Sorting | Q09: Quick Sort
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Sort an array of numbers in ascending order using Quick Sort,
 *    without Array.prototype.sort.
 *
 *    Examples:
 *      [10, 7, 8, 9, 1, 5] -> [1, 5, 7, 8, 9, 10]
 *      [3, 3, 3]           -> [3, 3, 3]
 *      []                  -> []
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "In place?" (classic quick sort is),
 *      "Stable?" (no), "Worst-case guarantee needed?" (quick sort's worst
 *      case is O(n^2) — interviewers love asking how to avoid it).
 *
 *    - Identifying the expected output: the sorted array.
 *
 *    - Thinking about a solution — DIVIDE AND CONQUER, but the work happens
 *      BEFORE the recursion (merge sort does it after):
 *        1. Pick a PIVOT element.
 *        2. PARTITION: move everything smaller than the pivot to its left,
 *           bigger to its right. The pivot is now in its FINAL position.
 *        3. Recursively sort the left part and the right part.
 *      No merge step needed.
 *
 *    - Edge cases to consider: empty, one element, all equal (bad for
 *      naive partitions), already sorted / reverse sorted (worst case with
 *      first/last pivot), negatives, duplicates.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (functional quick sort with filter)
// ==========================================================================
/*
 * Logic: pivot = first element; left = elements < pivot; right = elements
 * >= pivot (excluding the pivot itself); return [...sort(left), pivot,
 * ...sort(right)].
 *
 * Dry run [10, 7, 8, 9, 1, 5]:
 *   pivot 10 -> left [7,8,9,1,5], right []
 *     pivot 7 -> left [1,5], right [8,9]
 *       pivot 1 -> left [], right [5]  -> [1,5]
 *       pivot 8 -> left [], right [9]  -> [8,9]
 *     -> [1,5,7,8,9]
 *   -> [1,5,7,8,9,10]
 *
 * Time: O(n log n) average, but O(n^2) on sorted input because the first
 * element is always the min/max -> one side empty -> n levels.
 * Space: O(n log n) average extra arrays (new arrays at every level), and
 * O(n) recursion depth in the worst case (stack overflow on ~10k sorted
 * elements!).
 * Pros: very readable; easy to remember. Cons: not in place, poor pivot.
 */
function quickSortFunctional(arr) {
  if (arr.length <= 1) return arr.slice();
  const [pivot, ...rest] = arr;
  const left = rest.filter((x) => x < pivot);
  const right = rest.filter((x) => x >= pivot);
  return [...quickSortFunctional(left), pivot, ...quickSortFunctional(right)];
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (in-place, random pivot, Lomuto partition)
// ==========================================================================
/*
 * Improvements:
 *   1. IN PLACE: swap elements within the array — O(1) extra per level.
 *   2. RANDOM PIVOT: makes the O(n^2) worst case astronomically unlikely
 *      for any input (no "bad" input exists anymore, only bad luck).
 *   3. Recurse into the SMALLER side first and loop on the larger side
 *      -> recursion depth is O(log n) guaranteed.
 *
 * Lomuto partition(lo, hi) with pivot moved to arr[hi]:
 *   i = lo                       // next slot for a "small" element
 *   for j from lo to hi-1:
 *     if arr[j] < pivot: swap(arr[i], arr[j]); i++
 *   swap(arr[i], arr[hi])        // pivot to its final position
 *   return i
 *   Invariant: arr[lo..i-1] < pivot, arr[i..j-1] >= pivot.
 *
 * Dry run partition of [10, 7, 8, 9, 1, 5], pivot 5 (at hi):
 *   | j | arr[j] | < 5? | i after | array                 |
 *   | 0 |   10   |  no  |   0     | [10, 7, 8, 9, 1, 5]   |
 *   | 1 |    7   |  no  |   0     |                       |
 *   | 2 |    8   |  no  |   0     |                       |
 *   | 3 |    9   |  no  |   0     |                       |
 *   | 4 |    1   |  YES |   1     | [1, 7, 8, 9, 10, 5]   | swap(0,4)
 *   final swap(arr[1], arr[5]) -> [1, 5, 8, 9, 10, 7]; pivot 5 at index 1
 *   recurse on [1] and [8, 9, 10, 7]
 *
 * Time: O(n log n) average/expected; O(n^2) worst (extremely unlikely
 * with a random pivot). Partition is O(n) per level; with balanced
 * splits there are ~log n levels.
 * Space: O(log n) stack (smaller-side-first). Not stable.
 *
 * WHY it works: after partition the pivot is exactly where it belongs in
 * the final sorted order, and nothing ever needs to cross it again — so
 * sorting each side independently sorts the whole array.
 */
function partitionLomuto(arr, lo, hi) {
  const r = lo + Math.floor(Math.random() * (hi - lo + 1)); // random pivot
  [arr[r], arr[hi]] = [arr[hi], arr[r]]; // move pivot to the end
  const pivot = arr[hi];
  let i = lo;
  for (let j = lo; j < hi; j++) {
    if (arr[j] < pivot) {
      [arr[i], arr[j]] = [arr[j], arr[i]];
      i++;
    }
  }
  [arr[i], arr[hi]] = [arr[hi], arr[i]];
  return i;
}

function quickSort(input) {
  const arr = [...input];
  function sort(lo, hi) {
    while (lo < hi) {
      const p = partitionLomuto(arr, lo, hi);
      // recurse on the smaller side, loop on the larger -> O(log n) depth
      if (p - lo < hi - p) {
        sort(lo, p - 1);
        lo = p + 1;
      } else {
        sort(p + 1, hi);
        hi = p - 1;
      }
    }
  }
  sort(0, arr.length - 1);
  return arr;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Hoare partition — two pointers moving towards each other, swapping
 *    out-of-place pairs. About 3x fewer swaps than Lomuto; handles many
 *    duplicates better. The pivot does NOT necessarily end at the returned
 *    index, so recurse on [lo..p] and [p+1..hi].
 *
 * B) 3-way partition (Dutch National Flag): split into < pivot, == pivot,
 *    > pivot. With many duplicates (e.g. all equal) Lomuto degrades to
 *    O(n^2); 3-way makes it O(n). This is also the solution to "Sort Colors"
 *    (LeetCode 75).
 *
 * C) Quickselect — partition, but recurse into ONE side only to find the
 *    k-th smallest element in O(n) average (LeetCode 215 "Kth Largest").
 *
 * WHICH ONE TO USE IN AN INTERVIEW: if asked to "implement quick sort",
 * write approach 2 (in-place Lomuto + random pivot) — easiest partition to
 * get right under pressure. Then discuss worst case, random pivot, 3-way
 * partitioning for duplicates, and quickselect.
 */
function quickSortHoare(input) {
  const arr = [...input];
  function partition(lo, hi) {
    const pivot = arr[lo + Math.floor((hi - lo) / 2)];
    let i = lo - 1;
    let j = hi + 1;
    while (true) {
      do i++;
      while (arr[i] < pivot);
      do j--;
      while (arr[j] > pivot);
      if (i >= j) return j;
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }
  function sort(lo, hi) {
    if (lo >= hi) return;
    const p = partition(lo, hi);
    sort(lo, p);
    sort(p + 1, hi);
  }
  sort(0, arr.length - 1);
  return arr;
}

function quickSort3Way(input) {
  const arr = [...input];
  function sort(lo, hi) {
    if (lo >= hi) return;
    const pivot = arr[lo + Math.floor(Math.random() * (hi - lo + 1))];
    let lt = lo; // arr[lo..lt-1] < pivot
    let gt = hi; // arr[gt+1..hi] > pivot
    let i = lo; // arr[lt..i-1] == pivot
    while (i <= gt) {
      if (arr[i] < pivot) {
        [arr[lt], arr[i]] = [arr[i], arr[lt]];
        lt++;
        i++;
      } else if (arr[i] > pivot) {
        [arr[i], arr[gt]] = [arr[gt], arr[i]];
        gt--; // don't advance i: the swapped-in value is unchecked
      } else {
        i++;
      }
    }
    sort(lo, lt - 1);
    sort(gt + 1, hi);
  }
  sort(0, arr.length - 1);
  return arr;
}

// k-th smallest (k is 1-based) in O(n) average
function quickSelect(input, k) {
  const arr = [...input];
  let lo = 0;
  let hi = arr.length - 1;
  const target = k - 1;
  while (lo <= hi) {
    const p = partitionLomuto(arr, lo, hi);
    if (p === target) return arr[p];
    if (p < target) lo = p + 1;
    else hi = p - 1;
  }
  return undefined;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. What's the worst case and when does it happen?
 *    -> O(n^2) when the pivot is always the min/max (sorted input with
 *       first/last pivot, or all-equal input with 2-way partition).
 *
 * 2. How to avoid it? -> Random pivot, median-of-three, 3-way partition,
 *    or Introsort (switch to heap sort when recursion gets too deep — what
 *    C++ std::sort does).
 *
 * 3. Why is quick sort often faster than merge sort in practice?
 *    -> In place, sequential memory access (cache-friendly), small constants.
 *
 * 4. Is it stable? -> No. Long-distance swaps reorder equal elements.
 *
 * 5. Kth largest element? -> Quickselect, O(n) average; or a min-heap of
 *    size k, O(n log k).
 *
 * 6. Sort an array of 0s, 1s and 2s in one pass?
 *    -> 3-way partition with pivot 1 (Dutch National Flag).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Always picking arr[0] / arr[hi] as pivot -> O(n^2) and stack overflow
 *    on already sorted data (very common in real inputs!).
 *
 * 2. Recursing on (lo, p) and (p, hi) with Lomuto -> pivot included again
 *    -> infinite recursion. Lomuto: (lo, p-1) and (p+1, hi).
 *    Hoare is the opposite: (lo, p) and (p+1, hi).
 *
 * 3. Base case `lo === hi` only — misses lo > hi (empty range) -> bugs.
 *
 * 4. Functional version putting pivot-equal elements on BOTH sides or
 *    dropping them -> duplicates lost or infinite recursion.
 *
 * 5. 3-way partition: incrementing i after swapping with gt -> skips an
 *    unchecked element.
 *
 * 6. Saying quick sort is "O(n log n)" without "average" — the interviewer
 *    will ask about the worst case.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const cases = [[10, 7, 8, 9, 1, 5], [3, 3, 3], [], [1], [2, 1], [5, -2, 0, -2, 9, 5], [1, 2, 3, 4, 5, 6], [6, 5, 4, 3, 2, 1]];
const fns = { quickSortFunctional, quickSort, quickSortHoare, quickSort3Way };
for (const [name, fn] of Object.entries(fns)) {
  for (const input of cases) check(`${name}(${JSON.stringify(input)})`, fn(input), [...input].sort((a, b) => a - b));
}

let allOk = true;
for (let t = 0; t < 50; t++) {
  const arr = Array.from({ length: 1 + Math.floor(Math.random() * 60) }, () => Math.floor(Math.random() * 20) - 10);
  const want = JSON.stringify([...arr].sort((a, b) => a - b));
  for (const fn of Object.values(fns)) if (JSON.stringify(fn(arr)) !== want) allOk = false;
}
check('50 random arrays (many duplicates) sorted correctly', allOk, true);

console.log('--- worst-case inputs ---');
// Measure recursion depth: first-element pivot vs random pivot on SORTED input.
function depthFirstPivot(arr, d = 1) {
  if (arr.length <= 1) return d;
  const [pivot, ...rest] = arr;
  const left = rest.filter((x) => x < pivot);
  const right = rest.filter((x) => x >= pivot);
  return Math.max(depthFirstPivot(left, d + 1), depthFirstPivot(right, d + 1));
}
function depthRandomPivot(arr, d = 1) {
  if (arr.length <= 1) return d;
  const pivot = arr[Math.floor(Math.random() * arr.length)];
  const left = arr.filter((x) => x < pivot);
  const right = arr.filter((x) => x > pivot);
  return Math.max(depthRandomPivot(left, d + 1), depthRandomPivot(right, d + 1));
}
const sorted3k = Array.from({ length: 3000 }, (_, i) => i);
console.log('sorted 3000 elements, first-element pivot depth:', depthFirstPivot(sorted3k), '(= n -> O(n^2) work; ~10k+ elements overflow the stack)');
console.log('sorted 3000 elements, random pivot depth      :', depthRandomPivot(sorted3k), '(a small multiple of log2(3000) ≈ 12 -> O(log n))');
const sorted20k = Array.from({ length: 20000 }, (_, i) => i);
check('random-pivot quickSort handles 20k sorted elements', quickSort(sorted20k), sorted20k);
check('3-way handles 20k equal elements', quickSort3Way(new Array(20000).fill(7)).length, 20000);

console.log('--- quickselect ---');
check('2nd smallest of [3,2,1,5,6,4]', quickSelect([3, 2, 1, 5, 6, 4], 2), 2);
check('kth largest (k=2) = (n-k+1)th smallest', quickSelect([3, 2, 1, 5, 6, 4], 6 - 2 + 1), 5);
