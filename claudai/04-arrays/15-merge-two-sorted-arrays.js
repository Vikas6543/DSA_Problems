/**
 * ==========================================================================
 * Arrays | Q15: Merge Two Sorted Arrays
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given two arrays sorted in ascending order, return ONE sorted array
 *    containing all elements of both (duplicates kept).
 *
 *    Examples:
 *      [1, 3, 5], [2, 4, 6]     -> [1, 2, 3, 4, 5, 6]
 *      [1, 2, 2], [2, 3]        -> [1, 2, 2, 2, 3]
 *      [], [4, 5]               -> [4, 5]
 *
 *    Variant (LeetCode 88): merge nums2 INTO nums1 in place, where nums1 has
 *    enough empty slots (zeros) at the end.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the inputs are ALREADY sorted — that's
 *      the information you must use. ASK: new array or in place? Keep
 *      duplicates? Could the arrays be very different in size?
 *    - Identifying the expected output: one sorted array of length n + m.
 *    - Thinking about a solution: simplest = concat + sort -> O((n+m) log(n+m)),
 *      wasted because sorting ignores existing order. Better = two pointers:
 *      compare the fronts, take the smaller, move that pointer -> O(n + m).
 *      This is exactly the "merge" step of merge sort.
 *    - Edge cases to consider: one or both arrays empty, different lengths,
 *      duplicates across arrays, negative numbers, all of one array smaller
 *      than all of the other.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (concat + sort)
// ==========================================================================
/*
 * Logic: put everything together and sort.
 *
 * Code explanation: [...a, ...b].sort((x, y) => x - y). The numeric
 * comparator is mandatory — default sort compares strings, so
 * [2, 10, 1].sort() gives [1, 10, 2].
 *
 * Dry run on [1, 3, 5], [2, 4, 6]:
 *   combined = [1, 3, 5, 2, 4, 6] -> sorted [1, 2, 3, 4, 5, 6]
 *
 * Time complexity: O((n+m) log(n+m)) — a full sort that ignores the fact
 *   that inputs were sorted.
 * Space complexity: O(n + m).
 */
function mergeSortedBrute(a, b) {
  return [...a, ...b].sort((x, y) => x - y);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (two pointers)
// ==========================================================================
/*
 * Why improve: both arrays are sorted, so the smallest remaining element is
 * always at the FRONT of one of them. No need to sort.
 *
 * Logic: i points into a, j into b. While both have elements, push the
 * smaller of a[i] and b[j] and advance that pointer. When one runs out,
 * append the rest of the other (it's already sorted).
 *
 * Dry run on a = [1, 3, 5], b = [2, 4, 6]:
 *   | i | j | a[i] | b[j] | take | result            |
 *   |---|---|------|------|------|-------------------|
 *   | 0 | 0 |  1   |  2   |  1   | [1]               |
 *   | 1 | 0 |  3   |  2   |  2   | [1,2]             |
 *   | 1 | 1 |  3   |  4   |  3   | [1,2,3]           |
 *   | 2 | 1 |  5   |  4   |  4   | [1,2,3,4]         |
 *   | 2 | 2 |  5   |  6   |  5   | [1,2,3,4,5]       |
 *   | 3 | 2 |  -   |  6   | rest | [1,2,3,4,5,6]     |
 *
 * Time complexity: O(n + m) — each element is pushed exactly once.
 * Space complexity: O(n + m) — the output.
 *
 * WHY it works: at every step the two fronts are the smallest unused
 * elements of each array, so the smaller of them is the smallest unused
 * overall. Using `<=` takes from `a` on ties -> the merge is STABLE.
 */
function mergeSortedOptimized(a, b) {
  const result = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] <= b[j]) result.push(a[i++]);
    else result.push(b[j++]);
  }
  while (i < a.length) result.push(a[i++]);
  while (j < b.length) result.push(b[j++]);
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) In place into nums1 (LeetCode 88) — fill from the BACK.
 *     nums1 has length m + n with the last n slots empty. Filling from the
 *     front would overwrite unread nums1 values; filling from the back uses
 *     the empty slots first, so nothing is lost.
 *
 *     Dry run nums1=[1,2,3,0,0,0], m=3, nums2=[2,5,6], n=3:
 *       k=5: 3 vs 6 -> 6     [1,2,3,0,0,6]
 *       k=4: 3 vs 5 -> 5     [1,2,3,0,5,6]
 *       k=3: 3 vs 2 -> 3     [1,2,3,3,5,6]
 *       k=2: 2 vs 2 -> 2(b)  [1,2,2,3,5,6]
 *       j < 0 -> done (remaining nums1 items are already in place)
 *     O(m + n) time, O(1) extra space.
 */
function mergeInPlace(nums1, m, nums2, n) {
  let i = m - 1;
  let j = n - 1;
  let k = m + n - 1;
  while (j >= 0) {
    if (i >= 0 && nums1[i] > nums2[j]) nums1[k--] = nums1[i--];
    else nums1[k--] = nums2[j--];
  }
  return nums1;
}

/*
 * (b) Pre-sized output array with index writes (avoids push resizing).
 *     Same algorithm; a micro-optimisation worth mentioning.
 */
function mergeSortedPreallocated(a, b) {
  const result = new Array(a.length + b.length);
  let i = 0;
  let j = 0;
  let k = 0;
  while (i < a.length && j < b.length) result[k++] = a[i] <= b[j] ? a[i++] : b[j++];
  while (i < a.length) result[k++] = a[i++];
  while (j < b.length) result[k++] = b[j++];
  return result;
}

/*
 * (c) Recursive merge — elegant, but O(n + m) stack depth and many array
 *     copies with slice -> only for tiny inputs / to show recursion.
 */
function mergeSortedRecursive(a, b) {
  if (a.length === 0) return b.slice();
  if (b.length === 0) return a.slice();
  return a[0] <= b[0]
    ? [a[0], ...mergeSortedRecursive(a.slice(1), b)]
    : [b[0], ...mergeSortedRecursive(a, b.slice(1))];
}

/*
 * (d) Merge K sorted arrays — repeatedly merge pairs (like merge sort's
 *     upward phase). O(N log k) where N = total elements.
 */
function mergeKSorted(arrays) {
  if (arrays.length === 0) return [];
  let list = arrays;
  while (list.length > 1) {
    const next = [];
    for (let i = 0; i < list.length; i += 2) {
      next.push(i + 1 < list.length ? mergeSortedOptimized(list[i], list[i + 1]) : list[i]);
    }
    list = next;
  }
  return list[0];
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Two pointers (Approach 2). Mention concat+sort as the naive version and
 *   explain why it wastes the sorted property. If asked "in place", use the
 *   fill-from-the-back trick.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Merge in place into the first array with free slots at the end?
 *     A: Fill from the back (mergeInPlace).
 * Q2: Merge k sorted arrays?
 *     A: Pairwise merging O(N log k), or a min-heap of the k fronts.
 * Q3: Remove duplicates while merging (union)?
 *     A: Skip pushing if the value equals the last pushed value.
 * Q4: Find the median of two sorted arrays?
 *     A: Merge until the middle — O(n + m); optimal is binary search
 *        O(log(min(n, m))).
 * Q5: Arrays sorted in DESCENDING order?
 *     A: Flip the comparison (take the larger).
 * Q6: Merge sorted arrays of objects by a field (e.g. timestamps)?
 *     A: Same algorithm comparing a[i].time <= b[j].time.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting to append leftovers after the main loop -> missing elements.
 * 2. Default sort in the brute force -> string order ([1, 10, 2]).
 * 3. In-place merge from the FRONT -> overwrites values not yet read.
 * 4. In-place loop condition `while (i >= 0 && j >= 0)` and then forgetting
 *    to copy the remaining nums2 elements.
 * 5. Using `<` instead of `<=` — still sorted, but not stable for objects.
 * 6. Using shift() to take fronts -> shift is O(n) each, so O(n^2) total.
 */

// ==========================================================================
// 7. RUN & TEST   (node 15-merge-two-sorted-arrays.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const approaches = {
  mergeSortedBrute,
  mergeSortedOptimized,
  mergeSortedPreallocated,
  mergeSortedRecursive,
};

const cases = [
  [[1, 3, 5], [2, 4, 6], [1, 2, 3, 4, 5, 6]],
  [[1, 2, 2], [2, 3], [1, 2, 2, 2, 3]],
  [[], [4, 5], [4, 5]],
  [[4, 5], [], [4, 5]],
  [[], [], []],
  [[1, 2, 3], [10, 20], [1, 2, 3, 10, 20]],
  [[-5, 0, 10], [-6, 1], [-6, -5, 0, 1, 10]],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [a, b, expected] of cases) {
    check(`${name}(${JSON.stringify(a)}, ${JSON.stringify(b)})`, fn(a, b), expected);
  }
}

check("mergeInPlace([1,2,3,0,0,0],3,[2,5,6],3)", mergeInPlace([1, 2, 3, 0, 0, 0], 3, [2, 5, 6], 3), [1, 2, 2, 3, 5, 6]);
check("mergeInPlace([4,5,6,0,0,0],3,[1,2,3],3)", mergeInPlace([4, 5, 6, 0, 0, 0], 3, [1, 2, 3], 3), [1, 2, 3, 4, 5, 6]);
check("mergeInPlace([0],0,[1],1)", mergeInPlace([0], 0, [1], 1), [1]);
check("mergeKSorted", mergeKSorted([[1, 4], [2, 5], [3, 6], [0]]), [0, 1, 2, 3, 4, 5, 6]);
