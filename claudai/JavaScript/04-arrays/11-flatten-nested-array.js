/**
 * ==========================================================================
 * Arrays | Q11: Flatten a Nested Array (with depth)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write a standalone function flatten(arr, depth = Infinity) that returns
 *    a NEW array with sub-array elements concatenated into it, up to `depth`
 *    levels. (Not a prototype polyfill — just a utility function.)
 *
 *    Examples:
 *      flatten([1, [2, [3, [4]], 5]])        -> [1, 2, 3, 4, 5]
 *      flatten([1, [2, [3, [4]], 5]], 1)     -> [1, 2, [3, [4]], 5]
 *      flatten([1, [2, [3, [4]], 5]], 2)     -> [1, 2, 3, [4], 5]
 *      flatten([[], [[]]])                   -> []
 *
 *    Constraints: don't mutate the input; arbitrary nesting; keep order.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: ASK: fully flatten or to a given depth?
 *      Should holes/empty slots be removed (native flat removes them)? Can
 *      nesting be very deep (recursion limit)? Only arrays, or also
 *      array-likes? (Only real arrays: Array.isArray.)
 *    - Identifying the expected output: a new 1-level (or depth-limited) array.
 *    - Thinking about a solution: this is a TREE walk. Each element is either
 *      a leaf (push it) or a sub-array (go inside, with depth - 1). Natural
 *      fit for recursion; can be converted to an explicit stack.
 *    - Edge cases to consider: empty arrays at any level, depth 0 (shallow
 *      copy), depth larger than real nesting, non-array objects ({}) or
 *      strings (must NOT be flattened), very deep nesting (stack overflow).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (repeat "flatten one level" until done)
// ==========================================================================
/*
 * Logic: one pass flattens exactly ONE level: spread arrays, keep others.
 * Repeat while any element is still an array AND depth allows.
 *
 * Code explanation:
 *   - result starts as a shallow copy.
 *   - while depth > 0 and result contains an array:
 *       result = [].concat(...result)   // concat unwraps one level
 *       depth--
 *
 * Dry run on [1, [2, [3, [4]]]], depth Infinity:
 *   pass 1 -> [1, 2, [3, [4]]]
 *   pass 2 -> [1, 2, 3, [4]]
 *   pass 3 -> [1, 2, 3, 4]   (no arrays left -> stop)
 *
 * Time complexity: O(n * d) — every pass copies the whole array and we do
 *   d passes (d = max nesting depth). Deep data = lots of re-copying.
 * Space complexity: O(n) — a new array each pass (old ones get GC'd).
 * Also: concat(...result) spreads all elements as arguments -> stack limit
 *   on huge arrays (same issue as Math.max(...arr)).
 */
function flattenBrute(arr, depth = Infinity) {
  let result = [...arr];
  while (depth > 0 && result.some(Array.isArray)) {
    result = [].concat(...result);
    depth--;
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (recursion with depth)
// ==========================================================================
/*
 * Why improve: brute force re-copies the whole array once per level. A
 * recursive walk visits every element exactly once.
 *
 * Logic: loop over arr. If the item is an array AND depth > 0, recurse with
 * depth - 1 and push its items; otherwise push the item as-is.
 * We pass a shared `result` array down to avoid creating and spreading many
 * intermediate arrays.
 *
 * Dry run on [1, [2, [3]]], depth 1:
 *   walk([1,[2,[3]]], d=1)
 *     1        -> push            result [1]
 *     [2,[3]]  -> array, d>0 -> walk([2,[3]], d=0)
 *         2     -> push            result [1,2]
 *         [3]   -> array but d=0 -> push as-is   result [1,2,[3]]
 *
 * Time complexity: O(N) where N = total number of elements at all levels
 *   (each one visited once). Double the data, double the work.
 * Space complexity: O(N) for output + O(d) recursion stack.
 *
 * WHY it works: nested arrays form a tree; a depth-first walk that outputs
 * leaves left-to-right preserves the original order. `depth` simply stops
 * descending after a number of levels.
 */
function flattenOptimized(arr, depth = Infinity) {
  const result = [];
  (function walk(list, d) {
    for (const item of list) {
      if (Array.isArray(item) && d > 0) walk(item, d - 1);
      else result.push(item);
    }
  })(arr, depth);
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) reduce + recursion — the "classic" interview one-liner.
 *     Pros: concise, functional.
 *     Cons: concat creates a new array at every step -> more allocations
 *       (can become O(N^2) copying for wide arrays).
 */
function flattenReduce(arr, depth = Infinity) {
  return arr.reduce(
    (acc, item) =>
      Array.isArray(item) && depth > 0
        ? acc.concat(flattenReduce(item, depth - 1))
        : acc.concat([item]), // wrap so a non-array is never unwrapped by concat
    []
  );
}

/*
 * (b) Iterative with an explicit stack — no recursion, so no stack overflow
 *     for very deep nesting (e.g. 100k levels).
 *
 *     Store [value, depthLeft] pairs. Pop from the END; to keep order we
 *     push children in REVERSE, or (simpler) process from the end and
 *     reverse the result at the end. We use the "reverse at the end" trick.
 *
 *     Dry run [1, [2, 3]], depth Inf:
 *       stack = [[1,Inf], [[2,3],Inf]]
 *       pop [2,3] -> push [2,Inf],[3,Inf] -> stack [[1],[2],[3]]
 *       pop 3 -> res [3]; pop 2 -> res [3,2]; pop 1 -> res [3,2,1]
 *       reverse -> [1, 2, 3]
 *
 *     Pros: handles any depth. Cons: a little harder to read.
 */
function flattenIterative(arr, depth = Infinity) {
  const stack = arr.map((item) => [item, depth]);
  const result = [];
  while (stack.length) {
    const [item, d] = stack.pop();
    if (Array.isArray(item) && d > 0) {
      for (const child of item) stack.push([child, d - 1]);
    } else {
      result.push(item);
    }
  }
  return result.reverse();
}

/*
 * (c) Generator (yield*) — lazy flattening; you can stop early.
 */
function* flattenGenerator(arr, depth = Infinity) {
  for (const item of arr) {
    if (Array.isArray(item) && depth > 0) yield* flattenGenerator(item, depth - 1);
    else yield item;
  }
}

/*
 * (d) Built-in: arr.flat(depth) — default depth is 1! Use flat(Infinity)
 *     to fully flatten. In real code, just use this. Interviewers ask you to
 *     write your own to test recursion.
 *     Note: flat() SKIPS holes in sparse arrays ([1, , 2].flat() -> [1, 2]);
 *     for...of in our versions turns holes into undefined.
 */
function flattenNative(arr, depth = Infinity) {
  return arr.flat(depth);
}

/*
 * (e) toString trick — DON'T use: [1,[2,"3"]].toString().split(",") turns
 *     everything into strings and breaks on strings containing commas.
 *     Mention it only to explain why it's wrong.
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Recursion with depth (Approach 2) — clear and O(N). Then offer the
 *   explicit-stack version when the interviewer asks "what about 100k levels
 *   of nesting?". Mention arr.flat(Infinity) as the production answer.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: What is the default depth of Array.prototype.flat?
 *     A: 1. flat(Infinity) flattens completely.
 * Q2: How do you avoid stack overflow for extremely deep nesting?
 *     A: Explicit stack (flattenIterative).
 * Q3: Flatten a nested OBJECT into dot-paths ({a:{b:1}} -> {"a.b":1})?
 *     A: Same recursion, carrying a key prefix.
 * Q4: Should strings be flattened into characters?
 *     A: No — strings are iterable but not arrays; always check Array.isArray.
 * Q5: Why Array.isArray instead of `instanceof Array`?
 *     A: instanceof fails for arrays from another realm (iframe); isArray works.
 * Q6: Implement flatMap?
 *     A: arr.map(fn).flat(1) — or flatten(arr.map(fn), 1).
 * Q7: Circular references ([a] where a contains itself)?
 *     A: Track visited arrays in a Set (or WeakSet) and throw/skip on repeat.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Ignoring the depth parameter (always flattening fully).
 * 2. Using typeof item === "object" to detect arrays -> also matches {} and null.
 * 3. acc.concat(item) for a non-array is fine, but for an array it unwraps
 *    one level silently — be explicit about what you intend.
 * 4. Mutating the input (e.g. splicing sub-arrays into the original).
 * 5. Using arr.flat() and expecting a full flatten (default depth = 1).
 * 6. toString/split trick -> numbers become strings.
 * 7. Stack-based version forgetting to reverse -> order comes out backwards.
 */

// ==========================================================================
// 7. RUN & TEST   (node 11-flatten-nested-array.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}` + (ok ? "" : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`));
}

const approaches = {
  flattenBrute,
  flattenOptimized,
  flattenReduce,
  flattenIterative,
  flattenGenerator: (arr, depth) => [...flattenGenerator(arr, depth)],
  flattenNative,
};

const nested = [1, [2, [3, [4]], 5]];
const cases = [
  [nested, undefined, [1, 2, 3, 4, 5]],
  [nested, 1, [1, 2, [3, [4]], 5]],
  [nested, 2, [1, 2, 3, [4], 5]],
  [nested, 0, [1, [2, [3, [4]], 5]]],
  [[[], [[]]], undefined, []],
  [["ab", { a: [1] }, ["c"]], undefined, ["ab", { a: [1] }, "c"]],
  [[], 3, []],
];

for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, depth, expected] of cases) {
    check(`${name}(${JSON.stringify(input)}, ${depth})`, fn(input, depth), expected);
  }
}

check("input not mutated", nested, [1, [2, [3, [4]], 5]]);

// Very deep nesting: recursion may overflow, the iterative stack does not.
let deep = [0];
for (let i = 1; i <= 100000; i++) deep = [deep, i];
const flatDeep = flattenIterative(deep);
check("flattenIterative handles 100k nesting levels (length)", flatDeep.length, 100001);
try {
  flattenOptimized(deep);
  console.log("INFO - recursive flatten survived 100k levels on this engine");
} catch (e) {
  console.log(`INFO - recursive flatten on 100k levels threw ${e.constructor.name} (expected)`);
}
