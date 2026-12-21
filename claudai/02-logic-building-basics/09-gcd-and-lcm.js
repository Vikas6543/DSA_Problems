/**
 * ==========================================================================
 * Logic Building Basics | Q09: GCD and LCM
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    GCD (Greatest Common Divisor, also HCF) of a and b = the largest number
 *    that divides BOTH exactly.
 *    LCM (Least Common Multiple) of a and b = the smallest positive number
 *    that BOTH divide exactly.
 *
 *      gcd(12, 18) -> 6        lcm(12, 18) -> 36
 *      gcd(17, 5)  -> 1        lcm(17, 5)  -> 85   (co-prime)
 *      gcd(0, 9)   -> 9        lcm(0, 9)   -> 0
 *
 *    Part 2: GCD (and LCM) of an ARRAY: gcdOfArray([12, 18, 24]) -> 6
 *
 *    Constraints: integers, may be negative or 0. Results are non-negative.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: ask "Can inputs be 0 or negative? What is
 *      gcd(0, 0)?" (convention: 0). "Is overflow a concern for LCM?"
 *    - Identifying the expected output: a non-negative integer.
 *    - Thinking about a solution:
 *        Idea 1 (brute force): try every candidate from min(a, b) DOWN to 1;
 *        the first that divides both is the GCD.
 *        Idea 2 (Euclid): gcd(a, b) = gcd(b, a % b), stop when b is 0.
 *        This is what the interviewer wants to see.
 *        LCM: never search for it — use lcm(a, b) = |a * b| / gcd(a, b),
 *        and divide FIRST to avoid overflow: a / gcd * b.
 *        Array: gcd is associative, so fold with reduce.
 *    - Edge cases to consider: a or b is 0, both 0, negatives, a === b,
 *      one divides the other (gcd(4, 12) = 4), co-primes, large values.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (try every candidate)
// ==========================================================================
/*
 * Logic: the GCD can't be bigger than the smaller number. Start at
 * min(|a|, |b|) and count down; the first i that divides both is the answer.
 *
 * Code explanation:
 *   - abs both numbers (divisors are the same for -12 and 12).
 *   - If one is 0, the answer is the other one (every number divides 0).
 *   - Loop downwards so the FIRST hit is the GREATEST.
 *
 * Dry run gcdBrute(12, 18):
 *   | i  | 12 % i | 18 % i | both 0? |
 *   |----|--------|--------|---------|
 *   | 12 | 0      | 6      | no      |
 *   | 11 | 1      | 7      | no      |
 *   | ...                            |
 *   | 6  | 0      | 0      | YES -> 6|
 *
 * Time: O(min(a, b)) — if the smaller number doubles, the work can double.
 *       Terrible for gcd(1_000_000_007, 998_244_353) (~10^9 steps).
 * Space: O(1).
 */
function gcdBrute(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  if (a === 0) return b;
  if (b === 0) return a;
  for (let i = Math.min(a, b); i >= 1; i--) {
    if (a % i === 0 && b % i === 0) return i;
  }
  return 1; // unreachable (i = 1 always divides), kept for clarity
}

/*
 * LCM brute force: try multiples of the bigger number until one is
 * divisible by the smaller. O(min(a, b)) steps in the worst case.
 */
function lcmBrute(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  if (a === 0 || b === 0) return 0;
  const big = Math.max(a, b);
  const small = Math.min(a, b);
  let multiple = big;
  while (multiple % small !== 0) multiple += big;
  return multiple;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Euclidean algorithm)
// ==========================================================================
/*
 * Why approach 1 can be improved: it checks numbers one at a time.
 *
 * KEY FACT: any number that divides a and b also divides a - b, and
 * therefore also a % b (which is a minus some multiple of b). So
 *     gcd(a, b) === gcd(b, a % b)
 * The numbers shrink fast; when the second becomes 0, the first is the GCD
 * (gcd(x, 0) = x).
 *
 * Iterative code:
 *   while (b !== 0) { [a, b] = [b, a % b]; }   return a;
 *
 * Dry run gcdIterative(48, 18):
 *   | a  | b  | a % b |
 *   |----|----|-------|
 *   | 48 | 18 | 12    |
 *   | 18 | 12 | 6     |
 *   | 12 | 6  | 0     |
 *   | 6  | 0  | stop -> 6 |
 *
 * Note: if a < b, the first step just swaps them (12 % 18 = 12) -> no
 * special case needed.
 *
 * Time: O(log(min(a, b))) — the remainder at least halves every two steps
 *       (Lamé's theorem: worst case is consecutive Fibonacci numbers).
 *       Doubling the input adds only about one more step.
 * Space: O(1) iterative; O(log n) for the recursive call stack.
 *
 * LCM via GCD: a * b = gcd(a, b) * lcm(a, b), so
 *     lcm = |a| / gcd * |b|    (divide first -> smaller intermediate value)
 */
function gcdIterative(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b !== 0) {
    [a, b] = [b, a % b];
  }
  return a;
}

function gcdRecursive(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  return b === 0 ? a : gcdRecursive(b, a % b);
}

function lcm(a, b) {
  if (a === 0 || b === 0) return 0;
  return (Math.abs(a) / gcdIterative(a, b)) * Math.abs(b);
}

// GCD / LCM of an array: gcd(a, b, c) = gcd(gcd(a, b), c) — fold with reduce.
// Early exit: once the running gcd is 1, it can never go lower.
function gcdOfArray(arr) {
  let result = 0; // gcd(0, x) = x, so 0 is the identity value
  for (const x of arr) {
    result = gcdIterative(result, x);
    if (result === 1) return 1;
  }
  return result;
}

function lcmOfArray(arr) {
  return arr.reduce((acc, x) => lcm(acc, x), 1); // lcm(1, x) = x
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Subtraction-based Euclid (the original version):
 *     gcd(a, b) = gcd(a - b, b) while a != b.
 *     Pros: no % needed (useful on hardware without division).
 *     Cons: O(max(a, b)) for gcd(1000000, 1) — 999,999 subtractions.
 */
function gcdSubtraction(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  if (a === 0) return b;
  if (b === 0) return a;
  while (a !== b) {
    if (a > b) a -= b;
    else b -= a;
  }
  return a;
}

/*
 * (b) One-line arrow function (handy to write quickly in a bigger problem):
 */
const gcdOneLiner = (a, b) => (b === 0 ? Math.abs(a) : gcdOneLiner(b, a % b));

/*
 * (c) Array with reduce (shorter, no early exit):
 */
const gcdOfArrayReduce = (arr) => arr.reduce((acc, x) => gcdIterative(acc, x), 0);

/*
 * (d) BigInt version (LCM of many numbers overflows 2^53 fast):
 */
function gcdBigInt(a, b) {
  if (a < 0n) a = -a;
  if (b < 0n) b = -b;
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
}
function lcmBigInt(a, b) {
  if (a === 0n || b === 0n) return 0n;
  const r = (a / gcdBigInt(a, b)) * b;
  return r < 0n ? -r : r;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Iterative Euclid (gcdIterative) + lcm via gcd. Explain WHY
 *   gcd(a, b) = gcd(b, a % b) in one sentence, state O(log n), and mention
 *   "divide before multiply" for LCM. Use reduce for arrays.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Simplify a fraction 18/24? Divide both by gcd(18, 24) = 6 -> 3/4.
 * Q2: Are two numbers co-prime? gcd(a, b) === 1.
 * Q3: GCD of strings (LeetCode 1071)? If s1 + s2 !== s2 + s1 there's none;
 *     otherwise the answer is s1.slice(0, gcd(s1.length, s2.length)).
 * Q4: When do two repeating timers (every 12s and 18s) fire together again?
 *     lcm(12, 18) = 36s.
 * Q5: Why divide before multiplying in LCM? a * b may exceed
 *     Number.MAX_SAFE_INTEGER even when the LCM itself fits.
 * Q6: Complexity of Euclid? O(log(min(a, b))). Worst case: consecutive
 *     Fibonacci numbers.
 * Q7: Aspect ratio 1920x1080? gcd = 120 -> 16:9.
 */
function simplifyFraction(num, den) {
  const g = gcdIterative(num, den);
  const sign = den < 0 ? -1 : 1;
  return [(sign * num) / g, (sign * den) / g];
}

function gcdOfStrings(s1, s2) {
  if (s1 + s2 !== s2 + s1) return '';
  return s1.slice(0, gcdIterative(s1.length, s2.length));
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Computing LCM as a * b / gcd: a * b can overflow the safe integer
 *    range first. Do a / gcd * b.
 * 2. Not handling 0: gcdBrute(0, 9) with `for (i = min; ...)` starts at 0
 *    and 9 % 0 is NaN -> returns undefined. gcd(x, 0) must be x.
 * 3. Forgetting negatives: -12 % 18 = -12 in JS, so Euclid can return a
 *    negative GCD. Take Math.abs first.
 * 4. Brute force counting UP and returning the first divisor (that's 1,
 *    the SMALLEST common divisor). Count down, or keep the last match.
 * 5. Starting reduce for GCD with 1 instead of 0: gcd(1, x) is always 1.
 *    The identity for GCD is 0; for LCM it is 1.
 * 6. Using recursion without a base case on b === 0 -> a % 0 = NaN ->
 *    infinite recursion -> stack overflow.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const gcdCases = [
  [12, 18, 6],
  [48, 18, 6],
  [18, 48, 6],
  [17, 5, 1],
  [0, 9, 9],
  [9, 0, 9],
  [0, 0, 0],
  [-12, 18, 6],
  [-12, -18, 6],
  [7, 7, 7],
  [4, 12, 4],
  [1071, 462, 21],
];
const gcdFns = { gcdBrute, gcdIterative, gcdRecursive, gcdSubtraction, gcdOneLiner };
for (const [name, fn] of Object.entries(gcdFns)) {
  for (const [a, b, expected] of gcdCases) check(`${name}(${a}, ${b})`, fn(a, b), expected);
}

const lcmCases = [
  [12, 18, 36],
  [17, 5, 85],
  [0, 9, 0],
  [4, 6, 12],
  [-4, 6, 12],
  [7, 7, 7],
];
for (const [name, fn] of Object.entries({ lcmBrute, lcm })) {
  for (const [a, b, expected] of lcmCases) check(`${name}(${a}, ${b})`, fn(a, b), expected);
}

check('gcdIterative(1e9+7, 998244353) is fast', gcdIterative(1_000_000_007, 998_244_353), 1);
check('gcdOfArray([12, 18, 24])', gcdOfArray([12, 18, 24]), 6);
check('gcdOfArray([7, 14, 9]) early exit', gcdOfArray([7, 14, 9, 100]), 1);
check('gcdOfArray([])', gcdOfArray([]), 0);
check('gcdOfArrayReduce([20, 40, 60])', gcdOfArrayReduce([20, 40, 60]), 20);
check('lcmOfArray([1..10])', lcmOfArray([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), 2520);
check('lcmBigInt(2^40, 3^20)', lcmBigInt(2n ** 40n, 3n ** 20n).toString(), (2n ** 40n * 3n ** 20n).toString());
check('gcdBigInt(-48n, 18n)', gcdBigInt(-48n, 18n).toString(), '6');
check('simplifyFraction(18, 24)', simplifyFraction(18, 24), [3, 4]);
check('simplifyFraction(3, -6)', simplifyFraction(3, -6), [-1, 2]);
check('aspect ratio 1920x1080', simplifyFraction(1920, 1080), [16, 9]);
check('gcdOfStrings("ABCABC", "ABC")', gcdOfStrings('ABCABC', 'ABC'), 'ABC');
check('gcdOfStrings("ABABAB", "ABAB")', gcdOfStrings('ABABAB', 'ABAB'), 'AB');
check('gcdOfStrings("LEET", "CODE")', gcdOfStrings('LEET', 'CODE'), '');
