/**
 * ==========================================================================
 * Strings | Q04: Character Frequency Count
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given a string, return how many times each character appears.
 *
 *    Examples:
 *      freq("hello")   -> { h: 1, e: 1, l: 2, o: 1 }
 *      freq("aab")     -> { a: 2, b: 1 }
 *      freq("")        -> {}
 *
 *    Constraints: 0 <= length <= 10^5. Count every character (spaces too)
 *    unless the interviewer says otherwise.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "make a tally". This "frequency map" pattern
 *      is the building block for anagrams, first unique char, duplicates,
 *      most frequent char, etc. — learn it well.
 *      Ask: case-sensitive? count spaces? return object or Map? sorted?
 *    - Identifying the expected output: an object (or Map) char -> count.
 *    - Thinking about a solution: naive = for each distinct char, count it by
 *      scanning the whole string again (O(n^2)). Better = ONE pass with a hash
 *      map, incrementing counts (O(n)).
 *    - Edge cases to consider:
 *        * empty string -> {}
 *        * spaces and punctuation are characters too
 *        * "Aa" -> { A: 1, a: 1 } (case-sensitive by default)
 *        * keys like "__proto__" or "constructor" in plain objects (see mistakes)
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (nested loops)
// ==========================================================================
/*
 * Logic: for every character, if we haven't counted it yet, scan the whole
 * string and count how many times it appears.
 *
 * Dry run: "aba"
 *   i=0 'a' not counted -> scan "aba" -> 2 -> {a:2}
 *   i=1 'b' not counted -> scan "aba" -> 1 -> {a:2, b:1}
 *   i=2 'a' already counted -> skip
 *
 * Time: O(n^2) — for each of n chars we may scan n chars. Double the input
 *   -> four times the work.
 * Space: O(k) — k = number of distinct characters stored in the result.
 */
function charFrequencyBrute(str) {
  const result = {};
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (result[ch] !== undefined) continue; // already counted
    let count = 0;
    for (let j = 0; j < str.length; j++) {
      if (str[j] === ch) count++;
    }
    result[ch] = count;
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (single pass with a hash map object)
// ==========================================================================
/*
 * Why approach 1 can be improved: it re-scans the string for every character.
 * A hash map lets us update a count in O(1), so one pass is enough.
 *
 * Optimized logic:
 *   for each char: freq[char] = (freq[char] || 0) + 1
 *
 * Dry run: "hello"
 *   | ch | freq after               |
 *   |----|--------------------------|
 *   | h  | {h:1}                    |
 *   | e  | {h:1,e:1}                |
 *   | l  | {h:1,e:1,l:1}            |
 *   | l  | {h:1,e:1,l:2}            |
 *   | o  | {h:1,e:1,l:2,o:1}        |
 *
 * Time: O(n) — one pass, each update is O(1) on average.
 * Space: O(k) — one entry per distinct char (at most 26 for lowercase letters,
 *   so often considered O(1)).
 *
 * WHY it works: hash map lookup/insert is constant time, so we replace the
 * inner loop with a single map update.
 */
function charFrequencyOptimized(str) {
  const freq = {};
  for (const ch of str) {
    freq[ch] = (freq[ch] || 0) + 1;
  }
  return freq;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================

// 4a. Map — the "proper" data structure for counting.
//     Pros: any key type, keeps insertion order, `.size`, no prototype keys
//     ("__proto__" is safe). Cons: not JSON-serializable directly; slightly
//     more verbose.
function charFrequencyMap(str) {
  const freq = new Map();
  for (const ch of str) {
    freq.set(ch, (freq.get(ch) || 0) + 1);
  }
  return freq;
}

// 4b. reduce — functional one-liner.
//     Pros: concise, popular in interviews. Cons: same as object version.
function charFrequencyReduce(str) {
  return [...str].reduce((acc, ch) => {
    acc[ch] = (acc[ch] ?? 0) + 1;
    return acc;
  }, {});
}

// 4c. Object.create(null) — a "clean" object without a prototype.
//     Pros: no inherited keys like "toString"/"constructor". Cons: no
//     hasOwnProperty method on it (use Object.hasOwn instead).
function charFrequencySafeObject(str) {
  const freq = Object.create(null);
  for (const ch of str) freq[ch] = (freq[ch] || 0) + 1;
  return { ...freq }; // spread into a normal object for printing/comparison
}

// 4d. Array of 26 — only for lowercase a-z; fastest, fixed memory.
function charFrequencyArray26(str) {
  const counts = new Array(26).fill(0);
  for (const ch of str) {
    const idx = ch.charCodeAt(0) - 97; // 'a' = 97
    if (idx >= 0 && idx < 26) counts[idx]++;
  }
  return counts;
}

// Bonus helper that interviewers often chain on: the most frequent character.
function mostFrequentChar(str) {
  const freq = charFrequencyMap(str);
  let best = null;
  let bestCount = 0;
  for (const [ch, count] of freq) {
    if (count > bestCount) {
      best = ch;
      bestCount = count;
    }
  }
  return best;
}
/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   The single-pass object or Map (Approach 2 / 4a). Say "I'll use a hash map,
 *   O(n) time". Pick Map if keys could be weird (e.g. "__proto__") or you need
 *   order/size; mention reduce as the one-liner.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Find the most (or least) frequent character?
 * A: Build the map, then one pass to find the max (mostFrequentChar above).
 *
 * Q: Return the result sorted by frequency (descending)?
 * A: Object.entries(freq).sort((a, b) => b[1] - a[1]) -> O(k log k).
 *
 * Q: Ignore case and spaces?
 * A: Normalize first: str.toLowerCase().replace(/\s/g, '').
 *
 * Q: Object vs Map — when to choose which?
 * A: Map: frequent add/delete, non-string keys, guaranteed insertion order,
 *    no prototype collisions. Object: JSON output, simple string keys.
 *
 * Q: Count words instead of characters?
 * A: Same pattern on str.split(/\s+/).
 *
 * Q: What is the time complexity of Object key insertion?
 * A: Amortized O(1) (hash table), same as Map.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. freq[ch]++ without initializing -> undefined + 1 = NaN.
 * 2. Using `if (freq[ch])` to test existence is OK for counts (0 never stored),
 *    but be careful in other problems where 0 is a valid value — use `in` /
 *    Object.hasOwn / Map.has.
 * 3. Reusing this pattern to count WORDS with a plain object: for the word
 *    "constructor", freq['constructor'] is a FUNCTION inherited from
 *    Object.prototype -> (fn || 0) + 1 gives a garbage string.
 *    Use Map or Object.create(null). (Single chars are safe.)
 * 4. Forgetting to `return acc` inside reduce -> accumulator becomes undefined.
 * 5. Writing the O(n^2) version (str.split(ch).length - 1 for every char) and
 *    calling it optimal.
 * 6. Expecting numeric keys to keep insertion order in objects: integer-like
 *    keys ("1", "2") are always ordered numerically first.
 */

// ==========================================================================
// 7. RUN & TEST   (node 04-character-frequency-count.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const objectApproaches = {
  charFrequencyBrute,
  charFrequencyOptimized,
  charFrequencyReduce,
  charFrequencySafeObject,
};

const cases = [
  ['hello', { h: 1, e: 1, l: 2, o: 1 }],
  ['aab', { a: 2, b: 1 }],
  ['', {}],
  ['a a', { a: 2, ' ': 1 }],
  ['Aa', { A: 1, a: 1 }],
];

for (const [name, fn] of Object.entries(objectApproaches)) {
  for (const [input, expected] of cases) {
    check(`${name}("${input}")`, fn(input), expected);
  }
}

console.log('\n--- Map version (converted with Object.fromEntries) ---');
for (const [input, expected] of cases) {
  check(`charFrequencyMap("${input}")`, Object.fromEntries(charFrequencyMap(input)), expected);
}

console.log('\n--- Array[26] version ---');
const arr = charFrequencyArray26('abca');
check('charFrequencyArray26("abca") a,b,c counts', arr.slice(0, 3), [2, 1, 1]);

console.log('\n--- Prototype key pitfall (word counting with a plain object) ---');
const words = ['constructor', 'constructor'];
const plain = {};
for (const w of words) plain[w] = (plain[w] || 0) + 1;
console.log(`INFO | plain object count for "constructor" is garbage: ${String(plain.constructor).slice(0, 30)}...`);
const safe = new Map();
for (const w of words) safe.set(w, (safe.get(w) || 0) + 1);
check('Map counts "constructor" correctly', safe.get('constructor'), 2);
check('most frequent in "javascript"', mostFrequentChar('javascript'), 'a');
check('most frequent in ""', mostFrequentChar(''), null);
