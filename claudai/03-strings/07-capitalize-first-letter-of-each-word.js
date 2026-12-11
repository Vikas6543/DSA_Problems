/**
 * ==========================================================================
 * Strings | Q07: Capitalize the First Letter of Each Word
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given a sentence, return it with the first letter of every word in
 *    uppercase ("Title Case"). Keep the original spacing.
 *
 *    Examples:
 *      capitalize("hello world")          -> "Hello World"
 *      capitalize("the quick brown fox")  -> "The Quick Brown Fox"
 *      capitalize("  multiple   spaces ") -> "  Multiple   Spaces "
 *
 *    Constraints: 0 <= length <= 10^4. Words are separated by spaces.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: find the start of each word, uppercase that
 *      one letter. Ask:
 *        * Should the REST of the word be lower-cased? ("hELLO" -> "Hello" or "HELLO"?)
 *          Default here: leave the rest untouched; we show the variant too.
 *        * Must multiple spaces / tabs be preserved?
 *        * What about "don't" or "jean-luc"?
 *    - Identifying the expected output: a new string, same length.
 *    - Thinking about a solution: split by " ", capitalize each piece, join by
 *      " ". Splitting by a single space naturally keeps extra spaces as empty
 *      strings, so spacing is preserved. A one-pass loop ("is previous char a
 *      space?") avoids the arrays.
 *    - Edge cases to consider:
 *        * "" -> ""
 *        * leading / trailing / multiple spaces
 *        * words starting with digits "3d models" -> "3d Models"
 *        * already capitalized words
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (split, map, join)
// ==========================================================================
/*
 * Logic: split on " ", for each word: word[0].toUpperCase() + word.slice(1).
 * Empty pieces (from double spaces) stay empty, then join with " ".
 *
 * Dry run: "hi  there"
 *   split(" ") -> ["hi", "", "there"]
 *   map        -> ["Hi", "", "There"]
 *   join(" ")  -> "Hi  There"   (double space preserved)
 *
 * Time: O(n) — every character is copied a constant number of times.
 * Space: O(n) — the array of words and the new string.
 */
function capitalizeWordsBrute(str) {
  return str
    .split(' ')
    .map((word) => (word.length ? word[0].toUpperCase() + word.slice(1) : word))
    .join(' ');
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (single pass, track "start of word")
// ==========================================================================
/*
 * Why approach 1 can be improved: it creates an array of words and many small
 * strings. It also only treats " " as a separator, not tabs/newlines.
 * Big-O stays O(n), but a single pass is lighter and handles any whitespace.
 *
 * Optimized logic:
 *   - Walk each char. A char starts a word if it is NOT whitespace and the
 *     previous char IS whitespace (or it's the first char).
 *   - Uppercase those, copy everything else as is.
 *
 * Dry run: " a b"
 *   | i | ch  | prev is space? | out    |
 *   |---|-----|----------------|--------|
 *   | 0 | ' ' | (start) yes    | " "    |
 *   | 1 | 'a' | yes            | " A"   |
 *   | 2 | ' ' | no             | " A "  |
 *   | 3 | 'b' | yes            | " A B" |
 *
 * Time: O(n). Space: O(n) for the output (unavoidable — strings are immutable).
 *
 * WHY it works: "start of a word" is fully defined by the previous character,
 * so we only need one boolean of state.
 */
function capitalizeWordsOptimized(str) {
  let result = '';
  let atWordStart = true;
  for (const ch of str) {
    const isSpace = /\s/.test(ch);
    result += atWordStart && !isSpace ? ch.toUpperCase() : ch;
    atWordStart = isSpace;
  }
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================

// 4a. Regex replace — the shortest production answer.
//     \b\w matches a word character at a word boundary. Pros: one line.
//     Cons: \b treats "don't" as two words -> "Don'T". Use (^|\s)\S instead.
function capitalizeWordsRegex(str) {
  return str.replace(/(^|\s)(\S)/g, (match, space, letter) => space + letter.toUpperCase());
}

// 4b. charAt instead of [0] — charAt(0) returns "" for empty strings instead
//     of undefined, so no length check is needed.
function capitalizeWordsCharAt(str) {
  return str
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

// 4c. Proper "Title Case": first letter upper, REST lower.
function toTitleCase(str) {
  return str
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

// 4d. Manual uppercase without toUpperCase() (sometimes asked!): a-z are
//     char codes 97-122; uppercase is 32 less.
function upperCharManual(ch) {
  const code = ch.charCodeAt(0);
  return code >= 97 && code <= 122 ? String.fromCharCode(code - 32) : ch;
}
function capitalizeWordsManual(str) {
  let result = '';
  for (let i = 0; i < str.length; i++) {
    const startOfWord = i === 0 || str[i - 1] === ' ';
    result += startOfWord ? upperCharManual(str[i]) : str[i];
  }
  return result;
}
/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   split(' ') + map + join is the expected answer — say out loud that splitting
 *   on a single space preserves extra spaces. Then mention the regex one-liner
 *   and ask whether the rest of each word should be lower-cased.
 *   (CSS `text-transform: capitalize` does this visually in the browser.)
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Don't capitalize small words (a, an, the, of) unless they are first?
 * A: Keep a Set of small words; in map((w, i) => ...) skip when i > 0 && set.has(w).
 *
 * Q: Convert "hello world" to camelCase / PascalCase / kebab-case?
 * A: camelCase: split, lower first word, capitalize the rest, join(''). (below)
 *
 * Q: Capitalize only the first letter of the whole sentence?
 * A: str.charAt(0).toUpperCase() + str.slice(1).
 *
 * Q: Handle non-English letters (é -> É)?
 * A: toUpperCase() already handles unicode; the manual char-code version does not.
 *
 * Q: How to do it in React for display only?
 * A: CSS text-transform: capitalize — no JS needed, original data unchanged.
 */
function toCamelCase(str) {
  return str
    .trim()
    .split(/\s+/)
    .map((w, i) => (i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join('');
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. word[0].toUpperCase() on an empty piece (double spaces) ->
 *    TypeError: Cannot read properties of undefined. Use charAt(0) or guard.
 * 2. Trying to mutate: word[0] = word[0].toUpperCase() — strings are immutable,
 *    nothing changes.
 * 3. Using split(/\s+/) then join(' ') — collapses spaces, changing the input
 *    when the task says "preserve spacing".
 * 4. Regex /\b\w/g -> "don't" becomes "Don'T" (apostrophe creates a boundary).
 * 5. Forgetting slice(1) — returns only the first letters: "H W".
 * 6. Lower-casing the rest without asking — "iPhone" becomes "Iphone".
 */

// ==========================================================================
// 7. RUN & TEST   (node 07-capitalize-first-letter-of-each-word.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const approaches = {
  capitalizeWordsBrute,
  capitalizeWordsOptimized,
  capitalizeWordsRegex,
  capitalizeWordsCharAt,
  capitalizeWordsManual,
};

const cases = [
  ['hello world', 'Hello World'],
  ['the quick brown fox', 'The Quick Brown Fox'],
  ['  multiple   spaces ', '  Multiple   Spaces '],
  ['', ''],
  ['a', 'A'],
  ["don't stop", "Don't Stop"],
  ['3d models', '3d Models'],
  ['Already Done', 'Already Done'],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}("${input}")`, fn(input), expected);
  }
}

console.log('\n--- Variants ---');
check('toTitleCase("hELLO wORLD")', toTitleCase('hELLO wORLD'), 'Hello World');
check('toCamelCase("Hello big World")', toCamelCase('Hello big World'), 'helloBigWorld');
check('capitalizeWordsOptimized("tab\\tseparated")', capitalizeWordsOptimized('tab\tseparated'), 'Tab\tSeparated');
