/**
 * ==========================================================================
 * Arrays | Q16: Product of Array Except Self
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array nums, return an array `answer` where answer[i] is the
 *    product of all elements of nums EXCEPT nums[i].
 *    Rules: O(n) time and you may NOT use division.
 *
 *    Examples:
 *      [1, 2, 3, 4]       -> [24, 12, 8, 6]
 *      [-1, 1, 0, -3, 3]  -> [0, 0, 9, 0, 0]
 *      [2, 3]             -> [3, 2]
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: ASK: why no division? (zeros break it, and
 *      it's the constraint that makes the problem interesting). Can there be
 *      zeros? Negatives? Overflow concerns? Does the output array count as
 *      extra space? (Usually no.)
 *    - Identifying the expected output: an array of the same length.
 *    - Thinking about a solution:
 *        * Brute: for each i multiply all others -> O(n^2).
 *        * Division: total / nums[i] -> O(n) but forbidden and breaks on 0.
 *        * Key insight: "everything except i" = (everything LEFT of i) x
 *          (everything RIGHT of i). Precompute prefix products and suffix
 *          products -> O(n).
 *    - Edge cases to consider: one zero (only that index is non-zero), two
 *      or more zeros (all zeros), negatives, length 2, -0 vs 0 in JS output
 *      (e.g. -1 * 0 = -0; JSON.stringify prints it as 0).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (nested loops)
// ==========================================================================
/*
 * Logic: for each i, multiply every nums[j] with j !== i.
 *
 * Dry run on [1, 2, 3, 4]:
 *   i=0: 2*3*4 = 24
 *   i=1: 1*3*4 = 12
 *   i=2: 1*2*4 = 8
 *   i=3: 1*2*3 = 6
 *
 * Time complexity: O(n^2) — n products of n-1 numbers each.
 * Space complexity: O(1) extra (output not counted).
 */
function productExceptSelfBrute(nums) {
  const answer = [];
  for (let i = 0; i < nums.length; i++) {
    let product = 1;
    for (let j = 0; j < nums.length; j++) {
      if (j !== i) product *= nums[j];
    }
    answer.push(product);
  }
  return answer;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (prefix pass + suffix pass, O(1) extra space)
// ==========================================================================
/*
 * Why improve: the brute force multiplies the same numbers over and over.
 * The product left of i shares almost everything with the product left of
 * i+1 — we can build it incrementally.
 *
 * Logic:
 *   Pass 1 (left -> right): answer[i] = product of all elements BEFORE i.
 *     Keep a running `prefix`, starting at 1.
 *   Pass 2 (right -> left): multiply answer[i] by the product of all
 *     elements AFTER i, using a running `suffix` starting at 1.
 *
 * Dry run on [1, 2, 3, 4]:
 *   Pass 1:
 *     | i | prefix before | answer[i] | prefix after |
 *     |---|---------------|-----------|--------------|
 *     | 0 | 1             | 1         | 1            |
 *     | 1 | 1             | 1         | 2            |
 *     | 2 | 2             | 2         | 6            |
 *     | 3 | 6             | 6         | 24           |
 *     answer = [1, 1, 2, 6]
 *   Pass 2:
 *     | i | suffix before | answer[i]       | suffix after |
 *     |---|---------------|-----------------|--------------|
 *     | 3 | 1             | 6 * 1  = 6      | 4            |
 *     | 2 | 4             | 2 * 4  = 8      | 12           |
 *     | 1 | 12            | 1 * 12 = 12     | 24           |
 *     | 0 | 24            | 1 * 24 = 24     | 24           |
 *     answer = [24, 12, 8, 6]
 *
 * Time complexity: O(n) — two passes; double the input, double the work.
 * Space complexity: O(1) extra — only `prefix` and `suffix` (the output
 *   array doesn't count, by the usual convention).
 *
 * WHY it works: answer[i] = (nums[0] * ... * nums[i-1]) * (nums[i+1] * ... * nums[n-1]).
 * Pass 1 stores the first factor, pass 2 multiplies in the second. nums[i]
 * itself is never included because we write answer[i] BEFORE multiplying
 * nums[i] into the running product. Zeros are handled naturally — no division.
 */
function productExceptSelfOptimized(nums) {
  const n = nums.length;
  const answer = new Array(n);
  let prefix = 1;
  for (let i = 0; i < n; i++) {
    answer[i] = prefix;
    prefix *= nums[i];
  }
  let suffix = 1;
  for (let i = n - 1; i >= 0; i--) {
    answer[i] *= suffix;
    suffix *= nums[i];
  }
  return answer;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Separate prefix[] and suffix[] arrays — easiest to understand first.
 *     prefix[i] = product of nums[0..i-1], suffix[i] = product of nums[i+1..n-1].
 *     answer[i] = prefix[i] * suffix[i].
 *     Pros: very clear; great as a stepping stone in the interview.
 *     Cons: O(n) extra space for two arrays.
 *
 *     For [1, 2, 3, 4]:
 *       prefix = [1, 1, 2, 6]
 *       suffix = [24, 12, 4, 1]
 *       answer = [24, 12, 8, 6]
 */
function productExceptSelfTwoArrays(nums) {
  const n = nums.length;
  const prefix = new Array(n).fill(1);
  const suffix = new Array(n).fill(1);
  for (let i = 1; i < n; i++) prefix[i] = prefix[i - 1] * nums[i - 1];
  for (let i = n - 2; i >= 0; i--) suffix[i] = suffix[i + 1] * nums[i + 1];
  return nums.map((_, i) => prefix[i] * suffix[i]);
}

/*
 * (b) Division with zero handling — NOT allowed by the problem, but the
 *     interviewer may ask "what if division were allowed?".
 *       - 0 zeros: total / nums[i]
 *       - 1 zero : only the zero's index gets product-of-non-zeros, rest 0
 *       - 2+ zeros: everything is 0
 *     Pros: one pass + one map. Cons: forbidden; float division issues;
 *     easy to get the zero cases wrong.
 */
function productExceptSelfDivision(nums) {
  let zeroCount = 0;
  let productNonZero = 1;
  for (const x of nums) {
    if (x === 0) zeroCount++;
    else productNonZero *= x;
  }
  return nums.map((x) => {
    if (zeroCount > 1) return 0;
    if (zeroCount === 1) return x === 0 ? productNonZero : 0;
    return productNonZero / x;
  });
}

/*
 * (c) reduce/map style (functional, O(n^2)) — readable but slow:
 *       nums.map((_, i) => nums.reduce((p, x, j) => (j === i ? p : p * x), 1))
 *     Fine for tiny arrays, not what the interviewer wants.
 */
function productExceptSelfFunctional(nums) {
  return nums.map((_, i) => nums.reduce((p, x, j) => (j === i ? p : p * x), 1));
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Explain "left product x right product", draw the prefix/suffix arrays
 *   (Approach 3a) and then compress to the O(1)-extra-space version
 *   (Approach 2). That progression is exactly what interviewers want to see.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Why is division not allowed / what's wrong with it?
 *     A: Breaks with zeros (divide by 0) and the problem wants the prefix
 *        insight. With zeros you'd need special cases.
 * Q2: Can you do it in O(1) extra space?
 *     A: Yes — store prefixes in the output, then a running suffix.
 * Q3: What about overflow?
 *     A: JS numbers lose precision beyond 2^53; use BigInt if products are
 *        huge (BigInt can't mix with Number, convert all values).
 * Q4: Sum of array except self?
 *     A: total - nums[i] (subtraction is fine; no zero problem).
 * Q5: Same idea elsewhere?
 *     A: "Trapping rain water" uses left-max / right-max arrays — the same
 *        prefix/suffix pattern.
 * Q6: Why does -1 * 0 show as 0 in tests?
 *     A: JS has -0; JSON.stringify(-0) is "0" and -0 === 0 is true;
 *        Object.is(-0, 0) is false.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Multiplying prefix BEFORE writing answer[i] -> includes nums[i] itself.
 *      prefix *= nums[i]; answer[i] = prefix;   // wrong order
 * 2. Using division and crashing (Infinity / NaN) on zeros.
 * 3. Starting prefix/suffix at 0 instead of 1 -> everything becomes 0.
 * 4. Off-by-one in the two-array version: prefix[i] should use nums[i-1].
 * 5. Forgetting the second pass runs RIGHT to LEFT.
 * 6. Creating answer with [] and using *= on undefined -> NaN (initialise first).
 */

// ==========================================================================
// 7. RUN & TEST   (node 16-product-of-array-except-self.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const approaches = {
  productExceptSelfBrute,
  productExceptSelfOptimized,
  productExceptSelfTwoArrays,
  productExceptSelfDivision,
  productExceptSelfFunctional,
};

const cases = [
  [[1, 2, 3, 4], [24, 12, 8, 6]],
  [[-1, 1, 0, -3, 3], [0, 0, 9, 0, 0]],
  [[2, 3], [3, 2]],
  [[0, 0, 5], [0, 0, 0]],
  [[0, 4, 5], [20, 0, 0]],
  [[-2, -3, 4], [-12, -8, 6]],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}(${JSON.stringify(input)})`, fn(input), expected);
  }
}
