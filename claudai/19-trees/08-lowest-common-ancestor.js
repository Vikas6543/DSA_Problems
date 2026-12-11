/**
 * ==========================================================================
 * Trees | Q08: Lowest Common Ancestor (binary tree and BST)
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given a binary tree and two nodes p and q, return their Lowest Common
 *    Ancestor (LCA): the deepest node that has BOTH p and q as descendants
 *    (a node is allowed to be a descendant of itself).
 *
 *    Example tree [3,5,1,6,2,0,8,null,null,7,4]:
 *                3
 *             /     \
 *            5       1
 *           / \     / \
 *          6   2   0   8
 *             / \
 *            7   4
 *      LCA(5, 1) => 3
 *      LCA(5, 4) => 5   (5 is an ancestor of 4, and of itself)
 *      LCA(7, 8) => 3
 *
 *    Constraints: all values unique; p and q exist in the tree (ask!).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: walk up from p and from q - where the two
 *      paths first meet is the LCA. Ask: are p and q guaranteed to exist? Is
 *      it a BST (then there is a faster trick)? Do nodes have parent pointers?
 *    - Identifying the expected output: a NODE.
 *    - Thinking about a solution:
 *        Brute force: find the root->p path and root->q path, compare them;
 *          the last common node is the LCA.
 *        Optimized (one pass): recursively ask each subtree "did you find p
 *          or q?". If the left subtree found one and the right subtree found
 *          the other, the current node is the LCA. If only one side found
 *          something, pass it up.
 *        BST: if both values are smaller go left, both bigger go right,
 *          otherwise the current node splits them -> LCA.
 *    - Edge cases: p is an ancestor of q, p === q, p or q missing, root is LCA.
 *
 *    Frontend link: the DOM has `node.contains()` and parent pointers; finding
 *    the common container of two elements (e.g. for a text selection range -
 *    Range.commonAncestorContainer) is exactly LCA with parent pointers.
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
function findNode(root, value) {
  if (!root) return null;
  if (root.value === value) return root;
  return findNode(root.left, value) || findNode(root.right, value);
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (find both paths, compare)
// ==========================================================================
/*
 * Logic: DFS to build the path (array of nodes) from root to p, same for q.
 * Walk both arrays together while they agree; the last agreeing node is LCA.
 *
 * Dry run LCA(7, 8):
 *   pathTo(7) = [3, 5, 2, 7]
 *   pathTo(8) = [3, 1, 8]
 *   | i | p-path | q-path | same? |
 *   |---|--------|--------|-------|
 *   | 0 | 3      | 3      | yes   |
 *   | 1 | 5      | 1      | no -> LCA = 3
 *
 * Time: O(n) - two DFS passes plus a compare. Space: O(h) for each path
 * (and the recursion). Fine, but two passes and extra arrays.
 */
function pathTo(root, target, path = []) {
  if (!root) return null;
  path.push(root);
  if (root === target) return path;
  if (pathTo(root.left, target, path) || pathTo(root.right, target, path)) return path;
  path.pop(); // backtrack: target is not under this node
  return null;
}
function lcaPaths(root, p, q) {
  const pathP = pathTo(root, p);
  const pathQ = pathTo(root, q);
  if (!pathP || !pathQ) return null;
  let lca = null;
  for (let i = 0; i < Math.min(pathP.length, pathQ.length); i++) {
    if (pathP[i] !== pathQ[i]) break;
    lca = pathP[i];
  }
  return lca;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (single recursive pass)
// ==========================================================================
/*
 * Why improve: one traversal, no path arrays.
 *
 * Logic: lca(node):
 *   if node is null, p, or q -> return node   (found something / nothing)
 *   left  = lca(node.left)
 *   right = lca(node.right)
 *   if left and right are both non-null -> node is the split point -> return node
 *   otherwise return whichever is non-null (pass the finding upward)
 *
 * Dry run LCA(7, 4):
 *   | node | left result | right result | returns |
 *   |------|-------------|--------------|---------|
 *   | 7    | (is p)      |              | 7       |
 *   | 4    | (is q)      |              | 4       |
 *   | 2    | 7           | 4            | 2  <- both sides found -> LCA
 *   | 6    | null        | null         | null    |
 *   | 5    | null (6)    | 2            | 2       |
 *   | 1    | null        | null         | null    |
 *   | 3    | 2           | null         | 2       |
 *   => 2
 *
 * LCA(5, 4): at node 5 we return 5 immediately (it IS p) without looking
 * below. That's correct ONLY because q is guaranteed to exist: if q isn't
 * in the right part of the tree, it must be under 5.
 *
 * Time: O(n). Space: O(h).
 */
function lowestCommonAncestor(root, p, q) {
  if (!root || root === p || root === q) return root;
  const left = lowestCommonAncestor(root.left, p, q);
  const right = lowestCommonAncestor(root.right, p, q);
  if (left && right) return root;
  return left || right;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) BST version - use ordering, no full traversal. O(h) time, O(1) space.
 */
function lcaBST(root, p, q) {
  let cur = root;
  while (cur) {
    if (p.value < cur.value && q.value < cur.value) cur = cur.left;
    else if (p.value > cur.value && q.value > cur.value) cur = cur.right;
    else return cur; // they split here (or one of them is cur)
  }
  return null;
}

/*
 * B) Parent pointers (like the DOM): build a parent Map with BFS, collect
 *    all ancestors of p into a Set, then walk up from q until you hit one.
 *    Pros: iterative, mirrors DOM parentNode. Cons: O(n) extra memory.
 */
function lcaParentMap(root, p, q) {
  const parent = new Map([[root, null]]);
  const queue = [root];
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    for (const child of [node.left, node.right]) {
      if (child) {
        parent.set(child, node);
        queue.push(child);
      }
    }
  }
  if (!parent.has(p) || !parent.has(q)) return null;
  const ancestors = new Set();
  for (let n = p; n; n = parent.get(n)) ancestors.add(n);
  for (let n = q; n; n = parent.get(n)) if (ancestors.has(n)) return n;
  return null;
}

/*
 * C) Safe version when p or q may NOT exist: count how many targets were
 *    actually found and return null unless both were.
 */
function lcaSafe(root, p, q) {
  let found = 0;
  function dfs(node) {
    if (!node) return null;
    const left = dfs(node.left);
    const right = dfs(node.right); // always explore fully (no early return)
    const isTarget = node === p || node === q;
    if (isTarget) found++;
    if (isTarget || (left && right)) return node;
    return left || right;
  }
  const result = dfs(root);
  return found === (p === q ? 1 : 2) ? result : null;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW: approach 2 for a general binary tree
 * (8 lines, O(n)). If the interviewer says BST, use approach 3A and say why
 * it's O(h). Mention the "both must exist" assumption explicitly.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "What if p or q might not be in the tree?" -> 3C (don't short-circuit).
 * 2. "Nodes have parent pointers but you don't get the root." -> like
 *    intersection of two linked lists: walk up both, switching starts.
 * 3. "LCA of many nodes?" -> same recursion, check membership in a Set.
 * 4. "Distance between two nodes?" -> depth(p) + depth(q) - 2*depth(lca).
 * 5. "Common ancestor of two DOM elements?" -> walk up a.parentElement
 *    while !ancestor.contains(b).
 * 6. "Why is the BST version O(h) and not O(n)?" -> each step discards one
 *    entire subtree.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Comparing values instead of node references when values may repeat.
 * 2. Using the short-circuit recursion when p/q may not exist -> returns p
 *    even if q is missing.
 * 3. BST version: using <= / >= so that when cur equals p you keep moving
 *    instead of returning cur.
 * 4. Path approach: forgetting to pop on backtrack -> path contains wrong
 *    branches.
 * 5. Returning `left && right` (a boolean-ish) instead of the node.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}
const val = (n) => (n ? n.value : null);

const root = buildTree([3, 5, 1, 6, 2, 0, 8, null, null, 7, 4]);
const pairs = [
  [5, 1, 3],
  [5, 4, 5],
  [7, 8, 3],
  [7, 4, 2],
  [6, 6, 6],
  [0, 8, 1],
];
for (const fn of [lcaPaths, lowestCommonAncestor, lcaParentMap, lcaSafe]) {
  for (const [a, b, expected] of pairs) {
    check(`${fn.name}(${a}, ${b})`, val(fn(root, findNode(root, a), findNode(root, b))), expected);
  }
}
const outsider = new TreeNode(99);
check('lcaSafe with missing node', lcaSafe(root, findNode(root, 5), outsider), null);
check('lcaPaths with missing node', lcaPaths(root, findNode(root, 5), outsider), null);
console.log(
  'INFO - lowestCommonAncestor with a missing node returns',
  val(lowestCommonAncestor(root, findNode(root, 5), outsider)),
  '(assumes both exist)'
);

const bst = buildTree([6, 2, 8, 0, 4, 7, 9, null, null, 3, 5]);
const bstCases = [
  [2, 8, 6],
  [2, 4, 2],
  [3, 5, 4],
  [7, 9, 8],
];
for (const [a, b, expected] of bstCases) {
  check(`lcaBST(${a}, ${b})`, val(lcaBST(bst, findNode(bst, a), findNode(bst, b))), expected);
}
