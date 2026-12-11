/**
 * ==========================================================================
 * Strings | Q08: Reverse Words in a Sentence
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Variant A (LeetCode 151): reverse the ORDER of words. Remove leading /
 *    trailing spaces and collapse multiple spaces into one.
 *      reverseWords("the sky is blue")      -> "blue is sky the"
 *      reverseWords("  hello world  ")      -> "world hello"
 *      reverseWords("a good   example")     -> "example good a"
 *
 *    Variant B (LeetCode 557): reverse the CHARACTERS of each word but keep
 *    word order and spacing.
 *      reverseEachWord("Let's take it")     -> "s'teL ekat ti"
 *
 *    Constraints: 1 <= length <= 10^4; words are non-space sequences.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: FIRST clarify which variant! "Reverse words"
 *      is ambiguous. Then ask: what about extra spaces? punctuation attached to
 *      words ("hello," stays "hello,")?
 *    - Identifying the expected output: a new string.
 *    - Thinking about a solution: split into words, reverse the array, join.
 *      The trap is extra spaces: split(' ') produces empty strings. Use
 *      trim() + split(/\s+/). Without built-ins: walk from the end and collect
 *      words manually (two pointers).
 *    - Edge cases to consider:
 *        * leading/trailing spaces
 *        * multiple spaces between words
 *        * single word "hello" -> "hello"
 *        * only spaces "   " -> ""
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (manual word collection, then build backwards)
// ==========================================================================
/*
 * Logic (no regex / no split):
 *   1. Walk the string, building `current` word; on a space, push `current`
 *      into `words` if it's not empty.
 *   2. Push the last word.
 *   3. Build the result by iterating `words` from the end.
 *
 * Dry run: " hi  you "
 *   chars: ' ' -> skip (empty), 'h','i' -> "hi", ' ' -> push "hi",
 *          ' ' -> skip, 'y','o','u' -> "you", ' ' -> push "you"
 *   words = ["hi", "you"] -> backwards -> "you hi"
 *
 * Time: O(n) — every char is visited once, then each word once.
 * Space: O(n) — the words array and output.
 */
function reverseWordsBrute(str) {
  const words = [];
  let current = '';
  for (let i = 0; i < str.length; i++) {
    if (str[i] === ' ') {
      if (current) words.push(current);
      current = '';
    } else {
      current += str[i];
    }
  }
  if (current) words.push(current);

  let result = '';
  for (let i = words.length - 1; i >= 0; i--) {
    result += words[i];
    if (i > 0) result += ' ';
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (trim + split(/\s+/) + reverse + join)
// ==========================================================================
/*
 * Why approach 1 can be improved: same O(n), but lots of hand-written code
 * where bugs hide (empty words, trailing space). Built-ins say it in one line.
 *
 * Logic:
 *   trim()          -> remove leading/trailing whitespace
 *   split(/\s+/)    -> split on ONE OR MORE whitespace chars (no empty items)
 *   reverse()       -> reverse the array of words
 *   join(' ')       -> single spaces between words
 *
 * Dry run: "  a good   example "
 *   trim  -> "a good   example"
 *   split -> ["a", "good", "example"]
 *   rev   -> ["example", "good", "a"]
 *   join  -> "example good a"
 *
 * Time: O(n). Space: O(n).
 *
 * WHY trim() is needed: "  a b".split(/\s+/) -> ["", "a", "b"] — a leading
 * separator still creates one empty item at the start.
 * Edge: "   ".trim() is "" and "".split(/\s+/) is [""] -> join gives "" (correct).
 */
function reverseWordsOptimized(str) {
  return str.trim().split(/\s+/).reverse().join(' ');
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================

// 4a. Two pointers from the END — find each word right-to-left and append.
//     Pros: no intermediate words array, single pass; this is the "C-style"
//     answer interviewers like when built-ins are banned.
function reverseWordsTwoPointers(str) {
  let result = '';
  let i = str.length - 1;
  while (i >= 0) {
    while (i >= 0 && str[i] === ' ') i--; // skip spaces
    if (i < 0) break;
    const end = i;
    while (i >= 0 && str[i] !== ' ') i--; // move to start of word
    const word = str.slice(i + 1, end + 1);
    result += result ? ' ' + word : word;
  }
  return result;
}

// 4b. filter(Boolean) — removes empty strings created by split(' ').
function reverseWordsFilter(str) {
  return str.split(' ').filter(Boolean).reverse().join(' ');
}

// 4c. reduce — prepend each word.
function reverseWordsReduce(str) {
  return str
    .trim()
    .split(/\s+/)
    .reduce((acc, word) => (acc ? word + ' ' + acc : word), '');
}

// ---- Variant B: reverse each word, keep order and spacing ----------------

// B1. split(' ') keeps every space position (empty pieces stay empty).
function reverseEachWord(str) {
  return str
    .split(' ')
    .map((w) => [...w].reverse().join(''))
    .join(' ');
}

// B2. "In place" on a char array with two pointers per word (how you'd do it
//     in C/Java). Find each word's [start, end] and swap inward.
function reverseEachWordInPlace(str) {
  const chars = [...str];
  let start = 0;
  for (let end = 0; end <= chars.length; end++) {
    if (end === chars.length || chars[end] === ' ') {
      let l = start;
      let r = end - 1;
      while (l < r) {
        [chars[l], chars[r]] = [chars[r], chars[l]];
        l++;
        r--;
      }
      start = end + 1;
    }
  }
  return chars.join('');
}
/*
 * Classic trick (LeetCode 186, in-place reverse words order):
 *   reverse the WHOLE char array, then reverse each word back.
 *   "the sky" -> "yks eht" -> "sky the". O(n) time, O(1) extra on the array.
 */
function reverseWordsOrderInPlace(str) {
  const chars = [...str];
  const rev = (l, r) => {
    while (l < r) {
      [chars[l], chars[r]] = [chars[r], chars[l]];
      l++;
      r--;
    }
  };
  rev(0, chars.length - 1); // step 1: whole string
  return reverseEachWordInPlace(chars.join('')); // step 2: each word back
}
/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Clarify the variant. For word order: trim().split(/\s+/).reverse().join(' ')
 *   and explain the extra-space handling. If built-ins are banned, use the
 *   two-pointer-from-the-end version or the "reverse all, then each word" trick.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Do it without split/reverse/join?
 * A: Two pointers from the end (4a). O(n).
 *
 * Q: Do it in O(1) extra space?
 * A: Not with JS strings (immutable). With a char array: reverse all, then
 *    reverse each word (reverseWordsOrderInPlace).
 *
 * Q: Keep the original spacing while reversing word order?
 * A: Split with a capturing group: str.split(/(\s+)/) keeps the separators;
 *    reverse that array and join(''). "a  b" -> "b  a".
 *
 * Q: Reverse only words longer than N characters?
 * A: map((w) => w.length > N ? reverse(w) : w).
 *
 * Q: Punctuation should stay at the end ("Hello, world!")?
 * A: Tokenize with a regex like /\w+|[^\w\s]/g and handle punctuation tokens
 *    separately — clarify the exact rules first.
 */
function reverseWordsKeepSpacing(str) {
  return str.split(/(\s+)/).reverse().join('');
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. str.split(' ') with multiple spaces -> empty strings -> output keeps
 *    weird spaces: "a  b".split(' ').reverse().join(' ') -> "b  a".
 * 2. Forgetting trim(): "  a".split(/\s+/) -> ["", "a"] -> "a " (trailing space).
 * 3. Reversing the whole string instead of the word order:
 *    "the sky" -> "yks eht" (that's only step 1 of the in-place trick).
 * 4. Building the result with a trailing space and forgetting to remove it.
 * 5. Not asking which variant (order vs each word) — a huge red flag.
 * 6. Using split('') to reverse each word -> breaks emojis; use [...word].
 */

// ==========================================================================
// 7. RUN & TEST   (node 08-reverse-words-in-a-sentence.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const orderApproaches = {
  reverseWordsBrute,
  reverseWordsOptimized,
  reverseWordsTwoPointers,
  reverseWordsFilter,
  reverseWordsReduce,
};

const orderCases = [
  ['the sky is blue', 'blue is sky the'],
  ['  hello world  ', 'world hello'],
  ['a good   example', 'example good a'],
  ['hello', 'hello'],
  ['   ', ''],
];

console.log('--- Variant A: reverse word order ---');
for (const [name, fn] of Object.entries(orderApproaches)) {
  for (const [input, expected] of orderCases) {
    check(`${name}("${input}")`, fn(input), expected);
  }
}
check('reverseWordsOrderInPlace("the sky is blue")', reverseWordsOrderInPlace('the sky is blue'), 'blue is sky the');

console.log('\n--- Variant B: reverse each word ---');
const eachCases = [
  ["Let's take it", "s'teL ekat ti"],
  ['God Ding', 'doG gniD'],
  ['a  b', 'a  b'],
  ['', ''],
];
for (const fn of [reverseEachWord, reverseEachWordInPlace]) {
  for (const [input, expected] of eachCases) {
    check(`${fn.name}("${input}")`, fn(input), expected);
  }
}

console.log('\n--- Follow-up: keep spacing ---');
check('reverseWordsKeepSpacing("a  b c")', reverseWordsKeepSpacing('a  b c'), 'c b  a');
