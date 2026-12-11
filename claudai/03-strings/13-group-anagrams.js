/**
 * ==========================================================================
 * Strings | Q13: Group Anagrams
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array of strings, group the words that are anagrams of each
 *    other. Return an array of groups (any order). (LeetCode 49)
 *
 *    Examples:
 *      group(["eat","tea","tan","ate","nat","bat"])
 *        -> [["eat","tea","ate"], ["tan","nat"], ["bat"]]
 *      group([""])  -> [[""]]
 *      group(["a"]) -> [["a"]]
 *
 *    Constraints: 1 <= strs.length <= 10^4, 0 <= strs[i].length <= 100,
 *    lowercase English letters.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: two words belong together if they have the
 *      same letters with the same counts. Ask: does group order matter? order
 *      inside a group? duplicates allowed ("eat","eat")? only lowercase?
 *    - Identifying the expected output: an array of arrays of strings.
 *    - Thinking about a solution:
 *        * Naive: compare every word with every group using an isAnagram check.
 *        * Key insight: give every word a CANONICAL KEY that is identical for all
 *          its anagrams — then grouping is just a hash map: key -> list.
 *          Key option 1: sorted letters ("eat" -> "aet").
 *          Key option 2: letter-count signature ("eat" -> "1#0#0#0#1#...").
 *    - Edge cases to consider:
 *        * empty string "" (valid word, key "")
 *        * single word
 *        * duplicates stay in the same group
 *        * no anagrams at all -> every word in its own group
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (compare with each existing group)
// ==========================================================================
/*
 * Logic: keep a list of groups. For each word, check it against the FIRST word
 * of each group with an isAnagram helper; if it matches, push; else create a
 * new group.
 *
 * Dry run: ["eat","tea","tan"]
 *   "eat" -> no groups -> [["eat"]]
 *   "tea" -> isAnagram("tea","eat") yes -> [["eat","tea"]]
 *   "tan" -> vs "eat" no -> [["eat","tea"],["tan"]]
 *
 * Time: O(n * g * m) — n words, g groups (up to n), m = word length for the
 *   anagram check. Worst case O(n^2 * m): doubling the words ~quadruples work.
 * Space: O(n * m) — the groups.
 */
function isAnagram(a, b) {
  if (a.length !== b.length) return false;
  const counts = new Array(26).fill(0);
  for (let i = 0; i < a.length; i++) {
    counts[a.charCodeAt(i) - 97]++;
    counts[b.charCodeAt(i) - 97]--;
  }
  return counts.every((c) => c === 0);
}

function groupAnagramsBrute(strs) {
  const groups = [];
  for (const word of strs) {
    const group = groups.find((g) => isAnagram(g[0], word));
    if (group) group.push(word);
    else groups.push([word]);
  }
  return groups;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (hash map with SORTED key)
// ==========================================================================
/*
 * Why approach 1 can be improved: comparing each word with every group is
 * quadratic. If anagrams share an identical key, a Map finds the group in O(1).
 *
 * Logic:
 *   key = word.split('').sort().join('')   ("tea" -> "aet")
 *   map.get(key) ?? create [], then push the word.
 *   return [...map.values()]
 *
 * Dry run: ["eat","tea","tan","ate","nat","bat"]
 *   | word | key   | map after                                   |
 *   |------|-------|---------------------------------------------|
 *   | eat  | aet   | aet:[eat]                                   |
 *   | tea  | aet   | aet:[eat,tea]                               |
 *   | tan  | ant   | aet:[eat,tea], ant:[tan]                    |
 *   | ate  | aet   | aet:[eat,tea,ate], ant:[tan]                |
 *   | nat  | ant   | aet:[...], ant:[tan,nat]                    |
 *   | bat  | abt   | ..., abt:[bat]                              |
 *
 * Time: O(n * m log m) — sorting each word of length m.
 * Space: O(n * m) — the map stores every word and key.
 *
 * WHY it works: sorting is a canonical form — all anagrams sort to the same
 * string and non-anagrams never do.
 */
function groupAnagramsOptimized(strs) {
  const map = new Map();
  for (const word of strs) {
    const key = word.split('').sort().join('');
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(word);
  }
  return [...map.values()];
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================

// 4a. COUNT key — O(n * m), no sorting. Build a 26-length count array and
//     join it with a separator. The separator matters! Without it, counts
//     like [1,11] and [11,1] would both become "111".
//     Pros: best Big-O. Cons: key is long (26 numbers) — for short words the
//     sorted key is often just as fast in practice.
function groupAnagramsCountKey(strs) {
  const map = new Map();
  for (const word of strs) {
    const counts = new Array(26).fill(0);
    for (let i = 0; i < word.length; i++) counts[word.charCodeAt(i) - 97]++;
    const key = counts.join('#');
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(word);
  }
  return [...map.values()];
}

// 4b. Plain object + reduce — common one-liner style.
//     Pros: concise. Cons: plain objects inherit keys like "constructor"; a
//     sorted lowercase key can never equal those (it would be "cnoorsttu"),
//     so it's safe here, but Map is the more correct data structure.
function groupAnagramsReduce(strs) {
  return Object.values(
    strs.reduce((acc, word) => {
      const key = [...word].sort().join('');
      (acc[key] ||= []).push(word);
      return acc;
    }, {})
  );
}

// 4c. Prime product key — each letter maps to a prime; anagrams have the same
//     product (unique factorization). Pros: clever talking point.
//     Cons: overflows Number for long words (use BigInt) — not recommended.
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101];
function groupAnagramsPrime(strs) {
  const map = new Map();
  for (const word of strs) {
    let key = 1n;
    for (let i = 0; i < word.length; i++) key *= BigInt(PRIMES[word.charCodeAt(i) - 97]);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(word);
  }
  return [...map.values()];
}
/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Code the sorted-key Map (Approach 2) — it's quick to write and obviously
 *   correct. Then say: "If words are long, I can avoid sorting with a count
 *   key, giving O(n * m)" and write 4a. Mention the separator detail.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Sorted key vs count key — which is faster?
 * A: Count key is O(m) per word vs O(m log m). For long words or large
 *    alphabets of short words, measure; Big-O favours count key.
 *
 * Q: What if inputs contain uppercase / unicode?
 * A: Sorted key with [...word.toLowerCase()].sort() works for any characters;
 *    a 26-array doesn't. Or use a Map-based count, sorted into a key string.
 *
 * Q: Return groups sorted by size (largest first)?
 * A: result.sort((a, b) => b.length - a.length).
 *
 * Q: Only return groups with more than one word?
 * A: filter((g) => g.length > 1).
 *
 * Q: Why must the count key have a separator?
 * A: counts.join('') makes [1,11,...] and [11,1,...] identical -> wrong groups.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using an ARRAY as a Map key: map.get([1,0,...]) never finds the group —
 *    arrays are compared by reference. Convert to a string key.
 * 2. counts.join('') without a separator -> collisions (see above).
 * 3. word.sort() — strings have no sort method; split/spread first.
 * 4. Forgetting [...map.values()] — returning the Map or an iterator.
 * 5. Sorting the words themselves in the output ("aet" instead of "eat") —
 *    store the ORIGINAL word, use the sorted form only as the key.
 * 6. Using a Set of letters as key — loses counts ("aab" and "abb" collide).
 */

// ==========================================================================
// 7. RUN & TEST   (node 13-group-anagrams.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

// Group order and order inside groups may differ between approaches, so we
// normalize: sort words in each group, then sort groups.
function normalize(groups) {
  return groups.map((g) => [...g].sort()).sort((a, b) => a.join(',').localeCompare(b.join(',')));
}

const approaches = {
  groupAnagramsBrute,
  groupAnagramsOptimized,
  groupAnagramsCountKey,
  groupAnagramsReduce,
  groupAnagramsPrime,
};

const cases = [
  [['eat', 'tea', 'tan', 'ate', 'nat', 'bat'], [['ate', 'eat', 'tea'], ['bat'], ['nat', 'tan']]],
  [[''], [['']]],
  [['a'], [['a']]],
  [['abc', 'def'], [['abc'], ['def']]],
  [['aab', 'abb', 'aba'], [['aab', 'aba'], ['abb']]],
  [['eat', 'eat'], [['eat', 'eat']]],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}(${JSON.stringify(input)})`, normalize(fn(input)), normalize(expected));
  }
}

console.log('\n--- Why the separator matters ---');
const noSep1 = [1, 11].join('');
const noSep2 = [11, 1].join('');
console.log(`INFO | [1,11].join('') = "${noSep1}", [11,1].join('') = "${noSep2}" -> collide: ${noSep1 === noSep2}`);
check('with "#" separator they differ', [1, 11].join('#') !== [11, 1].join('#'), true);
