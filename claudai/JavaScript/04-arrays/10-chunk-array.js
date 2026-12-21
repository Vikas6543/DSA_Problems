/**
 * ==========================================================================
 * Arrays | Q10: Chunk an Array
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write chunk(arr, size) that splits an array into groups of `size`.
 *    The last group may be smaller. (Like lodash _.chunk.)
 *
 *    Examples:
 *      chunk([1, 2, 3, 4, 5], 2)  -> [[1, 2], [3, 4], [5]]
 *      chunk([1, 2, 3, 4], 4)     -> [[1, 2, 3, 4]]
 *      chunk([1, 2, 3], 5)        -> [[1, 2, 3]]
 *      chunk([], 3)               -> []
 *
 *    Real-world use: pagination, grid rows in React, batching API requests
 *    (send 100 ids at a time), rendering cards 3 per row.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: ASK: what if size <= 0 or not an integer?
 *      (lodash returns []). Should the input be mutated? (no)
 *    - Identifying the expected output: array of arrays; every chunk has
 *      `size` items except possibly the last.
 *    - Thinking about a solution: walk the array, keep a "current" bucket;
 *      when it's full, push it and start a new one. Or jump by `size` and
 *      slice. Number of chunks = Math.ceil(n / size).
 *    - Edge cases to consider: empty array, size > length, size = 1,
 *      size = length, size 0 / negative / NaN / decimal, last chunk smaller.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (build a bucket element by element)
// ==========================================================================
/*
 * Logic: keep a `current` array. Push each element into it. When it reaches
 * `size`, push it into the result and start a fresh bucket. At the end, if
 * the bucket isn't empty, push it too.
 *
 * Dry run on [1, 2, 3, 4, 5], size 2:
 *   | x | current | result              |
 *   |---|---------|---------------------|
 *   | 1 | [1]     | []                  |
 *   | 2 | []      | [[1,2]]             |  (full -> flushed)
 *   | 3 | [3]     | [[1,2]]             |
 *   | 4 | []      | [[1,2],[3,4]]       |
 *   | 5 | [5]     | [[1,2],[3,4]]       |
 *   end: flush [5] -> [[1,2],[3,4],[5]]
 *
 * Time complexity: O(n) — each element is pushed once.
 * Space complexity: O(n) — the output holds every element.
 * (It's called "brute" only because it's the most step-by-step version;
 *  it's already linear.)
 */
function chunkBrute(arr, size) {
  if (!Number.isInteger(size) || size <= 0) return [];
  const result = [];
  let current = [];
  for (const x of arr) {
    current.push(x);
    if (current.length === size) {
      result.push(current);
      current = [];
    }
  }
  if (current.length > 0) result.push(current);
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (step by size + slice)
// ==========================================================================
/*
 * Why improve: same Big O, but clearer intent and fewer operations — one
 * slice per chunk instead of one push per element, and no "forgot to flush
 * the last bucket" bug.
 *
 * Logic: i = 0, size, 2*size, ... ; each chunk is arr.slice(i, i + size).
 * slice never goes past the end, so the last chunk is naturally smaller.
 *
 * Dry run on [1, 2, 3, 4, 5], size 2:
 *   i=0 -> slice(0,2) = [1,2]
 *   i=2 -> slice(2,4) = [3,4]
 *   i=4 -> slice(4,6) = [5]
 *   i=6 -> stop
 *
 * Time complexity: O(n) — every element is copied once.
 * Space complexity: O(n) — output.
 *
 * WHY it works: chunk k starts at index k*size; slice handles the bounds.
 */
function chunkOptimized(arr, size) {
  if (!Number.isInteger(size) || size <= 0) return [];
  const result = [];
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size));
  }
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Array.from with length = Math.ceil(n / size).
 *     Pros: declarative one-liner, no mutation.
 *     Cons: needs the Math.ceil insight; slightly less obvious to readers.
 */
function chunkArrayFrom(arr, size) {
  if (!Number.isInteger(size) || size <= 0) return [];
  return Array.from({ length: Math.ceil(arr.length / size) }, (_, k) =>
    arr.slice(k * size, k * size + size)
  );
}

/*
 * (b) reduce — put element i into bucket Math.floor(i / size).
 *     Pros: functional style. Cons: harder to read than a simple loop.
 */
function chunkReduce(arr, size) {
  if (!Number.isInteger(size) || size <= 0) return [];
  return arr.reduce((acc, x, i) => {
    const bucket = Math.floor(i / size);
    if (!acc[bucket]) acc[bucket] = [];
    acc[bucket].push(x);
    return acc;
  }, []);
}

/*
 * (c) splice on a copy — splice(0, size) removes and returns the first chunk.
 *     Pros: short. Cons: splice from the FRONT shifts all remaining
 *     elements each time -> O(n^2 / size). Also mutates (hence the copy).
 */
function chunkSplice(arr, size) {
  if (!Number.isInteger(size) || size <= 0) return [];
  const copy = [...arr];
  const result = [];
  while (copy.length) result.push(copy.splice(0, size));
  return result;
}

/*
 * (d) Recursion.
 *     Pros: elegant. Cons: n/size stack frames — can overflow for big arrays.
 */
function chunkRecursive(arr, size) {
  if (!Number.isInteger(size) || size <= 0) return [];
  if (arr.length === 0) return [];
  return [arr.slice(0, size), ...chunkRecursive(arr.slice(size), size)];
}

/*
 * (e) Generator — lazy chunks, perfect for batching huge lists (e.g. send
 *     API requests 50 at a time without building all chunks up front).
 */
function* chunkGenerator(arr, size) {
  if (!Number.isInteger(size) || size <= 0) return;
  for (let i = 0; i < arr.length; i += size) yield arr.slice(i, i + size);
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   The for loop with `i += size` and slice (Approach 2). It's short, O(n),
 *   and has no flushing bugs. Validate `size` first. Mention the generator
 *   if the interviewer talks about batching or huge data.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: What should chunk(arr, 0) return?
 *     A: [] (lodash behaviour). Without a guard, `i += 0` loops forever!
 * Q2: Split into N groups (not groups of size N)?
 *     A: size = Math.ceil(arr.length / N), then chunk.
 * Q3: Chunk a string?
 *     A: Same loop with str.slice, or str.match(/.{1,3}/g).
 * Q4: Batch API calls 5 at a time and wait for each batch?
 *     A: for (const batch of chunkGenerator(ids, 5)) await Promise.all(batch.map(fetchOne));
 * Q5: Render a grid of products 3 per row in React?
 *     A: chunk(products, 3).map(row => <Row>{row.map(...)}</Row>).
 * Q6: Do chunks share references with the input?
 *     A: The arrays are new, but object elements are the same references
 *        (shallow copy).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. No guard for size <= 0 -> infinite loop with `i += size`.
 * 2. Forgetting to push the last partial bucket in the push-based version.
 * 3. Using splice on the original array -> caller's data is destroyed.
 * 4. Off-by-one: slice(i, i + size - 1) (slice's end is EXCLUSIVE).
 * 5. Math.floor instead of Math.ceil for the number of chunks -> drops the
 *    last partial chunk.
 * 6. Decimal sizes (2.5) -> weird chunk lengths; validate with
 *    Number.isInteger (or Math.floor it, like lodash).
 */

// ==========================================================================
// 7. RUN & TEST   (node 10-chunk-array.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const approaches = {
  chunkBrute,
  chunkOptimized,
  chunkArrayFrom,
  chunkReduce,
  chunkSplice,
  chunkRecursive,
  chunkGenerator: (arr, size) => [...chunkGenerator(arr, size)],
};

const cases = [
  [[1, 2, 3, 4, 5], 2, [[1, 2], [3, 4], [5]]],
  [[1, 2, 3, 4], 4, [[1, 2, 3, 4]]],
  [[1, 2, 3], 5, [[1, 2, 3]]],
  [[1, 2, 3], 1, [[1], [2], [3]]],
  [[], 3, []],
  [[1, 2, 3], 0, []],
  [[1, 2, 3], -2, []],
  [["a", "b", "c", "d", "e", "f"], 3, [["a", "b", "c"], ["d", "e", "f"]]],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, size, expected] of cases) {
    check(`${name}(${JSON.stringify(input)}, ${size})`, fn(input, size), expected);
  }
}

const src = [1, 2, 3];
chunkSplice(src, 2);
check("chunkSplice does not mutate input", src, [1, 2, 3]);
