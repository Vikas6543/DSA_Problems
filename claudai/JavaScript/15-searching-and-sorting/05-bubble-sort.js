/**
 * ==========================================================================
 * Searching & Sorting | Q05: Bubble Sort (with Early-Exit Optimization)
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Sort an array of numbers in ascending order using Bubble Sort,
 *    WITHOUT using Array.prototype.sort.
 *
 *    Examples:
 *      [5, 1, 4, 2, 8] -> [1, 2, 4, 5, 8]
 *      [1, 2, 3]       -> [1, 2, 3]   (already sorted — should be fast)
 *      []              -> []
 *
 *    Constraints: numbers (may be negative, may repeat).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "In place or return a new array?",
 *      "Ascending?", "Should it be stable?" (bubble sort is stable).
 *
 *    - Identifying the expected output: the sorted array (we sort a COPY
 *      and return it, so tests don't mutate inputs — mention this choice).
 *
 *    - Thinking about a solution: Compare neighbours; if they're in the
 *      wrong order, swap. One full pass "bubbles" the LARGEST element to
 *      the end (like a bubble rising). Repeat n-1 times.
 *      Improvements: (1) after pass i, the last i elements are final —
 *      don't compare them again; (2) if a pass makes NO swaps, the array is
 *      sorted — stop early (best case O(n)).
 *
 *    - Edge cases to consider: empty, one element, already sorted, reverse
 *      sorted (worst case), duplicates, negatives.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (plain bubble sort, always n-1 full passes)
// ==========================================================================
/*
 * Logic: repeat n-1 times: walk j from 0 to n-2, swap arr[j] and arr[j+1]
 * if arr[j] > arr[j+1].
 *
 * Dry run [5, 1, 4, 2, 8], pass 1:
 *   | j | compare | swap? | array            |
 *   | 0 |  5 > 1  |  yes  | [1, 5, 4, 2, 8]  |
 *   | 1 |  5 > 4  |  yes  | [1, 4, 5, 2, 8]  |
 *   | 2 |  5 > 2  |  yes  | [1, 4, 2, 5, 8]  |
 *   | 3 |  5 > 8  |  no   | [1, 4, 2, 5, 8]  |   8 is in its final place
 *   pass 2: [1, 2, 4, 5, 8]  ... passes 3 and 4 change nothing but still run.
 *
 * Time: O(n^2) always — (n-1) passes * (n-1) comparisons, even if the
 * array is already sorted. 10x more data -> 100x more work.
 * Space: O(1) extra (in place on the copy).
 */
function bubbleSortBasic(input) {
  const arr = [...input];
  const n = arr.length;
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < n - 1; j++) {
      if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
      }
    }
  }
  return arr;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (shrinking range + early exit)
// ==========================================================================
/*
 * Two improvements:
 *  1. After pass i, the last i elements are the i largest, in place.
 *     So the inner loop runs j < n - 1 - i (fewer comparisons each pass).
 *  2. Track `swapped`. If a whole pass makes no swap, every neighbour pair
 *     is in order -> the array is sorted -> break.
 *
 * Dry run on already-sorted [1, 2, 3, 4]:
 *   pass 0: compares (1,2) (2,3) (3,4) -> no swaps -> BREAK
 *   Total: 3 comparisons instead of 9. Best case O(n).
 *
 * Dry run on [5, 1, 4, 2, 8]:
 *   pass 0 (j<4): [1,4,2,5,8] swapped
 *   pass 1 (j<3): [1,2,4,5,8] swapped
 *   pass 2 (j<2): no swap -> BREAK   (saved pass 3)
 *
 * Time: worst/average O(n^2) (reverse-sorted input still needs every pass),
 * BEST O(n) for already-sorted input.
 * Space: O(1).
 * Stable: YES — we only swap when strictly greater (`>`), so equal
 * elements never jump over each other.
 *
 * WHY the early exit is correct: "no swaps" means arr[j] <= arr[j+1] for
 * every j in range — that is the definition of sorted.
 */
function bubbleSort(input) {
  const arr = [...input];
  const n = arr.length;
  for (let i = 0; i < n - 1; i++) {
    let swapped = false;
    for (let j = 0; j < n - 1 - i; j++) {
      if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        swapped = true;
      }
    }
    if (!swapped) break; // already sorted
  }
  return arr;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Remember the LAST swap position: everything after the last swap is
 *    already sorted, so the next pass only needs to go up to there. Can
 *    shrink faster than "n - 1 - i".
 *
 * B) Cocktail shaker sort: alternate left->right and right->left passes,
 *    so small elements at the end ("turtles") move quickly too.
 *    Still O(n^2), fewer passes on some inputs.
 *
 * C) Generic version with a comparator `cmp(a, b)` — same idea as
 *    Array.prototype.sort; lets you sort objects / descending.
 *
 * D) Recursive bubble sort: one pass, then recurse on n - 1. Teaching only.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: approach 2 — write the `n - 1 - i`
 * bound and the `swapped` flag without being asked; that's what they
 * check. Then say: "In real code I'd use arr.sort((a, b) => a - b),
 * which is O(n log n) TimSort in V8."
 */
function bubbleSortLastSwap(input) {
  const arr = [...input];
  let end = arr.length - 1;
  while (end > 0) {
    let lastSwap = 0;
    for (let j = 0; j < end; j++) {
      if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        lastSwap = j;
      }
    }
    end = lastSwap; // everything after lastSwap is sorted
  }
  return arr;
}

function cocktailSort(input) {
  const arr = [...input];
  let start = 0;
  let end = arr.length - 1;
  let swapped = true;
  while (swapped && start < end) {
    swapped = false;
    for (let j = start; j < end; j++) {
      if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        swapped = true;
      }
    }
    end--;
    for (let j = end; j > start; j--) {
      if (arr[j - 1] > arr[j]) {
        [arr[j - 1], arr[j]] = [arr[j], arr[j - 1]];
        swapped = true;
      }
    }
    start++;
  }
  return arr;
}

function bubbleSortWith(input, cmp = (a, b) => a - b) {
  const arr = [...input];
  for (let i = 0; i < arr.length - 1; i++) {
    let swapped = false;
    for (let j = 0; j < arr.length - 1 - i; j++) {
      if (cmp(arr[j], arr[j + 1]) > 0) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        swapped = true;
      }
    }
    if (!swapped) break;
  }
  return arr;
}

function bubbleSortRecursive(arr, n = arr.length) {
  if (n <= 1) return arr;
  for (let j = 0; j < n - 1; j++) {
    if (arr[j] > arr[j + 1]) [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
  }
  return bubbleSortRecursive(arr, n - 1); // largest is now at n-1
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Best / worst / average time? -> O(n) / O(n^2) / O(n^2) (with early exit).
 *
 * 2. Is bubble sort stable? In-place? -> Yes and yes (O(1) extra).
 *
 * 3. How many swaps does it make?
 *    -> Exactly the number of INVERSIONS (pairs i < j with a[i] > a[j]).
 *
 * 4. When would you actually use it?
 *    -> Almost never; tiny or nearly-sorted data, or teaching. Insertion
 *       sort is better for nearly-sorted data.
 *
 * 5. Sort descending / sort objects by a key?
 *    -> Pass a comparator: bubbleSortWith(users, (a, b) => a.age - b.age).
 *
 * 6. What does `[a, b] = [b, a]` cost?
 *    -> Creates a temporary array; a `temp` variable swap is slightly
 *       faster in hot loops, but destructuring is clearer.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Inner loop `j < n` -> compares arr[n-1] with arr[n] (undefined).
 *    `5 > undefined` is false so it "works" by accident — still a bug.
 *
 * 2. Using `>=` to swap -> equal elements swap -> NOT stable, extra swaps.
 *
 * 3. Putting `swapped = false` outside the outer loop -> early exit never
 *    triggers after the first swap.
 *
 * 4. Claiming best case O(n) WITHOUT the swapped flag — without it, it's
 *    always O(n^2).
 *
 * 5. Mutating the caller's array silently — say whether your sort is in
 *    place. (Here we copy; bubbleSortRecursive sorts in place on purpose.)
 *
 * 6. Swapping incorrectly: `arr[j] = arr[j+1]; arr[j+1] = arr[j];` loses a value.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const cases = [
  [5, 1, 4, 2, 8],
  [1, 2, 3],
  [],
  [42],
  [3, 3, 1, 1, 2],
  [-2, 10, 0, -5, 3],
  [9, 8, 7, 6, 5, 4, 3, 2, 1],
];
const fns = { bubbleSortBasic, bubbleSort, bubbleSortLastSwap, cocktailSort, bubbleSortWith, bubbleSortRecursive: (a) => bubbleSortRecursive([...a]) };
for (const [name, fn] of Object.entries(fns)) {
  for (const input of cases) check(`${name}(${JSON.stringify(input)})`, fn(input), [...input].sort((a, b) => a - b));
}

console.log('--- random arrays ---');
let allOk = true;
for (let t = 0; t < 50; t++) {
  const arr = Array.from({ length: 30 }, () => Math.floor(Math.random() * 100) - 50);
  const want = JSON.stringify([...arr].sort((a, b) => a - b));
  for (const fn of Object.values(fns)) if (JSON.stringify(fn(arr)) !== want) allOk = false;
}
check('50 random arrays sorted correctly by all versions', allOk, true);

console.log('--- stability & comparator ---');
const people = [
  { name: 'A', age: 30 },
  { name: 'B', age: 25 },
  { name: 'C', age: 30 },
  { name: 'D', age: 25 },
];
check('stable sort by age keeps B before D, A before C', bubbleSortWith(people, (a, b) => a.age - b.age).map((p) => p.name), ['B', 'D', 'A', 'C']);
check('descending', bubbleSortWith([1, 3, 2], (a, b) => b - a), [3, 2, 1]);
const original = [3, 1, 2];
bubbleSort(original);
check('bubbleSort does not mutate input', original, [3, 1, 2]);
