/**
 * ==========================================================================
 * Arrays | Q17: Majority Element
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Find the element that appears MORE THAN n/2 times in an array of size n.
 *    Classic version: you may assume a majority element always exists.
 *    Safer version: return null if there is none.
 *
 *    Examples:
 *      [3, 2, 3]               -> 3
 *      [2, 2, 1, 1, 1, 2, 2]   -> 2
 *      [1, 2, 3]               -> null   (no element > n/2 times)
 *
 *    Constraints: aim for O(n) time and O(1) space (Boyer-Moore).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "more than half" — strictly greater than
 *      n/2, so at most ONE such element can exist. ASK: is a majority
 *      guaranteed? If not, what to return? Is the array mutable (sorting)?
 *    - Identifying the expected output: one value (or null).
 *    - Thinking about a solution:
 *        * Count each element by scanning the array -> O(n^2).
 *        * Count with a Map -> O(n) time, O(n) space.
 *        * Sort -> the middle element must be the majority -> O(n log n).
 *        * Boyer-Moore voting -> O(n) time, O(1) space.
 *    - Edge cases to consider: single element, no majority, exactly n/2
 *      (NOT a majority), all the same, negative numbers, empty array.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (count every element)
// ==========================================================================
/*
 * Logic: for each element, count how many times it appears. If the count
 * is > n/2, return it.
 *
 * Dry run on [3, 2, 3]: n/2 = 1.5
 *   3 -> count 2 > 1.5 -> return 3
 *
 * Time complexity: O(n^2) — a full scan per element.
 * Space complexity: O(1).
 */
function majorityElementBrute(nums) {
  const half = nums.length / 2;
  for (const candidate of nums) {
    let count = 0;
    for (const x of nums) if (x === candidate) count++;
    if (count > half) return candidate;
  }
  return null;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (frequency Map, then Boyer-Moore)
// ==========================================================================
/*
 * Step 1 — Map count (O(n) time, O(n) space).
 *   Logic: count each value; as soon as a count passes n/2, return it.
 *   Dry run [2, 2, 1, 1, 1, 2, 2], half = 3.5:
 *     2:1, 2:2, 1:1, 1:2, 1:3, 2:3, 2:4 -> 4 > 3.5 -> return 2
 */
function majorityElementMap(nums) {
  const half = nums.length / 2;
  const count = new Map();
  for (const x of nums) {
    const c = (count.get(x) || 0) + 1;
    if (c > half) return x;
    count.set(x, c);
  }
  return null;
}

/*
 * Step 2 — Boyer-Moore Voting (O(n) time, O(1) space). THE optimized answer.
 *
 * Why improve: the Map stores every distinct value. Boyer-Moore keeps only
 * ONE candidate and ONE counter.
 *
 * Logic (think "battle"): each element votes. Same as candidate -> count+1.
 * Different -> count-1 (one majority soldier and one enemy cancel out).
 * When count hits 0, the next element becomes the new candidate.
 *
 * Dry run on [2, 2, 1, 1, 1, 2, 2]:
 *   | x | candidate | count |
 *   |---|-----------|-------|
 *   | 2 |    2      |  1    |  (count was 0 -> pick 2)
 *   | 2 |    2      |  2    |
 *   | 1 |    2      |  1    |
 *   | 1 |    2      |  0    |
 *   | 1 |    1      |  1    |  (count was 0 -> pick 1)
 *   | 2 |    1      |  0    |
 *   | 2 |    2      |  1    |  (count was 0 -> pick 2)
 *   -> candidate 2
 *
 * VERIFICATION PASS: if a majority is NOT guaranteed, the candidate may be
 * garbage ([1, 2, 3] -> candidate 3). Count it once more to confirm.
 *
 * Time complexity: O(n) — two passes at most.
 * Space complexity: O(1).
 *
 * WHY it works: every "different" element cancels exactly one copy of
 * something else. The majority has more copies than ALL other elements
 * combined, so it can't be fully cancelled — it survives as the final
 * candidate.
 */
function majorityElementOptimized(nums) {
  let candidate = null;
  let count = 0;
  for (const x of nums) {
    if (count === 0) candidate = x;
    count += x === candidate ? 1 : -1;
  }
  // Verify (needed when a majority is not guaranteed)
  let occurrences = 0;
  for (const x of nums) if (x === candidate) occurrences++;
  return occurrences > nums.length / 2 ? candidate : null;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Sort and take the middle.
 *     If x appears > n/2 times, whatever window it occupies in the sorted
 *     array must cover index floor(n/2).
 *     Pros: 2 lines. Cons: O(n log n); need to verify if not guaranteed.
 */
function majorityElementSort(nums) {
  if (nums.length === 0) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = sorted[Math.floor(sorted.length / 2)];
  const occurrences = sorted.filter((x) => x === mid).length;
  return occurrences > nums.length / 2 ? mid : null;
}

/*
 * (b) reduce into a frequency object, then pick the max.
 *     Pros: functional. Cons: object keys become strings — we must convert
 *     back to Number (and it breaks for mixed types).
 */
function majorityElementReduce(nums) {
  const freq = nums.reduce((acc, x) => {
    acc[x] = (acc[x] || 0) + 1;
    return acc;
  }, {});
  const entry = Object.entries(freq).find(([, c]) => c > nums.length / 2);
  return entry ? Number(entry[0]) : null;
}

/*
 * (c) Majority element II — all elements appearing > n/3 times (at most 2).
 *     Extended Boyer-Moore with two candidates, then verify both.
 */
function majorityElementsNBy3(nums) {
  let c1 = null, c2 = null, n1 = 0, n2 = 0;
  for (const x of nums) {
    if (x === c1) n1++;
    else if (x === c2) n2++;
    else if (n1 === 0) { c1 = x; n1 = 1; }
    else if (n2 === 0) { c2 = x; n2 = 1; }
    else { n1--; n2--; }
  }
  return [c1, c2].filter(
    (c, i, arr) => c !== null && arr.indexOf(c) === i && nums.filter((x) => x === c).length > nums.length / 3
  );
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Start with the Map (everyone gets it), then present Boyer-Moore as the
 *   O(1)-space upgrade with the "cancelling votes" explanation. Always ask
 *   whether a majority is guaranteed — and add the verification pass if not.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: What if a majority is not guaranteed?
 *     A: Run a second pass to verify the Boyer-Moore candidate.
 * Q2: Elements appearing more than n/3 times?
 *     A: Two candidates (majorityElementsNBy3); at most 2 can exist.
 *        In general, > n/k -> at most k-1 candidates.
 * Q3: Why does sorting + middle work?
 *     A: A block longer than n/2 must cover the middle index.
 * Q4: Does Boyer-Moore work on a stream?
 *     A: Yes for finding the candidate (O(1) memory); verification needs a
 *        second pass or a guarantee.
 * Q5: Find the MOST frequent element (mode) instead?
 *     A: That's different — needs a Map; Boyer-Moore doesn't apply.
 * Q6: Is exactly n/2 a majority?
 *     A: No — "more than n/2". [1, 1, 2, 2] has no majority.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using >= n/2 instead of > n/2.
 * 2. Trusting the Boyer-Moore candidate without verifying when a majority
 *    isn't guaranteed ([1,2,3] -> 3 is wrong).
 * 3. Confusing "majority" with "most frequent".
 * 4. Object-based counting returns string keys ("2" instead of 2).
 * 5. Boyer-Moore: decrementing first and then checking count === 0 in the
 *    wrong order -> candidate switches one element too late/early.
 * 6. Integer division: Math.floor(n/2) with > works, but mixing floor and
 *    >= gives off-by-one errors on odd n.
 */

// ==========================================================================
// 7. RUN & TEST   (node 17-majority-element.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const approaches = {
  majorityElementBrute,
  majorityElementMap,
  majorityElementOptimized,
  majorityElementSort,
  majorityElementReduce,
};

const cases = [
  [[3, 2, 3], 3],
  [[2, 2, 1, 1, 1, 2, 2], 2],
  [[1, 2, 3], null],
  [[1, 1, 2, 2], null],
  [[7], 7],
  [[-1, -1, 5], -1],
  [[], null],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}(${JSON.stringify(input)})`, fn(input), expected);
  }
}

check("majorityElementsNBy3([3,2,3])", majorityElementsNBy3([3, 2, 3]), [3]);
check("majorityElementsNBy3([1,1,1,3,3,2,2,2])", majorityElementsNBy3([1, 1, 1, 3, 3, 2, 2, 2]), [1, 2]);
check("majorityElementsNBy3([1,2,3])", majorityElementsNBy3([1, 2, 3]), []);
