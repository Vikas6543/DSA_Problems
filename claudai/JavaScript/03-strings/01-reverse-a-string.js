/**
 * ==========================================================================
 * Strings | Q01: Reverse a String
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write a function that takes a string and returns a NEW string with the
 *    characters in reverse order.
 *
 *    Examples:
 *      reverse("hello")      -> "olleh"
 *      reverse("JavaScript") -> "tpircSavaJ"
 *      reverse("")           -> ""
 *
 *    Constraints:
 *      - Input is a string (0 <= length <= 10^5).
 *      - Strings in JS are IMMUTABLE: you cannot change str[0] in place,
 *        you must build a new string.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "Read the string from the end to the start
 *      and write each character down." Ask the interviewer:
 *        * Can I use built-ins like split/reverse/join, or do you want it manually?
 *        * Should emojis / accented characters be handled correctly?
 *        * What about null / non-string input?
 *    - Identifying the expected output: a string of the same length.
 *    - Thinking about a solution: the simplest idea is a loop from the last
 *      index down to 0, appending each char. Then show the idiomatic one-liner,
 *      then mention unicode safety ([...str]) — that is what impresses.
 *    - Edge cases to consider:
 *        * empty string ""         -> ""
 *        * single character "a"    -> "a"
 *        * spaces / punctuation    -> reversed as normal chars
 *        * emoji "ab😀"            -> must be "😀ba", NOT broken surrogate pairs
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (reverse for-loop, string concatenation)
// ==========================================================================
/*
 * Logic: start at the last index, walk backwards, add each char to a result.
 *
 * Code explanation:
 *   - `result` starts as "".
 *   - `for (let i = str.length - 1; i >= 0; i--)` visits indices n-1 ... 0.
 *   - `result += str[i]` appends the current character.
 *
 * Dry run: str = "abc"
 *   | i | str[i] | result |
 *   |---|--------|--------|
 *   | 2 |  "c"   | "c"    |
 *   | 1 |  "b"   | "cb"   |
 *   | 0 |  "a"   | "cba"  |
 *
 * Time complexity: O(n) — we touch each character once. If the string doubles,
 *   the work doubles. (Old textbooks say `+=` makes it O(n^2) because strings are
 *   copied; modern engines like V8 use "ropes" so in practice it is linear.)
 * Space complexity: O(n) — the new result string is as long as the input.
 */
function reverseStringBrute(str) {
  let result = '';
  for (let i = str.length - 1; i >= 0; i--) {
    result += str[i];
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (idiomatic + unicode-safe)
// ==========================================================================
/*
 * Why approach 1 can be improved:
 *   - It works on UTF-16 "code units", not real characters. An emoji like 😀
 *     is stored as TWO code units (a "surrogate pair"). Reversing code units
 *     swaps the pair and produces garbage: "ab😀" -> "\uDE00\uD83Dba" (broken).
 *
 * Optimized logic:
 *   - `[...str]` (spread) or `Array.from(str)` iterates the string by CODE
 *     POINTS, so 😀 stays as one element. Then `.reverse().join('')`.
 *
 * Code explanation:
 *   [...str]   -> ["a", "b", "😀"]
 *   .reverse() -> ["😀", "b", "a"]   (reverses the ARRAY in place)
 *   .join('')  -> "😀ba"
 *
 * Dry run: "hey" -> ["h","e","y"] -> ["y","e","h"] -> "yeh"
 *
 * Time: O(n) — spread, reverse and join each walk the string once.
 * Space: O(n) — temporary array of n characters + result string.
 *
 * WHY it works: the string iterator (used by spread / for...of / Array.from)
 * is unicode-aware, while `split('')` and `str[i]` are not.
 *
 * Note: even code points are not perfect for "grapheme clusters" like
 * family emoji 👨‍👩‍👧 (several code points joined by zero-width joiners) or
 * flags. For that use Intl.Segmenter (see follow-ups).
 */
function reverseStringOptimized(str) {
  return [...str].reverse().join('');
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================

// 4a. split / reverse / join — the classic one-liner.
//     Pros: short, everyone knows it. Cons: split('') breaks emojis.
function reverseStringSplit(str) {
  return str.split('').reverse().join('');
}

// 4b. reduce — prepend each char to the accumulator.
//     Pros: functional style. Cons: `char + acc` builds a new string each step,
//     a little less readable for beginners.
function reverseStringReduce(str) {
  return [...str].reduce((acc, char) => char + acc, '');
}

// 4c. Recursion — reverse(rest) + first char.
//     Pros: shows recursive thinking. Cons: O(n) call stack; very long strings
//     (~10k+ chars) can throw "Maximum call stack size exceeded". slice() also
//     copies, making it O(n^2) in theory.
function reverseStringRecursive(str) {
  if (str.length <= 1) return str; // base case
  return reverseStringRecursive(str.slice(1)) + str[0];
}

// 4d. Two pointers on an array — swap left/right until they meet.
//     Pros: this is exactly how you'd do it "in place" in C/Java (and the
//     LeetCode "Reverse String" problem gives you a char array). Half the swaps.
//     Cons: needs an array because JS strings are immutable.
function reverseStringTwoPointers(str) {
  const chars = [...str];
  let left = 0;
  let right = chars.length - 1;
  while (left < right) {
    [chars[left], chars[right]] = [chars[right], chars[left]]; // swap
    left++;
    right--;
  }
  return chars.join('');
}
/*
 * Dry run two pointers on "abcd":
 *   L=0,R=3 swap -> d b c a
 *   L=1,R=2 swap -> d c b a
 *   L=2,R=1 stop  -> "dcba"
 *
 * 4e. for...of with prepend — unicode-safe loop without arrays:
 *       let r = ''; for (const ch of str) r = ch + r;
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Start with `[...str].reverse().join('')` and SAY why you used spread instead
 *   of split('') (emoji safety). If they say "no built-ins", write the reverse
 *   for-loop or the two-pointer swap. Keep recursion as a talking point only.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Why doesn't str.split('').reverse().join('') work for "😀"?
 * A: split('') splits into UTF-16 code units; the emoji is 2 units (surrogate
 *    pair) and reversing them produces an invalid string. Use [...str].
 *
 * Q: How would you handle grapheme clusters (👨‍👩‍👧, 🇮🇳, "é" as e + accent)?
 * A: Use Intl.Segmenter:
 *      [...new Intl.Segmenter().segment(str)].map(s => s.segment).reverse().join('')
 *
 * Q: Reverse a string in place?
 * A: Not possible — strings are immutable in JS. You convert to an array and
 *    swap with two pointers (O(1) extra space on that array).
 *
 * Q: Reverse each word but keep word order ("hello world" -> "olleh dlrow")?
 * A: str.split(' ').map(w => [...w].reverse().join('')).join(' ')  (see Q08).
 *
 * Q: Is the recursive version safe for a 1 MB string?
 * A: No — stack overflow. Prefer iteration.
 *
 * Q: Can you add reverse() to String.prototype?
 * A: You can, but modifying built-in prototypes is bad practice (conflicts with
 *    future standards / other libraries). Use a utility function.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Calling reverse() on a string:   "abc".reverse()  -> TypeError.
 *    reverse is an ARRAY method.
 * 2. Off-by-one in the loop: `for (let i = str.length; i >= 0; i--)` reads
 *    str[str.length] which is undefined -> "undefinedcba".
 * 3. Trying to mutate: `str[0] = 'z'` silently does nothing (throws in strict
 *    mode for some cases). Strings are immutable.
 * 4. Forgetting join(''): `[...str].reverse()` returns an array, not a string.
 * 5. Using join() with no argument -> joins with commas: "c,b,a".
 * 6. Ignoring unicode: split('') breaks emojis — mention it before they ask.
 */

// ==========================================================================
// 7. RUN & TEST   (node 01-reverse-a-string.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const approaches = {
  reverseStringBrute,
  reverseStringOptimized,
  reverseStringSplit,
  reverseStringReduce,
  reverseStringRecursive,
  reverseStringTwoPointers,
};

const cases = [
  ['hello', 'olleh'],
  ['JavaScript', 'tpircSavaJ'],
  ['', ''],
  ['a', 'a'],
  ['ab cd!', '!dc ba'],
  ['racecar', 'racecar'],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}("${input}")`, fn(input), expected);
  }
}

// Unicode demo: only the code-point-aware approaches pass this.
console.log('\n--- Unicode / emoji pitfall ---');
check('reverseStringOptimized("ab😀")', reverseStringOptimized('ab😀'), '😀ba');
check('reverseStringReduce("ab😀")', reverseStringReduce('ab😀'), '😀ba');
check('reverseStringTwoPointers("ab😀")', reverseStringTwoPointers('ab😀'), '😀ba');
const broken = reverseStringSplit('ab😀');
console.log(
  `INFO | reverseStringSplit("ab😀") gives a BROKEN string (expected): ${JSON.stringify(broken)} ` +
    `-> equals "😀ba"? ${broken === '😀ba'}`
);
