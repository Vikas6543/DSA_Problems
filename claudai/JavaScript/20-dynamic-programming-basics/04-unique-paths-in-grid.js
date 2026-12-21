/**
 * ==========================================================================
 * Dynamic Programming | Q04: Unique Paths in a Grid
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A robot starts at the top-left cell of an m x n grid and wants to reach
 *    the bottom-right cell. It can only move RIGHT or DOWN. How many unique
 *    paths are there?
 *
 *    Examples:
 *      uniquePaths(3, 7) -> 28
 *      uniquePaths(3, 2) -> 3    (R-D-D, D-R-D, D-D-R)
 *      uniquePaths(1, 1) -> 1    (already there)
 *
 *    Follow-up (Unique Paths II): the grid contains obstacles (1 = blocked,
 *    0 = free). Count paths that avoid obstacles.
 *      [[0,0,0],
 *       [0,1,0],
 *       [0,0,0]]  -> 2
 *
 *    Constraints: 1 <= m, n <= 100; the answer fits in 2 * 10^9.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE A DP PROBLEM (grid DP):
 *      "Count paths" / "min path sum" on a grid where moves only go in
 *      limited directions (right/down) -> every cell's answer depends on the
 *      cells you could have come FROM. Because moves never go back, there
 *      are no cycles, so a table filled row by row works.
 *
 *    THE 4 DP THINKING STEPS:
 *      1. STATE      — paths(r, c) = number of ways to reach cell (r, c).
 *      2. CHOICE     — the LAST move into (r, c) came from above (r-1, c) or
 *                      from the left (r, c-1).
 *      3. RECURRENCE — paths(r, c) = paths(r-1, c) + paths(r, c-1)
 *                      ("count ways" -> ADD). With obstacles: a blocked cell
 *                      has 0 paths.
 *      4. BASE CASE  — paths(0, 0) = 1; anything outside the grid = 0.
 *                      (So the whole first row and first column are 1 when
 *                      there are no obstacles.)
 *
 *    - Understanding the question: Only right/down? Are start/end cells ever
 *      blocked? m or n = 1?
 *    - Identifying the expected output: a single integer count.
 *    - Thinking about a solution: recursion from the target (exponential) ->
 *      memo/table O(m*n) -> one row O(n) space. Bonus: math formula C(m+n-2, m-1).
 *    - Edge cases: 1 x 1 grid, single row/column, obstacle on start or end,
 *      a whole row of obstacles (0 paths).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (plain recursion)
// ==========================================================================
/*
 * Logic: paths(r, c) = paths(r-1, c) + paths(r, c-1); out of bounds -> 0;
 * (0, 0) -> 1. Ask for paths(m-1, n-1).
 *
 * Dry run: 3 x 2 grid, target (2, 1)
 *   paths(2,1) = paths(1,1) + paths(2,0)
 *   paths(1,1) = paths(0,1) + paths(1,0) = 1 + 1 = 2
 *   paths(2,0) = paths(1,0) + paths(2,-1) = 1 + 0 = 1
 *   paths(2,1) = 3
 *   paths(1,0) was computed twice already — bigger grids repeat a lot more.
 *
 * Time: O(2^(m+n)) — every call branches in two, depth m + n.
 * Space: O(m + n) — recursion depth.
 */
function uniquePathsRecursive(m, n) {
  const paths = (r, c) => {
    if (r < 0 || c < 0) return 0;
    if (r === 0 && c === 0) return 1;
    return paths(r - 1, c) + paths(r, c - 1);
  };
  return paths(m - 1, n - 1);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (memoization, then tabulation)
// ==========================================================================
/*
 * Why improve: there are only m * n distinct (r, c) states, but recursion
 * visits them exponentially many times.
 *
 * 2A. MEMOIZATION — cache by the key `${r},${c}` (or a 2D array).
 *     Time: O(m * n). Space: O(m * n) cache + O(m + n) stack.
 */
function uniquePathsMemo(m, n) {
  const memo = Array.from({ length: m }, () => new Array(n).fill(-1));
  const paths = (r, c) => {
    if (r < 0 || c < 0) return 0;
    if (r === 0 && c === 0) return 1;
    if (memo[r][c] !== -1) return memo[r][c];
    memo[r][c] = paths(r - 1, c) + paths(r, c - 1);
    return memo[r][c];
  };
  return paths(m - 1, n - 1);
}

/*
 * 2B. TABULATION — a 2D table filled row by row, left to right, so the cell
 *     above and the cell to the left are always ready.
 *
 *     Dry run: 3 x 4 grid
 *       row 0: | 1 | 1 | 1 | 1  |   (only one way: keep moving right)
 *       row 1: | 1 | 2 | 3 | 4  |   e.g. dp[1][2] = dp[0][2] + dp[1][1] = 1 + 2
 *       row 2: | 1 | 3 | 6 | 10 |   -> answer 10
 *
 *     Time: O(m * n) — each cell once; double the cells, double the work.
 *     Space: O(m * n) — the table.
 *
 * WHY it works: every path to (r, c) passes through exactly one of its two
 * predecessors as the last step, so the two counts never overlap and their
 * sum counts every path exactly once.
 */
function uniquePathsTabulation(m, n) {
  const dp = Array.from({ length: m }, () => new Array(n).fill(0));
  for (let r = 0; r < m; r++) {
    for (let c = 0; c < n; c++) {
      if (r === 0 || c === 0) dp[r][c] = 1;
      else dp[r][c] = dp[r - 1][c] + dp[r][c - 1];
    }
  }
  return dp[m - 1][n - 1];
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) SPACE-OPTIMISED — one row array. Before updating, row[c] still holds
 *     the value from the row ABOVE; row[c - 1] already holds the NEW value
 *     to the LEFT. So row[c] += row[c - 1] is exactly "above + left".
 *     O(m * n) time, O(n) space.
 *
 *     Dry run 3 x 4: row starts [1, 1, 1, 1]
 *       r=1: [1, 2, 3, 4]
 *       r=2: [1, 3, 6, 10] -> 10
 */
function uniquePathsOptimal(m, n) {
  const row = new Array(n).fill(1);
  for (let r = 1; r < m; r++) {
    for (let c = 1; c < n; c++) {
      row[c] += row[c - 1];
    }
  }
  return row[n - 1];
}

/*
 * (b) COMBINATORICS — every path is (m - 1) downs and (n - 1) rights in some
 *     order. Number of orders = C(m + n - 2, m - 1). Compute it with a
 *     multiplicative loop to avoid huge factorials:
 *       result = result * (n - 1 + i) / i  for i = 1..m-1  (stays an integer).
 *     O(min(m, n)) time, O(1) space. Pros: fastest. Cons: doesn't extend to
 *     obstacles; floating-point risk for big inputs (use BigInt if needed).
 */
function uniquePathsMath(m, n) {
  let result = 1;
  for (let i = 1; i < m; i++) {
    result = (result * (n - 1 + i)) / i;
  }
  return Math.round(result);
}

/*
 * (c) OBSTACLES (Unique Paths II) — same recurrence, but a blocked cell
 *     gets 0. One-row version: if grid[r][c] === 1, row[c] = 0;
 *     else if c > 0, row[c] += row[c - 1].
 *     Note the first row/column are NOT all 1 anymore: after an obstacle,
 *     the rest of the first row is unreachable. Starting row[0] from
 *     grid[0][0] === 1 ? 0 : 1 and letting the loop run handles it.
 *
 *     Dry run [[0,0,0],[0,1,0],[0,0,0]]: row starts [1, 0, 0]
 *       r=0: [1, 1, 1]
 *       r=1: [1, 0, 1]   (middle blocked)
 *       r=2: [1, 1, 2]   -> 2
 *     O(m * n) time, O(n) space.
 */
function uniquePathsWithObstacles(grid) {
  const m = grid.length;
  const n = grid[0].length;
  const row = new Array(n).fill(0);
  row[0] = grid[0][0] === 1 ? 0 : 1;
  for (let r = 0; r < m; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r][c] === 1) row[c] = 0;
      else if (c > 0) row[c] += row[c - 1];
    }
  }
  return row[n - 1];
}

// Obstacles with memoised recursion — to show the same thinking top-down.
function uniquePathsWithObstaclesMemo(grid) {
  const m = grid.length;
  const n = grid[0].length;
  const memo = new Map();
  const paths = (r, c) => {
    if (r < 0 || c < 0 || grid[r][c] === 1) return 0;
    if (r === 0 && c === 0) return 1;
    const key = `${r},${c}`;
    if (memo.has(key)) return memo.get(key);
    const result = paths(r - 1, c) + paths(r, c - 1);
    memo.set(key, result);
    return result;
  };
  return paths(m - 1, n - 1);
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   State the recurrence (above + left), code the 2D table, then shrink it
 *   to one row. Mention the C(m+n-2, m-1) formula as a bonus — but the DP
 *   version is what extends to the obstacle follow-up, so lead with DP.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Obstacles? -> uniquePathsWithObstacles above (blocked cell = 0).
 * Q2. Minimum Path Sum (LeetCode 64): each cell has a cost, find the
 *     cheapest path. -> dp[r][c] = grid[r][c] + min(above, left).
 * Q3. Diagonal moves allowed too? -> add dp[r-1][c-1] to the sum.
 * Q4. Moves in all 4 directions? -> No longer a DAG (cycles), so DP by
 *     rows doesn't work; counting simple paths becomes backtracking
 *     (exponential); shortest path becomes BFS.
 * Q5. Print all paths? -> Backtracking/DFS; output size itself is
 *     exponential, so no DP shortcut for listing them.
 * Q6. Huge grids (answer overflows)? -> Use BigInt or take answers modulo
 *     1e9+7 at every addition.
 */
function minPathSum(grid) {
  const n = grid[0].length;
  const row = new Array(n).fill(Infinity);
  row[0] = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < n; c++) {
      const left = c > 0 ? row[c - 1] : Infinity;
      row[c] = grid[r][c] + Math.min(row[c], left); // row[c] = above
    }
  }
  return row[n - 1];
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Building a 2D array with shared rows:
 *        const dp = new Array(m).fill(new Array(n).fill(0));  // WRONG
 *    All rows are the SAME array. Use Array.from({ length: m }, () => ...).
 * 2. With obstacles, initialising the whole first row/column to 1 — cells
 *    after an obstacle in the first row are unreachable (0).
 * 3. Forgetting that the START cell itself may be an obstacle -> answer 0.
 * 4. Swapping m and n (rows vs columns) — fine for the plain count (it's
 *    symmetric) but breaks indexing in the obstacle version.
 * 5. Computing C(m+n-2, m-1) with factorials — 198! overflows to Infinity.
 *    Use the multiplicative loop (or BigInt).
 * 6. In the one-row version, iterating c from right to left — then
 *    row[c - 1] is still the OLD (above) value and the sum is wrong.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const approaches = {
  recursive: uniquePathsRecursive,
  memo: uniquePathsMemo,
  tabulation: uniquePathsTabulation,
  optimal: uniquePathsOptimal,
  math: uniquePathsMath,
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: 3x7`, fn(3, 7), 28);
  check(`${name}: 3x2`, fn(3, 2), 3);
  check(`${name}: 1x1`, fn(1, 1), 1);
  check(`${name}: 1x5 single row`, fn(1, 5), 1);
  check(`${name}: 5x1 single column`, fn(5, 1), 1);
  check(`${name}: 3x4`, fn(3, 4), 10);
  if (name !== 'recursive') check(`${name}: 23x12`, fn(23, 12), 193536720);
}

const obstacleCases = [
  ['middle obstacle', [[0, 0, 0], [0, 1, 0], [0, 0, 0]], 2],
  ['2x2 one obstacle', [[0, 1], [0, 0]], 1],
  ['start blocked', [[1, 0], [0, 0]], 0],
  ['end blocked', [[0, 0], [0, 1]], 0],
  ['first row obstacle', [[0, 1, 0], [0, 0, 0]], 1],
  ['wall of obstacles', [[0, 0], [1, 1], [0, 0]], 0],
  ['no obstacles 3x4', [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], 10],
];
for (const [name, fn] of Object.entries({ obstacles: uniquePathsWithObstacles, obstaclesMemo: uniquePathsWithObstaclesMemo })) {
  console.log(`\n--- ${name} ---`);
  for (const [label, grid, expected] of obstacleCases) check(`${name}: ${label}`, fn(grid), expected);
}

console.log('\n--- follow-ups ---');
check('min path sum', minPathSum([[1, 3, 1], [1, 5, 1], [4, 2, 1]]), 7);
check('min path sum single cell', minPathSum([[5]]), 5);
