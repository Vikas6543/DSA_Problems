/**
 * ==========================================================================
 * Arrays | Q04: Reverse an Array In Place
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Reverse the given array IN PLACE (modify the same array, no new array)
 *    and return it. Do not use Array.prototype.reverse().
 *
 *    Examples:
 *      [1, 2, 3, 4, 5] -> [5, 4, 3, 2, 1]
 *      ["a", "b"]      -> ["b", "a"]
 *      []              -> []
 *
 *    Constraints: O(1) extra space.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "in place" means the caller's array must
 *      change and we may only use a few extra variables. ASK: may I use
 *      .reverse()? (usually no). Should I return the array or nothing?
 *    - Identifying the expected output: the SAME array reference, reversed.
 *      (result === input should be true)
 *    - Thinking about a solution: the first element must swap with the last,
 *      the second with the second-last ... stop in the middle.
 *      A naive attempt creates a new array — that's not in place.
 *    - Edge cases to consider: empty array, single element, even vs odd
 *      length (odd: the middle stays), array with undefined / holes.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (build a reversed copy, then copy back)
// ==========================================================================
/*
 * Logic: Build a temporary reversed array by reading from the end, then
 * write it back into the original indexes. The original reference is kept,
 * but we used O(n) extra memory — so it's not truly "in place".
 *
 * Code explanation:
 *   - loop i from last index down to 0, push into temp
 *   - loop again and copy temp[i] into arr[i]
 *
 * Dry run on [1, 2, 3]:
 *   temp = [3, 2, 1]; arr[0]=3, arr[1]=2, arr[2]=1 -> [3, 2, 1]
 *
 * Time complexity: O(n) — two passes over the array.
 * Space complexity: O(n) — temp array same size as input. This is the part
 *   the interviewer wants you to improve.
 */
function reverseArrayBrute(arr) {
  const temp = [];
  for (let i = arr.length - 1; i >= 0; i--) temp.push(arr[i]);
  for (let i = 0; i < arr.length; i++) arr[i] = temp[i];
  return arr;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (two pointers, swap)
// ==========================================================================
/*
 * Why improve: we don't need a copy. Swapping pairs from both ends reverses
 * the array with only a couple of variables.
 *
 * Logic: left = 0, right = n - 1. While left < right: swap, move both
 * pointers inward.
 *
 * Dry run on [1, 2, 3, 4, 5]:
 *   | left | right | array after swap  |
 *   |------|-------|-------------------|
 *   |  0   |   4   | [5, 2, 3, 4, 1]   |
 *   |  1   |   3   | [5, 4, 3, 2, 1]   |
 *   |  2   |   2   | stop (left == right, middle stays) |
 *
 * Time complexity: O(n) — n/2 swaps; double the array, double the swaps.
 * Space complexity: O(1) — just two indexes and a temp.
 *
 * WHY it works: position i must end up holding the value from position
 * n-1-i. Swapping each pair (i, n-1-i) once does exactly that; stopping at
 * the middle avoids swapping them back.
 */
function reverseArrayOptimized(arr) {
  let left = 0;
  let right = arr.length - 1;
  while (left < right) {
    const temp = arr[left];
    arr[left] = arr[right];
    arr[right] = temp;
    left++;
    right--;
  }
  return arr;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Destructuring swap — same algorithm, shorter swap line.
 *     Pros: very readable.
 *     Cons: creates a tiny temporary array per swap (engines optimise this
 *       well, but in a hot loop a temp variable is marginally faster).
 */
function reverseArrayDestructure(arr) {
  for (let i = 0, j = arr.length - 1; i < j; i++, j--) {
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/*
 * (b) Loop to the middle with one index.
 *     Math.floor(n / 2) swaps; the partner index is n - 1 - i.
 */
function reverseArrayHalfLoop(arr) {
  const n = arr.length;
  for (let i = 0; i < Math.floor(n / 2); i++) {
    const temp = arr[i];
    arr[i] = arr[n - 1 - i];
    arr[n - 1 - i] = temp;
  }
  return arr;
}

/*
 * (c) Recursion — swap the ends, recurse on the inner part.
 *     Pros: shows recursion skills.
 *     Cons: O(n) call-stack space; can overflow on huge arrays.
 */
function reverseArrayRecursive(arr, left = 0, right = arr.length - 1) {
  if (left >= right) return arr;
  [arr[left], arr[right]] = [arr[right], arr[left]];
  return reverseArrayRecursive(arr, left + 1, right - 1);
}

/*
 * (d) Built-ins, for completeness:
 *     arr.reverse()     -> in place, mutates.
 *     arr.toReversed()  -> ES2023, returns a NEW array, original untouched
 *                          (great in React state updates).
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Two pointers with a while loop (Approach 2). It's the pattern behind
 *   palindrome checks, rotate-array (reversal algorithm), two-sum on sorted
 *   arrays, etc. Mention toReversed() for immutable updates in React.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Reverse only a part of the array (from index i to j)?
 *     A: Same two pointers starting at i and j — used in rotate-array.
 * Q2: Why is `arr = arr.reverse()` inside a function not needed?
 *     A: reverse mutates and returns the same reference.
 * Q3: How to reverse without mutating (React state)?
 *     A: [...arr].reverse() or arr.toReversed().
 * Q4: Swap without a temp variable?
 *     A: Destructuring, or for numbers: a = a + b; b = a - b; a = a - b
 *        (risky with floats/overflow — prefer destructuring).
 * Q5: Reverse a string in place?
 *     A: Strings are immutable in JS; split into an array, reverse, join.
 * Q6: Reverse each row of a 2D matrix (part of rotate-image)?
 *     A: Apply the same function to every row.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Looping all the way to n instead of n/2 — each pair is swapped twice,
 *    so the array ends up unchanged:
 *      for (let i = 0; i < n; i++) swap(i, n-1-i); // back to original!
 * 2. `while (left <= right)` — harmless (swaps middle with itself) but shows
 *    unclear thinking; `<` is enough.
 * 3. Returning a new array (e.g. arr.map / [...].reverse()) when "in place"
 *    was asked.
 * 4. Reassigning the parameter: `arr = newArr` — the caller's array does not
 *    change because only the local reference changes.
 * 5. Off-by-one: starting right at arr.length instead of arr.length - 1.
 */

// ==========================================================================
// 7. RUN & TEST   (node 04-reverse-array-in-place.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const approaches = {
  reverseArrayBrute,
  reverseArrayOptimized,
  reverseArrayDestructure,
  reverseArrayHalfLoop,
  reverseArrayRecursive: (a) => reverseArrayRecursive(a),
};

const cases = [
  [[1, 2, 3, 4, 5], [5, 4, 3, 2, 1]],
  [[1, 2, 3, 4], [4, 3, 2, 1]],
  [["a", "b"], ["b", "a"]],
  [[42], [42]],
  [[], []],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    const arr = [...input];
    const result = fn(arr);
    check(`${name}(${JSON.stringify(input)})`, result, expected);
    check(`${name} mutates same reference`, result === arr, true);
  }
}
