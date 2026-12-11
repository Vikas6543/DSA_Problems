/**
 * ==========================================================================
 * Trees | Q07: Validate a Binary Search Tree
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given the root of a binary tree, return true if it is a valid BST:
 *      - every value in the left subtree is STRICTLY less than the node
 *      - every value in the right subtree is STRICTLY greater than the node
 *      - both subtrees are valid BSTs too
 *
 *    Examples:
 *        2
 *       / \        => true
 *      1   3
 *
 *          5
 *         / \
 *        1   4     => false (4 is in 5's right subtree but 4 < 5)
 *           / \
 *          3   6
 *
 *          5
 *         / \
 *        4   6     => false (3 is in 5's RIGHT subtree, but 3 < 5)
 *           / \       <- the classic trap: 3 < 6 is fine locally!
 *          3   7
 *
 *    Constraints: up to 10^4 nodes; values can be any number incl. negatives.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the rule is about the WHOLE subtree, not
 *      just direct children. Ask: are duplicates allowed? (Usually no.)
 *    - Identifying the expected output: boolean.
 *    - Thinking about a solution:
 *        1st idea (WRONG): check node.left.value < node.value < node.right.value
 *           at every node. Fails example 3.
 *        Correct brute force: for each node, check max(left subtree) < node <
 *           min(right subtree). Correct but O(n^2).
 *        Optimized: pass down a valid RANGE (low, high). Going left tightens
 *           high; going right tightens low. O(n).
 *        Alternative: inorder traversal of a BST is strictly increasing.
 *    - Edge cases: empty tree (true), single node, duplicates, values equal
 *      to -Infinity/Infinity bounds, deep trap like example 3.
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
// 2. APPROACH 1 — BRUTE FORCE (compare each node with subtree min / max)
// ==========================================================================
/*
 * Logic: for every node, compute the max value in its left subtree and the
 * min value in its right subtree (by walking those whole subtrees). The node
 * is fine if leftMax < node < rightMin. Then recurse into both children.
 *
 * Dry run on example 3 [5,4,6,null,null,3,7]:
 *   | node | leftMax | rightMin | ok?            |
 *   |------|---------|----------|----------------|
 *   | 5    | 4       | 3        | 3 > 5? NO -> false
 *
 * Time: O(n^2) worst case - for each of n nodes we may walk O(n) nodes
 * (skewed tree). Space: O(h).
 */
function subtreeMax(node) {
  if (!node) return -Infinity;
  return Math.max(node.value, subtreeMax(node.left), subtreeMax(node.right));
}
function subtreeMin(node) {
  if (!node) return Infinity;
  return Math.min(node.value, subtreeMin(node.left), subtreeMin(node.right));
}
function isValidBSTBrute(root) {
  if (!root) return true;
  if (subtreeMax(root.left) >= root.value) return false;
  if (subtreeMin(root.right) <= root.value) return false;
  return isValidBSTBrute(root.left) && isValidBSTBrute(root.right);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (pass down min/max bounds)
// ==========================================================================
/*
 * Why improve: the brute force re-walks subtrees again and again. Instead,
 * each node can be told by its parent which range it must fall in.
 *
 * Logic: validate(node, low, high):
 *   null -> true
 *   node.value <= low or >= high -> false
 *   return validate(left, low, node.value) && validate(right, node.value, high)
 * Start with (-Infinity, Infinity).
 *
 * Dry run on example 3 [5,4,6,null,null,3,7]:
 *   | node | low  | high | ok? |
 *   |------|------|------|-----|
 *   | 5    | -inf | inf  | yes |
 *   | 4    | -inf | 5    | yes |
 *   | 6    | 5    | inf  | yes |
 *   | 3    | 5    | 6    | 3 <= 5 -> NO -> false
 *
 * Time: O(n) - each node checked once. Space: O(h) recursion.
 * WHY it works: every ancestor adds a constraint; going left from an
 * ancestor means "be smaller than it", going right "be bigger". The tightest
 * of those constraints is exactly (low, high).
 */
function isValidBST(root, low = -Infinity, high = Infinity) {
  if (!root) return true;
  if (root.value <= low || root.value >= high) return false;
  return isValidBST(root.left, low, root.value) && isValidBST(root.right, root.value, high);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Inorder must be strictly increasing. Iterative inorder, compare each
 *    value with the previous one. Early exit on first violation.
 *    Pros: O(n), O(h), no recursion. Cons: need to remember the "strictly"
 *    part (duplicates -> invalid).
 */
function isValidBSTInorder(root) {
  const stack = [];
  let cur = root;
  let prev = -Infinity;
  while (cur || stack.length) {
    while (cur) {
      stack.push(cur);
      cur = cur.left;
    }
    cur = stack.pop();
    if (cur.value <= prev) return false;
    prev = cur.value;
    cur = cur.right;
  }
  return true;
}

/*
 * B) Collect inorder into an array, then check it's sorted.
 *    Pros: simplest to explain. Cons: O(n) extra memory, no early exit.
 */
function isValidBSTArray(root) {
  const vals = [];
  (function walk(n) {
    if (!n) return;
    walk(n.left);
    vals.push(n.value);
    walk(n.right);
  })(root);
  return vals.every((v, i) => i === 0 || vals[i - 1] < v);
}

/*
 * C) The WRONG "local" check - shown so you recognise it:
 */
function isValidBSTWrongLocal(root) {
  if (!root) return true;
  if (root.left && root.left.value >= root.value) return false;
  if (root.right && root.right.value <= root.value) return false;
  return isValidBSTWrongLocal(root.left) && isValidBSTWrongLocal(root.right);
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW: the bounds version (approach 2) - short,
 * O(n), and you can explain the trap. The inorder version is an equally good
 * answer; pick whichever you can explain more confidently.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Duplicates allowed on the left (<=)?" -> change `<= low` to `< low`
 *    for left-side bounds; be consistent.
 * 2. "Why -Infinity/Infinity instead of null?" -> simpler comparisons; but if
 *    values can BE Infinity, use null bounds and check `low !== null`.
 * 3. "Two nodes of a BST were swapped by mistake - fix it." -> inorder, find
 *    the two out-of-order positions, swap their values back.
 * 4. "Largest BST subtree in a binary tree." -> postorder returning
 *    {isBST, min, max, size} from each subtree.
 * 5. "Validate without recursion." -> approach 3A, or a stack of
 *    [node, low, high] triples.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Only comparing with direct children (approach 3C) - fails example 3.
 * 2. Using `<` instead of `<=` in the bounds check -> duplicates pass.
 * 3. Using 0 or Number.MIN_SAFE_INTEGER as starting bounds -> fails for
 *    negative values / edge values.
 * 4. Using a global `prev` for inorder without resetting between calls.
 * 5. `if (!root.left || ...)` style logic that returns true too early.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const cases = [
  [[2, 1, 3], true],
  [[5, 1, 4, null, null, 3, 6], false],
  [[5, 4, 6, null, null, 3, 7], false], // the deep trap
  [[], true],
  [[1], true],
  [[2, 2, 2], false], // duplicates
  [[0, -1], true],
  [[-2147483648, null, 2147483647], true],
  [[10, 5, 15, 3, 7, 12, 20], true],
];
for (const fn of [isValidBSTBrute, isValidBST, isValidBSTInorder, isValidBSTArray]) {
  for (const [arr, expected] of cases) {
    check(`${fn.name}(${JSON.stringify(arr)})`, fn(buildTree(arr)), expected);
  }
}
// Show the trap: the wrong local check says "true" for the invalid tree.
console.log(
  'INFO - wrong local check on [5,4,6,null,null,3,7] returns',
  isValidBSTWrongLocal(buildTree([5, 4, 6, null, null, 3, 7])),
  '(should be false)'
);
