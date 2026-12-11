/**
 * ==========================================================================
 * Strings | Q11: String Compression (Run-Length Encoding)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Compress a string by replacing each run of the SAME consecutive
 *    character with the character followed by the run length.
 *
 *    Variant A (always compress):
 *      compress("aaabcc")     -> "a3b1c2"
 *      compress("aabcccccaaa")-> "a2b1c5a3"    (runs, not total counts!)
 *      compress("")           -> ""
 *
 *    Variant B (Cracking the Coding Interview 1.6): return the compressed
 *    string ONLY IF it is shorter than the original, otherwise the original.
 *      compressIfShorter("aabcccccaaa") -> "a2b1c5a3"
 *      compressIfShorter("abc")         -> "abc"     ("a1b1c1" is longer)
 *
 *    Constraints: 0 <= length <= 10^5, letters only (numbers in input would
 *    make decoding ambiguous).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: count CONSECUTIVE runs. "aabaa" is
 *      "a2b1a2", not "a4b1". Ask:
 *        * Should single chars get "1" ("a1") or be left alone ("a")?
 *        * Only-if-shorter rule?
 *        * Can the input contain digits?
 *    - Identifying the expected output: a string.
 *    - Thinking about a solution: walk the string with a counter; when the next
 *      char is different (or we reach the end), write char + count and reset.
 *      The performance trap is building the result with += in older engines /
 *      other languages — collect parts in an array and join once.
 *    - Edge cases to consider:
 *        * "" -> ""
 *        * single char "a" -> "a1" (A) / "a" (B)
 *        * long runs "aaaaaaaaaaaa" -> "a12" (multi-digit counts)
 *        * case: "aA" -> "a1A1"
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (for each position, count the run with an inner loop)
// ==========================================================================
/*
 * Logic: at index i, count how many times str[i] repeats from i forward
 * (inner while loop), append char + count, then jump i to the end of the run.
 *
 * Dry run: "aaabcc"
 *   i=0 'a': j runs 0..2 -> count 3 -> "a3", i=3
 *   i=3 'b': count 1 -> "a3b1", i=4
 *   i=4 'c': count 2 -> "a3b1c2", i=6 -> stop
 *
 * Time: O(n) — although it looks nested, i JUMPS past each run, so every char
 *   is visited only once in total. (Common interview trick question!)
 * Space: O(n) — the output string.
 */
function compressBrute(str) {
  let result = '';
  let i = 0;
  while (i < str.length) {
    const ch = str[i];
    let j = i;
    while (j < str.length && str[j] === ch) j++;
    result += ch + (j - i);
    i = j; // jump to the next different character
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (single counter + array of parts + join)
// ==========================================================================
/*
 * Why approach 1 can be improved: Big-O is already optimal, but:
 *   - result += ... creates many intermediate strings (in Java/Python this is
 *     O(n^2); in V8 it's fine, but interviewers like the array-join habit).
 *   - A single loop with one counter is the canonical, cleanest form.
 *
 * Logic:
 *   count = 1
 *   for i from 1 to n (inclusive):
 *     if i < n and str[i] === str[i-1] -> count++
 *     else -> push str[i-1] + count; count = 1
 *   Going to i === n flushes the LAST run without extra code after the loop.
 *
 * Dry run: "aabccc"
 *   | i | str[i-1] | str[i] | same? | count | parts            |
 *   |---|----------|--------|-------|-------|------------------|
 *   | 1 | a        | a      | yes   | 2     | []               |
 *   | 2 | a        | b      | no    | 1     | [a2]             |
 *   | 3 | b        | c      | no    | 1     | [a2,b1]          |
 *   | 4 | c        | c      | yes   | 2     | [a2,b1]          |
 *   | 5 | c        | c      | yes   | 3     | [a2,b1]          |
 *   | 6 | c        | (end)  | no    | 1     | [a2,b1,c3]       |
 *
 * Time: O(n) — one pass. Space: O(n) for parts/output.
 */
function compressOptimized(str) {
  if (str.length === 0) return '';
  const parts = [];
  let count = 1;
  for (let i = 1; i <= str.length; i++) {
    if (i < str.length && str[i] === str[i - 1]) {
      count++;
    } else {
      parts.push(str[i - 1] + count);
      count = 1;
    }
  }
  return parts.join('');
}

// Variant B — only if shorter. Optimization: we can compute the compressed
// LENGTH first (without building the string) and bail out early.
function compressedLength(str) {
  let len = 0;
  let count = 1;
  for (let i = 1; i <= str.length; i++) {
    if (i < str.length && str[i] === str[i - 1]) count++;
    else {
      len += 1 + String(count).length; // char + digits of count
      count = 1;
    }
  }
  return str.length ? len : 0;
}
function compressIfShorter(str) {
  if (compressedLength(str) >= str.length) return str; // not worth it
  return compressOptimized(str);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================

// 4a. Regex: /(.)\1*/g matches a char followed by any repeats of itself.
//     Pros: elegant one-liner. Cons: regex backreferences are less obvious;
//     harder to adapt for "skip 1s".
function compressRegex(str) {
  return str.replace(/(.)\1*/g, (run, ch) => ch + run.length);
}

// 4b. Skip the "1" for single characters ("aaabcc" -> "a3bc2").
function compressNoOnes(str) {
  return str.replace(/(.)\1*/g, (run, ch) => (run.length > 1 ? ch + run.length : ch));
}

// 4c. reduce into [char, count] pairs — useful if you need the runs as data.
function compressReduce(str) {
  const runs = [...str].reduce((acc, ch) => {
    const last = acc[acc.length - 1];
    if (last && last[0] === ch) last[1]++;
    else acc.push([ch, 1]);
    return acc;
  }, []);
  return runs.map(([ch, n]) => ch + n).join('');
}

// Decompression (common follow-up): "a3b1c12" -> "aaab" + "c" x12.
// Regex: a letter followed by one or more digits.
function decompress(str) {
  return str.replace(/([^\d])(\d+)/g, (m, ch, n) => ch.repeat(Number(n)));
}
/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 (single loop, parts array, flush at i === n). Explain the run
 *   logic and the "is the last run flushed?" detail. Mention the regex
 *   /(.)\1*\/g as a neat alternative and the only-if-shorter check.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: LeetCode 443 — compress an ARRAY of chars in place, return new length?
 * A: Read pointer + write pointer. Write char, then digits of count (if > 1)
 *    char by char. O(n) time, O(1) space. (Implemented below.)
 *
 * Q: Decompress "a3b2" back?
 * A: Parse char + number (multi-digit!) -> ch.repeat(n). See decompress().
 *
 * Q: What if the input contains digits like "aa11"?
 * A: "a221" is ambiguous. Use a delimiter or escape scheme — ask the interviewer.
 *
 * Q: Why might compression make the string LONGER?
 * A: No repeats: "abc" -> "a1b1c1" (2x). That's why variant B exists.
 *
 * Q: Is the brute force really O(n^2)?
 * A: No — the outer index jumps to the end of each run, so it's O(n) total.
 */
function compressCharsInPlace(chars) {
  let write = 0;
  let read = 0;
  while (read < chars.length) {
    const ch = chars[read];
    let count = 0;
    while (read < chars.length && chars[read] === ch) {
      read++;
      count++;
    }
    chars[write++] = ch;
    if (count > 1) {
      for (const d of String(count)) chars[write++] = d;
    }
  }
  return write; // new length; chars.slice(0, write) is the result
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Counting TOTAL frequency instead of consecutive runs:
 *    "aabaa" -> "a4b1" (wrong) instead of "a2b1a2".
 * 2. Forgetting to flush the last run after the loop -> "aaabcc" -> "a3b1".
 * 3. Assuming counts are one digit: "a12" — decoding with str[i+1] breaks.
 * 4. Off-by-one: comparing str[i] with str[i+1] and reading past the end
 *    (undefined) — works by accident, but be deliberate.
 * 5. Not resetting count to 1 (resetting to 0) -> every count after the first
 *    run is one short.
 * 6. Only-if-shorter: using `>` instead of `>=` — equal length should return
 *    the original (compression gains nothing).
 */

// ==========================================================================
// 7. RUN & TEST   (node 11-string-compression.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const approaches = { compressBrute, compressOptimized, compressRegex, compressReduce };

const cases = [
  ['aaabcc', 'a3b1c2'],
  ['aabcccccaaa', 'a2b1c5a3'],
  ['', ''],
  ['a', 'a1'],
  ['aaaaaaaaaaaa', 'a12'],
  ['aA', 'a1A1'],
  ['aabaa', 'a2b1a2'],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}("${input}")`, fn(input), expected);
  }
}

console.log('\n--- Variant B: only if shorter ---');
check('compressIfShorter("aabcccccaaa")', compressIfShorter('aabcccccaaa'), 'a2b1c5a3');
check('compressIfShorter("abc")', compressIfShorter('abc'), 'abc');
check('compressIfShorter("aabb")', compressIfShorter('aabb'), 'aabb'); // equal length
check('compressIfShorter("")', compressIfShorter(''), '');

console.log('\n--- Other variants ---');
check('compressNoOnes("aaabcc")', compressNoOnes('aaabcc'), 'a3bc2');
check('decompress("a3b1c2")', decompress('a3b1c2'), 'aaabcc');
check('decompress("a12")', decompress('a12'), 'aaaaaaaaaaaa');
const chars = ['a', 'a', 'b', 'b', 'c', 'c', 'c'];
const newLen = compressCharsInPlace(chars);
check('compressCharsInPlace(["a","a","b","b","c","c","c"])', chars.slice(0, newLen), ['a', '2', 'b', '2', 'c', '3']);
