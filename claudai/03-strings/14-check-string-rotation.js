/**
 * ==========================================================================
 * Strings | Q14: Check String Rotation
 * Difficulty: Intermediate
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given two strings s1 and s2, return true if s2 is a ROTATION of s1.
 *    A rotation moves some characters from the front to the back:
 *    "waterbottle" -> "erbottlewat" (moved "wat" to the end).
 *    (LeetCode 796 "Rotate String", CTCI 1.9)
 *
 *    Examples:
 *      isRotation("waterbottle", "erbottlewat") -> true
 *      isRotation("abcde", "cdeab")             -> true
 *      isRotation("abcde", "abced")             -> false
 *
 *    Constraints: 0 <= length <= 10^4.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: is there a split point k such that
 *      s2 === s1.slice(k) + s1.slice(0, k)? Ask: are empty strings rotations
 *      of each other (yes)? case-sensitive? left and right rotations both count
 *      (they're the same set)?
 *    - Identifying the expected output: boolean.
 *    - Thinking about a solution:
 *        * Brute force: try every rotation k (n of them) and compare.
 *        * The famous trick: if s2 is a rotation of s1, then s2 is a SUBSTRING
 *          of s1 + s1. "waterbottle" + "waterbottle" = "waterbottlewaterbottle"
 *          which contains "erbottlewat". Plus a length check.
 *    - Edge cases to consider:
 *        * different lengths -> false (VERY important for the trick:
 *          "ab" is a substring of "abcabc" but not a rotation)
 *        * "" and "" -> true
 *        * identical strings -> true (rotation by 0)
 *        * repeated chars "aaaa" vs "aaaa" -> true
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (try every rotation)
// ==========================================================================
/*
 * Logic: for each k from 0 to n-1, build rotated = s1.slice(k) + s1.slice(0, k)
 * and compare to s2.
 *
 * Dry run: s1 = "abc", s2 = "cab"
 *   | k | rotated | equal? |
 *   |---|---------|--------|
 *   | 0 | "abc"   | no     |
 *   | 1 | "bca"   | no     |
 *   | 2 | "cab"   | yes -> true |
 *
 * Time: O(n^2) — n rotations, each costs O(n) to build and compare. Double
 *   the length -> four times the work.
 * Space: O(n) — one rotated string at a time.
 */
function isRotationBrute(s1, s2) {
  if (s1.length !== s2.length) return false;
  if (s1.length === 0) return true;
  for (let k = 0; k < s1.length; k++) {
    const rotated = s1.slice(k) + s1.slice(0, k);
    if (rotated === s2) return true;
  }
  return false;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED ((s1 + s1).includes(s2))
// ==========================================================================
/*
 * Why approach 1 can be improved: we build n separate strings. All rotations
 * of s1 already live inside ONE string: s1 + s1.
 *
 * Logic:
 *   1. lengths must be equal.
 *   2. return (s1 + s1).includes(s2).
 *
 * WHY it works: write s1 = X + Y. A rotation is s2 = Y + X.
 *   s1 + s1 = X + Y + X + Y — and "Y + X" sits right in the middle.
 *   Every rotation (every split point) appears as a window of length n in the
 *   doubled string, and the length check rules out shorter substrings.
 *
 * Dry run: s1 = "abcde", s2 = "cdeab"
 *   s1 + s1 = "abcdeabcde"
 *                ^^^^^       "cdeab" found at index 2 -> true
 *
 * Time: O(n) on average — includes() in V8 uses efficient search algorithms;
 *   worst case for naive search is O(n^2), but KMP guarantees O(n) (see 4b).
 * Space: O(n) — the doubled string.
 */
function isRotationOptimized(s1, s2) {
  return s1.length === s2.length && (s1 + s1).includes(s2);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================

// 4a. Check only split points where s2 starts — compare without building
//     strings, using modular index (no extra memory).
//     Pros: O(1) extra space. Cons: still O(n^2) worst case ("aaaa...b").
function isRotationModular(s1, s2) {
  const n = s1.length;
  if (n !== s2.length) return false;
  if (n === 0) return true;
  for (let k = 0; k < n; k++) {
    if (s1[k] !== s2[0]) continue; // rotation must start with s2[0]
    let j = 0;
    while (j < n && s1[(k + j) % n] === s2[j]) j++;
    if (j === n) return true;
  }
  return false;
}

// 4b. KMP search of s2 inside s1+s1 — guaranteed O(n) worst case.
//     Pros: optimal guarantee; great if they ask "implement includes yourself".
//     Cons: more code to get right in an interview.
function buildLps(pattern) {
  // lps[i] = length of the longest proper prefix of pattern[0..i] that is
  // also a suffix of it.
  const lps = new Array(pattern.length).fill(0);
  let len = 0;
  for (let i = 1; i < pattern.length; ) {
    if (pattern[i] === pattern[len]) {
      lps[i++] = ++len;
    } else if (len > 0) {
      len = lps[len - 1];
    } else {
      lps[i++] = 0;
    }
  }
  return lps;
}
function kmpIncludes(text, pattern) {
  if (pattern.length === 0) return true;
  const lps = buildLps(pattern);
  let j = 0;
  for (let i = 0; i < text.length; i++) {
    while (j > 0 && text[i] !== pattern[j]) j = lps[j - 1];
    if (text[i] === pattern[j]) j++;
    if (j === pattern.length) return true;
  }
  return false;
}
function isRotationKMP(s1, s2) {
  return s1.length === s2.length && kmpIncludes(s1 + s1, s2);
}

// 4c. Rotate an array/string by k (often asked alongside).
function rotateLeft(str, k) {
  if (!str.length) return str;
  const r = ((k % str.length) + str.length) % str.length; // handles k > n and negative k
  return str.slice(r) + str.slice(0, r);
}
/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   (s1 + s1).includes(s2) with the length check — and EXPLAIN why it works
 *   (X+Y+X+Y contains Y+X). Mention the brute force first in one line; offer
 *   KMP if they ask for a worst-case O(n) guarantee.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Why is the length check necessary?
 * A: "ab" is inside "abcabc" but is not a rotation of "abc".
 *
 * Q: Find the rotation amount k?
 * A: k = (s1 + s1).indexOf(s2) (left rotation), or -1 if not a rotation.
 *
 * Q: Minimum rotations to get back the same string ("abab" -> 2)?
 * A: (s + s).indexOf(s, 1) — the first non-zero position where s reappears.
 *
 * Q: Rotate an array by k in place with O(1) space?
 * A: Reverse whole, reverse first n-k, reverse last k (reversal algorithm).
 *
 * Q: CTCI version: "you may call isSubstring only once"?
 * A: That's exactly this trick — one includes() call on s1 + s1.
 */
function rotationAmount(s1, s2) {
  if (s1.length !== s2.length) return -1;
  return (s1 + s1).indexOf(s2);
}
function minRotationsToSelf(s) {
  if (!s.length) return 0;
  return (s + s).indexOf(s, 1);
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting the length check: isRotation("abc", "ab") -> true (wrong).
 * 2. Checking only that both have the same characters (anagram), e.g.
 *    "abced" vs "abcde" — same letters, but not a rotation.
 * 3. Using s1.includes(s2) instead of (s1 + s1).includes(s2).
 * 4. Off-by-one in brute force: looping k <= n (redundant) or k < n - 1
 *    (misses the last rotation).
 * 5. Rotating by k without k % n -> slice past the end for k > n.
 * 6. Claiming includes() is always O(n) — say "typically linear; KMP gives a
 *    guarantee".
 */

// ==========================================================================
// 7. RUN & TEST   (node 14-check-string-rotation.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const approaches = { isRotationBrute, isRotationOptimized, isRotationModular, isRotationKMP };

const cases = [
  [['waterbottle', 'erbottlewat'], true],
  [['abcde', 'cdeab'], true],
  [['abcde', 'abced'], false],
  [['abc', 'ab'], false],
  [['', ''], true],
  [['abc', 'abc'], true],
  [['aaaa', 'aaaa'], true],
  [['aab', 'aba'], true],
  [['aab', 'bba'], false],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [[a, b], expected] of cases) {
    check(`${name}("${a}", "${b}")`, fn(a, b), expected);
  }
}

console.log('\n--- Helpers / follow-ups ---');
check('rotateLeft("abcde", 2)', rotateLeft('abcde', 2), 'cdeab');
check('rotateLeft("abcde", 7)', rotateLeft('abcde', 7), 'cdeab');
check('rotateLeft("abcde", -1)', rotateLeft('abcde', -1), 'eabcd');
check('rotationAmount("abcde", "cdeab")', rotationAmount('abcde', 'cdeab'), 2);
check('minRotationsToSelf("abab")', minRotationsToSelf('abab'), 2);
check('minRotationsToSelf("abc")', minRotationsToSelf('abc'), 3);
check('kmpIncludes("abxabcabcaby", "abcaby")', kmpIncludes('abxabcabcaby', 'abcaby'), true);
