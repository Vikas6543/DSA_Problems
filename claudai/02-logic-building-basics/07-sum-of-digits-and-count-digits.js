/**
 * ==========================================================================
 * Logic Building Basics | Q07: Sum of Digits and Count Digits
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an integer n, write two functions:
 *      sumOfDigits(n)  -> the sum of its digits
 *      countDigits(n)  -> how many digits it has
 *    The sign is ignored (a minus sign is not a digit).
 *
 *      sumOfDigits(1234)  -> 10        countDigits(1234)  -> 4
 *      sumOfDigits(-907)  -> 16        countDigits(-907)  -> 3
 *      sumOfDigits(0)     -> 0         countDigits(0)     -> 1   (!)
 *
 *    Constraints: n is an integer within Number.MAX_SAFE_INTEGER.
 *    Variation: "digital root" — keep summing digits until one digit is left
 *    (9875 -> 29 -> 11 -> 2).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: both tasks need to VISIT every digit once.
 *      Ask: "Negative numbers allowed? Is 0 one digit? Decimals? Very large
 *      numbers (BigInt / string input)?"
 *    - Identifying the expected output: a non-negative integer for both.
 *    - Thinking about a solution:
 *        Idea 1 (string): String(Math.abs(n)) gives the digits as characters;
 *        length = count, sum the characters converted to numbers.
 *        Idea 2 (math, what interviewers want): `n % 10` gives the LAST digit,
 *        `Math.floor(n / 10)` removes it. Loop until n becomes 0. Count the
 *        loop iterations for countDigits, add the digits for sumOfDigits.
 *        Idea 3 (count only): Math.floor(Math.log10(n)) + 1 — O(1), but
 *        careful with 0 and floating-point precision.
 *    - Edge cases to consider: 0 (the while-loop never runs -> count must be
 *      1, not 0), negative numbers, single digit, trailing zeros (1000),
 *      large numbers near MAX_SAFE_INTEGER, -0.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (string conversion)
// ==========================================================================
/*
 * Logic: turn |n| into a string. Its length is the digit count. For the
 * sum, walk each character and add Number(char).
 *
 * Code explanation:
 *   - Math.abs removes the sign so '-' never appears in the string.
 *   - for...of over a string iterates characters.
 *
 * Dry run sumOfDigitsBrute(-907):
 *   | step           | value            |
 *   |----------------|------------------|
 *   | Math.abs       | 907              |
 *   | String         | "907"            |
 *   | '9'            | sum = 9          |
 *   | '0'            | sum = 9          |
 *   | '7'            | sum = 16         |
 *
 * Time: O(d), d = number of digits (= O(log10 n)). Twice as many digits ->
 *       twice the work.
 * Space: O(d) — the temporary string.
 */
function sumOfDigitsBrute(n) {
  let sum = 0;
  for (const ch of String(Math.abs(n))) {
    sum += Number(ch);
  }
  return sum;
}

function countDigitsBrute(n) {
  return String(Math.abs(n)).length;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (pure math: % 10 and / 10)
// ==========================================================================
/*
 * Why approach 1 can be improved: it allocates a string. The math version
 * uses O(1) extra space and proves you understand place value.
 *
 * Logic (sum):
 *   num = |n|, sum = 0
 *   while num > 0:
 *     sum += num % 10           // last digit
 *     num  = Math.floor(num / 10)  // drop last digit
 *
 * Logic (count): same loop, but count++ instead of adding. Use do...while
 * so the body runs AT LEAST once -> 0 correctly has 1 digit.
 *
 * Dry run sumOfDigitsOptimized(1234):
 *   | num  | num % 10 | sum |
 *   |------|----------|-----|
 *   | 1234 | 4        | 4   |
 *   | 123  | 3        | 7   |
 *   | 12   | 2        | 9   |
 *   | 1    | 1        | 10  |
 *   | 0    | stop     | 10  |
 *
 * Dry run countDigitsOptimized(0) with do...while:
 *   body runs once: count = 1, num = 0 -> condition false -> return 1.
 *
 * Time: O(d) — one iteration per digit.
 * Space: O(1) — a couple of number variables.
 * WHY it works: in base 10, n % 10 is exactly the units digit, and integer
 * division by 10 shifts every digit one place to the right.
 */
function sumOfDigitsOptimized(n) {
  let num = Math.abs(n);
  let sum = 0;
  while (num > 0) {
    sum += num % 10;
    num = Math.floor(num / 10);
  }
  return sum;
}

function countDigitsOptimized(n) {
  let num = Math.abs(n);
  let count = 0;
  do {
    count++;
    num = Math.floor(num / 10);
  } while (num > 0);
  return count;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) reduce over the digit characters (one-liner).
 *     Pros: short, declarative. Cons: allocates string + array.
 */
function sumOfDigitsReduce(n) {
  return [...String(Math.abs(n))].reduce((acc, ch) => acc + Number(ch), 0);
}

/*
 * (b) Recursion: sum(n) = lastDigit + sum(n without last digit).
 *     Base case: a single digit (n < 10) is its own sum / has 1 digit.
 *     Pros: elegant, common follow-up ("do it recursively").
 *     Cons: O(d) call stack (tiny here: at most 16 frames for safe ints).
 */
function sumOfDigitsRecursive(n) {
  n = Math.abs(n);
  if (n < 10) return n;
  return (n % 10) + sumOfDigitsRecursive(Math.floor(n / 10));
}

function countDigitsRecursive(n) {
  n = Math.abs(n);
  if (n < 10) return 1;
  return 1 + countDigitsRecursive(Math.floor(n / 10));
}

/*
 * (c) Math.log10 for counting: a number with d digits lies in
 *     [10^(d-1), 10^d), so floor(log10(n)) = d - 1.
 *     Pros: O(1). Cons: log10(0) = -Infinity (special case needed), and
 *     floating point can be off for huge numbers like 999999999999999 —
 *     mention it, but the loop is safer.
 */
function countDigitsLog(n) {
  const num = Math.abs(n);
  if (num === 0) return 1;
  return Math.floor(Math.log10(num)) + 1;
}

/*
 * (d) Digital root (follow-up): repeat sumOfDigits until < 10.
 *     O(1) trick: for n > 0, digitalRoot = 1 + (n - 1) % 9 (because a number
 *     and its digit sum have the same remainder mod 9).
 */
function digitalRootLoop(n) {
  let num = Math.abs(n);
  while (num >= 10) num = sumOfDigitsOptimized(num);
  return num;
}

function digitalRootFormula(n) {
  const num = Math.abs(n);
  return num === 0 ? 0 : 1 + ((num - 1) % 9);
}

/*
 * (e) BigInt version for numbers beyond MAX_SAFE_INTEGER.
 *     BigInt division already truncates, so no Math.floor.
 */
function sumOfDigitsBigInt(n) {
  let num = n < 0n ? -n : n;
  let sum = 0n;
  while (num > 0n) {
    sum += num % 10n;
    num /= 10n;
  }
  return sum;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Write the math loop (approach 2) first — it's what's being tested.
 *   Mention the string/reduce one-liner as the "readable" version and the
 *   recursive version if asked. For counting, point out the 0 edge case and
 *   why do...while (or a special case) fixes it.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Digital root (LeetCode 258)? Loop sumOfDigits until < 10, or the
 *     O(1) formula 1 + (n - 1) % 9.
 * Q2: Sum only the even digits / odd-position digits? Same loop, add a
 *     condition (digit % 2 === 0) or a position counter.
 * Q3: Product of digits? Start with product = 1, multiply. Edge: 0 -> 0.
 * Q4: Count digits without a loop? Math.log10 (with the 0 special case) or
 *     String(n).length.
 * Q5: Input is a 100-digit string? Don't convert to Number (precision loss);
 *     iterate the string characters, or use BigInt.
 * Q6: What does % return for negatives in JS? The sign of the dividend:
 *     -907 % 10 = -7. That's why we take Math.abs first.
 * Q7: Count how many times a given digit k appears? Same loop, compare
 *     num % 10 === k (careful: n = 0, k = 0 -> 1).
 */
function countDigitOccurrences(n, k) {
  let num = Math.abs(n);
  let count = 0;
  do {
    if (num % 10 === k) count++;
    num = Math.floor(num / 10);
  } while (num > 0);
  return count;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. countDigits(0) returns 0 because `while (n > 0)` never runs.
 *      let c = 0; while (n > 0) { c++; n = Math.floor(n / 10); }  // 0 -> 0 (wrong)
 * 2. Forgetting Math.abs: String(-907).length is 4 ('-' counted), and
 *    while (n > 0) never runs for negatives -> sum 0.
 * 3. Using n / 10 without Math.floor -> n becomes 123.4, 12.34 ... the loop
 *    runs ~300+ times until underflow and the sum is garbage decimals.
 * 4. Adding characters as strings: sum += ch -> "0907" (string concat).
 *    Always Number(ch) or +ch.
 * 5. Using Math.floor on a NEGATIVE number: Math.floor(-1 / 10) = -1, so the
 *    loop `while (n !== 0)` never ends. Use abs, or Math.trunc.
 * 6. Using Math.log10 without handling 0 -> -Infinity + 1 = -Infinity.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const sumCases = [
  [1234, 10],
  [-907, 16],
  [0, 0],
  [7, 7],
  [1000, 1],
  [99999, 45],
  [9007199254740991, 76],
];
const sumFns = { sumOfDigitsBrute, sumOfDigitsOptimized, sumOfDigitsReduce, sumOfDigitsRecursive };
for (const [name, fn] of Object.entries(sumFns)) {
  for (const [input, expected] of sumCases) check(`${name}(${input})`, fn(input), expected);
}

const countCases = [
  [1234, 4],
  [-907, 3],
  [0, 1],
  [7, 1],
  [1000, 4],
  [9007199254740991, 16],
];
const countFns = { countDigitsBrute, countDigitsOptimized, countDigitsRecursive, countDigitsLog };
for (const [name, fn] of Object.entries(countFns)) {
  for (const [input, expected] of countCases) check(`${name}(${input})`, fn(input), expected);
}

check('digitalRootLoop(9875)', digitalRootLoop(9875), 2);
check('digitalRootFormula(9875)', digitalRootFormula(9875), 2);
check('digitalRootFormula(0)', digitalRootFormula(0), 0);
check('digitalRootFormula(18)', digitalRootFormula(18), 9);
check('sumOfDigitsBigInt(huge)', sumOfDigitsBigInt(123456789012345678901234567890n).toString(), '135');
check('sumOfDigitsBigInt(negative)', sumOfDigitsBigInt(-45n).toString(), '9');
check('countDigitOccurrences(1001, 0)', countDigitOccurrences(1001, 0), 2);
check('countDigitOccurrences(0, 0)', countDigitOccurrences(0, 0), 1);
check('-907 % 10 keeps sign', -907 % 10, -7);
