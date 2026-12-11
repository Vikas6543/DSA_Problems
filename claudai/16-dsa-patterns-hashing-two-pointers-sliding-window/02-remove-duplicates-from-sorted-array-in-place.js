/**
 * ==========================================================================
 * DSA Patterns (Two Pointers) | Q02: Remove Duplicates From Sorted Array In-Place
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given a sorted array `nums`, remove the duplicates IN-PLACE so each value
 *    appears only once. Return k = the number of unique values. The first k
 *    slots of `nums` must hold the unique values in their original order.
 *    What is left after index k does not matter.
 *
 *    Examples:
 *      [1, 1, 2]                       -> k = 2, nums starts with [1, 2]
 *      [0, 0, 1, 1, 1, 2, 2, 3, 3, 4]  -> k = 5, nums starts with [0, 1, 2, 3, 4]
 *      []                              -> k = 0
 *
 *    Constraints: sorted ascending, O(1) extra memory (in-place).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE THE PATTERN (Two Pointers, "slow / fast" a.k.a. read / write):
 *      Signals in the problem statement:
 *        - "in-place", "O(1) extra space", "return the new length".
 *        - You must FILTER or COMPACT an array (remove duplicates, remove a
 *          value, move zeroes to the end).
 *        - Often the array is sorted, so equal values sit next to each other.
 *      Think: a FAST pointer reads every element; a SLOW pointer marks where
 *      the next "keeper" should be written.
 *
 *    - Understanding the question: Must I really mutate the input? (Yes.)
 *      Is it sorted? (Yes — so duplicates are adjacent.) What do I return?
 *      (A count, not a new array.)
 *    - Identifying the expected output: a number k; side effect on nums.
 *    - Thinking about a solution: Easiest JS idea is `[...new Set(nums)]`, but
 *      that is a NEW array (O(n) space) — not in-place. Then: splice out each
 *      duplicate (in-place but O(n^2)). Best: read/write pointers, O(n)/O(1).
 *    - Edge cases: empty array, one element, all identical, all unique,
 *      negatives.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (splice each duplicate out)
// ==========================================================================
/*
 * Logic: walk the array; whenever nums[i] equals nums[i - 1], remove it with
 * splice and DON'T advance i (the next element shifted into position i).
 *
 * Code explanation:
 *   - splice(i, 1) deletes one element at i and shifts everything after it
 *     one step left. That shifting is the hidden cost.
 *
 * Dry run: [1, 1, 2]
 *   i=1: nums[1]=1 === nums[0]=1 -> splice -> [1, 2]   (i stays 1)
 *   i=1: nums[1]=2 !== 1 -> i=2, loop ends. k = 2.
 *
 * Time: O(n^2) — each splice can shift up to n elements, and we may splice
 *       n times. Double the array -> about 4x the work.
 * Space: O(1) — in-place (it does change the array length, which the
 *        original problem doesn't require but allows).
 */
function removeDuplicatesBrute(nums) {
  let i = 1;
  while (i < nums.length) {
    if (nums[i] === nums[i - 1]) nums.splice(i, 1);
    else i++;
  }
  return nums.length;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (slow / fast pointers)
// ==========================================================================
/*
 * Why improve: splice shifts elements again and again. Instead, OVERWRITE.
 *
 * Logic:
 *   - `write` = index where the next unique value should go. Start at 1
 *     (the first element is always unique).
 *   - `read` scans from 1 to the end.
 *   - If nums[read] differs from the last written unique value
 *     nums[write - 1], copy it to nums[write] and write++.
 *   - Return write (that's k).
 *
 * WHY it works: the array is sorted, so a value is "new" exactly when it is
 * different from the last unique value we kept. Everything before `write` is
 * always the de-duplicated prefix (that's the loop invariant).
 *
 * Dry run: [0, 0, 1, 1, 2]
 *   | read | nums[read] | nums[write-1] | action             | write | array prefix |
 *   |  1   |    0       |     0         | skip               |  1    | [0]          |
 *   |  2   |    1       |     0         | nums[1]=1, write++ |  2    | [0,1]        |
 *   |  3   |    1       |     1         | skip               |  2    | [0,1]        |
 *   |  4   |    2       |     1         | nums[2]=2, write++ |  3    | [0,1,2]      |
 *   -> k = 3
 *
 * Time: O(n) — one pass. Space: O(1) — two indices.
 */
function removeDuplicatesTwoPointers(nums) {
  if (nums.length === 0) return 0;
  let write = 1;
  for (let read = 1; read < nums.length; read++) {
    if (nums[read] !== nums[write - 1]) {
      nums[write] = nums[read];
      write++;
    }
  }
  return write;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Set — NOT in-place, but the answer most JS devs write in real code.
 *     Pros: one line, works on unsorted input too. Cons: O(n) extra space,
 *     doesn't satisfy the "in-place" constraint. Good to mention, not to submit.
 */
function removeDuplicatesSet(nums) {
  const unique = [...new Set(nums)];
  for (let i = 0; i < unique.length; i++) nums[i] = unique[i]; // copy back
  return unique.length;
}

/*
 * (b) Generalised: "allow at most K copies of each value" (LeetCode 80 uses
 *     K = 2). Compare with nums[write - K] instead of nums[write - 1].
 *     With K = 1 this is exactly approach 2.
 */
function removeDuplicatesAtMostK(nums, k) {
  let write = 0;
  for (const value of nums) {
    if (write < k || value !== nums[write - k]) {
      nums[write] = value;
      write++;
    }
  }
  return write;
}

/*
 * (c) filter — returns a new array; same pros/cons as Set.
 *     nums.filter((x, i) => i === 0 || x !== nums[i - 1])
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 (read/write pointers). Mention that `new Set` is what you'd
 *   use in product code where mutation isn't required, then implement the
 *   in-place version. Bonus points: show the "at most K" generalisation.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Allow each element at most twice? -> removeDuplicatesAtMostK(nums, 2).
 * Q2. Array is NOT sorted, still in-place? -> Use a Set of seen values plus
 *     read/write pointers (O(n) extra space), or sort first (changes order).
 * Q3. Remove all occurrences of a given value `val` in-place?
 *     -> Same pattern: if (nums[read] !== val) nums[write++] = nums[read].
 * Q4. Move all zeroes to the end keeping order (Move Zeroes)?
 *     -> Same pattern, then fill the rest with 0 (see moveZeroes below).
 * Q5. Why not just return a new array? -> The interviewer is testing in-place
 *     memory skills; in JS, also talk about immutability in React state
 *     (there you WOULD return a new array).
 * Q6. Remove duplicates from a sorted LINKED LIST? -> Same idea with
 *     node.next pointers: if cur.val === cur.next.val, skip cur.next.
 */
function moveZeroes(nums) {
  let write = 0;
  for (let read = 0; read < nums.length; read++) {
    if (nums[read] !== 0) nums[write++] = nums[read];
  }
  while (write < nums.length) nums[write++] = 0;
  return nums;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Splicing inside a `for` loop and still doing i++ — you skip the element
 *    that shifted into position i:
 *        for (let i = 1; i < a.length; i++) if (a[i] === a[i-1]) a.splice(i, 1);
 *    [1,1,1] -> [1,1] (wrong!).
 * 2. Comparing nums[read] with nums[read - 1] while overwriting — works for
 *    K = 1 but breaks for the "at most K" version. Compare with the WRITTEN
 *    part (nums[write - k]) instead.
 * 3. Returning the array instead of k (or returning write - 1).
 * 4. Forgetting the empty-array case: starting write at 1 returns 1 for [].
 * 5. Using `new Set` and claiming it's O(1) space.
 * 6. Assuming the array length shrinks with the two-pointer approach — it
 *    doesn't; the caller only reads the first k slots.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

// Helper: run fn on a COPY and return [k, firstKElements]
function run(fn, input, ...extra) {
  const copy = [...input];
  const k = fn(copy, ...extra);
  return [k, copy.slice(0, k)];
}

const approaches = {
  brute: removeDuplicatesBrute,
  twoPointers: removeDuplicatesTwoPointers,
  set: removeDuplicatesSet,
  atMostOne: (nums) => removeDuplicatesAtMostK(nums, 1),
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: [1,1,2]`, run(fn, [1, 1, 2]), [2, [1, 2]]);
  check(`${name}: long`, run(fn, [0, 0, 1, 1, 1, 2, 2, 3, 3, 4]), [5, [0, 1, 2, 3, 4]]);
  check(`${name}: empty`, run(fn, []), [0, []]);
  check(`${name}: single`, run(fn, [7]), [1, [7]]);
  check(`${name}: all same`, run(fn, [5, 5, 5, 5]), [1, [5]]);
  check(`${name}: all unique`, run(fn, [-2, -1, 3]), [3, [-2, -1, 3]]);
}

console.log('\n--- follow-ups ---');
check('at most 2 copies', run(removeDuplicatesAtMostK, [1, 1, 1, 2, 2, 3], 2), [5, [1, 1, 2, 2, 3]]);
check('move zeroes', moveZeroes([0, 1, 0, 3, 12]), [1, 3, 12, 0, 0]);
