/**
 * ==========================================================================
 * Strings | Q09: Find the Longest Word
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given a sentence, return the longest word. If several words share the
 *    maximum length, return the FIRST one. Ignore punctuation.
 *
 *    Examples:
 *      longestWord("I love JavaScript programming")  -> "programming"
 *      longestWord("fun&!! time")                     -> "time"
 *      longestWord("cat dog")                         -> "cat"  (tie -> first)
 *
 *    Constraints: 0 <= length <= 10^4.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: split into words, track the biggest. Ask:
 *        * Tie -> first, last, or all of them?
 *        * Return the word, its length, or both?
 *        * Does punctuation count ("hello!!!" length 5 or 8)?
 *    - Identifying the expected output: a string ("" for empty input).
 *    - Thinking about a solution: naive = sort words by length (O(w log w)).
 *      Better = one pass keeping the current best (O(n)). Clean punctuation
 *      first with a regex.
 *    - Edge cases to consider:
 *        * empty string / only spaces -> ""
 *        * ties -> first one wins (use `>` not `>=`)
 *        * punctuation glued to words
 *        * multiple spaces between words
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (clean, split, sort by length)
// ==========================================================================
/*
 * Logic: extract words, sort them by length descending, take the first.
 * Array.prototype.sort is STABLE (guaranteed since ES2019), so among equal
 * lengths the original order is kept -> the first longest word wins ties.
 *
 * Dry run: "cat horse dog"
 *   words  -> ["cat", "horse", "dog"]
 *   sorted -> ["horse", "cat", "dog"]  (cat stays before dog: stable)
 *   answer -> "horse"
 *
 * Time: O(n + w log w) — w = number of words; sorting dominates. Doing a full
 *   sort just to find ONE max is wasted work.
 * Space: O(n) — array of words (+ copy for sort).
 */
function extractWords(str) {
  return str.match(/[a-z0-9]+/gi) || []; // letters/digits only, no empty items
}

function longestWordBrute(str) {
  const words = extractWords(str);
  if (words.length === 0) return '';
  return [...words].sort((a, b) => b.length - a.length)[0];
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (single pass, keep the best so far)
// ==========================================================================
/*
 * Why approach 1 can be improved: we only need the maximum, not a full order.
 * Finding a max is always one linear pass.
 *
 * Logic: longest = ""; for each word: if word.length > longest.length -> replace.
 * Using STRICT `>` means a later word of the same length does NOT replace
 * the earlier one -> first longest wins.
 *
 * Dry run: "fun&!! time"
 *   words = ["fun", "time"]
 *   | word | longest before | > ? | longest after |
 *   |------|----------------|-----|---------------|
 *   | fun  | ""             | yes | "fun"         |
 *   | time | "fun"          | yes | "time"        |
 *
 * Time: O(n) — regex scan + one pass over the words.
 * Space: O(n) for the words array (Approach 3c avoids even that).
 */
function longestWordOptimized(str) {
  let longest = '';
  for (const word of extractWords(str)) {
    if (word.length > longest.length) longest = word;
  }
  return longest;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================

// 4a. reduce — functional one-pass max.
//     Pros: concise. Cons: a ternary inside reduce is a bit dense.
function longestWordReduce(str) {
  return extractWords(str).reduce((best, w) => (w.length > best.length ? w : best), '');
}

// 4b. Math.max + find — first get the max length, then find the first word
//     with that length. Pros: very readable. Cons: two passes; spreading a
//     huge array into Math.max(...) can hit the argument-count limit.
function longestWordMathMax(str) {
  const words = extractWords(str);
  if (!words.length) return '';
  const maxLen = Math.max(...words.map((w) => w.length));
  return words.find((w) => w.length === maxLen);
}

// 4c. Character-by-character scan — no regex, no arrays (O(1) extra space
//     besides tracking indices).
function isWordChar(ch) {
  return /[a-z0-9]/i.test(ch);
}
function longestWordScan(str) {
  let bestStart = 0;
  let bestLen = 0;
  let start = -1;
  for (let i = 0; i <= str.length; i++) {
    const inWord = i < str.length && isWordChar(str[i]);
    if (inWord && start === -1) start = i; // a word begins
    if (!inWord && start !== -1) {
      // a word just ended at i - 1
      if (i - start > bestLen) {
        bestLen = i - start;
        bestStart = start;
      }
      start = -1;
    }
  }
  return str.slice(bestStart, bestStart + bestLen);
}

// 4d. Return ALL longest words (tie variant).
function allLongestWords(str) {
  const words = extractWords(str);
  const maxLen = words.reduce((m, w) => Math.max(m, w.length), 0);
  return words.filter((w) => w.length === maxLen);
}
/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 (for...of with `>`) or the reduce one-liner. Mention why sorting
 *   is overkill and how `>` vs `>=` decides tie behaviour.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Return the LAST longest word on ties?
 * A: Change `>` to `>=`.
 *
 * Q: Return the length only?
 * A: Math.max(0, ...words.map(w => w.length)) or the reduce with numbers.
 *
 * Q: Find the shortest word?
 * A: Same pattern with `<` and initial value Infinity (or the first word).
 *
 * Q: Longest word that can be built from a given set of letters?
 * A: For each word, check letter counts against the available frequency map.
 *
 * Q: Support non-English words ("naïve", "привет")?
 * A: Use /[\p{L}\p{N}]+/gu as the word regex.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using `>=` and returning the LAST longest word when "first" was asked.
 * 2. Not cleaning punctuation: "hello!!!" counted as length 8.
 * 3. str.split(' ') with double spaces -> empty strings (harmless for max, but
 *    breaks "shortest word" -> returns "").
 * 4. str.match(...) returning null for "" -> null.length TypeError. Use `|| []`.
 * 5. Sorting the original array in place (sort mutates!) when it's shared.
 * 6. Math.max(...hugeArray) -> RangeError for very large arrays; use a loop.
 */

// ==========================================================================
// 7. RUN & TEST   (node 09-find-the-longest-word.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const approaches = {
  longestWordBrute,
  longestWordOptimized,
  longestWordReduce,
  longestWordMathMax,
  longestWordScan,
};

const cases = [
  ['I love JavaScript programming', 'programming'],
  ['fun&!! time', 'time'],
  ['cat dog', 'cat'],
  ['', ''],
  ['   ', ''],
  ['a  bb   ccc', 'ccc'],
  ['hello!!! hi', 'hello'],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}("${input}")`, fn(input), expected);
  }
}

console.log('\n--- Tie variant ---');
check('allLongestWords("cat dog ox")', allLongestWords('cat dog ox'), ['cat', 'dog']);
check('allLongestWords("")', allLongestWords(''), []);
