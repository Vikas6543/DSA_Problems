/**
 * ==========================================================================
 * JS Fundamentals | Q08: Swap Two Variables
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Swap the values of two variables a and b.
 *      a = 5, b = 10   -> a = 10, b = 5
 *      a = 'x', b = 'y' -> a = 'y', b = 'x'
 *    Follow-up: "Can you do it WITHOUT a third variable?"
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: after the swap each variable holds the
 *      other's ORIGINAL value. The trap: `a = b; b = a;` loses a's value
 *      because the first line overwrites it.
 *      Ask: are they numbers only? Same variable twice? Inside an array?
 *    - Identifying the expected output: the two variables, exchanged.
 *      In a function we return [a, b] because primitives are passed by value
 *      (see Q04) — a function can't swap the caller's variables.
 *    - Thinking about a solution: save one value somewhere safe first
 *      (temp variable), or compute both new values at once (destructuring).
 *    - Edge cases: equal values, swapping an element with itself in an
 *      array (XOR trick zeroes it!), very large numbers (arithmetic overflow
 *      / precision loss), non-numbers (arithmetic/XOR only work on numbers),
 *      floating point values.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (temporary variable)
// ==========================================================================
/*
 * Logic: copy a into temp, put b into a, put temp into b.
 *
 * Dry run a = 5, b = 10:
 *   | step        | temp | a  | b  |
 *   |-------------|------|----|----|
 *   | temp = a    | 5    | 5  | 10 |
 *   | a = b       | 5    | 10 | 10 |
 *   | b = temp    | 5    | 10 | 5  |
 *
 * Time: O(1) — three assignments, no matter the values.
 * Space: O(1) — one extra variable.
 * Pros: works for ANY type, crystal clear, fastest in practice.
 */
function swapWithTemp(a, b) {
  const temp = a;
  a = b;
  b = temp;
  return [a, b];
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (array destructuring, the modern idiom)
// ==========================================================================
/*
 * Logic: [a, b] = [b, a];
 * The right side is evaluated FIRST and builds a temporary array [10, 5]
 * holding both original values. Then destructuring assigns a = 10, b = 5.
 *
 * Dry run a = 5, b = 10:
 *   | step                        | a  | b  |
 *   |-----------------------------|----|----|
 *   | evaluate RHS -> [10, 5]     | 5  | 10 |
 *   | a = RHS[0]                  | 10 | 10 |
 *   | b = RHS[1]                  | 10 | 5  |
 *
 * Time: O(1). Space: O(1) (a tiny temporary array, engines optimise it).
 * Why it's "optimized": not faster than temp, but shortest, works for any
 * type, and is the idiomatic answer in modern JS (and works for array
 * elements: [arr[i], arr[j]] = [arr[j], arr[i]]).
 *
 * GOTCHA: if the previous line has no semicolon, ASI can break it:
 *     let x = 1
 *     [a, b] = [b, a]   // parsed as: let x = 1[a, b] = [b, a]  -> error
 *   Always end the previous line with a semicolon.
 */
function swapWithDestructuring(a, b) {
  [a, b] = [b, a];
  return [a, b];
}

function swapArrayElements(arr, i, j) {
  [arr[i], arr[j]] = [arr[j], arr[i]]; // in place
  return arr;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Arithmetic (numbers only, no third variable)
 *       a = a + b;  // a holds the SUM
 *       b = a - b;  // sum - old b = old a
 *       a = a - b;  // sum - old a = old b
 *     Dry run a=5, b=10: a=15 -> b=5 -> a=10.
 *     Cons: numbers only; with very large numbers the sum can exceed
 *     Number.MAX_SAFE_INTEGER and lose precision; floats can drift
 *     (0.1 + 0.2 issues).
 */
function swapWithArithmetic(a, b) {
  a = a + b;
  b = a - b;
  a = a - b;
  return [a, b];
}

/*
 * (b) XOR (integers only, no third variable)
 *       a = a ^ b; b = a ^ b; a = a ^ b;
 *     Works because x ^ x = 0 and x ^ 0 = x.
 *     Dry run a=5 (0101), b=10 (1010):
 *       a = 0101 ^ 1010 = 1111 (15)
 *       b = 1111 ^ 1010 = 0101 (5)
 *       a = 1111 ^ 0101 = 1010 (10)
 *     Cons: only 32-bit integers (JS converts to int32: decimals and big
 *     numbers break); if both refer to the SAME array slot, it becomes 0.
 */
function swapWithXor(a, b) {
  a = a ^ b;
  b = a ^ b;
  a = a ^ b;
  return [a, b];
}

function xorSwapInArray(arr, i, j) {
  arr[i] = arr[i] ^ arr[j];
  arr[j] = arr[i] ^ arr[j];
  arr[i] = arr[i] ^ arr[j];
  return arr;
}

/*
 * (c) One-liner trick: b = [a, (a = b)][0];
 *     The array literal captures old a, then the assignment sets a = b.
 *     Clever but unreadable — mention it, don't use it.
 */
function swapOneLiner(a, b) {
  b = [a, (a = b)][0];
  return [a, b];
}

/*
 * (d) Swapping object properties: ({ x: o.y, y: o.x } = o) style or
 *     [o.x, o.y] = [o.y, o.x];
 */
function swapProps(o) {
  [o.x, o.y] = [o.y, o.x];
  return o;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Write destructuring [a, b] = [b, a] — clean and works for all types.
 *   If asked "without a third variable / without destructuring", show
 *   arithmetic or XOR AND immediately list their pitfalls (numbers only,
 *   overflow, same-index XOR bug). Pitfall awareness is what scores points.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Can a function swap two variables of the caller?
 *     No (pass-by-value). Return the swapped pair, or swap inside an
 *     object/array that the caller shares.
 * Q2: Why does XOR swap of arr[i] with arr[i] produce 0?
 *     First step: arr[i] = x ^ x = 0. Both "variables" are the same slot,
 *     so the original value is destroyed.
 * Q3: Swap without temp for strings?
 *     a = a + b; b = a.slice(0, a.length - b.length); a = a.slice(b.length);
 *     (works, but just use destructuring).
 * Q4: Which is fastest?
 *     Temp variable. Modern engines optimise destructuring well too; the
 *     difference is negligible.
 * Q5: Rotate three variables a -> b -> c -> a?
 *     [a, b, c] = [c, a, b];
 */
function swapStringsNoTemp(a, b) {
  a = a + b;
  b = a.slice(0, a.length - b.length);
  a = a.slice(b.length);
  return [a, b];
}

function rotateThree(a, b, c) {
  [a, b, c] = [c, a, b];
  return [a, b, c];
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. a = b; b = a;  -> both end up with b's value.
 * 2. Missing semicolon before [a, b] = [b, a] (ASI bug).
 * 3. Arithmetic swap with strings: '5' + '10' = '510' -> garbage.
 * 4. XOR swap with decimals: 1.5 ^ 0 -> 1 (fraction lost).
 * 5. XOR/arithmetic swap of the same array index -> value becomes 0.
 * 6. Arithmetic overflow beyond 2^53 -> precision loss.
 * 7. Expecting function swap(a, b) to change the caller's variables.
 */
function wrongSwap(a, b) {
  a = b;
  b = a;
  return [a, b];
}

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const general = [
  [5, 10],
  ['x', 'y'],
  [{ id: 1 }, [2]],
  [7, 7],
  [-3, 4],
];
for (const [a, b] of general) {
  check(`temp (${JSON.stringify(a)}, ${JSON.stringify(b)})`, swapWithTemp(a, b), [b, a]);
  check(`destructuring (${JSON.stringify(a)}, ${JSON.stringify(b)})`, swapWithDestructuring(a, b), [b, a]);
  check(`one-liner (${JSON.stringify(a)}, ${JSON.stringify(b)})`, swapOneLiner(a, b), [b, a]);
}

check('arithmetic ints', swapWithArithmetic(5, 10), [10, 5]);
check('arithmetic negatives', swapWithArithmetic(-3, 4), [4, -3]);
check('XOR ints', swapWithXor(5, 10), [10, 5]);
check('XOR negatives', swapWithXor(-3, 4), [4, -3]);

// pitfalls demonstrated
// '5' + '10' = '510' -> b = '510' - '10' = 500 -> a = '510' - 500 = 10
check('arithmetic with strings gives garbage', swapWithArithmetic('5', '10'), [10, 500]);
check('XOR with decimals loses fraction', swapWithXor(1.5, 2.5), [2, 1]);
const big = Number.MAX_SAFE_INTEGER;
const [bigA, bigB] = swapWithArithmetic(big, 2);
check('arithmetic overflow loses precision', bigA === 2 && bigB === big, false);
check('XOR same index destroys value', xorSwapInArray([4, 9], 0, 0), [0, 9]);
check('destructuring same index is safe', swapArrayElements([4, 9], 0, 0), [4, 9]);
check('wrong swap', wrongSwap(1, 2), [2, 2]);

check('array elements swap', swapArrayElements([1, 2, 3, 4], 0, 3), [4, 2, 3, 1]);
check('object props swap', swapProps({ x: 1, y: 2 }), { x: 2, y: 1 });
check('strings without temp', swapStringsNoTemp('hello', 'hi'), ['hi', 'hello']);
check('rotate three', rotateThree(1, 2, 3), [3, 1, 2]);

// direct in-scope swap (not through a function)
let p = 'left';
let q = 'right';
[p, q] = [q, p];
check('in-scope destructuring swap', [p, q], ['right', 'left']);
