/**
 * ==========================================================================
 * Arrays | Q18: Spiral Matrix Traversal
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an m x n matrix (2D array), return all its elements in clockwise
 *    spiral order, starting from the top-left corner.
 *
 *    Examples:
 *      [[1, 2, 3],
 *       [4, 5, 6],
 *       [7, 8, 9]]            -> [1, 2, 3, 6, 9, 8, 7, 4, 5]
 *
 *      [[1, 2, 3, 4],
 *       [5, 6, 7, 8],
 *       [9, 10, 11, 12]]      -> [1, 2, 3, 4, 8, 12, 11, 10, 9, 5, 6, 7]
 *
 *      [[1], [2], [3]]        -> [1, 2, 3]
 *
 *    Constraints: matrix can be non-square, a single row, a single column, or empty.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: walk right along the top, down the right
 *      side, left along the bottom, up the left side — then repeat on the
 *      inner rectangle. ASK: clockwise or counter-clockwise? Rectangular or
 *      square? Can it be empty / jagged?
 *    - Identifying the expected output: a flat array of m*n values.
 *    - Thinking about a solution: keep FOUR boundaries: top, bottom, left,
 *      right. After walking a side, shrink that boundary. Stop when they
 *      cross. The tricky part is NOT double-counting on the last row/column
 *      of a non-square matrix — that's where most bugs hide.
 *    - Edge cases to consider: empty matrix [], [[]], single row, single
 *      column, 1x1, non-square (more rows than columns and vice versa).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (simulate with direction vectors + visited grid)
// ==========================================================================
/*
 * Logic: Act like a robot. Move in the current direction; if the next cell
 * is outside the matrix or already visited, turn right (clockwise). Repeat
 * m*n times. A `visited` grid remembers where we've been.
 *
 * Code explanation:
 *   - dirs = right (0,1), down (1,0), left (0,-1), up (-1,0)
 *   - visited = m x n boolean grid
 *   - each step: record cell, compute next; if invalid, d = (d + 1) % 4
 *
 * Dry run on 3x3 (first steps):
 *   (0,0)1 -> (0,1)2 -> (0,2)3 -> next (0,3) out -> turn down
 *   (1,2)6 -> (2,2)9 -> next (3,2) out -> turn left
 *   (2,1)8 -> (2,0)7 -> next (2,-1) out -> turn up
 *   (1,0)4 -> next (0,0) visited -> turn right
 *   (1,1)5 -> done (9 cells)
 *
 * Time complexity: O(m*n) — each cell visited once.
 * Space complexity: O(m*n) — the visited grid. That's what we improve.
 */
function spiralOrderBrute(matrix) {
  if (matrix.length === 0 || matrix[0].length === 0) return [];
  const rows = matrix.length;
  const cols = matrix[0].length;
  const visited = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const dirs = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ];
  const result = [];
  let r = 0;
  let c = 0;
  let d = 0;
  for (let step = 0; step < rows * cols; step++) {
    result.push(matrix[r][c]);
    visited[r][c] = true;
    let nr = r + dirs[d][0];
    let nc = c + dirs[d][1];
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || visited[nr][nc]) {
      d = (d + 1) % 4;
      nr = r + dirs[d][0];
      nc = c + dirs[d][1];
    }
    r = nr;
    c = nc;
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (four shrinking boundaries)
// ==========================================================================
/*
 * Why improve: we don't need a visited grid. The visited cells always form
 * an outer "frame", so four numbers (top, bottom, left, right) describe the
 * unvisited rectangle.
 *
 * Logic: while top <= bottom AND left <= right:
 *   1. top row, left -> right;          then top++
 *   2. right column, top -> bottom;     then right--
 *   3. if (top <= bottom): bottom row, right -> left;  then bottom--
 *   4. if (left <= right): left column, bottom -> top; then left++
 * Steps 3 and 4 need the extra checks: after steps 1-2 the rectangle may
 * have collapsed into nothing (single row / single column left), and without
 * the check we'd walk the same cells backwards.
 *
 * Dry run on 3x4 [[1,2,3,4],[5,6,7,8],[9,10,11,12]]:
 *   | round | t b l r  | walk                         | result add      |
 *   |-------|----------|------------------------------|-----------------|
 *   |  1    | 0 2 0 3  | top row 0, cols 0..3          | 1 2 3 4         |
 *   |       | 1 2 0 3  | right col 3, rows 1..2        | 8 12            |
 *   |       | 1 2 0 2  | bottom row 2, cols 2..0       | 11 10 9         |
 *   |       | 1 1 0 2  | left col 0, rows 1..1         | 5               |
 *   |  2    | 1 1 1 2  | top row 1, cols 1..2          | 6 7             |
 *   |       | 2 1 1 2  | right col 2, rows 2..1 (none) | -               |
 *   |       | 2 1 1 1  | top(2) > bottom(1) -> skip 3  |                 |
 *   |       |          | left col 1, rows 1..2 (none)  | -               |
 *   loop ends -> [1,2,3,4,8,12,11,10,9,5,6,7]
 *
 * Time complexity: O(m*n) — every cell exactly once.
 * Space complexity: O(1) extra (output not counted).
 *
 * WHY it works: each side walk consumes one full edge of the current
 * unvisited rectangle and shrinks it by one row/column, so cells are never
 * revisited, and the loop runs until the rectangle is empty.
 */
function spiralOrderOptimized(matrix) {
  const result = [];
  if (matrix.length === 0 || matrix[0].length === 0) return result;
  let top = 0;
  let bottom = matrix.length - 1;
  let left = 0;
  let right = matrix[0].length - 1;

  while (top <= bottom && left <= right) {
    for (let c = left; c <= right; c++) result.push(matrix[top][c]);
    top++;
    for (let r = top; r <= bottom; r++) result.push(matrix[r][right]);
    right--;
    if (top <= bottom) {
      for (let c = right; c >= left; c--) result.push(matrix[bottom][c]);
      bottom--;
    }
    if (left <= right) {
      for (let r = bottom; r >= top; r--) result.push(matrix[r][left]);
      left++;
    }
  }
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) "Peel and rotate": take the first row, then rotate the remaining
 *     matrix counter-clockwise so the next side becomes the top row. Repeat.
 *     Rotate CCW = transpose + reverse the row order.
 *     Pros: very short and clever. Cons: O(m*n) work PER peel -> roughly
 *     O((m*n) * min(m,n)) total, lots of allocations; doesn't mutate input
 *     (we copy).
 */
function spiralOrderRotate(matrix) {
  let m = matrix.map((row) => [...row]);
  const result = [];
  while (m.length && m[0].length) {
    result.push(...m.shift());
    if (!m.length) break;
    // rotate counter-clockwise: column j (from the right) becomes row
    m = m[0].map((_, j) => m.map((row) => row[j])).reverse();
  }
  return result;
}

/*
 * (b) Recursive layers — process the outer ring, recurse on the inner one.
 *     Same as Approach 2 but each layer is a function call.
 *     Pros: clean mental model ("ring by ring"). Cons: recursion depth
 *     min(m,n)/2 (fine in practice).
 */
function spiralOrderRecursive(matrix, top = 0, bottom = matrix.length - 1, left = 0, right = (matrix[0] || []).length - 1) {
  if (top > bottom || left > right) return [];
  const ring = [];
  for (let c = left; c <= right; c++) ring.push(matrix[top][c]);
  for (let r = top + 1; r <= bottom; r++) ring.push(matrix[r][right]);
  if (top < bottom) for (let c = right - 1; c >= left; c--) ring.push(matrix[bottom][c]);
  if (left < right) for (let r = bottom - 1; r > top; r--) ring.push(matrix[r][left]);
  return ring.concat(spiralOrderRecursive(matrix, top + 1, bottom - 1, left + 1, right - 1));
}

/*
 * (c) Reverse problem — GENERATE an n x n spiral matrix (LeetCode 59).
 *     Same four boundaries, but we write 1, 2, 3 ... instead of reading.
 */
function generateSpiralMatrix(n) {
  const m = Array.from({ length: n }, () => new Array(n).fill(0));
  let top = 0, bottom = n - 1, left = 0, right = n - 1, num = 1;
  while (top <= bottom && left <= right) {
    for (let c = left; c <= right; c++) m[top][c] = num++;
    top++;
    for (let r = top; r <= bottom; r++) m[r][right] = num++;
    right--;
    if (top <= bottom) {
      for (let c = right; c >= left; c--) m[bottom][c] = num++;
      bottom--;
    }
    if (left <= right) {
      for (let r = bottom; r >= top; r--) m[r][left] = num++;
      left++;
    }
  }
  return m;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Four boundaries (Approach 2). Say the four steps out loud, then point
 *   out the two `if` guards and test on a single row and a single column —
 *   that shows you know where the bugs are. Mention the direction-vector
 *   simulation as the "safe" approach if you're unsure.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Counter-clockwise spiral?
 *     A: Order becomes: left column down, bottom row right, right column up,
 *        top row left (or transpose the matrix then do clockwise).
 * Q2: Generate an n x n spiral matrix with 1..n^2?
 *     A: generateSpiralMatrix — same boundaries, write instead of read.
 * Q3: Rotate a matrix 90 degrees clockwise in place?
 *     A: Transpose, then reverse each row.
 * Q4: Why are the extra `if` checks needed?
 *     A: For a single remaining row, the "bottom row" walk would re-read the
 *        same row backwards; same for a single column.
 * Q5: Spiral starting from the center?
 *     A: Simulation with direction vectors and step lengths 1,1,2,2,3,3...
 * Q6: Jagged arrays (rows of different length)?
 *     A: Not a valid matrix; validate input or use the visited-grid
 *        simulation with per-row bounds.
 * Q7: Real-world use?
 *     A: Image processing, game boards, animated spiral layouts in UI.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Missing the `if (top <= bottom)` / `if (left <= right)` guards ->
 *    duplicates for non-square matrices, e.g. [[1,2,3]] -> [1,2,3,2,1].
 * 2. Shrinking a boundary before walking the next side with the OLD value
 *    (or vice versa) -> corners counted twice.
 * 3. Accessing matrix[0].length on an empty matrix -> TypeError.
 * 4. Using `<` instead of `<=` in the while condition -> misses the
 *    center cell of odd-sized matrices.
 * 5. Mutating the input with shift() in the rotate approach without copying.
 * 6. Testing only square matrices — always test 1xN, Nx1 and 3x4.
 */

// ==========================================================================
// 7. RUN & TEST   (node 18-spiral-matrix-traversal.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const approaches = {
  spiralOrderBrute,
  spiralOrderOptimized,
  spiralOrderRotate,
  spiralOrderRecursive: (m) => spiralOrderRecursive(m),
};

const cases = [
  [[[1, 2, 3], [4, 5, 6], [7, 8, 9]], [1, 2, 3, 6, 9, 8, 7, 4, 5]],
  [[[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]], [1, 2, 3, 4, 8, 12, 11, 10, 9, 5, 6, 7]],
  [[[1], [2], [3]], [1, 2, 3]],
  [[[1, 2, 3]], [1, 2, 3]],
  [[[7]], [7]],
  [[], []],
  [[[]], []],
  [[[1, 2], [3, 4], [5, 6], [7, 8]], [1, 2, 4, 6, 8, 7, 5, 3]],
  [[[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16]], [1, 2, 3, 4, 8, 12, 16, 15, 14, 13, 9, 5, 6, 7, 11, 10]],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}(${JSON.stringify(input)})`, fn(input), expected);
  }
}

const original = [[1, 2], [3, 4]];
spiralOrderRotate(original);
check("spiralOrderRotate does not mutate input", original, [[1, 2], [3, 4]]);
check("generateSpiralMatrix(3)", generateSpiralMatrix(3), [[1, 2, 3], [8, 9, 4], [7, 6, 5]]);
