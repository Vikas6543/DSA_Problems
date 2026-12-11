/**
 * ==========================================================================
 * Stack & Queue | Q05: Next Greater Element (Monotonic Stack)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array of numbers, for every element find the FIRST element to
 *    its RIGHT that is strictly greater. If none exists, use -1.
 *
 *    Examples:
 *      [4, 5, 2, 25]      -> [5, 25, 25, -1]
 *      [13, 7, 6, 12]     -> [-1, 12, 12, -1]
 *      [1, 2, 3]          -> [2, 3, -1]
 *      [3, 2, 1]          -> [-1, -1, -1]
 *
 *    Constraints: 0 <= n <= 10^5, values may repeat.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "next" = nearest to the right, not the
 *      biggest. Strictly greater - equal does not count.
 *      Ask: "Return values or indexes?", "Circular array?", "Duplicates?"
 *    - Identifying the expected output: an array of the same length.
 *    - Thinking about a solution: simplest - for each i, scan right until a
 *      bigger value. O(n^2). Better: elements that are still "waiting" for
 *      their answer form a DECREASING sequence. When a big number arrives, it
 *      answers all smaller waiting numbers at once -> keep them on a stack.
 *    - Edge cases: empty array, single element, all increasing, all
 *      decreasing, duplicates ([2,2,3] -> [3,3,-1]).
 *
 *    HOW TO RECOGNISE A MONOTONIC STACK PROBLEM (signals in the statement)
 *      - "next greater / next smaller", "previous greater / smaller",
 *        "first element to the left/right that is bigger", "how many days
 *        until warmer" (Q06), "stock span", "largest rectangle in histogram",
 *        "visible buildings", "remove k digits to make smallest number".
 *      - Brute force is "for each element, scan forward/backward until a
 *        condition" -> monotonic stack usually makes it O(n).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (nested loops)
// ==========================================================================
/*
 * Logic in simple English: for each element, walk to the right; the first
 * bigger value is the answer; if we reach the end, -1.
 *
 * Dry run: [4, 5, 2, 25]
 *   | i | value | scan right   | answer |
 *   | 0 | 4     | 5 > 4 stop   | 5      |
 *   | 1 | 5     | 2 no, 25 yes | 25     |
 *   | 2 | 2     | 25 yes       | 25     |
 *   | 3 | 25    | nothing      | -1     |
 *
 * Time complexity: O(n^2) - for a decreasing array every element scans the
 *   rest. Double n -> 4x the work.
 * Space complexity: O(1) extra (O(n) for the output).
 */
function nextGreaterBrute(arr) {
  const result = new Array(arr.length).fill(-1);
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      if (arr[j] > arr[i]) {
        result[i] = arr[j];
        break;
      }
    }
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (monotonic decreasing stack, left to right)
// ==========================================================================
/*
 * Why approach 1 can be improved: the same elements are re-scanned many times.
 *
 * Optimized logic:
 *   - Stack holds INDEXES of elements still waiting for a next-greater value.
 *     Their values are in decreasing order from bottom to top (if a bigger one
 *     had come, it would have answered them).
 *   - For each new element x at i:
 *       while stack not empty AND arr[top] < x: result[top] = x; pop.
 *       push i.
 *   - Whatever remains in the stack at the end has no greater element -> -1.
 *
 * Dry run: [13, 7, 6, 12]
 *   | i | x  | pops (answered)       | stack (values) |
 *   | 0 | 13 | -                     | [13]           |
 *   | 1 | 7  | -                     | [13, 7]        |
 *   | 2 | 6  | -                     | [13, 7, 6]     |
 *   | 3 | 12 | 6 -> 12, 7 -> 12      | [13, 12]       |
 *   end: 13 and 12 stay -1 -> [-1, 12, 12, -1]
 *
 * Time complexity: O(n) - each index is pushed once and popped at most once,
 *   so the inner while runs at most n times in TOTAL (not per element).
 * Space complexity: O(n) - stack can hold all indexes (decreasing array).
 *
 * WHY it works: an element can only be answered by the first bigger element
 * after it; the moment that element arrives, the waiting one is on the stack
 * and gets popped right then.
 */
function nextGreaterStack(arr) {
  const result = new Array(arr.length).fill(-1);
  const stack = []; // indexes; values decreasing bottom -> top
  for (let i = 0; i < arr.length; i++) {
    while (stack.length && arr[stack[stack.length - 1]] < arr[i]) {
      result[stack.pop()] = arr[i];
    }
    stack.push(i);
  }
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Right-to-left with a stack of candidate VALUES:
 *    Walk from the end. Pop everything <= current (they can never be an
 *    answer for anything further left, because current is bigger and closer).
 *    The top (if any) is the answer. Push current. Also O(n).
 *    Pros: answer is computed when you visit the element (natural "next").
 *
 * B) Circular array (LeetCode 503): loop i from 0 to 2n-1 and use i % n;
 *    only push indexes during the first pass.
 *
 * C) Next Greater Element I (LeetCode 496): nums1 is a subset of nums2 ->
 *    compute next-greater for nums2 into a Map(value -> answer), then map nums1.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 (left to right, stack of indexes) - indexes are more flexible
 *   (you can return distances too, as in Q06 Daily Temperatures).
 */
function nextGreaterRightToLeft(arr) {
  const result = new Array(arr.length).fill(-1);
  const stack = []; // values, increasing from top to bottom
  for (let i = arr.length - 1; i >= 0; i--) {
    while (stack.length && stack[stack.length - 1] <= arr[i]) stack.pop();
    if (stack.length) result[i] = stack[stack.length - 1];
    stack.push(arr[i]);
  }
  return result;
}

function nextGreaterCircular(arr) {
  const n = arr.length;
  const result = new Array(n).fill(-1);
  const stack = [];
  for (let i = 0; i < 2 * n; i++) {
    const x = arr[i % n];
    while (stack.length && arr[stack[stack.length - 1]] < x) {
      result[stack.pop()] = x;
    }
    if (i < n) stack.push(i);
  }
  return result;
}

function nextGreaterSubset(nums1, nums2) {
  const map = new Map();
  const stack = [];
  for (const x of nums2) {
    while (stack.length && stack[stack.length - 1] < x) map.set(stack.pop(), x);
    stack.push(x);
  }
  return nums1.map((x) => (map.has(x) ? map.get(x) : -1));
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Next SMALLER element?" -> flip the comparison (keep an increasing stack).
 * 2. "PREVIOUS greater element?" -> after popping smaller items, the top is the
 *    previous greater for the current element.
 * 3. "Circular array?" -> iterate 2n with i % n (nextGreaterCircular).
 * 4. "Return distance instead of value?" -> store i - top (Daily Temperatures).
 * 5. "Stock span problem?" -> previous greater element, span = i - prevIdx.
 * 6. "Why is it O(n) with a nested while?" -> amortised: each index pushed and
 *    popped once; total pops <= n.
 * 7. "Largest rectangle in histogram?" -> previous and next SMALLER with a
 *    monotonic increasing stack.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using `<=` in the left-to-right version: duplicates then answer each
 *    other ([2,2] -> [2,-1]) but the problem says STRICTLY greater.
 * 2. Pushing values instead of indexes when you need to write result[idx].
 * 3. Forgetting to default the result to -1 for elements left on the stack.
 * 4. Calling the solution O(n^2) because of the nested loop - explain the
 *    amortised argument instead.
 * 5. Circular version pushing indexes in the second pass -> duplicates on the
 *    stack and wrong answers.
 */

// ==========================================================================
// 7. RUN & TEST   (node 05-next-greater-element.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const cases = [
  [[4, 5, 2, 25], [5, 25, 25, -1]],
  [[13, 7, 6, 12], [-1, 12, 12, -1]],
  [[1, 2, 3], [2, 3, -1]],
  [[3, 2, 1], [-1, -1, -1]],
  [[2, 2, 3], [3, 3, -1]],
  [[], []],
  [[7], [-1]],
];
for (const fn of [nextGreaterBrute, nextGreaterStack, nextGreaterRightToLeft]) {
  for (const [input, expected] of cases) {
    check(`${fn.name}(${JSON.stringify(input)})`, fn(input), expected);
  }
}
check('nextGreaterCircular([1,2,1])', nextGreaterCircular([1, 2, 1]), [2, -1, 2]);
check('nextGreaterCircular([5,4,3,2,1])', nextGreaterCircular([5, 4, 3, 2, 1]), [-1, 5, 5, 5, 5]);
check('nextGreaterSubset([4,1,2],[1,3,4,2])', nextGreaterSubset([4, 1, 2], [1, 3, 4, 2]), [-1, 3, -1]);
