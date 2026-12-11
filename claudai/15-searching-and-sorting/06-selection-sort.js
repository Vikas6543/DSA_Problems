/**
 * ==========================================================================
 * Searching & Sorting | Q06: Selection Sort
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Sort an array of numbers in ascending order using Selection Sort,
 *    without Array.prototype.sort.
 *
 *    Examples:
 *      [64, 25, 12, 22, 11] -> [11, 12, 22, 25, 64]
 *      [2, 1]               -> [1, 2]
 *      []                   -> []
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "In place?", "Stable required?"
 *      (selection sort is NOT stable by default — a great talking point),
 *      "Why selection sort?" (minimum number of swaps: at most n - 1).
 *
 *    - Identifying the expected output: the sorted array.
 *
 *    - Thinking about a solution: Think of picking cards: find the smallest
 *      card, put it first. From the remaining cards find the smallest, put
 *      it second. Repeat.
 *        The array is split into   [ sorted | unsorted ]
 *        Each pass SELECTS the min of the unsorted part and swaps it to the
 *        boundary, growing the sorted part by one.
 *
 *    - Edge cases to consider: empty, single element, duplicates, already
 *      sorted (still O(n^2) — no early exit possible), negatives.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (build a new array by repeatedly removing the min)
// ==========================================================================
/*
 * Logic: copy the array; while it's not empty, find the min with
 * Math.min(...), push it into the result, and splice it out.
 *
 * Time: O(n^2) — n rounds, each Math.min is O(n) and indexOf + splice are
 * O(n) too (so ~3n per round).
 * Space: O(n) — a second array. Also `Math.min(...arr)` spreads the array
 * as function arguments, which throws "Maximum call stack size exceeded"
 * for very large arrays (~100k+ elements).
 *
 * This is the "first idea" — correct but wasteful. The real selection sort
 * does the same thing in place with swaps.
 */
function selectionSortNaive(input) {
  const remaining = [...input];
  const result = [];
  while (remaining.length) {
    const min = Math.min(...remaining);
    result.push(min);
    remaining.splice(remaining.indexOf(min), 1);
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (classic in-place selection sort)
// ==========================================================================
/*
 * Logic:
 *   for i from 0 to n-2:                 // i = boundary of sorted part
 *     minIdx = i
 *     for j from i+1 to n-1:             // scan the unsorted part
 *       if arr[j] < arr[minIdx]: minIdx = j
 *     if minIdx !== i: swap(arr[i], arr[minIdx])
 *
 * Dry run [64, 25, 12, 22, 11]:
 *   | i | unsorted part       | min (idx) | after swap               |
 *   | 0 | 64 25 12 22 11      | 11 (4)    | [11, 25, 12, 22, 64]     |
 *   | 1 |    25 12 22 64      | 12 (2)    | [11, 12, 25, 22, 64]     |
 *   | 2 |       25 22 64      | 22 (3)    | [11, 12, 22, 25, 64]     |
 *   | 3 |          25 64      | 25 (3)    | no swap                  |
 *   done (last element is automatically in place)
 *
 * Time: O(n^2) in ALL cases — comparisons are always
 * (n-1) + (n-2) + ... + 1 = n(n-1)/2, whether sorted or not.
 * Swaps: at most n - 1 — the main advantage (useful when writes are costly,
 * e.g. flash memory).
 * Space: O(1) extra.
 * Stable: NO. Example [2a, 2b, 1]: the min 1 swaps with 2a -> [1, 2b, 2a],
 * the two 2's changed relative order.
 *
 * WHY it works: invariant — after pass i, arr[0..i] contains the i+1
 * smallest elements in sorted order. Each pass extends it by one.
 */
function selectionSort(input) {
  const arr = [...input];
  const n = arr.length;
  for (let i = 0; i < n - 1; i++) {
    let minIdx = i;
    for (let j = i + 1; j < n; j++) {
      if (arr[j] < arr[minIdx]) minIdx = j;
    }
    if (minIdx !== i) [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
  }
  return arr;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Stable selection sort: instead of SWAPPING the min into place, SHIFT
 *    the elements between i and minIdx one step right and insert the min
 *    at i (like insertion). Stable, but more writes (O(n^2) moves).
 *
 * B) Double-ended selection sort: each pass finds BOTH the min and the
 *    max, putting them at the front and back. Half the passes; still
 *    O(n^2). Careful when the max was at position i (it moved during the
 *    min swap).
 *
 * C) Generic with a comparator for objects / descending order.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: approach 2. Be ready to explain
 * "always O(n^2), at most n-1 swaps, not stable (with example)". Those
 * three facts are what interviewers ask about selection sort.
 */
function selectionSortStable(input) {
  const arr = [...input];
  for (let i = 0; i < arr.length - 1; i++) {
    let minIdx = i;
    for (let j = i + 1; j < arr.length; j++) if (arr[j] < arr[minIdx]) minIdx = j;
    const min = arr[minIdx];
    for (let k = minIdx; k > i; k--) arr[k] = arr[k - 1]; // shift right
    arr[i] = min;
  }
  return arr;
}

function selectionSortDoubleEnded(input) {
  const arr = [...input];
  let left = 0;
  let right = arr.length - 1;
  while (left < right) {
    let minIdx = left;
    let maxIdx = left;
    for (let j = left; j <= right; j++) {
      if (arr[j] < arr[minIdx]) minIdx = j;
      if (arr[j] > arr[maxIdx]) maxIdx = j;
    }
    [arr[left], arr[minIdx]] = [arr[minIdx], arr[left]];
    if (maxIdx === left) maxIdx = minIdx; // max was moved by the previous swap
    [arr[right], arr[maxIdx]] = [arr[maxIdx], arr[right]];
    left++;
    right--;
  }
  return arr;
}

function selectionSortWith(input, cmp = (a, b) => a - b) {
  const arr = [...input];
  for (let i = 0; i < arr.length - 1; i++) {
    let best = i;
    for (let j = i + 1; j < arr.length; j++) if (cmp(arr[j], arr[best]) < 0) best = j;
    if (best !== i) [arr[i], arr[best]] = [arr[best], arr[i]];
  }
  return arr;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Best case of selection sort? -> Still O(n^2): it can't know the rest is
 *    sorted without scanning for the min.
 *
 * 2. Selection vs bubble sort?
 *    -> Same O(n^2) comparisons; selection does far fewer swaps (<= n-1);
 *       bubble is stable and has an O(n) best case.
 *
 * 3. Find the k smallest elements?
 *    -> Run only k passes of selection sort: O(n*k). (A heap gives O(n log k).)
 *
 * 4. Is it adaptive? -> No (doesn't benefit from presortedness).
 *
 * 5. Which famous sort is "selection sort with a better min-finder"?
 *    -> Heap sort: a heap finds the max in O(log n) -> O(n log n) overall.
 */
function kSmallest(input, k) {
  const arr = [...input];
  for (let i = 0; i < Math.min(k, arr.length); i++) {
    let minIdx = i;
    for (let j = i + 1; j < arr.length; j++) if (arr[j] < arr[minIdx]) minIdx = j;
    [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
  }
  return arr.slice(0, k);
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Swapping inside the inner loop every time a smaller element is found
 *    -> that's a different (worse) algorithm with O(n^2) swaps.
 *
 * 2. Inner loop starting at 0 instead of i + 1 -> re-scans the sorted part
 *    and breaks the result.
 *
 * 3. Storing the min VALUE instead of its INDEX -> you can't swap it.
 *
 * 4. Claiming selection sort is stable.
 *
 * 5. Math.min(...hugeArray) -> RangeError for very large arrays.
 *
 * 6. Double-ended version: forgetting the `maxIdx === left` fix-up.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const cases = [[64, 25, 12, 22, 11], [2, 1], [], [7], [3, 3, 1, 2, 1], [-1, -3, 5, 0], [1, 2, 3, 4], [5, 4, 3, 2, 1]];
const fns = { selectionSortNaive, selectionSort, selectionSortStable, selectionSortDoubleEnded, selectionSortWith };
for (const [name, fn] of Object.entries(fns)) {
  for (const input of cases) check(`${name}(${JSON.stringify(input)})`, fn(input), [...input].sort((a, b) => a - b));
}

let allOk = true;
for (let t = 0; t < 50; t++) {
  const arr = Array.from({ length: 25 }, () => Math.floor(Math.random() * 40) - 20);
  const want = JSON.stringify([...arr].sort((a, b) => a - b));
  for (const fn of Object.values(fns)) if (JSON.stringify(fn(arr)) !== want) allOk = false;
}
check('50 random arrays sorted correctly by all versions', allOk, true);

console.log('--- stability demo ---');
const items = [
  { k: 2, id: 'a' },
  { k: 2, id: 'b' },
  { k: 1, id: 'c' },
];
const byK = (x, y) => x.k - y.k;
check('classic selection sort is NOT stable', selectionSortWith(items, byK).map((x) => x.id), ['c', 'b', 'a']);
check('Array.prototype.sort is stable', [...items].sort(byK).map((x) => x.id), ['c', 'a', 'b']);
check('kSmallest([7,2,9,1,5], 3)', kSmallest([7, 2, 9, 1, 5], 3), [1, 2, 5]);
