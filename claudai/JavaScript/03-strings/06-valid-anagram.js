/**
 * ==========================================================================
 * Strings | Q06: Valid Anagram
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Two strings are anagrams if one can be formed by rearranging ALL the
 *    letters of the other (same characters, same counts). Return true/false.
 *
 *    Examples:
 *      isAnagram("anagram", "nagaram") -> true
 *      isAnagram("rat", "car")         -> false
 *      isAnagram("listen", "silent")   -> true
 *
 *    Constraints (LeetCode 242): 1 <= length <= 5 * 10^4, lowercase a-z.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: same multiset of characters. Ask:
 *      case-sensitive? ignore spaces/punctuation ("Dormitory" vs "dirty room")?
 *      only a-z, or any unicode?
 *    - Identifying the expected output: boolean.
 *    - Thinking about a solution:
 *        1. Sort both strings and compare -> O(n log n), easy.
 *        2. Count characters with a hash map -> O(n).
 *        3. If only a-z, use a fixed array of 26 counters -> O(n), O(1) space.
 *      FIRST check lengths — different length can never be an anagram.
 *    - Edge cases to consider:
 *        * different lengths -> false immediately
 *        * same chars different counts: "aab" vs "abb" -> false
 *        * identical strings -> true
 *        * empty strings "" and "" -> true
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (sort and compare)
// ==========================================================================
/*
 * Logic: anagrams become IDENTICAL after sorting their characters.
 *
 * Dry run: "listen" vs "silent"
 *   "listen" -> [l,i,s,t,e,n] -> sort -> "eilnst"
 *   "silent" -> [s,i,l,e,n,t] -> sort -> "eilnst"
 *   equal -> true
 *
 * Time: O(n log n) — sorting dominates. Double n -> a bit more than double work.
 * Space: O(n) — arrays created by split and sort.
 */
function isAnagramBrute(s, t) {
  if (s.length !== t.length) return false;
  const sortStr = (str) => str.split('').sort().join('');
  return sortStr(s) === sortStr(t);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (one frequency map: +1 for s, -1 for t)
// ==========================================================================
/*
 * Why approach 1 can be improved: sorting is more work than needed. We only
 * need to know whether counts match — counting is linear.
 *
 * Optimized logic:
 *   - If lengths differ -> false.
 *   - Count chars of s into a Map (+1).
 *   - For each char of t: if its count is missing/0 -> false; else -1.
 *   - If we finish, every count is back to 0 -> true (lengths are equal, so
 *     nothing can be left over).
 *
 * Dry run: s = "rat", t = "car"
 *   after s: {r:1, a:1, t:1}
 *   t[0] 'c' -> count missing -> return false
 *
 * Dry run: s = "aab", t = "aba"
 *   after s: {a:2, b:1}
 *   'a' -> {a:1,b:1}; 'b' -> {a:1,b:0}; 'a' -> {a:0,b:0} -> true
 *
 * Time: O(n) — two linear passes.
 * Space: O(k) — distinct characters (<= 26 for a-z, so O(1) in that case).
 *
 * WHY it works: an anagram has exactly the same count for every char. Adding
 * for s and subtracting for t cancels out to zero only when counts match;
 * because lengths are equal, a missing char in t implies an extra one somewhere.
 */
function isAnagramOptimized(s, t) {
  if (s.length !== t.length) return false;
  const count = new Map();
  for (const ch of s) count.set(ch, (count.get(ch) || 0) + 1);
  for (const ch of t) {
    const c = count.get(ch);
    if (!c) return false; // undefined or 0 -> t has an extra ch
    count.set(ch, c - 1);
  }
  return true;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================

// 4a. Array of 26 counters — fastest when input is lowercase a-z only.
//     Pros: no hashing, fixed O(1) memory. Cons: breaks for uppercase/unicode.
function isAnagramArray26(s, t) {
  if (s.length !== t.length) return false;
  const counts = new Array(26).fill(0);
  for (let i = 0; i < s.length; i++) {
    counts[s.charCodeAt(i) - 97]++;
    counts[t.charCodeAt(i) - 97]--;
  }
  return counts.every((c) => c === 0);
}
/*
 * Dry run 4a: s="ab", t="ba"
 *   i=0: counts[a]++ -> 1, counts[b]-- -> -1
 *   i=1: counts[b]++ -> 0, counts[a]-- -> 0
 *   all zero -> true
 */

// 4b. Two plain objects and compare — easy to explain, slightly more code.
function isAnagramTwoObjects(s, t) {
  if (s.length !== t.length) return false;
  const a = {};
  const b = {};
  for (const ch of s) a[ch] = (a[ch] || 0) + 1;
  for (const ch of t) b[ch] = (b[ch] || 0) + 1;
  return Object.keys(a).every((k) => a[k] === b[k]);
}

// 4c. Phrase anagram — ignore case, spaces and punctuation, then reuse.
function isAnagramPhrase(s, t) {
  const clean = (str) => str.toLowerCase().replace(/[^a-z0-9]/g, '');
  return isAnagramOptimized(clean(s), clean(t));
}
/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Mention sort first (simple, O(n log n)), then code the frequency map
 *   (O(n)). If they confirm "lowercase English letters only", switch to the
 *   26-array — it's the textbook optimal answer.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: What if inputs contain unicode characters (emoji, Hindi, etc.)?
 * A: Use a Map with for...of (code points) — the 26-array won't work, and
 *    split('').sort() can break surrogate pairs.
 *
 * Q: Group a list of words into anagram groups?
 * A: Use a canonical key (sorted word or count signature) in a Map — Q13.
 *
 * Q: Find all anagrams of p inside s (start indices)?
 * A: Sliding window of size p.length with two count arrays; compare as the
 *    window moves. O(n).
 *
 * Q: Minimum number of character changes to make t an anagram of s?
 * A: Count s (+1) and t (-1); answer = sum of positive counts.
 *
 * Q: Why check length first?
 * A: O(1) early exit, and it's what makes the "missing count -> false" logic
 *    in the single-map approach complete.
 */
function minStepsToAnagram(s, t) {
  const counts = new Array(26).fill(0);
  for (let i = 0; i < s.length; i++) {
    counts[s.charCodeAt(i) - 97]++;
    counts[t.charCodeAt(i) - 97]--;
  }
  return counts.reduce((sum, c) => sum + (c > 0 ? c : 0), 0);
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Only checking that every char of s EXISTS in t (Set comparison):
 *    "aab" vs "abb" -> same set {a,b} but NOT anagrams. Counts matter.
 * 2. Comparing only one direction of two objects without a length check —
 *    t may contain extra chars that s doesn't have.
 * 3. Comparing arrays with ===: s.split('').sort() === t.split('').sort() is
 *    ALWAYS false (different array references). join('') first.
 * 4. Using JSON.stringify(objA) === JSON.stringify(objB) — key insertion order
 *    differs ("ab" vs "ba" -> {a,b} vs {b,a}) so it returns false wrongly.
 * 5. Forgetting case/space normalization when the question is about phrases.
 * 6. Using the 26-array with uppercase input -> negative / out-of-range index.
 */

// ==========================================================================
// 7. RUN & TEST   (node 06-valid-anagram.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const approaches = {
  isAnagramBrute,
  isAnagramOptimized,
  isAnagramArray26,
  isAnagramTwoObjects,
};

const cases = [
  [['anagram', 'nagaram'], true],
  [['rat', 'car'], false],
  [['listen', 'silent'], true],
  [['aab', 'abb'], false],
  [['abc', 'ab'], false],
  [['', ''], true],
  [['a', 'a'], true],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [[s, t], expected] of cases) {
    check(`${name}("${s}", "${t}")`, fn(s, t), expected);
  }
}

console.log('\n--- Phrase anagrams ---');
check('isAnagramPhrase("Dormitory", "Dirty room!")', isAnagramPhrase('Dormitory', 'Dirty room!'), true);
check('isAnagramPhrase("Hello", "World")', isAnagramPhrase('Hello', 'World'), false);

console.log('\n--- Follow-up: min steps ---');
check('minStepsToAnagram("bab", "aba")', minStepsToAnagram('bab', 'aba'), 1);
check('minStepsToAnagram("leetcode", "practice")', minStepsToAnagram('leetcode', 'practice'), 5);
