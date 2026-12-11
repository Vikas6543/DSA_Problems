/**
 * ==========================================================================
 * Trees | Q01: Binary Tree Basics and DFS Traversals (pre/in/post order)
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a binary tree and return its values in:
 *      - Preorder  : Node, Left, Right   (N L R)
 *      - Inorder   : Left, Node, Right   (L N R)
 *      - Postorder : Left, Right, Node   (L R N)
 *    Implement each recursively AND iteratively (with an explicit stack).
 *
 *    Example tree (built from level-order array [1, 2, 3, 4, 5, null, 6]):
 *              1
 *            /   \
 *           2     3
 *          / \     \
 *         4   5     6
 *      preorder  => [1, 2, 4, 5, 3, 6]
 *      inorder   => [4, 2, 5, 1, 3, 6]
 *      postorder => [4, 5, 2, 6, 3, 1]
 *
 *    Constraints: 0..10^4 nodes.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Vocabulary: root (top), leaf (no children), height/depth, subtree.
 *      A binary tree node has at most 2 children: left and right.
 *    - Understanding the question: "pre/in/post" tells you WHEN you record
 *      the node relative to visiting its children. Memory trick: the name
 *      is the position of N.
 *    - Identifying the expected output: array of values.
 *    - Thinking about a solution: recursion is the natural fit (a tree is
 *      "a node + two smaller trees"). Iterative versions replace the call
 *      stack with our own array stack - asked to check you understand what
 *      recursion does internally, and to avoid stack overflow on deep trees.
 *    - Edge cases: empty tree (null), single node, skewed tree (like a
 *      linked list - recursion depth = n).
 *
 *    Where you meet this as a frontend dev: the DOM is a tree; React renders
 *    a component tree depth-first; ASTs in Babel/ESLint are walked with DFS.
 *    Inorder of a Binary SEARCH Tree gives sorted values (see Q06/Q07).
 */

class TreeNode {
  constructor(value, left = null, right = null) {
    this.value = value;
    this.left = left;
    this.right = right;
  }
}
// Build from LeetCode-style level-order array, null = missing child.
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
// 2. APPROACH 1 — BRUTE FORCE (recursive traversals)
// ==========================================================================
/*
 * Logic: a helper `walk(node)` returns immediately for null; otherwise it
 * records the node and recurses left and right in the required order.
 * (For trees, recursion IS the straightforward first solution.)
 *
 * Dry run (preorder) on the example tree:
 *   | call    | action           | result so far        |
 *   |---------|------------------|----------------------|
 *   | walk(1) | push 1, go left  | [1]                  |
 *   | walk(2) | push 2, go left  | [1,2]                |
 *   | walk(4) | push 4, no kids  | [1,2,4]              |
 *   | walk(5) | push 5           | [1,2,4,5]            |
 *   | walk(3) | push 3, right    | [1,2,4,5,3]          |
 *   | walk(6) | push 6           | [1,2,4,5,3,6]        |
 *
 * Time: O(n) - each node visited once. Space: O(h) call stack, h = height
 * (log n for balanced trees, n for a skewed tree).
 */
function preorderRecursive(root) {
  const out = [];
  (function walk(node) {
    if (!node) return;
    out.push(node.value); // N
    walk(node.left); // L
    walk(node.right); // R
  })(root);
  return out;
}
function inorderRecursive(root) {
  const out = [];
  (function walk(node) {
    if (!node) return;
    walk(node.left);
    out.push(node.value);
    walk(node.right);
  })(root);
  return out;
}
function postorderRecursive(root) {
  const out = [];
  (function walk(node) {
    if (!node) return;
    walk(node.left);
    walk(node.right);
    out.push(node.value);
  })(root);
  return out;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (iterative with an explicit stack)
// ==========================================================================
/*
 * Why: same O(n) time, but no risk of "Maximum call stack size exceeded" on
 * a very deep tree, and interviewers often ask "now without recursion".
 *
 * PREORDER: push root. Pop a node, record it, push RIGHT then LEFT (stack is
 * LIFO, so left comes out first).
 *   Dry run: stack [1] -> pop 1, push 3,2 -> pop 2, push 5,4 -> pop 4 ->
 *   pop 5 -> pop 3, push 6 -> pop 6. Output 1 2 4 5 3 6.
 *
 * INORDER: go as far left as possible pushing nodes. Pop one, record it,
 * then move to its right child and repeat.
 *   | cur  | stack    | output      |
 *   |------|----------|-------------|
 *   | 1..4 | [1,2,4]  |             |  (slide left)
 *   | null | [1,2]    | 4           |  pop 4, cur = 4.right (null)
 *   | null | [1]      | 4 2         |  pop 2, cur = 5
 *   | 5    | [1,5]->[1]| 4 2 5      |
 *   | null | []       | 4 2 5 1     |  pop 1, cur = 3
 *   | 3    | [3] -> []| ... 3       |  cur = 6 -> ... 6
 *
 * POSTORDER (two-stack / reverse trick): do a modified preorder N R L
 * (push left before right), then reverse the result -> L R N.
 *
 * Time: O(n). Space: O(h) for the stack (O(n) for the reversed array in postorder).
 */
function preorderIterative(root) {
  if (!root) return [];
  const out = [];
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    out.push(node.value);
    if (node.right) stack.push(node.right);
    if (node.left) stack.push(node.left);
  }
  return out;
}
function inorderIterative(root) {
  const out = [];
  const stack = [];
  let cur = root;
  while (cur || stack.length) {
    while (cur) {
      stack.push(cur);
      cur = cur.left;
    }
    cur = stack.pop();
    out.push(cur.value);
    cur = cur.right;
  }
  return out;
}
function postorderIterative(root) {
  if (!root) return [];
  const out = [];
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    out.push(node.value); // N
    if (node.left) stack.push(node.left);
    if (node.right) stack.push(node.right); // R popped before L -> N R L
  }
  return out.reverse(); // L R N
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Postorder with ONE stack and a `lastVisited` pointer (true iterative,
 *    no reverse). Only pop a node once its right subtree is done.
 *    Pros: real streaming postorder. Cons: trickier; easy to get wrong.
 */
function postorderOneStack(root) {
  const out = [];
  const stack = [];
  let cur = root;
  let lastVisited = null;
  while (cur || stack.length) {
    while (cur) {
      stack.push(cur);
      cur = cur.left;
    }
    const top = stack[stack.length - 1];
    if (top.right && top.right !== lastVisited) {
      cur = top.right; // right subtree not done yet
    } else {
      out.push(top.value);
      lastVisited = stack.pop();
    }
  }
  return out;
}

/*
 * B) Generator-based traversal: lazily yield values (handy for "find first
 *    match then stop" without walking the whole tree).
 */
function* inorderGenerator(node) {
  if (!node) return;
  yield* inorderGenerator(node.left);
  yield node.value;
  yield* inorderGenerator(node.right);
}

/*
 * C) Morris inorder traversal - O(1) extra space by temporarily threading
 *    right pointers to the inorder successor. Mention it as an advanced
 *    option; rarely required to code.
 */
function inorderMorris(root) {
  const out = [];
  let cur = root;
  while (cur) {
    if (!cur.left) {
      out.push(cur.value);
      cur = cur.right;
    } else {
      let pred = cur.left;
      while (pred.right && pred.right !== cur) pred = pred.right;
      if (!pred.right) {
        pred.right = cur; // create temporary thread
        cur = cur.left;
      } else {
        pred.right = null; // remove thread, restore tree
        out.push(cur.value);
        cur = cur.right;
      }
    }
  }
  return out;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW: write the recursive version first (fast,
 * clear). If asked "without recursion", preorder and inorder iterative are
 * must-knows; for postorder use the reverse trick and explain why it works.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Which traversal gives sorted output for a BST?" -> inorder.
 * 2. "Which traversal to copy/serialize a tree?" -> preorder (root first, so
 *    you can rebuild top-down).
 * 3. "Which traversal to delete/free a tree or compute folder sizes?" ->
 *    postorder (children before parent).
 * 4. "Rebuild a tree from preorder + inorder." -> preorder[0] is root; find
 *    it in inorder to split left/right subtrees; recurse (use a Map for O(1) lookup).
 * 5. "What is the space complexity of recursion?" -> O(h) call stack.
 * 6. "DFS vs BFS?" -> DFS uses a stack (deep first), BFS a queue (level by
 *    level, see Q02).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Iterative preorder pushing left before right -> outputs N R L.
 * 2. Forgetting the null base case -> "Cannot read properties of null".
 * 3. Creating `out = []` inside the recursive function -> each call has its
 *    own array; results lost. Use an outer array or concat return values.
 * 4. Inorder iterative loop condition `while (stack.length)` only -> exits
 *    immediately because the stack starts empty. Use `cur || stack.length`.
 * 5. Morris traversal: forgetting to remove the thread -> tree left corrupted.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const trees = [
  { arr: [1, 2, 3, 4, 5, null, 6], pre: [1, 2, 4, 5, 3, 6], ino: [4, 2, 5, 1, 3, 6], post: [4, 5, 2, 6, 3, 1] },
  { arr: [], pre: [], ino: [], post: [] },
  { arr: [7], pre: [7], ino: [7], post: [7] },
  { arr: [1, null, 2, 3], pre: [1, 2, 3], ino: [1, 3, 2], post: [3, 2, 1] },
];
for (const t of trees) {
  const root = buildTree(t.arr);
  const label = JSON.stringify(t.arr);
  check(`preorderRecursive ${label}`, preorderRecursive(root), t.pre);
  check(`preorderIterative ${label}`, preorderIterative(root), t.pre);
  check(`inorderRecursive ${label}`, inorderRecursive(root), t.ino);
  check(`inorderIterative ${label}`, inorderIterative(root), t.ino);
  check(`inorderGenerator ${label}`, [...inorderGenerator(root)], t.ino);
  check(`inorderMorris ${label}`, inorderMorris(root), t.ino);
  check(`inorder after Morris (tree restored) ${label}`, inorderRecursive(root), t.ino);
  check(`postorderRecursive ${label}`, postorderRecursive(root), t.post);
  check(`postorderIterative ${label}`, postorderIterative(root), t.post);
  check(`postorderOneStack ${label}`, postorderOneStack(root), t.post);
}
