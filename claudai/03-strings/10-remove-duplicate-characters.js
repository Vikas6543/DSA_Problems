/**
 * ==========================================================================
 * Strings | Q10: Remove Duplicate Characters
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given a string, remove repeated characters so that each character appears
 *    only once, keeping the order of FIRST occurrence.
 *
 *    Examples:
 *      removeDuplicates("programming") -> "progamin"
 *      removeDuplicates("aabbcc")      -> "abc"
 *      removeDuplicates("Hello")       -> "Helo"
 *
 *    Constraints: 0 <= length <= 10^5, case-sensitive.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "keep the first time I see a char, skip it
 *      afterwards". Ask:
 *        * Keep first occurrence order? (yes — not sorted)
 *        * Case-sensitive? ("Aa" -> "Aa" or "A"?)
 *        * Remove spaces too, or keep all spaces?
 *        * OR do they mean "remove chars that appear more than once entirely"?
 *          ("aabc" -> "bc") — a different problem, shown as a variant.
 *    - Identifying the expected output: a string.
 *    - Thinking about a solution: naive = for each char, check if the result
 *      already contains it (O(n * k)). Better = a Set of seen chars (O(1) lookup).
 *      Shortest = [...new Set(str)].join('') — a Set keeps insertion order.
 *    - Edge cases to consider:
 *        * "" -> ""
 *        * no duplicates -> unchanged
 *        * all the same "aaaa" -> "a"
 *        * spaces are characters too ("a a" -> "a ")
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (check result with includes / indexOf)
// ==========================================================================
/*
 * Logic: build `result`; append a char only if `result` doesn't contain it.
 *
 * Dry run: "abca"
 *   | ch | result.includes(ch)? | result |
 *   |----|----------------------|--------|
 *   | a  | no                   | "a"    |
 *   | b  | no                   | "ab"   |
 *   | c  | no                   | "abc"  |
 *   | a  | yes -> skip          | "abc"  |
 *
 * Time: O(n * k) — includes() scans the result (k = distinct chars). Worst case
 *   all unique -> O(n^2). For only lowercase letters k <= 26, so it's fast in
 *   practice, but be honest about the general bound.
 * Space: O(k) — the result string.
 */
function removeDuplicatesBrute(str) {
  let result = '';
  for (const ch of str) {
    if (!result.includes(ch)) result += ch;
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Set of seen characters)
// ==========================================================================
/*
 * Why approach 1 can be improved: `includes` is a linear search. A Set gives
 * O(1) average "have I seen this?" checks.
 *
 * Logic: for each char: if !seen.has(ch) -> add to seen and to the output.
 *
 * Dry run: "programming"
 *   p r o g -> new, output "prog"
 *   r       -> seen, skip
 *   a m     -> new, "progam"
 *   m       -> seen, skip
 *   i n     -> new, "progamin"
 *   g       -> seen, skip
 *   -> "progamin"
 *
 * Time: O(n) — one pass, O(1) per check.
 * Space: O(k) — the Set and the output (k distinct characters).
 *
 * WHY it works: the Set remembers everything we've output, and we walk the
 * string left-to-right, so the first occurrence is always the one kept.
 */
function removeDuplicatesOptimized(str) {
  const seen = new Set();
  const out = [];
  for (const ch of str) {
    if (!seen.has(ch)) {
      seen.add(ch);
      out.push(ch);
    }
  }
  return out.join('');
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================

// 4a. Set one-liner. A Set iterates in INSERTION order, and the string
//     iterator gives code points (emoji-safe).
//     Pros: shortest, O(n). Cons: hides the logic — be ready to explain it.
function removeDuplicatesSet(str) {
  return [...new Set(str)].join('');
}

// 4b. filter + indexOf — keep a char only if this is its first index.
//     Pros: classic one-liner. Cons: indexOf is O(n) -> O(n^2) overall.
function removeDuplicatesFilter(str) {
  return str
    .split('')
    .filter((ch, i, arr) => arr.indexOf(ch) === i)
    .join('');
}

// 4c. Object as a "seen" map with reduce.
function removeDuplicatesReduce(str) {
  const seen = {};
  return [...str].reduce((acc, ch) => {
    if (seen[ch]) return acc;
    seen[ch] = true;
    return acc + ch;
  }, '');
}

// 4d. Boolean array of 128 for ASCII — fastest for known small alphabets.
function removeDuplicatesAsciiArray(str) {
  const seen = new Array(128).fill(false);
  let result = '';
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code < 128) {
      if (seen[code]) continue;
      seen[code] = true;
    }
    result += str[i]; // non-ASCII kept as is in this simple version
  }
  return result;
}

// Variant: remove characters that appear MORE THAN ONCE entirely.
function keepOnlyUniqueChars(str) {
  const freq = new Map();
  for (const ch of str) freq.set(ch, (freq.get(ch) || 0) + 1);
  return [...str].filter((ch) => freq.get(ch) === 1).join('');
}

// Variant: remove only ADJACENT duplicates ("aabbaa" -> "aba").
function removeAdjacentDuplicates(str) {
  let result = '';
  for (const ch of str) {
    if (result[result.length - 1] !== ch) result += ch;
  }
  return result;
}
/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Say "[...new Set(str)].join('')" — and explain that Sets keep insertion
 *   order, so first occurrence order is preserved. If they want the logic
 *   spelled out, write the explicit Set loop (Approach 2). Call out that
 *   filter+indexOf is O(n^2).
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Case-insensitive ("Aa" -> "A")?
 * A: Check seen.has(ch.toLowerCase()) but output the original ch.
 *
 * Q: Remove only consecutive duplicates?
 * A: Compare with the last output char (removeAdjacentDuplicates).
 *
 * Q: Remove adjacent duplicates REPEATEDLY ("abbaca" -> "ca", LeetCode 1047)?
 * A: Use a stack: push char, pop when top equals current char. O(n).
 *
 * Q: Smallest lexicographic result containing each char once (LeetCode 316)?
 * A: Monotonic stack + last-index map — a hard follow-up; mention it.
 *
 * Q: Does Set preserve order?
 * A: Yes — Set and Map iterate in insertion order (spec-guaranteed).
 */
function removeAllAdjacentDuplicates(str) {
  const stack = [];
  for (const ch of str) {
    if (stack.length && stack[stack.length - 1] === ch) stack.pop();
    else stack.push(ch);
  }
  return stack.join('');
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Sorting first and then removing duplicates -> loses the original order.
 * 2. new Set(str).join('') -> TypeError: Sets have no join; spread first.
 * 3. Using filter + lastIndexOf -> keeps the LAST occurrence, wrong order.
 * 4. Confusing "remove duplicates" with "remove all repeated chars" — ask!
 * 5. Calling filter+indexOf O(n) — it's O(n^2).
 * 6. Using str.replace(ch, '') to delete — removes only the first match.
 */

// ==========================================================================
// 7. RUN & TEST   (node 10-remove-duplicate-characters.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const approaches = {
  removeDuplicatesBrute,
  removeDuplicatesOptimized,
  removeDuplicatesSet,
  removeDuplicatesFilter,
  removeDuplicatesReduce,
  removeDuplicatesAsciiArray,
};

const cases = [
  ['programming', 'progamin'],
  ['aabbcc', 'abc'],
  ['Hello', 'Helo'],
  ['', ''],
  ['abc', 'abc'],
  ['aaaa', 'a'],
  ['a a a', 'a '],
  ['AaAa', 'Aa'],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}("${input}")`, fn(input), expected);
  }
}

console.log('\n--- Variants ---');
check('keepOnlyUniqueChars("aabcd")', keepOnlyUniqueChars('aabcd'), 'bcd');
check('removeAdjacentDuplicates("aabbaa")', removeAdjacentDuplicates('aabbaa'), 'aba');
check('removeAllAdjacentDuplicates("abbaca")', removeAllAdjacentDuplicates('abbaca'), 'ca');
check('removeDuplicatesSet("😀😀a")', removeDuplicatesSet('😀😀a'), '😀a');
