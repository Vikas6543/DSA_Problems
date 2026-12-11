/**
 * ==========================================================================
 * Arrays | Q13: Best Time to Buy and Sell Stock
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    prices[i] is the price of a stock on day i. You may complete AT MOST ONE
 *    transaction: buy on one day and sell on a LATER day. Return the maximum
 *    profit. If no profit is possible, return 0.
 *
 *    Examples:
 *      [7, 1, 5, 3, 6, 4] -> 5   (buy at 1 on day 1, sell at 6 on day 4)
 *      [7, 6, 4, 3, 1]    -> 0   (prices only fall — don't trade)
 *      [2, 4, 1]          -> 2   (buy 2, sell 4; the later 1 can't be sold higher)
 *
 *    Constraints: n up to 10^5 -> O(n^2) is too slow; aim for O(n).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "find i < j maximising prices[j] - prices[i]".
 *      ASK: one transaction or many? Can I short-sell (sell before buy)? (No.)
 *      Return profit or the days? Fees?
 *    - Identifying the expected output: a number >= 0.
 *    - Thinking about a solution: trying all (buy, sell) pairs is O(n^2).
 *      Insight: if I decide to SELL today, the best buy day is simply the
 *      cheapest day BEFORE today. So keep a running minimum while walking.
 *    - Edge cases to consider: empty array or 1 price (0 profit), prices
 *      always falling (0), all equal (0), minimum at the very end, the global
 *      max coming BEFORE the global min (can't just do max - min!).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (all pairs)
// ==========================================================================
/*
 * Logic: for each buy day i, try every sell day j > i, track the max profit.
 *
 * Dry run on [7, 1, 5]:
 *   i=0: j=1 -> 1-7=-6, j=2 -> 5-7=-2
 *   i=1: j=2 -> 5-1=4  -> best = 4
 *
 * Time complexity: O(n^2) — ~n^2/2 pairs. 100k prices -> ~5 billion checks.
 * Space complexity: O(1).
 */
function maxProfitBrute(prices) {
  let best = 0;
  for (let i = 0; i < prices.length; i++) {
    for (let j = i + 1; j < prices.length; j++) {
      best = Math.max(best, prices[j] - prices[i]);
    }
  }
  return best;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (one pass, track minimum so far)
// ==========================================================================
/*
 * Why improve: for each sell day the inner loop recomputes "cheapest price
 * before today" from scratch. We can carry it forward instead.
 *
 * Logic: minPrice = cheapest seen so far, best = best profit so far.
 * For each price p:
 *   - if p < minPrice -> new cheapest buy day
 *   - else profit = p - minPrice; update best
 *
 * Dry run on [7, 1, 5, 3, 6, 4]:
 *   | day | p | minPrice | p - min | best |
 *   |-----|---|----------|---------|------|
 *   |  0  | 7 |   7      |   0     |  0   |
 *   |  1  | 1 |   1      |   0     |  0   |
 *   |  2  | 5 |   1      |   4     |  4   |
 *   |  3  | 3 |   1      |   2     |  4   |
 *   |  4  | 6 |   1      |   5     |  5   |
 *   |  5  | 4 |   1      |   3     |  5   |  -> 5
 *
 * Time complexity: O(n) — single pass. Space: O(1).
 *
 * WHY it works: every valid transaction is "sell on day j, buy on some day
 * before j". For a fixed j the best buy is min(prices[0..j-1]) — exactly what
 * minPrice holds when we reach j. Checking every j covers all transactions.
 * Because minPrice only looks BACKWARD, we never sell before buying.
 */
function maxProfitOptimized(prices) {
  let minPrice = Infinity;
  let best = 0;
  for (const p of prices) {
    if (p < minPrice) minPrice = p;
    else if (p - minPrice > best) best = p - minPrice;
  }
  return best;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Also return WHICH days to buy and sell.
 *     Track the index of the min, and record buy/sell when best improves.
 */
function maxProfitWithDays(prices) {
  let minIdx = 0;
  let best = { profit: 0, buyDay: -1, sellDay: -1 };
  for (let i = 1; i < prices.length; i++) {
    if (prices[i] < prices[minIdx]) minIdx = i;
    else if (prices[i] - prices[minIdx] > best.profit) {
      best = { profit: prices[i] - prices[minIdx], buyDay: minIdx, sellDay: i };
    }
  }
  return best;
}

/*
 * (b) Kadane on daily differences.
 *     Profit from buy day i to sell day j = sum of daily changes between them.
 *     So the answer = maximum subarray sum of diffs (see Q14), floored at 0.
 *     Pros: links two famous problems. Cons: less direct.
 */
function maxProfitKadane(prices) {
  let current = 0;
  let best = 0;
  for (let i = 1; i < prices.length; i++) {
    current = Math.max(0, current + prices[i] - prices[i - 1]);
    best = Math.max(best, current);
  }
  return best;
}

/*
 * (c) reduce version of Approach 2.
 */
function maxProfitReduce(prices) {
  return prices.reduce(
    ({ min, best }, p) => ({ min: Math.min(min, p), best: Math.max(best, p - min) }),
    { min: Infinity, best: 0 }
  ).best;
}

/*
 * (d) Variant II — UNLIMITED transactions (LeetCode 122): add every positive
 *     daily rise. Greedy: you capture every up-move.
 */
function maxProfitUnlimited(prices) {
  let profit = 0;
  for (let i = 1; i < prices.length; i++) {
    if (prices[i] > prices[i - 1]) profit += prices[i] - prices[i - 1];
  }
  return profit;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   One-pass min tracking (Approach 2). Explain the "if I sell today, the
 *   best buy is the cheapest earlier day" insight — that's what interviewers
 *   want to hear. Be ready for the unlimited-transactions variant.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Why not just max(prices) - min(prices)?
 *     A: The max may occur BEFORE the min ([5, 10, 1] -> answer 5, not 9).
 * Q2: Unlimited transactions?
 *     A: Sum all positive consecutive differences (maxProfitUnlimited).
 * Q3: At most 2 (or k) transactions?
 *     A: Dynamic programming with buy/sell states per transaction.
 * Q4: With a cooldown day or a transaction fee?
 *     A: DP with states "holding" / "not holding" (fee subtracted on sell).
 * Q5: Return the buy and sell days?
 *     A: maxProfitWithDays.
 * Q6: Prices arrive as a live stream?
 *     A: Approach 2 works as-is: O(1) memory, update per tick.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Returning max - min (ignores time order).
 * 2. Returning a negative profit instead of 0 when prices only fall.
 * 3. Initialising minPrice = 0 -> every profit looks huge / wrong.
 * 4. Finding the global min first and then the max AFTER it -> misses
 *    better pairs earlier: [3, 8, 1, 2] -> min 1, max after it 2 -> 1,
 *    but the real answer is 8 - 3 = 5.
 * 5. Inner loop starting at j = i (selling the same day) — harmless (0) but
 *    sloppy; j = i + 1 is the correct rule.
 */

// ==========================================================================
// 7. RUN & TEST   (node 13-best-time-to-buy-and-sell-stock.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const approaches = { maxProfitBrute, maxProfitOptimized, maxProfitKadane, maxProfitReduce };

const cases = [
  [[7, 1, 5, 3, 6, 4], 5],
  [[7, 6, 4, 3, 1], 0],
  [[2, 4, 1], 2],
  [[5, 10, 1], 5],
  [[3, 3, 3], 0],
  [[1], 0],
  [[], 0],
  [[1, 2], 1],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}(${JSON.stringify(input)})`, fn(input), expected);
  }
}

check("maxProfitWithDays([7,1,5,3,6,4])", maxProfitWithDays([7, 1, 5, 3, 6, 4]), { profit: 5, buyDay: 1, sellDay: 4 });
check("maxProfitWithDays([7,6,4])", maxProfitWithDays([7, 6, 4]), { profit: 0, buyDay: -1, sellDay: -1 });
check("maxProfitUnlimited([7,1,5,3,6,4])", maxProfitUnlimited([7, 1, 5, 3, 6, 4]), 7);
check("maxProfitUnlimited([1,2,3,4,5])", maxProfitUnlimited([1, 2, 3, 4, 5]), 4);
