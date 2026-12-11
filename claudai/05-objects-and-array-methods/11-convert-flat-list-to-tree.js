/**
 * ==========================================================================
 * Objects & Array Methods | Q11: Convert a Flat List to a Tree
 * Difficulty: Advanced
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    You get a flat array of nodes from an API / database:
 *      [{ id, parentId, name }]   (parentId = null for root nodes)
 *    Build a nested tree where each node has a `children` array.
 *
 *    Example input:
 *      [ { id: 1, parentId: null, name: "Electronics" },
 *        { id: 2, parentId: 1,    name: "Phones" },
 *        { id: 3, parentId: 1,    name: "Laptops" },
 *        { id: 4, parentId: 2,    name: "Android" },
 *        { id: 5, parentId: null, name: "Books" } ]
 *    Output:
 *      [ { id:1, name:"Electronics", children:[
 *            { id:2, name:"Phones", children:[ { id:4, name:"Android", children:[] } ] },
 *            { id:3, name:"Laptops", children:[] } ] },
 *        { id:5, name:"Books", children:[] } ]
 *
 *    Real uses: category menus, comment threads, file explorers, org charts.
 *    Constraints: items may come in ANY order (a child before its parent).
 *    n can be large (10^5) -> aim for O(n).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: every node must end up inside its parent's
 *      children. Roots go into the result. Ask: can there be multiple roots?
 *      Orphans (parentId points to a missing id)? Cycles? Should I mutate
 *      input objects or create new ones? Keep input order among siblings?
 *    - Identifying the expected output: array of root nodes (a forest).
 *    - Thinking about a solution: naive = for each node, search all nodes for
 *      its children (recursion + filter) -> O(n^2). Better = put every node
 *      in a Map by id first, then ONE pass to attach each node to its parent
 *      -> O(n). That is the classic "use a hash map to avoid nested loops".
 *    - Edge cases to consider: empty list, child before parent, orphans,
 *      parentId 0 vs null (0 is falsy!), duplicate ids, cycles (1->2->1).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (recursive filter), O(n^2)
// ==========================================================================
/*
 * Logic: buildChildren(parentId) = all items whose parentId === parentId,
 * each mapped to { ...item, children: buildChildren(item.id) }.
 * Start with buildChildren(null).
 *
 * Dry run (ids from the example):
 *   build(null) -> filter -> [1, 5]
 *     node 1 -> build(1) -> filter -> [2, 3]
 *        node 2 -> build(2) -> [4] -> node 4 -> build(4) -> []
 *        node 3 -> build(3) -> []
 *     node 5 -> build(5) -> []
 *   Every build() call scans ALL n items. There is one call per node (+1),
 *   so about n * n checks.
 *
 * Time: O(n^2) — 1,000 items = ~1,000,000 checks; 100,000 items = 10^10
 * (the page freezes). Space: O(n) output + O(depth) recursion.
 * Note: orphans are silently dropped; a cycle not reachable from a root is
 * dropped too.
 */
function listToTreeBrute(items, parentId = null) {
  return items
    .filter((item) => item.parentId === parentId)
    .map((item) => ({ ...item, children: listToTreeBrute(items, item.id) }));
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Map lookup), O(n)
// ==========================================================================
/*
 * Why improve: the expensive part is "find my parent / find my children",
 * which is a linear search. A Map gives O(1) lookup by id.
 *
 * Logic (two passes):
 *   Pass 1: for every item create a NEW node { ...item, children: [] } and
 *           store it: map.set(item.id, node). (Copy -> input not mutated.)
 *   Pass 2: for every item:
 *             if parentId is null/undefined -> push node into roots
 *             else if map has the parent   -> parent.children.push(node)
 *             else (orphan)                 -> push into roots (or collect)
 *
 * Because ALL nodes exist after pass 1, order of the input does not matter
 * (child-before-parent works).
 *
 * Dry run on [ {id:4,p:2}, {id:2,p:1}, {id:1,p:null} ]  (reverse order!)
 *   Pass 1: map = {4:{..}, 2:{..}, 1:{..}}
 *   Pass 2:
 *     | item | parentId | action                     |
 *     |------|----------|----------------------------|
 *     | 4    | 2        | map.get(2).children.push(4)|
 *     | 2    | 1        | map.get(1).children.push(2)|
 *     | 1    | null     | roots.push(1)              |
 *   roots = [1 -> 2 -> 4]
 *
 * Time: O(n) — two linear passes with O(1) Map operations. 100,000 items =
 * ~200,000 steps instead of 10^10.
 * Space: O(n) for the Map + new nodes.
 * WHY it works: nodes are objects (references). Pushing node 2 into node 1's
 * children and LATER pushing node 4 into node 2's children updates the same
 * object, so the tree "assembles itself" regardless of order.
 */
function listToTree(items, { idKey = 'id', parentKey = 'parentId', orphans = 'root' } = {}) {
  const map = new Map();
  for (const item of items) {
    if (map.has(item[idKey])) throw new Error(`Duplicate id ${item[idKey]}`);
    map.set(item[idKey], { ...item, children: [] });
  }
  const roots = [];
  for (const item of items) {
    const node = map.get(item[idKey]);
    const pid = item[parentKey];
    if (pid === null || pid === undefined) {
      roots.push(node);
    } else if (map.has(pid)) {
      map.get(pid).children.push(node);
    } else if (orphans === 'root') {
      roots.push(node); // parent missing: surface it instead of losing data
    }
    // orphans === 'drop' -> ignore
  }
  return roots;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Single pass with placeholders. When we see a child whose parent is
 *     not seen yet, create a placeholder parent { children: [] } and fill
 *     its data later with Object.assign.
 *     Pros: one pass. Cons: trickier; placeholders for missing parents need
 *     cleanup.
 */
function listToTreeOnePass(items) {
  const map = new Map();
  const roots = [];
  for (const item of items) {
    let node = map.get(item.id);
    if (node) Object.assign(node, item); // placeholder existed -> fill data
    else map.set(item.id, (node = { ...item, children: [] }));

    if (item.parentId == null) {
      roots.push(node);
    } else {
      if (!map.has(item.parentId)) map.set(item.parentId, { children: [] });
      map.get(item.parentId).children.push(node);
    }
  }
  return roots;
}

/*
 * (b) Group children by parentId first (groupBy), then build recursively.
 *     Pros: recursion is clean, still O(n). Cons: recursion depth = tree
 *     depth (very deep trees could overflow the stack).
 */
function listToTreeGrouped(items) {
  const byParent = new Map();
  for (const item of items) {
    const key = item.parentId ?? null;
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(item);
  }
  const build = (pid) => (byParent.get(pid) || []).map((item) => ({ ...item, children: build(item.id) }));
  return build(null);
}

/*
 * (c) Reverse: tree -> flat list (DFS). Often asked right after.
 */
function treeToList(tree, parentId = null, out = []) {
  for (const { children, ...rest } of tree) {
    out.push({ ...rest, parentId });
    treeToList(children || [], rest.id, out);
  }
  return out;
}

/*
 * Cycle check: with cycles (1 -> 2 -> 1) and no root, the Map approach
 * returns [] (nodes are linked to each other but never reach roots). To
 * detect, count nodes reachable from roots and compare with n.
 */
function countNodes(tree) {
  return tree.reduce((sum, n) => sum + 1 + countNodes(n.children), 0);
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Mention the O(n^2) recursive filter as the first idea (it's fine for
 *   a 20-item menu), then implement Approach 2 (Map, two passes). Explain
 *   that it's order-independent because of object references. Ask about
 *   orphans and duplicates.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Sort children (e.g. by `order` field)? -> after building, DFS and
 *     sort each children array; or sort input first (stable insertion).
 * Q2. Get the path/breadcrumb to a node? -> keep a parent Map and walk up:
 *     id -> parentId -> ... -> root, then reverse.
 * Q3. Render it in React? -> recursive <TreeNode node /> component that maps
 *     node.children to <TreeNode/>; key by id.
 * Q4. Find a node by id in the tree? -> DFS/BFS O(n), or keep the Map from
 *     building for O(1).
 * Q5. Compute depth of each node? -> pass depth in a DFS, or BFS by level.
 * Q6. What if parentId uses 0 for root? -> treat 0 as root explicitly; do
 *     NOT write `if (!item.parentId)` blindly because id 0 may be real.
 * Q7. Detect cycles? -> compare countNodes(tree) with items.length, or DFS
 *     with a visiting Set.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Nested loops (for each item, loop all items) -> O(n^2) on big data.
 * 2. Single pass WITHOUT placeholders -> breaks when a child comes before
 *    its parent (parent not in the Map yet).
 * 3. `if (!item.parentId)` -> parentId 0 treated as root.
 * 4. Mutating input objects (item.children = []) -> caller's data changes,
 *    and calling the function twice duplicates children.
 * 5. Silently dropping orphans without telling the interviewer.
 * 6. Using a plain object as the map with numeric/strings ids mixed:
 *    map[1] and map["1"] collide. Map keeps 1 and "1" separate.
 */

// ==========================================================================
// 7. RUN & TEST   (node 11-convert-flat-list-to-tree.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const flat = [
  { id: 1, parentId: null, name: 'Electronics' },
  { id: 2, parentId: 1, name: 'Phones' },
  { id: 3, parentId: 1, name: 'Laptops' },
  { id: 4, parentId: 2, name: 'Android' },
  { id: 5, parentId: null, name: 'Books' },
];
const expected = [
  {
    id: 1, parentId: null, name: 'Electronics',
    children: [
      { id: 2, parentId: 1, name: 'Phones', children: [{ id: 4, parentId: 2, name: 'Android', children: [] }] },
      { id: 3, parentId: 1, name: 'Laptops', children: [] },
    ],
  },
  { id: 5, parentId: null, name: 'Books', children: [] },
];

check('brute O(n^2)', listToTreeBrute(flat), expected);
check('Map O(n)', listToTree(flat), expected);
check('one pass', listToTreeOnePass(flat), expected);
check('grouped', listToTreeGrouped(flat), expected);
check('input not mutated', 'children' in flat[0], false);

// Child before parent
const shuffled = [flat[3], flat[1], flat[4], flat[2], flat[0]];
const names = (tree) => tree.map((n) => [n.name, names(n.children)]);
check('shuffled (Map)', names(listToTree(shuffled)), [['Books', []], ['Electronics', [['Phones', [['Android', []]]], ['Laptops', []]]]]);
check('shuffled (one pass)', countNodes(listToTreeOnePass(shuffled)), 5);

check('empty list', listToTree([]), []);

const withOrphan = [...flat, { id: 9, parentId: 42, name: 'Orphan' }];
check('orphan -> root', listToTree(withOrphan).map((n) => n.name), ['Electronics', 'Books', 'Orphan']);
check('orphan dropped (option)', listToTree(withOrphan, { orphans: 'drop' }).length, 2);
check('brute drops orphan silently', countNodes(listToTreeBrute(withOrphan)), 5);

let dupErr = '';
try {
  listToTree([{ id: 1, parentId: null }, { id: 1, parentId: null }]);
} catch (e) {
  dupErr = e.message;
}
check('duplicate id detected', dupErr, 'Duplicate id 1');

const custom = [{ key: 'a', parent: undefined }, { key: 'b', parent: 'a' }];
check('custom keys', listToTree(custom, { idKey: 'key', parentKey: 'parent' })[0].children[0].key, 'b');

const cyclic = [{ id: 1, parentId: 2 }, { id: 2, parentId: 1 }];
const cyclicTree = listToTree(cyclic, { orphans: 'drop' });
check('cycle -> not reachable (count mismatch)', countNodes(cyclicTree) !== cyclic.length, true);

// DFS order is 1,2,4,3,5 — sort by id to compare with the original list
check('tree -> list round trip', treeToList(listToTree(flat)).sort((a, b) => a.id - b.id), flat);

// Performance demo: 50,000 nodes in a long chain + wide fan-out
const big = [{ id: 0, parentId: null }];
for (let i = 1; i < 50000; i++) big.push({ id: i, parentId: Math.floor((i - 1) / 3) });
const t0 = Date.now();
const bigTree = listToTree(big);
const ms = Date.now() - t0;
check('50k nodes built (O(n))', countNodes(bigTree), 50000);
console.log(`     (built 50,000 nodes in ${ms} ms)`);
