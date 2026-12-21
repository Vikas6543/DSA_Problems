/**
 * ==========================================================================
 * Recursion | Q03: Generate All Subsets (Power Set)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array of DISTINCT numbers, return all possible subsets
 *    (the power set). The order of subsets does not matter, but no
 *    duplicate subsets. (LeetCode 78 "Subsets")
 *
 *    Examples:
 *      [1, 2, 3] -> [[], [1], [2], [3], [1,2], [1,3], [2,3], [1,2,3]]   (8 = 2^3)
 *      [0]       -> [[], [0]]
 *      []        -> [[]]                     (the empty set has one subset)
 *
 *    Constraints: 0 <= nums.length <= 10 (so 2^10 = 1024 subsets max).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "Are elements distinct?" (if not, see
 *      follow-up), "Does output order matter?", "Should I include the
 *      empty set?" (yes).
 *
 *    - Identifying the expected output: array of arrays; exactly 2^n
 *      of them. Knowing the COUNT up front is a great sanity check.
 *
 *    - Thinking about a solution: For each element you make ONE decision:
 *      take it or leave it. n elements -> 2 * 2 * ... * 2 = 2^n choices.
 *      That "decision per element" is a recursion tree:
 *
 *                                []
 *                 take 1 /            \ skip 1
 *                  [1]                   []
 *          take2 /     \ skip2    take2 /    \ skip2
 *           [1,2]      [1]        [2]          []
 *          /    \     /   \      /   \       /    \
 *     [1,2,3] [1,2] [1,3] [1]  [2,3] [2]   [3]    []      <- 8 leaves = answer
 *
 *    - Edge cases to consider: empty array, single element, negative
 *      numbers, duplicates (variant), large n (2^n explodes: n=20 -> 1M).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (iterative "cascading")
// ==========================================================================
/*
 * Logic: Start with [[]]. For each number, take every subset we already
 * have and make a copy with the number added. The list doubles each time.
 *
 * Dry run on [1, 2, 3]:
 *   | step   | result                                               |
 *   | start  | [[]]                                                 |
 *   | add 1  | [[], [1]]                                            |
 *   | add 2  | [[], [1], [2], [1,2]]                                |
 *   | add 3  | [[], [1], [2], [1,2], [3], [1,3], [2,3], [1,2,3]]    |
 *
 * Time: O(n * 2^n) — there are 2^n subsets and copying each costs up to n.
 * Space: O(n * 2^n) for the output (unavoidable — the answer IS that big).
 *
 * This is called "brute force" because it simply builds everything; for
 * this problem every approach is O(n * 2^n), since the output itself is
 * that size. The approaches differ in style, not complexity.
 */
function subsetsIterative(nums) {
  const result = [[]];
  for (const num of nums) {
    const size = result.length; // freeze size: we are adding to result
    for (let i = 0; i < size; i++) {
      result.push([...result[i], num]);
    }
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (recursion: include / exclude)
// ==========================================================================
/*
 * This is the approach interviewers want, because the same
 * "choose / don't choose" pattern solves combination sum, knapsack,
 * target sum, partition problems, etc.
 *
 * Logic: helper(index, current)
 *   - Base case: index === nums.length -> we decided for every element,
 *     so `current` is one complete subset. Save a COPY.
 *   - Choice 1 (include): push nums[index], recurse on index + 1, then
 *     POP to undo (this is "backtracking").
 *   - Choice 2 (exclude): recurse on index + 1 without it.
 *
 * Why copy ([...current])? `current` is one shared array that we keep
 * mutating. If we pushed the reference, every saved subset would end up
 * empty at the end.
 *
 * Dry run on [1, 2] (inc = include, exc = exclude):
 *   helper(0, [])
 *     inc 1 -> helper(1, [1])
 *        inc 2 -> helper(2, [1,2]) SAVE [1,2]; pop -> [1]
 *        exc 2 -> helper(2, [1])   SAVE [1]
 *     pop -> []
 *     exc 1 -> helper(1, [])
 *        inc 2 -> helper(2, [2])   SAVE [2]; pop -> []
 *        exc 2 -> helper(2, [])    SAVE []
 *   result = [[1,2], [1], [2], []]
 *
 * Time: O(n * 2^n) — 2^n leaves, each copy costs O(n).
 * Space: O(n) extra for recursion depth + `current` (excluding output).
 *
 * WHY it works: every subset corresponds to exactly one path of n yes/no
 * decisions, and the recursion explores every path exactly once.
 */
function subsetsRecursive(nums) {
  const result = [];
  const current = [];

  function helper(index) {
    if (index === nums.length) {
      result.push([...current]); // save a COPY
      return;
    }
    current.push(nums[index]); // include
    helper(index + 1);
    current.pop(); // undo (backtrack)
    helper(index + 1); // exclude
  }

  helper(0);
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Bitmask — count from 0 to 2^n - 1. Each number's binary digits tell
 *    you which elements to take.
 *      nums = [a, b, c]
 *      mask 000 -> []      mask 101 -> [a, c]
 *      mask 011 -> [a, b]  mask 111 -> [a, b, c]
 *    Bit i is set if (mask >> i) & 1 === 1.
 *    Pros: no recursion, very compact, easy to explain once you know bits.
 *    Cons: only works for n < 31 with 32-bit bitwise ops (fine: 2^31
 *    subsets would never fit in memory anyway).
 *
 * B) Backtracking "for-loop" template — at every node, record current,
 *    then try adding each later element. Produces subsets in
 *    lexicographic-like order: [], [1], [1,2], [1,2,3], [1,3], [2], ...
 *    Pros: this is the template that extends to combinations, combination
 *    sum, and subsets WITH duplicates (skip equal neighbours).
 *
 * C) Functional reduce version of approach 1:
 *      nums.reduce((acc, n) => acc.concat(acc.map(s => [...s, n])), [[]])
 *    Pros: one line. Cons: allocates extra arrays.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: the include/exclude recursion. Draw the
 * tree, explain base case + backtrack. Mention bitmask as a neat iterative
 * alternative and the cascading approach as the "no recursion" version.
 */
function subsetsBitmask(nums) {
  const n = nums.length;
  const total = 1 << n; // 2^n
  const result = [];
  for (let mask = 0; mask < total; mask++) {
    const subset = [];
    for (let i = 0; i < n; i++) {
      if ((mask >> i) & 1) subset.push(nums[i]);
    }
    result.push(subset);
  }
  return result;
}

function subsetsBacktrack(nums) {
  const result = [];
  const current = [];
  function backtrack(start) {
    result.push([...current]); // every node is a valid subset
    for (let i = start; i < nums.length; i++) {
      current.push(nums[i]);
      backtrack(i + 1);
      current.pop();
    }
  }
  backtrack(0);
  return result;
}

const subsetsReduce = (nums) => nums.reduce((acc, n) => acc.concat(acc.map((s) => [...s, n])), [[]]);

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. What if the input has duplicates, e.g. [1, 2, 2]? (LeetCode 90)
 *    -> Sort first, then in the for-loop backtrack skip nums[i] if
 *       i > start && nums[i] === nums[i - 1]. See subsetsWithDup below.
 *
 * 2. Only subsets of size k (combinations)?
 *    -> Same backtrack; save only when current.length === k, and stop
 *       going deeper once it reaches k.
 *
 * 3. How many subsets for n = 20? Is that OK?
 *    -> 2^20 ≈ 1 million subsets — OK-ish; n = 30 is a billion — not OK.
 *
 * 4. Can you generate subsets lazily (without storing all)?
 *    -> Use a generator function* and `yield` each subset.
 *
 * 5. Subsets of a string ("abc")?
 *    -> Same algorithm on characters; join each subset (these are called
 *       "subsequences").
 *
 * 6. Count subsets that sum to a target?
 *    -> Include/exclude recursion returning counts; memoize on
 *       (index, remaining) -> this becomes a DP problem.
 */
function subsetsWithDup(nums) {
  const sorted = [...nums].sort((a, b) => a - b);
  const result = [];
  const current = [];
  function backtrack(start) {
    result.push([...current]);
    for (let i = start; i < sorted.length; i++) {
      if (i > start && sorted[i] === sorted[i - 1]) continue; // skip duplicate branch
      current.push(sorted[i]);
      backtrack(i + 1);
      current.pop();
    }
  }
  backtrack(0);
  return result;
}

function* subsetsGenerator(nums, index = 0, current = []) {
  if (index === nums.length) {
    yield [...current];
    return;
  }
  current.push(nums[index]);
  yield* subsetsGenerator(nums, index + 1, current);
  current.pop();
  yield* subsetsGenerator(nums, index + 1, current);
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Pushing the reference instead of a copy:
 *      result.push(current);   // all entries become [] after backtracking
 *
 * 2. Forgetting to pop (undo) after the include branch — the exclude branch
 *    then still contains the element and you get wrong subsets.
 *
 * 3. Iterating over `result` while pushing to it without freezing length:
 *      for (let i = 0; i < result.length; i++) result.push(...)  // infinite loop
 *
 * 4. Forgetting the empty subset [] (expected 2^n subsets, not 2^n - 1).
 *
 * 5. For duplicates: de-duplicating with a Set of JSON strings at the end —
 *    works, but wastes time generating duplicates; sort + skip is cleaner.
 *
 * 6. Claiming O(2^n) time — copying each subset adds a factor of n.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

// Order differs between approaches, so normalise: sort each subset, then sort the list.
function normalise(subsets) {
  return subsets
    .map((s) => [...s].sort((a, b) => a - b))
    .sort((a, b) => a.length - b.length || JSON.stringify(a).localeCompare(JSON.stringify(b)));
}

const expected123 = [[], [1], [2], [3], [1, 2], [1, 3], [2, 3], [1, 2, 3]];
const fns = {
  subsetsIterative,
  subsetsRecursive,
  subsetsBitmask,
  subsetsBacktrack,
  subsetsReduce,
  subsetsGenerator: (nums) => [...subsetsGenerator(nums)],
};
for (const [name, fn] of Object.entries(fns)) {
  check(`${name}([1,2,3])`, normalise(fn([1, 2, 3])), normalise(expected123));
  check(`${name}([])`, fn([]), [[]]);
  check(`${name}([0])`, normalise(fn([0])), [[], [0]]);
  check(`${name} count for n=10 is 1024`, fn([...Array(10).keys()]).length, 1024);
}

console.log('--- raw order of each approach on [1,2,3] ---');
console.log('iterative :', JSON.stringify(subsetsIterative([1, 2, 3])));
console.log('recursive :', JSON.stringify(subsetsRecursive([1, 2, 3])));
console.log('bitmask   :', JSON.stringify(subsetsBitmask([1, 2, 3])));
console.log('backtrack :', JSON.stringify(subsetsBacktrack([1, 2, 3])));

console.log('--- duplicates variant ---');
check('subsetsWithDup([1,2,2])', normalise(subsetsWithDup([1, 2, 2])), normalise([[], [1], [2], [1, 2], [2, 2], [1, 2, 2]]));
