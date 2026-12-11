/**
 * ==========================================================================
 * Recursion | Q01: Recursion Basics — Print 1..n, n..1 and Sum of an Array
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Using RECURSION (a function that calls itself), write:
 *      a) printAscending(n)   -> prints 1, 2, ..., n
 *      b) printDescending(n)  -> prints n, n-1, ..., 1
 *      c) sumArray(arr)       -> returns the sum of all numbers in arr
 *
 *    Examples:
 *      printAscending(3)      -> 1 2 3
 *      printDescending(3)     -> 3 2 1
 *      sumArray([1, 2, 3, 4]) -> 10
 *      sumArray([])           -> 0
 *
 *    Constraints: n is a non-negative integer; arr contains numbers.
 *    (We collect printed values in an array so we can test them.)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: The interviewer wants to see that you
 *      understand the TWO parts of every recursive function:
 *        1. BASE CASE      — the smallest input you can answer directly,
 *                            which STOPS the recursion.
 *        2. RECURSIVE CASE — solve a smaller piece by calling yourself,
 *                            and trust that call to do its job
 *                            ("leap of faith").
 *      Ask: "Should n = 0 print nothing?", "Can the array be empty?",
 *      "How big can n get?" (that last one hints at stack overflow).
 *
 *    - Identifying the expected output: printing functions return nothing
 *      (we push into an `out` array for testing); sumArray returns a number.
 *
 *    - Thinking about a solution: Write the answer for n in terms of n-1.
 *        sum([a, ...rest]) = a + sum(rest)
 *        print 1..n        = print 1..(n-1), then print n
 *        print n..1        = print n, then print (n-1)..1
 *      Notice the ONLY difference between ascending and descending is
 *      whether you do the work BEFORE or AFTER the recursive call.
 *
 *    - Edge cases to consider: n = 0, n negative, empty array, single
 *      element, very large n (stack overflow ~10k+ frames in Node).
 *
 *    THE CALL STACK — VISUALISED
 *    Every function call gets a "stack frame" (its own local variables and
 *    the line to return to). Recursive calls stack up until the base case,
 *    then they "unwind" (return) in reverse order.
 *
 *      sumRec([1,2,3])
 *        |  push frame: 1 + sumRec([2,3])         (waiting...)
 *        |    push frame: 2 + sumRec([3])         (waiting...)
 *        |      push frame: 3 + sumRec([])        (waiting...)
 *        |        push frame: sumRec([]) -> 0     BASE CASE, return 0
 *        |      pop: 3 + 0 = 3
 *        |    pop: 2 + 3 = 5
 *        |  pop: 1 + 5 = 6
 *        result: 6
 *
 *    "Going down" = calls being pushed. "Coming back up" = returns popping.
 *    Code BEFORE the recursive call runs on the way down.
 *    Code AFTER the recursive call runs on the way back up.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (plain loops, to compare against)
// ==========================================================================
/*
 * Logic: Before writing recursion, know the loop version. Every simple
 * recursion has an equivalent loop. This is the baseline.
 *
 * Code explanation: a for loop counts up / down; a for...of loop adds.
 *
 * Dry run sumLoop([1,2,3]):
 *   | step | x | total |
 *   |  0   | - |   0   |
 *   |  1   | 1 |   1   |
 *   |  2   | 2 |   3   |
 *   |  3   | 3 |   6   |
 *
 * Time: O(n) — each element/number is visited once; double n, double work.
 * Space: O(1) — only a counter/total, no matter how big n is.
 */
function printAscendingLoop(n, out = []) {
  for (let i = 1; i <= n; i++) out.push(i);
  return out;
}

function printDescendingLoop(n, out = []) {
  for (let i = n; i >= 1; i--) out.push(i);
  return out;
}

function sumLoop(arr) {
  let total = 0;
  for (const x of arr) total += x;
  return total;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (the recursive solutions the interviewer wants)
// ==========================================================================
/*
 * "Optimized" here means "the clean recursive answer". Recursion is not
 * faster than a loop for these problems; the interviewer is testing that
 * you can think recursively — the skill you need for trees, subsets,
 * permutations, DFS, etc.
 *
 * a) printDescendingRec(n): work BEFORE the call (on the way down)
 *      base case: n <= 0 -> stop
 *      out.push(n); then recurse on n - 1
 *
 * b) printAscendingRec(n): work AFTER the call (on the way back up)
 *      base case: n <= 0 -> stop
 *      recurse on n - 1 FIRST; then out.push(n)
 *
 *    Dry run printAscendingRec(3):
 *      call(3) -> call(2) -> call(1) -> call(0) base, return
 *                                   push 1, return
 *                         push 2, return
 *               push 3, return
 *      out = [1, 2, 3]
 *
 * c) sumArrayRec(arr, i): use an INDEX instead of slicing.
 *      base case: i === arr.length -> 0 (sum of nothing is 0)
 *      recursive: arr[i] + sumArrayRec(arr, i + 1)
 *
 *    Why an index? `arr.slice(1)` copies the array every call:
 *    n copies of sizes n, n-1, ... => O(n^2) time and memory. The index
 *    version is O(n) time.
 *
 * Time: O(n) for all three — one call per number/element.
 * Space: O(n) — the call stack holds up to n frames at once. This is the
 * hidden cost of recursion compared to the O(1) loop.
 *
 * WHY it works: each call shrinks the problem by 1, so we are guaranteed
 * to reach the base case; the base case answers directly, and each frame
 * combines its piece with the answer returned from below.
 */
function printDescendingRec(n, out = []) {
  if (n <= 0) return out; // base case
  out.push(n); // work on the way DOWN
  printDescendingRec(n - 1, out); // smaller problem
  return out;
}

function printAscendingRec(n, out = []) {
  if (n <= 0) return out; // base case
  printAscendingRec(n - 1, out); // smaller problem FIRST
  out.push(n); // work on the way UP
  return out;
}

function sumArrayRec(arr, i = 0) {
  if (i === arr.length) return 0; // base case: nothing left
  return arr[i] + sumArrayRec(arr, i + 1);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Slice / destructuring version — most readable, but O(n^2) because
 *    every call copies the rest of the array.
 *      const sum = ([first, ...rest]) => first === undefined ? 0 : first + sum(rest);
 *    Pros: looks like the math definition. Cons: copies; breaks if the
 *    array contains `undefined`.
 *
 * B) Tail recursion with an accumulator — the running total is passed
 *    down, so nothing is left to do after the call returns.
 *    Pros: in languages with tail-call optimisation (TCO) this uses O(1)
 *    stack. Cons: V8/Node does NOT implement TCO (only Safari does), so in
 *    Node it still uses O(n) stack. Good to mention in interviews!
 *
 * C) Divide and conquer: sum(left half) + sum(right half).
 *    Stack depth becomes O(log n) instead of O(n), so it will not overflow
 *    even for 1,000,000 elements. Same O(n) total time.
 *
 * D) Built-in: arr.reduce((a, b) => a + b, 0) — what you write in real code.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write the index-based recursion
 * (Approach 2), explain the base case and the call stack, then mention
 * that in production you would use a loop or reduce because recursion
 * costs O(n) stack and can overflow.
 */
function sumArraySlice([first, ...rest]) {
  if (first === undefined) return 0;
  return first + sumArraySlice(rest);
}

function sumArrayTail(arr, i = 0, acc = 0) {
  if (i === arr.length) return acc; // answer is already in acc
  return sumArrayTail(arr, i + 1, acc + arr[i]); // tail call
}

function sumArrayDivide(arr, lo = 0, hi = arr.length - 1) {
  if (lo > hi) return 0; // empty range
  if (lo === hi) return arr[lo]; // single element
  const mid = Math.floor((lo + hi) / 2);
  return sumArrayDivide(arr, lo, mid) + sumArrayDivide(arr, mid + 1, hi);
}

// Stack overflow demo: what happens when recursion is too deep.
function countDown(n) {
  if (n === 0) return 0;
  return 1 + countDown(n - 1);
}

function detectStackOverflow(n) {
  try {
    countDown(n);
    return 'ok';
  } catch (e) {
    // In Node this is: RangeError: Maximum call stack size exceeded
    return e instanceof RangeError ? 'RangeError: ' + e.message : 'other error';
  }
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. What happens if you forget the base case?
 *    -> Infinite recursion until "RangeError: Maximum call stack size
 *       exceeded". The stack has a fixed size (~10k frames in Node by default).
 *
 * 2. How would you sum 1,000,000 numbers recursively without overflowing?
 *    -> Divide and conquer (depth log2(1e6) ≈ 20), or convert to a loop,
 *       or use an explicit stack/array (simulate recursion yourself).
 *
 * 3. What is tail recursion? Does JavaScript optimise it?
 *    -> The recursive call is the very last action. ES2015 specifies proper
 *       tail calls, but only Safari's JavaScriptCore implements them.
 *       V8 (Chrome/Node) does not.
 *
 * 4. Recursively sum a NESTED array like [1, [2, [3, 4]], 5]?
 *    -> For each item: if Array.isArray(item) add sumNested(item) else add item.
 *       This is where recursion really shines (unknown depth).
 *
 * 5. Recursion vs iteration — when to prefer recursion?
 *    -> When the data is recursive (trees, nested objects, DOM, JSON) or the
 *       problem branches (subsets, permutations). For simple linear loops, use
 *       a loop.
 *
 * 6. Print 1..n without a loop AND without recursion?
 *    -> Array.from({ length: n }, (_, i) => i + 1) — hides the loop inside.
 */
function sumNested(arr) {
  let total = 0;
  for (const item of arr) total += Array.isArray(item) ? sumNested(item) : item;
  return total;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Missing / unreachable base case:
 *      function f(n) { if (n === 0) return; f(n - 2); }  // f(3): 3,1,-1,... never 0!
 *    Use `n <= 0` instead of `n === 0` to be safe.
 *
 * 2. Not shrinking the problem: calling f(n) inside f(n) -> infinite.
 *
 * 3. Forgetting to RETURN the recursive result:
 *      function sum(arr, i) { if (i === arr.length) return 0; arr[i] + sum(arr, i + 1); }
 *    -> returns undefined. Every path must return.
 *
 * 4. Using arr.slice(1) / spread in every call and claiming O(n) time —
 *    copying makes it O(n^2).
 *
 * 5. Using a module-level variable to accumulate (let total = 0 outside) —
 *    the second call starts with a dirty total. Pass state as parameters.
 *
 * 6. Default parameter traps: `function f(n, out = [])` is fine (a new array
 *    per top-level call), but sharing one global array across tests is not.
 *
 * 7. Saying "recursion is O(1) space" — the call stack is O(depth).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

console.log('--- print ascending / descending ---');
check('loop asc 5', printAscendingLoop(5), [1, 2, 3, 4, 5]);
check('rec asc 5', printAscendingRec(5), [1, 2, 3, 4, 5]);
check('loop desc 5', printDescendingLoop(5), [5, 4, 3, 2, 1]);
check('rec desc 5', printDescendingRec(5), [5, 4, 3, 2, 1]);
check('rec asc 0 (edge)', printAscendingRec(0), []);
check('rec desc -3 (edge)', printDescendingRec(-3), []);

console.log('--- sum of array ---');
const sumFns = { sumLoop, sumArrayRec, sumArraySlice, sumArrayTail, sumArrayDivide };
const sumCases = [
  [[1, 2, 3, 4], 10],
  [[], 0],
  [[7], 7],
  [[-1, -2, 3], 0],
];
for (const [name, fn] of Object.entries(sumFns)) {
  for (const [input, expected] of sumCases) {
    check(`${name}(${JSON.stringify(input)})`, fn(input), expected);
  }
}
check('sumNested([1,[2,[3,4]],5])', sumNested([1, [2, [3, 4]], 5]), 15);

console.log('--- stack overflow demo ---');
console.log('countDown(1000):', detectStackOverflow(1000));
console.log('countDown(1e6):', detectStackOverflow(1e6));
const big = Array.from({ length: 1e6 }, () => 1);
check('divide & conquer handles 1e6 elements', sumArrayDivide(big), 1e6);
