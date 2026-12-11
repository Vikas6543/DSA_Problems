/**
 * ==========================================================================
 * Strings | Q05: First Non-Repeating Character
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given a string, return the FIRST character that appears exactly once.
 *    If every character repeats, return null. (LeetCode 387 returns the
 *    INDEX instead, -1 if none — we show both.)
 *
 *    Examples:
 *      firstUnique("leetcode")     -> "l"
 *      firstUnique("loveleetcode") -> "v"
 *      firstUnique("aabb")         -> null
 *
 *    Constraints: 0 <= length <= 10^5, case-sensitive.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "first" means by position in the ORIGINAL
 *      string, not alphabetically. Ask: return char or index? case-sensitive?
 *      what to return if none exists?
 *    - Identifying the expected output: a single character (or null / -1).
 *    - Thinking about a solution: naive = for each char, check whether it
 *      appears anywhere else (O(n^2)). Better = TWO passes: pass 1 builds a
 *      frequency map, pass 2 walks the string in order and returns the first
 *      char with count 1 (O(n)).
 *    - Edge cases to consider:
 *        * ""            -> null
 *        * "a"           -> "a"
 *        * all repeating -> null
 *        * unique char at the very end: "aabbc" -> "c"
 *        * case: "aA"    -> "a" (different chars)
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (nested loops)
// ==========================================================================
/*
 * Logic: for each index i, scan all j != i. If no j has the same char,
 * str[i] is unique -> return it immediately (it's the first such one).
 *
 * Dry run: "abac"
 *   i=0 'a': j=2 also 'a' -> repeated
 *   i=1 'b': no other 'b'  -> return "b"
 *
 * Time: O(n^2) — for each char we may compare against all others.
 * Space: O(1) — no extra structures.
 */
function firstNonRepeatingBrute(str) {
  for (let i = 0; i < str.length; i++) {
    let repeated = false;
    for (let j = 0; j < str.length; j++) {
      if (i !== j && str[i] === str[j]) {
        repeated = true;
        break;
      }
    }
    if (!repeated) return str[i];
  }
  return null;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (frequency Map + second pass)
// ==========================================================================
/*
 * Why approach 1 can be improved: we recount the same characters again and
 * again. Count once, then just read the counts.
 *
 * Optimized logic:
 *   Pass 1: Map char -> count.
 *   Pass 2: iterate the STRING (not the map!) in order; first char with
 *           count 1 is the answer.
 *
 * Dry run: "loveleetcode"
 *   Pass 1: l:2, o:2, v:1, e:4, t:1, c:1, d:1
 *   Pass 2: 'l' (2) skip, 'o' (2) skip, 'v' (1) -> return "v"
 *
 * Time: O(n) — two separate passes = 2n steps, still linear.
 * Space: O(k) — k distinct chars (max 26 for lowercase -> effectively O(1)).
 *
 * WHY it works: the map answers "how many times does X appear?" in O(1), and
 * pass 2 preserves the original order so we find the FIRST one.
 */
function firstNonRepeatingOptimized(str) {
  const freq = new Map();
  for (const ch of str) freq.set(ch, (freq.get(ch) || 0) + 1);
  for (const ch of str) {
    if (freq.get(ch) === 1) return ch;
  }
  return null;
}

// LeetCode 387 flavour: return the index (or -1).
function firstUniqCharIndex(str) {
  const freq = {};
  for (const ch of str) freq[ch] = (freq[ch] || 0) + 1;
  for (let i = 0; i < str.length; i++) {
    if (freq[str[i]] === 1) return i;
  }
  return -1;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================

// 4a. indexOf === lastIndexOf — a char is unique if its first and last
//     positions are the same.
//     Pros: tiny and readable. Cons: indexOf/lastIndexOf each scan the
//     string -> O(n^2) worst case. Good to mention, not the optimal answer.
function firstNonRepeatingIndexOf(str) {
  for (const ch of str) {
    if (str.indexOf(ch) === str.lastIndexOf(ch)) return ch;
  }
  return null;
}

// 4b. find() on the array — declarative version of 4a or of Approach 2.
function firstNonRepeatingFind(str) {
  const freq = [...str].reduce((m, ch) => m.set(ch, (m.get(ch) || 0) + 1), new Map());
  return [...str].find((ch) => freq.get(ch) === 1) ?? null;
}

// 4c. Single pass over the string + pass over the Map (Map keeps insertion
//     order). Useful when the string is HUGE and the alphabet is small: the
//     second loop is over k distinct keys, not n chars.
function firstNonRepeatingMapOrder(str) {
  const freq = new Map();
  for (const ch of str) freq.set(ch, (freq.get(ch) || 0) + 1);
  for (const [ch, count] of freq) {
    if (count === 1) return ch; // first inserted with count 1 = first in string
  }
  return null;
}
/*
 * Why 4c is correct: a Map iterates keys in the order they were FIRST
 * inserted, which is exactly the order of first appearance in the string.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 (count, then scan the string). Mention indexOf/lastIndexOf as the
 *   "quick but O(n^2)" version, and 4c as a nice Map-ordering trick.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Characters arrive as a STREAM; after each char, report the first unique?
 * A: Keep counts + a queue (or an insertion-ordered Map of uniques). On each
 *    new char, update counts and pop from the queue front while front count > 1.
 *    Each char enters/leaves the queue once -> O(1) amortized per char.
 *
 * Q: First REPEATING character?
 * A: One pass with a Set; the first char already in the Set is the answer.
 *
 * Q: Case-insensitive?
 * A: Count on ch.toLowerCase(), but return the original character.
 *
 * Q: Return ALL non-repeating characters?
 * A: [...str].filter(ch => freq.get(ch) === 1).
 *
 * Q: Can you do it in one pass over the string?
 * A: Yes — store first index per char and mark repeats (e.g. index = Infinity);
 *    then the answer is the min stored index. Pass over k keys, not n.
 */
function firstUniqueInStream(chars) {
  const counts = new Map();
  const queue = [];
  const answers = [];
  for (const ch of chars) {
    counts.set(ch, (counts.get(ch) || 0) + 1);
    queue.push(ch);
    while (queue.length && counts.get(queue[0]) > 1) queue.shift();
    answers.push(queue.length ? queue[0] : null);
  }
  return answers;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Iterating a plain OBJECT for the answer: integer-like keys ("1","2") are
 *    reordered numerically, so "2211x1"-style inputs can return the wrong char.
 *    Iterate the string, or use a Map.
 * 2. Returning the first char with count 1 in ALPHABETICAL order (sorting).
 * 3. Brute force inner loop forgetting `i !== j` -> every char matches itself,
 *    nothing is ever unique.
 * 4. Returning undefined instead of null/-1 as agreed with the interviewer.
 * 5. Saying indexOf/lastIndexOf is O(n) — it's O(n^2) overall.
 * 6. Forgetting case sensitivity: "aA" — 'a' and 'A' are different chars.
 */

// ==========================================================================
// 7. RUN & TEST   (node 05-first-non-repeating-character.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const approaches = {
  firstNonRepeatingBrute,
  firstNonRepeatingOptimized,
  firstNonRepeatingIndexOf,
  firstNonRepeatingFind,
  firstNonRepeatingMapOrder,
};

const cases = [
  ['leetcode', 'l'],
  ['loveleetcode', 'v'],
  ['aabb', null],
  ['', null],
  ['a', 'a'],
  ['aabbc', 'c'],
  ['aA', 'a'],
  ['2211x1', 'x'],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}("${input}")`, fn(input), expected);
  }
}

console.log('\n--- Index version (LeetCode 387) ---');
check('firstUniqCharIndex("leetcode")', firstUniqCharIndex('leetcode'), 0);
check('firstUniqCharIndex("loveleetcode")', firstUniqCharIndex('loveleetcode'), 2);
check('firstUniqCharIndex("aabb")', firstUniqCharIndex('aabb'), -1);

console.log('\n--- Follow-up: stream ---');
check('firstUniqueInStream("aabc")', firstUniqueInStream('aabc'), ['a', null, 'b', 'b']);
