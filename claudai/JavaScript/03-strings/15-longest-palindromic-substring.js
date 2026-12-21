/**
 * ==========================================================================
 * Strings | Q15: Longest Palindromic Substring
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given a string s, return the longest SUBSTRING (contiguous) that is a
 *    palindrome. If several have the same max length, return any (we return
 *    the first one found). (LeetCode 5)
 *
 *    Examples:
 *      longestPalindrome("babad")  -> "bab"  ("aba" is also valid)
 *      longestPalindrome("cbbd")   -> "bb"
 *      longestPalindrome("forgeeksskeegfor") -> "geeksskeeg"
 *
 *    Constraints: 1 <= s.length <= 1000, digits and English letters.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: substring = contiguous (not subsequence!).
 *      Ask: any of the ties OK? case-sensitive? return string or length?
 *    - Identifying the expected output: a string (length >= 1 for non-empty input).
 *    - Thinking about a solution:
 *        * Brute force: check EVERY substring (O(n^2) of them) for being a
 *          palindrome (O(n) each) -> O(n^3).
 *        * Key insight: every palindrome MIRRORS around its center. Instead of
 *          checking substrings, pick each center and EXPAND outward while the
 *          two sides match. There are 2n - 1 centers: n single chars (odd
 *          length, "aba") and n - 1 gaps between chars (even length, "abba").
 *          -> O(n^2) time, O(1) space.
 *        * Also known: DP table O(n^2) time/space; Manacher's O(n) (mention only).
 *    - Edge cases to consider:
 *        * single char "a" -> "a"
 *        * no palindrome longer than 1: "abc" -> "a"
 *        * even-length answer "cbbd" -> "bb" (forgetting even centers = bug)
 *        * whole string is a palindrome "racecar"
 *        * all same chars "aaaa" -> "aaaa"
 *        * empty string "" -> "" (defensive)
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (all substrings, check each) — O(n^3)
// ==========================================================================
/*
 * Logic: for every start i and end j (i <= j), check if s[i..j] is a
 * palindrome with two pointers. Keep the longest.
 * Small optimization: skip the check if this substring isn't longer than the
 * best so far (doesn't change worst-case Big-O).
 *
 * Dry run: "aba"
 *   | i | j | substring | palindrome? | best  |
 *   |---|---|-----------|-------------|-------|
 *   | 0 | 0 | "a"       | yes         | "a"   |
 *   | 0 | 1 | "ab"      | no          | "a"   |
 *   | 0 | 2 | "aba"     | yes         | "aba" |
 *   | 1 | 1 | "b"       | (not longer, skipped)     |
 *   | ...                                          |
 *
 * Time: O(n^3) — ~n^2/2 substrings × O(n) check. n = 1000 -> ~10^9 steps:
 *   too slow. Doubling n makes it 8x slower.
 * Space: O(1) — only indices (we slice once at the end).
 */
function isPalindromeRange(s, left, right) {
  while (left < right) {
    if (s[left] !== s[right]) return false;
    left++;
    right--;
  }
  return true;
}

function longestPalindromeBrute(s) {
  let bestStart = 0;
  let bestLen = s.length ? 1 : 0;
  for (let i = 0; i < s.length; i++) {
    for (let j = i; j < s.length; j++) {
      const len = j - i + 1;
      if (len > bestLen && isPalindromeRange(s, i, j)) {
        bestStart = i;
        bestLen = len;
      }
    }
  }
  return s.slice(bestStart, bestStart + bestLen);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (expand around center) — O(n^2) time, O(1) space
// ==========================================================================
/*
 * Why approach 1 can be improved: it re-checks the same inner characters again
 * and again. To know "xbabx" is a palindrome we only need "bab" (already known)
 * plus one new comparison x === x. Expanding from the center reuses that
 * knowledge: each step outward costs O(1).
 *
 * Logic:
 *   for each index i:
 *     len1 = expand(i, i)       // odd palindromes, center is a char
 *     len2 = expand(i, i + 1)   // even palindromes, center is the gap
 *     keep the longer; update best start/length.
 *   expand(l, r): while l >= 0, r < n, s[l] === s[r]: l--, r++.
 *                 return r - l - 1   (the loop overshoots by one on each side)
 *
 * Dry run: "cbbd"
 *   | i | odd expand (i,i)  | even expand (i,i+1)        | best   |
 *   |---|-------------------|----------------------------|--------|
 *   | 0 | "c" len 1         | c != b -> len 0            | "c"    |
 *   | 1 | "b" len 1         | b == b -> "bb"; c != d stop -> len 2 | "bb" |
 *   | 2 | "b" len 1         | b != d -> len 0            | "bb"   |
 *   | 3 | "d" len 1         | out of range -> len 0      | "bb"   |
 *
 * Computing the start from a center: start = i - Math.floor((len - 1) / 2)
 *   odd  len 3 at i=1 ("bab" in "babad"): start = 1 - 1 = 0
 *   even len 2 at i=1 ("bb" in "cbbd"):   start = 1 - 0 = 1
 *
 * Time: O(n^2) — 2n - 1 centers, each expansion up to O(n). In practice much
 *   faster because most expansions stop after a step or two.
 * Space: O(1) — a few integers.
 *
 * WHY it works: every palindrome has exactly one center (char or gap). By
 * trying all centers and expanding as far as possible, we are guaranteed to
 * find the maximal palindrome around each center — so the global longest too.
 */
function expandAroundCenter(s, left, right) {
  while (left >= 0 && right < s.length && s[left] === s[right]) {
    left--;
    right++;
  }
  return right - left - 1; // length of the palindrome found
}

function longestPalindromeOptimized(s) {
  if (s.length < 2) return s;
  let start = 0;
  let maxLen = 1;
  for (let i = 0; i < s.length; i++) {
    const odd = expandAroundCenter(s, i, i);
    const even = expandAroundCenter(s, i, i + 1);
    const len = Math.max(odd, even);
    if (len > maxLen) {
      maxLen = len;
      start = i - Math.floor((len - 1) / 2);
    }
  }
  return s.slice(start, start + maxLen);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================

// 4a. Dynamic Programming — dp[i][j] = true if s[i..j] is a palindrome.
//     Rule: dp[i][j] = s[i] === s[j] && (j - i < 3 || dp[i+1][j-1]).
//     Fill by increasing length (or i from the end) so dp[i+1][j-1] is ready.
//     Pros: classic DP teaching example; table can answer "is s[i..j] a
//     palindrome?" for ANY range in O(1) afterwards (useful for palindrome
//     partitioning). Cons: O(n^2) SPACE — 1000x1000 = 1M cells.
function longestPalindromeDP(s) {
  const n = s.length;
  if (n < 2) return s;
  const dp = Array.from({ length: n }, () => new Array(n).fill(false));
  let start = 0;
  let maxLen = 1;
  for (let i = n - 1; i >= 0; i--) {
    for (let j = i; j < n; j++) {
      if (s[i] === s[j] && (j - i < 3 || dp[i + 1][j - 1])) {
        dp[i][j] = true;
        if (j - i + 1 > maxLen) {
          maxLen = j - i + 1;
          start = i;
        }
      }
    }
  }
  return s.slice(start, start + maxLen);
}
/*
 * Why `j - i < 3`: lengths 1, 2, 3 only need the two ends to match
 * ("a", "aa", "aba") — the inside is empty or a single char.
 */

// 4b. Manacher's algorithm — O(n) time. Transforms s into "^#a#b#a#$" so all
//     palindromes are odd, and reuses mirror information around the
//     rightmost palindrome. Pros: linear. Cons: hard to derive in 45 minutes;
//     just MENTION it unless the role is algorithm-heavy.
function longestPalindromeManacher(s) {
  if (s.length < 2) return s;
  const t = '^#' + s.split('').join('#') + '#$';
  const p = new Array(t.length).fill(0);
  let center = 0;
  let right = 0;
  for (let i = 1; i < t.length - 1; i++) {
    const mirror = 2 * center - i;
    if (i < right) p[i] = Math.min(right - i, p[mirror]);
    while (t[i + p[i] + 1] === t[i - p[i] - 1]) p[i]++;
    if (i + p[i] > right) {
      center = i;
      right = i + p[i];
    }
  }
  let maxLen = 0;
  let centerIndex = 0;
  for (let i = 1; i < t.length - 1; i++) {
    if (p[i] > maxLen) {
      maxLen = p[i];
      centerIndex = i;
    }
  }
  const start = (centerIndex - maxLen) / 2;
  return s.slice(start, start + maxLen);
}
/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Expand around center (Approach 2). Explain the brute force and its O(n^3)
 *   first, then the "palindromes mirror around a center" insight, and stress
 *   BOTH odd and even centers. Mention DP (O(n^2) space) and Manacher (O(n))
 *   as known alternatives.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Count ALL palindromic substrings (LeetCode 647)?
 * A: Same expand-around-center; add 1 for every successful expansion step.
 *
 * Q: Longest palindromic SUBSEQUENCE (not contiguous, LeetCode 516)?
 * A: Different problem — DP: LPS(i, j) = s[i]===s[j] ? 2 + LPS(i+1, j-1)
 *    : max(LPS(i+1, j), LPS(i, j-1)). O(n^2).
 *
 * Q: Why 2n - 1 centers?
 * A: n characters (odd-length palindromes) + n - 1 gaps (even-length).
 *
 * Q: Can you do better than O(n^2)?
 * A: Manacher's algorithm, O(n). (Implemented above for reference.)
 *
 * Q: Return the length only?
 * A: Return maxLen instead of the slice.
 *
 * Q: Ignore case and non-alphanumerics?
 * A: Cleaning changes indices — either clean and return the cleaned palindrome,
 *    or keep an index map from cleaned positions back to the original.
 */
function countPalindromicSubstrings(s) {
  let count = 0;
  const expand = (l, r) => {
    while (l >= 0 && r < s.length && s[l] === s[r]) {
      count++;
      l--;
      r++;
    }
  };
  for (let i = 0; i < s.length; i++) {
    expand(i, i);
    expand(i, i + 1);
  }
  return count;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Only expanding odd centers (i, i) -> "cbbd" returns "c" instead of "bb".
 * 2. Wrong length after expansion: returning r - l + 1 — the loop has already
 *    moved one step too far on BOTH sides, so it's r - l - 1.
 * 3. Wrong start index: start = i - len / 2 breaks for even lengths
 *    (use i - Math.floor((len - 1) / 2)).
 * 4. Confusing substring with subsequence (different problem, different DP).
 * 5. DP filled in the wrong order: dp[i+1][j-1] not computed yet when reading
 *    it. Iterate i from n-1 down (or by increasing length).
 * 6. Using slice inside the loops for the brute force (creates O(n) strings
 *    each time) — compare by indices and slice once at the end.
 */

// ==========================================================================
// 7. RUN & TEST   (node 15-longest-palindromic-substring.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

// Ties ("bab" vs "aba") can legitimately differ, so we accept any valid answer.
function checkOneOf(label, actual, validAnswers) {
  const ok = validAnswers.includes(actual);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const approaches = {
  longestPalindromeBrute,
  longestPalindromeOptimized,
  longestPalindromeDP,
  longestPalindromeManacher,
};

const cases = [
  ['babad', ['bab', 'aba']],
  ['cbbd', ['bb']],
  ['forgeeksskeegfor', ['geeksskeeg']],
  ['a', ['a']],
  ['abc', ['a', 'b', 'c']],
  ['racecar', ['racecar']],
  ['aaaa', ['aaaa']],
  ['', ['']],
  ['abacdfgdcaba', ['aba']],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, valid] of cases) {
    checkOneOf(`${name}("${input}")`, fn(input), valid);
  }
}

console.log('\n--- Follow-up: count palindromic substrings ---');
check('countPalindromicSubstrings("abc")', countPalindromicSubstrings('abc'), 3);
check('countPalindromicSubstrings("aaa")', countPalindromicSubstrings('aaa'), 6);

console.log('\n--- Larger input sanity check (optimized vs DP) ---');
const big = 'xyz' + 'ab'.repeat(200) + 'a' + 'qrs';
check('optimized === DP on 400+ char input',
  longestPalindromeOptimized(big).length, longestPalindromeDP(big).length);
