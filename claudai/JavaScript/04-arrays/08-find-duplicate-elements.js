/**
 * ==========================================================================
 * Arrays | Q08: Find Duplicate Elements
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array, return the list of values that appear MORE THAN ONCE.
 *    Each duplicate value should appear only once in the result, in the order
 *    in which it was first found to be a duplicate.
 *
 *    Examples:
 *      [1, 2, 3, 2, 4, 1, 2] -> [2, 1]
 *      ["a", "b", "c"]       -> []
 *      [5, 5, 5, 5]          -> [5]
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: this is the opposite of "remove duplicates".
 *      ASK: should a value appearing 3 times be listed once or twice? (once)
 *      What order? Do you also want the counts? Any value range constraints
 *      (e.g. 1..n -> allows O(1) space tricks)?
 *    - Identifying the expected output: array of unique duplicated values
 *      (or an object/Map of value -> count if they want frequencies).
 *    - Thinking about a solution: "have I seen it before?" again:
 *        nested loops -> O(n^2); sort + neighbours -> O(n log n);
 *        Set of seen + Set of duplicates -> O(n).
 *    - Edge cases to consider: empty array, no duplicates, everything
 *      duplicated, value appears 3+ times, mixed types (1 vs "1"), NaN.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (nested loops)
// ==========================================================================
/*
 * Logic: For each element i, look at elements after it. If an equal one
 * exists and we haven't already recorded this value, record it.
 *
 * Code explanation:
 *   - outer loop i, inner loop j = i + 1 .. n-1
 *   - on first match: push if not already in result, then break
 *
 * Dry run on [1, 2, 3, 2, 1]:
 *   i=0 (1): finds 1 at j=4 -> result [1]
 *   i=1 (2): finds 2 at j=3 -> result [1, 2]
 *   i=2 (3): no match
 *   i=3 (2): no later 2
 *   i=4 (1): nothing after
 *   -> [1, 2]  (note: order = order of first occurrence)
 *
 * Time complexity: O(n^2) — every pair is compared; 10x input -> ~100x work.
 *   (result.includes adds a bit more, but result is usually small.)
 * Space complexity: O(d) for the result (d = number of duplicates).
 */
function findDuplicatesBrute(arr) {
  const result = [];
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      if (arr[i] === arr[j]) {
        if (!result.includes(arr[i])) result.push(arr[i]);
        break;
      }
    }
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (two Sets)
// ==========================================================================
/*
 * Why improve: the inner loop is just a "seen before?" lookup — a Set does
 * it in O(1).
 *
 * Logic: `seen` holds everything we've passed. If the current value is
 * already in `seen`, it's a duplicate -> add to `dups` (a Set, so a value
 * seen 3 times is still recorded once).
 *
 * Dry run on [1, 2, 3, 2, 4, 1, 2]:
 *   | x | seen          | dups   |
 *   |---|---------------|--------|
 *   | 1 | {1}           | {}     |
 *   | 2 | {1,2}         | {}     |
 *   | 3 | {1,2,3}       | {}     |
 *   | 2 | {1,2,3}       | {2}    |
 *   | 4 | {1,2,3,4}     | {2}    |
 *   | 1 | {1,2,3,4}     | {2,1}  |
 *   | 2 | {1,2,3,4}     | {2,1}  |   -> [2, 1]
 *
 * Time complexity: O(n) — one pass, O(1) Set operations.
 * Space complexity: O(n) — the `seen` Set.
 *
 * WHY it works: a value is a duplicate exactly when we meet it while it is
 * already in `seen`. The second Set guarantees uniqueness of the output.
 */
function findDuplicatesOptimized(arr) {
  const seen = new Set();
  const dups = new Set();
  for (const x of arr) {
    if (seen.has(x)) dups.add(x);
    else seen.add(x);
  }
  return [...dups];
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Frequency Map — when you also need COUNTS (very common follow-up).
 *     Pros: gives full information; Map keeps types (1 vs "1") separate.
 *     Cons: two passes; result order = order of first appearance (not
 *       order of first duplication) -> [1, 2] for the example above.
 */
function countFrequencies(arr) {
  const freq = new Map();
  for (const x of arr) freq.set(x, (freq.get(x) || 0) + 1);
  return freq;
}

function findDuplicatesMap(arr) {
  const result = [];
  for (const [value, count] of countFrequencies(arr)) {
    if (count > 1) result.push(value);
  }
  return result;
}

/*
 * (b) filter + indexOf / lastIndexOf — one-liner.
 *     Keep x if it's the first occurrence AND it appears again later.
 *     Pros: short. Cons: O(n^2); NaN never matches.
 */
function findDuplicatesFilter(arr) {
  return arr.filter((x, i) => arr.indexOf(x) === i && arr.lastIndexOf(x) !== i);
}

/*
 * (c) Sort and compare neighbours.
 *     Pros: O(1) extra space if you're allowed to mutate.
 *     Cons: O(n log n), loses original order, numeric comparator needed.
 */
function findDuplicatesSort(arr) {
  // Group by type first, so 1 and "1" never end up mixed between each other.
  const sorted = [...arr].sort((a, b) => {
    if (typeof a !== typeof b) return typeof a < typeof b ? -1 : 1;
    return a < b ? -1 : a > b ? 1 : 0;
  });
  const result = [];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] && result[result.length - 1] !== sorted[i]) {
      result.push(sorted[i]);
    }
  }
  return result;
}

/*
 * (d) Values in range 1..n — O(n) time, O(1) extra space (LeetCode 442).
 *     Use the array itself as a "seen" table: for value v, flip the sign of
 *     arr[v-1]. If it's already negative, v was seen before.
 *     Pros: no extra memory. Cons: mutates input; only for 1..n positives.
 */
function findDuplicatesInRange(nums) {
  const arr = [...nums]; // copy only so the demo does not mutate the caller
  const result = [];
  for (let i = 0; i < arr.length; i++) {
    const idx = Math.abs(arr[i]) - 1;
    if (arr[idx] < 0) result.push(idx + 1);
    else arr[idx] = -arr[idx];
  }
  return result;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Two Sets (Approach 2) — O(n), clean, handles 3+ occurrences. If asked
 *   for counts, switch to the frequency Map. If they add "values are 1..n
 *   and use O(1) space", show the sign-flipping trick.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Return each value with its count?
 *     A: Frequency Map -> Object.fromEntries([...freq].filter(([,c]) => c > 1)).
 * Q2: Return just "does the array contain any duplicate?" (boolean)?
 *     A: new Set(arr).size !== arr.length.
 * Q3: Duplicates within distance k (indexes i, j with |i-j| <= k)?
 *     A: Map value -> last index; check i - lastIndex <= k.
 * Q4: Find the duplicate in [1..n] with exactly one repeated number and
 *     without modifying the array, O(1) space?
 *     A: Floyd's cycle detection (tortoise & hare) treating values as pointers.
 * Q5: Duplicate objects by a key (e.g. users with the same email)?
 *     A: Same two-Set logic but on item.email.
 * Q6: Why use Map instead of a plain object for counting?
 *     A: Object keys become strings (1 and "1" collide); Map keeps any type.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Pushing a value every time it's seen again -> [2, 2] for three 2s.
 * 2. Counting with a plain object -> 1 and "1" merged into key "1".
 * 3. `freq[x]++` without initialisation -> NaN (undefined + 1).
 * 4. Using filter((x,i) => arr.indexOf(x) !== i) -> returns repeats, not
 *    unique duplicates ([1,1,1] -> [1,1]).
 * 5. Sorting with default sort for numbers -> string order (harmless for
 *    finding equal neighbours, but output order looks weird).
 */

// ==========================================================================
// 7. RUN & TEST   (node 08-find-duplicate-elements.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

// Different approaches legitimately produce different ORDERS, so we compare
// sorted results for the general cases, and check exact order separately.
const sortVals = (a) => [...a].sort((x, y) => String(x).localeCompare(String(y)));

const approaches = {
  findDuplicatesBrute,
  findDuplicatesOptimized,
  findDuplicatesMap,
  findDuplicatesFilter,
  findDuplicatesSort,
};

const cases = [
  [[1, 2, 3, 2, 4, 1, 2], [1, 2]],
  [["a", "b", "c"], []],
  [[5, 5, 5, 5], [5]],
  [[], []],
  [[1, "1", 1], [1]],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}(${JSON.stringify(input)})`, sortVals(fn(input)), sortVals(expected));
  }
}

check("findDuplicatesOptimized order = order of duplication", findDuplicatesOptimized([1, 2, 3, 2, 4, 1, 2]), [2, 1]);
check("findDuplicatesMap order = order of first appearance", findDuplicatesMap([1, 2, 3, 2, 4, 1, 2]), [1, 2]);
check("countFrequencies", Object.fromEntries(countFrequencies(["a", "b", "a"])), { a: 2, b: 1 });
check("findDuplicatesInRange([4,3,2,7,8,2,3,1])", findDuplicatesInRange([4, 3, 2, 7, 8, 2, 3, 1]), [2, 3]);
check("has any duplicate (Set size)", new Set([1, 2, 3, 1]).size !== 4, true);
