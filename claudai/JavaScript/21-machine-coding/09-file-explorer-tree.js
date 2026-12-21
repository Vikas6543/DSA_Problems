/**
 * ==========================================================================
 * Machine Coding | Q09: File Explorer Tree (VS Code style sidebar)
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given nested folder/file data, render a file explorer:
 *      - folders expand / collapse on click (recursive, any depth)
 *      - add a file or folder inside a folder
 *      - rename any node, delete any node (deleting a folder deletes its
 *        whole subtree)
 *      - folders listed before files, each group sorted A-Z
 *
 *    Input:
 *      { name: 'root', type: 'folder', children: [
 *          { name: 'src', type: 'folder', children: [{ name: 'index.js', type: 'file' }] },
 *          { name: 'README.md', type: 'file' } ] }
 *    Visible rows (root + src expanded):
 *      root / src / index.js / README.md   (with depth 0,1,2,1)
 *    add file "app.js" in src -> src children: app.js, index.js
 *    add "index.js" in src again -> rejected (duplicate name)
 *    delete src -> src and index.js gone
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - REQUIREMENTS CLARIFICATION:
 *        * Can files be added at root? Can root be renamed/deleted? (no)
 *        * Duplicate names in the same folder? Case-sensitive? (reject, case-insensitive)
 *        * Name validation (empty, "/", too long)?
 *        * Rename inline (input replaces label)? Confirm before delete?
 *        * Lazy-loaded folders? Drag & drop to move?
 *    - COMPONENT / STATE DESIGN:
 *        Nested data is easy to RENDER but painful to UPDATE (must find the
 *        node, then copy every ancestor). So NORMALISE:
 *          state = { nodes: { [id]: { id, name, type, parentId, childIds } },
 *                    rootId, expanded: { [id]: true } }
 *        Any node is O(1) to find. Rendering walks from rootId recursively.
 *        DERIVED: sorted children, visible rows (for keyboard nav / virtualisation).
 *        actions: TOGGLE(id), ADD(parentId, name, type), RENAME(id, name), DELETE(id)
 *    - Thinking about a solution: Approach 1 = mutate the nested tree with a
 *      recursive find. Approach 2 = normalised reducer (pure, O(1) lookups).
 *    - Edge cases: delete root, add into a FILE, rename to an existing
 *      sibling name, rename to same name (allowed), empty/whitespace name,
 *      deleting a folder (remove all descendants from the map, not just the
 *      link!), expanded ids of deleted nodes, deeply nested data.
 *
 *    Paste into the browser console / an HTML page to see the DOM part.
 *
 *    MINIMAL HTML:
 *    <style>#fx-root ul{list-style:none;padding-left:16px;margin:0}
 *      #fx-root .row{display:flex;gap:6px} #fx-root .row button{font-size:11px}</style>
 *    <div id="fx-root"></div>
 *    <script src="09-file-explorer-tree.js"></script>
 */

const escapeHTML = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SAMPLE_FS = {
  name: 'root', type: 'folder', children: [
    { name: 'src', type: 'folder', children: [
      { name: 'index.js', type: 'file' },
      { name: 'utils', type: 'folder', children: [{ name: 'math.js', type: 'file' }] },
    ] },
    { name: 'README.md', type: 'file' },
    { name: 'public', type: 'folder', children: [] },
  ],
};

const byFolderThenName = (a, b) =>
  (a.type === b.type ? 0 : a.type === 'folder' ? -1 : 1) || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

function validateName(name) {
  const n = String(name ?? '').trim();
  if (!n) return { ok: false, error: 'Name is required' };
  if (/[\\/]/.test(n)) return { ok: false, error: 'Name cannot contain / or \\' };
  return { ok: true, name: n };
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (mutate the nested tree, recursive find)
// ==========================================================================
/*
 * Logic: keep the nested object. Every operation first finds the target
 * with a recursive DFS that also returns the parent; then push / splice /
 * assign directly on the objects.
 *
 * Dry run (delete "utils"):
 *   findWithParent(root, 'utils'): root -> src -> index.js (no) -> utils (yes)
 *   parent = src; src.children.splice(indexOf(utils), 1)
 *
 * Time: O(n) per operation (DFS to find). Space: O(depth) recursion.
 * Limitations: mutation (no undo, no change detection for re-render), every
 * op needs a full search, no ids -> names must be paths or unique.
 */
let simpleId = 0;
function withIds(node) { // give nested nodes ids (once, at load)
  return { ...node, id: `n${++simpleId}`, children: node.children ? node.children.map(withIds) : undefined };
}

function findWithParent(node, id, parent = null) {
  if (node.id === id) return { node, parent };
  for (const child of node.children || []) {
    const hit = findWithParent(child, id, node);
    if (hit) return hit;
  }
  return null;
}

function addNested(root, parentId, name, type) {
  const hit = findWithParent(root, parentId);
  if (!hit || hit.node.type !== 'folder') return false;
  hit.node.children.push({ id: `n${++simpleId}`, name, type, children: type === 'folder' ? [] : undefined });
  return true;
}
function renameNested(root, id, name) {
  const hit = findWithParent(root, id);
  if (!hit) return false;
  hit.node.name = name;
  return true;
}
function deleteNested(root, id) {
  const hit = findWithParent(root, id);
  if (!hit || !hit.parent) return false; // can't delete root
  hit.parent.children.splice(hit.parent.children.indexOf(hit.node), 1);
  return true;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (normalised state + pure reducer + recursive render)
// ==========================================================================
/*
 * normalize(nested) -> { nodes: {id: {...}}, rootId, expanded: {rootId: true}, nextId }
 *
 * Reducer:
 *   TOGGLE  -> flip expanded[id] (folders only)
 *   ADD     -> validate name + no duplicate sibling + parent is a folder;
 *              create node, append id to parent.childIds, auto-expand parent
 *   RENAME  -> validate; duplicate check ignores the node itself
 *   DELETE  -> collect the subtree ids (DFS), remove them from nodes and
 *              expanded, remove id from parent.childIds
 *   Invalid actions return the SAME state plus nothing else; use
 *   `tryAction` to get an error message for the UI.
 *
 * Dry run:
 *   | action                      | result                                    |
 *   | ADD src 'app.js' file       | n8 created; src.childIds [.., n8]         |
 *   | ADD src 'INDEX.JS' file     | rejected: duplicate (case-insensitive)    |
 *   | RENAME n8 'main.js'         | n8.name = main.js (new object)            |
 *   | DELETE src                  | src, index.js, utils, math.js, main.js removed |
 *
 * Time: TOGGLE/ADD/RENAME O(siblings) (duplicate check); DELETE O(subtree);
 * render O(visible nodes * log siblings) for sorting.
 * Space: O(n). Each update copies only the changed node objects + the
 * top-level `nodes` map (shallow), not the whole tree.
 * WHY: O(1) lookup by id, no ancestor copying, plain JSON (persistable).
 */
function normalize(nested) {
  const nodes = {};
  let nextId = 1;
  const visit = (n, parentId) => {
    const id = `f${nextId++}`;
    nodes[id] = { id, name: n.name, type: n.type, parentId, childIds: [] };
    if (n.type === 'folder') nodes[id].childIds = (n.children || []).map((c) => visit(c, id));
    return id;
  };
  const rootId = visit(nested, null);
  return { nodes, rootId, expanded: { [rootId]: true }, nextId };
}

const sortedChildren = (state, id) => state.nodes[id].childIds.map((c) => state.nodes[c]).sort(byFolderThenName);

function siblingNameTaken(state, parentId, name, exceptId = null) {
  const lower = name.toLowerCase();
  return state.nodes[parentId].childIds.some((c) => c !== exceptId && state.nodes[c].name.toLowerCase() === lower);
}

function collectSubtree(state, id, out = []) {
  out.push(id);
  state.nodes[id].childIds.forEach((c) => collectSubtree(state, c, out));
  return out;
}

// Returns { state, error }. The reducer below just keeps `state`.
function tryAction(state, action) {
  const fail = (error) => ({ state, error });
  const node = state.nodes[action.id ?? action.parentId];
  switch (action.type) {
    case 'TOGGLE': {
      if (!node || node.type !== 'folder') return fail('Not a folder');
      const expanded = { ...state.expanded };
      if (expanded[node.id]) delete expanded[node.id]; else expanded[node.id] = true;
      return { state: { ...state, expanded }, error: null };
    }
    case 'ADD': {
      if (!node || node.type !== 'folder') return fail('Can only add inside a folder');
      const v = validateName(action.name);
      if (!v.ok) return fail(v.error);
      if (siblingNameTaken(state, node.id, v.name)) return fail(`"${v.name}" already exists`);
      const id = `f${state.nextId}`;
      const nodes = {
        ...state.nodes,
        [id]: { id, name: v.name, type: action.nodeType === 'folder' ? 'folder' : 'file', parentId: node.id, childIds: [] },
        [node.id]: { ...node, childIds: [...node.childIds, id] },
      };
      return { state: { ...state, nodes, nextId: state.nextId + 1, expanded: { ...state.expanded, [node.id]: true } }, error: null };
    }
    case 'RENAME': {
      if (!node) return fail('Not found');
      if (node.id === state.rootId) return fail('Cannot rename root');
      const v = validateName(action.name);
      if (!v.ok) return fail(v.error);
      if (siblingNameTaken(state, node.parentId, v.name, node.id)) return fail(`"${v.name}" already exists`);
      return { state: { ...state, nodes: { ...state.nodes, [node.id]: { ...node, name: v.name } } }, error: null };
    }
    case 'DELETE': {
      if (!node) return fail('Not found');
      if (node.id === state.rootId) return fail('Cannot delete root');
      const nodes = { ...state.nodes };
      const expanded = { ...state.expanded };
      for (const id of collectSubtree(state, node.id)) { delete nodes[id]; delete expanded[id]; }
      const parent = nodes[node.parentId];
      nodes[parent.id] = { ...parent, childIds: parent.childIds.filter((c) => c !== node.id) };
      return { state: { ...state, nodes, expanded }, error: null };
    }
    default:
      return fail('Unknown action');
  }
}
const explorerReducer = (state, action) => tryAction(state, action).state;

// Flat list of visible rows -> used for keyboard navigation (ArrowUp/Down) and virtualisation.
function getVisibleRows(state) {
  const rows = [];
  const walk = (id, depth) => {
    rows.push({ id, depth });
    if (state.nodes[id].type === 'folder' && state.expanded[id]) sortedChildren(state, id).forEach((c) => walk(c.id, depth + 1));
  };
  walk(state.rootId, 0);
  return rows;
}

function renderExplorer(state) {
  const renderNode = (id, level) => {
    const n = state.nodes[id];
    const isFolder = n.type === 'folder';
    const open = Boolean(state.expanded[id]);
    const actions = (isFolder ? '<button data-action="add-file">+file</button><button data-action="add-folder">+folder</button>' : '') +
      (id === state.rootId ? '' : '<button data-action="rename">rename</button><button data-action="delete">delete</button>');
    const children = isFolder && open && n.childIds.length
      ? `<ul role="group">${sortedChildren(state, id).map((c) => renderNode(c.id, level + 1)).join('')}</ul>` : '';
    return `<li role="treeitem" data-id="${id}" aria-level="${level}"${isFolder ? ` aria-expanded="${open}"` : ''}>` +
      `<div class="row"><span data-action="${isFolder ? 'toggle' : 'open'}">${isFolder ? (open ? '▾ 📂' : '▸ 📁') : '📄'} ${escapeHTML(n.name)}</span>${actions}</div>` +
      `${children}</li>`;
  };
  return `<ul role="tree" aria-label="Files">${renderNode(state.rootId, 1)}</ul>`;
}

function mountExplorer(root, nested, ui = window) {
  let state = normalize(nested);
  const paint = () => { root.innerHTML = renderExplorer(state); };
  const run = (action) => {
    const { state: next, error } = tryAction(state, action);
    if (error) ui.alert(error);
    if (next !== state) { state = next; paint(); }
  };
  root.addEventListener('click', (e) => { // ONE delegated listener for the whole tree
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const id = el.closest('li[data-id]').dataset.id;
    const a = el.dataset.action;
    if (a === 'toggle') run({ type: 'TOGGLE', id });
    if (a === 'add-file' || a === 'add-folder') {
      const name = ui.prompt(`New ${a === 'add-file' ? 'file' : 'folder'} name`);
      if (name !== null) run({ type: 'ADD', parentId: id, name, nodeType: a === 'add-file' ? 'file' : 'folder' });
    }
    if (a === 'rename') { const name = ui.prompt('Rename to', state.nodes[id].name); if (name !== null) run({ type: 'RENAME', id, name }); }
    if (a === 'delete' && ui.confirm(`Delete "${state.nodes[id].name}"?`)) run({ type: 'DELETE', id });
  });
  paint();
  return { getState: () => state };
}

if (typeof document !== 'undefined' && document.getElementById('fx-root')) {
  mountExplorer(document.getElementById('fx-root'), SAMPLE_FS);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Immutable NESTED updates (path copying): keep the nested shape and
 *    write updateNode(tree, id, fn) that returns a new tree, copying only
 *    the nodes on the path to the target. Pros: data stays in the API's
 *    shape, rendering is trivial. Cons: O(n) search per update, helpers for
 *    every operation.
 *
 * B) Path as id ("/src/utils/math.js"): natural for real file systems.
 *    Cons: renaming a folder changes the ids of ALL its descendants.
 *
 * C) Native <details><summary> for expand/collapse: zero JS for toggling,
 *    keyboard-accessible for free. Cons: harder to control state (persist
 *    expanded folders, "collapse all").
 *
 * D) Lazy loading: folders start with childIds = null; on first expand,
 *    fetch children and dispatch LOADED { id, children }.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: start rendering the nested data
 * recursively (that's what they want to see), then say "for updates I'll
 * normalise by id" — Approach 2. Mention A if they insist on nested data.
 */
function updateNested(node, id, fn) {
  if (node.id === id) return fn(node);
  if (!node.children) return node;
  let changed = false;
  const children = node.children
    .map((c) => { const u = updateNested(c, id, fn); if (u !== c) changed = true; return u; })
    .filter(Boolean); // fn may return null to delete
  return changed ? { ...node, children } : node; // untouched branches keep their identity
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS  (+ accessibility & performance notes)
// ==========================================================================
/*
 * EXTENSIONS INTERVIEWERS ASK FOR:
 * 1. Inline rename -> replace the label with an <input>, Enter = save,
 *    Escape = cancel, blur = save; keep `editingId` in state.
 * 2. Drag & drop to move -> MOVE { id, newParentId }; forbid moving a folder
 *    into its own descendant (walk up parentId from target).
 * 3. Persist expanded folders -> save `expanded` to localStorage.
 * 4. Search -> show matches + their ancestors, auto-expand ancestors.
 * 5. Keyboard: ↑/↓ through getVisibleRows, → expand / go to first child,
 *    ← collapse / go to parent, Enter open, F2 rename, Delete delete.
 * 6. Huge trees (50k files) -> virtualise getVisibleRows (render only the
 *    rows in the viewport, padding-left = depth * 16px).
 * 7. Show full path of a node -> walk parentId up to root, reverse, join('/').
 *
 * ACCESSIBILITY: role="tree" on the root list, role="treeitem" + aria-level
 * + aria-expanded (folders only) on items, role="group" for child lists;
 * one focusable item at a time (roving tabindex) with the arrow-key model
 * above; real <button>s for actions with clear labels.
 * PERFORMANCE: one delegated listener; render only expanded branches;
 * normalised state = O(1) lookups; virtualise for large trees.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Deleting a folder by unlinking it only -> its descendants stay in the
 *    nodes map forever (memory leak, ghost search results).
 * 2. Duplicate check that includes the node itself -> can't rename
 *    "a.js" to "A.js" / can't save an unchanged name.
 * 3. Adding into a file node.
 * 4. Sorting `childIds` in place during render -> mutates state.
 * 5. Rendering ALL nodes and hiding collapsed ones with CSS -> slow for big
 *    trees; render only expanded branches.
 * 6. innerHTML with raw file names -> XSS ("<img onerror=...>.js").
 * 7. Using array index paths ([0,2,1]) as ids -> they change after
 *    add/delete/sort.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}
const names = (s) => getVisibleRows(s).map((r) => `${'-'.repeat(r.depth)}${s.nodes[r.id].name}`);
const idOf = (s, name) => Object.values(s.nodes).find((n) => n.name === name).id;

// Approach 1
{
  const tree = withIds(SAMPLE_FS);
  const src = tree.children[0];
  addNested(tree, src.id, 'app.js', 'file');
  check('Nested: add into src', src.children.map((c) => c.name), ['index.js', 'utils', 'app.js']);
  check('Nested: cannot add into a file', addNested(tree, tree.children[1].id, 'x', 'file'), false);
  renameNested(tree, src.id, 'lib');
  deleteNested(tree, src.children[1].id);
  check('Nested: rename + delete', [tree.children[0].name, tree.children[0].children.map((c) => c.name)], ['lib', ['index.js', 'app.js']]);
  check('Nested: cannot delete root', deleteNested(tree, tree.id), false);
}

// Approach 2
{
  let s = normalize(SAMPLE_FS);
  check('initial: only root expanded, folders first, sorted', names(s), ['root', '-public', '-src', '-README.md']);
  s = explorerReducer(s, { type: 'TOGGLE', id: idOf(s, 'src') });
  s = explorerReducer(s, { type: 'TOGGLE', id: idOf(s, 'utils') });
  check('expand src + utils (recursive)', names(s), ['root', '-public', '-src', '--utils', '---math.js', '--index.js', '-README.md']);
  s = explorerReducer(s, { type: 'TOGGLE', id: idOf(s, 'src') });
  check('collapse src hides whole subtree', names(s), ['root', '-public', '-src', '-README.md']);

  const src = idOf(s, 'src');
  s = explorerReducer(s, { type: 'ADD', parentId: src, name: '  app.js ', nodeType: 'file' });
  check('add file trims name + auto-expands parent', names(s).slice(2, 7), ['-src', '--utils', '---math.js', '--app.js', '--index.js']);
  check('add duplicate (case-insensitive) rejected', tryAction(s, { type: 'ADD', parentId: src, name: 'INDEX.JS' }).error, '"INDEX.JS" already exists');
  check('add into a file rejected', tryAction(s, { type: 'ADD', parentId: idOf(s, 'README.md'), name: 'x' }).error, 'Can only add inside a folder');
  check('empty name rejected', tryAction(s, { type: 'ADD', parentId: src, name: '   ' }).error, 'Name is required');
  check('slash in name rejected', tryAction(s, { type: 'ADD', parentId: src, name: 'a/b' }).error, 'Name cannot contain / or \\');

  const app = idOf(s, 'app.js');
  check('rename to sibling name rejected', tryAction(s, { type: 'RENAME', id: app, name: 'index.js' }).error, '"index.js" already exists');
  check('rename to own name (different case) allowed', tryAction(s, { type: 'RENAME', id: app, name: 'App.js' }).error, null);
  const before = s;
  s = explorerReducer(s, { type: 'RENAME', id: app, name: 'main.js' });
  check('rename is immutable', [before.nodes[app].name, s.nodes[app].name], ['app.js', 'main.js']);
  check('rename root rejected', tryAction(s, { type: 'RENAME', id: s.rootId, name: 'x' }).error, 'Cannot rename root');

  const countBefore = Object.keys(s.nodes).length;
  s = explorerReducer(s, { type: 'DELETE', id: src });
  check('delete folder removes whole subtree (5 nodes) from map', Object.keys(s.nodes).length, countBefore - 5);
  check('delete: visible rows', names(s), ['root', '-public', '-README.md']);
  check('delete: expanded entries cleaned', s.expanded[src], undefined);
  check('delete root rejected', tryAction(s, { type: 'DELETE', id: s.rootId }).error, 'Cannot delete root');
  s = explorerReducer(s, { type: 'ADD', parentId: idOf(s, 'public'), name: 'img', nodeType: 'folder' });
  check('add folder in empty folder', names(s), ['root', '-public', '--img', '-README.md']);
  check('state is plain JSON (persistable)', JSON.parse(JSON.stringify(s)).nodes[s.rootId].name, 'root');
}
{
  const s = normalize({ name: 'r', type: 'folder', children: [{ name: '<img src=x onerror=alert(1)>', type: 'file' }] });
  const html = renderExplorer(s);
  check('render escapes names', html.includes('&lt;img src=x') && !html.includes('<img'), true);
  check('render ARIA tree roles', [html.includes('role="tree"'), html.includes('aria-expanded="true"'), html.includes('aria-level="2"')], [true, true, true]);
}
{ // mount with a tiny hand-written mock (no DOM) — only checks the UI adapter wiring
  if (typeof document === 'undefined') {
    let handler = null;
    const rootMock = { innerHTML: '', addEventListener: (_t, fn) => { handler = fn; } };
    const uiMock = { prompt: () => 'notes.txt', confirm: () => true, alert: () => {} };
    const app = mountExplorer(rootMock, SAMPLE_FS, uiMock);
    const rootId = app.getState().rootId;
    const li = { dataset: { id: rootId } };
    const button = { dataset: { action: '' }, closest: () => li }; // button.closest('li[data-id]') -> li
    const fakeTarget = (action) => { button.dataset.action = action; return { closest: () => button }; };
    handler({ target: fakeTarget('add-file') });
    check('mock DOM: +file via prompt adds "notes.txt"', rootMock.innerHTML.includes('notes.txt'), true);
  }
}

// Approach 3
{
  const tree = withIds(SAMPLE_FS);
  const srcId = tree.children[0].id;
  const renamed = updateNested(tree, srcId, (n) => ({ ...n, name: 'lib' }));
  check('updateNested: rename copies path only', [renamed.children[0].name, tree.children[0].name, renamed.children[1] === tree.children[1]], ['lib', 'src', true]);
  const deleted = updateNested(tree, srcId, () => null);
  check('updateNested: return null deletes', deleted.children.map((c) => c.name), ['README.md', 'public']);
}
