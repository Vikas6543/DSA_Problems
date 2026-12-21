/**
 * ==========================================================================
 * DSA Patterns (Fixed Sliding Window + Counts) | Q12: Find All Anagrams in a String
 * Difficulty: Advanced
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given two strings s and p, return an array of all START indices of
 *    p's anagrams in s. An anagram is a rearrangement of the same letters
 *    (same characters, same counts). Return indices in increasing order.
 *
 *    Examples:
 *      findAnagrams("cbaebabacd", "abc") -> [0, 6]   ("cba", "bac")
 *      findAnagrams("abab", "ab")        -> [0, 1, 2] ("ab", "ba", "ab")
 *      findAnagrams("af", "be")          -> []
 *
 *    Constraints: 1 <= s.length, p.length <= 3 * 10^4,
 *    s and p contain only lowercase English letters.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE THE PATTERN (FIXED-size sliding window + character counts):
 *      Signals in the problem statement:
 *        - "substring" / "contiguous" -> windows over the string.
 *        - The window LENGTH is known in advance: an anagram of p always has
 *          exactly p.length characters -> FIXED window (not variable).
 *        - "anagram" / "permutation" / "same characters" -> compare
 *          CHARACTER COUNTS, not order.
 *      Fixed window recipe: build the first window of size m, then slide one
 *      step at a time: ADD the char entering on the right, REMOVE the char
 *      leaving on the left. Each slide is O(1) work instead of rebuilding.
 *      (Compare with Q06 "Maximum sum subarray of size k" — same skeleton,
 *      but the "state" is a count table instead of a sum.)
 *
 *    - Understanding the question: Only lowercase letters (so a 26-slot array
 *      works)? Overlapping matches count (yes: "abab")? What if p is longer
 *      than s (answer: [])?
 *    - Identifying the expected output: array of start indices, ascending.
 *    - Thinking about a solution: Simplest: for every start i, take the
 *      substring of length m, sort it, compare with sorted p. Then improve:
 *      neighbouring windows share m - 1 characters, so update counts
 *      incrementally instead of re-sorting.
 *    - Edge cases: p longer than s, p equals s, repeated letters in p
 *      ("aab"), overlapping matches, single-character p, no matches.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (sort each window and compare)
// ==========================================================================
/*
 * Logic in simple English:
 *   Two strings are anagrams if, after sorting their letters, they are equal.
 *   So sort p once. Then for every start i from 0 to n - m, cut out
 *   s.slice(i, i + m), sort it, and compare with sorted p.
 *
 * Code explanation:
 *   - sortStr turns "cba" into "abc" via split -> sort -> join.
 *   - The loop runs n - m + 1 times (every possible window).
 *
 * Dry run: s = "cbaebabacd", p = "abc" (sorted "abc"), m = 3
 *   | i | window | sorted | match? |
 *   | 0 | "cba"  | "abc"  | yes -> 0 |
 *   | 1 | "bae"  | "abe"  | no     |
 *   | 2 | "aeb"  | "abe"  | no     |
 *   | 3 | "eba"  | "abe"  | no     |
 *   | 4 | "bab"  | "abb"  | no     |
 *   | 5 | "aba"  | "aab"  | no     |
 *   | 6 | "bac"  | "abc"  | yes -> 6 |
 *   | 7 | "acd"  | "acd"  | no     |
 *   Result [0, 6]
 *
 * Time: O((n - m + 1) * m log m) — for each of ~n windows we sort m letters.
 *   If p doubles in size, each sort gets a bit more than twice as slow.
 * Space: O(m) — the temporary window string and its sorted copy.
 */
function findAnagramsBrute(s, p) {
  const n = s.length;
  const m = p.length;
  const result = [];
  if (m > n) return result;

  const sortStr = (str) => str.split('').sort().join('');
  const target = sortStr(p);

  for (let i = 0; i + m <= n; i++) {
    if (sortStr(s.slice(i, i + m)) === target) result.push(i);
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (fixed sliding window with count arrays)
// ==========================================================================
/*
 * Why approach 1 can be improved:
 *   Window i and window i + 1 share m - 1 characters. Re-sorting throws that
 *   work away. Instead keep a COUNT of each letter in the current window and
 *   update it in O(1) when the window slides.
 *
 * Optimized logic:
 *   - need[26]: letter counts of p.
 *   - have[26]: letter counts of the current window of s.
 *   - matches: how many of the 26 letters currently have have[c] === need[c].
 *     When matches === 26, the window is an anagram. Tracking "matches"
 *     avoids comparing all 26 slots on every step.
 *   - Slide: for right = 0..n-1
 *       add s[right]           (update have and matches)
 *       if window is longer than m, remove s[right - m] (update have/matches)
 *       if matches === 26 -> push start index right - m + 1
 *
 *   Updating matches when a count changes for letter c:
 *     before change: if have[c] === need[c], we are about to LOSE a match.
 *     after change:  if have[c] === need[c], we GAINED a match.
 *
 * Dry run: s = "abab", p = "ab" (need a:1, b:1; all other 24 letters 0 = match)
 *   Start: have all 0 -> matches = 24 (every letter except a, b).
 *   | right | add | remove | have(a,b) | matches | window | push |
 *   |   0   |  a  |   -    |  (1,0)    |   25    | "a"    |      |
 *   |   1   |  b  |   -    |  (1,1)    |   26    | "ab"   |  0   |
 *   |   2   |  a  |   a    |  (1,1)    |   26    | "ba"   |  1   |
 *   |   3   |  b  |   b    |  (1,1)    |   26    | "ab"   |  2   |
 *   Result [0, 1, 2]
 *   (At right = 2, adding 'a' makes a:2 -> matches 25, removing 'a' makes
 *    a:1 -> matches 26 again.)
 *
 * Time: O(n + m) — each character of s is added once and removed once,
 *   each in O(1). Double s -> double the work. No dependence on alphabet
 *   size per step because of the matches counter.
 * Space: O(1) — two arrays of 26 numbers, regardless of input size.
 *
 * WHY the optimization works: an anagram check only depends on the
 * MULTISET of letters, and moving the window changes that multiset by
 * exactly one addition and one removal.
 */
function findAnagramsSlidingWindow(s, p) {
  const n = s.length;
  const m = p.length;
  const result = [];
  if (m > n) return result;

  const A = 'a'.charCodeAt(0);
  const need = new Array(26).fill(0);
  const have = new Array(26).fill(0);
  for (const ch of p) need[ch.charCodeAt(0) - A]++;

  let matches = 0;
  for (let c = 0; c < 26; c++) if (need[c] === have[c]) matches++;

  const change = (c, delta) => {
    if (have[c] === need[c]) matches--; // was matching, about to change
    have[c] += delta;
    if (have[c] === need[c]) matches++; // matches after the change
  };

  for (let right = 0; right < n; right++) {
    change(s.charCodeAt(right) - A, +1);                  // char enters
    if (right >= m) change(s.charCodeAt(right - m) - A, -1); // char leaves
    if (matches === 26) result.push(right - m + 1);
  }
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Sliding window + compare the two 26-slot arrays each step —
 *     O(26 * n) = O(n). Pros: simpler to write than the matches counter,
 *     and still linear (26 is a constant). Cons: a constant 26x more work.
 *     A great interview answer if you're short on time.
 */
function findAnagramsArrayCompare(s, p) {
  const n = s.length;
  const m = p.length;
  const result = [];
  if (m > n) return result;

  const A = 97; // 'a'
  const need = new Array(26).fill(0);
  const have = new Array(26).fill(0);
  for (let i = 0; i < m; i++) {
    need[p.charCodeAt(i) - A]++;
    have[s.charCodeAt(i) - A]++;
  }
  const same = () => need.every((v, i) => v === have[i]);
  if (same()) result.push(0);

  for (let right = m; right < n; right++) {
    have[s.charCodeAt(right) - A]++;
    have[s.charCodeAt(right - m) - A]--;
    if (same()) result.push(right - m + 1);
  }
  return result;
}

/*
 * (b) Sliding window with a Map and a "remaining" counter — works for ANY
 *     characters (Unicode, upper case, digits), not just a-z.
 *     need = Map of p's counts; `remaining` = number of DISTINCT chars whose
 *     count is not yet satisfied. Pros: general alphabet. Cons: Map overhead.
 */
function findAnagramsMap(s, p) {
  const m = p.length;
  const result = [];
  if (m > s.length) return result;

  const need = new Map();
  for (const ch of p) need.set(ch, (need.get(ch) || 0) + 1);
  let remaining = need.size; // distinct chars not yet balanced

  for (let right = 0; right < s.length; right++) {
    const inCh = s[right];
    if (need.has(inCh)) {
      need.set(inCh, need.get(inCh) - 1);
      if (need.get(inCh) === 0) remaining--;
    }
    if (right >= m) {
      const outCh = s[right - m];
      if (need.has(outCh)) {
        if (need.get(outCh) === 0) remaining++;
        need.set(outCh, need.get(outCh) + 1);
      }
    }
    if (remaining === 0) result.push(right - m + 1);
  }
  return result;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Mention the brute force in one sentence, then code the fixed sliding
 *   window. The 26-array compare (a) is the safest to write correctly;
 *   upgrade to the matches counter (Approach 2) if asked to drop the 26
 *   factor, or the Map version (b) if the alphabet isn't limited.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. "Permutation in String" (LeetCode 567) — does s2 contain ANY
 *     permutation of s1? -> Same code, return true at the first match.
 * Q2. Group anagrams from a list of words (LeetCode 49)? -> Map keyed by the
 *     sorted word (or a 26-count signature string).
 * Q3. Uppercase / Unicode input? -> Use the Map version, iterate with for...of
 *     if surrogate pairs (emoji) matter.
 * Q4. Minimum window substring (LeetCode 76) — smallest window CONTAINING all
 *     chars of p (not exactly)? -> VARIABLE window: expand until valid,
 *     then shrink while still valid. Same "remaining" counter idea.
 * Q5. How do you tell fixed vs variable window? -> If the answer's length is
 *     known up front (here m), it's fixed. If you're asked for the
 *     longest/shortest window meeting a condition, it's variable.
 * Q6. Is O(1) space really true? -> Yes for a fixed alphabet (26 slots). For
 *     an arbitrary alphabet it's O(k) where k = distinct characters.
 */
function checkInclusion(s1, s2) {
  return findAnagramsSlidingWindow(s2, s1).length > 0;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Off-by-one on the start index: the window ending at `right` starts at
 *    right - m + 1, not right - m.
 * 2. Removing the leaving char BEFORE the window is full:
 *        have[s[right - m]]--;   // when right < m, index is negative!
 *    Guard with if (right >= m).
 * 3. Comparing arrays with === (need === have) — compares references,
 *    always false. Compare element by element (or join into a string).
 * 4. Using a Set instead of counts — "aab" and "abb" have the same Set
 *    {a, b} but are not anagrams.
 * 5. Forgetting the p longer than s case — the loops may still run and
 *    produce nonsense or negative indices.
 * 6. In the matches-counter version, updating `have` BEFORE checking
 *    "was it matching?" — the bookkeeping becomes wrong.
 * 7. Using a variable-size window (shrink while invalid) — unnecessary
 *    complexity; the size is fixed at m.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const approaches = {
  brute: findAnagramsBrute,
  slidingMatches: findAnagramsSlidingWindow,
  arrayCompare: findAnagramsArrayCompare,
  map: findAnagramsMap,
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: cbaebabacd / abc`, fn('cbaebabacd', 'abc'), [0, 6]);
  check(`${name}: abab / ab`, fn('abab', 'ab'), [0, 1, 2]);
  check(`${name}: no match`, fn('af', 'be'), []);
  check(`${name}: p longer than s`, fn('a', 'ab'), []);
  check(`${name}: p equals s`, fn('abc', 'abc'), [0]);
  check(`${name}: repeated letters`, fn('aabaab', 'aab'), [0, 1, 2, 3]);
  check(`${name}: single char p`, fn('abcab', 'b'), [1, 4]);
  check(`${name}: aab vs abb`, fn('abb', 'aab'), []);
}

console.log('\n--- follow-ups ---');
check('permutation in string (true)', checkInclusion('ab', 'eidbaooo'), true);
check('permutation in string (false)', checkInclusion('ab', 'eidboaoo'), false);
