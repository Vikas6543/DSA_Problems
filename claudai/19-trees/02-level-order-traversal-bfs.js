/**
 * ==========================================================================
 * Trees | Q02: Level Order Traversal (BFS)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given the root of a binary tree, return its values level by level, from
 *    left to right, as an array of arrays.
 *
 *    Example:
 *              3
 *            /   \
 *           9     20
 *                /  \
 *               15   7
 *      => [[3], [9, 20], [15, 7]]
 *
 *      [1]   => [[1]]
 *      []    => []
 *
 *    Constraints: 0..2000 nodes.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "level by level" = Breadth-First Search.
 *      Ask: return grouped levels or a flat list? Left-to-right or zigzag?
 *    - Identifying the expected output: number[][] - one inner array per depth.
 *    - Thinking about a solution: BFS uses a QUEUE (first in, first out):
 *      take a node from the front, add its children to the back. The trick to
 *      group by level: at the start of each level, the queue holds EXACTLY
 *      that level's nodes, so record `levelSize = queue.length` and process
 *      that many.
 *      Simple alternative: DFS while passing `depth`, push into result[depth].
 *    - Edge cases: empty tree, single node, skewed tree, missing children.
 *
 *    JS gotcha: array.shift() is O(n) (re-indexes the array). For big trees
 *    use a head index instead of shift (shown in the optimized version).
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
// 2. APPROACH 1 — BRUTE FORCE (one level at a time, building a new array)
// ==========================================================================
/*
 * Logic: keep `current` = array of nodes at this level. Record their values,
 * then build `next` = all their children. Repeat while `current` is non-empty.
 * Easy to reason about because each level is its own array.
 *
 * Dry run on the example:
 *   | current      | values  | next          |
 *   |--------------|---------|---------------|
 *   | [3]          | [3]     | [9, 20]       |
 *   | [9, 20]      | [9, 20] | [15, 7]       |
 *   | [15, 7]      | [15, 7] | []            |
 *
 * Time: O(n) - each node handled once. Space: O(w) - w = max width of the
 * tree (up to n/2 for the last level of a full tree).
 * (Not really "slow" - but it allocates a new array per level.)
 */
function levelOrderLevelArrays(root) {
  const result = [];
  let current = root ? [root] : [];
  while (current.length) {
    result.push(current.map((n) => n.value));
    const next = [];
    for (const node of current) {
      if (node.left) next.push(node.left);
      if (node.right) next.push(node.right);
    }
    current = next;
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (single queue + level size, O(1) dequeue)
// ==========================================================================
/*
 * Logic: one queue array plus a `head` index (instead of shift()).
 *   while head < queue.length:
 *     levelSize = queue.length - head
 *     loop levelSize times: node = queue[head++], record, enqueue children
 *     push this level's values
 *
 * Dry run:
 *   | queue (from head) | levelSize | level    |
 *   |-------------------|-----------|----------|
 *   | [3]               | 1         | [3]      |
 *   | [9, 20]           | 2         | [9, 20]  |
 *   | [15, 7]           | 2         | [15, 7]  |
 *
 * Time: O(n) - true O(1) per dequeue. With shift() it can degrade to O(n^2)
 * on huge trees. Space: O(n) - the queue array keeps processed nodes too
 * (fine; reset/slice if memory matters).
 * WHY levelSize works: when a level starts, everything in the queue belongs
 * to it; children added during the loop sit AFTER them.
 */
function levelOrderBFS(root) {
  if (!root) return [];
  const result = [];
  const queue = [root];
  let head = 0;
  while (head < queue.length) {
    const levelSize = queue.length - head;
    const level = [];
    for (let i = 0; i < levelSize; i++) {
      const node = queue[head++];
      level.push(node.value);
      if (node.left) queue.push(node.left);
      if (node.right) queue.push(node.right);
    }
    result.push(level);
  }
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) DFS with depth: preorder walk; result[depth] collects values. Since we
 *    go left before right, each level is filled left to right.
 *    Pros: short, recursive. Cons: O(h) stack; not "real" BFS (can't stop
 *    early at the first level that matches something).
 */
function levelOrderDFS(root) {
  const result = [];
  (function walk(node, depth) {
    if (!node) return;
    (result[depth] ||= []).push(node.value);
    walk(node.left, depth + 1);
    walk(node.right, depth + 1);
  })(root, 0);
  return result;
}

/*
 * B) Zigzag level order (very common variation): reverse every other level.
 */
function zigzagLevelOrder(root) {
  return levelOrderBFS(root).map((level, i) => (i % 2 ? level.reverse() : level));
}

/*
 * C) Right side view: the LAST value of each level.
 */
function rightSideView(root) {
  return levelOrderBFS(root).map((level) => level[level.length - 1]);
}

/*
 * D) Flat BFS with shift() - the version most people write first. Fine for
 *    small inputs; mention the O(n) shift cost.
 */
function bfsFlat(root) {
  if (!root) return [];
  const out = [];
  const queue = [root];
  while (queue.length) {
    const node = queue.shift();
    out.push(node.value);
    if (node.left) queue.push(node.left);
    if (node.right) queue.push(node.right);
  }
  return out;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW: the queue + levelSize version (approach
 * 2). It's the template for a whole family of problems (min depth, right
 * view, zigzag, level averages). Say out loud that you use an index instead
 * of shift() for O(1) dequeue - it shows JS-specific awareness.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Zigzag order." -> 3B, or push to front/back of the level alternately.
 * 2. "Right side view of the tree." -> last element per level (3C).
 * 3. "Average of each level." -> sum / levelSize inside the loop.
 * 4. "Minimum depth." -> BFS and return at the FIRST leaf - BFS finds it
 *    without exploring deeper levels.
 * 5. "Bottom-up level order." -> reverse the result (or unshift levels).
 * 6. "Where is BFS used in frontend?" -> finding the nearest matching
 *    element in a DOM subtree, shortest path in a grid game, breadcrumb
 *    levels in a menu tree.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using `queue.length` directly in the for-loop condition while pushing
 *    children -> the loop keeps growing and levels merge. Save levelSize first.
 * 2. Using a stack (pop) instead of a queue -> that is DFS, not BFS.
 * 3. Enqueuing null children and then reading null.value.
 * 4. Returning [[]] for an empty tree instead of [].
 * 5. Using shift() on a 100k-node tree -> quadratic time.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const cases = [
  [[3, 9, 20, null, null, 15, 7], [[3], [9, 20], [15, 7]]],
  [[1], [[1]]],
  [[], []],
  [[1, 2, 3, 4, null, null, 5], [[1], [2, 3], [4, 5]]],
  [[1, 2, null, 3, null, 4], [[1], [2], [3], [4]]], // left-skewed
];
for (const fn of [levelOrderLevelArrays, levelOrderBFS, levelOrderDFS]) {
  for (const [arr, expected] of cases) {
    check(`${fn.name}(${JSON.stringify(arr)})`, fn(buildTree(arr)), expected);
  }
}
check('zigzag', zigzagLevelOrder(buildTree([3, 9, 20, null, null, 15, 7])), [[3], [20, 9], [15, 7]]);
check('rightSideView', rightSideView(buildTree([1, 2, 3, null, 5, null, 4])), [1, 3, 4]);
check('bfsFlat', bfsFlat(buildTree([3, 9, 20, null, null, 15, 7])), [3, 9, 20, 15, 7]);
