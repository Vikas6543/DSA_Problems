/**
 * ==========================================================================
 * Logic Building Basics | Q05: Fibonacci Series and Nth Fibonacci Number
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Fibonacci: F(0) = 0, F(1) = 1, F(n) = F(n-1) + F(n-2).
 *    Series:  0, 1, 1, 2, 3, 5, 8, 13, 21, 34, ...
 *
 *    Task A: fib(n) -> the nth Fibonacci number.
 *      fib(0) -> 0, fib(1) -> 1, fib(10) -> 55, fib(50) -> 12586269025
 *    Task B: fibSeries(count) -> the first `count` numbers.
 *      fibSeries(7) -> [0, 1, 1, 2, 3, 5, 8]
 *
 *    Constraints: 0 <= n <= 78 for exact Number results (F(79) > 2^53);
 *    use BigInt beyond that.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: clarify indexing! Does the series start
 *      with 0 or 1? Is fib(1) = 1 or fib(1) = 0? (We use F(0)=0, F(1)=1.)
 *    - Identifying the expected output: a number (Task A) / array (Task B).
 *    - Thinking about a solution: the definition IS a recursion, so the first
 *      idea is naive recursion. Then notice it recomputes the same values
 *      again and again -> cache them (memoization) -> or build bottom-up
 *      keeping only the last two values (O(1) space).
 *      This problem is the classic introduction to Dynamic Programming.
 *    - Edge cases: n = 0, n = 1, negative n, large n (precision -> BigInt),
 *      count = 0 or 1 for the series.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive recursion)
// ==========================================================================
/*
 * Logic: directly translate the formula.
 *
 * Why it's slow — the call tree for fib(5):
 *                         fib(5)
 *                /                    \
 *            fib(4)                  fib(3)
 *           /      \                /      \
 *       fib(3)    fib(2)        fib(2)    fib(1)
 *       /    \    /    \        /    \
 *   fib(2) fib(1) f(1) f(0)  fib(1) fib(0)
 *   /   \
 * f(1) f(0)
 *   fib(3) is computed 2 times, fib(2) 3 times... the tree roughly doubles
 *   at each level.
 *
 * Time: O(2^n) (more precisely ~1.618^n). Adding 1 to n almost doubles the
 *       work: fib(40) needs ~330 million calls.
 * Space: O(n) — the deepest path of the call stack.
 */
function fibRecursive(n) {
  if (n < 2) return n; // fib(0) = 0, fib(1) = 1
  return fibRecursive(n - 1) + fibRecursive(n - 2);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (memoization, then iterative O(1) space)
// ==========================================================================
/*
 * Step 1 — Memoization (top-down DP):
 *   Store each fib(k) the first time it's computed; later calls read the
 *   cache. Each k from 0..n is computed ONCE.
 *   Time: O(n). Space: O(n) cache + O(n) call stack.
 *
 * Step 2 — Iterative (bottom-up DP with two variables):
 *   We only ever need the previous TWO values. Slide a window of two:
 *     prev = F(i-2), curr = F(i-1)  ->  next = prev + curr
 *
 * Dry run fibIterative(6):
 *   | i | prev | curr | (after step: prev, curr = curr, prev+curr) |
 *   |---|------|------|---------------------------------------------|
 *   | - | 0    | 1    | start: F(0), F(1)                           |
 *   | 2 | 1    | 1    | F(2) = 1                                    |
 *   | 3 | 1    | 2    | F(3) = 2                                    |
 *   | 4 | 2    | 3    | F(4) = 3                                    |
 *   | 5 | 3    | 5    | F(5) = 5                                    |
 *   | 6 | 5    | 8    | F(6) = 8  -> return curr                    |
 *
 * Time: O(n) — one loop; double n, double the work.
 * Space: O(1) — just two variables.
 * WHY it works: overlapping sub-problems are solved once, in order, and
 * old results we no longer need are thrown away.
 */
function fibMemo(n, memo = new Map()) {
  if (n < 2) return n;
  if (memo.has(n)) return memo.get(n);
  const value = fibMemo(n - 1, memo) + fibMemo(n - 2, memo);
  memo.set(n, value);
  return value;
}

function fibIterative(n) {
  if (n < 2) return n;
  let prev = 0;
  let curr = 1;
  for (let i = 2; i <= n; i++) {
    [prev, curr] = [curr, prev + curr];
  }
  return curr;
}

// Task B: the series (first `count` numbers)
function fibSeries(count) {
  const series = [];
  let a = 0;
  let b = 1;
  for (let i = 0; i < count; i++) {
    series.push(a);
    [a, b] = [b, a + b];
  }
  return series;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Tabulation array (bottom-up with full table).
 *     Pros: easy to visualise, gives the whole series. Cons: O(n) space.
 */
function fibTable(n) {
  const dp = [0, 1];
  for (let i = 2; i <= n; i++) dp[i] = dp[i - 1] + dp[i - 2];
  return dp[n];
}

/*
 * (b) BigInt version for exact large values (F(100), F(1000)).
 */
function fibBigInt(n) {
  let prev = 0n;
  let curr = 1n;
  if (n === 0) return 0n;
  for (let i = 2; i <= n; i++) [prev, curr] = [curr, prev + curr];
  return curr;
}

/*
 * (c) Generator — produce the series lazily, as many as needed.
 *     Pros: memory O(1), great for "first N" or "while < limit".
 */
function* fibGenerator() {
  let a = 0;
  let b = 1;
  while (true) {
    yield a;
    [a, b] = [b, a + b];
  }
}

function fibUpTo(limit) {
  const out = [];
  for (const f of fibGenerator()) {
    if (f > limit) break; // breaking out of for...of closes the generator
    out.push(f);
  }
  return out;
}

/*
 * (d) Binet's formula (closed form): F(n) = round(phi^n / sqrt(5)).
 *     Pros: O(1) arithmetic. Cons: floating point makes it wrong for
 *     n > ~70. Mention only as trivia.
 */
function fibBinet(n) {
  const phi = (1 + Math.sqrt(5)) / 2;
  return Math.round(phi ** n / Math.sqrt(5));
}

/*
 * (e) Matrix exponentiation / fast doubling: O(log n). Rarely asked at
 *     3-5 YOE frontend interviews; know that it exists.
 *       F(2k)   = F(k) * (2*F(k+1) - F(k))
 *       F(2k+1) = F(k)^2 + F(k+1)^2
 */
function fibFastDoubling(n) {
  // returns [F(n), F(n+1)] as BigInt
  if (n === 0) return [0n, 1n];
  const [a, b] = fibFastDoubling(Math.floor(n / 2));
  const c = a * (2n * b - a);
  const d = a * a + b * b;
  return n % 2 === 0 ? [c, d] : [d, c + d];
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Show naive recursion, explain WHY it's O(2^n) with the call tree, add
 *   memoization (O(n)), then finish with the iterative two-variable version
 *   (O(n) time, O(1) space). This progression is exactly what interviewers
 *   want to see.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Write a generic memoize(fn) HOF and use it on fib.
 *     Note: the recursive calls must go through the memoized function,
 *     so reassign: fib = memoize(fib) or reference the memoized version.
 * Q2: Is a number a Fibonacci number?  n is Fibonacci iff 5n^2 + 4 or
 *     5n^2 - 4 is a perfect square.
 * Q3: Climbing stairs (1 or 2 steps) — ways(n) = ways(n-1) + ways(n-2),
 *     same recurrence (ways(n) = F(n+1)).
 * Q4: Sum of even Fibonacci numbers below 4 million? Use the generator.
 * Q5: Largest n before Number loses precision? F(78) is the last exact one.
 */
function memoize(fn) {
  const cache = new Map();
  return function (n) {
    if (cache.has(n)) return cache.get(n);
    const result = fn(n);
    cache.set(n, result);
    return result;
  };
}
const fibMemoized = memoize((n) => (n < 2 ? n : fibMemoized(n - 1) + fibMemoized(n - 2)));

function isPerfectSquare(x) {
  const r = Math.round(Math.sqrt(x));
  return r * r === x;
}
function isFibonacciNumber(n) {
  return n >= 0 && (isPerfectSquare(5 * n * n + 4) || isPerfectSquare(5 * n * n - 4));
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Off-by-one indexing (series starting at 1, 1 vs 0, 1) — clarify first.
 * 2. Missing base case for n = 0 -> fib(0) recurses into negatives forever.
 * 3. Creating the memo object INSIDE the function on each call -> no reuse:
 *      function fib(n) { const memo = {}; ... }   // cache dies every call
 * 4. Using naive recursion for n = 50 -> takes minutes.
 * 5. Swapping without a temp: prev = curr; curr = prev + curr; (prev already
 *    overwritten!) -> wrong numbers. Use destructuring or a temp.
 * 6. Trusting Number for n > 78.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const cases = [
  [0, 0],
  [1, 1],
  [2, 1],
  [3, 2],
  [10, 55],
  [20, 6765],
];
const approaches = { fibRecursive, fibMemo, fibIterative, fibTable, fibBinet, fibMemoized };
for (const [name, fn] of Object.entries(approaches)) {
  for (const [n, expected] of cases) check(`${name}(${n})`, fn(n), expected);
}

check('fibIterative(50)', fibIterative(50), 12586269025);
check('fibMemo(78)', fibMemo(78), 8944394323791464);
check('fibBigInt(100)', fibBigInt(100).toString(), '354224848179261915075');
check('fibBigInt(0)', fibBigInt(0).toString(), '0');
check('fibFastDoubling(100)', fibFastDoubling(100)[0].toString(), '354224848179261915075');
check('Binet breaks for large n', fibBinet(75) === fibIterative(75), false);

check('fibSeries(7)', fibSeries(7), [0, 1, 1, 2, 3, 5, 8]);
check('fibSeries(0)', fibSeries(0), []);
check('fibSeries(1)', fibSeries(1), [0]);
check('fibUpTo(30)', fibUpTo(30), [0, 1, 1, 2, 3, 5, 8, 13, 21]);

check('isFibonacciNumber(21)', isFibonacciNumber(21), true);
check('isFibonacciNumber(22)', isFibonacciNumber(22), false);

// count naive calls to SHOW the exponential growth
let calls = 0;
function fibCounted(n) {
  calls++;
  return n < 2 ? n : fibCounted(n - 1) + fibCounted(n - 2);
}
fibCounted(20);
console.log(`\nNaive recursion: fib(20) made ${calls} calls (iterative needs 19 loop steps).`);
