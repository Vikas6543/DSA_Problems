/**
 * ==========================================================================
 * Trees | Q06: Binary Search Tree - Insert, Search, Delete
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement a Binary Search Tree (BST) with:
 *      insert(value)  -> add a value (ignore duplicates)
 *      search(value)  -> true/false (or the node)
 *      delete(value)  -> remove a value if present
 *      min()/max(), inorder() -> sorted array
 *
 *    BST rule: for every node, ALL values in the left subtree are smaller and
 *    ALL values in the right subtree are larger.
 *
 *    Example: insert 50, 30, 70, 20, 40, 60, 80
 *              50
 *            /    \
 *          30      70
 *         /  \    /  \
 *        20  40  60  80
 *      search(60) => true, search(65) => false
 *      delete(30) => inorder [20, 40, 50, 60, 70, 80]
 *
 *    Constraints: numbers; duplicates ignored (ask interviewer).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the BST rule lets us throw away HALF the
 *      tree at each step (like binary search on a sorted array). Ask: how to
 *      treat duplicates? Is the tree balanced?
 *    - Identifying the expected output: a class; inorder() for testing.
 *    - Thinking about a solution: brute force would be to keep a sorted array
 *      (insert = splice, O(n)). The BST makes search/insert O(h).
 *      Delete is the tricky one - 3 cases:
 *        1. leaf -> just remove it
 *        2. one child -> replace node with that child
 *        3. two children -> copy the inorder SUCCESSOR (smallest value in the
 *           right subtree) into the node, then delete the successor from the
 *           right subtree.
 *    - Edge cases: empty tree, delete root, delete missing value, duplicate
 *      insert, skewed tree (sorted inserts -> becomes a linked list, O(n)).
 */

class TreeNode {
  constructor(value, left = null, right = null) {
    this.value = value;
    this.left = left;
    this.right = right;
  }
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (sorted array "set")
// ==========================================================================
/*
 * Logic: keep values in a sorted array. Search with binary search (O(log n)),
 * but insert/delete must shift elements (splice) -> O(n).
 *
 * Dry run insert 50, 30, 70, 40:
 *   [50] -> [30,50] -> [30,50,70] -> [30,40,50,70]  (40 spliced at index 1)
 *
 * Time: search O(log n), insert/delete O(n) because of shifting.
 * Space: O(n).
 * Why a BST is better: insert/delete become O(log n) on a balanced tree.
 */
class SortedArraySet {
  constructor() {
    this.items = [];
  }
  lowerBound(value) {
    let lo = 0;
    let hi = this.items.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.items[mid] < value) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  insert(value) {
    const i = this.lowerBound(value);
    if (this.items[i] !== value) this.items.splice(i, 0, value);
    return this;
  }
  search(value) {
    return this.items[this.lowerBound(value)] === value;
  }
  delete(value) {
    const i = this.lowerBound(value);
    if (this.items[i] === value) this.items.splice(i, 1);
    return this;
  }
  inorder() {
    return [...this.items];
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Binary Search Tree)
// ==========================================================================
/*
 * insert (iterative): walk from root; go left if smaller, right if bigger;
 *   attach at the first empty spot.
 * search (iterative): same walk; stop when found or null.
 * delete (recursive, returns the new subtree root):
 *   - value < node -> node.left = delete(node.left)
 *   - value > node -> node.right = delete(node.right)
 *   - found:
 *       no left  -> return node.right   (covers leaf AND one-child cases)
 *       no right -> return node.left
 *       two kids -> successor = min of right subtree; node.value = successor;
 *                   node.right = delete(node.right, successor)
 *
 * Dry run delete(30) on the example tree:
 *   | node | action                                         |
 *   |------|------------------------------------------------|
 *   | 50   | 30 < 50 -> go left                             |
 *   | 30   | found, 2 children. min of right subtree = 40   |
 *   |      | 30 becomes 40; delete 40 from right subtree    |
 *   | 40   | leaf -> return null (40's old spot is empty)   |
 *   Tree: 50(40(20, -), 70(60, 80))  inorder [20,40,50,60,70,80]
 *
 * Time: O(h) for insert/search/delete; h = log n if balanced, n if skewed.
 * Space: O(1) for iterative insert/search, O(h) for recursive delete.
 * WHY the successor: it is the smallest value bigger than the node, so
 * putting it in the node's place keeps the BST rule for both sides.
 */
class BST {
  constructor() {
    this.root = null;
  }

  insert(value) {
    const node = new TreeNode(value);
    if (!this.root) {
      this.root = node;
      return this;
    }
    let cur = this.root;
    while (true) {
      if (value === cur.value) return this; // ignore duplicates
      if (value < cur.value) {
        if (!cur.left) { cur.left = node; return this; }
        cur = cur.left;
      } else {
        if (!cur.right) { cur.right = node; return this; }
        cur = cur.right;
      }
    }
  }

  search(value) {
    let cur = this.root;
    while (cur) {
      if (value === cur.value) return true;
      cur = value < cur.value ? cur.left : cur.right;
    }
    return false;
  }

  min(node = this.root) {
    if (!node) return null;
    while (node.left) node = node.left;
    return node.value;
  }

  max(node = this.root) {
    if (!node) return null;
    while (node.right) node = node.right;
    return node.value;
  }

  delete(value) {
    const remove = (node, val) => {
      if (!node) return null; // not found
      if (val < node.value) {
        node.left = remove(node.left, val);
      } else if (val > node.value) {
        node.right = remove(node.right, val);
      } else {
        if (!node.left) return node.right;
        if (!node.right) return node.left;
        const successor = this.min(node.right);
        node.value = successor;
        node.right = remove(node.right, successor);
      }
      return node;
    };
    this.root = remove(this.root, value);
    return this;
  }

  inorder() {
    const out = [];
    (function walk(n) {
      if (!n) return;
      walk(n.left);
      out.push(n.value);
      walk(n.right);
    })(this.root);
    return out;
  }

  height(node = this.root) {
    return node ? 1 + Math.max(this.height(node.left), this.height(node.right)) : 0;
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Recursive insert and search (functional style, return the subtree root).
 *    Pros: short, symmetrical with delete. Cons: O(h) stack.
 */
function insertRecursive(node, value) {
  if (!node) return new TreeNode(value);
  if (value < node.value) node.left = insertRecursive(node.left, value);
  else if (value > node.value) node.right = insertRecursive(node.right, value);
  return node;
}
function searchRecursive(node, value) {
  if (!node) return false;
  if (value === node.value) return true;
  return value < node.value ? searchRecursive(node.left, value) : searchRecursive(node.right, value);
}

/*
 * B) Build a BALANCED BST from a sorted array: middle element becomes root,
 *    recurse on halves. Height = O(log n). Fixes the "sorted inserts make a
 *    linked list" problem when you have all data up front.
 */
function sortedArrayToBST(arr, lo = 0, hi = arr.length - 1) {
  if (lo > hi) return null;
  const mid = (lo + hi) >> 1;
  return new TreeNode(arr[mid], sortedArrayToBST(arr, lo, mid - 1), sortedArrayToBST(arr, mid + 1, hi));
}

/*
 * C) Kth smallest: inorder traversal and stop at the kth value.
 */
function kthSmallest(root, k) {
  const stack = [];
  let cur = root;
  while (cur || stack.length) {
    while (cur) { stack.push(cur); cur = cur.left; }
    cur = stack.pop();
    if (--k === 0) return cur.value;
    cur = cur.right;
  }
  return null;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW: iterative insert/search (no stack risk)
 * and recursive delete (the 3 cases read clearly). Always state that the
 * complexity is O(h), and that h can be n if the tree is not balanced
 * (self-balancing trees: AVL, Red-Black).
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "What's the worst case?" -> inserting sorted data gives a skewed tree,
 *    O(n) per op. Balanced trees (AVL / Red-Black) guarantee O(log n).
 * 2. "Use predecessor instead of successor in delete?" -> yes, max of left
 *    subtree works equally well.
 * 3. "Find the kth smallest." -> inorder with a counter (3C).
 * 4. "Floor / ceil of a value." -> walk down remembering the best candidate.
 * 5. "Range query: all values between lo and hi." -> inorder but skip left
 *    subtree when node < lo and right subtree when node > hi.
 * 6. "Does JS have a built-in BST?" -> no. Map/Set are hash-based
 *    (insertion-ordered, not sorted).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Delete: not assigning the recursive result back
 *        remove(node.left, val);   // WRONG - link never updated
 *        node.left = remove(node.left, val);  // RIGHT
 * 2. Forgetting to update `this.root` when deleting the root.
 * 3. Two-children case: copying the successor but not deleting it -> duplicate.
 * 4. Successor = node.right (not the MIN of the right subtree).
 * 5. Ignoring duplicates policy -> duplicates go right sometimes, left others.
 * 6. Claiming O(log n) without mentioning it requires a balanced tree.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const values = [50, 30, 70, 20, 40, 60, 80];

for (const Impl of [SortedArraySet, BST]) {
  const t = new Impl();
  values.forEach((v) => t.insert(v));
  t.insert(50); // duplicate
  check(`${Impl.name} inorder`, t.inorder(), [20, 30, 40, 50, 60, 70, 80]);
  check(`${Impl.name} search hit`, t.search(60), true);
  check(`${Impl.name} search miss`, t.search(65), false);
  t.delete(20); // leaf
  check(`${Impl.name} delete leaf`, t.inorder(), [30, 40, 50, 60, 70, 80]);
  t.delete(30); // one child (40)
  check(`${Impl.name} delete one-child`, t.inorder(), [40, 50, 60, 70, 80]);
  t.delete(70); // two children
  check(`${Impl.name} delete two-children`, t.inorder(), [40, 50, 60, 80]);
  t.delete(50); // root
  check(`${Impl.name} delete root`, t.inorder(), [40, 60, 80]);
  t.delete(999); // missing
  check(`${Impl.name} delete missing`, t.inorder(), [40, 60, 80]);
}

const bst = new BST();
check('empty min', bst.min(), null);
check('empty search', bst.search(1), false);
values.forEach((v) => bst.insert(v));
check('min/max', [bst.min(), bst.max()], [20, 80]);
check('balanced height', bst.height(), 3);
const skewed = new BST();
[1, 2, 3, 4, 5].forEach((v) => skewed.insert(v));
check('skewed height (sorted inserts)', skewed.height(), 5);

let r = null;
values.forEach((v) => { r = insertRecursive(r, v); });
check('recursive search', [searchRecursive(r, 40), searchRecursive(r, 45)], [true, false]);

const balanced = new BST();
balanced.root = sortedArrayToBST([1, 2, 3, 4, 5, 6, 7]);
check('sortedArrayToBST inorder', balanced.inorder(), [1, 2, 3, 4, 5, 6, 7]);
check('sortedArrayToBST height', balanced.height(), 3);
check('kthSmallest k=3', kthSmallest(bst.root, 3), 40);
check('kthSmallest k too big', kthSmallest(bst.root, 99), null);
