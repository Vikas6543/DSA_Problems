/**
 * ==========================================================================
 * Recursion | Q04: Permutations of a String or Array (with duplicates variant)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array of distinct numbers (or a string of distinct chars),
 *    return ALL possible orderings (permutations). (LeetCode 46)
 *    Variant: input may contain duplicates — return only UNIQUE
 *    permutations. (LeetCode 47)
 *
 *    Examples:
 *      [1, 2, 3] -> [[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]]   (3! = 6)
 *      "ab"      -> ["ab", "ba"]
 *      [1, 1, 2] -> [[1,1,2],[1,2,1],[2,1,1]]    (unique only: 3!/2! = 3)
 *
 *    Constraints: 1 <= n <= 8 (8! = 40,320 permutations).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "Array or string?", "Can there be
 *      duplicates?", "Does output order matter?", "Return or print?"
 *
 *    - Identifying the expected output: n! arrays (or strings), each of
 *      length n. Subsets ask "take or skip?" (2^n); permutations ask
 *      "WHICH element goes in this position?" (n * (n-1) * ... * 1 = n!).
 *
 *    - Thinking about a solution: Fill positions left to right.
 *      Position 0: try every element. Position 1: try every element NOT
 *      used yet. ... When all positions are filled, save.
 *
 *                         []
 *            1 /          2 |          \ 3
 *            [1]          [2]           [3]
 *          2/  \3       1/  \3        1/  \2
 *       [1,2] [1,3]  [2,1] [2,3]   [3,1] [3,2]
 *         |     |      |     |       |     |
 *     [1,2,3][1,3,2][2,1,3][2,3,1][3,1,2][3,2,1]
 *
 *    - Edge cases to consider: single element, empty input (one empty
 *      permutation), duplicates, string vs array input, large n (n! grows
 *      insanely fast: 10! = 3.6M, 12! = 479M).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE ("pick one, permute the rest" with slicing)
// ==========================================================================
/*
 * Logic: permutations(arr) =
 *   for each index i: take arr[i] as the FIRST element, and prepend it to
 *   every permutation of the remaining elements (arr without i).
 *   Base case: array of length 0 or 1 has exactly one permutation (itself).
 *
 * Dry run on [1, 2, 3]:
 *   i=0: first=1, rest=[2,3] -> perms(rest) = [2,3],[3,2] -> [1,2,3],[1,3,2]
 *   i=1: first=2, rest=[1,3] -> [1,3],[3,1]               -> [2,1,3],[2,3,1]
 *   i=2: first=3, rest=[1,2] -> [1,2],[2,1]               -> [3,1,2],[3,2,1]
 *
 * Time: O(n * n!) — n! results, each takes O(n) to build. This version
 * also creates many temporary arrays (slices, spreads), so the constant
 * factor is large.
 * Space: O(n * n!) for the output plus temporary arrays at every level.
 *
 * Pros: very readable, mirrors the math definition. Cons: lots of copying.
 */
function permuteBrute(arr) {
  if (arr.length <= 1) return [[...arr]];
  const result = [];
  for (let i = 0; i < arr.length; i++) {
    const first = arr[i];
    const rest = [...arr.slice(0, i), ...arr.slice(i + 1)];
    for (const perm of permuteBrute(rest)) {
      result.push([first, ...perm]);
    }
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (backtracking with a `used` array)
// ==========================================================================
/*
 * Why improve: approach 1 allocates new arrays at every level. Backtracking
 * uses ONE `current` array and ONE `used` boolean array, and only copies
 * when a full permutation is ready.
 *
 * Logic: backtrack()
 *   - Base case: current.length === n -> save a copy.
 *   - Otherwise, for each i not used yet:
 *       choose   : used[i] = true; current.push(nums[i])
 *       explore  : backtrack()
 *       un-choose: current.pop(); used[i] = false
 *   "Choose -> explore -> un-choose" is THE backtracking template.
 *
 * Dry run on [1, 2] :
 *   current=[]       try 1 -> current=[1], used=[T,F]
 *     current=[1]    try 2 -> current=[1,2] SAVE; undo -> [1]
 *   undo -> current=[], used=[F,F]
 *   try 2 -> current=[2], used=[F,T]
 *     try 1 -> current=[2,1] SAVE; undo
 *   result = [[1,2],[2,1]]
 *
 * Time: O(n * n!) — still n! leaves (unavoidable), each copy O(n), and the
 * inner loop is O(n) per node. Space: O(n) extra (depth + used + current),
 * not counting the output.
 *
 * WHY it works: `used` guarantees every element appears exactly once per
 * permutation; trying every unused element at every position generates
 * every ordering exactly once.
 */
function permuteBacktrack(nums) {
  const result = [];
  const current = [];
  const used = new Array(nums.length).fill(false);

  function backtrack() {
    if (current.length === nums.length) {
      result.push([...current]);
      return;
    }
    for (let i = 0; i < nums.length; i++) {
      if (used[i]) continue;
      used[i] = true; // choose
      current.push(nums[i]);
      backtrack(); // explore
      current.pop(); // un-choose
      used[i] = false;
    }
  }

  backtrack();
  return result;
}

// Strings: split into chars, permute, join back.
function permuteString(str) {
  return permuteBacktrack([...str]).map((chars) => chars.join(''));
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS (+ DUPLICATES VARIANT)
// ==========================================================================
/*
 * A) In-place swapping — no `used` array. At position `start`, swap each
 *    element i (i >= start) into position `start`, recurse on start + 1,
 *    then swap back.
 *    Pros: O(1) extra besides recursion; classic C/Java solution.
 *    Cons: output order is not lexicographic; mutating input during the
 *    algorithm (we work on a copy).
 *
 * B) DUPLICATES (LeetCode 47) — sort first, then in the backtracking loop:
 *      if (i > 0 && nums[i] === nums[i-1] && !used[i-1]) continue;
 *    Meaning: among equal values, only use them in left-to-right order.
 *    If the previous identical value is NOT used, picking this one now
 *    would create the same branch again -> skip.
 *
 *    Dry run [1, 1', 2] at position 0:
 *      try 1  -> allowed
 *      try 1' -> previous 1 is not used -> SKIP (would duplicate the 1 branch)
 *      try 2  -> allowed
 *    Result: [1,1,2], [1,2,1], [2,1,1]
 *
 * C) Duplicates via Set of keys — generate all and dedupe with
 *    `new Set(perms.map(p => p.join(',')))`. Easy but wastes time making
 *    duplicates (n! instead of n!/k!). Fine as a first answer, then improve.
 *
 * D) Count-map backtracking for duplicates: build a Map value -> count;
 *    at each position loop over DISTINCT values with count > 0. Avoids
 *    sorting tricks entirely and is easy to reason about.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: backtracking with `used` (approach 2).
 * For duplicates, sort + skip rule (B) — and explain the `!used[i-1]` part
 * clearly, it is what interviewers probe.
 */
function permuteSwap(nums) {
  const arr = [...nums];
  const result = [];
  function helper(start) {
    if (start === arr.length) {
      result.push([...arr]);
      return;
    }
    for (let i = start; i < arr.length; i++) {
      [arr[start], arr[i]] = [arr[i], arr[start]]; // put arr[i] at position start
      helper(start + 1);
      [arr[start], arr[i]] = [arr[i], arr[start]]; // swap back
    }
  }
  helper(0);
  return result;
}

function permuteUnique(nums) {
  const sorted = [...nums].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const result = [];
  const current = [];
  const used = new Array(sorted.length).fill(false);
  function backtrack() {
    if (current.length === sorted.length) {
      result.push([...current]);
      return;
    }
    for (let i = 0; i < sorted.length; i++) {
      if (used[i]) continue;
      if (i > 0 && sorted[i] === sorted[i - 1] && !used[i - 1]) continue; // skip duplicate branch
      used[i] = true;
      current.push(sorted[i]);
      backtrack();
      current.pop();
      used[i] = false;
    }
  }
  backtrack();
  return result;
}

function permuteUniqueSet(nums) {
  const seen = new Set();
  const result = [];
  for (const p of permuteBacktrack(nums)) {
    const key = JSON.stringify(p);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(p);
    }
  }
  return result;
}

function permuteUniqueCountMap(nums) {
  const counts = new Map();
  for (const x of nums) counts.set(x, (counts.get(x) || 0) + 1);
  const result = [];
  const current = [];
  function backtrack() {
    if (current.length === nums.length) {
      result.push([...current]);
      return;
    }
    for (const [value, count] of counts) {
      if (count === 0) continue;
      counts.set(value, count - 1);
      current.push(value);
      backtrack();
      current.pop();
      counts.set(value, count);
    }
  }
  backtrack();
  return result;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. How many permutations of "aabb"?  -> 4! / (2! * 2!) = 6.
 *
 * 2. Next lexicographic permutation (LeetCode 31) without generating all?
 *    -> From the right find first i with a[i] < a[i+1]; swap a[i] with the
 *       rightmost element greater than it; reverse the suffix after i. O(n).
 *
 * 3. k-th permutation (LeetCode 60)?
 *    -> Use factorials to pick each digit directly: O(n^2), no generation.
 *
 * 4. Check if string s2 contains a permutation of s1?
 *    -> Do NOT generate permutations; use a sliding window with char counts.
 *       Recognising this saves you from an n! answer.
 *
 * 5. Why is the time O(n * n!) and not O(n!)?
 *    -> There are n! leaves and copying each result is O(n).
 *
 * 6. Can you do it iteratively?
 *    -> Yes: start with [[]]; for each element insert it into every position
 *       of every existing permutation (see permuteInsertIterative).
 */
function permuteInsertIterative(nums) {
  let perms = [[]];
  for (const num of nums) {
    const next = [];
    for (const p of perms) {
      for (let pos = 0; pos <= p.length; pos++) {
        next.push([...p.slice(0, pos), num, ...p.slice(pos)]);
      }
    }
    perms = next;
  }
  return perms;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Saving `current` by reference: result.push(current) -> all empty arrays.
 *
 * 2. Forgetting to reset used[i] = false after recursion -> missing results.
 *
 * 3. Duplicate skip without sorting first — the `nums[i] === nums[i-1]`
 *    check only works when equal values are adjacent.
 *
 * 4. Using `used[i-1]` instead of `!used[i-1]` — both actually produce
 *    unique results, but `!used[i-1]` prunes much earlier; mixing them up
 *    and not being able to explain it is a red flag.
 *
 * 5. Sorting numbers with default .sort() — [10, 2, 1].sort() gives
 *    [1, 10, 2] (string order). Duplicates still end up adjacent, but
 *    output order is surprising. Use a comparator.
 *
 * 6. Generating permutations when the real problem only needs counts or a
 *    check (anagram / sliding window) — n! blows up at n ≈ 11.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}
const sortPerms = (perms) => perms.map((p) => JSON.stringify(p)).sort();

const expected123 = [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]];
const allFns = { permuteBrute, permuteBacktrack, permuteSwap, permuteInsertIterative };
for (const [name, fn] of Object.entries(allFns)) {
  check(`${name}([1,2,3])`, sortPerms(fn([1, 2, 3])), sortPerms(expected123));
  check(`${name}([7])`, fn([7]), [[7]]);
  check(`${name}([]) -> [[]]`, fn([]), [[]]);
  check(`${name} 5 elements -> 120`, fn([1, 2, 3, 4, 5]).length, 120);
}
check('permuteBacktrack order is lexicographic', permuteBacktrack([1, 2, 3]), expected123);

console.log('--- strings ---');
check('permuteString("ab")', permuteString('ab'), ['ab', 'ba']);
check('permuteString("abc") count', permuteString('abc').length, 6);

console.log('--- duplicates ---');
const uniqFns = { permuteUnique, permuteUniqueSet, permuteUniqueCountMap };
for (const [name, fn] of Object.entries(uniqFns)) {
  check(`${name}([1,1,2])`, sortPerms(fn([1, 1, 2])), sortPerms([[1, 1, 2], [1, 2, 1], [2, 1, 1]]));
  check(`${name}("aabb") count = 6`, fn([...'aabb']).length, 6);
  check(`${name}([2,2,2]) count = 1`, fn([2, 2, 2]).length, 1);
}
