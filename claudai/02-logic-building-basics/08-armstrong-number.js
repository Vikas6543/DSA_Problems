/**
 * ==========================================================================
 * Logic Building Basics | Q08: Armstrong Number
 * Difficulty: Beginner
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    An Armstrong number (also called a narcissistic number) is a number that
 *    equals the sum of its own digits, each raised to the power of the NUMBER
 *    OF DIGITS.
 *
 *      153  -> 1^3 + 5^3 + 3^3 = 1 + 125 + 27 = 153   -> true
 *      9474 -> 9^4 + 4^4 + 7^4 + 4^4 = 9474            -> true
 *      123  -> 1^3 + 2^3 + 3^3 = 36                    -> false
 *
 *    Part 2: return ALL Armstrong numbers in a range [lo, hi].
 *      armstrongInRange(1, 1000) -> [1,2,3,4,5,6,7,8,9,153,370,371,407]
 *
 *    Constraints: n is a non-negative integer (negatives -> false).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the power is the DIGIT COUNT, not always
 *      3. Many people hard-code cube (that's only right for 3-digit numbers).
 *      Ask: "Is the power the digit count or fixed at 3? Negatives? Is 0
 *      considered Armstrong?" (0 -> 0^1 = 0 -> yes.)
 *    - Identifying the expected output: boolean; for the range, an array of
 *      numbers in ascending order.
 *    - Thinking about a solution: this is just two smaller problems you
 *      already know — count digits (Q07) and visit each digit (% 10).
 *        1) d = number of digits
 *        2) sum = Σ digit^d
 *        3) return sum === n
 *      Improvement: stop early once sum > n; for ranges, precompute powers.
 *    - Edge cases to consider: 0, single digits (all are Armstrong: x^1 = x),
 *      negative numbers, 10 (1^2 + 0^2 = 1 -> false), large numbers.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (string conversion)
// ==========================================================================
/*
 * Logic: String(n) gives the digits and the digit count (its length).
 * Sum each digit ** length and compare.
 *
 * Dry run isArmstrongBrute(153):
 *   | digits = "153", d = 3 |
 *   | ch | ch ** 3 | sum  |
 *   |----|---------|------|
 *   | 1  | 1       | 1    |
 *   | 5  | 125     | 126  |
 *   | 3  | 27      | 153  |
 *   153 === 153 -> true
 *
 * Time: O(d) — one power per digit (** on small ints is effectively O(1)).
 * Space: O(d) — the string.
 */
function isArmstrongBrute(n) {
  if (!Number.isInteger(n) || n < 0) return false;
  const digits = String(n);
  const d = digits.length;
  let sum = 0;
  for (const ch of digits) sum += Number(ch) ** d;
  return sum === n;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (math only + early exit)
// ==========================================================================
/*
 * Why approach 1 can be improved: it allocates a string; and once the
 * running sum already exceeds n we can stop (the answer can't be true).
 *
 * Logic:
 *   1) count digits with a do...while (so 0 has 1 digit)
 *   2) peel digits with % 10, add digit ** d
 *   3) if sum > n -> return false immediately
 *
 * Dry run isArmstrongOptimized(9474), d = 4:
 *   | num  | digit | digit^4 | sum  |
 *   |------|-------|---------|------|
 *   | 9474 | 4     | 256     | 256  |
 *   | 947  | 7     | 2401    | 2657 |
 *   | 94   | 4     | 256     | 2913 |
 *   | 9    | 9     | 6561    | 9474 |
 *   9474 === 9474 -> true
 *
 * Time: O(d). Space: O(1).
 * WHY it works: same math as Q07 (n % 10 = last digit). Early exit is
 * valid because every term digit^d is >= 0, so the sum never decreases.
 */
function countDigits(n) {
  let count = 0;
  do {
    count++;
    n = Math.floor(n / 10);
  } while (n > 0);
  return count;
}

function isArmstrongOptimized(n) {
  if (!Number.isInteger(n) || n < 0) return false;
  const d = countDigits(n);
  let num = n;
  let sum = 0;
  while (num > 0) {
    sum += (num % 10) ** d;
    if (sum > n) return false; // early exit
    num = Math.floor(num / 10);
  }
  return sum === n;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) reduce one-liner.
 *     Pros: concise. Cons: allocates, no early exit.
 */
function isArmstrongReduce(n) {
  if (!Number.isInteger(n) || n < 0) return false;
  const digits = [...String(n)];
  return digits.reduce((sum, ch) => sum + Number(ch) ** digits.length, 0) === n;
}

/*
 * (b) ALL Armstrong numbers in [lo, hi] — brute: test every number.
 *     Time: O(R * d) where R = hi - lo + 1. Fine for ranges up to ~10^6.
 */
function armstrongInRangeBrute(lo, hi) {
  const result = [];
  for (let i = Math.max(0, lo); i <= hi; i++) {
    if (isArmstrongOptimized(i)) result.push(i);
  }
  return result;
}

/*
 * (c) Range, optimized: precompute powers.
 *     Inside a range many numbers share the same digit count, and there are
 *     only 10 possible digits, so precompute pow[d][digit] once per digit
 *     count and reuse it. This replaces ** with an array lookup.
 *     Pros: faster for big ranges. Cons: a little more code.
 */
function armstrongInRangeOptimized(lo, hi) {
  const result = [];
  let currentD = 0;
  let pow = [];
  for (let i = Math.max(0, lo); i <= hi; i++) {
    const d = countDigits(i);
    if (d !== currentD) {
      currentD = d;
      pow = Array.from({ length: 10 }, (_, digit) => digit ** d);
    }
    let num = i;
    let sum = 0;
    do {
      sum += pow[num % 10];
      num = Math.floor(num / 10);
    } while (num > 0 && sum <= i);
    if (sum === i) result.push(i);
  }
  return result;
}

/*
 * (d) Using filter on a generated range (declarative).
 *     Pros: readable. Cons: allocates an array of the whole range.
 */
function armstrongInRangeFilter(lo, hi) {
  return Array.from({ length: hi - lo + 1 }, (_, k) => lo + k).filter(isArmstrongOptimized);
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   isArmstrongOptimized: it reuses the digit-count and % 10 patterns, shows
 *   the early exit, and makes it obvious that the power is the digit count.
 *   For the range, loop + isArmstrong is enough; mention power precomputation
 *   as the optimization.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Why is every single-digit number Armstrong? d = 1, so x^1 = x.
 * Q2: How many Armstrong numbers exist? Only 88 in base 10 (the largest has
 *     39 digits). Above that, 9^d * d (max possible sum) is smaller than the
 *     smallest d-digit number 10^(d-1), so no more can exist.
 * Q3: Why does 0 count? 0^1 = 0. Clarify with the interviewer anyway.
 * Q4: Is 10 Armstrong? 1^2 + 0^2 = 1 != 10 -> no.
 * Q5: Large numbers? Beyond 2^53 use BigInt (digit ** BigInt(d)).
 * Q6: What's the difference from a "perfect number"? Perfect = sum of proper
 *     divisors equals n (6 = 1 + 2 + 3). Totally different check.
 */
function isArmstrongBigInt(n) {
  const s = n.toString();
  const d = BigInt(s.length);
  let sum = 0n;
  for (const ch of s) sum += BigInt(ch) ** d;
  return sum === n;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Hard-coding the cube:  sum += digit ** 3  -> 9474 wrongly returns false
 *    and 1634 is missed. The power is the DIGIT COUNT.
 * 2. Destroying n while looping, then comparing:
 *      while (n > 0) { ...; n = Math.floor(n / 10); } return sum === n; // n is 0!
 *    Copy n into a separate `num` first.
 * 3. Counting digits with while (n > 0) -> 0 has 0 digits -> 0 ** 0 = 1
 *    confusion. Use do...while or a special case.
 * 4. Using Math.pow on strings without converting: '5' ** 3 works by
 *    coercion, but '5' + ... concatenates. Convert with Number().
 * 5. Recounting digits inside the loop (the count changes as num shrinks)
 *    -> wrong power. Compute d ONCE before the loop.
 * 6. For the range: starting at a negative lo without clamping.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const cases = [
  [153, true],
  [370, true],
  [371, true],
  [407, true],
  [9474, true],
  [1634, true],
  [123, false],
  [10, false],
  [0, true],
  [5, true],
  [-153, false],
  [9475, false],
  [548834, true],
];
const fns = { isArmstrongBrute, isArmstrongOptimized, isArmstrongReduce };
for (const [name, fn] of Object.entries(fns)) {
  for (const [input, expected] of cases) check(`${name}(${input})`, fn(input), expected);
}

const upTo1000 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 153, 370, 371, 407];
check('armstrongInRangeBrute(1, 1000)', armstrongInRangeBrute(1, 1000), upTo1000);
check('armstrongInRangeOptimized(1, 1000)', armstrongInRangeOptimized(1, 1000), upTo1000);
check('armstrongInRangeFilter(1, 1000)', armstrongInRangeFilter(1, 1000), upTo1000);
check('armstrongInRangeOptimized(1000, 100000)', armstrongInRangeOptimized(1000, 100000), [1634, 8208, 9474, 54748, 92727, 93084]);
check('armstrongInRangeBrute(0, 0)', armstrongInRangeBrute(0, 0), [0]);
check('armstrongInRangeOptimized(10, 100) is empty', armstrongInRangeOptimized(10, 100), []);
check('isArmstrongBigInt(115132219018763992565095597973971522401n)', isArmstrongBigInt(115132219018763992565095597973971522401n), true);
check('isArmstrongBigInt(100n)', isArmstrongBigInt(100n), false);
