/**
 * ==========================================================================
 * Logic Building Basics | Q10: Print Star Patterns
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given n (number of rows), build these patterns as strings (rows joined
 *    with "\n") and print them:
 *
 *    Right triangle (n=4)   Pyramid (n=4)     Inverted triangle (n=4)
 *      *                        *               ****
 *      **                      ***              ***
 *      ***                    *****             **
 *      ****                  *******            *
 *
 *    Diamond (n=3, n = rows of the top half)
 *        *
 *       ***
 *      *****
 *       ***
 *        *
 *
 *    Constraints: n is a non-negative integer. n = 0 -> "" (empty string).
 *    Rows have NO trailing spaces (only leading spaces where needed).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: every pattern is a GRID: rows x columns.
 *      The outer loop picks the row; the inner loop(s) decide what goes in
 *      each column of that row. Ask: "Should I return a string or print?
 *      Trailing spaces allowed? What does n mean for the diamond?"
 *    - Identifying the expected output: a string (easy to test), printed
 *      with console.log. In JS console.log ALWAYS adds a newline, so you
 *      can't print one star at a time like printf in C — build each row
 *      as a string, then log it (or join all rows).
 *    - Thinking about a solution: for each pattern, write a small table
 *      "row i -> how many spaces, how many stars" and find the formula:
 *          right triangle : row i (1..n): 0 spaces, i stars
 *          pyramid        : row i (1..n): n - i spaces, 2i - 1 stars
 *          inverted       : row i (1..n): 0 spaces, n - i + 1 stars
 *          diamond        : pyramid(n) + inverted pyramid(n - 1)
 *      Once the formula is right, the code is just loops.
 *    - Edge cases to consider: n = 0, n = 1, negative n (treat as 0),
 *      trailing spaces, off-by-one in the row count of the diamond.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (classic nested loops, one char at a time)
// ==========================================================================
/*
 * Logic: outer loop = rows. Inner loop(s) append characters to a `row`
 * string. After the inner loops finish, push the row into `lines`.
 *
 * HOW NESTED LOOPS WORK HERE:
 *   for (let i = 1; i <= n; i++) {        // runs n times: one per ROW
 *     let row = '';
 *     for (let j = 1; j <= i; j++) {      // runs i times: one per COLUMN
 *       row += '*';
 *     }
 *     lines.push(row);
 *   }
 *   For EACH value of i the inner loop runs completely from start to end,
 *   then the outer loop moves to the next row. The inner loop's limit
 *   depends on i — that dependency is what creates the triangle shape.
 *
 * Dry run rightTriangleBrute(3):
 *   | i | inner j runs | row   |
 *   |---|--------------|-------|
 *   | 1 | 1            | "*"   |
 *   | 2 | 1,2          | "**"  |
 *   | 3 | 1,2,3        | "***" |
 *
 * Dry run pyramidBrute(3)  (spaces = n - i, stars = 2i - 1):
 *   | i | spaces | stars | row       |
 *   |---|--------|-------|-----------|
 *   | 1 | 2      | 1     | "  *"     |
 *   | 2 | 1      | 3     | " ***"    |
 *   | 3 | 0      | 5     | "*****"   |
 *
 * Time: O(n^2) — row i has about i (or 2i) characters, and
 *       1 + 2 + ... + n = n(n+1)/2. Double n -> 4x the characters. This is
 *       unavoidable: the OUTPUT itself has ~n^2 characters.
 * Space: O(n^2) — we store the whole pattern string.
 */
function rightTriangleBrute(n) {
  const lines = [];
  for (let i = 1; i <= n; i++) {
    let row = '';
    for (let j = 1; j <= i; j++) row += '*';
    lines.push(row);
  }
  return lines.join('\n');
}

function pyramidBrute(n) {
  const lines = [];
  for (let i = 1; i <= n; i++) {
    let row = '';
    for (let s = 1; s <= n - i; s++) row += ' ';
    for (let k = 1; k <= 2 * i - 1; k++) row += '*';
    lines.push(row);
  }
  return lines.join('\n');
}

function invertedTriangleBrute(n) {
  const lines = [];
  for (let i = n; i >= 1; i--) {
    let row = '';
    for (let j = 1; j <= i; j++) row += '*';
    lines.push(row);
  }
  return lines.join('\n');
}

function diamondBrute(n) {
  const lines = [];
  // top half (including the widest middle row): rows 1..n
  for (let i = 1; i <= n; i++) {
    let row = '';
    for (let s = 1; s <= n - i; s++) row += ' ';
    for (let k = 1; k <= 2 * i - 1; k++) row += '*';
    lines.push(row);
  }
  // bottom half: rows n-1 down to 1 (the middle row is NOT repeated)
  for (let i = n - 1; i >= 1; i--) {
    let row = '';
    for (let s = 1; s <= n - i; s++) row += ' ';
    for (let k = 1; k <= 2 * i - 1; k++) row += '*';
    lines.push(row);
  }
  return lines.join('\n');
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (String.prototype.repeat + reuse)
// ==========================================================================
/*
 * Why approach 1 can be improved: the inner loops only repeat a single
 * character, which is exactly what ' '.repeat(k) does. Also the diamond
 * repeats the pyramid code — build a `row(i)` helper and reuse it.
 * Big O stays O(n^2) (the output size), but the code is shorter, clearer,
 * and less prone to off-by-one mistakes.
 *
 * Code explanation:
 *   pyramidRow(i, n) = ' '.repeat(n - i) + '*'.repeat(2 * i - 1)
 *   diamond: rows for i = 1..n, then i = n-1..1, all using pyramidRow.
 *
 * Dry run diamondOptimized(3):
 *   order of i: 1, 2, 3, 2, 1
 *   | i | row      |
 *   |---|----------|
 *   | 1 | "  *"    |
 *   | 2 | " ***"   |
 *   | 3 | "*****"  |
 *   | 2 | " ***"   |
 *   | 1 | "  *"    |
 *
 * Time: O(n^2) total characters. Space: O(n^2) for the result.
 * WHY it's better: one formula per pattern, no hand-written inner loops,
 * and the diamond is literally "pyramid + upside-down pyramid".
 */
const pyramidRow = (i, n) => ' '.repeat(n - i) + '*'.repeat(2 * i - 1);

function rightTriangleOptimized(n) {
  const lines = [];
  for (let i = 1; i <= n; i++) lines.push('*'.repeat(i));
  return lines.join('\n');
}

function pyramidOptimized(n) {
  const lines = [];
  for (let i = 1; i <= n; i++) lines.push(pyramidRow(i, n));
  return lines.join('\n');
}

function invertedTriangleOptimized(n) {
  const lines = [];
  for (let i = n; i >= 1; i--) lines.push('*'.repeat(i));
  return lines.join('\n');
}

function diamondOptimized(n) {
  const lines = [];
  for (let i = 1; i <= n; i++) lines.push(pyramidRow(i, n));
  for (let i = n - 1; i >= 1; i--) lines.push(pyramidRow(i, n));
  return lines.join('\n');
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Array.from (declarative, no explicit loop).
 *     Pros: compact. Cons: index math (k + 1) is easy to get wrong.
 */
const rightTriangleArrayFrom = (n) =>
  Array.from({ length: Math.max(0, n) }, (_, k) => '*'.repeat(k + 1)).join('\n');

const pyramidArrayFrom = (n) =>
  Array.from({ length: Math.max(0, n) }, (_, k) => pyramidRow(k + 1, n)).join('\n');

/*
 * (b) Diamond with ONE loop using distance from the middle.
 *     Row index r goes 0..2n-2; the middle row is r = n-1.
 *     distance d = |r - (n - 1)|  ->  spaces = d, stars = 2(n - d) - 1.
 *     Pros: no separate halves; shows "symmetry" thinking.
 *     Cons: harder to explain under pressure.
 *
 *     Dry run n = 3 (middle r = 2):
 *       | r | d | spaces | stars |
 *       |---|---|--------|-------|
 *       | 0 | 2 | 2      | 1     |
 *       | 1 | 1 | 1      | 3     |
 *       | 2 | 0 | 0      | 5     |
 *       | 3 | 1 | 1      | 3     |
 *       | 4 | 2 | 2      | 1     |
 */
function diamondSingleLoop(n) {
  const lines = [];
  for (let r = 0; r <= 2 * n - 2; r++) {
    const d = Math.abs(r - (n - 1));
    lines.push(' '.repeat(d) + '*'.repeat(2 * (n - d) - 1));
  }
  return lines.join('\n');
}

/*
 * (c) Grid / coordinate thinking: for every (row, col) decide "star or
 *     space" with a condition. Works for ANY pattern (hollow shapes too).
 *     Hollow square: border cells are stars, inside is space.
 *     Pros: very general. Cons: visits every cell, more conditions.
 */
function hollowSquare(n) {
  const lines = [];
  for (let r = 0; r < n; r++) {
    let row = '';
    for (let c = 0; c < n; c++) {
      const onBorder = r === 0 || r === n - 1 || c === 0 || c === n - 1;
      row += onBorder ? '*' : ' ';
    }
    lines.push(row);
  }
  return lines.join('\n');
}

/*
 * (d) Recursion: triangle(n) = triangle(n - 1) + new last row.
 *     Pros: shows recursive thinking. Cons: no real benefit here.
 */
function rightTriangleRecursive(n) {
  if (n <= 0) return '';
  if (n === 1) return '*';
  return rightTriangleRecursive(n - 1) + '\n' + '*'.repeat(n);
}

/*
 * (e) Printing in Node without newlines: process.stdout.write('*') prints
 *     without a newline (Node only; not in the browser console). Building
 *     a string is portable and testable, so prefer it.
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   If they want to see LOOPS (common with freshers / logic rounds), write
 *   the nested-loop version and explain the "spaces = n - i,
 *   stars = 2i - 1" table. Then say "in real code I'd use repeat()" and show
 *   the optimized version. Always build strings, then console.log once.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Number triangle (1 / 12 / 123)? Same loops, append j instead of '*'.
 * Q2: Right-aligned triangle? spaces = n - i, stars = i.
 * Q3: Hollow pyramid / hollow square? Grid approach: star only on borders.
 * Q4: Floyd's triangle (1 / 2 3 / 4 5 6)? Keep a running counter across rows.
 * Q5: Why not console.log inside the inner loop? Each call prints a NEW
 *     line in JS, so you'd get one star per line.
 * Q6: Complexity? O(n^2) — proportional to the number of characters
 *     printed; you can't do better than the output size.
 * Q7: Pascal's triangle? Each value = sum of the two above (row[j-1] + row[j]).
 */
function numberTriangle(n) {
  const lines = [];
  for (let i = 1; i <= n; i++) {
    let row = '';
    for (let j = 1; j <= i; j++) row += j;
    lines.push(row);
  }
  return lines.join('\n');
}

function floydsTriangle(n) {
  const lines = [];
  let counter = 1;
  for (let i = 1; i <= n; i++) {
    const row = [];
    for (let j = 1; j <= i; j++) row.push(counter++);
    lines.push(row.join(' '));
  }
  return lines.join('\n');
}

function rightAlignedTriangle(n) {
  const lines = [];
  for (let i = 1; i <= n; i++) lines.push(' '.repeat(n - i) + '*'.repeat(i));
  return lines.join('\n');
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. console.log('*') inside the inner loop -> every star on its own line.
 * 2. Pyramid with `i` stars instead of `2i - 1` -> a lopsided shape:
 *      "  *", " **", "***"  (not centered).
 * 3. Diamond repeating the middle row: looping the bottom half from n
 *    instead of n - 1 gives two widest rows.
 * 4. Adding trailing spaces (' '.repeat(...) after the stars) -> tests that
 *    compare strings fail, and the output looks the same so it's hard to see.
 * 5. Off-by-one: `for (let i = 0; i <= n; i++)` prints n + 1 rows (the first
 *    one empty).
 * 6. ' '.repeat(-1) throws RangeError — happens when the space formula is
 *    wrong (e.g. n - i with i > n). A correct formula never goes negative.
 * 7. Forgetting to reset `row = ''` at the start of each outer iteration ->
 *    rows keep growing from the previous row.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label}`);
  if (!ok) console.log(`   expected:\n${expected}\n   got:\n${actual}`);
}

const expected = {
  right4: ['*', '**', '***', '****'].join('\n'),
  pyramid4: ['   *', '  ***', ' *****', '*******'].join('\n'),
  inverted4: ['****', '***', '**', '*'].join('\n'),
  diamond3: ['  *', ' ***', '*****', ' ***', '  *'].join('\n'),
};

for (const fn of [rightTriangleBrute, rightTriangleOptimized, rightTriangleArrayFrom, rightTriangleRecursive]) {
  check(`${fn.name}(4)`, fn(4), expected.right4);
  check(`${fn.name}(0) -> ""`, fn(0), '');
  check(`${fn.name}(1)`, fn(1), '*');
}
for (const fn of [pyramidBrute, pyramidOptimized, pyramidArrayFrom]) {
  check(`${fn.name}(4)`, fn(4), expected.pyramid4);
  check(`${fn.name}(0) -> ""`, fn(0), '');
}
for (const fn of [invertedTriangleBrute, invertedTriangleOptimized]) {
  check(`${fn.name}(4)`, fn(4), expected.inverted4);
  check(`${fn.name}(0) -> ""`, fn(0), '');
}
for (const fn of [diamondBrute, diamondOptimized, diamondSingleLoop]) {
  check(`${fn.name}(3)`, fn(3), expected.diamond3);
  check(`${fn.name}(1)`, fn(1), '*');
  check(`${fn.name}(0) -> ""`, fn(0), '');
}

check('no trailing spaces in pyramid', pyramidOptimized(5).split('\n').every((r) => !r.endsWith(' ')), true);
check('hollowSquare(4)', hollowSquare(4), ['****', '*  *', '*  *', '****'].join('\n'));
check('numberTriangle(3)', numberTriangle(3), ['1', '12', '123'].join('\n'));
check('floydsTriangle(3)', floydsTriangle(3), ['1', '2 3', '4 5 6'].join('\n'));
check('rightAlignedTriangle(3)', rightAlignedTriangle(3), ['  *', ' **', '***'].join('\n'));

console.log('\nRight triangle (4):\n' + rightTriangleOptimized(4));
console.log('\nPyramid (4):\n' + pyramidOptimized(4));
console.log('\nInverted triangle (4):\n' + invertedTriangleOptimized(4));
console.log('\nDiamond (4):\n' + diamondOptimized(4));
