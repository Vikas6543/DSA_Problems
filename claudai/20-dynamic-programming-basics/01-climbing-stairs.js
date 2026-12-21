/**
 * ==========================================================================
 * Dynamic Programming | Q01: Climbing Stairs
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    You are climbing a staircase with n steps. Each move you can climb
 *    either 1 or 2 steps. In how many DISTINCT ways can you reach the top?
 *
 *    Examples:
 *      climbStairs(2) -> 2    (1+1, 2)
 *      climbStairs(3) -> 3    (1+1+1, 1+2, 2+1)
 *      climbStairs(5) -> 8
 *
 *    Constraints: 1 <= n <= 45 (the answer fits in a normal JS number).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE A DP PROBLEM:
 *      Signals: "how many WAYS", "minimum / maximum cost", "can you reach",
 *      "longest / shortest ..." AND the problem can be broken into smaller
 *      versions of itself whose answers get REUSED (overlapping
 *      subproblems). If a plain recursive solution calls f(same input) many
 *      times, memoising it is DP.
 *
 *    THE 4 DP THINKING STEPS (use them on every DP problem in this folder):
 *      1. STATE      — what does one subproblem look like?
 *                      ways(i) = number of ways to reach step i.
 *      2. CHOICE     — what is the LAST decision made to get there?
 *                      The last move was either a 1-step (from i-1) or a
 *                      2-step (from i-2).
 *      3. RECURRENCE — combine the choices:
 *                      ways(i) = ways(i - 1) + ways(i - 2)
 *                      ("how many ways" -> ADD the choices together).
 *      4. BASE CASE  — the smallest answers you know without thinking:
 *                      ways(0) = 1 (standing at the bottom = one way: do
 *                      nothing), ways(1) = 1.
 *      Then implement in this order: recursion -> memoization (top-down) ->
 *      tabulation (bottom-up) -> space-optimised.
 *
 *    - Understanding the question: Only 1 or 2 steps? (Follow-up: any set of
 *      steps.) Does order matter? (Yes: 1+2 and 2+1 are different.) n = 0?
 *    - Identifying the expected output: a single number.
 *    - Thinking about a solution: recursion is obvious but exponential;
 *      noticing it's Fibonacci makes O(n) time / O(1) space easy.
 *    - Edge cases: n = 1, n = 2, n = 0 (define as 1), large n (45) —
 *      plain recursion will be painfully slow there.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (plain recursion)
// ==========================================================================
/*
 * Logic: translate the recurrence directly into code.
 *   ways(n) = ways(n - 1) + ways(n - 2), with ways(0) = ways(1) = 1.
 *
 * Dry run: the recursion tree for n = 4
 *                       ways(4)
 *                 /                \
 *            ways(3)              ways(2)
 *           /       \             /     \
 *       ways(2)   ways(1)=1   ways(1)  ways(0)
 *       /    \                  =1       =1
 *   ways(1) ways(0)
 *     =1      =1
 *   ways(2) = 2, ways(3) = 3, ways(4) = 5.
 *   Notice ways(2) is computed TWICE — that repetition grows exponentially.
 *
 * Time: O(2^n) — each call makes two more calls; add one step and the work
 *   roughly doubles (more precisely ~1.6^n). n = 45 takes seconds.
 * Space: O(n) — the deepest chain of recursive calls on the call stack.
 */
function climbStairsRecursive(n) {
  if (n <= 1) return 1;
  return climbStairsRecursive(n - 1) + climbStairsRecursive(n - 2);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (memoization, then tabulation)
// ==========================================================================
/*
 * Why approach 1 can be improved: the same subproblem (ways(2), ways(3)...)
 * is solved again and again. There are only n + 1 different subproblems, so
 * if we solve each ONCE and remember it, the work becomes linear.
 *
 * 2A. MEMOIZATION (top-down): same recursion + a cache (Map or array).
 *     Before computing ways(i), check the cache; after computing, store it.
 *
 *     Dry run n = 4: ways(4) -> ways(3) -> ways(2) -> ways(1)=1, ways(0)=1,
 *     store memo[2]=2; back in ways(3): ways(1)=1 -> memo[3]=3; back in
 *     ways(4): ways(2) is a CACHE HIT (2) -> memo[4]=5. Each i computed once.
 *
 *     Time: O(n) — n + 1 states, O(1) work each. Space: O(n) — cache + stack.
 */
function climbStairsMemo(n, memo = new Map()) {
  if (n <= 1) return 1;
  if (memo.has(n)) return memo.get(n);
  const result = climbStairsMemo(n - 1, memo) + climbStairsMemo(n - 2, memo);
  memo.set(n, result);
  return result;
}

/*
 * 2B. TABULATION (bottom-up): fill a table dp[0..n] from the base cases up.
 *     dp[i] = dp[i - 1] + dp[i - 2]. No recursion -> no stack overflow risk.
 *
 *     Dry run n = 5:
 *       | i     | 0 | 1 | 2 | 3 | 4 | 5 |
 *       | dp[i] | 1 | 1 | 2 | 3 | 5 | 8 |
 *
 *     Time: O(n). Space: O(n) for the table.
 *
 * WHY it works: dp[i] only depends on SMALLER indexes, so filling left to
 * right guarantees they are ready when we need them.
 */
function climbStairsTabulation(n) {
  const dp = new Array(n + 1).fill(0);
  dp[0] = 1;
  if (n >= 1) dp[1] = 1;
  for (let i = 2; i <= n; i++) {
    dp[i] = dp[i - 1] + dp[i - 2];
  }
  return dp[n];
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) SPACE-OPTIMISED — dp[i] only needs the previous TWO values, so keep
 *     two variables instead of a whole array. O(n) time, O(1) space.
 *     This is the answer interviewers want at the end.
 *
 *     Dry run n = 5: (prev2, prev1) = (1, 1)
 *       i=2: cur 2 -> (1, 2)   i=3: cur 3 -> (2, 3)
 *       i=4: cur 5 -> (3, 5)   i=5: cur 8 -> (5, 8)   -> 8
 */
function climbStairsOptimal(n) {
  let prev2 = 1; // ways(i - 2)
  let prev1 = 1; // ways(i - 1)
  for (let i = 2; i <= n; i++) {
    const cur = prev1 + prev2;
    prev2 = prev1;
    prev1 = cur;
  }
  return prev1;
}

/*
 * (b) Closed-form Fibonacci (Binet's formula) — O(1)-ish, but floating-point
 *     rounding breaks for large n. Pros: a fun fact. Cons: not exact; avoid
 *     in interviews unless asked. ways(n) = Fib(n + 1).
 */
function climbStairsBinet(n) {
  const sqrt5 = Math.sqrt(5);
  const phi = (1 + sqrt5) / 2;
  return Math.round(Math.pow(phi, n + 1) / sqrt5);
}

/*
 * (c) Generalised steps — allowed steps given as an array (e.g. [1, 3, 5]).
 *     dp[i] = sum of dp[i - s] for every allowed step s <= i.
 *     O(n * k) time, O(n) space. Shows you understand the recurrence, not
 *     just "it's Fibonacci".
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Explain state/choice/recurrence/base, write the recursion in 2 lines,
 *   point out the repeated work, then write the space-optimised loop (a).
 *   Mention memo and table as the steps in between.
 */
function climbStairsWithSteps(n, steps) {
  const dp = new Array(n + 1).fill(0);
  dp[0] = 1;
  for (let i = 1; i <= n; i++) {
    for (const s of steps) {
      if (i - s >= 0) dp[i] += dp[i - s];
    }
  }
  return dp[n];
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Steps can be 1, 2 or 3? -> ways(i) = ways(i-1) + ways(i-2) + ways(i-3);
 *     keep three variables. (See climbStairsWithSteps.)
 * Q2. Min Cost Climbing Stairs (LeetCode 746): each step has a cost; find the
 *     cheapest way to the top. -> Same state, but MIN instead of ADD:
 *     dp[i] = cost[i] + min(dp[i-1], dp[i-2]).
 * Q3. Some steps are broken (can't land on them)? -> dp[broken] = 0.
 * Q4. n up to 10^18, answer mod 1e9+7? -> Matrix exponentiation, O(log n).
 * Q5. Why does memo help so much? -> Without it ~2^n calls; with it n calls.
 *     n = 40: about 330 million calls vs 40.
 * Q6. Why is ways(0) = 1? -> There is exactly one way to "climb" zero steps:
 *     do nothing. It also makes ways(2) = ways(1) + ways(0) = 2 correct.
 */
function minCostClimbingStairs(cost) {
  // reach(i) = cheapest cost to STAND on step i (the top is step n).
  // You may start on step 0 or 1 for free; leaving step j costs cost[j].
  // reach(i) = min(reach(i-1) + cost[i-1], reach(i-2) + cost[i-2])
  let prev2 = 0; // reach(i - 2), starts as reach(0)
  let prev1 = 0; // reach(i - 1), starts as reach(1)
  for (let i = 2; i <= cost.length; i++) {
    const cur = Math.min(prev1 + cost[i - 1], prev2 + cost[i - 2]);
    prev2 = prev1;
    prev1 = cur;
  }
  return prev1;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Wrong base cases, e.g. ways(0) = 0 -> every answer becomes wrong
 *    (ways(2) would be 1).
 * 2. Submitting plain recursion — correct but times out for n ~ 40+.
 * 3. Shared default memo across calls:
 *        const memo = {}; function f(n) { ... memo[n] ... }
 *    is fine here (answers never change), but in problems where the input
 *    array changes, a global memo returns stale answers. Pass it as a param.
 * 4. Table too small: new Array(n) then writing dp[n] — off by one; use n + 1.
 * 5. In the two-variable version, updating in the wrong order:
 *        prev1 = prev1 + prev2; prev2 = prev1;   // prev2 gets the NEW value
 *    Use a temp variable (cur) or destructuring [a, b] = [b, a + b].
 * 6. Treating 1+2 and 2+1 as the same (that's a COMBINATIONS problem, a
 *    different DP — see Coin Change II).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const approaches = {
  recursive: climbStairsRecursive,
  memo: (n) => climbStairsMemo(n),
  tabulation: climbStairsTabulation,
  optimal: climbStairsOptimal,
  binet: climbStairsBinet,
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: n=1`, fn(1), 1);
  check(`${name}: n=2`, fn(2), 2);
  check(`${name}: n=3`, fn(3), 3);
  check(`${name}: n=5`, fn(5), 8);
  check(`${name}: n=10`, fn(10), 89);
  if (name !== 'recursive') check(`${name}: n=45`, fn(45), 1836311903);
}

console.log('\n--- follow-ups ---');
check('steps [1,2] matches classic', climbStairsWithSteps(5, [1, 2]), 8);
check('steps [1,2,3], n=4', climbStairsWithSteps(4, [1, 2, 3]), 7);
check('min cost [10,15,20]', minCostClimbingStairs([10, 15, 20]), 15);
check('min cost long', minCostClimbingStairs([1, 100, 1, 1, 1, 100, 1, 1, 100, 1]), 6);
