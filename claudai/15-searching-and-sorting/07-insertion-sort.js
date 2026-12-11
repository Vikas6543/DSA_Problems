/**
 * ==========================================================================
 * Searching & Sorting | Q07: Insertion Sort
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Sort an array of numbers in ascending order using Insertion Sort,
 *    without Array.prototype.sort.
 *
 *    Examples:
 *      [12, 11, 13, 5, 6] -> [5, 6, 11, 12, 13]
 *      [1, 2, 3, 5, 4]    -> [1, 2, 3, 4, 5]   (nearly sorted — very fast)
 *      []                 -> []
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "In place?", "Stable?" (yes),
 *      "Is the input nearly sorted?" (insertion sort's sweet spot).
 *
 *    - Identifying the expected output: the sorted array.
 *
 *    - Thinking about a solution: Like sorting playing cards in your hand.
 *      You pick up cards one by one; each new card is slid LEFT past every
 *      bigger card until it sits in the right spot.
 *        [ sorted part | key | unsorted part ]
 *      Take `key` = arr[i], shift bigger elements of the sorted part one step
 *      right, drop key into the gap.
 *
 *    - Edge cases to consider: empty, one element, already sorted (O(n)),
 *      reverse sorted (worst case), duplicates (stability), negatives.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (insert by repeated swapping)
// ==========================================================================
/*
 * Logic: for each i, swap arr[j] with arr[j-1] while arr[j-1] > arr[j],
 * moving the new element left one swap at a time.
 *
 * Dry run [12, 11, 13, 5, 6] (i = 3, key 5):
 *   [11, 12, 13, 5, 6] -> swap 13,5 -> [11, 12, 5, 13, 6]
 *                      -> swap 12,5 -> [11, 5, 12, 13, 6]
 *                      -> swap 11,5 -> [5, 11, 12, 13, 6]
 *
 * Time: O(n^2) worst, O(n) best. Space: O(1).
 * Downside: each swap does 3 writes (temp, a, b). Shifting does 1 write
 * per step — approach 2.
 */
function insertionSortSwap(input) {
  const arr = [...input];
  for (let i = 1; i < arr.length; i++) {
    for (let j = i; j > 0 && arr[j - 1] > arr[j]; j--) {
      [arr[j - 1], arr[j]] = [arr[j], arr[j - 1]];
    }
  }
  return arr;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (classic shifting insertion sort)
// ==========================================================================
/*
 * Logic:
 *   for i from 1 to n-1:
 *     key = arr[i]
 *     j = i - 1
 *     while j >= 0 and arr[j] > key:
 *       arr[j + 1] = arr[j]     // shift right (one write)
 *       j--
 *     arr[j + 1] = key          // drop key into the gap
 *
 * Dry run [12, 11, 13, 5, 6]:
 *   | i | key | shifts                 | array after             |
 *   | 1 | 11  | 12 ->                  | [11, 12, 13, 5, 6]      |
 *   | 2 | 13  | none (12 <= 13)        | [11, 12, 13, 5, 6]      |
 *   | 3 |  5  | 13, 12, 11 ->          | [5, 11, 12, 13, 6]      |
 *   | 4 |  6  | 13, 12, 11 ->          | [5, 6, 11, 12, 13]      |
 *
 * Time: worst O(n^2) (reverse sorted: 1 + 2 + ... + (n-1) shifts),
 * average O(n^2), BEST O(n) (already sorted: the while loop never runs).
 * More precisely O(n + inversions) — great for nearly sorted data.
 * Space: O(1). Stable: YES — we stop at `arr[j] > key`, so an equal
 * element is never shifted past.
 * Online: it can sort data as it arrives (each new element is inserted).
 *
 * WHY it works: invariant — before iteration i, arr[0..i-1] is sorted.
 * Inserting key into its correct place keeps arr[0..i] sorted.
 *
 * Fun fact: V8's TimSort (used by Array.prototype.sort) uses BINARY
 * insertion sort for short runs (< 32-64 elements) because on small inputs
 * it beats merge sort.
 */
function insertionSort(input) {
  const arr = [...input];
  for (let i = 1; i < arr.length; i++) {
    const key = arr[i];
    let j = i - 1;
    while (j >= 0 && arr[j] > key) {
      arr[j + 1] = arr[j]; // shift bigger element right
      j--;
    }
    arr[j + 1] = key;
  }
  return arr;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Binary insertion sort: find the insert position with binary search
 *    (upper bound, to stay stable) — O(log n) comparisons per element —
 *    then shift. Comparisons drop to O(n log n), but shifts are still
 *    O(n^2). Useful when comparisons are expensive (e.g. comparing strings
 *    or objects with a costly comparator).
 *
 * B) Insert into a NEW sorted array with splice — readable, same O(n^2).
 *
 * C) Recursive: sort the first n-1 elements, then insert the last one.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: approach 2 (shifting). Highlight:
 * stable, in place, O(n) on sorted input, great for small/nearly sorted
 * arrays and used inside TimSort. That's the "why does anyone use an O(n^2)
 * sort?" answer interviewers like.
 */
function insertionSortBinary(input) {
  const arr = [...input];
  for (let i = 1; i < arr.length; i++) {
    const key = arr[i];
    // upper bound in arr[0..i-1]: first index with arr[idx] > key (keeps stability)
    let lo = 0;
    let hi = i;
    while (lo < hi) {
      const mid = lo + Math.floor((hi - lo) / 2);
      if (arr[mid] <= key) lo = mid + 1;
      else hi = mid;
    }
    for (let j = i; j > lo; j--) arr[j] = arr[j - 1];
    arr[lo] = key;
  }
  return arr;
}

function insertionSortSplice(input) {
  const sorted = [];
  for (const x of input) {
    let pos = sorted.findIndex((y) => y > x);
    if (pos === -1) pos = sorted.length;
    sorted.splice(pos, 0, x);
  }
  return sorted;
}

function insertionSortRecursive(arr, n = arr.length) {
  if (n <= 1) return arr;
  insertionSortRecursive(arr, n - 1); // sort first n-1
  const key = arr[n - 1];
  let j = n - 2;
  while (j >= 0 && arr[j] > key) {
    arr[j + 1] = arr[j];
    j--;
  }
  arr[j + 1] = key;
  return arr;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. When is insertion sort the best choice?
 *    -> Small arrays (n < ~20-50), nearly sorted data, streaming input.
 *
 * 2. Why is it O(n) on sorted data while selection sort is O(n^2)?
 *    -> Insertion's inner loop stops at the first smaller element;
 *       selection always scans the whole unsorted part.
 *
 * 3. Number of shifts = number of inversions. Count inversions faster?
 *    -> Modified merge sort, O(n log n) (see merge sort file).
 *
 * 4. Does binary insertion sort make it O(n log n)?
 *    -> No — comparisons are O(n log n) but shifting is still O(n^2).
 *
 * 5. Insert into a sorted linked list?
 *    -> Same idea, and insertion is O(1) once position is found (no shifting).
 *
 * 6. What's Shell sort? -> Insertion sort on elements far apart (gaps),
 *    shrinking the gap; much faster in practice than plain insertion.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Reading arr[i] inside the while loop instead of saving `key` first —
 *    arr[i] gets overwritten by the first shift.
 *
 * 2. Condition order `arr[j] > key && j >= 0` — reads arr[-1] (undefined)
 *    first. Works by luck in JS (undefined > x is false); crashes in other
 *    languages. Check bounds first.
 *
 * 3. Writing `arr[j] = key` after the loop instead of `arr[j + 1] = key`.
 *
 * 4. Using `>=` in the while condition -> equal elements shift past each
 *    other -> not stable.
 *
 * 5. Starting the outer loop at 0 (harmless but shows unclear thinking —
 *    a single element is already sorted).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const cases = [[12, 11, 13, 5, 6], [1, 2, 3, 5, 4], [], [9], [4, 4, 2, 2, 1], [-5, 3, -1, 0], [6, 5, 4, 3, 2, 1]];
const fns = { insertionSortSwap, insertionSort, insertionSortBinary, insertionSortSplice, insertionSortRecursive: (a) => insertionSortRecursive([...a]) };
for (const [name, fn] of Object.entries(fns)) {
  for (const input of cases) check(`${name}(${JSON.stringify(input)})`, fn(input), [...input].sort((a, b) => a - b));
}

let allOk = true;
for (let t = 0; t < 50; t++) {
  const arr = Array.from({ length: 30 }, () => Math.floor(Math.random() * 50) - 25);
  const want = JSON.stringify([...arr].sort((a, b) => a - b));
  for (const fn of Object.values(fns)) if (JSON.stringify(fn(arr)) !== want) allOk = false;
}
check('50 random arrays sorted correctly by all versions', allOk, true);

console.log('--- shifts count: sorted vs reverse (n = 1000) ---');
function countShifts(input) {
  const arr = [...input];
  let shifts = 0;
  for (let i = 1; i < arr.length; i++) {
    const key = arr[i];
    let j = i - 1;
    while (j >= 0 && arr[j] > key) {
      arr[j + 1] = arr[j];
      j--;
      shifts++;
    }
    arr[j + 1] = key;
  }
  return shifts;
}
const sorted = Array.from({ length: 1000 }, (_, i) => i);
check('already sorted -> 0 shifts (O(n))', countShifts(sorted), 0);
check('reverse sorted -> n(n-1)/2 shifts (O(n^2))', countShifts([...sorted].reverse()), (1000 * 999) / 2);
