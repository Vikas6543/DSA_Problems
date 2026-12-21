/**
 * ==========================================================================
 * Dynamic Programming | Q03: Coin Change (Minimum Number of Coins)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given coin denominations `coins` (unlimited supply of each) and a target
 *    `amount`, return the FEWEST coins needed to make exactly `amount`.
 *    If it cannot be made, return -1.
 *
 *    Examples:
 *      coinChange([1, 2, 5], 11) -> 3    (5 + 5 + 1)
 *      coinChange([2], 3)        -> -1   (odd amount, only 2s)
 *      coinChange([1], 0)        -> 0    (zero coins make zero)
 *      coinChange([1, 3, 4], 6)  -> 2    (3 + 3)  <- greedy says 3 (4+1+1)
 *
 *    Constraints: 1 <= coins.length <= 12, 1 <= coins[i] <= 2^31 - 1,
 *    0 <= amount <= 10^4.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE A DP PROBLEM:
 *      "MINIMUM number of items to reach an exact target" with items that
 *      can be REUSED -> unbounded knapsack-style DP over the target value.
 *      First instinct is GREEDY (always take the biggest coin). Greedy only
 *      works for "canonical" coin systems like [1, 5, 10, 25]. For
 *      [1, 3, 4] and amount 6, greedy takes 4 + 1 + 1 = 3 coins, but
 *      3 + 3 = 2 coins is better. When a greedy choice can block a better
 *      overall answer, you need to TRY ALL choices -> DP.
 *
 *    THE 4 DP THINKING STEPS:
 *      1. STATE      — minCoins(a) = fewest coins to make amount a.
 *      2. CHOICE     — which coin is the LAST coin used? Try every coin c
 *                      with c <= a.
 *      3. RECURRENCE — minCoins(a) = 1 + min over c of minCoins(a - c)
 *                      ("minimum" -> MIN over choices, +1 for the coin used).
 *      4. BASE CASE  — minCoins(0) = 0. Impossible amounts = Infinity
 *                      (so they never win a min), converted to -1 at the end.
 *
 *    - Understanding the question: Unlimited coins of each type? (yes.)
 *      Return count or the actual coins? Is amount 0 valid (yes -> 0)?
 *    - Identifying the expected output: an integer, or -1 if impossible.
 *    - Thinking about a solution: recursion over the last coin (exponential)
 *      -> memo/table over amounts 0..amount -> O(amount * coins).
 *    - Edge cases: amount 0, impossible amount, single coin, coins larger
 *      than amount, greedy-trap inputs, unsorted coins.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (plain recursion over the last coin)
// ==========================================================================
/*
 * Logic: to make amount a, pick any coin c <= a as the last coin, solve
 * a - c recursively, keep the best. Use Infinity to mean "impossible".
 *
 * Dry run: coins [1, 3, 4], amount 6
 *   f(6) = 1 + min(f(5), f(3), f(2))
 *     f(3) = 1 + min(f(2), f(0)=0, -) = 1         (just a 3)
 *     f(2) = 1 + min(f(1)) = 2                     (1 + 1)
 *     f(5) = 1 + min(f(4), f(2), f(1)) = 1 + min(1, 2, 1) = 2
 *   f(6) = 1 + min(2, 1, 2) = 2  -> 3 + 3
 *   f(2), f(1) ... are recomputed in many branches.
 *
 * Time: O(k^(amount / minCoin)) — each call branches k ways, depth up to
 *   amount / smallest coin. Exponential: unusable beyond tiny amounts.
 * Space: O(amount) — recursion depth (all 1-coins).
 */
function coinChangeRecursive(coins, amount) {
  const f = (a) => {
    if (a === 0) return 0;
    let best = Infinity;
    for (const c of coins) {
      if (c <= a) best = Math.min(best, 1 + f(a - c));
    }
    return best;
  };
  const result = f(amount);
  return result === Infinity ? -1 : result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (memoization, then tabulation)
// ==========================================================================
/*
 * Why improve: f(a) depends only on a, and a ranges 0..amount, so there are
 * only amount + 1 subproblems. Solve each once.
 *
 * 2A. MEMOIZATION (top-down) — cache f(a). Note: Infinity (impossible) is
 *     cached too, so impossible sub-amounts are not re-explored.
 *     Time: O(amount * k). Space: O(amount) cache + stack.
 *     (Very deep recursion for amount = 10^4 with coin 1 is OK in Node, but
 *     tabulation is safer.)
 */
function coinChangeMemo(coins, amount) {
  const memo = new Map();
  const f = (a) => {
    if (a === 0) return 0;
    if (memo.has(a)) return memo.get(a);
    let best = Infinity;
    for (const c of coins) {
      if (c <= a) best = Math.min(best, 1 + f(a - c));
    }
    memo.set(a, best);
    return best;
  };
  const result = f(amount);
  return result === Infinity ? -1 : result;
}

/*
 * 2B. TABULATION (bottom-up) — dp[a] for a = 0..amount.
 *       dp[0] = 0, everything else starts at Infinity.
 *       for a in 1..amount: for c in coins: if c <= a:
 *           dp[a] = min(dp[a], dp[a - c] + 1)
 *
 *     Dry run: coins [1, 3, 4], amount 6
 *       | a     | 0 | 1 | 2 | 3 | 4 | 5 | 6 |
 *       | dp[a] | 0 | 1 | 2 | 1 | 1 | 2 | 2 |
 *       dp[3] = min(dp[2]+1=3, dp[0]+1=1)        = 1
 *       dp[4] = min(dp[3]+1=2, dp[1]+1=2, dp[0]+1=1) = 1
 *       dp[5] = min(dp[4]+1=2, dp[2]+1=3, dp[1]+1=2) = 2
 *       dp[6] = min(dp[5]+1=3, dp[3]+1=2, dp[2]+1=3) = 2  -> 2
 *
 *     Time: O(amount * k) — double the amount, double the work.
 *     Space: O(amount) — one table entry per amount.
 *
 *     NOTE on "space-optimised": dp[a] can depend on ANY smaller amount
 *     (a - c for every coin), not just the previous one or two, so we can't
 *     shrink to a few variables. The 1D table IS the space-optimised form
 *     (the 2D "coins x amount" knapsack table collapses into this).
 *
 * WHY it works: any optimal way to make a ends with SOME coin c; removing it
 * leaves an optimal way to make a - c (otherwise we could improve a). So
 * trying every last coin and taking the best is guaranteed to find it.
 */
function coinChangeTabulation(coins, amount) {
  const dp = new Array(amount + 1).fill(Infinity);
  dp[0] = 0;
  for (let a = 1; a <= amount; a++) {
    for (const c of coins) {
      if (c <= a && dp[a - c] + 1 < dp[a]) dp[a] = dp[a - c] + 1;
    }
  }
  return dp[amount] === Infinity ? -1 : dp[amount];
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) GREEDY (largest coin first) — shown to prove it's WRONG in general.
 *     Pros: O(k log k) and correct for canonical systems (real currency).
 *     Cons: wrong for [1, 3, 4] / 6, and can even return -1 when an answer
 *     exists: [5, 2] / 6 -> takes 5, left with 1 -> stuck (answer is 2+2+2).
 */
function coinChangeGreedy(coins, amount) {
  const sorted = [...coins].sort((a, b) => b - a);
  let count = 0;
  let left = amount;
  for (const c of sorted) {
    const take = Math.floor(left / c);
    count += take;
    left -= take * c;
  }
  return left === 0 ? count : -1;
}

/*
 * (b) BFS over amounts — each coin is an edge of weight 1, so the shortest
 *     path from 0 to amount is the minimum number of coins.
 *     Time O(amount * k), Space O(amount). Pros: stops as soon as it reaches
 *     the amount (can be faster when the answer is small). Cons: more code;
 *     the DP table is what interviewers expect.
 */
function coinChangeBFS(coins, amount) {
  if (amount === 0) return 0;
  const visited = new Array(amount + 1).fill(false);
  visited[0] = true;
  let level = [0];
  let steps = 0;
  while (level.length) {
    steps++;
    const next = [];
    for (const cur of level) {
      for (const c of coins) {
        const nxt = cur + c;
        if (nxt === amount) return steps;
        if (nxt < amount && !visited[nxt]) {
          visited[nxt] = true;
          next.push(nxt);
        }
      }
    }
    level = next;
  }
  return -1;
}

/*
 * (c) Coin-outer loop order — for c in coins: for a in c..amount. Same
 *     result for the MIN problem (order of loops doesn't matter for min).
 *     For COUNTING combinations (Coin Change II) the order DOES matter —
 *     coin-outer counts combinations, amount-outer counts permutations.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Open with "greedy fails, e.g. [1,3,4] for 6". Define dp[a], state the
 *   recurrence, code the tabulation (2B), and explain Infinity -> -1.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Count the NUMBER OF WAYS to make the amount (Coin Change II)?
 *     -> dp[0] = 1; for each coin (outer), for a from coin..amount:
 *        dp[a] += dp[a - coin]. Coin-outer avoids counting 1+2 and 2+1 twice.
 * Q2. Return the actual coins used? -> Store lastCoin[a] when dp[a] improves,
 *     then walk back from amount: a -= lastCoin[a].
 * Q3. Each coin can be used at most once? -> 0/1 knapsack: loop amounts
 *     DOWNWARD for each coin so a coin isn't reused in the same pass.
 * Q4. Why Infinity and not -1 inside the table? -> -1 would win every
 *     Math.min and corrupt answers; Infinity naturally loses. Convert at the end.
 *     (Alternatively use amount + 1 as "infinity" since no answer exceeds amount.)
 * Q5. When is greedy safe? -> For canonical coin systems (e.g. 1, 5, 10, 25).
 *     Proving canonicity is non-trivial — in an interview, just use DP.
 */
function coinChangeWays(coins, amount) {
  const dp = new Array(amount + 1).fill(0);
  dp[0] = 1;
  for (const c of coins) {
    for (let a = c; a <= amount; a++) dp[a] += dp[a - c];
  }
  return dp[amount];
}

function coinChangeWithCoins(coins, amount) {
  const dp = new Array(amount + 1).fill(Infinity);
  const lastCoin = new Array(amount + 1).fill(-1);
  dp[0] = 0;
  for (let a = 1; a <= amount; a++) {
    for (const c of coins) {
      if (c <= a && dp[a - c] + 1 < dp[a]) {
        dp[a] = dp[a - c] + 1;
        lastCoin[a] = c;
      }
    }
  }
  if (dp[amount] === Infinity) return null;
  const used = [];
  for (let a = amount; a > 0; a -= lastCoin[a]) used.push(lastCoin[a]);
  return used.sort((x, y) => y - x);
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using greedy -> wrong on [1, 3, 4] / 6 (gives 3 instead of 2) and on
 *    [5, 2] / 6 (gives -1 instead of 3).
 * 2. Filling the table with 0 instead of Infinity:
 *        const dp = new Array(amount + 1).fill(0);  // WRONG
 *    Every min becomes 0 and unreachable amounts look free.
 * 3. Returning Infinity instead of -1 for impossible amounts.
 * 4. Infinity + 1 is still Infinity, so it's safe — but using
 *    Number.MAX_SAFE_INTEGER + 1 as the sentinel can give weird equalities.
 *    Prefer Infinity or amount + 1.
 * 5. Forgetting amount = 0 -> must return 0, not -1.
 * 6. Memo that caches only successful results — impossible sub-amounts get
 *    re-explored again and again (exponential again). Cache Infinity too.
 * 7. Mixing up this problem (min coins) with Coin Change II (count ways)
 *    and adding instead of taking the min.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const approaches = {
  recursive: coinChangeRecursive,
  memo: coinChangeMemo,
  tabulation: coinChangeTabulation,
  bfs: coinChangeBFS,
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: [1,2,5] / 11`, fn([1, 2, 5], 11), 3);
  check(`${name}: [2] / 3 impossible`, fn([2], 3), -1);
  check(`${name}: [1] / 0`, fn([1], 0), 0);
  check(`${name}: [1,3,4] / 6 greedy trap`, fn([1, 3, 4], 6), 2);
  check(`${name}: [5,2] / 6 greedy dead end`, fn([5, 2], 6), 3);
  check(`${name}: coin bigger than amount`, fn([7], 3), -1);
  check(`${name}: unsorted coins`, fn([5, 1, 2], 7), 2);
  if (name !== 'recursive') check(`${name}: [186,419,83,408] / 6249`, fn([186, 419, 83, 408], 6249), 20);
}

console.log('\n--- why greedy fails ---');
check('greedy [1,3,4] / 6 (expected WRONG 3, DP says 2)', coinChangeGreedy([1, 3, 4], 6), 3);
check('greedy [5,2] / 6 (expected WRONG -1, DP says 3)', coinChangeGreedy([5, 2], 6), -1);
check('greedy works on canonical [1,5,10,25] / 63', coinChangeGreedy([1, 5, 10, 25], 63), 6);

console.log('\n--- follow-ups ---');
check('ways [1,2,5] / 5', coinChangeWays([1, 2, 5], 5), 4);
check('ways [2] / 3', coinChangeWays([2], 3), 0);
check('coins used [1,3,4] / 6', coinChangeWithCoins([1, 3, 4], 6), [3, 3]);
check('coins used impossible', coinChangeWithCoins([2], 3), null);
