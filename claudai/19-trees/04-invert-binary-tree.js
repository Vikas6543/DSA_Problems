/**
 * ==========================================================================
 * Trees | Q04: Invert a Binary Tree (mirror image)
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given the root of a binary tree, swap the left and right children of
 *    EVERY node, and return the root.
 *
 *    Example:
 *            4                     4
 *          /   \                 /   \
 *         2     7      =>       7     2
 *        / \   / \             / \   / \
 *       1   3 6   9           9   6 3   1
 *
 *      [4,2,7,1,3,6,9] => [4,7,2,9,6,3,1]
 *      [2,1,3]         => [2,3,1]
 *      []              => []
 *
 *    Constraints: 0..100 nodes.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: it is a mirror. Swapping only the root's
 *      children is NOT enough - every subtree must also be mirrored.
 *      Ask: in place, or return a new tree (immutable)?
 *    - Identifying the expected output: the root (same object if in place).
 *    - Thinking about a solution: "swap my two children, then ask each child
 *      to invert itself" - recursion. Any traversal that visits every node
 *      once and swaps works (pre, post, BFS). Careful with INORDER (see mistakes).
 *    - Edge cases: empty tree, single node, node with only one child (the
 *      child just moves to the other side).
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
// Serialize back to level-order array (trailing nulls trimmed) for easy testing.
function treeToArray(root) {
  const out = [];
  const queue = [root];
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    out.push(node ? node.value : null);
    if (node) queue.push(node.left, node.right);
  }
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (build a brand new mirrored tree)
// ==========================================================================
/*
 * Logic: a first attempt that avoids thinking about in-place swaps: create a
 * new node for every node, where new.left = mirror(old.right) and
 * new.right = mirror(old.left).
 *
 * Dry run on [2,1,3]:
 *   mirror(2) -> new 2 with left = mirror(3) = new 3, right = mirror(1) = new 1
 *   => [2,3,1]
 *
 * Time: O(n). Space: O(n) for the new nodes + O(h) stack.
 * Note: this is actually the RIGHT answer if the interviewer wants
 * immutability (like React state - never mutate, return new objects).
 */
function invertTreeCopy(root) {
  if (!root) return null;
  return new TreeNode(root.value, invertTreeCopy(root.right), invertTreeCopy(root.left));
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (in-place recursive swap)
// ==========================================================================
/*
 * Why improve: no new nodes - O(1) extra memory besides the call stack.
 *
 * Logic: if node is null return. Swap node.left and node.right, then invert
 * both children (preorder). (Postorder works too: invert children first, then swap.)
 *
 * Dry run on [4,2,7,1,3,6,9]:
 *   | visit | swap                     | tree level 2 / 3 after       |
 *   |-------|--------------------------|------------------------------|
 *   | 4     | left=7, right=2          | 7 2 / 6 9 1 3                |
 *   | 7     | left=9, right=6          | 7 2 / 9 6 1 3                |
 *   | 9,6   | leaves (swap nulls)      |                              |
 *   | 2     | left=3, right=1          | 7 2 / 9 6 3 1                |
 *   => [4,7,2,9,6,3,1]
 *
 * Time: O(n) - one swap per node. Space: O(h) recursion.
 */
function invertTreeRecursive(root) {
  if (!root) return null;
  [root.left, root.right] = [root.right, root.left];
  invertTreeRecursive(root.left);
  invertTreeRecursive(root.right);
  return root;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) BFS with a queue - swap each node's children as you dequeue it.
 *    Pros: no recursion depth problem. Cons: O(w) queue memory.
 */
function invertTreeBFS(root) {
  if (!root) return null;
  const queue = [root];
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    [node.left, node.right] = [node.right, node.left];
    if (node.left) queue.push(node.left);
    if (node.right) queue.push(node.right);
  }
  return root;
}

/*
 * B) Iterative DFS with a stack - same as BFS, but pop() instead of a queue.
 */
function invertTreeStack(root) {
  const stack = root ? [root] : [];
  while (stack.length) {
    const node = stack.pop();
    [node.left, node.right] = [node.right, node.left];
    if (node.left) stack.push(node.left);
    if (node.right) stack.push(node.right);
  }
  return root;
}

/*
 * C) One-liner postorder using the return values:
 *    Pros: concise. Cons: relies on evaluating both calls before assigning
 *    (destructuring evaluates the right side fully first - so it is safe).
 */
function invertTreeOneLiner(root) {
  if (root) [root.left, root.right] = [invertTreeOneLiner(root.right), invertTreeOneLiner(root.left)];
  return root;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW: in-place recursive swap (approach 2).
 * Ask "may I mutate?" first - if not, the copy version (approach 1) is the
 * correct answer. Mention BFS for very deep trees.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Check if two trees are mirrors of each other." -> compare a.left with
 *    b.right and a.right with b.left (see Q05 symmetric tree).
 * 2. "Do it without mutating." -> approach 1.
 * 3. "What happens with inorder?" -> you swap a node, then visit its (new)
 *    right child, which was the already-inverted left - it gets inverted
 *    twice. Fix: call invert(node.left) twice (confusing) - just use pre/post.
 * 4. "Iterative version?" -> BFS/stack (approach 3).
 * 5. "Frontend use?" -> mirroring a layout tree for RTL languages; flipping
 *    an org chart / tree view.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Swapping without a temp variable:
 *        root.left = root.right; root.right = root.left;  // both = old right
 * 2. Swapping only the root's children (not recursing).
 * 3. Inorder traversal swap -> some subtrees inverted twice (back to original).
 * 4. Swapping VALUES of left and right nodes instead of the subtrees.
 * 5. Forgetting to return root (caller gets undefined).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const cases = [
  [[4, 2, 7, 1, 3, 6, 9], [4, 7, 2, 9, 6, 3, 1]],
  [[2, 1, 3], [2, 3, 1]],
  [[], []],
  [[1], [1]],
  [[1, 2], [1, null, 2]], // single child moves sides
];
for (const fn of [invertTreeCopy, invertTreeRecursive, invertTreeBFS, invertTreeStack, invertTreeOneLiner]) {
  for (const [arr, expected] of cases) {
    check(`${fn.name}(${JSON.stringify(arr)})`, treeToArray(fn(buildTree(arr))), expected);
  }
}
const original = buildTree([4, 2, 7]);
invertTreeCopy(original);
check('invertTreeCopy does not mutate', treeToArray(original), [4, 2, 7]);
const twice = invertTreeRecursive(invertTreeRecursive(buildTree([4, 2, 7, 1, 3, 6, 9])));
check('invert twice = original', treeToArray(twice), [4, 2, 7, 1, 3, 6, 9]);
