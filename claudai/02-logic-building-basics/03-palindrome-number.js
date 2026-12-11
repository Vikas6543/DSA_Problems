/**
 * ==========================================================================
 * Logic Building Basics | Q03: Palindrome Number
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Return true if an integer reads the same forwards and backwards.
 *
 *      121   -> true
 *      -121  -> false   (reads "121-" backwards)
 *      10    -> false   (reads "01")
 *      0     -> true
 *
 *    Constraints: -2^31 <= x <= 2^31 - 1. (LeetCode 9)
 *    Follow-up: can you solve it WITHOUT converting to a string?
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a palindrome equals its own reverse.
 *      Ask: are negatives palindromes? (Usually no, because of the '-').
 *    - Identifying the expected output: boolean.
 *    - Thinking about a solution:
 *        Simplest: compare String(x) with its reverse.
 *        Math: reverse the number (Q02) and compare with the original.
 *        Smarter math: reverse only HALF the digits and compare halves
 *        -> no overflow risk, half the work.
 *    - Quick rejections (cheap checks first):
 *        x < 0                     -> false
 *        x ends with 0 and x != 0  -> false (a number can't START with 0)
 *    - Edge cases: 0, single digit, negatives, trailing zeros, even vs odd
 *      digit count.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (string reverse)
// ==========================================================================
/*
 * Logic: convert to string, reverse, compare.
 *
 * Dry run x = 121:
 *   | step              | value  |
 *   |-------------------|--------|
 *   | String(x)         | "121"  |
 *   | reversed          | "121"  |
 *   | equal?            | true   |
 *
 *   x = -121: "-121" vs "121-" -> false (negatives handled automatically).
 *
 * Time: O(d), d = number of digits — every digit is copied/compared.
 * Space: O(d) — the string, the array and the reversed string.
 */
function isPalindromeBrute(x) {
  const s = String(x);
  return s === s.split('').reverse().join('');
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (reverse HALF the number, no strings)
// ==========================================================================
/*
 * Why approach 1 can be improved: uses extra memory and the interviewer's
 * follow-up forbids strings. Reversing the FULL number could overflow in
 * languages with 32-bit ints.
 *
 * Logic:
 *   1. Reject negatives and numbers ending in 0 (except 0 itself).
 *   2. Pop digits from the right of x and push them onto `rev` until
 *      rev >= x. At that point we've processed half of the digits.
 *   3. Even digit count: x === rev.  Odd digit count: the middle digit ends
 *      up in rev, so drop it: x === Math.floor(rev / 10).
 *
 * Dry run x = 12321 (odd):
 *   | x     | rev  | x > rev? |
 *   |-------|------|----------|
 *   | 12321 | 0    | yes      |
 *   | 1232  | 1    | yes      |
 *   | 123   | 12   | yes      |
 *   | 12    | 123  | no, stop |
 *   x === rev? 12 vs 123 no.  x === floor(123/10) = 12 -> true
 *
 * Dry run x = 1221 (even):
 *   | x    | rev |
 *   |------|-----|
 *   | 1221 | 0   |
 *   | 122  | 1   |
 *   | 12   | 12  | stop -> 12 === 12 -> true
 *
 * Time: O(d/2) = O(log10 x) — only half the digits are processed.
 * Space: O(1).
 * WHY it works: when the reversed half catches up with the remaining half,
 * both represent the same digits if and only if the number is a palindrome.
 * The trailing-zero check is required because rev would never get a
 * leading zero (e.g. 10: rev=0 then x=1, rev=0 -> wrong comparison).
 */
function isPalindromeOptimized(x) {
  if (x < 0 || (x % 10 === 0 && x !== 0)) return false;
  let rev = 0;
  while (x > rev) {
    rev = rev * 10 + (x % 10);
    x = Math.floor(x / 10);
  }
  return x === rev || x === Math.floor(rev / 10);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Full reverse with math (reuse Q02 logic).
 *     Pros: easy to explain. Cons: processes all digits; overflow-prone in
 *     fixed-width languages (fine in JS for safe integers).
 */
function isPalindromeFullReverse(x) {
  if (x < 0) return false;
  let original = x;
  let rev = 0;
  while (original > 0) {
    rev = rev * 10 + (original % 10);
    original = Math.floor(original / 10);
  }
  return rev === x;
}

/*
 * (b) Two pointers on the string — compare first & last chars moving inward.
 *     Pros: stops at the FIRST mismatch; no reversed copy.
 *     Cons: still needs the string.
 */
function isPalindromeTwoPointers(x) {
  const s = String(x);
  let left = 0;
  let right = s.length - 1;
  while (left < right) {
    if (s[left] !== s[right]) return false;
    left++;
    right--;
  }
  return true;
}

/*
 * (c) Compare first and last DIGIT mathematically (peel both ends).
 *     divisor = highest power of 10 <= x. first = floor(x / divisor),
 *     last = x % 10. Remove both and shrink divisor by 100.
 *     Pros: no string, early exit. Cons: trickier to get right.
 */
function isPalindromeEnds(x) {
  if (x < 0) return false;
  let divisor = 1;
  while (Math.floor(x / divisor) >= 10) divisor *= 10;
  while (x > 0) {
    const first = Math.floor(x / divisor);
    const last = x % 10;
    if (first !== last) return false;
    x = Math.floor((x % divisor) / 10); // remove first and last digit
    divisor /= 100;
  }
  return true;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Say the string version in one line to show you know it, then write the
 *   half-reverse (approach 2) because the classic follow-up is "no strings".
 *   Explicitly mention the two early rejections (negative, trailing zero).
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Palindrome STRING ignoring case and non-alphanumerics
 *     ("A man, a plan, a canal: Panama")? Two pointers skipping non-alnum.
 *     (Covered in the strings section.)
 * Q2: Why is the trailing zero check needed in approach 2? See explanation —
 *     10 would otherwise give x = 1, rev = 0 -> floor(0/10)=0... 1 !== 0 OK,
 *     but 110 -> x=1, rev=1 (after "01") -> true (WRONG). Example below.
 * Q3: Next palindrome number greater than n?  Brute: n+1, n+2... until
 *     palindrome. Optimal: mirror the left half and adjust.
 * Q4: Is a number a palindrome in BINARY?  Use x.toString(2) then compare,
 *     or reverse bits with >>/<<.
 * Q5: Complexity in terms of x?  O(log10 x) — the number of digits.
 */
function halfReverseWithoutZeroCheck(x) {
  if (x < 0) return false; // missing trailing-zero check on purpose
  let rev = 0;
  while (x > rev) {
    rev = rev * 10 + (x % 10);
    x = Math.floor(x / 10);
  }
  return x === rev || x === Math.floor(rev / 10);
}

function isBinaryPalindrome(x) {
  const b = x.toString(2);
  return b === [...b].reverse().join('');
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Treating negatives as palindromes by using Math.abs (-121 -> true).
 * 2. Forgetting the trailing-zero rejection in the half-reverse method.
 * 3. Using `while (x > 0)` in the half method -> reverses everything and
 *    compares 0 with the full reverse.
 * 4. Mutating the input and then comparing with it (full reverse): keep a
 *    copy of the original!
 * 5. Using x / 10 without floor -> decimals.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const cases = [
  [121, true],
  [-121, false],
  [10, false],
  [0, true],
  [7, true],
  [1221, true],
  [12321, true],
  [123, false],
  [1001, true],
  [100, false],
  [2147447412, true],
  [2147483647, false],
];
const approaches = { isPalindromeBrute, isPalindromeOptimized, isPalindromeFullReverse, isPalindromeTwoPointers, isPalindromeEnds };

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}(${input})`, fn(input), expected);
  }
}

check('missing zero check: 110 wrongly true', halfReverseWithoutZeroCheck(110), true);
check('binary palindrome 9 (1001)', isBinaryPalindrome(9), true);
check('binary palindrome 10 (1010)', isBinaryPalindrome(10), false);
