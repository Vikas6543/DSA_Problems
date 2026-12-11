/**
 * ==========================================================================
 * DSA Patterns (Sliding Window) | Q07: Longest Substring Without Repeating Characters
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given a string s, return the LENGTH of the longest substring (contiguous)
 *    that has no repeated characters.
 *
 *    Examples:
 *      "abcabcbb" -> 3   ("abc")
 *      "bbbbb"    -> 1   ("b")
 *      "pwwkew"   -> 3   ("wke"; "pwke" is a subsequence, not a substring)
 *      ""         -> 0
 *
 *    Constraints: 0 <= s.length <= 5 * 10^4; letters, digits, symbols, spaces.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE THE PATTERN (Variable-size Sliding Window + Set/Map):
 *      Signals in the problem statement:
 *        - "Longest / shortest SUBSTRING or SUBARRAY" (contiguous).
 *        - A CONDITION on the window: "without repeating", "at most k
 *          distinct", "sum >= target", "contains all of ...".
 *        - No fixed size given -> the window GROWS and SHRINKS.
 *      Template:
 *        for (end ...) {
 *          add s[end] to the window
 *          while (window is INVALID) remove s[start++]
 *          update answer with (end - start + 1)
 *        }
 *      The window's contents are tracked with a Set or a Map (char -> count
 *      or char -> last index). This is where hashing meets sliding window.
 *
 *    - Understanding the question: Length or the substring itself? Case
 *      sensitive? ("a" vs "A" -> different.) What character set? (Unicode/
 *      emoji? See follow-ups.)
 *    - Identifying the expected output: a number.
 *    - Thinking about a solution: Check every substring for uniqueness ->
 *      O(n^3) / O(n^2). Better: grow a window; when a duplicate enters,
 *      shrink from the left until it's gone -> O(n).
 *    - Edge cases: empty string, all same chars, all unique, spaces count
 *      as characters, duplicate far back vs right next to each other.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE
// ==========================================================================
/*
 * Logic: for every start i, extend j to the right while characters are new
 * (track them in a Set). When a repeat appears, stop this start.
 *
 * Dry run: "abca"
 *   i=0: a, b, c (len 3), then 'a' repeats -> stop. best 3
 *   i=1: b, c, a (len 3) end of string.
 *   i=2: c, a (len 2).  i=3: a (len 1).   -> 3
 *
 * Time: O(n^2) — each start may scan the rest of the string (bounded by the
 *       alphabet size in practice, but O(n^2) in general).
 * Space: O(min(n, alphabet)) for the Set.
 */
function lengthOfLongestSubstringBrute(s) {
  let best = 0;
  for (let i = 0; i < s.length; i++) {
    const seen = new Set();
    for (let j = i; j < s.length; j++) {
      if (seen.has(s[j])) break;
      seen.add(s[j]);
      best = Math.max(best, j - i + 1);
    }
  }
  return best;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Sliding Window + Set)
// ==========================================================================
/*
 * Why improve: when brute force finds a repeat at j, it restarts from i+1
 * and re-scans characters it already knows are unique. Instead, keep the
 * window and just drop characters from the LEFT until the repeat is gone.
 *
 * Logic:
 *   - Set `window` holds the characters of s[start..end].
 *   - For each end: while s[end] is already in the window, delete s[start]
 *     and start++. Then add s[end]; best = max(best, end - start + 1).
 *
 * Dry run: "abcabcbb"
 *   | end | ch | shrink?                      | window | start | len | best |
 *   |  0  | a  | no                           | {a}    |  0    | 1   | 1    |
 *   |  1  | b  | no                           | {a,b}  |  0    | 2   | 2    |
 *   |  2  | c  | no                           | {a,b,c}|  0    | 3   | 3    |
 *   |  3  | a  | remove a (start 1)           | {b,c,a}|  1    | 3   | 3    |
 *   |  4  | b  | remove b (start 2)           | {c,a,b}|  2    | 3   | 3    |
 *   |  5  | c  | remove c (start 3)           | {a,b,c}|  3    | 3   | 3    |
 *   |  6  | b  | remove a, b (start 5)        | {c,b}  |  5    | 2   | 3    |
 *   |  7  | b  | remove c, b (start 7)        | {b}    |  7    | 1   | 3    |
 *
 * Time: O(n) — `end` moves n times, `start` moves at most n times in total
 *       (each char is added once and removed once). That's at most 2n steps.
 * Space: O(min(n, alphabet)) — the Set holds the current window only.
 */
function lengthOfLongestSubstringSet(s) {
  const window = new Set();
  let start = 0;
  let best = 0;

  for (let end = 0; end < s.length; end++) {
    while (window.has(s[end])) {
      window.delete(s[start]);
      start++;
    }
    window.add(s[end]);
    best = Math.max(best, end - start + 1);
  }
  return best;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Sliding window + Map of LAST SEEN INDEX — "jump" start instead of
 *     walking it one step at a time. Still O(n), but each char is visited
 *     only once by `end`.
 *     Key detail: start = Math.max(start, lastSeen + 1). The max() matters:
 *     the previous occurrence might already be OUTSIDE the window
 *     (e.g. "abba": at the final 'a', its last index 0 is left of start 2).
 *     Pros: fewer operations; interviewers love it. Cons: the max() is easy
 *     to forget.
 */
function lengthOfLongestSubstringMap(s) {
  const lastSeen = new Map(); // char -> last index
  let start = 0;
  let best = 0;
  for (let end = 0; end < s.length; end++) {
    const ch = s[end];
    if (lastSeen.has(ch)) start = Math.max(start, lastSeen.get(ch) + 1);
    lastSeen.set(ch, end);
    best = Math.max(best, end - start + 1);
  }
  return best;
}

/*
 * (b) Fixed-size array instead of a Map for ASCII input — same algorithm,
 *     faster constant factor. Pros: very fast. Cons: only works when the
 *     character set is known and small.
 */
function lengthOfLongestSubstringArray(s) {
  const lastSeen = new Array(128).fill(-1);
  let start = 0;
  let best = 0;
  for (let end = 0; end < s.length; end++) {
    const code = s.charCodeAt(end);
    if (code < 128) {
      start = Math.max(start, lastSeen[code] + 1);
      lastSeen[code] = end;
    }
    best = Math.max(best, end - start + 1);
  }
  return best;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Write the Set version first (it's the general sliding-window template and
 *   easiest to explain), then mention/upgrade to the Map "jump" version.
 *   Note: approach (b) above skips non-ASCII characters for uniqueness — only
 *   use it when the interviewer confirms ASCII input.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Return the substring, not the length? -> Store bestStart when best
 *     improves; return s.slice(bestStart, bestStart + best).
 * Q2. Longest substring with AT MOST k distinct characters? -> Map of
 *     counts; shrink while map.size > k (see below).
 * Q3. Unicode / emoji ("😀" is 2 UTF-16 code units)? -> Iterate over
 *     Array.from(s) or [...s] so each code point is one "character".
 * Q4. Longest repeating character replacement (LeetCode 424)? -> Window is
 *     valid while (windowLen - maxFreq) <= k.
 * Q5. Why is the while-loop inside a for-loop still O(n)? -> Amortised:
 *     `start` only moves forward, total n moves across the whole run.
 * Q6. Frontend tie-in: "longest stretch of unique visited pages in a
 *     navigation log" is the same problem on an array of strings.
 */
function longestUniqueSubstring(s) {
  const lastSeen = new Map();
  let start = 0;
  let bestStart = 0;
  let best = 0;
  for (let end = 0; end < s.length; end++) {
    if (lastSeen.has(s[end])) start = Math.max(start, lastSeen.get(s[end]) + 1);
    lastSeen.set(s[end], end);
    if (end - start + 1 > best) {
      best = end - start + 1;
      bestStart = start;
    }
  }
  return s.slice(bestStart, bestStart + best);
}

function longestWithAtMostKDistinct(s, k) {
  const count = new Map();
  let start = 0;
  let best = 0;
  for (let end = 0; end < s.length; end++) {
    count.set(s[end], (count.get(s[end]) || 0) + 1);
    while (count.size > k) {
      const left = s[start++];
      count.set(left, count.get(left) - 1);
      if (count.get(left) === 0) count.delete(left);
    }
    best = Math.max(best, end - start + 1);
  }
  return best;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Map version without Math.max:
 *        start = lastSeen.get(ch) + 1;   // WRONG
 *    "abba" -> at the last 'a', start jumps BACK to 1 and returns 3, not 2.
 * 2. Using `if` instead of `while` to shrink in the Set version — one removal
 *    may not remove the duplicate ("abcb": need to drop 'a' AND 'b').
 * 3. Resetting the whole Set when a duplicate appears (window.clear()) —
 *    loses valid characters ("dvdf" would return 2 instead of 3).
 * 4. Computing length as end - start (forgetting + 1).
 * 5. Treating it as a subsequence problem ("pwwkew" -> 4 "pwke" is wrong).
 * 6. Forgetting the empty string returns 0.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const approaches = {
  brute: lengthOfLongestSubstringBrute,
  set: lengthOfLongestSubstringSet,
  map: lengthOfLongestSubstringMap,
  array: lengthOfLongestSubstringArray,
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: abcabcbb`, fn('abcabcbb'), 3);
  check(`${name}: bbbbb`, fn('bbbbb'), 1);
  check(`${name}: pwwkew`, fn('pwwkew'), 3);
  check(`${name}: empty`, fn(''), 0);
  check(`${name}: abba`, fn('abba'), 2);
  check(`${name}: dvdf`, fn('dvdf'), 3);
  check(`${name}: with space`, fn('a b c'), 3); // "a b" / "b c"
  check(`${name}: all unique`, fn('abcdef'), 6);
}

console.log('\n--- follow-ups ---');
check('substring itself', longestUniqueSubstring('abcabcbb'), 'abc');
check('at most 2 distinct "eceba"', longestWithAtMostKDistinct('eceba', 2), 3);
check('at most 1 distinct "aaabb"', longestWithAtMostKDistinct('aaabb', 1), 3);
