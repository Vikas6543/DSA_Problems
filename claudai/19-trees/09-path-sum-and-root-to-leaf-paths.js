/**
 * ==========================================================================
 * Trees | Q09: Path Sum and Root-to-Leaf Paths
 * Difficulty: Intermediate
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    (a) hasPathSum(root, target): is there a ROOT-TO-LEAF path whose values
 *        add up to target?
 *    (b) binaryTreePaths(root): return all root-to-leaf paths as strings
 *        like "1->2->5".
 *    (c) pathSumAll(root, target): return every root-to-leaf path (as arrays)
 *        whose sum equals target.
 *
 *    Example tree [5,4,8,11,null,13,4,7,2,null,null,5,1]:
 *                 5
 *               /   \
 *              4     8
 *             /     / \
 *            11    13  4
 *           /  \      / \
 *          7    2    5   1
 *      hasPathSum(22)  => true   (5 -> 4 -> 11 -> 2)
 *      pathSumAll(22)  => [[5,4,11,2], [5,8,4,5]]
 *      binaryTreePaths([1,2,3,null,5]) => ["1->2->5", "1->3"]
 *
 *    Constraints: values can be negative; 0..5000 nodes.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the path must END at a LEAF (no
 *      children). Ask: root-to-leaf or any downward path? Negative values?
 *      Empty tree with target 0 -> false (no path at all).
 *    - Identifying the expected output: boolean / string[] / number[][].
 *    - Thinking about a solution: DFS carrying the running state down the
 *      tree (sum so far, path so far). At a leaf, decide. The brute force is
 *      to generate ALL paths first and then filter; the optimized version
 *      decides during the walk, stops early (for the boolean), and uses
 *      BACKTRACKING (one shared path array: push on the way down, pop on the
 *      way up) to avoid copying arrays at every node.
 *    - Edge cases: empty tree, single node equal/not equal to target,
 *      negative numbers (you CANNOT prune when the sum exceeds target),
 *      a node with one child is NOT a leaf.
 */

class TreeNode {
  constructor(value, left = null, right = null) {
    this.value = value;
    this.left = left;
    this.right = right;
  }
}
function buildTree(arr) {
  if (!arr.length || arr[0] == null) return null;
  const root = new TreeNode(arr[0]);
  const queue = [root];
  let i = 1;
  while (queue.length && i < arr.length) {
    const node = queue.shift();
    if (i < arr.length && arr[i] != null) queue.push((node.left = new TreeNode(arr[i])));
    i++;
    if (i < arr.length && arr[i] != null) queue.push((node.right = new TreeNode(arr[i])));
    i++;
  }
  return root;
}
const isLeaf = (node) => !node.left && !node.right;

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (generate all paths, then filter)
// ==========================================================================
/*
 * Logic: collect every root-to-leaf path as an array (copying the path at
 * each step with spread). Then:
 *   hasPathSum  = some path sums to target
 *   pathSumAll  = filter paths summing to target
 *
 * Dry run on [1,2,3,null,5]:
 *   | node | path    | leaf? | allPaths            |
 *   |------|---------|-------|---------------------|
 *   | 1    | [1]     | no    |                     |
 *   | 2    | [1,2]   | no    |                     |
 *   | 5    | [1,2,5] | yes   | [[1,2,5]]           |
 *   | 3    | [1,3]   | yes   | [[1,2,5],[1,3]]     |
 *
 * Time: O(n * h) - each node copies a path of length up to h. Space: O(n * h)
 * worst case for storing all paths. Also no early exit for the boolean.
 */
function allRootToLeafPaths(root) {
  const all = [];
  (function walk(node, path) {
    if (!node) return;
    const next = [...path, node.value]; // copy at every node
    if (isLeaf(node)) all.push(next);
    walk(node.left, next);
    walk(node.right, next);
  })(root, []);
  return all;
}
const sum = (arr) => arr.reduce((a, b) => a + b, 0);
function hasPathSumBrute(root, target) {
  return allRootToLeafPaths(root).some((p) => sum(p) === target);
}
function pathSumAllBrute(root, target) {
  return allRootToLeafPaths(root).filter((p) => sum(p) === target);
}
function binaryTreePathsBrute(root) {
  return allRootToLeafPaths(root).map((p) => p.join('->'));
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (carry remaining sum, backtracking)
// ==========================================================================
/*
 * hasPathSum: subtract node.value from target as we go down. At a leaf,
 * check remaining === 0. `||` short-circuits, so we stop at the first hit.
 *
 * Dry run hasPathSum(22) on the example (first branch):
 *   | node | remaining after | leaf? |
 *   |------|-----------------|-------|
 *   | 5    | 17              | no    |
 *   | 4    | 13              | no    |
 *   | 11   | 2               | no    |
 *   | 7    | -5              | yes -> false |
 *   | 2    | 0               | yes -> TRUE, stop |
 *
 * pathSumAll with backtracking: ONE shared `path` array. push(node) before
 * exploring children, pop() after. Only copy (slice) when we record a match.
 *
 * Time: O(n) for hasPathSum; O(n + k*h) for pathSumAll (k matching paths
 * copied). Space: O(h) - recursion + one path array.
 * WHY backtracking works: when we return from a node, the path must look
 * exactly as it did before we entered it, so siblings start from the right state.
 */
function hasPathSum(root, target) {
  if (!root) return false;
  const remaining = target - root.value;
  if (isLeaf(root)) return remaining === 0;
  return hasPathSum(root.left, remaining) || hasPathSum(root.right, remaining);
}

function pathSumAll(root, target) {
  const result = [];
  const path = [];
  (function walk(node, remaining) {
    if (!node) return;
    path.push(node.value);
    remaining -= node.value;
    if (isLeaf(node) && remaining === 0) result.push([...path]); // copy only on match
    walk(node.left, remaining);
    walk(node.right, remaining);
    path.pop(); // backtrack
  })(root, target);
  return result;
}

function binaryTreePaths(root) {
  const result = [];
  const path = [];
  (function walk(node) {
    if (!node) return;
    path.push(node.value);
    if (isLeaf(node)) result.push(path.join('->'));
    walk(node.left);
    walk(node.right);
    path.pop();
  })(root);
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Iterative DFS with a stack of [node, runningSum]. No recursion.
 */
function hasPathSumIterative(root, target) {
  if (!root) return false;
  const stack = [[root, root.value]];
  while (stack.length) {
    const [node, s] = stack.pop();
    if (isLeaf(node) && s === target) return true;
    if (node.right) stack.push([node.right, s + node.right.value]);
    if (node.left) stack.push([node.left, s + node.left.value]);
  }
  return false;
}

/*
 * B) Path Sum III - count paths that start ANYWHERE and go downward (not
 *    necessarily root-to-leaf). Prefix-sum + Map trick (like "subarray sum
 *    equals k"): O(n) instead of O(n^2).
 */
function pathSumAnyDownward(root, target) {
  const prefixCount = new Map([[0, 1]]);
  let count = 0;
  (function walk(node, running) {
    if (!node) return;
    running += node.value;
    count += prefixCount.get(running - target) || 0;
    prefixCount.set(running, (prefixCount.get(running) || 0) + 1);
    walk(node.left, running);
    walk(node.right, running);
    prefixCount.set(running, prefixCount.get(running) - 1); // backtrack
  })(root, 0);
  return count;
}

/*
 * C) BFS with a queue of [node, pathString] - finds shortest (fewest nodes)
 *    paths first. Useful if asked for the shallowest matching leaf.
 */
function binaryTreePathsBFS(root) {
  if (!root) return [];
  const result = [];
  const queue = [[root, String(root.value)]];
  for (let i = 0; i < queue.length; i++) {
    const [node, p] = queue[i];
    if (isLeaf(node)) result.push(p);
    if (node.left) queue.push([node.left, `${p}->${node.left.value}`]);
    if (node.right) queue.push([node.right, `${p}->${node.right.value}`]);
  }
  return result;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW: the recursive "remaining sum" version for
 * the boolean, and push/pop backtracking for collecting paths. Backtracking
 * is the key idea interviewers look for - it's the same pattern as
 * permutations/subsets.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Paths can start and end anywhere (downward)." -> prefix sums (3B).
 * 2. "Maximum path sum between ANY two nodes." -> postorder returning best
 *    single-branch gain; update a global with left + node + right. (Hard.)
 * 3. "Sum all root-to-leaf numbers (1->2->3 = 123)." -> carry num*10 + value.
 * 4. "Can we prune when sum > target?" -> only if all values are positive.
 * 5. "Return paths to nodes matching a predicate (e.g. breadcrumbs)." ->
 *    same backtracking (see Q10 for n-ary trees / menus).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Checking `remaining === 0` at a null child instead of at a leaf -> a
 *    node with one child is wrongly treated as a path end:
 *        if (!root) return target === 0;   // WRONG for [1,2], target 1
 * 2. Pushing `path` (the reference) into results instead of a copy -> all
 *    results end up empty after backtracking pops.
 * 3. Forgetting path.pop() -> paths keep growing with unrelated nodes.
 * 4. Pruning on `remaining < 0` when negative values exist.
 * 5. Empty tree + target 0 returning true.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const big = [5, 4, 8, 11, null, 13, 4, 7, 2, null, null, 5, 1];
const hasCases = [
  [big, 22, true],
  [big, 26, true], // 5->8->13
  [big, 100, false],
  [[1, 2, 3], 5, false],
  [[1, 2], 1, false], // 1 is not a leaf
  [[], 0, false],
  [[-2, null, -3], -5, true],
];
for (const fn of [hasPathSumBrute, hasPathSum, hasPathSumIterative]) {
  for (const [arr, t, expected] of hasCases) {
    check(`${fn.name}(${JSON.stringify(arr)}, ${t})`, fn(buildTree(arr), t), expected);
  }
}
for (const fn of [pathSumAllBrute, pathSumAll]) {
  check(`${fn.name}(big, 22)`, fn(buildTree(big), 22), [[5, 4, 11, 2], [5, 8, 4, 5]]);
  check(`${fn.name}(empty)`, fn(null, 0), []);
}
for (const fn of [binaryTreePathsBrute, binaryTreePaths, binaryTreePathsBFS]) {
  check(`${fn.name}([1,2,3,null,5])`, fn(buildTree([1, 2, 3, null, 5])).sort(), ['1->2->5', '1->3']);
  check(`${fn.name}([1])`, fn(buildTree([1])), ['1']);
  check(`${fn.name}([])`, fn(null), []);
}
check('pathSumAnyDownward', pathSumAnyDownward(buildTree([10, 5, -3, 3, 2, null, 11, 3, -2, null, 1]), 8), 3);
