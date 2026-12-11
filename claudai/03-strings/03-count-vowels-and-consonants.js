/**
 * ==========================================================================
 * Strings | Q03: Count Vowels and Consonants
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given a string, return how many vowels (a, e, i, o, u) and how many
 *    consonants (other English letters) it contains. Ignore case. Digits,
 *    spaces and punctuation are neither.
 *
 *    Examples:
 *      count("Hello World")   -> { vowels: 3, consonants: 7 }
 *      count("JavaScript!!")  -> { vowels: 3, consonants: 7 }
 *      count("123 ...")       -> { vowels: 0, consonants: 0 }
 *
 *    Constraints: 0 <= length <= 10^5.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: walk the string, classify each char into
 *      vowel / consonant / other. Ask: Is "y" a vowel? (default: no, consonant.)
 *      Uppercase counted? (yes.) Non-English letters (é, ñ)? (default: ignore.)
 *    - Identifying the expected output: an object { vowels, consonants }.
 *    - Thinking about a solution: loop + a vowel lookup. The improvement is HOW
 *      you look up: a string `includes` scan vs a Set with O(1) `has`, and
 *      checking "is it a letter at all" before calling it a consonant.
 *    - Edge cases to consider:
 *        * empty string           -> { 0, 0 }
 *        * only digits / spaces   -> { 0, 0 }
 *        * uppercase "AEIOU"      -> 5 vowels
 *        * the classic bug: counting spaces/digits as consonants
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (loop + if/else with ||)
// ==========================================================================
/*
 * Logic: for each char, lower-case it. If it is one of a/e/i/o/u -> vowel.
 * Else if it is between 'a' and 'z' -> consonant. Else ignore.
 *
 * Dry run: "Hi 2u"
 *   | ch | lower | vowel? | letter? | vowels | consonants |
 *   |----|-------|--------|---------|--------|------------|
 *   | H  |  h    |  no    |  yes    |   0    |    1       |
 *   | i  |  i    |  yes   |   -     |   1    |    1       |
 *   | ' '|  ' '  |  no    |  no     |   1    |    1       |
 *   | 2  |  2    |  no    |  no     |   1    |    1       |
 *   | u  |  u    |  yes   |   -     |   2    |    1       |
 *
 * Time: O(n) — one look at each char; each check is constant work.
 * Space: O(1) — two counters only.
 */
function countVowelsConsonantsBrute(str) {
  let vowels = 0;
  let consonants = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i].toLowerCase();
    if (ch === 'a' || ch === 'e' || ch === 'i' || ch === 'o' || ch === 'u') {
      vowels++;
    } else if (ch >= 'a' && ch <= 'z') {
      consonants++;
    }
  }
  return { vowels, consonants };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Set lookup + for...of, cleaner and extensible)
// ==========================================================================
/*
 * Why approach 1 can be improved:
 *   - The long `||` chain is noisy and easy to typo; adding "y" means editing
 *     the condition. Big-O is already optimal (you MUST look at every char),
 *     so "optimized" here means cleaner, constant-time lookups, and reusable.
 *
 * Optimized logic:
 *   - Keep vowels in a Set (O(1) `has`).
 *   - Use a regex test /[a-z]/ to decide "is a letter".
 *   - for...of iterates characters directly (unicode-safe).
 *
 * Dry run: "Ok!" -> 'o' in set -> vowels=1; 'k' letter -> consonants=1;
 *   '!' not letter -> skip. Result {1, 1}.
 *
 * Time: O(n). Space: O(1) — the Set has a fixed 5 items regardless of input.
 *
 * WHY it works: same classification, but each rule lives in one place
 * (VOWELS set, LETTER regex), so it's readable and easy to change.
 */
const VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);
const LETTER = /^[a-z]$/;

function countVowelsConsonantsOptimized(str) {
  let vowels = 0;
  let consonants = 0;
  for (const raw of str) {
    const ch = raw.toLowerCase();
    if (VOWELS.has(ch)) vowels++;
    else if (LETTER.test(ch)) consonants++;
  }
  return { vowels, consonants };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================

// 4a. Regex match — count with .match(). Note `|| []` because match returns
//     null when nothing is found.
//     Pros: very short. Cons: two passes; regex can be less obvious to read.
function countVowelsConsonantsRegex(str) {
  const vowels = (str.match(/[aeiou]/gi) || []).length;
  const consonants = (str.match(/[b-df-hj-np-tv-z]/gi) || []).length;
  return { vowels, consonants };
}

// 4b. reduce — functional accumulator.
//     Pros: no mutable outer variables. Cons: object accumulator is slightly
//     heavier to read.
function countVowelsConsonantsReduce(str) {
  return [...str.toLowerCase()].reduce(
    (acc, ch) => {
      if ('aeiou'.includes(ch)) acc.vowels++;
      else if (ch >= 'a' && ch <= 'z') acc.consonants++;
      return acc;
    },
    { vowels: 0, consonants: 0 }
  );
}

// 4c. filter — count vowels and letters, consonants = letters - vowels.
//     Pros: declarative. Cons: builds intermediate arrays (O(n) space).
function countVowelsConsonantsFilter(str) {
  const letters = [...str.toLowerCase()].filter((ch) => ch >= 'a' && ch <= 'z');
  const vowels = letters.filter((ch) => VOWELS.has(ch)).length;
  return { vowels, consonants: letters.length - vowels };
}
/*
 * Note on 'aeiou'.includes(ch): fine for single chars, but includes('') is
 * TRUE for an empty string — never call it with an empty value.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   The Set + for...of version (Approach 2). It is O(n)/O(1), reads clearly,
 *   and you can mention the regex one-liner as a quick alternative.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Return the count of EACH vowel ({a:1, e:2, ...})?
 * A: Use an object/Map counter keyed by vowel (see Q04 character frequency).
 *
 * Q: Treat "y" as a vowel?
 * A: Add 'y' to the Set — that's why a Set is nicer than an || chain.
 *
 * Q: Support accented letters (é, ü)?
 * A: Normalize: ch.normalize('NFD').replace(/\p{M}/gu, '') strips accents
 *    first; use /\p{L}/u to detect any letter.
 *
 * Q: Count digits, spaces and special characters too?
 * A: Add more branches: /\d/ -> digits, /\s/ -> spaces, else -> special.
 *
 * Q: Remove all vowels from a string?
 * A: str.replace(/[aeiou]/gi, '').
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Counting everything that's not a vowel as a consonant:
 *      else consonants++;   // spaces, digits, "!" become consonants (wrong)
 * 2. Forgetting case: 'A' not matching 'a' -> "AEIOU" gives 0 vowels.
 * 3. str.match(/[aeiou]/g).length throws when there are no vowels (match -> null).
 * 4. Forgetting the `g` flag -> match returns only the first match.
 * 5. Using `in` with an array: 'a' in ['a','e'] checks INDEXES, not values -> false.
 * 6. Calling toLowerCase() inside the loop on the WHOLE string each time -> O(n^2).
 */

// ==========================================================================
// 7. RUN & TEST   (node 03-count-vowels-and-consonants.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const approaches = {
  countVowelsConsonantsBrute,
  countVowelsConsonantsOptimized,
  countVowelsConsonantsRegex,
  countVowelsConsonantsReduce,
  countVowelsConsonantsFilter,
};

const cases = [
  ['Hello World', { vowels: 3, consonants: 7 }],
  ['JavaScript!!', { vowels: 3, consonants: 7 }],
  ['123 ...', { vowels: 0, consonants: 0 }],
  ['', { vowels: 0, consonants: 0 }],
  ['AEIOU', { vowels: 5, consonants: 0 }],
  ['rhythm', { vowels: 0, consonants: 6 }],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}("${input}")`, fn(input), expected);
  }
}
