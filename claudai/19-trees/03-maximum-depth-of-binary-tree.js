/**
 * ==========================================================================
 * Trees | Q03: Maximum Depth of a Binary Tree
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Return the maximum depth of a binary tree: the number of nodes along the
 *    longest path from the root down to the farthest leaf.
 *
 *    Examples:
 *              3
 *            /   \
 *           9     20
 *                /  \
 *               15   7         => 3
 *
 *      [1, null, 2]            => 2
 *      []                      => 0
 *
 *    Constraints: 0..10^4 nodes.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: depth counted in NODES (root alone = 1),
 *      not edges. Ask which definition they want - some count edges (then
 *      single node = 0).
 *    - Identifying the expected output: a number.
 *    - Thinking about a solution: "trust the recursion" - the depth of a tree
 *      is 1 + the bigger depth of its two subtrees. Empty tree = 0. That is the
 *      whole solution. Then think: can I avoid recursion? Yes - BFS counting
 *      levels, or DFS with a stack of [node, depth] pairs.
 *    - Edge cases: empty tree, single node, completely skewed tree (depth = n,
 *      recursion may overflow for ~10k+ nodes).
 *
 *    Frontend link: "how deeply nested is this JSON / comment thread / DOM?"
 *    is the same question on an n-ary tree (see Q10).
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

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (collect every root-to-leaf path length)
// ==========================================================================
/*
 * Logic: the first-attempt idea many people have: walk the tree carrying the
 * current depth; whenever we hit a leaf, record the depth in an array. At the
 * end return Math.max of the array.
 *
 * Dry run on the example:
 *   | leaf | depth | depths      |
 *   |------|-------|-------------|
 *   | 9    | 2     | [2]         |
 *   | 15   | 3     | [2, 3]      |
 *   | 7    | 3     | [2, 3, 3]   |
 *   max = 3
 *
 * Time: O(n). Space: O(h) stack + O(leaves) array. Extra array is wasted
 * memory - and Math.max(...hugeArray) can throw for very large arrays.
 */
function maxDepthCollectLeaves(root) {
  if (!root) return 0;
  const depths = [];
  (function walk(node, depth) {
    if (!node.left && !node.right) depths.push(depth);
    if (node.left) walk(node.left, depth + 1);
    if (node.right) walk(node.right, depth + 1);
  })(root, 1);
  return Math.max(...depths);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (clean recursion: 1 + max(left, right))
// ==========================================================================
/*
 * Why improve: no need to store all depths - each subtree just reports its
 * own depth upward (a "bottom-up" / postorder computation).
 *
 * Logic: maxDepth(null) = 0; maxDepth(node) = 1 + max(maxDepth(left), maxDepth(right)).
 *
 * Dry run on the example:
 *   maxDepth(9)  = 1 + max(0, 0) = 1
 *   maxDepth(15) = 1, maxDepth(7) = 1
 *   maxDepth(20) = 1 + max(1, 1) = 2
 *   maxDepth(3)  = 1 + max(1, 2) = 3
 *
 * Time: O(n) - every node visited once. Space: O(h) call stack.
 * WHY it works: the longest path through the root must go down either the
 * left or the right subtree, so we only need each side's best answer.
 */
function maxDepthRecursive(root) {
  if (!root) return 0;
  return 1 + Math.max(maxDepthRecursive(root.left), maxDepthRecursive(root.right));
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) BFS - count the number of levels. No recursion, no stack overflow.
 *    Pros: safe for deep trees. Cons: O(w) memory for the widest level.
 */
function maxDepthBFS(root) {
  if (!root) return 0;
  let depth = 0;
  let level = [root];
  while (level.length) {
    depth++;
    const next = [];
    for (const node of level) {
      if (node.left) next.push(node.left);
      if (node.right) next.push(node.right);
    }
    level = next;
  }
  return depth;
}

/*
 * B) Iterative DFS with a stack of [node, depth] pairs.
 *    Pros: no recursion; O(h) memory for most trees. Cons: a bit more code.
 */
function maxDepthStack(root) {
  if (!root) return 0;
  let best = 0;
  const stack = [[root, 1]];
  while (stack.length) {
    const [node, depth] = stack.pop();
    best = Math.max(best, depth);
    if (node.left) stack.push([node.left, depth + 1]);
    if (node.right) stack.push([node.right, depth + 1]);
  }
  return best;
}

/*
 * C) Minimum depth (common follow-up) - careful: a node with ONE child is not
 *    a leaf, so you can't just use Math.min of both sides.
 */
function minDepth(root) {
  if (!root) return 0;
  if (!root.left) return 1 + minDepth(root.right);
  if (!root.right) return 1 + minDepth(root.left);
  return 1 + Math.min(minDepth(root.left), minDepth(root.right));
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW: the 2-line recursive solution. Then, if
 * asked about very deep trees, offer BFS or the explicit stack.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Minimum depth?" -> 3C, or BFS returning at the first leaf (faster on
 *    unbalanced trees).
 * 2. "Is the tree height-balanced?" -> postorder: return height, or -1 if a
 *    subtree is unbalanced (|left - right| > 1). O(n).
 * 3. "Diameter of the tree (longest path between any two nodes)?" -> at
 *    each node, left height + right height; track the max while computing
 *    heights.
 * 4. "Max depth of an n-ary tree / nested JSON?" -> 1 + max over all children.
 * 5. "Depth in edges instead of nodes?" -> subtract 1 (return -1 for null).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Returning 1 for an empty tree (base case should be 0).
 * 2. Counting edges when the question wants nodes, or vice versa.
 * 3. Copy-pasting max-depth logic for min-depth: Math.min(0, x) picks the
 *    missing side and returns 1 for a node that has a child.
 * 4. Using a global variable for depth without resetting it between calls.
 * 5. Math.max(...arr) on a huge array -> RangeError (too many arguments).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const cases = [
  [[3, 9, 20, null, null, 15, 7], 3],
  [[1, null, 2], 2],
  [[], 0],
  [[1], 1],
  [[1, 2, null, 3, null, 4, null, 5], 5],
];
for (const fn of [maxDepthCollectLeaves, maxDepthRecursive, maxDepthBFS, maxDepthStack]) {
  for (const [arr, expected] of cases) {
    check(`${fn.name}(${JSON.stringify(arr)})`, fn(buildTree(arr)), expected);
  }
}
check('minDepth example', minDepth(buildTree([3, 9, 20, null, null, 15, 7])), 2);
check('minDepth one-sided', minDepth(buildTree([2, null, 3, null, 4])), 3);
check('minDepth empty', minDepth(null), 0);
