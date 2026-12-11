/**
 * ==========================================================================
 * Recursion | Q06: Combination Sum (and the Backtracking Template)
 * Difficulty: Advanced
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array of DISTINCT positive integers `candidates` and a
 *    `target`, return all UNIQUE combinations where the chosen numbers sum
 *    to target. The SAME number may be used UNLIMITED times. Two
 *    combinations are the same if they use the same numbers with the same
 *    frequencies (order does not matter). (LeetCode 39)
 *
 *    Examples:
 *      candidates = [2,3,6,7], target = 7 -> [[2,2,3], [7]]
 *      candidates = [2,3,5],   target = 8 -> [[2,2,2,2], [2,3,3], [3,5]]
 *      candidates = [2],       target = 1 -> []
 *
 *    Constraints: 1 <= candidates[i] <= 200, 1 <= target <= 500.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "Can I reuse a number?" (yes here; no in
 *      Combination Sum II), "Can there be duplicates in candidates?",
 *      "Positive only?" (important: negatives/zero would allow infinite
 *      combinations), "Is [2,3,2] different from [2,2,3]?" (no).
 *
 *    - Identifying the expected output: array of arrays; each inner array's
 *      sum === target; no two inner arrays are permutations of each other.
 *
 *    - Thinking about a solution: It's a search over choices -> backtracking.
 *      The tricky part is avoiding [2,2,3], [2,3,2], [3,2,2] duplicates.
 *      Trick: only allow picking candidates at index >= the last picked
 *      index (non-decreasing order of indices). Then each combination is
 *      generated in exactly one order.
 *
 *    - Edge cases to consider: no solution, target smaller than every
 *      candidate, single candidate dividing target, target equals a
 *      candidate, large target with small candidate (deep recursion).
 *
 *    THE BACKTRACKING TEMPLATE (memorise this shape)
 *
 *      function backtrack(state, choicesStart) {
 *        if (isSolution(state)) { save(copy(state)); return; }
 *        if (isDeadEnd(state)) return;                // prune
 *        for (const choice of choicesFrom(choicesStart)) {
 *          make(choice);                              // 1. choose
 *          backtrack(state, nextStart);               // 2. explore
 *          undo(choice);                              // 3. un-choose
 *        }
 *      }
 *
 *    Subsets, permutations, combinations, N-Queens, Sudoku, word search —
 *    all are this template with different "choices", "solution" and
 *    "prune" rules.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (explore all orders, dedupe at the end)
// ==========================================================================
/*
 * Logic: At every step try EVERY candidate (from index 0), subtract it from
 * the remaining target, and recurse. When remaining hits 0, sort the path
 * and store it in a Set (as a string) to remove permutations like [3,2,2].
 *
 * Dry run (candidates [2,3], target 5):
 *   rem 5 -> pick 2 -> rem 3 -> pick 2 -> rem 1 -> pick 2 (-1 X), pick 3 (-2 X)
 *                            -> pick 3 -> rem 0  SAVE sorted [2,3]
 *         -> pick 3 -> rem 2 -> pick 2 -> rem 0  SAVE sorted [2,3] (duplicate!)
 *   Set removes the duplicate -> [[2,3]]
 *
 * Time: exponential, roughly O(k^(T/m)) where k = number of candidates,
 * T = target, m = smallest candidate (the max depth). It explores every
 * ORDER of every combination, which is hugely wasteful.
 * Space: O(T/m) recursion depth + the Set of results.
 */
function combinationSumBrute(candidates, target) {
  const seen = new Set();
  const result = [];
  const path = [];
  function dfs(remaining) {
    if (remaining === 0) {
      const sorted = [...path].sort((a, b) => a - b);
      const key = sorted.join(',');
      if (!seen.has(key)) {
        seen.add(key);
        result.push(sorted);
      }
      return;
    }
    if (remaining < 0) return;
    for (const c of candidates) {
      path.push(c);
      dfs(remaining - c);
      path.pop();
    }
  }
  dfs(target);
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (backtracking with a start index + pruning)
// ==========================================================================
/*
 * Two improvements:
 *   1. START INDEX: the loop begins at `start`, not 0. When we pick
 *      candidates[i], the child call also starts at i (NOT i + 1, because
 *      reuse is allowed). We never go back to smaller indices, so [3,2,2]
 *      can never be built — only [2,2,3]. No Set needed.
 *   2. PRUNING with sorting: sort candidates ascending. If candidates[i] is
 *      already bigger than `remaining`, every later candidate is bigger
 *      too -> `break` the loop instead of recursing into dead ends.
 *
 * Code explanation, mapped onto the template:
 *   isSolution: remaining === 0
 *   choices   : candidates[start..end]
 *   prune     : candidates[i] > remaining -> break
 *   choose    : path.push(c);  explore: backtrack(i, remaining - c);  undo: path.pop()
 *
 * Dry run (candidates [2,3,6,7], target 7):
 *   bt(start0, rem7, [])
 *     i0 pick 2 -> bt(0, 5, [2])
 *        i0 pick 2 -> bt(0, 3, [2,2])
 *           i0 pick 2 -> bt(0, 1, [2,2,2]) -> 2 > 1 break (prune)
 *           i1 pick 3 -> bt(1, 0, [2,2,3]) SAVE
 *           i2 6 > 3 break
 *        i1 pick 3 -> bt(1, 2, [2,3]) -> 3 > 2 break
 *        i2 6 > 5 break
 *     i1 pick 3 -> bt(1, 4, [3]) -> pick 3 -> bt(1,1,[3,3]) -> break; 6 > 4 break
 *     i2 pick 6 -> bt(2, 1, [6]) -> break
 *     i3 pick 7 -> bt(3, 0, [7]) SAVE
 *   result = [[2,2,3], [7]]
 *
 * Time: still exponential in the worst case — O(k^(T/m)) as an upper
 * bound — but each combination is generated once and dead branches are
 * cut early, so it is dramatically faster in practice.
 * Space: O(T/m) for recursion depth and path (excluding output).
 *
 * WHY it works: forcing indices to be non-decreasing gives every multiset
 * exactly one canonical order, so there are no duplicates by construction.
 */
function combinationSum(candidates, target) {
  const nums = [...candidates].sort((a, b) => a - b); // sort for pruning (copy: don't mutate input)
  const result = [];
  const path = [];
  function backtrack(start, remaining) {
    if (remaining === 0) {
      result.push([...path]);
      return;
    }
    for (let i = start; i < nums.length; i++) {
      if (nums[i] > remaining) break; // prune: rest are even bigger
      path.push(nums[i]); // choose
      backtrack(i, remaining - nums[i]); // explore (i, not i+1: reuse allowed)
      path.pop(); // un-choose
    }
  }
  backtrack(0, target);
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Include / exclude (pick / skip) recursion — same idea as subsets:
 *      at index i either PICK candidates[i] (stay at i, reuse allowed)
 *      or SKIP it (move to i + 1).
 *    Pros: very clear binary decision tree. Cons: slightly deeper recursion.
 *
 * B) Combination Sum II (LeetCode 40): candidates MAY have duplicates and
 *    each number used AT MOST ONCE.
 *      - recurse with i + 1 (no reuse)
 *      - sort, and skip `if (i > start && nums[i] === nums[i-1]) continue`
 *        (same skip rule as subsets-with-duplicates).
 *
 * C) DP counting (when only the NUMBER of combinations is asked,
 *    "Coin Change II"): ways[0] = 1; for each coin, for s from coin..T:
 *    ways[s] += ways[s - coin]. O(k * T) time — polynomial! Listing all
 *    combinations can't be polynomial because the output itself can be
 *    exponential, but COUNTING can.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: approach 2. Say the template out loud
 * ("choose, explore, un-choose"), explain why the child call uses `i`
 * and why sorting enables `break`. Mention II and the DP count variant.
 */
function combinationSumPickSkip(candidates, target) {
  const result = [];
  const path = [];
  function solve(i, remaining) {
    if (remaining === 0) {
      result.push([...path]);
      return;
    }
    if (i === candidates.length || remaining < 0) return;
    // pick candidates[i] (stay at i)
    path.push(candidates[i]);
    solve(i, remaining - candidates[i]);
    path.pop();
    // skip candidates[i]
    solve(i + 1, remaining);
  }
  solve(0, target);
  return result;
}

function combinationSum2(candidates, target) {
  const nums = [...candidates].sort((a, b) => a - b);
  const result = [];
  const path = [];
  function backtrack(start, remaining) {
    if (remaining === 0) {
      result.push([...path]);
      return;
    }
    for (let i = start; i < nums.length; i++) {
      if (i > start && nums[i] === nums[i - 1]) continue; // skip duplicate at same level
      if (nums[i] > remaining) break;
      path.push(nums[i]);
      backtrack(i + 1, remaining - nums[i]); // i + 1: each used once
      path.pop();
    }
  }
  backtrack(0, target);
  return result;
}

function countCombinations(candidates, target) {
  const ways = new Array(target + 1).fill(0);
  ways[0] = 1; // one way to make 0: pick nothing
  for (const c of candidates) {
    for (let s = c; s <= target; s++) ways[s] += ways[s - c];
  }
  return ways[target];
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Why does the recursive call pass `i` and not `i + 1`?
 *    -> Reuse is allowed. `i + 1` is for "use each at most once" (II).
 *
 * 2. Why does sorting help?
 *    -> Lets us `break` as soon as a candidate exceeds remaining.
 *
 * 3. What if candidates could be 0 or negative?
 *    -> 0 allows infinite combinations ([0,0,0,...,7]); negatives make
 *       pruning impossible. You'd need a max length limit.
 *
 * 4. Combination Sum III: k numbers from 1..9, each once, summing to n?
 *    -> Same template; choices 1..9, stop when path.length === k.
 *
 * 5. Only the COUNT of combinations?
 *    -> DP (countCombinations) in O(k * T).
 *
 * 6. Return combinations with the minimum number of elements?
 *    -> That's Coin Change (min coins) — DP or BFS, not full enumeration.
 *
 * 7. What is the recursion depth worst case?
 *    -> target / min(candidates), e.g. target 500 with candidate 1 -> 500.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Looping from 0 in every call -> duplicates like [2,3,2] and [3,2,2].
 *
 * 2. Passing i + 1 in Combination Sum I -> misses [2,2,3] (no reuse).
 *
 * 3. `break` without sorting first — in [7, 3, 2] with remaining 5, seeing
 *    7 > 5 and breaking would skip the valid smaller candidates 3 and 2
 *    that come later. Sort first, or use `continue` instead of `break`.
 *
 * 4. Saving `path` by reference: result.push(path) -> all become [].
 *
 * 5. Forgetting the overshoot stop (`remaining < 0`) in versions without the
 *    sorted break -> remaining goes -1, -3, -5, ... forever, picking the
 *    same candidate until "Maximum call stack size exceeded".
 *
 * 6. Sorting the caller's array in place (`candidates.sort(...)`) — a side
 *    effect the caller didn't ask for. Copy first.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}
// Normalise: sort each combo and sort the list of combos, so order doesn't matter.
const norm = (combos) => combos.map((c) => [...c].sort((a, b) => a - b).join(',')).sort();

const cases = [
  [[2, 3, 6, 7], 7, [[2, 2, 3], [7]]],
  [[2, 3, 5], 8, [[2, 2, 2, 2], [2, 3, 3], [3, 5]]],
  [[2], 1, []],
  [[1], 2, [[1, 1]]],
  [[7, 3, 2], 7, [[2, 2, 3], [7]]], // unsorted input
];
const fns = { combinationSumBrute, combinationSum, combinationSumPickSkip };
for (const [name, fn] of Object.entries(fns)) {
  for (const [cands, target, expected] of cases) {
    check(`${name}(${JSON.stringify(cands)}, ${target})`, norm(fn(cands, target)), norm(expected));
  }
}

const input = [7, 3, 2];
combinationSum(input, 7);
check('combinationSum does not mutate input', input, [7, 3, 2]);

console.log('--- Combination Sum II (each used once, duplicates in input) ---');
check('combinationSum2([10,1,2,7,6,1,5], 8)', norm(combinationSum2([10, 1, 2, 7, 6, 1, 5], 8)), norm([[1, 1, 6], [1, 2, 5], [1, 7], [2, 6]]));
check('combinationSum2([2,5,2,1,2], 5)', norm(combinationSum2([2, 5, 2, 1, 2], 5)), norm([[1, 2, 2], [5]]));

console.log('--- counting via DP ---');
check('countCombinations([2,3,5], 8) = 3', countCombinations([2, 3, 5], 8), 3);
check('count matches enumeration for [1,2,5], 11', countCombinations([1, 2, 5], 11), combinationSum([1, 2, 5], 11).length);
