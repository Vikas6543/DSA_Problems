/**
 * ==========================================================================
 * Arrays | Q03: Remove Duplicates from an Array
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array, return a new array with duplicates removed, keeping the
 *    FIRST occurrence of each value and preserving the original order.
 *
 *    Examples:
 *      [1, 2, 2, 3, 1, 4]          -> [1, 2, 3, 4]
 *      ["a", "b", "a", "c"]        -> ["a", "b", "c"]
 *      [1, "1", 1]                 -> [1, "1"]   (number 1 and string "1" differ)
 *
 *    Variation: array of objects, unique by a key:
 *      [{id:1,n:"A"},{id:2,n:"B"},{id:1,n:"C"}] by "id" -> [{id:1,n:"A"},{id:2,n:"B"}]
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "keep each value once". ASK:
 *        * Must order be preserved? (usually yes)
 *        * New array or in-place? (usually new array)
 *        * Is 1 the same as "1"? Is NaN equal to NaN?
 *        * Objects: by reference or by some key?
 *    - Identifying the expected output: a new array, same order, unique values.
 *    - Thinking about a solution: for each element, "have I seen it before?"
 *      The whole problem is about making that check fast:
 *        nested loop / indexOf -> O(n) check  -> O(n^2) total
 *        Set / Map / object    -> O(1) check  -> O(n) total
 *    - Edge cases to consider: empty array, all duplicates, no duplicates,
 *      mixed types (1 vs "1"), NaN, objects (reference equality), sparse arrays.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (nested loop)
// ==========================================================================
/*
 * Logic: For each element of the input, scan the result built so far. If
 * it's not there, push it.
 *
 * Code explanation:
 *   - outer loop over arr
 *   - inner loop over result, set `found` flag
 *   - push if not found
 *
 * Dry run on [1, 2, 2, 3, 1]:
 *   | x | result before | found? | result after |
 *   |---|---------------|--------|--------------|
 *   | 1 | []            | no     | [1]          |
 *   | 2 | [1]           | no     | [1,2]        |
 *   | 2 | [1,2]         | yes    | [1,2]        |
 *   | 3 | [1,2]         | no     | [1,2,3]      |
 *   | 1 | [1,2,3]       | yes    | [1,2,3]      |
 *
 * Time complexity: O(n^2) — for every element we may scan all previous
 *   ones; double the array -> ~4x the work.
 * Space complexity: O(n) for the result.
 */
function removeDuplicatesBrute(arr) {
  const result = [];
  for (let i = 0; i < arr.length; i++) {
    let found = false;
    for (let j = 0; j < result.length; j++) {
      if (result[j] === arr[i]) {
        found = true;
        break;
      }
    }
    if (!found) result.push(arr[i]);
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Set)
// ==========================================================================
/*
 * Why improve: the "seen before?" check costs O(n) in the brute force. A Set
 * answers it in O(1) on average (hash table).
 *
 * Logic: new Set(arr) keeps only unique values AND remembers insertion order.
 * Spread it back into an array.
 *
 * Set uses "SameValueZero" equality: like === but NaN equals NaN.
 * So [NaN, NaN] -> [NaN] (indexOf-based solutions can't do this).
 *
 * Dry run on [1, 2, 2, 3, 1]:
 *   Set adds 1 -> {1}, 2 -> {1,2}, 2 ignored, 3 -> {1,2,3}, 1 ignored
 *   [...set] -> [1, 2, 3]
 *
 * Time complexity: O(n) — each insert is O(1) average.
 * Space complexity: O(n) — the Set.
 *
 * WHY it works: a Set is a hash-based collection that by definition cannot
 * hold the same value twice, and iteration order = insertion order.
 */
function removeDuplicatesOptimized(arr) {
  return [...new Set(arr)];
}

// Same idea written explicitly (useful if the interviewer says "no one-liners"):
function removeDuplicatesSetLoop(arr) {
  const seen = new Set();
  const result = [];
  for (const x of arr) {
    if (!seen.has(x)) {
      seen.add(x);
      result.push(x);
    }
  }
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) filter + indexOf — keep an element only if its first index is the
 *     current index.
 *     Pros: classic one-liner, readable.
 *     Cons: O(n^2) (indexOf is a linear scan). indexOf uses ===, so NaN is
 *       never found -> ALL NaNs get dropped (indexOf(NaN) === -1 !== i).
 */
function removeDuplicatesFilter(arr) {
  return arr.filter((x, i) => arr.indexOf(x) === i);
}

/*
 * (b) includes + reduce.
 *     Pros: handles NaN (includes uses SameValueZero).
 *     Cons: still O(n^2).
 */
function removeDuplicatesReduce(arr) {
  return arr.reduce((acc, x) => (acc.includes(x) ? acc : [...acc, x]), []);
}

/*
 * (c) Plain object as a map — the pre-ES6 way.
 *     Pros: O(n).
 *     Cons: object keys are STRINGS, so 1 and "1" collide! Fix: key by
 *       `typeof x + x`. Still breaks for objects ("object[object Object]").
 */
function removeDuplicatesObject(arr) {
  const seen = {};
  const result = [];
  for (const x of arr) {
    const key = typeof x + ":" + x;
    if (!seen[key]) {
      seen[key] = true;
      result.push(x);
    }
  }
  return result;
}

/*
 * (d) Array of objects — unique by a key (VERY common in real React code,
 *     e.g. merging API pages that overlap).
 *     new Set(objects) does NOT work: two different objects with the same id
 *     are different references.
 *
 *     Keep FIRST occurrence: Set of seen keys + filter.
 */
function uniqueByKey(arr, key) {
  const seen = new Set();
  return arr.filter((item) => {
    const k = item[key];
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/*
 *     Keep LAST occurrence: Map key -> item (later sets overwrite).
 *     Note: Map keeps the position of the FIRST insertion of each key,
 *     but the value is the latest one.
 */
function uniqueByKeyKeepLast(arr, key) {
  const map = new Map();
  for (const item of arr) map.set(item[key], item);
  return [...map.values()];
}

/*
 * (e) Sorted input, in place (LeetCode 26 style): two pointers, return the
 *     new length. Only valid when the array is sorted.
 */
function removeDuplicatesSortedInPlace(nums) {
  if (nums.length === 0) return 0;
  let write = 1;
  for (let read = 1; read < nums.length; read++) {
    if (nums[read] !== nums[write - 1]) {
      nums[write] = nums[read];
      write++;
    }
  }
  nums.length = write; // trim the tail so the array itself is clean
  return write;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Say "[...new Set(arr)]" first — it's the idiomatic answer. Then expect
 *   "do it without Set" -> write the nested loop or filter+indexOf and state
 *   O(n^2). If they ask about objects, write uniqueByKey with a Set of keys.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Why doesn't new Set() remove duplicate objects?
 *     A: Set compares objects by reference. {id:1} !== {id:1}.
 * Q2: Return only the values that appear EXACTLY once?
 *     A: Count with a Map, then filter count === 1.
 * Q3: Remove duplicates in place in a sorted array with O(1) extra space?
 *     A: Two pointers (removeDuplicatesSortedInPlace).
 * Q4: Deep-equal objects (no single key)?
 *     A: Use a stable key like JSON.stringify(item) (only if key order is
 *        consistent) or a custom hash.
 * Q5: What's the difference between filter+indexOf and Set with NaN?
 *     A: indexOf can't find NaN (NaN !== NaN) so all NaNs disappear;
 *        Set uses SameValueZero and keeps one NaN.
 * Q6: Is order guaranteed with Set?
 *     A: Yes, Set iterates in insertion order (spec-guaranteed).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using a plain object without the type prefix: 1 and "1" become the
 *    same key "1".
 * 2. Expecting new Set([{id:1},{id:1}]) to have size 1 — it has size 2.
 * 3. Removing items with splice while looping forward — indexes shift and
 *    elements get skipped:
 *      for (let i=0;i<a.length;i++) if (dup) a.splice(i,1); // skips next item
 * 4. Sorting first to remove duplicates when order must be preserved.
 * 5. Using Array.from(new Set(arr)).sort() — sort without comparator on
 *    numbers sorts as strings.
 * 6. Thinking filter+indexOf is O(n) — it's O(n^2).
 */

// ==========================================================================
// 7. RUN & TEST   (node 03-remove-duplicates-from-array.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const approaches = {
  removeDuplicatesBrute,
  removeDuplicatesOptimized,
  removeDuplicatesSetLoop,
  removeDuplicatesFilter,
  removeDuplicatesReduce,
  removeDuplicatesObject,
};

const cases = [
  [[1, 2, 2, 3, 1, 4], [1, 2, 3, 4]],
  [["a", "b", "a", "c"], ["a", "b", "c"]],
  [[1, "1", 1], [1, "1"]],
  [[], []],
  [[7, 7, 7], [7]],
  [[1, 2, 3], [1, 2, 3]],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}(${JSON.stringify(input)})`, fn(input), expected);
  }
}

// NaN behaviour difference
console.log("INFO - Set with [NaN, NaN]:", removeDuplicatesOptimized([NaN, NaN]));
console.log("INFO - filter+indexOf with [NaN, NaN]:", removeDuplicatesFilter([NaN, NaN]), "(all NaN dropped!)");

const users = [
  { id: 1, n: "A" },
  { id: 2, n: "B" },
  { id: 1, n: "C" },
];
check("uniqueByKey keep first", uniqueByKey(users, "id"), [{ id: 1, n: "A" }, { id: 2, n: "B" }]);
check("uniqueByKeyKeepLast", uniqueByKeyKeepLast(users, "id"), [{ id: 1, n: "C" }, { id: 2, n: "B" }]);
check("new Set on objects does NOT dedupe", new Set([{ id: 1 }, { id: 1 }]).size, 2);

const sorted = [0, 0, 1, 1, 1, 2, 3, 3];
const len = removeDuplicatesSortedInPlace(sorted);
check("sorted in place length", len, 4);
check("sorted in place array", sorted, [0, 1, 2, 3]);
