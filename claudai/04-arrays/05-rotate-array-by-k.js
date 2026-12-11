/**
 * ==========================================================================
 * Arrays | Q05: Rotate an Array by K Steps
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Rotate the array to the RIGHT by k steps (each step moves the last
 *    element to the front). Modify the array in place and return it.
 *
 *    Examples:
 *      [1,2,3,4,5,6,7], k = 3  -> [5,6,7,1,2,3,4]
 *      [-1,-100,3,99],  k = 2  -> [3,99,-1,-100]
 *      [1,2,3],         k = 4  -> [3,1,2]   (k > n: 4 % 3 = 1 step)
 *
 *    Constraints: k >= 0, k can be larger than n. Aim for O(n) time, O(1) space.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: ASK: left or right rotation? In place or
 *      return new? Can k be negative or bigger than the length?
 *    - Identifying the expected output: same array, rotated.
 *    - Thinking about a solution:
 *        1. Simulate: move the last element to the front, k times -> O(n*k).
 *        2. Use an extra array: element at i goes to (i + k) % n -> O(n) time, O(n) space.
 *        3. Reversal trick -> O(n) time, O(1) space.
 *      FIRST STEP ALWAYS: k = k % n. Rotating by n gives the same array, so
 *      rotating by 10 on length 7 = rotating by 3.
 *    - Edge cases to consider: k = 0, k = n, k > n, empty array (n = 0 ->
 *      k % 0 is NaN!), single element, negative k (= left rotation).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (shift one step at a time)
// ==========================================================================
/*
 * Logic: one right-rotation = take the last element out, put it at the front.
 * Repeat k times.
 *
 * Code explanation:
 *   - Normalize k.
 *   - Outer loop k times. Inner loop shifts every element one place right
 *     (from the back), then puts the saved last element at index 0.
 *     (arr.unshift(arr.pop()) does the same, but is also O(n) internally.)
 *
 * Dry run on [1,2,3,4], k = 2:
 *   step 1: last = 4 -> shift -> [1,1,2,3] -> arr[0]=4 -> [4,1,2,3]
 *   step 2: last = 3 -> shift -> [4,4,1,2] -> arr[0]=3 -> [3,4,1,2]
 *
 * Time complexity: O(n * k) — each step touches all n elements. If k ~ n
 *   this is O(n^2): 10x bigger input -> ~100x slower.
 * Space complexity: O(1).
 */
function rotateArrayBrute(arr, k) {
  const n = arr.length;
  if (n === 0) return arr;
  k = k % n;
  for (let step = 0; step < k; step++) {
    const last = arr[n - 1];
    for (let i = n - 1; i > 0; i--) arr[i] = arr[i - 1];
    arr[0] = last;
  }
  return arr;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (reversal algorithm)
// ==========================================================================
/*
 * Why improve: brute force moves every element k times. We want each element
 * to move once, without an extra array.
 *
 * Logic (right rotate by k):
 *   1. Reverse the whole array.
 *   2. Reverse the first k elements.
 *   3. Reverse the remaining n-k elements.
 *
 * Dry run on [1,2,3,4,5,6,7], k = 3:
 *   reverse all         -> [7,6,5,4,3,2,1]
 *   reverse [0..2]      -> [5,6,7,4,3,2,1]
 *   reverse [3..6]      -> [5,6,7,1,2,3,4]   done
 *
 * WHY it works: think of the array as two blocks A = [1,2,3,4] (first n-k)
 * and B = [5,6,7] (last k). We want B A. Reversing everything gives
 * rev(B) rev(A) — the blocks are in the right ORDER but each is backwards.
 * Reversing each block again fixes their inner order -> B A.
 *
 * Time complexity: O(n) — each element is swapped about twice.
 * Space complexity: O(1) — only pointers.
 */
function reverseRange(arr, left, right) {
  while (left < right) {
    [arr[left], arr[right]] = [arr[right], arr[left]];
    left++;
    right--;
  }
}

function rotateArrayOptimized(arr, k) {
  const n = arr.length;
  if (n === 0) return arr;
  k = ((k % n) + n) % n; // also turns negative k into an equivalent right rotation
  reverseRange(arr, 0, n - 1);
  reverseRange(arr, 0, k - 1);
  reverseRange(arr, k, n - 1);
  return arr;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Extra array — element at index i lands at index (i + k) % n.
 *     Pros: simplest correct O(n) idea; easy to reason about.
 *     Cons: O(n) extra space.
 *
 *     Dry run [1,2,3,4,5], k=2: 1->idx2, 2->idx3, 3->idx4, 4->idx0, 5->idx1
 *       -> [4,5,1,2,3]
 */
function rotateArrayExtraArray(arr, k) {
  const n = arr.length;
  if (n === 0) return arr;
  k = k % n;
  const temp = new Array(n);
  for (let i = 0; i < n; i++) temp[(i + k) % n] = arr[i];
  for (let i = 0; i < n; i++) arr[i] = temp[i];
  return arr;
}

/*
 * (b) slice + concat (returns a NEW array — not in place).
 *     Pros: one line, perfect for immutable code (React state).
 *     Cons: O(n) space; does not satisfy "in place".
 */
function rotateArraySlice(arr, k) {
  const n = arr.length;
  if (n === 0) return [];
  k = k % n;
  return [...arr.slice(n - k), ...arr.slice(0, n - k)];
}

/*
 * (c) splice + unshift — in place using built-ins.
 *     arr.splice(-k) removes the last k items and returns them.
 *     Pros: short. Cons: built-ins hide O(n) work and allocate a temp array;
 *     careful with k = 0: splice(-0) = splice(0) removes EVERYTHING.
 */
function rotateArraySplice(arr, k) {
  const n = arr.length;
  if (n === 0) return arr;
  k = k % n;
  if (k === 0) return arr;
  arr.unshift(...arr.splice(-k));
  return arr;
}

/*
 * (d) Cyclic replacements (juggling) — O(n) time, O(1) space, moves each
 *     element exactly once. Harder to get right; mention it, rarely code it.
 */
function rotateArrayCyclic(arr, k) {
  const n = arr.length;
  if (n === 0) return arr;
  k = k % n;
  let moved = 0;
  for (let start = 0; moved < n; start++) {
    let current = start;
    let prev = arr[start];
    do {
      const next = (current + k) % n;
      const temp = arr[next];
      arr[next] = prev;
      prev = temp;
      current = next;
      moved++;
    } while (current !== start);
  }
  return arr;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Start by saying "k = k % n". Mention brute force (O(n*k)) and extra
 *   array (O(n) space), then code the reversal algorithm — it's the answer
 *   interviewers look for, and the "B A" explanation shows real understanding.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Rotate LEFT by k?
 *     A: Left by k = right by n - k. Or reverse first k, reverse rest,
 *        reverse all.
 * Q2: What if k is negative?
 *     A: Treat as left rotation: k = ((k % n) + n) % n.
 * Q3: Why do we need k % n?
 *     A: Rotating n times returns the original; without it, reverseRange
 *        uses indexes out of bounds and the extra-array version is fine but
 *        the brute force wastes time.
 * Q4: Rotate a string?
 *     A: s.slice(-k) + s.slice(0, -k) (strings are immutable).
 * Q5: Check if one array is a rotation of another?
 *     A: Same length and b appears inside a+a (for strings: (a+a).includes(b)).
 * Q6: Rotate a 2D matrix 90 degrees?
 *     A: Transpose, then reverse each row.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting k % n -> k = 10 on length 3 breaks index math.
 * 2. n = 0 -> k % 0 is NaN; guard the empty array first.
 * 3. arr.splice(-k) with k = 0 -> splice(0) removes the entire array.
 * 4. Mixing up left vs right rotation (reverse order of the three steps).
 * 5. Returning a new array (slice/concat) when "in place" was required.
 * 6. Using unshift inside a loop k times thinking it's O(k) — unshift is
 *    O(n) each, so it's O(n*k).
 */

// ==========================================================================
// 7. RUN & TEST   (node 05-rotate-array-by-k.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const approaches = {
  rotateArrayBrute,
  rotateArrayOptimized,
  rotateArrayExtraArray,
  rotateArraySlice,
  rotateArraySplice,
  rotateArrayCyclic,
};

const cases = [
  [[1, 2, 3, 4, 5, 6, 7], 3, [5, 6, 7, 1, 2, 3, 4]],
  [[-1, -100, 3, 99], 2, [3, 99, -1, -100]],
  [[1, 2, 3], 4, [3, 1, 2]],
  [[1, 2, 3], 0, [1, 2, 3]],
  [[1, 2, 3], 3, [1, 2, 3]],
  [[1], 5, [1]],
  [[], 3, []],
  [[1, 2, 3, 4, 5, 6], 2, [5, 6, 1, 2, 3, 4]],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, k, expected] of cases) {
    check(`${name}(${JSON.stringify(input)}, ${k})`, fn([...input], k), expected);
  }
}
check("rotateArrayOptimized negative k (left by 1)", rotateArrayOptimized([1, 2, 3, 4], -1), [2, 3, 4, 1]);
