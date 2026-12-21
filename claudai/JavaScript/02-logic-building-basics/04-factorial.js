/**
 * ==========================================================================
 * Logic Building Basics | Q04: Factorial
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Return n! = n * (n-1) * ... * 2 * 1, with 0! = 1.
 *
 *      5  -> 120
 *      0  -> 1
 *      1  -> 1
 *      25 -> 15511210043330985984000000 (needs BigInt for an exact answer)
 *
 *    Constraints: n is a non-negative integer. For negatives / non-integers,
 *    throw an error (factorial is undefined there).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: multiply all integers from 1 to n.
 *      Ask: how large can n be? Exact result or approximate? What to do
 *      for invalid input?
 *    - Identifying the expected output: a number (or BigInt for large n).
 *    - Thinking about a solution:
 *        Definition is recursive: n! = n * (n-1)!, base case 0! = 1.
 *        Iterative loop is just as easy and uses O(1) space.
 *    - KEY FACT: Number is a 64-bit float. Integers are exact only up to
 *      Number.MAX_SAFE_INTEGER = 2^53 - 1 ≈ 9.007e15.
 *        18! = 6402373705728000 (exact, < 2^53)
 *        19! = 121645100408832000 (> 2^53 — this happens to be exact because
 *              it has many trailing zero bits, but from ~23! on results are
 *              wrong in the last digits)
 *        171! = Infinity.
 *      For exact big results use BigInt (1n, 2n, ...).
 *    - Edge cases: 0, 1, negative, decimal, huge n (overflow / stack depth).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (plain recursion)
// ==========================================================================
/*
 * Logic: n! = n * (n-1)!, stop at n <= 1.
 *
 * Dry run factorialRecursive(4):
 *   | call   | waits for        | returns         |
 *   |--------|------------------|-----------------|
 *   | f(4)   | 4 * f(3)         | 4 * 6  = 24     |
 *   | f(3)   | 3 * f(2)         | 3 * 2  = 6      |
 *   | f(2)   | 2 * f(1)         | 2 * 1  = 2      |
 *   | f(1)   | base case        | 1               |
 *   The calls stack up, then results "unwind" from the bottom.
 *
 * Time: O(n) — n calls; double n, double the calls.
 * Space: O(n) — n frames on the call stack at the deepest point. Very large
 *        n (~10,000+) can throw "Maximum call stack size exceeded".
 */
function validate(n) {
  if (!Number.isInteger(n) || n < 0) {
    throw new RangeError('factorial is defined only for non-negative integers');
  }
}

function factorialRecursive(n) {
  validate(n);
  if (n <= 1) return 1;
  return n * factorialRecursive(n - 1);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (iterative loop + BigInt for exact big values)
// ==========================================================================
/*
 * Why approach 1 can be improved: recursion uses O(n) stack memory and can
 * overflow the stack. A loop does the same multiplications with O(1) space.
 * Also, Number loses precision past 2^53, so for exact answers use BigInt.
 *
 * Dry run factorialIterative(5):
 *   | i | result         |
 *   |---|----------------|
 *   | - | 1              |
 *   | 2 | 1 * 2 = 2      |
 *   | 3 | 2 * 3 = 6      |
 *   | 4 | 6 * 4 = 24     |
 *   | 5 | 24 * 5 = 120   |
 *
 * Time: O(n) multiplications. (With BigInt, each multiplication gets slower
 *       as the number grows, but for interviews say O(n).)
 * Space: O(1) for Number; BigInt result itself grows with n (O(n log n) bits).
 * WHY it's better: no call stack growth, no precision loss with BigInt.
 */
function factorialIterative(n) {
  validate(n);
  let result = 1;
  for (let i = 2; i <= n; i++) result *= i;
  return result;
}

function factorialBigInt(n) {
  validate(n);
  let result = 1n;
  for (let i = 2n; i <= BigInt(n); i++) result *= i;
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) reduce over a generated range — functional style.
 *     Pros: declarative. Cons: allocates an array of n elements (O(n) space).
 */
function factorialReduce(n) {
  validate(n);
  return Array.from({ length: n }, (_, i) => i + 1).reduce((acc, x) => acc * x, 1);
}

/*
 * (b) Tail-recursive style with an accumulator.
 *     Note: only Safari implements tail-call optimisation; V8 (Node/Chrome)
 *     does NOT, so this still uses O(n) stack in Node.
 */
function factorialTail(n, acc = 1) {
  if (n <= 1) return acc;
  return factorialTail(n - 1, acc * n);
}

/*
 * (c) Memoized factorial — useful when called MANY times (e.g. computing
 *     nCr repeatedly). Cache grows; each new n reuses previous results.
 */
const factCache = [1n, 1n];
function factorialMemo(n) {
  validate(n);
  for (let i = factCache.length; i <= n; i++) {
    factCache[i] = factCache[i - 1] * BigInt(i);
  }
  return factCache[n];
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Write the iterative version (safe, O(1) space). Mention recursion as
 *   the mathematical definition and its stack risk. Then say "beyond 18!
 *   Number loses precision, so I'd use BigInt" — that remark is often the
 *   real thing being tested.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Count trailing zeros of n! without computing it?
 *     Count factors of 5: floor(n/5) + floor(n/25) + floor(n/125) + ...
 *     (each zero needs a 2 and a 5; 2s are always more plentiful). O(log n).
 * Q2: Compute nCr = n! / (r! (n-r)!) without overflow?
 *     Multiply and divide step by step: res = res * (n - i) / (i + 1).
 * Q3: Why does recursion crash for n = 100000?
 *     Each call adds a stack frame; V8's stack holds ~10k frames.
 * Q4: Can you mix BigInt and Number?  No: 1n * 2 -> TypeError. Convert with
 *     BigInt(2) or Number(big).
 * Q5: What is 170! vs 171! as Number?  ~7.26e306 vs Infinity.
 */
function trailingZerosOfFactorial(n) {
  let count = 0;
  for (let p = 5; p <= n; p *= 5) count += Math.floor(n / p);
  return count;
}

function nCr(n, r) {
  r = Math.min(r, n - r); // symmetry: C(10, 8) = C(10, 2)
  let res = 1;
  for (let i = 0; i < r; i++) res = (res * (n - i)) / (i + 1); // always an integer
  return res;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Missing base case -> infinite recursion -> stack overflow.
 * 2. Base case `n === 1` only -> factorial(0) recurses forever (0, -1, ...).
 * 3. Starting result at 0 -> everything multiplies to 0.
 * 4. Trusting Number beyond 18! -> silently wrong digits.
 * 5. Mixing BigInt and Number: `result *= i` where result is 1n and i is 2.
 * 6. Not validating negatives/decimals -> returns 1 or loops oddly.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const numberCases = [
  [0, 1],
  [1, 1],
  [2, 2],
  [5, 120],
  [10, 3628800],
  [18, 6402373705728000],
];
const approaches = { factorialRecursive, factorialIterative, factorialReduce, factorialTail };
for (const [name, fn] of Object.entries(approaches)) {
  for (const [n, expected] of numberCases) check(`${name}(${n})`, fn(n), expected);
}

check('factorialBigInt(25)', factorialBigInt(25).toString(), '15511210043330985984000000');
check('factorialBigInt(0)', factorialBigInt(0).toString(), '1');
check('factorialMemo(25)', factorialMemo(25).toString(), '15511210043330985984000000');
check('factorialMemo(5) reuses cache', factorialMemo(5).toString(), '120');
check('Number loses precision at 25!', BigInt(factorialIterative(25)) === factorialBigInt(25), false);
check('171! as Number is Infinity', factorialIterative(171), null); // JSON.stringify(Infinity) -> null
check('170! is finite', Number.isFinite(factorialIterative(170)), true);

function errorName(fn) {
  try {
    fn();
    return 'no error';
  } catch (e) {
    return e.constructor.name;
  }
}
check('negative input throws', errorName(() => factorialIterative(-1)), 'RangeError');
check('decimal input throws', errorName(() => factorialRecursive(2.5)), 'RangeError');
check('deep recursion overflows stack', errorName(() => factorialTail(1e6)), 'RangeError');
check('mixing BigInt and Number throws', errorName(() => 1n * 2), 'TypeError');

check('trailing zeros of 5!', trailingZerosOfFactorial(5), 1);
check('trailing zeros of 25!', trailingZerosOfFactorial(25), 6);
check('trailing zeros of 100!', trailingZerosOfFactorial(100), 24);
check('nCr(5, 2)', nCr(5, 2), 10);
check('nCr(10, 8)', nCr(10, 8), 45);
check('nCr(30, 15)', nCr(30, 15), 155117520);
