/**
 * ==========================================================================
 * Arrays | Q12: Two Sum
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array of numbers `nums` and a number `target`, return the
 *    INDICES [i, j] (i < j) of the two numbers that add up to target.
 *    You may not use the same element twice. Return [] if no pair exists.
 *
 *    Examples:
 *      nums = [2, 7, 11, 15], target = 9  -> [0, 1]   (2 + 7)
 *      nums = [3, 2, 4],      target = 6  -> [1, 2]   (2 + 4, NOT 3 + 3)
 *      nums = [3, 3],         target = 6  -> [0, 1]
 *
 *    Constraints: unsorted, may contain negatives and duplicates. Aim for O(n).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: ASK: indices or values? Exactly one
 *      solution or possibly none / many? Is the array sorted? Can I use the
 *      same element twice? (No.)
 *    - Identifying the expected output: [i, j] — two indices.
 *    - Thinking about a solution: try every pair -> O(n^2). Key insight: for
 *      each number x, I'm really looking for its "complement" target - x.
 *      If I remember the numbers I've already seen (value -> index) in a Map,
 *      I can check for the complement in O(1).
 *    - Edge cases to consider: no solution, duplicates ([3,3]), negative
 *      numbers, zero target, the same element must not pair with itself
 *      ([3,2,4], 6 must not return [0,0]), array of length < 2.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (check every pair)
// ==========================================================================
/*
 * Logic: two nested loops; j starts at i + 1 so we never use the same
 * element twice and never check a pair twice.
 *
 * Dry run on [3, 2, 4], target 6:
 *   | i | j | nums[i]+nums[j] | match? |
 *   |---|---|-----------------|--------|
 *   | 0 | 1 | 3 + 2 = 5       | no     |
 *   | 0 | 2 | 3 + 4 = 7       | no     |
 *   | 1 | 2 | 2 + 4 = 6       | YES -> [1, 2]
 *
 * Time complexity: O(n^2) — about n*(n-1)/2 pairs; 10x input -> ~100x work.
 * Space complexity: O(1).
 */
function twoSumBrute(nums, target) {
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      if (nums[i] + nums[j] === target) return [i, j];
    }
  }
  return [];
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (hash map, one pass)
// ==========================================================================
/*
 * Why improve: the inner loop is just searching for `target - nums[i]`.
 * Searching is what hash maps are for.
 *
 * Logic: walk the array once. For each number x at index i:
 *   - need = target - x
 *   - if `need` is already in the map -> answer is [map.get(need), i]
 *   - otherwise store x -> i and continue
 * We check BEFORE inserting, so an element never pairs with itself.
 *
 * Dry run on [2, 7, 11, 15], target 9:
 *   | i | x  | need | map before    | found? |
 *   |---|----|------|---------------|--------|
 *   | 0 | 2  | 7    | {}            | no -> store 2:0 |
 *   | 1 | 7  | 2    | {2:0}         | YES -> [0, 1]   |
 *
 * Dry run on [3, 3], target 6:
 *   i=0: need 3, map {} -> store 3:0
 *   i=1: need 3, map {3:0} -> [0, 1]
 *
 * Time complexity: O(n) — one pass, O(1) average Map operations.
 * Space complexity: O(n) — the map may hold every element.
 *
 * WHY it works: for the correct pair (i, j) with i < j, when we reach j,
 * nums[i] is already in the map, so we find it. We trade memory for speed.
 */
function twoSumOptimized(nums, target) {
  const seen = new Map(); // value -> index
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return [];
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Plain object instead of Map.
 *     Pros: works in old code. Cons: keys become strings; `need in obj`
 *     could hit inherited keys like "constructor" only for strings — numbers
 *     are fine, but `if (obj[need])` is a BUG when the stored index is 0!
 */
function twoSumObject(nums, target) {
  const seen = {};
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen[need] !== undefined) return [seen[need], i];
    seen[nums[i]] = i;
  }
  return [];
}

/*
 * (b) Sort + two pointers (keeping original indices).
 *     Sort pairs [value, index] by value; left at start, right at end.
 *     sum too small -> left++, too big -> right--.
 *     Pros: O(1) extra space if you only need VALUES and may sort in place.
 *     Cons: O(n log n); need to carry original indices.
 *     If the input is ALREADY sorted (LeetCode 167), this is O(n) and O(1).
 */
function twoSumTwoPointers(nums, target) {
  const pairs = nums.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  let left = 0;
  let right = pairs.length - 1;
  while (left < right) {
    const sum = pairs[left][0] + pairs[right][0];
    if (sum === target) {
      const a = pairs[left][1];
      const b = pairs[right][1];
      return a < b ? [a, b] : [b, a];
    }
    if (sum < target) left++;
    else right--;
  }
  return [];
}

/*
 * (c) Return ALL unique value pairs (common follow-up).
 *     Uses a Set of seen values and a Set of already-reported pairs.
 */
function twoSumAllPairs(nums, target) {
  const seen = new Set();
  const used = new Set();
  const result = [];
  for (const x of nums) {
    const need = target - x;
    if (seen.has(need)) {
      const key = Math.min(x, need) + "," + Math.max(x, need);
      if (!used.has(key)) {
        used.add(key);
        result.push([Math.min(x, need), Math.max(x, need)]);
      }
    }
    seen.add(x);
  }
  return result;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Say the brute force in one sentence (O(n^2)), then code the one-pass
 *   Map (Approach 2). Explain "complement" and "check before insert".
 *   If they say "the array is sorted" -> two pointers with O(1) space.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: The array is sorted — can you use O(1) space?
 *     A: Two pointers from both ends.
 * Q2: Return all pairs, not just one?
 *     A: twoSumAllPairs (dedupe with a Set of keys).
 * Q3: Three Sum (triplets summing to 0)?
 *     A: Sort, fix one element, two pointers on the rest -> O(n^2).
 * Q4: Count pairs with a given sum?
 *     A: Map value -> count; for each x add count(target - x) then count x.
 * Q5: Why check the map BEFORE inserting the current number?
 *     A: So x doesn't pair with itself when target = 2x ([3,2,4], 6).
 * Q6: Pair with a given DIFFERENCE?
 *     A: Same map idea: look for x + k and x - k.
 * Q7: What's the Map's worst case?
 *     A: Hash collisions can degrade to O(n) per op in theory; in practice O(1).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Inserting first, then checking -> [3,2,4], 6 returns [0,0].
 * 2. `if (seen[need])` with an object -> index 0 is falsy, the pair is missed.
 * 3. Returning values instead of indices (read the question!).
 * 4. Sorting the original array and returning indices of the SORTED array.
 * 5. Inner loop starting at j = 0 -> uses the same element twice and
 *    checks each pair twice.
 * 6. Not handling "no solution" (function returns undefined).
 */

// ==========================================================================
// 7. RUN & TEST   (node 12-two-sum.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const approaches = { twoSumBrute, twoSumOptimized, twoSumObject, twoSumTwoPointers };

const cases = [
  [[2, 7, 11, 15], 9, [0, 1]],
  [[3, 2, 4], 6, [1, 2]],
  [[3, 3], 6, [0, 1]],
  [[-3, 4, 3, 90], 0, [0, 2]],
  [[1, 2, 3], 100, []],
  [[5], 5, []],
  [[0, 4, 3, 0], 0, [0, 3]],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [nums, target, expected] of cases) {
    check(`${name}(${JSON.stringify(nums)}, ${target})`, fn(nums, target), expected);
  }
}

check("twoSumAllPairs([1,5,7,-1,5], 6)", twoSumAllPairs([1, 5, 7, -1, 5], 6), [[1, 5], [-1, 7]]);
check("twoSumAllPairs([3,3,3], 6)", twoSumAllPairs([3, 3, 3], 6), [[3, 3]]);
