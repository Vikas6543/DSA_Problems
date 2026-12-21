/**
 * ==========================================================================
 * DSA Patterns (Hash Map Counting + Bucket Sort) | Q11: Top K Frequent Elements
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an integer array nums and an integer k, return the k most
 *    frequent elements. You may return the answer in any order.
 *
 *    Examples:
 *      topKFrequent([1, 1, 1, 2, 2, 3], 2)   -> [1, 2]
 *      topKFrequent([1], 1)                  -> [1]
 *      topKFrequent([4, 4, 5, 5, 5, 6], 1)   -> [5]
 *
 *    Constraints: 1 <= n <= 10^5, -10^4 <= nums[i] <= 10^4,
 *    1 <= k <= number of distinct elements. The answer is guaranteed to be
 *    unique (no ties at the k-th position).
 *    Follow-up from the interviewer: "Can you do better than O(n log n)?"
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE THE PATTERN (Count with a Map, then select by count):
 *      Signals in the problem statement:
 *        - "most frequent", "least frequent", "how many times", "occurrences"
 *          -> you need a FREQUENCY MAP (value -> count). That's always step 1.
 *        - "top k", "k largest", "k closest", "k most ..." -> after counting
 *          you must SELECT k items by some score. Options: sort, heap, or
 *          (when the score is a small bounded integer) bucket sort.
 *        - "better than O(n log n)" -> the interviewer wants bucket sort (or
 *          quickselect). Hint: a count can never exceed n, so counts are
 *          small integers in [1..n] — perfect for using them as array indexes.
 *
 *    - Understanding the question: Any order allowed? What about ties at
 *      position k (here: guaranteed not to happen; ask anyway)? Can k equal
 *      the number of distinct values? Negative numbers allowed (yes)?
 *    - Identifying the expected output: an array of k VALUES (not counts).
 *    - Thinking about a solution: count with a Map (O(n)). Then the simplest
 *      selection is sort entries by count desc and take k (O(m log m), m =
 *      distinct values). Improve with bucket sort (O(n)) or a min-heap of
 *      size k (O(m log k)).
 *    - Edge cases: single element, k equals the number of distinct values,
 *      all elements the same, negative numbers, all elements distinct.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (count with Map, then sort by count)
// ==========================================================================
/*
 * Logic in simple English:
 *   1. Walk the array once and count each value in a Map.
 *   2. Turn the Map into [value, count] pairs.
 *   3. Sort the pairs by count, biggest first.
 *   4. Take the first k values.
 *
 * Code explanation:
 *   - freq.set(x, (freq.get(x) || 0) + 1) is the standard counting idiom.
 *   - [...freq.entries()] gives an array of [value, count].
 *   - sort((a, b) => b[1] - a[1]) sorts by count descending.
 *   - slice(0, k).map(([v]) => v) keeps only the values.
 *
 * Dry run: [1, 1, 1, 2, 2, 3], k = 2
 *   | step            | state                              |
 *   | count           | Map {1 -> 3, 2 -> 2, 3 -> 1}       |
 *   | entries         | [[1,3], [2,2], [3,1]]              |
 *   | sort by count   | [[1,3], [2,2], [3,1]]              |
 *   | take 2 values   | [1, 2]                             |
 *
 * Time: O(n + m log m) — counting is one pass (if the array doubles, the
 *   counting work doubles), sorting m distinct values costs m log m. In the
 *   worst case (all distinct) m = n, so O(n log n).
 * Space: O(m) — the Map and the entries array.
 *
 * Honestly this is a fine first answer; the "brute" part is only the sort.
 */
function topKFrequentSort(nums, k) {
  const freq = new Map();
  for (const x of nums) freq.set(x, (freq.get(x) || 0) + 1);

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, k)
    .map(([value]) => value);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (count with Map, then BUCKET SORT by count)
// ==========================================================================
/*
 * Why approach 1 can be improved:
 *   Sorting compares counts against each other — O(m log m). But a count is
 *   an integer between 1 and n. When the "key" is a small bounded integer,
 *   we can put items straight into buckets indexed by that key — no
 *   comparisons, so no log factor.
 *
 * Optimized logic:
 *   1. Count with a Map (same as before).
 *   2. Create buckets: an array of length n + 1 where buckets[c] is a list of
 *      values that appear exactly c times.
 *   3. Walk buckets from the highest count (n) down to 1, collecting values
 *      until we have k.
 *
 * Dry run: [1, 1, 1, 2, 2, 3], k = 2   (n = 6)
 *   freq    = {1 -> 3, 2 -> 2, 3 -> 1}
 *   buckets = [ [], [3], [2], [1], [], [], [] ]
 *              idx: 0   1    2    3   4   5   6
 *   | c (from 6 down) | bucket | result |
 *   |   6, 5, 4       | []     | []     |
 *   |   3             | [1]    | [1]    |
 *   |   2             | [2]    | [1, 2] | -> length k, stop
 *
 * Time: O(n) — counting is O(n), filling buckets is O(m), and the scan
 *   from n down to 1 is O(n). Double the input -> double the work.
 * Space: O(n) — the buckets array has n + 1 slots plus the Map.
 *
 * WHY the optimization works: we replaced a comparison sort with a
 * counting/bucket sort. That's only possible because the sort key (the
 * frequency) is bounded by n. Recognise this trick whenever you sort by a
 * count, an age, a score in a small range, etc.
 */
function topKFrequentBucket(nums, k) {
  const freq = new Map();
  for (const x of nums) freq.set(x, (freq.get(x) || 0) + 1);

  // Array.from with a factory — each bucket is its OWN array.
  const buckets = Array.from({ length: nums.length + 1 }, () => []);
  for (const [value, count] of freq) buckets[count].push(value);

  const result = [];
  for (let c = buckets.length - 1; c >= 1 && result.length < k; c--) {
    for (const value of buckets[c]) {
      result.push(value);
      if (result.length === k) break;
    }
  }
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) MIN-HEAP of size k — O(m log k) time, O(m + k) space.
 *     Keep a heap of the k best [value, count] pairs seen so far, ordered so
 *     the SMALLEST count is on top. For each new pair: push it; if size > k,
 *     pop the smallest. At the end, the heap holds the top k.
 *     Pros: great when k is much smaller than m, and it works on a STREAM
 *     (you never need all data at once). Cons: JS has no built-in heap, so
 *     you must write one (~30 lines) — interviewers often accept "I'd use a
 *     min-heap" and then let you code bucket sort.
 */
class MinHeap {
  constructor(compare) {
    this.data = [];
    this.compare = compare; // returns < 0 if a should be above b
  }
  size() {
    return this.data.length;
  }
  push(item) {
    this.data.push(item);
    let i = this.data.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.compare(this.data[i], this.data[parent]) >= 0) break;
      [this.data[i], this.data[parent]] = [this.data[parent], this.data[i]];
      i = parent;
    }
  }
  pop() {
    const top = this.data[0];
    const last = this.data.pop();
    if (this.data.length > 0) {
      this.data[0] = last;
      let i = 0;
      const n = this.data.length;
      while (true) {
        const l = 2 * i + 1;
        const r = 2 * i + 2;
        let smallest = i;
        if (l < n && this.compare(this.data[l], this.data[smallest]) < 0) smallest = l;
        if (r < n && this.compare(this.data[r], this.data[smallest]) < 0) smallest = r;
        if (smallest === i) break;
        [this.data[i], this.data[smallest]] = [this.data[smallest], this.data[i]];
        i = smallest;
      }
    }
    return top;
  }
}

function topKFrequentHeap(nums, k) {
  const freq = new Map();
  for (const x of nums) freq.set(x, (freq.get(x) || 0) + 1);

  const heap = new MinHeap((a, b) => a[1] - b[1]); // smallest count on top
  for (const entry of freq) {
    heap.push(entry);
    if (heap.size() > k) heap.pop(); // drop the least frequent
  }
  const result = [];
  while (heap.size()) result.push(heap.pop()[0]);
  return result.reverse(); // most frequent first (optional)
}

/*
 * (b) reduce for counting + sort — same complexity as Approach 1, just a
 *     more "functional" style. Pros: compact. Cons: a plain object turns
 *     number keys into STRINGS, so you must convert back with Number().
 */
function topKFrequentReduce(nums, k) {
  const freq = nums.reduce((acc, x) => {
    acc[x] = (acc[x] || 0) + 1;
    return acc;
  }, {});
  return Object.keys(freq)
    .sort((a, b) => freq[b] - freq[a])
    .slice(0, k)
    .map(Number);
}

/*
 * (c) Quickselect on the distinct values by count — O(m) AVERAGE, O(m^2)
 *     worst case. Pros: best average time without extra n-sized array.
 *     Cons: tricky to code bug-free under pressure; mention it, rarely code it.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Start by saying "count with a Map, then sort — O(n log n)". When asked
 *   for better, code BUCKET SORT (O(n), simple, no extra data structure).
 *   Mention the min-heap as the answer for streams or when k << m.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Top k frequent WORDS, ties broken alphabetically (LeetCode 692)?
 *     -> Count, then sort with (a, b) => countB - countA || a.localeCompare(b).
 * Q2. Data arrives as a STREAM and you must answer at any time?
 *     -> Keep the frequency Map updated; use a size-k min-heap (or recompute
 *        with buckets on demand).
 * Q3. Return elements sorted by frequency (all of them)? -> Bucket sort and
 *     flatten from high to low (LeetCode 451 "Sort Characters by Frequency").
 * Q4. What if ties at position k are possible? -> Clarify: return any, or
 *     all tied, or break ties by value. Bucket sort handles "any" naturally.
 * Q5. Why is bucket array size n + 1? -> Max possible count is n (all equal),
 *     and index = count, so we need indexes 0..n.
 * Q6. K most frequent in a huge file that doesn't fit memory? -> Hash-partition
 *     the data into chunks, count each chunk, keep a global min-heap of size k.
 */
function topKFrequentWords(words, k) {
  const freq = new Map();
  for (const w of words) freq.set(w, (freq.get(w) || 0) + 1);
  return [...freq.keys()]
    .sort((a, b) => freq.get(b) - freq.get(a) || a.localeCompare(b))
    .slice(0, k);
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Returning COUNTS instead of VALUES (e.g. returning [3, 2] for the
 *    first example).
 * 2. Creating buckets with new Array(n + 1).fill([]) — every slot is the
 *    SAME array, so every push goes into all buckets:
 *        const buckets = new Array(5).fill([]); buckets[1].push(9);
 *        // buckets -> [[9],[9],[9],[9],[9]]   WRONG
 *    Use Array.from({ length: n + 1 }, () => []).
 * 3. Using a plain object and forgetting keys are strings -> returns
 *    ["1", "2"] instead of [1, 2].
 * 4. Sorting ascending by mistake: (a, b) => a[1] - b[1] gives the LEAST
 *    frequent.
 * 5. Bucket array of size n instead of n + 1 -> an array where all values are
 *    equal (count n) writes to buckets[n], which is out of range (undefined.push
 *    throws).
 * 6. Using a MAX-heap of all m items and popping k times — works, but is
 *    O(m log m); the point of the heap is a MIN-heap capped at size k.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

// Order of the answer doesn't matter, so compare sorted copies.
const sorted = (arr) => [...arr].sort((a, b) => a - b);

const approaches = {
  sort: topKFrequentSort,
  bucket: topKFrequentBucket,
  heap: topKFrequentHeap,
  reduce: topKFrequentReduce,
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: [1,1,1,2,2,3] k=2`, sorted(fn([1, 1, 1, 2, 2, 3], 2)), [1, 2]);
  check(`${name}: single`, sorted(fn([1], 1)), [1]);
  check(`${name}: [4,4,5,5,5,6] k=1`, sorted(fn([4, 4, 5, 5, 5, 6], 1)), [5]);
  check(`${name}: all same`, sorted(fn([7, 7, 7, 7], 1)), [7]);
  check(`${name}: negatives`, sorted(fn([-1, -1, -2, -2, -2, 3], 2)), [-2, -1]);
  check(`${name}: k = distinct count`, sorted(fn([1, 2, 2, 3, 3, 3], 3)), [1, 2, 3]);
}

console.log('\n--- follow-ups ---');
check(
  'top k words with alphabetical ties',
  topKFrequentWords(['i', 'love', 'leetcode', 'i', 'love', 'coding'], 2),
  ['i', 'love']
);
const badBuckets = new Array(3).fill([]);
badBuckets[1].push(9);
check('fill([]) shares one array (the mistake)', badBuckets, [[9], [9], [9]]);
