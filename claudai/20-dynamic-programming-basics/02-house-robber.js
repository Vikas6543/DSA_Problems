/**
 * ==========================================================================
 * Dynamic Programming | Q02: House Robber
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Houses along a street each hold some money, nums[i] >= 0. You cannot rob
 *    two ADJACENT houses (the alarm goes off). Return the maximum amount you
 *    can rob.
 *
 *    Examples:
 *      rob([1, 2, 3, 1])     -> 4    (houses 0 and 2: 1 + 3)
 *      rob([2, 7, 9, 3, 1])  -> 12   (houses 0, 2, 4: 2 + 9 + 1)
 *      rob([2, 1, 1, 2])     -> 4    (houses 0 and 3 — skipping TWO is allowed)
 *
 *    Constraints: 1 <= n <= 100, 0 <= nums[i] <= 400.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE A DP PROBLEM:
 *      "Maximum total" + a constraint between neighbouring picks ("no two
 *      adjacent") = classic "take it or skip it" DP. Greedy ideas like
 *      "take all even indexes" or "always take the biggest" fail
 *      ([2, 1, 1, 2] -> 4, but evens give 3).
 *
 *    THE 4 DP THINKING STEPS:
 *      1. STATE      — best(i) = max money from houses 0..i.
 *      2. CHOICE     — at house i: ROB it (then house i-1 is off-limits, so
 *                      add best(i-2)) or SKIP it (keep best(i-1)).
 *      3. RECURRENCE — best(i) = max(best(i-1), nums[i] + best(i-2))
 *                      ("maximum" -> take MAX over the choices).
 *      4. BASE CASE  — best(-1) = 0 (no houses), best(0) = nums[0].
 *
 *    - Understanding the question: Are values non-negative? Is the street a
 *      line or a circle (House Robber II)? Return the amount or the houses?
 *    - Identifying the expected output: a single number (max amount).
 *    - Thinking about a solution: try every subset (exponential) ->
 *      take/skip recursion (still exponential) -> memo/table O(n) -> two
 *      variables O(1) space.
 *    - Edge cases: one house, two houses, all zeros, best answer skips two
 *      houses in a row.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (plain recursion: rob or skip)
// ==========================================================================
/*
 * Logic: best(i) looks at house i and tries both choices recursively.
 *
 * Dry run: [2, 7, 9]
 *   best(2) = max(best(1), 9 + best(0))
 *   best(1) = max(best(0), 7 + best(-1)) = max(2, 7) = 7
 *   best(0) = 2
 *   best(2) = max(7, 9 + 2) = 11
 *   best(0) gets computed in multiple branches -> repeated work.
 *
 * Time: O(2^n) — two branches per house (like Fibonacci, ~1.6^n).
 * Space: O(n) — recursion depth.
 */
function robRecursive(nums) {
  const best = (i) => {
    if (i < 0) return 0;
    return Math.max(best(i - 1), nums[i] + best(i - 2));
  };
  return best(nums.length - 1);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (memoization, then tabulation)
// ==========================================================================
/*
 * Why improve: best(i) depends only on i, so there are just n distinct
 * subproblems, but the recursion revisits them exponentially often.
 *
 * 2A. MEMOIZATION (top-down): cache best(i) in an array.
 *     Time: O(n) — each i solved once. Space: O(n) — cache + call stack.
 */
function robMemo(nums) {
  const memo = new Array(nums.length).fill(-1); // -1 = not computed (answers are >= 0)
  const best = (i) => {
    if (i < 0) return 0;
    if (memo[i] !== -1) return memo[i];
    memo[i] = Math.max(best(i - 1), nums[i] + best(i - 2));
    return memo[i];
  };
  return best(nums.length - 1);
}

/*
 * 2B. TABULATION (bottom-up): dp[i + 1] = best using houses 0..i.
 *     We shift by one so dp[0] = 0 means "no houses" — removes the i - 2 < 0
 *     special case.
 *       dp[0] = 0
 *       dp[1] = nums[0]
 *       dp[i + 1] = max(dp[i], nums[i] + dp[i - 1])
 *
 *     Dry run: [2, 7, 9, 3, 1]
 *       | i (house)     | -  | 0 | 1 | 2  | 3  | 4  |
 *       | nums[i]       | -  | 2 | 7 | 9  | 3  | 1  |
 *       | dp index      | 0  | 1 | 2 | 3  | 4  | 5  |
 *       | dp value      | 0  | 2 | 7 | 11 | 11 | 12 |
 *       dp[3] = max(dp[2]=7, 9 + dp[1]=2 -> 11) = 11
 *       dp[4] = max(11, 3 + 7 = 10) = 11
 *       dp[5] = max(11, 1 + 11 = 12) = 12  -> answer 12
 *
 *     Time: O(n). Space: O(n).
 *
 * WHY it works: every optimal plan either uses the last house or doesn't;
 * both cases reduce to a smaller street whose best answer is already in the
 * table.
 */
function robTabulation(nums) {
  const n = nums.length;
  const dp = new Array(n + 1).fill(0);
  dp[1] = nums[0];
  for (let i = 1; i < n; i++) {
    dp[i + 1] = Math.max(dp[i], nums[i] + dp[i - 1]);
  }
  return dp[n];
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) SPACE-OPTIMISED — only the last two dp values are used.
 *     prev2 = best up to i-2, prev1 = best up to i-1. O(n) time, O(1) space.
 *     The answer interviewers expect at the end.
 *
 *     Dry run [1, 2, 3, 1]: (prev2, prev1) start (0, 0)
 *       x=1: cur = max(0, 1+0)=1 -> (0, 1)
 *       x=2: cur = max(1, 2+0)=2 -> (1, 2)
 *       x=3: cur = max(2, 3+1)=4 -> (2, 4)
 *       x=1: cur = max(4, 1+2)=4 -> (4, 4)   -> 4
 */
function robOptimal(nums) {
  let prev2 = 0;
  let prev1 = 0;
  for (const x of nums) {
    const cur = Math.max(prev1, x + prev2);
    prev2 = prev1;
    prev1 = cur;
  }
  return prev1;
}

/*
 * (b) "Rob / not-rob" two-state DP — track two values per house:
 *       robbed    = best if we rob THIS house
 *       notRobbed = best if we skip this house
 *     robbed' = notRobbed + x; notRobbed' = max(robbed, notRobbed).
 *     Pros: the state-machine style generalises to stock buy/sell problems.
 *     Cons: one more variable to reason about.
 */
function robTwoState(nums) {
  let robbed = 0;
  let notRobbed = 0;
  for (const x of nums) {
    const newRobbed = notRobbed + x;
    notRobbed = Math.max(robbed, notRobbed);
    robbed = newRobbed;
  }
  return Math.max(robbed, notRobbed);
}

/*
 * (c) Brute force over all subsets (bitmask) — O(2^n * n). Only useful to
 *     double-check answers for tiny inputs.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Say the recurrence max(skip, rob + best(i-2)), then code (a). It is
 *   five lines and O(1) space. If asked "which houses?", switch to the
 *   table version so you can walk backwards (see follow-up Q2).
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Houses in a CIRCLE (House Robber II) — first and last are neighbours.
 *     -> Answer = max(rob(nums without last), rob(nums without first)).
 *        Handle n = 1 separately.
 * Q2. Return WHICH houses were robbed? -> Build the dp table, then walk back
 *     from the end: if dp[i+1] !== dp[i], house i was robbed -> jump to i-2;
 *     otherwise go to i-1.
 * Q3. Houses on a binary TREE (House Robber III)? -> Post-order DFS returning
 *     [robThis, skipThis] for each node.
 * Q4. Delete and Earn (LeetCode 740)? -> Sum points per value into a bucket
 *     array, then run House Robber on it (picking value v forbids v-1, v+1).
 * Q5. Negative values allowed? -> The recurrence still works because you may
 *     skip; the base "0 = rob nothing" handles all-negative input.
 */
function robCircular(nums) {
  if (nums.length === 1) return nums[0];
  return Math.max(robOptimal(nums.slice(0, -1)), robOptimal(nums.slice(1)));
}

function robWithHouses(nums) {
  const n = nums.length;
  const dp = new Array(n + 1).fill(0);
  dp[1] = nums[0];
  for (let i = 1; i < n; i++) dp[i + 1] = Math.max(dp[i], nums[i] + dp[i - 1]);

  const houses = [];
  let i = n - 1;
  while (i >= 0) {
    if (dp[i + 1] !== dp[i]) {
      houses.push(i); // value changed -> house i was robbed
      i -= 2;
    } else {
      i -= 1;
    }
  }
  return { amount: dp[n], houses: houses.reverse() };
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Greedy "every other house": sum of evens vs sum of odds. Fails on
 *    [2, 1, 1, 2] (answer 4 = houses 0 and 3, but evens = 3, odds = 3).
 * 2. Recurrence max(best(i-1), nums[i] + best(i-1)) — robs adjacent houses.
 *    Robbing i must pair with best(i-2).
 * 3. Forgetting n = 1 in the table version (dp[1] = nums[0], loop skipped)
 *    or in the circular version (both slices are empty -> 0).
 * 4. Memo sentinel collision: using 0 as "not computed" when 0 is a real
 *    answer -> recomputes forever. Use -1 or undefined.
 * 5. Updating prev1 before saving it into prev2 in the two-variable version.
 * 6. Returning dp[n - 1] when the table is shifted by one — off by one.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const approaches = {
  recursive: robRecursive,
  memo: robMemo,
  tabulation: robTabulation,
  optimal: robOptimal,
  twoState: robTwoState,
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: [1,2,3,1]`, fn([1, 2, 3, 1]), 4);
  check(`${name}: [2,7,9,3,1]`, fn([2, 7, 9, 3, 1]), 12);
  check(`${name}: [2,1,1,2] skip two`, fn([2, 1, 1, 2]), 4);
  check(`${name}: single`, fn([5]), 5);
  check(`${name}: two houses`, fn([3, 8]), 8);
  check(`${name}: all zeros`, fn([0, 0, 0]), 0);
}

console.log('\n--- follow-ups ---');
check('circular [2,3,2]', robCircular([2, 3, 2]), 3);
check('circular [1,2,3,1]', robCircular([1, 2, 3, 1]), 4);
check('circular single', robCircular([7]), 7);
check('which houses [2,7,9,3,1]', robWithHouses([2, 7, 9, 3, 1]), { amount: 12, houses: [0, 2, 4] });
check('which houses [2,1,1,2]', robWithHouses([2, 1, 1, 2]), { amount: 4, houses: [0, 3] });
