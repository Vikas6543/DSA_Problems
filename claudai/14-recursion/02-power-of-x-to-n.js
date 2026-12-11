/**
 * ==========================================================================
 * Recursion | Q02: Power — Compute x^n (Fast Exponentiation)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement myPow(x, n) that returns x raised to the power n, WITHOUT
 *    using Math.pow or the ** operator. (LeetCode 50 "Pow(x, n)")
 *
 *    Examples:
 *      myPow(2, 10)  -> 1024
 *      myPow(2, -2)  -> 0.25      (2^-2 = 1 / 2^2)
 *      myPow(5, 0)   -> 1
 *
 *    Constraints: x is a number, n is an integer (can be negative, can be
 *    as large as 2^31 - 1 in magnitude).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: Ask "Can n be negative?", "Can n be
 *      huge?" (that is the hint: O(n) is too slow for n = 2 billion),
 *      "What about 0^0?" (convention: 1), "x = 0 with negative n?" (Infinity).
 *
 *    - Identifying the expected output: a number (may be fractional).
 *
 *    - Thinking about a solution:
 *        Simplest: multiply x by itself n times -> O(n).
 *        Improve: x^10 = (x^5)^2. x^5 = x * (x^2)^2. If we know x^(n/2),
 *        one multiplication gives x^n. Halving n each step -> O(log n).
 *        This is "exponentiation by squaring" / "fast power" / "binary
 *        exponentiation".
 *
 *    - Edge cases to consider: n = 0, n = 1, negative n, x = 0, x = 1,
 *      x = -1 (sign flips with parity), fractional x, very large n.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (multiply n times)
// ==========================================================================
/*
 * Logic: result = 1; multiply by x, |n| times. If n is negative,
 * return 1 / result.
 *
 * Recursive form: pow(x, n) = x * pow(x, n - 1), base pow(x, 0) = 1.
 *
 * Dry run powBrute(2, 4):
 *   | i | result |
 *   | 0 |   1    |
 *   | 1 |   2    |
 *   | 2 |   4    |
 *   | 3 |   8    |
 *   | 4 |  16    |
 *
 * Time: O(n) — n multiplications; for n = 2^31 that is 2 billion steps,
 * far too slow. Space: O(1) for the loop, O(n) stack for the recursive
 * version (and it overflows for n > ~10,000).
 */
function powBrute(x, n) {
  const times = Math.abs(n);
  let result = 1;
  for (let i = 0; i < times; i++) result *= x;
  return n < 0 ? 1 / result : result;
}

function powBruteRec(x, n) {
  if (n === 0) return 1;
  if (n < 0) return 1 / powBruteRec(x, -n);
  return x * powBruteRec(x, n - 1);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (fast exponentiation, recursive, O(log n))
// ==========================================================================
/*
 * Why improve: brute force repeats work. To compute x^8 we do 8
 * multiplications, but x^8 = (x^4)^2 = ((x^2)^2)^2 needs only 3.
 *
 * Logic:
 *   pow(x, 0)        = 1                         (base case)
 *   pow(x, n), even  = half * half               where half = pow(x, n/2)
 *   pow(x, n), odd   = half * half * x           where half = pow(x, floor(n/2))
 *   pow(x, -n)       = 1 / pow(x, n)
 *
 * Code explanation:
 *   - Handle negative n once at the top by flipping x to 1/x.
 *   - Compute `half` ONCE and reuse it. (Calling pow twice — pow(x,n/2) *
 *     pow(x,n/2) — makes it O(n) again! Classic mistake.)
 *
 * Dry run powFast(2, 10):
 *   pow(2,10) -> half = pow(2,5)
 *     pow(2,5) -> half = pow(2,2)
 *       pow(2,2) -> half = pow(2,1)
 *         pow(2,1) -> half = pow(2,0) = 1 -> odd: 1*1*2 = 2
 *       even: 2*2 = 4
 *     odd: 4*4*2 = 32
 *   even: 32*32 = 1024
 *   Only 4 levels instead of 10 multiplications.
 *
 * Time: O(log n) — n halves every call; for n = 2^31 that is ~31 calls.
 * If n doubles, we do just ONE extra step.
 * Space: O(log n) — recursion depth.
 *
 * WHY it works: any n is either 2k or 2k+1, so x^n = (x^k)^2 or (x^k)^2 * x.
 * Each step halves the exponent, like binary search halves the array.
 */
function powFast(x, n) {
  if (n < 0) return powFast(1 / x, -n); // negative exponent
  if (n === 0) return 1; // base case
  const half = powFast(x, Math.floor(n / 2)); // compute ONCE
  return n % 2 === 0 ? half * half : half * half * x;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Iterative binary exponentiation — O(log n) time, O(1) space.
 *    Look at the bits of n. Example n = 13 = 1101b:
 *      x^13 = x^8 * x^4 * x^1   (the bits that are 1)
 *    Keep squaring `base` (x, x^2, x^4, x^8...) and multiply it into the
 *    result whenever the current lowest bit of n is 1.
 *
 *    Dry run powIterative(3, 5)   (5 = 101b)
 *      | n | bit | base | result |
 *      | 5 |  1  |  3   |   3    |  result *= base
 *      | 2 |  0  |  9   |   3    |  skip
 *      | 1 |  1  |  81  |  243   |  result *= base
 *      | 0 | stop
 *
 *    Pros: no recursion, constant space. Cons: slightly less intuitive.
 *    Note: we use Math.floor(n / 2) instead of `n >>= 1` because bitwise
 *    operators in JS work on 32-bit signed ints — `-(-2147483648)` and
 *    larger values would break.
 *
 * B) Built-ins: Math.pow(x, n) or x ** n — use these in real code.
 *    BigInt for exact huge integers: 2n ** 100n.
 *
 * C) Modular fast power (powMod) — same algorithm with `% mod` after each
 *    multiplication; used in hashing/crypto problems.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: start by stating the O(n) idea in one
 * line, then write the recursive fast power (easiest to explain). If asked
 * for O(1) space, convert to the iterative bit version.
 */
function powIterative(x, n) {
  if (n < 0) {
    x = 1 / x;
    n = -n;
  }
  let result = 1;
  let base = x;
  while (n > 0) {
    if (n % 2 === 1) result *= base; // lowest bit is 1
    base *= base; // x, x^2, x^4, x^8 ...
    n = Math.floor(n / 2); // drop lowest bit
  }
  return result;
}

function powMod(x, n, mod) {
  // x, n non-negative integers; uses BigInt to avoid precision loss
  let result = 1n;
  let base = BigInt(x) % BigInt(mod);
  let e = BigInt(n);
  const m = BigInt(mod);
  while (e > 0n) {
    if (e % 2n === 1n) result = (result * base) % m;
    base = (base * base) % m;
    e /= 2n;
  }
  return Number(result);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Why is pow(x, n/2) * pow(x, n/2) still slow?
 *    -> Two calls per level: T(n) = 2T(n/2) + 1 = O(n). Store `half`.
 *
 * 2. How do you handle n = -2147483648 in languages with 32-bit ints?
 *    -> -n overflows in Java/C++. In JS numbers are 64-bit floats, so it is
 *       fine, but don't use `n >> 1` / `n & 1` on it.
 *
 * 3. Compute (x^n) % m for huge n (e.g. 10^18)?
 *    -> Modular fast power (powMod above); use BigInt to avoid precision loss
 *       past 2^53.
 *
 * 4. What is the recurrence and how do you get O(log n)?
 *    -> T(n) = T(n/2) + O(1). Halving until 1 takes log2(n) steps.
 *
 * 5. Is the result exact for big numbers?
 *    -> No — floats have 53 bits of precision. 3^40 is already beyond
 *       Number.MAX_SAFE_INTEGER. Use BigInt for exact integer results.
 *
 * 6. Where else is "repeated squaring" used?
 *    -> Matrix exponentiation (Fibonacci in O(log n)), RSA, modular inverse.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Calling the recursion twice: `return pow(x, n/2) * pow(x, n/2)` -> O(n).
 *
 * 2. Forgetting negative n: the brute loop `for (i < n)` just returns 1.
 *
 * 3. Using `n / 2` without flooring for odd n -> n becomes 2.5, 1.25, ...
 *    and never hits 0 exactly -> infinite recursion / stack overflow.
 *
 * 4. Using bitwise ops (`n >> 1`, `n & 1`) on values outside 32-bit range.
 *
 * 5. Forgetting the base case n === 0 (or returning x instead of 1).
 *
 * 6. Comparing floats with === in tests: 2^-3 is exact (0.125) but
 *    0.1^3 is 0.0010000000000000002. Compare with a tolerance.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok =
    typeof actual === 'number' && typeof expected === 'number' && isFinite(expected)
      ? Math.abs(actual - expected) <= 1e-9 * Math.max(1, Math.abs(expected))
      : JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${actual} expected ${expected}`}`);
}

const cases = [
  [2, 10, 1024],
  [2, -2, 0.25],
  [5, 0, 1],
  [0, 5, 0],
  [1, 1000, 1],
  [-1, 3, -1],
  [-2, 4, 16],
  [2.5, 3, 15.625],
  [0.5, -3, 8],
];
const fns = { powBrute, powBruteRec, powFast, powIterative };
for (const [name, fn] of Object.entries(fns)) {
  for (const [x, n, expected] of cases) check(`${name}(${x}, ${n})`, fn(x, n), expected);
}

console.log('--- huge n (only O(log n) versions) ---');
// Note: for x like 1.0000001 and n = 2^31-1, repeated squaring accumulates
// float rounding error (~1e-8 relative) — a good talking point, not a bug.
check('powFast(2, 1000) === 2 ** 1000', powFast(2, 1000), 2 ** 1000);
check('powFast(-1, 2^31-1) -> -1 in ~31 steps', powFast(-1, 2147483647), -1);
check('powIterative(-1, -2147483648)', powIterative(-1, -2147483648), 1);
check('powFast(1, -2147483648)', powFast(1, -2147483648), 1);
check('powFast(0, -1) -> Infinity', powFast(0, -1), Infinity);

console.log('--- modular power ---');
check('powMod(2, 10, 1000)', powMod(2, 10, 1000), 24);
check('powMod(3, 200, 13)', powMod(3, 200, 13), Number(3n ** 200n % 13n));
