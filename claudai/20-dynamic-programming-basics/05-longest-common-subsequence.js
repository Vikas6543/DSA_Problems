/**
 * ==========================================================================
 * Dynamic Programming | Q05: Longest Common Subsequence (LCS)
 * Difficulty: Advanced
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given two strings a and b, return the LENGTH of their longest common
 *    subsequence. A subsequence keeps characters in their original order but
 *    may skip some ("ace" is a subsequence of "abcde"; "aec" is not).
 *    Follow-up: also return one such subsequence (reconstruct it).
 *
 *    Examples:
 *      lcs("abcde", "ace")       -> 3   ("ace")
 *      lcs("abc", "abc")         -> 3   ("abc")
 *      lcs("abc", "def")         -> 0   ("")
 *      lcs("AGGTAB", "GXTXAYB")  -> 4   ("GTAB")
 *
 *    Constraints: 1 <= a.length, b.length <= 1000, lowercase/uppercase letters.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE A DP PROBLEM (two-sequence / 2D string DP):
 *      Two strings (or arrays) + "longest/shortest common ...", "minimum
 *      edits to turn a into b", "is a an interleaving of ..." -> the state is
 *      a PAIR of positions (i in a, j in b), giving a 2D table.
 *      SUBSEQUENCE (can skip) vs SUBSTRING (must be contiguous) — make sure
 *      which one is asked; they have different recurrences.
 *
 *    THE 4 DP THINKING STEPS:
 *      1. STATE      — L(i, j) = LCS length of the PREFIXES a[0..i-1] and
 *                      b[0..j-1] (i and j are lengths, 0..n and 0..m).
 *      2. CHOICE     — look at the last characters a[i-1] and b[j-1]:
 *                      - equal  -> they can both be in the LCS: use them.
 *                      - differ -> at least one of them is NOT in the LCS:
 *                                  drop a's last char OR drop b's last char.
 *      3. RECURRENCE —
 *           if a[i-1] === b[j-1]: L(i, j) = 1 + L(i-1, j-1)
 *           else:                 L(i, j) = max(L(i-1, j), L(i, j-1))
 *      4. BASE CASE  — L(0, j) = L(i, 0) = 0 (an empty string shares nothing).
 *
 *    - Understanding the question: subsequence or substring? Case-sensitive?
 *      Length only, or the actual string? If several LCSs exist, is any one OK?
 *    - Identifying the expected output: a number (and optionally a string).
 *    - Thinking about a solution: generate all subsequences of a and check
 *      each in b (O(2^n * m)) -> recursion on (i, j) (exponential) ->
 *      memo/table O(n * m) -> two rows O(min(n, m)) space.
 *    - Edge cases: an empty string, identical strings, no common chars,
 *      repeated characters, one string much longer than the other.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (plain recursion)
// ==========================================================================
/*
 * Logic: implement the recurrence directly on lengths (i, j).
 *
 * Dry run: a = "abc", b = "ac"
 *   L(3,2): 'c' === 'c' -> 1 + L(2,1)
 *   L(2,1): 'b' vs 'a' differ -> max(L(1,1), L(2,0)=0)
 *   L(1,1): 'a' === 'a' -> 1 + L(0,0) = 1
 *   L(2,1) = 1 -> L(3,2) = 2  ("ac")
 *   On mismatches the two branches overlap heavily (both eventually reach
 *   L(i-1, j-1)), so work explodes.
 *
 * Time: O(2^(n+m)) — each mismatch branches in two, depth up to n + m.
 * Space: O(n + m) — recursion depth.
 */
function lcsRecursive(a, b) {
  const L = (i, j) => {
    if (i === 0 || j === 0) return 0;
    if (a[i - 1] === b[j - 1]) return 1 + L(i - 1, j - 1);
    return Math.max(L(i - 1, j), L(i, j - 1));
  };
  return L(a.length, b.length);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (memoization, then tabulation)
// ==========================================================================
/*
 * Why improve: only (n + 1) * (m + 1) distinct (i, j) pairs exist. Solve
 * each once.
 *
 * 2A. MEMOIZATION — 2D cache, -1 = not computed.
 *     Time: O(n * m). Space: O(n * m) + recursion depth O(n + m).
 *     (For 1000 x 1000 the recursion depth ~2000 is fine in Node.)
 */
function lcsMemo(a, b) {
  const memo = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(-1));
  const L = (i, j) => {
    if (i === 0 || j === 0) return 0;
    if (memo[i][j] !== -1) return memo[i][j];
    memo[i][j] =
      a[i - 1] === b[j - 1] ? 1 + L(i - 1, j - 1) : Math.max(L(i - 1, j), L(i, j - 1));
    return memo[i][j];
  };
  return L(a.length, b.length);
}

/*
 * 2B. TABULATION — table dp of size (n + 1) x (m + 1). Row 0 and column 0
 *     are the base cases (0). Fill row by row: each cell needs the cell
 *     diagonally up-left, the one above and the one to the left.
 *
 *     Dry run: a = "abcde" (rows), b = "ace" (columns)
 *              ""  a   c   e
 *         ""  [ 0,  0,  0,  0 ]
 *         a   [ 0,  1,  1,  1 ]   a==a -> 1 + diag(0)
 *         b   [ 0,  1,  1,  1 ]   mismatches copy max(up, left)
 *         c   [ 0,  1,  2,  2 ]   c==c -> 1 + diag(1)
 *         d   [ 0,  1,  2,  2 ]
 *         e   [ 0,  1,  2,  3 ]   e==e -> 1 + diag(2)   -> answer 3
 *
 *     Time: O(n * m) — one cell each; double both strings -> 4x the work.
 *     Space: O(n * m) — the full table (needed for reconstruction).
 *
 * WHY it works: the last characters either match (then using them is never
 * worse — any LCS can be rearranged to end with that pair) or one of them
 * is useless at the end, so the best answer is the better of the two
 * smaller problems.
 */
function buildLcsTable(a, b) {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (a[i - 1] === b[j - 1]) dp[i][j] = 1 + dp[i - 1][j - 1];
      else dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp;
}

function lcsTabulation(a, b) {
  return buildLcsTable(a, b)[a.length][b.length];
}

/*
 * RECONSTRUCT THE SUBSEQUENCE — walk back from dp[n][m]:
 *   - if a[i-1] === b[j-1]: this char is in the LCS; add it, go diagonal.
 *   - else move toward the larger neighbour (up if dp[i-1][j] >= dp[i][j-1],
 *     otherwise left) — that's where the value came from.
 *   Collect characters backwards, then reverse.
 *
 *   Dry run on the table above, starting at (5, 3):
 *     (5,3) e==e -> take 'e', go (4,2)
 *     (4,2) d vs c -> up dp[3][2]=2 >= left dp[4][1]=1 -> go (3,2)
 *     (3,2) c==c -> take 'c', go (2,1)
 *     (2,1) b vs a -> up dp[1][1]=1 >= left dp[2][0]=0 -> go (1,1)
 *     (1,1) a==a -> take 'a', go (0,0) -> stop
 *   Collected "eca" -> reversed "ace".
 *   Time O(n + m) for the walk (plus the O(n * m) table).
 */
function lcsString(a, b) {
  const dp = buildLcsTable(a, b);
  const chars = [];
  let i = a.length;
  let j = b.length;
  while (i > 0 && j > 0) {
    if (a[i - 1] === b[j - 1]) {
      chars.push(a[i - 1]);
      i--;
      j--;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) {
      i--;
    } else {
      j--;
    }
  }
  return chars.reverse().join('');
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) SPACE-OPTIMISED — two rows. Row i only reads row i - 1, so keep
 *     `prev` and `cur`, swapping after each row. Put the SHORTER string on
 *     the columns: O(n * m) time, O(min(n, m)) space.
 *     Cons: you lose the full table, so you can't reconstruct the string
 *     (Hirschberg's algorithm can, in linear space, but it's advanced).
 */
function lcsOptimal(a, b) {
  if (b.length > a.length) [a, b] = [b, a]; // b = shorter -> fewer columns
  let prev = new Array(b.length + 1).fill(0);
  let cur = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      cur[j] = a[i - 1] === b[j - 1] ? 1 + prev[j - 1] : Math.max(prev[j], cur[j - 1]);
    }
    [prev, cur] = [cur, prev]; // reuse arrays; cur[0] stays 0
  }
  return prev[b.length];
}

/*
 * (b) SINGLE ROW + one saved diagonal — O(min(n, m)) space with one array.
 *     Before overwriting row[j], remember it: it becomes the "diagonal" for
 *     j + 1. Pros: least memory. Cons: easiest to get subtly wrong.
 */
function lcsOneRow(a, b) {
  const row = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let diag = 0; // dp[i-1][j-1]
    for (let j = 1; j <= b.length; j++) {
      const above = row[j]; // dp[i-1][j], about to be overwritten
      row[j] = a[i - 1] === b[j - 1] ? diag + 1 : Math.max(above, row[j - 1]);
      diag = above;
    }
  }
  return row[b.length];
}

/*
 * (c) Brute force over all subsequences of the shorter string — O(2^n * m).
 *     Only for tiny inputs or to verify other solutions.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Explain the state L(i, j) and the match/mismatch recurrence, code the
 *   2D table (2B), then mention the two-row optimisation. If asked for the
 *   string itself, keep the full table and walk back (lcsString).
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Longest common SUBSTRING (contiguous)? -> On a match dp[i][j] =
 *     1 + dp[i-1][j-1]; on a mismatch dp[i][j] = 0 (streak broken). Answer
 *     is the MAX cell, not the last cell.
 * Q2. Minimum deletions to make two strings equal (LeetCode 583)?
 *     -> n + m - 2 * LCS.
 * Q3. Edit distance (insert/delete/replace, LeetCode 72)? -> Same 2D table;
 *     match -> diag; else 1 + min(diag, up, left).
 * Q4. Shortest common supersequence length? -> n + m - LCS.
 * Q5. Longest palindromic subsequence? -> LCS(s, reverse(s)).
 * Q6. Is a a subsequence of b (just yes/no)? -> No DP needed: two pointers,
 *     O(n + m).
 * Q7. Real-world use? -> diff tools (git diff) are built on LCS-like ideas.
 */
function longestCommonSubstring(a, b) {
  let best = 0;
  let prev = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = new Array(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) {
      if (a[i - 1] === b[j - 1]) {
        cur[j] = prev[j - 1] + 1;
        best = Math.max(best, cur[j]);
      }
    }
    prev = cur;
  }
  return best;
}

function minDeletionsToEqual(a, b) {
  return a.length + b.length - 2 * lcsOptimal(a, b);
}

function longestPalindromicSubsequence(s) {
  return lcsOptimal(s, [...s].reverse().join(''));
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Confusing subsequence with substring — resetting to 0 on a mismatch
 *    gives the SUBSTRING answer ("abcde"/"ace" -> 1 instead of 3).
 * 2. Off-by-one indexing: dp uses LENGTHS (i, j), so compare a[i-1] with
 *    b[j-1], not a[i] with b[j].
 * 3. Table of size n x m instead of (n + 1) x (m + 1) — no room for the
 *    empty-prefix base cases.
 * 4. On a match, writing max(up, left) + 1 instead of diag + 1 — can count
 *    the same character twice ("aa" vs "a" would give 2).
 * 5. Reconstructing from a space-optimised (two-row) table — the history is
 *    gone. Keep the full table if you need the string.
 * 6. In the one-row version, forgetting to save the old row[j] before
 *    overwriting it (the diagonal gets lost).
 * 7. Building the result with string concatenation from the end
 *    (s = ch + s) is fine for small inputs; push + reverse + join is O(n).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

// Helper to verify a reconstructed string really is a subsequence.
function isSubsequence(sub, s) {
  let i = 0;
  for (const ch of s) if (i < sub.length && sub[i] === ch) i++;
  return i === sub.length;
}

const approaches = {
  recursive: lcsRecursive,
  memo: lcsMemo,
  tabulation: lcsTabulation,
  optimal: lcsOptimal,
  oneRow: lcsOneRow,
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: abcde / ace`, fn('abcde', 'ace'), 3);
  check(`${name}: abc / abc`, fn('abc', 'abc'), 3);
  check(`${name}: abc / def`, fn('abc', 'def'), 0);
  check(`${name}: AGGTAB / GXTXAYB`, fn('AGGTAB', 'GXTXAYB'), 4);
  check(`${name}: empty string`, fn('', 'abc'), 0);
  check(`${name}: aa / a (no double count)`, fn('aa', 'a'), 1);
  check(`${name}: shorter first`, fn('ace', 'abcde'), 3);
  if (name !== 'recursive') {
    check(`${name}: long strings`, fn('a'.repeat(300) + 'xyz', 'xyz' + 'a'.repeat(200)), 200);
  }
}

console.log('\n--- reconstruct the subsequence ---');
check('string abcde / ace', lcsString('abcde', 'ace'), 'ace');
check('string AGGTAB / GXTXAYB', lcsString('AGGTAB', 'GXTXAYB'), 'GTAB');
check('string no common', lcsString('abc', 'def'), '');
const rebuilt = lcsString('ABCBDAB', 'BDCABA');
check(
  'string ABCBDAB / BDCABA is a valid LCS of length 4',
  rebuilt.length === 4 && isSubsequence(rebuilt, 'ABCBDAB') && isSubsequence(rebuilt, 'BDCABA'),
  true
);

console.log('\n--- follow-ups ---');
check('longest common substring abcde / abfde', longestCommonSubstring('abcde', 'abfde'), 2);
check('substring vs subsequence on abcde / ace', longestCommonSubstring('abcde', 'ace'), 1);
check('min deletions sea / eat', minDeletionsToEqual('sea', 'eat'), 2);
check('longest palindromic subsequence bbbab', longestPalindromicSubsequence('bbbab'), 4);
