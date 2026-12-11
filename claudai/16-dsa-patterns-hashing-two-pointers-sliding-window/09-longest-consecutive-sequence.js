/**
 * ==========================================================================
 * DSA Patterns (Hashing / Set) | Q09: Longest Consecutive Sequence
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an UNSORTED array of integers, return the length of the longest
 *    run of consecutive values (x, x+1, x+2, ...). The values don't need to
 *    be next to each other in the array. Must run in O(n) time.
 *
 *    Examples:
 *      [100, 4, 200, 1, 3, 2]            -> 4   (1, 2, 3, 4)
 *      [0, 3, 7, 2, 5, 8, 4, 6, 0, 1]    -> 9   (0..8)
 *      [1, 0, 1, 2]                      -> 3   (duplicates don't count twice)
 *      []                                -> 0
 *
 *    Constraints: 0 <= n <= 10^5, values in [-10^9, 10^9].
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE THE PATTERN (Hash Set for O(1) "does X exist?"):
 *      Signals in the problem statement:
 *        - Input is UNSORTED, but the obvious solution is "sort it" — and the
 *          question says "O(n)" or "faster than sorting".
 *        - You repeatedly ask "is value v present?" or "is v+1 / v-1
 *          present?". Each such question is O(1) with a Set.
 *        - Order in the array doesn't matter, only the VALUES do.
 *      Trick to keep it O(n): only START counting from a value that is the
 *      beginning of a run (v - 1 is NOT in the set).
 *
 *    - Understanding the question: Consecutive VALUES, not consecutive
 *      positions. Do duplicates count? (No.) Negative numbers? (Yes.)
 *    - Identifying the expected output: a number (length), not the sequence.
 *    - Thinking about a solution: For each number, count upward using
 *      array.includes -> O(n^3)/O(n^2). Sort + scan -> O(n log n). Set +
 *      "start only at run beginnings" -> O(n).
 *    - Edge cases: empty array, duplicates, negatives, single element,
 *      all the same value, huge gaps.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE
// ==========================================================================
/*
 * Logic: for every number x, keep checking whether x+1, x+2, ... exist in the
 * array using includes(), and count how far we get.
 *
 * Dry run: [100, 4, 200, 1, 3, 2]
 *   x=100: 101? no -> 1      x=4: 5? no -> 1
 *   x=1:   2 yes, 3 yes, 4 yes, 5 no -> 4      (best 4)
 *   x=3:   4 yes, 5 no -> 2 ...                -> 4
 *
 * Time: O(n^3) worst case — n starts, a run of up to n, and each includes()
 *       is O(n). (e.g. [1..n] shuffled.) Space: O(1).
 */
function longestConsecutiveBrute(nums) {
  let best = 0;
  for (const x of nums) {
    let current = x;
    let length = 1;
    while (nums.includes(current + 1)) {
      current++;
      length++;
    }
    best = Math.max(best, length);
  }
  return best;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Set + start only at sequence beginnings)
// ==========================================================================
/*
 * Why improve: includes() is O(n), and we re-walk the same run from every
 * member of it (from 1, from 2, from 3...).
 *
 * Logic:
 *   1. Put all numbers into a Set (removes duplicates, O(1) lookups).
 *   2. For each value v in the set:
 *        - If v - 1 is in the set, SKIP: v is in the middle of a run that
 *          will be counted from its real start.
 *        - Otherwise v starts a run: count v+1, v+2, ... while present.
 *   3. Track the longest run.
 *
 * WHY it's O(n) even with a while inside a for: each value is walked over
 * by the inner while AT MOST ONCE in total (only from its run's start).
 * So outer loop n + all inner steps n = 2n.
 *
 * Dry run: set {100, 4, 200, 1, 3, 2}
 *   | v   | v-1 in set? | action                    | len | best |
 *   | 100 | 99 no       | count: 101? no            |  1  |  1   |
 *   | 4   | 3 yes       | skip                      |     |  1   |
 *   | 200 | 199 no      | count: 201? no            |  1  |  1   |
 *   | 1   | 0 no        | count: 2,3,4 yes, 5 no    |  4  |  4   |
 *   | 3   | 2 yes       | skip                      |     |  4   |
 *   | 2   | 1 yes       | skip                      |     |  4   |
 *
 * Time: O(n) average (Set operations are O(1) on average).
 * Space: O(n) for the Set.
 */
function longestConsecutiveSet(nums) {
  const set = new Set(nums);
  let best = 0;

  for (const v of set) {
    if (set.has(v - 1)) continue; // not the start of a run

    let length = 1;
    while (set.has(v + length)) length++;
    best = Math.max(best, length);
  }
  return best;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Sort + linear scan — O(n log n) time, O(1)-ish extra space (or O(n)
 *     if we copy to avoid mutating). Skip duplicates, reset on gaps.
 *     Pros: simple, no hashing, low memory. Cons: violates "O(n)".
 *     Often the honest first answer — then improve.
 */
function longestConsecutiveSort(nums) {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  let best = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1]) continue; // duplicate: ignore
    if (sorted[i] === sorted[i - 1] + 1) current++;
    else current = 1;
    best = Math.max(best, current);
  }
  return best;
}

/*
 * (b) Map of "run boundaries" (union-like) — O(n). When v arrives, look up
 *     the length of the run ending at v-1 (left) and starting at v+1
 *     (right); the new run length is left + right + 1; update only the two
 *     END points of the merged run.
 *     Pros: works ONLINE (numbers arriving one by one, e.g. a stream).
 *     Cons: tricky to get right; harder to explain.
 */
function longestConsecutiveMap(nums) {
  const runLength = new Map(); // boundary value -> length of its run
  let best = 0;
  for (const v of nums) {
    if (runLength.has(v)) continue; // duplicate
    const left = runLength.get(v - 1) || 0;
    const right = runLength.get(v + 1) || 0;
    const total = left + right + 1;
    runLength.set(v, total);
    runLength.set(v - left, total); // left end of merged run
    runLength.set(v + right, total); // right end of merged run
    best = Math.max(best, total);
  }
  return best;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Mention sort + scan (O(n log n)) as the baseline, then write the Set
 *   version and EXPLAIN the "only start at v where v-1 is missing" trick —
 *   that's what makes it O(n), and it is exactly what's being tested.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Return the sequence itself? -> Remember the best start value; build
 *     [start, start+1, ...] (see below).
 * Q2. Numbers arrive as a stream, report the longest after each one? ->
 *     Boundary Map (approach 3b) or Union-Find.
 * Q3. Why iterate over the SET and not the array? -> With many duplicates
 *     (e.g. [1,1,1,...,2,3]) iterating the array could re-walk the same run
 *     from the same start many times -> O(n^2).
 * Q4. Is the Set solution really O(n)? -> Average case, yes (hashing).
 *     Worst case hashing could degrade, but in interviews O(n) is accepted.
 * Q5. Longest consecutive sequence in a binary tree (parent -> child)? ->
 *     Different problem: DFS carrying the current length.
 */
function longestConsecutiveRun(nums) {
  const set = new Set(nums);
  let bestStart = null;
  let best = 0;
  for (const v of set) {
    if (set.has(v - 1)) continue;
    let len = 1;
    while (set.has(v + len)) len++;
    if (len > best) {
      best = len;
      bestStart = v;
    }
  }
  return Array.from({ length: best }, (_, i) => bestStart + i);
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting the `v - 1` check — the code is correct but becomes O(n^2)
 *    on input like [1, 2, 3, ..., n] (every number walks to the end).
 * 2. Not handling duplicates in the sort version: [1, 2, 2, 3] must be 3,
 *    but resetting on "not +1" gives 2.
 * 3. Default `.sort()` sorts as strings: [10, 9, 1].sort() -> [1, 10, 9].
 * 4. Returning 1 for an empty array (best initialised to 1).
 * 5. Thinking "consecutive" means adjacent in the array (that's a different,
 *    sliding-window problem).
 * 6. Using an object {} as a set with negative numbers is OK, but keys
 *    become strings — `obj[v - 1]` still works; a Set is cleaner.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const approaches = {
  brute: longestConsecutiveBrute,
  set: longestConsecutiveSet,
  sort: longestConsecutiveSort,
  boundaryMap: longestConsecutiveMap,
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: classic`, fn([100, 4, 200, 1, 3, 2]), 4);
  check(`${name}: 0..8`, fn([0, 3, 7, 2, 5, 8, 4, 6, 0, 1]), 9);
  check(`${name}: duplicates`, fn([1, 0, 1, 2]), 3);
  check(`${name}: empty`, fn([]), 0);
  check(`${name}: single`, fn([42]), 1);
  check(`${name}: negatives`, fn([-3, -1, -2, 5, 6]), 3);
  check(`${name}: dup in middle`, fn([1, 2, 2, 3]), 3);
}

console.log('\n--- follow-ups ---');
check('return the run', longestConsecutiveRun([100, 4, 200, 1, 3, 2]), [1, 2, 3, 4]);

// Performance sanity check: 100k shuffled consecutive numbers, Set version.
const big = Array.from({ length: 100000 }, (_, i) => i);
for (let i = big.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [big[i], big[j]] = [big[j], big[i]];
}
const t0 = Date.now();
check('100k shuffled (Set)', longestConsecutiveSet(big), 100000);
console.log(`   Set version took ${Date.now() - t0} ms`);
