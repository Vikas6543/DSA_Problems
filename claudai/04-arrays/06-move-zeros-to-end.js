/**
 * ==========================================================================
 * Arrays | Q06: Move Zeros to the End
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Move all 0s to the end of the array while keeping the relative order of
 *    the non-zero elements. Do it in place.
 *
 *    Examples:
 *      [0, 1, 0, 3, 12] -> [1, 3, 12, 0, 0]
 *      [0, 0, 1]        -> [1, 0, 0]
 *      [4, 2, 0]        -> [4, 2, 0]
 *
 *    Constraints: in place, O(1) extra space, minimise writes if possible.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: two requirements — zeros at the end AND
 *      non-zeros in their ORIGINAL order (that's what rules out a simple
 *      "swap zeros with the last element" trick). ASK: in place? Does order
 *      of non-zeros matter? Can there be -0 or "0"?
 *    - Identifying the expected output: the same array reference, modified.
 *    - Thinking about a solution: easiest = build a new array of non-zeros
 *      and pad with zeros. In place = a "write pointer" that marks where the
 *      next non-zero should go (two pointers: read + write).
 *    - Edge cases to consider: no zeros, all zeros, empty array, single
 *      element, zeros already at end, negative numbers.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (extra array)
// ==========================================================================
/*
 * Logic: collect non-zeros in order, count zeros, then write everything back.
 *
 * Code explanation:
 *   - nonZeros = arr.filter(x => x !== 0)
 *   - copy nonZeros into arr from index 0, fill the rest with 0.
 *
 * Dry run on [0, 1, 0, 3, 12]:
 *   nonZeros = [1, 3, 12]
 *   arr[0..2] = 1, 3, 12 ; arr[3..4] = 0, 0  -> [1, 3, 12, 0, 0]
 *
 * Time complexity: O(n) — a couple of passes.
 * Space complexity: O(n) — the nonZeros array. Not truly in place.
 */
function moveZerosBrute(arr) {
  const nonZeros = arr.filter((x) => x !== 0);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = i < nonZeros.length ? nonZeros[i] : 0;
  }
  return arr;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (two pointers, swap)
// ==========================================================================
/*
 * Why improve: no need for an extra array.
 *
 * Logic: `write` = index where the next non-zero should go. Walk with `read`.
 * When arr[read] is non-zero, swap it with arr[write] and move write forward.
 * Everything before `write` is non-zero (in order); everything between
 * write and read is zero.
 *
 * Dry run on [0, 1, 0, 3, 12]:
 *   | read | arr[read] | action           | array             | write |
 *   |------|-----------|------------------|-------------------|-------|
 *   |  0   |    0      | skip             | [0,1,0,3,12]      |  0    |
 *   |  1   |    1      | swap(1,0)        | [1,0,0,3,12]      |  1    |
 *   |  2   |    0      | skip             | [1,0,0,3,12]      |  1    |
 *   |  3   |    3      | swap(3,1)        | [1,3,0,0,12]      |  2    |
 *   |  4   |    12     | swap(4,2)        | [1,3,12,0,0]      |  3    |
 *
 * Time complexity: O(n) — single pass.
 * Space complexity: O(1).
 *
 * WHY it works (order kept): non-zeros are placed at write = 0, 1, 2 ... in
 * the same order we read them. The zeros simply get pushed back by swaps.
 * The `read !== write` check avoids pointless self-swaps when there are no
 * zeros at the start.
 */
function moveZerosOptimized(arr) {
  let write = 0;
  for (let read = 0; read < arr.length; read++) {
    if (arr[read] !== 0) {
      if (read !== write) {
        [arr[write], arr[read]] = [arr[read], arr[write]];
      }
      write++;
    }
  }
  return arr;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Two passes: overwrite then fill.
 *     Pass 1: copy each non-zero to arr[write++]. Pass 2: fill rest with 0.
 *     Pros: very easy to explain; no swaps.
 *     Cons: writes zeros even where zeros already were (more writes).
 */
function moveZerosOverwrite(arr) {
  let write = 0;
  for (let read = 0; read < arr.length; read++) {
    if (arr[read] !== 0) arr[write++] = arr[read];
  }
  while (write < arr.length) arr[write++] = 0;
  return arr;
}

/*
 * (b) sort with a comparator — returns 0 for two non-zeros (keeps them in
 *     place because Array.prototype.sort is STABLE since ES2019).
 *     Pros: one line. Cons: O(n log n); relies on stable sort; looks clever
 *     but interviewers usually want the O(n) version.
 */
function moveZerosSort(arr) {
  return arr.sort((a, b) => (a === 0) - (b === 0));
}

/*
 * (c) Non-mutating (React-friendly) version.
 */
function moveZerosImmutable(arr) {
  const nonZeros = arr.filter((x) => x !== 0);
  return [...nonZeros, ...new Array(arr.length - nonZeros.length).fill(0)];
}

/*
 * (d) splice + push in a loop — BAD idea, shown so you can explain why.
 *     Removing from the middle shifts all later elements: O(n) each -> O(n^2).
 *     Also must not increment i after splice (or you skip the next item).
 */
function moveZerosSplice(arr) {
  let checked = 0;
  let i = 0;
  while (checked < arr.length) {
    if (arr[i] === 0) {
      arr.splice(i, 1);
      arr.push(0);
    } else {
      i++;
    }
    checked++;
  }
  return arr;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   The two-pointer swap (Approach 2) or the overwrite+fill version — both
 *   O(n)/O(1). Explain the invariant "everything left of write is non-zero".
 *   This read/write pointer pattern also solves "remove element",
 *   "remove duplicates from sorted array", etc.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Move zeros to the FRONT instead?
 *     A: Walk from the end with write starting at n-1.
 * Q2: Minimise the number of writes?
 *     A: Swap version with the read !== write check writes only when needed.
 * Q3: Generalise: move all elements equal to X to the end?
 *     A: Replace `!== 0` with `!== x`.
 * Q4: Order of non-zeros does NOT matter — faster?
 *     A: Two pointers from both ends: swap a left zero with a right
 *        non-zero. Fewer writes, but order changes.
 * Q5: Separate negatives and positives keeping order?
 *     A: Same stable idea (extra array), or the same write-pointer pattern.
 * Q6: Is Array.prototype.sort stable?
 *     A: Yes, guaranteed since ES2019.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Splicing inside a forward for-loop and incrementing i -> skips the
 *    element that shifted into position i (e.g. [0, 0, 1] leaves a zero).
 * 2. Swapping a zero with the LAST element -> breaks the order of non-zeros.
 * 3. Using `if (arr[i])` as the non-zero check — also treats null, "", NaN
 *    and false as zeros.
 * 4. Returning filter result + zeros when "in place" was asked.
 * 5. Forgetting to increment write after a swap.
 */

// ==========================================================================
// 7. RUN & TEST   (node 06-move-zeros-to-end.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const approaches = {
  moveZerosBrute,
  moveZerosOptimized,
  moveZerosOverwrite,
  moveZerosSort,
  moveZerosImmutable,
  moveZerosSplice,
};

const cases = [
  [[0, 1, 0, 3, 12], [1, 3, 12, 0, 0]],
  [[0, 0, 1], [1, 0, 0]],
  [[4, 2, 0], [4, 2, 0]],
  [[0, 0, 0], [0, 0, 0]],
  [[1, 2, 3], [1, 2, 3]],
  [[], []],
  [[-1, 0, -2, 0, 5], [-1, -2, 5, 0, 0]],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}(${JSON.stringify(input)})`, fn([...input]), expected);
  }
}

const original = [0, 5];
check("moveZerosImmutable does not mutate input", (moveZerosImmutable(original), original), [0, 5]);
