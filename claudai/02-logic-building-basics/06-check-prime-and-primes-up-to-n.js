/**
 * ==========================================================================
 * Logic Building Basics | Q06: Check Prime and List All Primes up to N
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Task A: isPrime(n) -> true if n is prime (exactly two divisors: 1, n).
 *      isPrime(2) -> true, isPrime(15) -> false, isPrime(1) -> false
 *    Task B: primesUpTo(n) -> array of all primes <= n.
 *      primesUpTo(20) -> [2, 3, 5, 7, 11, 13, 17, 19]
 *
 *    Constraints: n integer, 0 <= n <= 10^7 for Task B.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a prime is > 1 and has no divisors other
 *      than 1 and itself. 0 and 1 are NOT prime. 2 is the only even prime.
 *      Ask: negatives? (not prime) non-integers? (not prime) range of n?
 *    - Identifying the expected output: boolean / sorted array of numbers.
 *    - Thinking about a solution:
 *        Brute: try every divisor 2..n-1.
 *        Insight 1: divisors come in PAIRS (a * b = n). One of each pair is
 *          <= sqrt(n). So testing up to sqrt(n) is enough.
 *        Insight 2: skip even numbers after checking 2.
 *        For MANY numbers (Task B), don't test each one — cross out
 *          multiples instead: Sieve of Eratosthenes.
 *    - Edge cases: 0, 1, 2, 3, negative numbers, perfect squares (25, 49 —
 *      the loop must INCLUDE sqrt(n): use i * i <= n), large primes.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (trial division up to n - 1)
// ==========================================================================
/*
 * Logic: if any i in [2, n-1] divides n, it's not prime.
 *
 * Dry run isPrimeBrute(9):
 *   | i | 9 % i | divides? |
 *   |---|-------|----------|
 *   | 2 | 1     | no       |
 *   | 3 | 0     | YES -> return false |
 *
 * Time: O(n) per number — for a prime we test ~n divisors. For a list up to
 *       N that's O(N^2): 10x bigger N -> 100x more work.
 * Space: O(1).
 */
function isPrimeBrute(n) {
  if (!Number.isInteger(n) || n < 2) return false;
  for (let i = 2; i < n; i++) {
    if (n % i === 0) return false;
  }
  return true;
}

function primesUpToBrute(n) {
  const primes = [];
  for (let k = 2; k <= n; k++) if (isPrimeBrute(k)) primes.push(k);
  return primes;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (sqrt trial division + Sieve of Eratosthenes)
// ==========================================================================
/*
 * isPrimeOptimized — why sqrt is enough:
 *   If n = a * b with a <= b, then a * a <= a * b = n, so a <= sqrt(n).
 *   Any composite number has a divisor <= sqrt(n). If none is found, prime.
 *   Plus: handle 2 and 3, reject multiples of 2 and 3, then test only
 *   numbers of the form 6k ± 1 (all primes > 3 look like that).
 *
 * Dry run isPrimeOptimized(97):
 *   n%2, n%3 != 0. i = 5: 5*5=25 <= 97, 97%5=2, 97%7=6
 *                 i = 11: 121 > 97 -> stop -> prime.
 *   Only 2 loop iterations instead of 95!
 *
 * Time: O(sqrt n) — n = 1,000,000 needs ~1000/3 checks, not a million.
 * Space: O(1).
 *
 * Sieve of Eratosthenes — for ALL primes up to n:
 *   1. Make a boolean array isComposite[0..n], all false.
 *   2. For p from 2 while p*p <= n: if p is not composite, it's prime —
 *      mark p*p, p*p+p, p*p+2p, ... as composite.
 *      (Start at p*p because smaller multiples k*p with k < p were already
 *       crossed out by the smaller prime k.)
 *   3. Every index >= 2 still false is prime.
 *
 * Dry run sieve(20):
 *   | p | marks composite                    |
 *   |---|------------------------------------|
 *   | 2 | 4 6 8 10 12 14 16 18 20            |
 *   | 3 | 9 12 15 18                         |
 *   | 4 | skip (composite)                   |
 *   | 5 | 5*5 = 25 > 20 -> stop outer loop   |
 *   Remaining: 2 3 5 7 11 13 17 19
 *
 * Time: O(n log log n) — practically linear; log log n is ~3 for n = 10^7.
 * Space: O(n) for the array (Uint8Array = 1 byte per number).
 * WHY it's faster: we never DIVIDE; each composite is crossed out a few
 * times by its prime factors, instead of every number being tested.
 */
function isPrimeOptimized(n) {
  if (!Number.isInteger(n) || n < 2) return false;
  if (n < 4) return true; // 2 and 3
  if (n % 2 === 0 || n % 3 === 0) return false;
  for (let i = 5; i * i <= n; i += 6) {
    if (n % i === 0 || n % (i + 2) === 0) return false; // 6k-1 and 6k+1
  }
  return true;
}

function sieveOfEratosthenes(n) {
  if (n < 2) return [];
  const isComposite = new Uint8Array(n + 1); // all 0 (false)
  for (let p = 2; p * p <= n; p++) {
    if (isComposite[p]) continue;
    for (let multiple = p * p; multiple <= n; multiple += p) {
      isComposite[multiple] = 1;
    }
  }
  const primes = [];
  for (let i = 2; i <= n; i++) if (!isComposite[i]) primes.push(i);
  return primes;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Simple sqrt version (what most people write; perfectly fine).
 *     Pros: easiest to explain. Cons: tests even divisors needlessly.
 */
function isPrimeSqrt(n) {
  if (n < 2) return false;
  for (let i = 2; i <= Math.sqrt(n); i++) {
    if (n % i === 0) return false;
  }
  return true;
}

/*
 * (b) Primes up to n using sqrt test on each number — O(n * sqrt n).
 *     Pros: no big array. Cons: slower than the sieve for large n.
 */
function primesUpToSqrt(n) {
  const primes = [];
  for (let k = 2; k <= n; k++) if (isPrimeOptimized(k)) primes.push(k);
  return primes;
}

/*
 * (c) Functional style with Array.from + filter.
 */
function primesUpToFunctional(n) {
  return Array.from({ length: Math.max(0, n - 1) }, (_, i) => i + 2).filter(isPrimeSqrt);
}

/*
 * (d) Trial division by known primes only — keep found primes and test each
 *     new number only against primes <= its sqrt.
 */
function primesUpToIncremental(n) {
  const primes = [];
  for (let k = 2; k <= n; k++) {
    let prime = true;
    for (const p of primes) {
      if (p * p > k) break;
      if (k % p === 0) {
        prime = false;
        break;
      }
    }
    if (prime) primes.push(k);
  }
  return primes;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   isPrime: write the sqrt version and EXPLAIN the divisor-pair argument;
 *   mention the 6k±1 trick as a bonus.
 *   Primes up to n: write the Sieve. Explain why the inner loop starts at
 *   p*p and the outer loop stops at sqrt(n).
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Why `i * i <= n` instead of `i <= Math.sqrt(n)`?
 *     Avoids recomputing sqrt each iteration and floating point issues.
 * Q2: Count primes below n (LeetCode 204)?  Sieve, count the falses.
 * Q3: Prime factorisation of n?  Divide by 2 while possible, then odd i up
 *     to sqrt(n); leftover > 1 is a prime factor. O(sqrt n).
 * Q4: Primes in a range [L, R] with R up to 10^12?  Segmented sieve.
 * Q5: Memory of the sieve for n = 10^8?  100 MB with Uint8Array; use a
 *     bitset or segmented sieve.
 * Q6: nth prime?  Sieve up to an estimate (n * (ln n + ln ln n)) and pick.
 */
function primeFactors(n) {
  const factors = [];
  while (n % 2 === 0) {
    factors.push(2);
    n /= 2;
  }
  for (let i = 3; i * i <= n; i += 2) {
    while (n % i === 0) {
      factors.push(i);
      n /= i;
    }
  }
  if (n > 1) factors.push(n);
  return factors;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Saying 1 is prime (it has only one divisor).
 * 2. Loop condition `i < Math.sqrt(n)` (strict) -> 25, 49 reported prime.
 * 3. Forgetting 2 when skipping evens -> 2 reported as not prime.
 * 4. Sieve outer loop up to n instead of sqrt(n) (correct but wasteful) or
 *    inner loop starting at 2*p (correct but slower).
 * 5. Using a normal Array(n).fill(true) for huge n -> lots of memory; use
 *    Uint8Array.
 * 6. Not handling negatives / non-integers -> isPrime(-7) or isPrime(2.5)
 *    returning true.
 */
function isPrimeStrictBug(n) {
  if (n < 2) return false;
  for (let i = 2; i < Math.sqrt(n); i++) if (n % i === 0) return false; // BUG
  return true;
}

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const primeCases = [
  [-7, false],
  [0, false],
  [1, false],
  [2, true],
  [3, true],
  [4, false],
  [9, false],
  [25, false],
  [29, true],
  [49, false],
  [97, true],
  [7919, true],
  [1000000007, true],
];
for (const [n, expected] of primeCases) {
  check(`isPrimeOptimized(${n})`, isPrimeOptimized(n), expected);
  check(`isPrimeSqrt(${n})`, isPrimeSqrt(n), expected);
  if (n < 10000) check(`isPrimeBrute(${n})`, isPrimeBrute(n), expected);
}
check('isPrimeOptimized(2.5)', isPrimeOptimized(2.5), false);

const primes20 = [2, 3, 5, 7, 11, 13, 17, 19];
const listApproaches = { primesUpToBrute, sieveOfEratosthenes, primesUpToSqrt, primesUpToFunctional, primesUpToIncremental };
for (const [name, fn] of Object.entries(listApproaches)) {
  check(`${name}(20)`, fn(20), primes20);
  check(`${name}(2)`, fn(2), [2]);
  check(`${name}(1)`, fn(1), []);
  check(`${name}(0)`, fn(0), []);
}

check('sieve count below 1,000,000', sieveOfEratosthenes(1000000).length, 78498);
check('sieve agrees with sqrt approach up to 5000', sieveOfEratosthenes(5000), primesUpToSqrt(5000));

check('primeFactors(360)', primeFactors(360), [2, 2, 2, 3, 3, 5]);
check('primeFactors(97)', primeFactors(97), [97]);
check('strict < sqrt bug: 25 reported prime', isPrimeStrictBug(25), true);

// rough timing to feel the difference (small n so it stays fast)
let t = Date.now();
primesUpToBrute(20000);
const bruteMs = Date.now() - t;
t = Date.now();
sieveOfEratosthenes(20000);
const sieveMs = Date.now() - t;
console.log(`\nprimes up to 20000 — brute: ${bruteMs} ms, sieve: ${sieveMs} ms`);
