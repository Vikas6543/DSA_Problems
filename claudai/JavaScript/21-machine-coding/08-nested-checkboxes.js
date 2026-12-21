/**
 * ==========================================================================
 * Machine Coding | Q08: Nested Checkboxes (checked / indeterminate, any depth)
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Render a tree of checkboxes of ANY depth (e.g. permissions, file picker,
 *    filters). Rules:
 *      - Checking a parent checks ALL its descendants; unchecking unchecks all.
 *      - A parent is CHECKED if all its children are checked, UNCHECKED if
 *        none are, otherwise INDETERMINATE (the "–" state).
 *      - Changing a child updates every ancestor up to the root.
 *
 *    Tree:  Fruits ─┬─ Apple
 *                   └─ Citrus ─┬─ Orange
 *                              └─ Lemon
 *    check "Orange"  -> Citrus: indeterminate, Fruits: indeterminate
 *    check "Lemon"   -> Citrus: checked,       Fruits: indeterminate
 *    check "Apple"   -> Fruits: checked
 *    uncheck "Fruits"-> everything unchecked
 *    click an indeterminate parent -> checks all (common UX convention)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - REQUIREMENTS CLARIFICATION:
 *        * Clicking an indeterminate parent: check all or uncheck all?
 *          (Gmail / most UIs: check all.)
 *        * Disabled nodes? (Then "all checked" means all ENABLED leaves.)
 *        * Output format: list of checked LEAF ids? or all fully checked ids?
 *        * Huge trees (10k nodes)? Collapsible? Search/filter?
 *    - COMPONENT / STATE DESIGN (the key decision):
 *        Store the MINIMUM: a Set of checked LEAF ids. A parent's state is
 *        DERIVED from its leaves — it can never be "wrong".
 *        status(node) = leaf ? (in set ? checked : unchecked)
 *                     : all children checked -> checked
 *                       all children unchecked -> unchecked
 *                       else -> indeterminate
 *        toggle(node): if status(node) === 'checked' remove all its leaves,
 *        else add all its leaves.
 *    - Thinking about a solution: Approach 1 = mutable tree with `checked`
 *      on every node + parent pointers; on change push DOWN to children and
 *      bubble UP to ancestors. Works but two sources of truth can disagree.
 *      Approach 2 = derived statuses from leaf set (pure, testable).
 *    - Edge cases: parent with zero children (treat as a leaf), single
 *      child, deep chains (recursion depth), unknown id, initial data with
 *      a checked parent but unchecked children (normalise!).
 *    - DOM GOTCHA: `indeterminate` is a JS PROPERTY only — there is no HTML
 *      attribute for it. You must set input.indeterminate = true in JS.
 *
 *    Paste into the browser console / an HTML page to see the DOM part.
 *
 *    MINIMAL HTML:
 *    <style>#nc-root ul{list-style:none;padding-left:20px}</style>
 *    <div id="nc-root"></div>
 *    <pre id="nc-output" aria-live="polite"></pre>
 *    <script src="08-nested-checkboxes.js"></script>
 */

const escapeHTML = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SAMPLE_TREE = [
  { id: 'fruits', label: 'Fruits', children: [
    { id: 'apple', label: 'Apple' },
    { id: 'citrus', label: 'Citrus', children: [{ id: 'orange', label: 'Orange' }, { id: 'lemon', label: 'Lemon' }] },
  ] },
  { id: 'veg', label: 'Vegetables', children: [{ id: 'carrot', label: 'Carrot' }, { id: 'pea', label: 'Pea' }] },
];

const isLeaf = (node) => !node.children || node.children.length === 0;

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (mutable nodes: push down, bubble up)
// ==========================================================================
/*
 * Logic: copy the tree into nodes with { checked, indeterminate, parent }.
 * setChecked(id, value):
 *   1. DOWN: set checked = value (indeterminate = false) on the node and
 *      every descendant.
 *   2. UP: for each ancestor, recompute from its direct children:
 *      allChecked -> checked; none checked & none indeterminate -> unchecked;
 *      otherwise indeterminate.
 *
 * Dry run (check Orange):
 *   | step | node   | checked | indeterminate |
 *   | down | orange | true    | false         |
 *   | up   | citrus | false   | true   (1 of 2 children)          |
 *   | up   | fruits | false   | true   (citrus is indeterminate)   |
 *
 * Time: O(subtree size + depth * branching) per toggle. Space: O(n).
 * Limitations: state stored on EVERY node -> easy to get inconsistent (e.g.
 * initial data "parent checked, child unchecked"); mutation makes undo and
 * change detection hard; parent pointers make it non-serialisable (cycles).
 */
function buildMutableTree(nodes) {
  const index = new Map();
  const make = (n, parent) => {
    const node = { id: n.id, label: n.label, checked: false, indeterminate: false, parent, children: [] };
    node.children = (n.children || []).map((c) => make(c, node));
    index.set(n.id, node);
    return node;
  };
  return { roots: nodes.map((n) => make(n, null)), index };
}

function setCheckedMutable(tree, id, value) {
  const node = tree.index.get(id);
  if (!node) return;
  (function down(n) { n.checked = value; n.indeterminate = false; n.children.forEach(down); })(node);
  for (let p = node.parent; p; p = p.parent) {
    const all = p.children.every((c) => c.checked);
    const some = p.children.some((c) => c.checked || c.indeterminate);
    p.checked = all;
    p.indeterminate = !all && some;
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (store checked LEAVES, derive everything else)
// ==========================================================================
/*
 * State: checkedLeaves = Set<leafId>  (immutable: every change makes a new Set)
 *
 * computeStatuses(tree, checkedLeaves) — one post-order DFS:
 *   leaf   -> 'checked' | 'unchecked'
 *   parent -> look at children's statuses:
 *             every 'checked'   -> 'checked'
 *             every 'unchecked' -> 'unchecked'
 *             else              -> 'indeterminate'
 *   returns Map<id, status> for ALL nodes in O(n).
 *
 * toggleNode(tree, checkedLeaves, id):
 *   status = statuses.get(id); leaves = all leaf ids under id
 *   status === 'checked' ? remove leaves : add leaves   (indeterminate -> check all)
 *
 * Dry run (start empty):
 *   | action        | checkedLeaves              | citrus        | fruits        |
 *   | toggle orange | {orange}                   | indeterminate | indeterminate |
 *   | toggle lemon  | {orange, lemon}            | checked       | indeterminate |
 *   | toggle apple  | {orange, lemon, apple}     | checked       | checked       |
 *   | toggle fruits | {}  (fruits was checked)   | unchecked     | unchecked     |
 *
 * Time: computeStatuses O(n); toggle O(n) (find node + collect leaves).
 * Space: O(n) for the status map, O(leaves) for the set.
 * WHY it works: only leaves are "real" data; parents are a pure function of
 * their leaves, so there is exactly ONE source of truth and no sync bugs.
 */
function computeStatuses(tree, checkedLeaves) {
  const statuses = new Map();
  const visit = (node) => {
    if (isLeaf(node)) {
      const s = checkedLeaves.has(node.id) ? 'checked' : 'unchecked';
      statuses.set(node.id, s);
      return s;
    }
    const childStatuses = node.children.map(visit);
    const s = childStatuses.every((c) => c === 'checked') ? 'checked'
      : childStatuses.every((c) => c === 'unchecked') ? 'unchecked' : 'indeterminate';
    statuses.set(node.id, s);
    return s;
  };
  tree.forEach(visit);
  return statuses;
}

function findNode(tree, id) {
  for (const node of tree) {
    if (node.id === id) return node;
    const found = node.children ? findNode(node.children, id) : null;
    if (found) return found;
  }
  return null;
}

function collectLeaves(node, out = []) {
  if (isLeaf(node)) out.push(node.id);
  else node.children.forEach((c) => collectLeaves(c, out));
  return out;
}

function toggleNode(tree, checkedLeaves, id) {
  const node = findNode(tree, id);
  if (!node) return checkedLeaves;
  const status = computeStatuses([node], checkedLeaves).get(id); // only this subtree
  const next = new Set(checkedLeaves);
  for (const leaf of collectLeaves(node)) {
    if (status === 'checked') next.delete(leaf); else next.add(leaf);
  }
  return next;
}

// Normalise initial data: any node marked { checked: true } checks all its leaves.
function initialCheckedFromData(tree) {
  const set = new Set();
  const walk = (n) => { if (n.checked) collectLeaves(n).forEach((l) => set.add(l)); else (n.children || []).forEach(walk); };
  tree.forEach(walk);
  return set;
}

function renderCheckboxTree(tree, statuses) {
  const renderList = (nodes) => `<ul${nodes === tree ? ' role="group"' : ''}>` + nodes.map((n) => {
    const s = statuses.get(n.id);
    return `<li><label><input type="checkbox" data-id="${escapeHTML(n.id)}"` +
      `${s === 'checked' ? ' checked' : ''}${s === 'indeterminate' ? ' data-indeterminate="true"' : ''}` +
      ` aria-checked="${s === 'indeterminate' ? 'mixed' : s === 'checked'}"> ${escapeHTML(n.label)}</label>` +
      `${isLeaf(n) ? '' : renderList(n.children)}</li>`;
  }).join('') + '</ul>';
  return renderList(tree);
}

function mountNestedCheckboxes(root, output, tree) {
  let checked = initialCheckedFromData(tree);
  const paint = () => {
    root.innerHTML = renderCheckboxTree(tree, computeStatuses(tree, checked));
    // indeterminate has NO HTML attribute -> set the property in JS
    root.querySelectorAll('input[data-indeterminate]').forEach((el) => { el.indeterminate = true; });
    output.textContent = `Selected: ${[...checked].join(', ') || 'none'}`;
  };
  root.addEventListener('change', (e) => { // one delegated listener for the whole tree
    const id = e.target.dataset && e.target.dataset.id;
    if (!id) return;
    checked = toggleNode(tree, checked, id);
    paint();
    const again = root.querySelector(`input[data-id="${CSS.escape(id)}"]`);
    if (again) again.focus(); // keep keyboard focus after re-render
  });
  paint();
}

if (typeof document !== 'undefined' && document.getElementById('nc-root')) {
  mountNestedCheckboxes(document.getElementById('nc-root'), document.getElementById('nc-output'), SAMPLE_TREE);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Iterative post-order (explicit stack) instead of recursion. Pros: no
 *    stack overflow for very deep trees (10k+ levels). Cons: harder to read.
 *
 * B) Normalised map { id: { parentId, childIds } } + leaf counts per node:
 *    keep checkedCount[parentId] updated incrementally when a leaf changes
 *    (walk only up the ancestor chain). O(depth) per leaf toggle instead of
 *    O(n). Worth it for 10k+ nodes with frequent toggles.
 *
 * C) DOM-only (no state): on change, set all descendant inputs via
 *    li.querySelectorAll('input'), then walk up with closest('li') and
 *    recompute each parent from its direct child inputs. Quick to write,
 *    but the DOM becomes the database (hard to test, hard to serialise).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 — say "store leaves, derive
 * parents", then remember `el.indeterminate = true` is JS-only.
 */
function computeStatusesIterative(tree, checkedLeaves) {
  const statuses = new Map();
  const stack = tree.map((node) => ({ node, visited: false }));
  while (stack.length) {
    const top = stack.pop();
    const { node } = top;
    if (isLeaf(node)) { statuses.set(node.id, checkedLeaves.has(node.id) ? 'checked' : 'unchecked'); continue; }
    if (!top.visited) { // first visit: come back after the children
      stack.push({ node, visited: true });
      node.children.forEach((c) => stack.push({ node: c, visited: false }));
      continue;
    }
    const cs = node.children.map((c) => statuses.get(c.id));
    statuses.set(node.id, cs.every((c) => c === 'checked') ? 'checked'
      : cs.every((c) => c === 'unchecked') ? 'unchecked' : 'indeterminate');
  }
  return statuses;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS  (+ accessibility & performance notes)
// ==========================================================================
/*
 * EXTENSIONS INTERVIEWERS ASK FOR:
 * 1. Disabled nodes -> collectLeaves skips disabled leaves on toggle; a
 *    parent counts only enabled leaves for "all checked".
 * 2. Expand / collapse -> separate expanded Set; render children only if open.
 * 3. Search -> show matching nodes plus their ancestors; toggling a parent
 *    while filtered: only visible leaves? (ask!)
 * 4. Return a compact selection: fully checked parents instead of every leaf
 *    ("fruits" instead of apple, orange, lemon) -> walk down, emit a node
 *    when its status is 'checked' and stop descending.
 * 5. Lazy-loaded children -> unknown leaves; store explicit parent state.
 * 6. 10k nodes -> incremental counts (Approach 3 B) + virtualised list.
 *
 * ACCESSIBILITY: native checkboxes + <label>; nested <ul>s convey hierarchy;
 * indeterminate is announced as "mixed" by screen readers when the property
 * is set (for custom checkboxes use role="checkbox" aria-checked="mixed");
 * for a full tree widget use role="tree"/"treeitem" with aria-expanded.
 * Keep focus on the clicked checkbox after re-render.
 * PERFORMANCE: one delegated `change` listener; O(n) status pass per
 * toggle; incremental updates or virtualisation for huge trees.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. <input indeterminate> in HTML -> does nothing; it's a JS property only.
 * 2. Parent "checked" if SOME children checked -> should be indeterminate.
 * 3. Bubbling up only ONE level -> grandparents show stale state.
 * 4. Treating an indeterminate child as unchecked when computing the parent
 *    -> parent shows unchecked although a grandchild is checked.
 * 5. Storing checked for every node and updating both directions by hand
 *    -> inconsistent state (Approach 1 problem).
 * 6. Listener per checkbox, re-added on every render -> duplicate handlers.
 * 7. Parent with an empty children array treated as "all children checked"
 *    ([].every(...) === true!) -> it looks checked forever. Treat as leaf.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}
const pick = (statuses, ids) => ids.map((id) => statuses.get(id));

// Approach 1
{
  const t = buildMutableTree(SAMPLE_TREE);
  const st = (id) => { const n = t.index.get(id); return n.indeterminate ? 'indeterminate' : n.checked ? 'checked' : 'unchecked'; };
  setCheckedMutable(t, 'orange', true);
  check('Mutable: orange -> citrus & fruits indeterminate', ['citrus', 'fruits'].map(st), ['indeterminate', 'indeterminate']);
  setCheckedMutable(t, 'lemon', true);
  setCheckedMutable(t, 'apple', true);
  check('Mutable: all children -> fruits checked', st('fruits'), 'checked');
  setCheckedMutable(t, 'fruits', false);
  check('Mutable: uncheck parent clears subtree', ['apple', 'citrus', 'orange'].map(st), ['unchecked', 'unchecked', 'unchecked']);
}

// Approach 2
{
  let c = new Set();
  c = toggleNode(SAMPLE_TREE, c, 'orange');
  let s = computeStatuses(SAMPLE_TREE, c);
  check('orange -> citrus/fruits indeterminate, veg unchecked', pick(s, ['citrus', 'fruits', 'veg']), ['indeterminate', 'indeterminate', 'unchecked']);
  c = toggleNode(SAMPLE_TREE, c, 'lemon');
  s = computeStatuses(SAMPLE_TREE, c);
  check('lemon too -> citrus checked, fruits indeterminate', pick(s, ['citrus', 'fruits']), ['checked', 'indeterminate']);
  c = toggleNode(SAMPLE_TREE, c, 'apple');
  check('all leaves -> fruits checked', computeStatuses(SAMPLE_TREE, c).get('fruits'), 'checked');
  c = toggleNode(SAMPLE_TREE, c, 'fruits');
  check('toggle checked parent -> all its leaves removed', [...c], []);
  c = toggleNode(SAMPLE_TREE, new Set(['pea']), 'veg');
  check('toggle INDETERMINATE parent -> checks all', [...c].sort(), ['carrot', 'pea']);
  check('toggle parent only touches its subtree', [...toggleNode(SAMPLE_TREE, new Set(['apple']), 'veg')].sort(), ['apple', 'carrot', 'pea']);
  const before = new Set(['apple']);
  toggleNode(SAMPLE_TREE, before, 'orange');
  check('toggle is immutable (old Set untouched)', [...before], ['apple']);
  check('unknown id -> same Set', toggleNode(SAMPLE_TREE, before, 'nope') === before, true);
}
{
  const data = [{ id: 'a', label: 'A', checked: true, children: [{ id: 'a1', label: 'A1' }, { id: 'a2', label: 'A2' }] },
    { id: 'empty', label: 'Empty folder', children: [] }];
  const c = initialCheckedFromData(data);
  check('initial data: checked parent normalised to its leaves', [...c], ['a1', 'a2']);
  check('parent with no children behaves like a leaf', computeStatuses(data, c).get('empty'), 'unchecked');
}
{ // deep chain: depth 500
  let deep = { id: 'leaf', label: 'leaf' };
  for (let i = 0; i < 500; i++) deep = { id: `n${i}`, label: `n${i}`, children: [deep, { id: `x${i}`, label: 'x' }] };
  const c = toggleNode([deep], new Set(), 'leaf');
  const s = computeStatuses([deep], c);
  check('depth 500: root indeterminate after one deep leaf', s.get('n499'), 'indeterminate');
  check('depth 500: iterative === recursive', JSON.stringify([...computeStatusesIterative([deep], c)].sort()),
    JSON.stringify([...s].sort()));
}
{
  const html = renderCheckboxTree(SAMPLE_TREE, computeStatuses(SAMPLE_TREE, new Set(['orange'])));
  check('render: indeterminate marker + aria-checked mixed', [html.includes('data-id="citrus" data-indeterminate="true" aria-checked="mixed"')], [true]);
  check('render: checked leaf', html.includes('data-id="orange" checked'), true);
}

// Approach 3 — iterative matches recursive on the sample for every single-leaf selection
{
  const leaves = SAMPLE_TREE.flatMap((n) => collectLeaves(n));
  const same = leaves.every((leaf) => {
    const set = new Set([leaf]);
    return JSON.stringify([...computeStatuses(SAMPLE_TREE, set)].sort()) ===
      JSON.stringify([...computeStatusesIterative(SAMPLE_TREE, set)].sort());
  });
  check('iterative post-order matches recursive', same, true);
}
