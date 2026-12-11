/**
 * ==========================================================================
 * Strings | Q12: Longest Common Prefix
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array of strings, return the longest prefix that ALL of them
 *    share. If there is none, return "". (LeetCode 14)
 *
 *    Examples:
 *      lcp(["flower", "flow", "flight"])   -> "fl"
 *      lcp(["dog", "racecar", "car"])      -> ""
 *      lcp(["interview", "internet", "interval"]) -> "inter"
 *
 *    Constraints: 1 <= strs.length <= 200, 0 <= strs[i].length <= 200.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a PREFIX starts at index 0. We want the
 *      longest start that every word has. Ask: can the array be empty? Can a
 *      string be empty? Case-sensitive?
 *    - Identifying the expected output: a string (possibly "").
 *    - Thinking about a solution: the answer can never be longer than the
 *      SHORTEST string. Two natural ideas:
 *        1. Horizontal: take the first word as the prefix, shrink it until
 *           every other word starts with it.
 *        2. Vertical: compare column by column (index 0 of all words, then
 *           index 1, ...) and stop at the first mismatch — stops earliest.
 *      Neat trick: sort the array — only the first and last words need
 *      comparing (they're the most different).
 *    - Edge cases to consider:
 *        * [] -> ""            * [""] or ["", "a"] -> ""
 *        * ["alone"] -> "alone"
 *        * one word is a prefix of the others: ["ab", "abc"] -> "ab"
 *        * identical words -> the whole word
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (horizontal scanning, shrink the prefix)
// ==========================================================================
/*
 * Logic: prefix = strs[0]. For every other word, while the word does not
 * start with prefix, drop the last char of prefix. If prefix becomes "" -> stop.
 *
 * Dry run: ["flower", "flow", "flight"]
 *   prefix = "flower"
 *   "flow":   "flower" no -> "flowe" no -> "flow" yes
 *   "flight": "flow" no -> "flo" no -> "fl" yes
 *   answer "fl"
 *
 * Time: O(S) where S = total number of characters in all strings (each
 *   startsWith check is bounded by the prefix length, and the prefix only
 *   shrinks). Worst case ~ n * m (n words, m = length).
 * Space: O(m) — the prefix string copies made by slice.
 */
function longestCommonPrefixBrute(strs) {
  if (!strs.length) return '';
  let prefix = strs[0];
  for (let i = 1; i < strs.length; i++) {
    while (!strs[i].startsWith(prefix)) {
      prefix = prefix.slice(0, -1);
      if (prefix === '') return '';
    }
  }
  return prefix;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (vertical scanning, column by column)
// ==========================================================================
/*
 * Why approach 1 can be improved: if the first word is very long but another
 * word differs at index 0, approach 1 still shrinks one char at a time (and
 * repeatedly re-checks startsWith). Vertical scanning stops at the FIRST
 * column where any word differs or ends.
 *
 * Logic:
 *   for col = 0 .. strs[0].length - 1:
 *     ch = strs[0][col]
 *     for each other word: if col === word.length or word[col] !== ch
 *        -> return strs[0].slice(0, col)
 *   return strs[0]   (first word is entirely a prefix of all others)
 *
 * Dry run: ["flower", "flow", "flight"]
 *   | col | strs[0][col] | flow | flight | result       |
 *   |-----|-------------|------|--------|--------------|
 *   |  0  | f           | f    | f      | continue     |
 *   |  1  | l           | l    | l      | continue     |
 *   |  2  | o           | o    | i      | return "fl"  |
 *
 * Time: O(S) worst case, but it does only n * (answerLength + 1) comparisons —
 *   it never looks beyond the first mismatch column.
 * Space: O(1) — besides the final slice.
 *
 * WHY it works: a common prefix of length k means columns 0..k-1 are equal in
 * every word. The first column that fails is exactly where the prefix ends.
 */
function longestCommonPrefixOptimized(strs) {
  if (!strs.length) return '';
  const first = strs[0];
  for (let col = 0; col < first.length; col++) {
    const ch = first[col];
    for (let i = 1; i < strs.length; i++) {
      if (col === strs[i].length || strs[i][col] !== ch) {
        return first.slice(0, col);
      }
    }
  }
  return first;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================

// 4a. Sort, then compare only first and last.
//     After lexicographic sort, the first and last words differ the MOST; any
//     prefix they share is shared by everything in between.
//     Pros: very short and clever. Cons: O(S log n) for sorting — slower in
//     theory; sort() mutates, so copy the array.
function longestCommonPrefixSort(strs) {
  if (!strs.length) return '';
  const sorted = [...strs].sort();
  const a = sorted[0];
  const b = sorted[sorted.length - 1];
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(0, i);
}

// 4b. reduce — pairwise LCP folded across the array (horizontal, functional).
function lcpOfTwo(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return a.slice(0, i);
}
function longestCommonPrefixReduce(strs) {
  if (!strs.length) return '';
  return strs.reduce((prefix, word) => lcpOfTwo(prefix, word));
}

// 4c. Divide and conquer — LCP(left half) vs LCP(right half).
//     Pros: parallelizable idea, nice recursion practice. Cons: more code,
//     O(m log n) stack/space.
function longestCommonPrefixDivide(strs) {
  if (!strs.length) return '';
  const solve = (lo, hi) => {
    if (lo === hi) return strs[lo];
    const mid = Math.floor((lo + hi) / 2);
    return lcpOfTwo(solve(lo, mid), solve(mid + 1, hi));
  };
  return solve(0, strs.length - 1);
}

// 4d. every() per column — vertical scanning written declaratively.
function longestCommonPrefixEvery(strs) {
  if (!strs.length) return '';
  let i = 0;
  while (i < strs[0].length && strs.every((s) => s[i] === strs[0][i])) i++;
  return strs[0].slice(0, i);
}
/*
 * (A Trie also works: insert all words, walk down while a node has exactly one
 *  child and is not the end of a word. Good when the same set is queried often.)
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Vertical scanning (Approach 2) — simple, early exit, O(1) extra space.
 *   Mention the sort trick as a clever alternative and say why it works.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Longest common SUFFIX?
 * A: Reverse each string, run LCP, reverse the result — or scan columns from
 *    the end.
 *
 * Q: Queries keep coming ("LCP of this new word with the set")?
 * A: Build a Trie once; each query is O(word length).
 *
 * Q: Case-insensitive?
 * A: Compare lower-cased characters; return the slice from the original.
 *
 * Q: Why does the sort trick only compare first and last?
 * A: Sorted order groups words by shared prefixes; if the extremes share a
 *    prefix, everything between them (lexicographically) shares it too.
 *
 * Q: Real-world use?
 * A: Autocomplete, common path of files ("/usr/lib/a", "/usr/lib/b" -> "/usr/lib/"),
 *    routing tables.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Not handling an empty array -> strs[0] is undefined -> crash.
 * 2. Forgetting that another word can be SHORTER than the first: reading
 *    strs[i][col] past its end gives undefined — it works by accident only
 *    because undefined !== ch; be explicit with the length check.
 * 3. Finding common CHARACTERS anywhere instead of a prefix from index 0.
 * 4. Sorting the caller's array in place (sort mutates) — copy first.
 * 5. Using sort trick but forgetting numbers/uppercase sort by UTF-16 code
 *    ("B" < "a") — still correct for LCP, but explain it if asked.
 * 6. Returning the prefix one character too long or short (slice(0, col + 1)).
 */

// ==========================================================================
// 7. RUN & TEST   (node 12-longest-common-prefix.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const approaches = {
  longestCommonPrefixBrute,
  longestCommonPrefixOptimized,
  longestCommonPrefixSort,
  longestCommonPrefixReduce,
  longestCommonPrefixDivide,
  longestCommonPrefixEvery,
};

const cases = [
  [['flower', 'flow', 'flight'], 'fl'],
  [['dog', 'racecar', 'car'], ''],
  [['interview', 'internet', 'interval'], 'inter'],
  [[], ''],
  [[''], ''],
  [['', 'a'], ''],
  [['alone'], 'alone'],
  [['abc', 'ab'], 'ab'],
  [['same', 'same', 'same'], 'same'],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}(${JSON.stringify(input)})`, fn(input), expected);
  }
}

// sort must not mutate the input
const original = ['b', 'a'];
longestCommonPrefixSort(original);
check('longestCommonPrefixSort does not mutate input', original, ['b', 'a']);
