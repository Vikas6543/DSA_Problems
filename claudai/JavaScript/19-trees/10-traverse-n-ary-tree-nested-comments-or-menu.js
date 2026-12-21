/**
 * ==========================================================================
 * Trees | Q10: Traverse an N-ary Tree (nested comments / menu JSON)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A very common frontend interview task: the backend returns nested data
 *    where every item may have a `children` array (comment threads, nav
 *    menus, file explorers, category trees, org charts). Write functions to:
 *      a) countNodes(tree)         -> total number of items
 *      b) flatten(tree)            -> flat array [{ id, text, depth }] in
 *                                     display order (for a virtualized list)
 *      c) findById(tree, id)       -> the item or null
 *      d) findPath(tree, id)       -> array of ids from root to that item
 *                                     (breadcrumbs / "expand parents")
 *      e) maxDepth(tree)           -> deepest nesting level
 *
 *    Input: an ARRAY of root items (a "forest"), e.g.
 *      [
 *        { id: 1, text: 'Great post', children: [
 *            { id: 2, text: 'Agreed', children: [
 *                { id: 4, text: 'Me too', children: [] } ] },
 *            { id: 3, text: 'Source?' } ] },          <- children may be missing!
 *        { id: 5, text: 'Nice', children: [] }
 *      ]
 *    Expected:
 *      countNodes      => 5
 *      flatten ids     => [1, 2, 4, 3, 5]   depths [0, 1, 2, 1, 0]
 *      findPath(4)     => [1, 2, 4]
 *      maxDepth        => 3
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: it is a tree where each node has 0..N
 *      children instead of left/right. Ask: is the root a single object or an
 *      array? Can `children` be missing/null? How deep can it get (recursion
 *      limits)? Should I mutate the data (no - it's often React state)?
 *    - Identifying the expected output: number / array / node / path array.
 *    - Thinking about a solution: every binary-tree technique carries over -
 *      just loop over `children` instead of calling left/right.
 *        Recursion (DFS) = natural, display order = preorder.
 *        Explicit stack (DFS iterative) = safe for very deep data.
 *        Queue (BFS) = level by level; finds SHALLOW matches first.
 *    - Edge cases: empty array, missing/null children, a single deeply nested
 *      chain (10k levels -> recursion overflow), id not found, duplicate ids.
 *
 *    The DOM part (rendering the tree as nested <ul>) is at the end.
 *    Paste into the browser console / an HTML page to see the DOM part.
 */

const comments = [
  {
    id: 1,
    text: 'Great post',
    children: [
      { id: 2, text: 'Agreed', children: [{ id: 4, text: 'Me too', children: [] }] },
      { id: 3, text: 'Source?' }, // children missing on purpose
    ],
  },
  { id: 5, text: 'Nice', children: [] },
];

// Helper: always get an array, even if children is missing or null.
const kids = (node) => node.children || [];

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive recursion, repeated work / copying)
// ==========================================================================
/*
 * Logic: a typical first attempt:
 *   - count: 1 + sum of counts of children, using reduce.
 *   - flatten: concat arrays returned by each child (creates many temporary
 *     arrays - O(n * depth) copying in the worst case).
 *   - findPath: get ALL paths to ALL nodes, then pick the one ending in id.
 *
 * Dry run flattenNaive(comments):
 *   | node | returns                          |
 *   |------|----------------------------------|
 *   | 4    | [4]                              |
 *   | 2    | [2, ...[4]] = [2,4]              |
 *   | 3    | [3]                              |
 *   | 1    | [1, ...[2,4], ...[3]] = [1,2,4,3]|
 *   | 5    | [5]                              |
 *   root: [1,2,4,3,5]
 *
 * Time: count O(n); flatten O(n * d) due to repeated spreading (d = depth);
 * findPath O(n * d) because it builds every path. Space: O(n * d).
 * Works, but wasteful, and overflows the call stack on extremely deep data.
 */
function countNodesNaive(nodes) {
  return nodes.reduce((total, node) => total + 1 + countNodesNaive(kids(node)), 0);
}
function flattenNaive(nodes, depth = 0) {
  let out = [];
  for (const node of nodes) {
    out = [...out, { id: node.id, text: node.text, depth }, ...flattenNaive(kids(node), depth + 1)];
  }
  return out;
}
function findPathNaive(nodes, id) {
  const allPaths = [];
  (function walk(list, path) {
    for (const node of list) {
      const p = [...path, node.id];
      allPaths.push(p);
      walk(kids(node), p);
    }
  })(nodes, []);
  return allPaths.find((p) => p[p.length - 1] === id) || null;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (single DFS pass, shared accumulators, early exit)
// ==========================================================================
/*
 * Improvements:
 *   - flatten pushes into ONE output array (no spreading) -> O(n).
 *   - findById returns as soon as it finds the node (early exit).
 *   - findPath uses backtracking: push id on the way down, pop on the way up,
 *     return a copy when found -> O(n) time, O(d) memory.
 *   - flattenIterative uses an explicit stack -> no recursion limit.
 *     Push children in REVERSE so the first child is popped first (keeps
 *     display order).
 *
 * Dry run findPath(comments, 4):
 *   | visit | path     | found? |
 *   |-------|----------|--------|
 *   | 1     | [1]      | no     |
 *   | 2     | [1,2]    | no     |
 *   | 4     | [1,2,4]  | YES -> return copy [1,2,4] (3 and 5 never visited)
 *
 * Dry run flattenIterative stack (top on the right):
 *   [5,1] -> pop 1, push 3,2 -> [5,3,2] -> pop 2, push 4 -> [5,3,4]
 *   -> pop 4 -> pop 3 -> pop 5.  Order: 1,2,4,3,5
 *
 * Time: O(n) each. Space: O(d) recursion / stack (plus the output).
 */
function countNodes(nodes) {
  let count = 0;
  const stack = [...nodes];
  while (stack.length) {
    const node = stack.pop();
    count++;
    stack.push(...kids(node));
  }
  return count;
}

function flatten(nodes) {
  const out = [];
  (function walk(list, depth) {
    for (const node of list) {
      out.push({ id: node.id, text: node.text, depth });
      walk(kids(node), depth + 1);
    }
  })(nodes, 0);
  return out;
}

function flattenIterative(nodes) {
  const out = [];
  const stack = [];
  for (let i = nodes.length - 1; i >= 0; i--) stack.push([nodes[i], 0]);
  while (stack.length) {
    const [node, depth] = stack.pop();
    out.push({ id: node.id, text: node.text, depth });
    const children = kids(node);
    for (let i = children.length - 1; i >= 0; i--) stack.push([children[i], depth + 1]);
  }
  return out;
}

function findById(nodes, id) {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findById(kids(node), id);
    if (found) return found; // early exit - don't search siblings
  }
  return null;
}

function findPath(nodes, id) {
  const path = [];
  function walk(list) {
    for (const node of list) {
      path.push(node.id);
      if (node.id === id || walk(kids(node))) return true;
      path.pop(); // not in this branch - backtrack
    }
    return false;
  }
  return walk(nodes) ? [...path] : null;
}

function maxDepth(nodes) {
  if (!nodes.length) return 0;
  return 1 + Math.max(...nodes.map((n) => maxDepth(kids(n))));
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) BFS (queue) - finds the SHALLOWEST match first and gives levels for
 *    free. Good for "find the nearest menu item named X" or "show the first
 *    two levels only". Use an index pointer instead of shift() for O(1).
 */
function findByIdBFS(nodes, id) {
  const queue = [...nodes];
  for (let i = 0; i < queue.length; i++) {
    if (queue[i].id === id) return queue[i];
    queue.push(...kids(queue[i]));
  }
  return null;
}
function levels(nodes) {
  const result = [];
  let current = nodes;
  while (current.length) {
    result.push(current.map((n) => n.id));
    current = current.flatMap(kids);
  }
  return result;
}

/*
 * B) Generator - lazily yields nodes with their depth; caller can stop at
 *    any time (e.g. "first 10 visible comments").
 */
function* walkTree(nodes, depth = 0) {
  for (const node of nodes) {
    yield { node, depth };
    yield* walkTree(kids(node), depth + 1);
  }
}

/*
 * C) Immutable update - the React-state version: return a NEW tree with one
 *    node changed (e.g. add a reply), copying only the nodes on the path.
 *    Untouched branches keep the same reference -> React.memo can skip them.
 */
function addReply(nodes, parentId, reply) {
  return nodes.map((node) => {
    if (node.id === parentId) return { ...node, children: [...kids(node), reply] };
    const children = kids(node);
    if (!children.length) return node;
    const updated = addReply(children, parentId, reply);
    // If no child changed, reuse the same node object (keeps reference equality).
    return updated.every((c, i) => c === children[i]) ? node : { ...node, children: updated };
  });
}

/*
 * D) Build the tree from a FLAT list with parentId (what many APIs return).
 *    One pass with a Map: O(n).
 */
function buildTreeFromFlat(items) {
  const byId = new Map(items.map((item) => [item.id, { ...item, children: [] }]));
  const roots = [];
  for (const item of items) {
    const node = byId.get(item.id);
    if (item.parentId == null) roots.push(node);
    else byId.get(item.parentId)?.children.push(node);
  }
  return roots;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW: recursive DFS (approach 2) - clean and
 * expected. Mention: (1) guard missing children, (2) the iterative stack
 * version for very deep data, (3) BFS when the nearest match matters, and
 * (4) never mutate - use the immutable update pattern for React state.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Render it as nested lists in React." -> a recursive <Comment> component
 *    that renders <Comment> for each child (with a key = id).
 * 2. "Filter the menu by a search term but keep parents of matches." ->
 *    postorder: keep a node if it matches OR any child survived the filter.
 * 3. "Expand the tree to a deep-linked item." -> findPath gives the ids of
 *    all parents to mark as expanded.
 * 4. "Data comes flat with parentId." -> approach 3D.
 * 5. "Very large tree, render smoothly." -> flatten visible nodes and use
 *    virtualization (only render rows in the viewport).
 * 6. "Collapse/expand state?" -> keep a Set of expanded ids; flatten only
 *    descends into children when expanded.has(node.id).
 * 7. "Delete a node and its subtree immutably." -> map + filter recursively.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Assuming `children` always exists -> "Cannot read properties of
 *    undefined (reading 'forEach')". Use `node.children || []` or `?? []`.
 * 2. Mutating the input (e.g. node.children.push in a React reducer) ->
 *    UI doesn't re-render because the reference did not change.
 * 3. findById: `return findById(kids(node), id)` without checking the
 *    result -> returns null from the first child and never checks siblings.
 * 4. findPath: forgetting to pop -> path contains ids from dead branches.
 * 5. Iterative DFS pushing children in normal order -> reversed sibling
 *    order in the output.
 * 6. Using shift() in BFS on large trees -> O(n^2).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}
const ids = (arr) => arr.map((x) => x.id);
const depths = (arr) => arr.map((x) => x.depth);

check('countNodesNaive', countNodesNaive(comments), 5);
check('countNodes', countNodes(comments), 5);
check('countNodes empty', countNodes([]), 0);
for (const fn of [flattenNaive, flatten, flattenIterative]) {
  check(`${fn.name} ids`, ids(fn(comments)), [1, 2, 4, 3, 5]);
  check(`${fn.name} depths`, depths(fn(comments)), [0, 1, 2, 1, 0]);
  check(`${fn.name} empty`, fn([]), []);
}
for (const fn of [findById, findByIdBFS]) {
  check(`${fn.name}(4)`, fn(comments, 4) && fn(comments, 4).text, 'Me too');
  check(`${fn.name}(3)`, fn(comments, 3) && fn(comments, 3).text, 'Source?');
  check(`${fn.name}(missing)`, fn(comments, 99), null);
}
for (const fn of [findPathNaive, findPath]) {
  check(`${fn.name}(4)`, fn(comments, 4), [1, 2, 4]);
  check(`${fn.name}(5)`, fn(comments, 5), [5]);
  check(`${fn.name}(missing)`, fn(comments, 99), null);
}
check('maxDepth', maxDepth(comments), 3);
check('maxDepth empty', maxDepth([]), 0);
check('levels (BFS)', levels(comments), [[1, 5], [2, 3], [4]]);
check(
  'generator first 3',
  (() => {
    const out = [];
    for (const { node } of walkTree(comments)) {
      out.push(node.id);
      if (out.length === 3) break;
    }
    return out;
  })(),
  [1, 2, 4]
);

const updated = addReply(comments, 3, { id: 6, text: 'Here', children: [] });
check('addReply adds under 3', findPath(updated, 6), [1, 3, 6]);
check('addReply does not mutate original', findById(comments, 6), null);
check('addReply keeps untouched branch reference', updated[1] === comments[1], true);
check('addReply copies changed path', updated[0] !== comments[0], true);

const flat = [
  { id: 'home', parentId: null },
  { id: 'products', parentId: null },
  { id: 'phones', parentId: 'products' },
  { id: 'laptops', parentId: 'products' },
  { id: 'gaming', parentId: 'laptops' },
];
const menu = buildTreeFromFlat(flat);
check('buildTreeFromFlat roots', ids(menu), ['home', 'products']);
check('menu breadcrumb to gaming', findPath(menu, 'gaming'), ['products', 'laptops', 'gaming']);

// Deep chain: recursion may overflow, iterative stack does not.
let deep = { id: 0, children: [] };
const deepRoot = [deep];
for (let i = 1; i < 50000; i++) {
  const child = { id: i, children: [] };
  deep.children.push(child);
  deep = child;
}
check('countNodes (iterative) on 50k-deep chain', countNodes(deepRoot), 50000);
check('flattenIterative on 50k-deep chain', flattenIterative(deepRoot).length, 50000);

// --------------------------------------------------------------------------
// DOM part: render nested <ul>/<li>. Paste into the browser console / an
// HTML page to see it. Skipped in Node.
// --------------------------------------------------------------------------
function renderTree(nodes) {
  const ul = document.createElement('ul');
  for (const node of nodes) {
    const li = document.createElement('li');
    li.textContent = node.text;
    if (kids(node).length) li.appendChild(renderTree(kids(node)));
    ul.appendChild(li);
  }
  return ul;
}
if (typeof document !== 'undefined') {
  document.body.appendChild(renderTree(comments));
} else {
  console.log('INFO - DOM rendering skipped (not in a browser)');
}
