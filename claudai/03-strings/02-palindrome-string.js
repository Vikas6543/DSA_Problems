/**
 * ==========================================================================
 * Strings | Q02: Palindrome String
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A palindrome reads the same forwards and backwards. Write a function that
 *    returns true if the string is a palindrome.
 *
 *    Variant asked most often (LeetCode 125 "Valid Palindrome"): ignore case
 *    and ignore every character that is not a letter or digit.
 *
 *    Examples:
 *      isPalindrome("racecar")                         -> true
 *      isPalindrome("hello")                           -> false
 *      isPalindrome("A man, a plan, a canal: Panama")  -> true  (cleaned: "amanaplanacanalpanama")
 *      isPalindrome("race a car")                      -> false
 *
 *    Constraints: 0 <= length <= 2 * 10^5, printable ASCII.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "Is the string equal to its reverse?"
 *      Ask: Case-sensitive? Ignore spaces/punctuation? Is "" a palindrome
 *      (usually yes)? Unicode letters?
 *    - Identifying the expected output: a boolean.
 *    - Thinking about a solution: simplest = clean the string, reverse it,
 *      compare. Better = two pointers from both ends, no extra string, and you
 *      can stop at the FIRST mismatch.
 *    - Edge cases to consider:
 *        * ""            -> true
 *        * "a"           -> true
 *        * ".,!"         -> true (nothing left after cleaning)
 *        * "0P"          -> false (digits count; "0" != "p")
 *        * "Aa"          -> true when ignoring case
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (clean, reverse, compare)
// ==========================================================================
/*
 * Logic:
 *   1. Lower-case the string.
 *   2. Remove everything that is not a-z or 0-9 (regex /[^a-z0-9]/g).
 *   3. Reverse the cleaned string and compare with the cleaned string.
 *
 * Dry run: "Ab,a"
 *   lower    -> "ab,a"
 *   cleaned  -> "aba"
 *   reversed -> "aba"
 *   equal?   -> true
 *
 * Time: O(n) — cleaning, reversing and comparing each walk the string once
 *   (3 passes, still linear: double the input, double the work).
 * Space: O(n) — we build the cleaned string, an array, and the reversed string.
 */
function isPalindromeBrute(str) {
  const cleaned = str.toLowerCase().replace(/[^a-z0-9]/g, '');
  const reversed = cleaned.split('').reverse().join('');
  return cleaned === reversed;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (two pointers, skip non-alphanumerics, O(1) space)
// ==========================================================================
/*
 * Why approach 1 can be improved:
 *   - It allocates 3 new strings/arrays (O(n) extra memory).
 *   - It always processes the whole string, even if the very first and last
 *     characters already differ.
 *
 * Optimized logic:
 *   - left = 0, right = n - 1.
 *   - Move left forward while it points at a non-alphanumeric char.
 *   - Move right backward while it points at a non-alphanumeric char.
 *   - Compare lower-cased chars; if different -> false (early exit).
 *   - Otherwise move both pointers inward. If they meet -> true.
 *
 * Dry run: "A, b a"   (indices 0..5: A , _ b _ a)
 *   | L | R | str[L] | str[R] | action                    |
 *   |---|---|--------|--------|---------------------------|
 *   | 0 | 5 |  "A"   |  "a"   | equal (ignoring case) L++,R-- |
 *   | 1 | 4 |  ","   |  " "   | skip L -> 2 -> 3, skip R -> 3 |
 *   | 3 | 3 |  "b"   |  "b"   | equal, L=4, R=2 -> loop ends -> true |
 *
 * Time: O(n) — each pointer moves at most n steps in total.
 * Space: O(1) — only two integers, no new strings.
 *
 * WHY it works: a palindrome is symmetric, so char i must equal char n-1-i.
 * Pointers check those mirrored pairs directly without building anything.
 */
function isAlphaNumeric(ch) {
  const code = ch.charCodeAt(0);
  return (
    (code >= 48 && code <= 57) || // 0-9
    (code >= 65 && code <= 90) || // A-Z
    (code >= 97 && code <= 122) // a-z
  );
}

function isPalindromeOptimized(str) {
  let left = 0;
  let right = str.length - 1;

  while (left < right) {
    while (left < right && !isAlphaNumeric(str[left])) left++;
    while (left < right && !isAlphaNumeric(str[right])) right--;

    if (str[left].toLowerCase() !== str[right].toLowerCase()) return false;
    left++;
    right--;
  }
  return true;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================

// 4a. Strict palindrome (no cleaning, case-sensitive) — two pointers.
//     Use when the interviewer says "exact characters".
function isPalindromeStrict(str) {
  for (let i = 0, j = str.length - 1; i < j; i++, j--) {
    if (str[i] !== str[j]) return false;
  }
  return true;
}

// 4b. every() on the first half — compact and functional.
//     Pros: one-liner-ish, stops early. Cons: still needs a cleaned copy.
function isPalindromeEvery(str) {
  const s = str.toLowerCase().replace(/[^a-z0-9]/g, '');
  return [...s].slice(0, Math.floor(s.length / 2)).every((ch, i) => ch === s[s.length - 1 - i]);
}

// 4c. Recursion — compare ends, recurse on the middle.
//     Pros: elegant. Cons: O(n) call stack + slice copies -> O(n^2) time.
function isPalindromeRecursive(str) {
  const s = str.toLowerCase().replace(/[^a-z0-9]/g, '');
  const helper = (l, r) => {
    if (l >= r) return true;
    if (s[l] !== s[r]) return false;
    return helper(l + 1, r - 1);
  };
  return helper(0, s.length - 1);
}
/*
 * (4c uses indices instead of slice, so time is O(n) — but stack depth is n/2.)
 *
 * 4d. Unicode-aware cleaning: replace(/[^\p{L}\p{N}]/gu, '') keeps letters and
 *     digits of ANY language ("ÉtÉ" style input). Mention it as an improvement.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Say the brute force in one sentence (clean + reverse + compare), then code
 *   the two-pointer version: O(n) time, O(1) space, early exit. That is the
 *   answer interviewers are looking for.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Valid Palindrome II — can it become a palindrome by deleting AT MOST one char?
 * A: Two pointers; at the first mismatch try skipping left OR skipping right and
 *    check if the remaining range is a palindrome. O(n). (Implemented below.)
 *
 * Q: Check if a NUMBER is a palindrome without converting to string?
 * A: Reverse half the digits with % 10 and Math.floor(x / 10), compare halves.
 *
 * Q: Can any permutation of the string form a palindrome?
 * A: Count chars; at most ONE character may have an odd count.
 *
 * Q: Longest palindromic substring?
 * A: Expand around center, O(n^2) — see Q15.
 *
 * Q: Why not just use regex + reverse in production?
 * A: Fine for short strings; two pointers is better for huge inputs or hot paths.
 */
function validPalindromeII(s) {
  const isPal = (l, r) => {
    while (l < r) {
      if (s[l] !== s[r]) return false;
      l++;
      r--;
    }
    return true;
  };
  let l = 0;
  let r = s.length - 1;
  while (l < r) {
    if (s[l] !== s[r]) return isPal(l + 1, r) || isPal(l, r - 1);
    l++;
    r--;
  }
  return true;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting the `g` flag: str.replace(/[^a-z0-9]/, '') removes only the
 *    FIRST bad character.
 * 2. Cleaning before lower-casing with /[^a-z0-9]/ -> removes ALL capital letters.
 *    Lower-case first, or use /[^a-z0-9]/gi.
 * 3. Removing digits too (/[^a-z]/) — "0P" and "12321" then give wrong answers.
 * 4. In the inner skip loops, forgetting `left < right` -> pointer runs past
 *    the end on input like ".,".
 * 5. Looping the whole string (i < n) instead of half (i < j) — still correct but
 *    does double work; interviewers notice.
 * 6. Comparing with `==` against an array: cleaned == cleaned.split('').reverse()
 *    — forgot join(''), compares a string to an array.
 */

// ==========================================================================
// 7. RUN & TEST   (node 02-palindrome-string.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const cleanedApproaches = {
  isPalindromeBrute,
  isPalindromeOptimized,
  isPalindromeEvery,
  isPalindromeRecursive,
};

const cases = [
  ['racecar', true],
  ['hello', false],
  ['A man, a plan, a canal: Panama', true],
  ['race a car', false],
  ['', true],
  ['a', true],
  ['.,!', true],
  ['0P', false],
  ['Aa', true],
  ['No lemon, no melon', true],
];

for (const [name, fn] of Object.entries(cleanedApproaches)) {
  for (const [input, expected] of cases) {
    check(`${name}("${input}")`, fn(input), expected);
  }
}

console.log('\n--- Strict (exact chars) ---');
check('isPalindromeStrict("abba")', isPalindromeStrict('abba'), true);
check('isPalindromeStrict("Abba")', isPalindromeStrict('Abba'), false);

console.log('\n--- Follow-up: Valid Palindrome II ---');
check('validPalindromeII("abca")', validPalindromeII('abca'), true);
check('validPalindromeII("abc")', validPalindromeII('abc'), false);
check('validPalindromeII("deeee")', validPalindromeII('deeee'), true);
