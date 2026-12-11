/**
 * ==========================================================================
 * DOM & Browser | Q03: Implement getElementsByClassName
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement getElementsByClassName(root, classNames) WITHOUT using
 *    querySelectorAll / the native method. Return all DESCENDANTS of `root`
 *    (not root itself, like the native API) that contain ALL the given
 *    classes, in document order (pre-order DFS).
 *
 *    We use a mock node shape so it runs in Node:
 *        { tagName, classList: string[], children: Node[] }
 *    (In the browser, el.classList and el.children work the same way.)
 *
 *    Examples:
 *      tree: div > [p.a, span.a.b > [i.b], section > [p.a.b]]
 *      getElementsByClassName(root, 'a')     -> [p.a, span.a.b, p.a.b]
 *      getElementsByClassName(root, 'a b')   -> [span.a.b, p.a.b]
 *      getElementsByClassName(root, '  ')    -> []
 *
 *    Constraints: class string may have extra spaces; order matters;
 *    matching is case-sensitive (like the native API in standards mode).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: it is a TREE TRAVERSAL problem in
 *      disguise. "Visit every node, keep the ones that pass a test."
 *      Ask: "Include root itself?" (native: no), "Multiple classes = AND?"
 *      (yes), "Order?" (document order = pre-order DFS), "Live collection?"
 *      (native returns a LIVE HTMLCollection; we return a static array).
 *    - Identifying the expected output: an array of node references.
 *    - Thinking about a solution: recursion (DFS) is the most natural.
 *      Then: precompute the wanted classes as an array once; use a Set per
 *      node for O(1) lookups if nodes have many classes; iterative stack to
 *      avoid stack overflow on very deep trees.
 *    - Edge cases: empty/whitespace class string, duplicate classes
 *      ("a a"), node without children/classList, root has the class (exclude),
 *      deep trees (recursion depth).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (recursive DFS, check with includes)
// ==========================================================================
/*
 * Logic: split the wanted classes. Recursively visit each child: if every
 * wanted class is in the child's classList, push it; then recurse into the
 * child's children.
 *
 * Code explanation:
 *   - wanted = classNames.trim().split(/\s+/) (handles extra spaces).
 *   - visit(node): for each child -> test -> push -> visit(child).
 *
 * Dry run (wanted = ['a']):
 *   | visit   | child      | has 'a'? | result            |
 *   | div     | p.a        | yes      | [p]               |
 *   | p       | (none)     |          |                   |
 *   | div     | span.a.b   | yes      | [p, span]         |
 *   | span    | i.b        | no       |                   |
 *   | div     | section    | no       |                   |
 *   | section | p.a.b      | yes      | [p, span, p2]     |
 *
 * Time: O(n * k * c) — n nodes, k wanted classes, c classes per node
 * (includes is a linear scan). Usually k and c are tiny, so ~O(n).
 * Space: O(h) recursion stack (h = tree height) + output.
 */
function getElementsByClassNameBrute(root, classNames) {
  const wanted = classNames.trim().split(/\s+/).filter(Boolean);
  const result = [];
  if (wanted.length === 0) return result;
  function visit(node) {
    for (const child of node.children || []) {
      const list = child.classList || [];
      if (wanted.every((c) => list.includes(c))) result.push(child);
      visit(child);
    }
  }
  visit(root);
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (iterative DFS with explicit stack + Set)
// ==========================================================================
/*
 * Why improve:
 *   - Recursion can overflow on extremely deep trees (thousands of levels).
 *   - includes() is linear per check; a Set gives O(1).
 *   - Dedup wanted classes ("a a" -> ['a']).
 *
 * Logic: use a stack. Push root's children in REVERSE order so that the
 * first child is popped first -> pre-order (document order) is preserved.
 *
 * Dry run (stack shown top at right):
 *   start: [section, span, p]          pop p      -> match, no children
 *          [section, span]             pop span   -> match, push i
 *          [section, i]                pop i      -> no
 *          [section]                   pop section-> no, push p2
 *          [p2]                        pop p2     -> match
 *   result: [p, span, p2]  (same order as recursive version)
 *
 * Time: O(n * k) — each node visited once, each check k Set lookups.
 * Space: O(w) stack, where w is roughly the widest frontier; no call stack.
 *
 * WHY it works: an explicit stack is exactly what recursion does under the
 * hood; reversing children keeps the same visiting order.
 */
function getElementsByClassNameOptimized(root, classNames) {
  const wanted = [...new Set(classNames.trim().split(/\s+/).filter(Boolean))];
  const result = [];
  if (!root || wanted.length === 0) return result;
  const stack = [];
  const pushChildren = (node) => {
    const kids = node.children || [];
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
  };
  pushChildren(root);
  while (stack.length) {
    const node = stack.pop();
    const set = new Set(node.classList || []);
    let ok = true;
    for (const c of wanted) if (!set.has(c)) { ok = false; break; }
    if (ok) result.push(node);
    pushChildren(node);
  }
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Generator-based DFS — lazy traversal; reusable for any predicate
 *    (getElementsByTagName, find by id...). Pros: clean separation of
 *    "walk" vs "test", can stop early. Cons: slightly slower in hot loops.
 *
 * B) BFS with a queue — gives LEVEL order, which is NOT document order.
 *    Only use when the interviewer asks for "closest matches first".
 *
 * C) Browser: TreeWalker / document.createTreeWalker(root, NodeFilter.
 *    SHOW_ELEMENT) — the platform's own iterator.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: start with recursion (Approach 1) —
 * easy to explain. Then say "for very deep trees I'd switch to an explicit
 * stack" and write Approach 2. Mention the generator if they ask for reuse.
 */
function* walkDescendants(root) {
  for (const child of root.children || []) {
    yield child;
    yield* walkDescendants(child);
  }
}
function getElementsByClassNameGenerator(root, classNames) {
  const wanted = classNames.trim().split(/\s+/).filter(Boolean);
  if (!wanted.length) return [];
  const out = [];
  for (const node of walkDescendants(root)) {
    if (wanted.every((c) => (node.classList || []).includes(c))) out.push(node);
  }
  return out;
}
function getElementsByClassNameBFS(root, classNames) {
  const wanted = classNames.trim().split(/\s+/).filter(Boolean);
  if (!wanted.length) return [];
  const out = [];
  const queue = [...(root.children || [])];
  for (let i = 0; i < queue.length; i++) { // index pointer: avoids O(n) shift()
    const node = queue[i];
    if (wanted.every((c) => (node.classList || []).includes(c))) out.push(node);
    queue.push(...(node.children || []));
  }
  return out;
}

// Browser version (real elements have classList.contains + children).
// Paste into the browser console / an HTML page to see the DOM part.
function getElementsByClassNameDOM(root, classNames) {
  const wanted = classNames.trim().split(/\s+/).filter(Boolean);
  const out = [];
  (function visit(el) {
    for (const child of el.children) {
      if (wanted.length && wanted.every((c) => child.classList.contains(c))) out.push(child);
      visit(child);
    }
  })(root);
  return out;
}
if (typeof document !== 'undefined') {
  console.log('custom:', getElementsByClassNameDOM(document.body, 'item'));
  console.log('native:', [...document.body.getElementsByClassName('item')]);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Native returns a LIVE HTMLCollection — what does that mean? -> it
 *    updates automatically when the DOM changes; looping while removing
 *    items skips elements. querySelectorAll returns a STATIC NodeList.
 * 2. Implement getElementsByTagName / querySelector('.a .b') (descendant
 *    combinator)? -> same DFS, different predicate; for descendant selectors
 *    check ancestors (walk parent chain) or pass "matched-so-far" down.
 * 3. Recursion vs iteration? -> same Big O; iteration avoids stack overflow.
 * 4. Return the first match only? -> stop early (return in loop / generator).
 * 5. Find elements with the same class in two trees? -> see Q04 (paths).
 * 6. Complexity in terms of DOM size? -> O(n) nodes; can't do better without
 *    an index (browsers keep internal class indexes for speed).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Splitting with ' ' instead of /\s+/ -> "a  b".split(' ') gives ['a','','b'].
 * 2. Including the root node in the result (native does not).
 * 3. Using className.includes('a') -> "header" contains "a"! Compare whole
 *    class tokens, not substrings.
 * 4. Using BFS and returning level order instead of document order.
 * 5. Pushing children onto the stack in normal order -> reversed sibling
 *    order in the output.
 * 6. Using queue.shift() in a big BFS -> O(n) per shift, O(n^2) total.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}
const el = (tagName, classList = [], children = [], id) => ({ tagName, classList, children, id });

const tree = el('div', ['a'], [
  el('p', ['a'], [], 'p1'),
  el('span', ['a', 'b'], [el('i', ['b'], [], 'i1')], 'span1'),
  el('section', [], [el('p', ['a', 'b'], [], 'p2'), el('div', ['header'], [], 'hdr')], 'sec'),
]);
const ids = (arr) => arr.map((n) => n.id);

const impls = {
  getElementsByClassNameBrute,
  getElementsByClassNameOptimized,
  getElementsByClassNameGenerator,
};
for (const [name, fn] of Object.entries(impls)) {
  check(`${name}: single class 'a' (root excluded)`, ids(fn(tree, 'a')), ['p1', 'span1', 'p2']);
  check(`${name}: multiple classes 'a b'`, ids(fn(tree, '  b   a ')), ['span1', 'p2']);
  check(`${name}: whitespace only`, ids(fn(tree, '   ')), []);
  check(`${name}: no substring match ('ead')`, ids(fn(tree, 'ead')), []);
  check(`${name}: leaf root`, ids(fn(el('x'), 'a')), []);
}
check('Optimized: duplicate classes "b b"', ids(getElementsByClassNameOptimized(tree, 'b b')), ['span1', 'i1', 'p2']);
check('BFS gives LEVEL order (different!)', ids(getElementsByClassNameBFS(tree, 'b')), ['span1', 'i1', 'p2']);
check('BFS level order for "a"', ids(getElementsByClassNameBFS(tree, 'a')), ['p1', 'span1', 'p2']);
{
  // a case where BFS and DFS differ
  const t = el('r', [], [el('x', [], [el('y', ['k'], [], 'deep')]), el('z', ['k'], [], 'shallow')]);
  check('DFS document order', ids(getElementsByClassNameOptimized(t, 'k')), ['deep', 'shallow']);
  check('BFS level order', ids(getElementsByClassNameBFS(t, 'k')), ['shallow', 'deep']);
}
{
  // very deep tree: recursion might overflow, iterative is fine
  let root = el('root');
  let cur = root;
  for (let i = 0; i < 20000; i++) { const c = el('div', ['deep']); cur.children.push(c); cur = c; }
  check('Optimized handles 20,000-deep tree', getElementsByClassNameOptimized(root, 'deep').length, 20000);
}
