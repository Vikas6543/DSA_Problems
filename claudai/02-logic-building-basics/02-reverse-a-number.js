/**
 * ==========================================================================
 * Logic Building Basics | Q02: Reverse a Number
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an integer n, return the number with its digits reversed.
 *    Keep the sign. Trailing zeros disappear (they become leading zeros).
 *
 *      12345  -> 54321
 *      -123   -> -321
 *      1200   -> 21
 *      0      -> 0
 *
 *    Constraints: n is an integer within the safe integer range.
 *    Variation (LeetCode 7): return 0 if the result overflows a 32-bit
 *    signed integer [-2^31, 2^31 - 1].
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a NUMBER in, a NUMBER out (not a string).
 *      Ask: how to handle negatives? Trailing zeros? 32-bit overflow?
 *      Decimals allowed?
 *    - Identifying the expected output: a number with the same sign.
 *    - Thinking about a solution:
 *        Idea 1 (easy): convert to string, reverse, convert back.
 *        Idea 2 (math, what interviewers want): peel off the LAST digit with
 *        `% 10`, append it to the result with `result * 10 + digit`, then
 *        drop the last digit with `Math.trunc(n / 10)`. Repeat until n is 0.
 *    - Edge cases: 0, negative numbers, trailing zeros, single digit,
 *      overflow (variation), -0 (Math.sign(-0) is -0!).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (string conversion)
// ==========================================================================
/*
 * Logic: take the absolute value, turn it into a string, split into chars,
 * reverse, join, parse back to a number, re-apply the sign.
 *
 * Dry run n = -1200:
 *   | step                    | value       |
 *   |-------------------------|-------------|
 *   | Math.abs                | 1200        |
 *   | String -> split         | ['1','2','0','0'] |
 *   | reverse -> join         | '0021'      |
 *   | Number                  | 21          |
 *   | apply sign (n < 0)      | -21         |
 *
 * Time: O(d) where d = number of digits (= O(log10 n)). Each digit is
 *       handled a constant number of times; a number with twice as many
 *       digits takes twice as long.
 * Space: O(d) — the string and the array of characters.
 */
function reverseNumberBrute(n) {
  const reversed = Number(String(Math.abs(n)).split('').reverse().join(''));
  return n < 0 ? -reversed : reversed;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (pure math with % and / 10)
// ==========================================================================
/*
 * Why approach 1 can be improved: it allocates a string and an array.
 * The math approach uses O(1) extra space and shows you understand digits.
 *
 * Logic:
 *   result = 0
 *   while n != 0:
 *       digit  = n % 10          // last digit
 *       result = result * 10 + digit   // shift left, append digit
 *       n      = trunc(n / 10)   // drop last digit
 *
 * Negatives: work on the absolute value, then apply the sign. (In JS,
 * -123 % 10 is -3, so the loop would ALSO work directly on negatives
 * with Math.trunc, but using abs keeps it clearer.)
 *
 * Dry run n = 1234:
 *   | n    | digit | result           |
 *   |------|-------|------------------|
 *   | 1234 | 4     | 0*10 + 4 = 4     |
 *   | 123  | 3     | 4*10 + 3 = 43    |
 *   | 12   | 2     | 43*10 + 2 = 432  |
 *   | 1    | 1     | 432*10 + 1 = 4321|
 *   | 0    | stop  | 4321             |
 *
 * Time: O(d) = O(log10 n): each loop removes one digit.
 * Space: O(1): only a few number variables.
 * WHY it works: multiplying by 10 shifts all digits one place to the left,
 * making room for the new digit in the units place.
 */
function reverseNumberOptimized(n) {
  let num = Math.abs(n);
  let result = 0;
  while (num > 0) {
    const digit = num % 10;
    result = result * 10 + digit;
    num = Math.floor(num / 10); // num is non-negative, so floor === trunc
  }
  return n < 0 ? -result : result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Math directly on negatives using Math.trunc (no abs needed).
 *     -123 % 10 = -3 ; Math.trunc(-123 / 10) = -12.  Signs carry through.
 *     Pros: one loop, no sign handling. Cons: needs `!== 0` condition and
 *     knowledge of how % works with negatives in JS (sign of the dividend).
 */
function reverseNumberTrunc(n) {
  let result = 0;
  while (n !== 0) {
    result = result * 10 + (n % 10);
    n = Math.trunc(n / 10);
  }
  return result + 0; // + 0 turns -0 into 0 (not needed here, kept for safety)
}

/*
 * (b) Recursion: carry the partial result.
 *     Pros: elegant. Cons: O(d) call stack (fine, d <= 16 for safe ints).
 */
function reverseNumberRecursive(n, acc = 0) {
  if (n < 0) return -reverseNumberRecursive(-n, acc);
  if (n === 0) return acc;
  return reverseNumberRecursive(Math.floor(n / 10), acc * 10 + (n % 10));
}

/*
 * (c) LeetCode 7 variation: 32-bit overflow -> return 0.
 *     In JS numbers are 64-bit floats so we can just check the final result.
 *     (In C/Java you'd check BEFORE multiplying to avoid overflow.)
 */
const INT_MAX = 2 ** 31 - 1;
const INT_MIN = -(2 ** 31);
function reverseInt32(n) {
  const r = reverseNumberOptimized(n);
  return r > INT_MAX || r < INT_MIN ? 0 : r;
}

/*
 * (d) String with spread + parseInt keeping the sign:
 *     parseInt ignores trailing '-' : "321-" -> 321, so multiply by sign.
 */
function reverseNumberSpread(n) {
  return parseInt([...String(n)].reverse().join(''), 10) * Math.sign(n) || 0;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Lead with the math approach (approach 2): it's O(1) space and is what
 *   the interviewer is testing. Mention the string approach as the quick
 *   alternative, and handle negatives + trailing zeros explicitly.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Handle 32-bit overflow (LeetCode 7)?  See reverseInt32.
 * Q2: How does % behave with negatives in JS?  Result takes the sign of the
 *     DIVIDEND: -7 % 3 = -1 (not 2). For a true modulo use ((a % m) + m) % m.
 * Q3: Why Math.trunc and not Math.floor for negatives?
 *     Math.floor(-12.3) = -13 (wrong direction); Math.trunc(-12.3) = -12.
 * Q4: Reverse a decimal like 12.34?  Clarify: usually reverse as string
 *     "43.21". Math approach is messy due to floating point.
 * Q5: Reverse a BigInt?  Same loop with 10n: n % 10n, n / 10n (BigInt
 *     division already truncates).
 */
function reverseBigInt(n) {
  let num = n < 0n ? -n : n;
  let result = 0n;
  while (num > 0n) {
    result = result * 10n + (num % 10n);
    num /= 10n;
  }
  return n < 0n ? -result : result;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Returning a string ("4321") when a number was asked for.
 * 2. Reversing "-123" as a string -> "321-" -> NaN with Number().
 * 3. Using Math.floor on negatives -> infinite loop / wrong digits:
 *      Math.floor(-1 / 10) = -1  -> n never reaches 0!
 * 4. Using `n / 10` without trunc/floor -> decimals, loop runs ~300+ times
 *    until underflow to 0, garbage result.
 * 5. Forgetting 0 -> some loops return '' or NaN for 0.
 * 6. Forgetting the overflow check when the interviewer asks for 32-bit.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const cases = [
  [12345, 54321],
  [-123, -321],
  [1200, 21],
  [-1200, -21],
  [0, 0],
  [7, 7],
  [-5, -5],
  [1000000, 1],
  [9876543210, 123456789],
];
const approaches = { reverseNumberBrute, reverseNumberOptimized, reverseNumberTrunc, reverseNumberRecursive, reverseNumberSpread };

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}(${input})`, fn(input), expected);
  }
}

check('reverseInt32(123)', reverseInt32(123), 321);
check('reverseInt32(1534236469) overflows', reverseInt32(1534236469), 0);
check('reverseInt32(-2147483412)', reverseInt32(-2147483412), -2143847412);
check('reverseBigInt', reverseBigInt(12345678901234567890n).toString(), '9876543210987654321');
check('reverseBigInt negative', reverseBigInt(-120n).toString(), '-21');
check('% with negatives', -7 % 3, -1);
check('true modulo', ((-7 % 3) + 3) % 3, 2);
