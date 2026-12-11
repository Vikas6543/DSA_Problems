/**
 * ==========================================================================
 * Objects & Array Methods | Q02: Count Occurrences with reduce
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array of values, return an object (or Map) that tells how many
 *    times each value appears.
 *
 *      countOccurrences(["a", "b", "a", "c", "a"])  -> { a: 3, b: 1, c: 1 }
 *      countOccurrences([1, 2, 2, 3])               -> { 1: 1, 2: 2, 3: 1 }
 *      countOccurrences([])                         -> {}
 *
 *    Variations often asked right after: count characters in a string,
 *    count words in a sentence, find the most frequent item.
 *
 *    Constraints: O(n) expected. Do not mutate the input.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "for each value, how many times?" is a
 *      frequency map. Ask: are values only strings/numbers, or objects too?
 *      Is 1 different from "1"? Should "Apple" and "apple" be the same?
 *    - Identifying the expected output: a lookup structure value -> count.
 *      A plain object is fine for strings; a Map keeps real types (1 vs "1").
 *    - Thinking about a solution: the naive idea is "for each unique value,
 *      count it by scanning the whole array" -> O(n^2). Better: one pass,
 *      keep a running counter in an object/Map -> O(n).
 *    - Edge cases to consider: empty array, keys like "constructor" or
 *      "__proto__" (inherited properties on {}!), number vs string keys,
 *      NaN, undefined/null values, case sensitivity for words.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (nested loops)
// ==========================================================================
/*
 * Logic: for every item, if we have not counted it yet, scan the full array
 * again and count how many times it appears.
 *
 * Code explanation:
 *   - outer loop picks a value
 *   - `if (value in result) continue` skips values we already counted
 *   - inner filter counts matches
 *
 * Dry run on ["a","b","a"]:
 *   | i | value | already counted? | inner scan count | result          |
 *   |---|-------|------------------|------------------|-----------------|
 *   | 0 | a     | no               | 2                | {a:2}           |
 *   | 1 | b     | no               | 1                | {a:2,b:1}       |
 *   | 2 | a     | yes -> skip      | -                | {a:2,b:1}       |
 *
 * Time: O(n^2) — for each item we may scan the whole array again; if the
 * array doubles, the work roughly quadruples.
 * Space: O(k) — k = number of distinct values.
 */
function countOccurrencesBrute(arr) {
  const result = {};
  for (let i = 0; i < arr.length; i++) {
    const value = arr[i];
    if (Object.prototype.hasOwnProperty.call(result, value)) continue;
    result[value] = arr.filter((x) => x === value).length;
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (single reduce)
// ==========================================================================
/*
 * Why improve: we re-scan the array for each value. Instead remember counts
 * as we go — a hash map gives O(1) average lookup/update.
 *
 * Logic: start with an empty object. For each item:
 *     acc[item] = (acc[item] || 0) + 1
 * then return acc.
 *
 * Why Object.create(null)? A normal {} inherits from Object.prototype, so
 * acc["constructor"] is already a FUNCTION. (fn || 0) + 1 would produce a
 * weird string. A null-prototype object has no inherited keys.
 *
 * Dry run on ["a","b","a","c","a"]:
 *   | item | acc before        | acc after          |
 *   |------|-------------------|--------------------|
 *   | a    | {}                | {a:1}              |
 *   | b    | {a:1}             | {a:1,b:1}          |
 *   | a    | {a:1,b:1}         | {a:2,b:1}          |
 *   | c    | {a:2,b:1}         | {a:2,b:1,c:1}      |
 *   | a    | {a:2,b:1,c:1}     | {a:3,b:1,c:1}      |
 *
 * Time: O(n) — one pass, each update O(1) on average; doubling the array
 * doubles the work. Space: O(k) for k distinct values.
 */
function countOccurrences(arr) {
  return arr.reduce((acc, item) => {
    acc[item] = (acc[item] || 0) + 1;
    return acc;
  }, Object.create(null));
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Map version — keeps key TYPES (1 and "1" are different keys, objects
 *     can be keys). Use when keys are not just strings.
 *     Pros: correct types, ordered by insertion, .size. Cons: not JSON
 *     friendly; convert with Object.fromEntries(map) if needed.
 */
function countOccurrencesMap(arr) {
  return arr.reduce((map, item) => map.set(item, (map.get(item) || 0) + 1), new Map());
}

/*
 * (b) for...of loop — same O(n), many interviewers find it the clearest.
 */
function countOccurrencesLoop(arr) {
  const counts = {};
  for (const item of arr) {
    counts[item] = (counts[item] ?? 0) + 1;
  }
  return counts;
}

/*
 * (c) Count by a derived key (callback). Generalizes to "count words
 *     ignoring case", "count users per city", etc.
 */
function countBy(arr, keyFn) {
  return arr.reduce((acc, item) => {
    const key = keyFn(item);
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

/*
 * (d) Character / word counting (very common follow-up).
 */
function charCount(str) {
  return countOccurrencesLoop([...str]); // spread handles emoji/surrogate pairs
}
function wordCount(sentence) {
  const words = sentence.toLowerCase().match(/[a-z0-9']+/g) || [];
  return countOccurrencesLoop(words);
}

/*
 * (e) Most frequent item — build the counts, then one more pass.
 *     O(n) total. Ties: the first value to reach the max wins.
 */
function mostFrequent(arr) {
  const counts = countOccurrencesMap(arr);
  let best;
  let bestCount = 0;
  for (const [value, count] of counts) {
    if (count > bestCount) {
      best = value;
      bestCount = count;
    }
  }
  return arr.length ? { value: best, count: bestCount } : null;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Write the reduce (or for...of) version with an object, and mention:
 *   "If keys can be numbers vs strings or objects, I'd use a Map." Mention
 *   the O(n^2) brute force only to explain why the hash map is better.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why does {}["1"] and {}[1] hit the same key?
 *     -> Object keys are always strings (or symbols); 1 is converted to "1".
 * Q2. Return the result sorted by count (descending)?
 *     -> Object.entries(counts).sort((a, b) => b[1] - a[1]).
 * Q3. Find the first non-repeating character in a string.
 *     -> Build counts, then loop the string again and return the first char
 *        with count 1. O(n).
 * Q4. Are two strings anagrams? -> Same char counts (or sort both, O(n log n)).
 * Q5. Count occurrences of objects by a property? -> countBy(arr, u => u.city).
 * Q6. Top-K frequent elements? -> counts + sort entries (O(k log k)) or a
 *     bucket array indexed by count (O(n)).
 * Q7. What about Object.groupBy? -> It groups into arrays; counting is
 *     Object.groupBy + map lengths, but a direct reduce is simpler.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. acc[item]++ on a missing key: undefined + 1 = NaN. Initialise first:
 *      acc[item] = (acc[item] || 0) + 1
 * 2. Forgetting `return acc` inside the reduce callback.
 * 3. Using {} with keys like "constructor" / "toString":
 *      ({})["constructor"] is a function -> (fn || 0) + 1 = "function Object()...1"
 *    Fix: Object.create(null), a Map, or hasOwnProperty checks.
 * 4. Expecting number keys back: Object.keys({1: 2}) gives ["1"].
 * 5. Using arr.indexOf/filter inside the loop -> hidden O(n^2).
 * 6. Case/punctuation: "The" and "the," counted separately in word count.
 *    Normalise first (toLowerCase + regex).
 */

// ==========================================================================
// 7. RUN & TEST   (node 02-count-occurrences-with-reduce.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}
// Null-prototype objects stringify the same as normal ones; spread to compare.
const plain = (o) => ({ ...o });

const letters = ['a', 'b', 'a', 'c', 'a'];
const expected = { a: 3, b: 1, c: 1 };
check('brute', countOccurrencesBrute(letters), expected);
check('reduce', plain(countOccurrences(letters)), expected);
check('loop', countOccurrencesLoop(letters), expected);
check('Map', Object.fromEntries(countOccurrencesMap(letters)), expected);

check('numbers', countOccurrencesLoop([1, 2, 2, 3]), { 1: 1, 2: 2, 3: 1 });
check('empty array', plain(countOccurrences([])), {});
check('Map keeps 1 vs "1" apart', [...countOccurrencesMap([1, '1', 1])], [[1, 2], ['1', 1]]);
check('object merges 1 and "1"', countOccurrencesLoop([1, '1', 1]), { 1: 3 });

// Dangerous key test
check('"constructor" key safe (null proto)', plain(countOccurrences(['constructor', 'constructor'])), { constructor: 2 });

check('countBy length', countBy(['one', 'two', 'three'], (s) => s.length), { 3: 2, 5: 1 });
check('charCount', charCount('hello'), { h: 1, e: 1, l: 2, o: 1 });
check('wordCount', wordCount('The cat and the hat. THE end!'), { the: 3, cat: 1, and: 1, hat: 1, end: 1 });
check('mostFrequent', mostFrequent(letters), { value: 'a', count: 3 });
check('mostFrequent empty', mostFrequent([]), null);

const sortedByCount = Object.entries(countOccurrencesLoop(['x', 'y', 'y', 'z', 'z', 'z'])).sort((a, b) => b[1] - a[1]);
check('sorted by count', sortedByCount, [['z', 3], ['y', 2], ['x', 1]]);
