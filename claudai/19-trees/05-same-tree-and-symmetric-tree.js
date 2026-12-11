/**
 * ==========================================================================
 * Trees | Q05: Same Tree and Symmetric Tree
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    (a) Same Tree: given roots p and q, return true if the two trees have
 *        the same shape AND the same values.
 *    (b) Symmetric Tree: given one root, return true if the tree is a mirror
 *        of itself around its center.
 *
 *    Examples:
 *      isSameTree([1,2,3], [1,2,3])      => true
 *      isSameTree([1,2], [1,null,2])     => false  (shape differs)
 *      isSymmetric([1,2,2,3,4,4,3])      => true
 *              1
 *            /   \
 *           2     2
 *          / \   / \
 *         3   4 4   3
 *      isSymmetric([1,2,2,null,3,null,3]) => false
 *
 *    Constraints: 0..1000 nodes.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "same" = compare node by node at matching
 *      positions. "Symmetric" = the left subtree is a MIRROR of the right
 *      subtree - so it's "same tree" but comparing left with right crosswise.
 *    - Identifying the expected output: boolean.
 *    - Thinking about a solution: simplest = serialize both trees (including
 *      nulls!) to strings and compare. Better = walk both trees together and
 *      stop at the first difference.
 *    - Edge cases: both empty (true), one empty (false), same values but
 *      different shape, single node (symmetric).
 *
 *    Frontend link: "same tree" is what React's reconciliation and deep-equal
 *    checks (e.g. lodash isEqual on nested objects) do.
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
// 2. APPROACH 1 — BRUTE FORCE (serialize and compare strings)
// ==========================================================================
/*
 * Logic: preorder serialize each tree, writing '#' for null so the SHAPE is
 * captured. Same tree <=> same string.
 * For symmetric: serialize the left subtree normally (N L R) and the right
 * subtree in mirrored order (N R L); they must match.
 *
 * Dry run (same tree) [1,2] vs [1,null,2]:
 *   [1,2]      -> "1,2,#,#,#"
 *   [1,null,2] -> "1,#,2,#,#"   -> different -> false
 *   (Without '#' both would be "1,2" - a false positive!)
 *
 * Time: O(n + m) - always walks BOTH trees fully, even if the roots differ.
 * Space: O(n + m) for the strings.
 */
function serialize(node, mirror = false) {
  if (!node) return '#';
  const first = mirror ? node.right : node.left;
  const second = mirror ? node.left : node.right;
  return `${node.value},${serialize(first, mirror)},${serialize(second, mirror)}`;
}
function isSameTreeSerialize(p, q) {
  return serialize(p) === serialize(q);
}
function isSymmetricSerialize(root) {
  if (!root) return true;
  return serialize(root.left) === serialize(root.right, true);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (simultaneous recursive walk, early exit)
// ==========================================================================
/*
 * Why improve: no strings, and we stop at the FIRST mismatch.
 *
 * Same tree logic:
 *   both null -> true;  one null -> false;  values differ -> false;
 *   else same(p.left, q.left) && same(p.right, q.right)
 *
 * Symmetric logic: isMirror(a, b):
 *   both null -> true; one null -> false; a.value !== b.value -> false;
 *   else isMirror(a.left, b.right) && isMirror(a.right, b.left)   <- crosswise
 *   answer = isMirror(root.left, root.right)
 *
 * Dry run isSymmetric([1,2,2,3,4,4,3]):
 *   | a | b | check                    |
 *   |---|---|--------------------------|
 *   | 2 | 2 | equal -> go outer/inner  |
 *   | 3 | 3 | outer pair equal, leaves |
 *   | 4 | 4 | inner pair equal, leaves |
 *   => true
 *
 * Time: O(min(n, m)) for same tree in the worst case, O(n) for symmetric.
 * Space: O(h) recursion.
 */
function isSameTree(p, q) {
  if (!p && !q) return true;
  if (!p || !q) return false;
  if (p.value !== q.value) return false;
  return isSameTree(p.left, q.left) && isSameTree(p.right, q.right);
}
function isMirror(a, b) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return a.value === b.value && isMirror(a.left, b.right) && isMirror(a.right, b.left);
}
function isSymmetric(root) {
  return !root || isMirror(root.left, root.right);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Iterative with a queue of PAIRS - no recursion.
 *    Same tree: enqueue [p, q]; for each pair, check, then enqueue
 *    [p.left, q.left] and [p.right, q.right].
 *    Symmetric: enqueue [root.left, root.right]; enqueue crosswise pairs.
 */
function isSameTreeIterative(p, q) {
  const queue = [[p, q]];
  for (let i = 0; i < queue.length; i++) {
    const [a, b] = queue[i];
    if (!a && !b) continue;
    if (!a || !b || a.value !== b.value) return false;
    queue.push([a.left, b.left], [a.right, b.right]);
  }
  return true;
}
function isSymmetricIterative(root) {
  if (!root) return true;
  const queue = [[root.left, root.right]];
  for (let i = 0; i < queue.length; i++) {
    const [a, b] = queue[i];
    if (!a && !b) continue;
    if (!a || !b || a.value !== b.value) return false;
    queue.push([a.left, b.right], [a.right, b.left]);
  }
  return true;
}

/*
 * B) Reuse other functions: symmetric <=> isSameTree(root.left, invertCopy(root.right)).
 *    Pros: shows code reuse. Cons: builds an extra tree (O(n) memory).
 */
function mirrorCopy(node) {
  return node ? new TreeNode(node.value, mirrorCopy(node.right), mirrorCopy(node.left)) : null;
}
function isSymmetricViaInvert(root) {
  return !root || isSameTree(root.left, mirrorCopy(root.right));
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW: the recursive versions (approach 2) -
 * 4 lines each, early exit, and the symmetric one is just "same tree,
 * crosswise". Mention the iterative pair-queue if asked about deep trees.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Is tree t a subtree of tree s?" -> for every node in s, check
 *    isSameTree(node, t). O(n*m); serialize + substring search can do better.
 * 2. "Deep-equal two JS objects." -> same idea on object keys: same key sets,
 *    recurse into values, handle arrays, null, Date, cycles.
 * 3. "Why do you need '#' in serialization?" -> without null markers two
 *    different shapes can give the same string.
 * 4. "Are two trees 'flip equivalent' (can swap children at any node)?" ->
 *    (same(l,l) && same(r,r)) || (same(l,r) && same(r,l)) recursively.
 * 5. "Values are objects?" -> compare with a custom equality function.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Checking `p.value === q.value` before checking for null -> TypeError.
 * 2. Symmetric: comparing a.left with b.left (that's "same", not "mirror").
 * 3. Comparing only inorder arrays - different trees can give the same
 *    inorder: [1,2] (2 is left child of 1) and [2,null,1] (1 is right child
 *    of 2) both have inorder [2,1]. Not enough to prove equality.
 * 4. Using `||` instead of `&&` when combining the recursive results.
 * 5. Serializing without null markers.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const sameCases = [
  [[1, 2, 3], [1, 2, 3], true],
  [[1, 2], [1, null, 2], false],
  [[1, 2, 1], [1, 1, 2], false],
  [[], [], true],
  [[1], [], false],
];
for (const fn of [isSameTreeSerialize, isSameTree, isSameTreeIterative]) {
  for (const [a, b, expected] of sameCases) {
    check(`${fn.name}(${JSON.stringify(a)}, ${JSON.stringify(b)})`, fn(buildTree(a), buildTree(b)), expected);
  }
}

const symCases = [
  [[1, 2, 2, 3, 4, 4, 3], true],
  [[1, 2, 2, null, 3, null, 3], false],
  [[], true],
  [[1], true],
  [[1, 2, 3], false],
  [[1, 2, 2, 2, null, 2], false],
];
for (const fn of [isSymmetricSerialize, isSymmetric, isSymmetricIterative, isSymmetricViaInvert]) {
  for (const [arr, expected] of symCases) {
    check(`${fn.name}(${JSON.stringify(arr)})`, fn(buildTree(arr)), expected);
  }
}
