/**
 * ==========================================================================
 * Arrays | Q09: Intersection and Union of Two Arrays
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given two arrays a and b:
 *      - intersection(a, b): unique values present in BOTH arrays.
 *      - union(a, b):        unique values present in EITHER array.
 *    Keep the order of first appearance (a first, then b).
 *
 *    Examples:
 *      a = [1, 2, 2, 3, 4], b = [2, 4, 4, 6]
 *        intersection -> [2, 4]
 *        union        -> [1, 2, 3, 4, 6]
 *      a = [1, 2], b = [3]  -> intersection [], union [1, 2, 3]
 *
 *    Variant (LeetCode 350): intersection WITH duplicates (multiset):
 *      a = [1, 2, 2, 1], b = [2, 2] -> [2, 2]
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: ASK: unique results or keep duplicates
 *      (count-aware)? Order matters? Are arrays sorted? Primitives or objects?
 *    - Identifying the expected output: a new array (don't mutate inputs).
 *    - Thinking about a solution: intersection = "for each x in a, is x in
 *      b?" -> the lookup speed decides everything: includes() is O(m),
 *      Set.has() is O(1). Union = "all values, deduplicated" -> Set.
 *    - Edge cases to consider: empty arrays, no common elements, identical
 *      arrays, duplicates inside one array, different lengths, 1 vs "1".
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (includes / nested loops)
// ==========================================================================
/*
 * Logic:
 *   intersection: for each x in a, if b.includes(x) and result doesn't
 *     already have x, push it.
 *   union: push every x from a then b if result doesn't already have it.
 *
 * Dry run intersection a=[1,2,2,3,4], b=[2,4,4,6]:
 *   1: not in b
 *   2: in b, not in result -> [2]
 *   2: in b, already in result -> skip
 *   3: not in b
 *   4: in b -> [2, 4]
 *
 * Time complexity: O(n * m) — includes scans b for every element of a
 *   (plus scans of result). Two arrays of 10k -> ~100M comparisons.
 * Space complexity: O(min(n, m)) for intersection result, O(n + m) for union.
 */
function intersectionBrute(a, b) {
  const result = [];
  for (const x of a) {
    if (b.includes(x) && !result.includes(x)) result.push(x);
  }
  return result;
}

function unionBrute(a, b) {
  const result = [];
  for (const x of [...a, ...b]) {
    if (!result.includes(x)) result.push(x);
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Set)
// ==========================================================================
/*
 * Why improve: includes() is a linear scan; Set.has() is O(1) average.
 *
 * Logic:
 *   intersection: put b into a Set. Walk the UNIQUE values of a and keep
 *     those that the b-Set has.
 *   union: new Set([...a, ...b]) — Set removes duplicates and keeps the
 *     insertion order.
 *
 * Dry run intersection a=[1,2,2,3,4], b=[2,4,4,6]:
 *   setB = {2, 4, 6}; unique a = [1, 2, 3, 4]
 *   keep 2, 4 -> [2, 4]
 *
 * Time complexity: O(n + m) — build Sets once, then O(1) lookups.
 * Space complexity: O(n + m) — the Sets.
 *
 * WHY it works: the expensive part was the membership test; a hash-based
 * Set turns each test from O(m) into O(1).
 */
function intersectionOptimized(a, b) {
  const setB = new Set(b);
  return [...new Set(a)].filter((x) => setB.has(x));
}

function unionOptimized(a, b) {
  return [...new Set([...a, ...b])];
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Intersection WITH duplicates (count-aware) using a frequency Map.
 *     Count b; for each x in a, if count > 0, take it and decrement.
 *     a=[1,2,2,1], b=[2,2] -> counts {2:2} -> take 2, take 2 -> [2, 2]
 *     O(n + m) time, O(m) space.
 */
function intersectionWithDuplicates(a, b) {
  const count = new Map();
  for (const x of b) count.set(x, (count.get(x) || 0) + 1);
  const result = [];
  for (const x of a) {
    if (count.get(x) > 0) {
      result.push(x);
      count.set(x, count.get(x) - 1);
    }
  }
  return result;
}

/*
 * (b) Both arrays SORTED — two pointers, O(1) extra space (besides output).
 *     Move the pointer that points to the smaller value; on equal, record
 *     and move both.
 *     O(n + m) time. Great answer when inputs are already sorted or memory
 *     is tight (sorting first costs O(n log n)).
 */
function intersectionSorted(a, b) {
  let i = 0;
  let j = 0;
  const result = [];
  while (i < a.length && j < b.length) {
    if (a[i] < b[j]) i++;
    else if (a[i] > b[j]) j++;
    else {
      if (result[result.length - 1] !== a[i]) result.push(a[i]);
      i++;
      j++;
    }
  }
  return result;
}

function unionSorted(a, b) {
  let i = 0;
  let j = 0;
  const result = [];
  const push = (v) => {
    if (result[result.length - 1] !== v) result.push(v);
  };
  while (i < a.length && j < b.length) {
    if (a[i] < b[j]) push(a[i++]);
    else if (a[i] > b[j]) push(b[j++]);
    else {
      push(a[i]);
      i++;
      j++;
    }
  }
  while (i < a.length) push(a[i++]);
  while (j < b.length) push(b[j++]);
  return result;
}

/*
 * (c) Difference & symmetric difference — same Set idea, often asked next.
 */
function difference(a, b) {
  const setB = new Set(b);
  return [...new Set(a)].filter((x) => !setB.has(x));
}

function symmetricDifference(a, b) {
  return [...difference(a, b), ...difference(b, a)];
}

/*
 * (d) Objects by key (e.g. users present in both lists by id).
 */
function intersectionByKey(a, b, key) {
  const keysB = new Set(b.map((item) => item[key]));
  return a.filter((item) => keysB.has(item[key]));
}

/*
 * Note: Node 22+ / modern browsers also have Set methods:
 *   new Set(a).intersection(new Set(b)), .union(), .difference()
 *   Good to mention, but write the manual version in interviews.
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Set-based (Approach 2). Ask about duplicates first — if they want
 *   count-aware intersection, use the frequency Map. If inputs are sorted,
 *   impress with two pointers.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Intersection of K arrays?
 *     A: Reduce: arrays.reduce((acc, arr) => intersection(acc, arr)).
 * Q2: Which array should you put into the Set?
 *     A: The smaller one to save memory (iterate the larger one).
 * Q3: One array is huge and stored on disk, the other is small?
 *     A: Set from the small one, stream the big one.
 * Q4: Keep duplicates in the intersection?
 *     A: Frequency Map (intersectionWithDuplicates).
 * Q5: Both sorted — can you do better than Sets?
 *     A: Two pointers, O(n + m) time, O(1) extra space.
 * Q6: Is `a.filter(x => b.includes(x))` correct?
 *     A: It's O(n*m) and keeps duplicates from a ([2,2] stays [2,2]).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. a.filter(x => b.includes(x)) -> duplicates from `a` leak into the result
 *    and it's O(n*m).
 * 2. [...a, ...b] as union -> forgets to remove duplicates.
 * 3. Using Set on objects -> compares references, two {id:1} are different.
 * 4. Two-pointer method on UNSORTED arrays -> wrong answer.
 * 5. Mutating inputs (sorting them in place) without telling the caller.
 */

// ==========================================================================
// 7. RUN & TEST   (node 09-intersection-and-union-of-arrays.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const cases = [
  { a: [1, 2, 2, 3, 4], b: [2, 4, 4, 6], inter: [2, 4], union: [1, 2, 3, 4, 6] },
  { a: [1, 2], b: [3], inter: [], union: [1, 2, 3] },
  { a: [], b: [1, 1], inter: [], union: [1] },
  { a: [5, 5], b: [5], inter: [5], union: [5] },
];

for (const { a, b, inter, union } of cases) {
  const tag = `${JSON.stringify(a)}, ${JSON.stringify(b)}`;
  check(`intersectionBrute(${tag})`, intersectionBrute(a, b), inter);
  check(`intersectionOptimized(${tag})`, intersectionOptimized(a, b), inter);
  check(`intersectionSorted(${tag})`, intersectionSorted(a, b), inter);
  check(`unionBrute(${tag})`, unionBrute(a, b), union);
  check(`unionOptimized(${tag})`, unionOptimized(a, b), union);
  check(`unionSorted(${tag})`, unionSorted(a, b), union);
}

check("intersectionWithDuplicates([1,2,2,1],[2,2])", intersectionWithDuplicates([1, 2, 2, 1], [2, 2]), [2, 2]);
check("intersectionWithDuplicates([4,9,5],[9,4,9,8,4])", intersectionWithDuplicates([4, 9, 5], [9, 4, 9, 8, 4]), [4, 9]);
check("difference([1,2,3],[2])", difference([1, 2, 3], [2]), [1, 3]);
check("symmetricDifference([1,2,3],[2,3,4])", symmetricDifference([1, 2, 3], [2, 3, 4]), [1, 4]);
check(
  "intersectionByKey",
  intersectionByKey([{ id: 1 }, { id: 2 }], [{ id: 2 }, { id: 3 }], "id"),
  [{ id: 2 }]
);
