/**
 * ==========================================================================
 * Machine Coding | Q13: File explorer (recursive tree, add / delete, expand)
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a VS Code-style file explorer from a nested JSON structure.
 *    Folders can be expanded and collapsed. Inside any folder the user can add
 *    a new file or folder (typed inline), and any item can be deleted.
 *
 *    Example input:
 *      { name: 'root', isFolder: true, children: [
 *          { name: 'src', isFolder: true, children: [{ name: 'App.jsx' }] },
 *          { name: 'package.json' } ] }
 *    Output:
 *      ▾ root
 *         ▸ src
 *           package.json
 *    Click "src" → it opens and shows App.jsx. Click "+ File" on src, type
 *    "main.jsx", press Enter → src now has App.jsx and main.jsx.
 *
 *    Constraints: unlimited depth; names must not be empty or duplicate within
 *    the same folder.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: this is the "recursive component" question
 *      with CRUD. Same core skills as nested comments (Q12): a component that
 *      renders itself, and immutable updates deep in a tree.
 *    - Clarifying questions to ask:
 *        * Is the data given nested, or flat with parentId?
 *        * Should folders be sorted before files, alphabetically?
 *        * Rename too? Drag to move? (Usually "if time permits".)
 *        * Should the expanded state survive a delete/re-add or a reload?
 *        * Keyboard navigation required? (Senior rounds: yes, role="tree".)
 *    - Component tree:
 *        <FileExplorer data>
 *          <TreeNode node depth>           (row: toggle, name, + File, + Folder, Delete)
 *            <NewItemInput />              (inline input while adding)
 *            <TreeNode … />  × children    ← recursion (only when expanded)
 *    - State shape:
 *        tree: { id, name, isFolder, children?: Node[] }   (owned by FileExplorer)
 *        expanded: Set<id>                                  (lifted up, so it can
 *                                                            be reset / persisted)
 *        adding: { parentId, isFolder } | null              (one inline input at a time)
 *    - Suggested 60–90 min plan:
 *        0–10   clarify, agree on the node shape, sketch the recursion
 *        10–25  render the tree recursively with indentation
 *        25–35  expand / collapse
 *        35–55  add file / folder (pure insertNode helper), delete (deleteNode)
 *        55–70  validation (empty, duplicates), sorting, auto-expand on add
 *        70–90  a11y: role="tree"/"treeitem", aria-expanded, keyboard; tests
 *    - Edge cases: adding into a collapsed folder (expand it first), deleting
 *      the root (don't allow), empty folders (show they are folders), names
 *      with spaces only, duplicate names ("a.js" and "A.js"? ask), very deep
 *      trees (indent by depth, not by nested padding forever).
 */
import { useCallback, useMemo, useRef, useState } from 'react';

export const meta = {
  title: 'File explorer (recursive tree, add / delete, expand)',
  difficulty: 'Advanced',
  importance: 'Moderately Asked',
};

let seq = 0;
const uid = () => `n${++seq}`;

/** Adds ids to raw JSON so every node can be addressed. */
export function withIds(node) {
  return {
    ...node,
    id: node.id ?? uid(),
    ...(node.isFolder ? { children: (node.children ?? []).map(withIds) } : {}),
  };
}

const SAMPLE = {
  name: 'root',
  isFolder: true,
  children: [
    { name: 'src', isFolder: true, children: [{ name: 'App.jsx' }, { name: 'components', isFolder: true, children: [] }] },
    { name: 'public', isFolder: true, children: [{ name: 'favicon.ico' }] },
    { name: 'package.json' },
  ],
};

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST: each Folder owns its own open/closed state
// ==========================================================================
/*
 * Logic: one recursive component. A folder keeps `isOpen` in local useState;
 * when open it maps over children and renders itself for each. The tree data
 * lives at the top, and add/delete are recursive helpers that rebuild the
 * path to the changed folder.
 *
 * Code explanation:
 *   insertNode(tree, parentId, item) → copy-on-write walk; appends to the
 *     matching folder's children.
 *   deleteNode(tree, id)             → filter at every level.
 *   <SimpleNode>                     → row + (when adding) an input; Enter adds.
 *
 * What's limited:
 *   - Expanded state is scattered across components: you can't "collapse
 *     all", persist it, or auto-expand a folder from outside.
 *   - No validation (duplicates, empty names), no sorting, no keyboard support.
 *   - Deleting a folder and adding one with the same position can re-use
 *     local state if keys are wrong (we use ids, so we're fine).
 *
 * Dry run: tree root[src[App.jsx]], add file "main.jsx" in src
 *   insertNode(root, src.id, main) → root is not src → recurse into children
 *   src matches → { ...src, children: [App.jsx, main.jsx] } → new root
 *
 * Time: O(n) per add/delete (walk the tree). Render: O(visible nodes).
 */
export function insertNode(node, parentId, item) {
  if (node.id === parentId && node.isFolder) {
    return { ...node, children: [...node.children, item] };
  }
  if (!node.isFolder) return node;
  return { ...node, children: node.children.map((c) => insertNode(c, parentId, item)) };
}

export function deleteNode(node, id) {
  if (!node.isFolder) return node;
  return {
    ...node,
    children: node.children.filter((c) => c.id !== id).map((c) => deleteNode(c, id)),
  };
}

function SimpleNode({ node, onAdd, onDelete, isRoot = false }) {
  const [isOpen, setIsOpen] = useState(isRoot);
  const [adding, setAdding] = useState(null); // 'file' | 'folder' | null

  if (!node.isFolder) {
    return (
      <div style={{ paddingLeft: 16 }}>
        📄 {node.name} <button onClick={() => onDelete(node.id)} aria-label={`delete ${node.name}`}>×</button>
      </div>
    );
  }

  return (
    <div style={{ paddingLeft: isRoot ? 0 : 16 }}>
      <span onClick={() => setIsOpen((o) => !o)} style={{ cursor: 'pointer' }}>
        {isOpen ? '📂' : '📁'} {node.name}
      </span>{' '}
      <button onClick={() => { setIsOpen(true); setAdding('file'); }}>+ File</button>
      <button onClick={() => { setIsOpen(true); setAdding('folder'); }}>+ Folder</button>
      {!isRoot && <button onClick={() => onDelete(node.id)} aria-label={`delete ${node.name}`}>×</button>}
      {isOpen && (
        <div>
          {adding && (
            <input
              autoFocus
              aria-label={`new ${adding} name`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && e.currentTarget.value) {
                  onAdd(node.id, e.currentTarget.value, adding === 'folder');
                  setAdding(null);
                }
              }}
              onBlur={() => setAdding(null)}
              style={{ marginLeft: 16 }}
            />
          )}
          {node.children.map((c) => (
            <SimpleNode key={c.id} node={c} onAdd={onAdd} onDelete={onDelete} />
          ))}
        </div>
      )}
    </div>
  );
}

export function SimpleFileExplorer({ data = SAMPLE }) {
  const [tree, setTree] = useState(() => withIds(data));
  return (
    <div aria-label="simple explorer">
      <SimpleNode
        isRoot
        node={tree}
        onAdd={(parentId, name, isFolder) =>
          setTree((t) => insertNode(t, parentId, withIds({ name, isFolder, children: [] })))
        }
        onDelete={(id) => setTree((t) => deleteNode(t, id))}
      />
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — ROBUST: lifted expand state, validation, ARIA tree, keyboard
// ==========================================================================
/*
 * What changes and why:
 *   - `expanded` is ONE Set in the parent. Now "auto-expand on add", "collapse
 *     all" and persistence are one-liners.
 *   - validateName(): trims, rejects empty, rejects names already used in
 *     that folder (case-insensitive, like macOS/Windows).
 *   - sortChildren(): folders first, then A→Z, done at render time (derived,
 *     not stored), so the data keeps insertion order.
 *   - ARIA: role="tree" on the container, role="treeitem" on each row,
 *     aria-expanded on folders, aria-level for depth, role="group" for
 *     children. Screen readers announce "src, collapsed, level 2".
 *   - Keyboard (WAI-ARIA tree pattern, simplified): ArrowRight opens a
 *     folder, ArrowLeft closes it, ArrowUp/Down move focus between VISIBLE
 *     rows, Delete removes. Moving focus uses a flat list of visible ids
 *     (flattenVisible), the same list you'd virtualize for huge trees.
 *   - One `adding` object for the whole tree → only one inline input at a time.
 *
 * Dry run: expanded={root}. User focuses "src" and presses ArrowRight
 *   → toggle(src) → expanded={root, src} → src's children render, aria-expanded=true
 *   ArrowDown → visible = [root, src, components, App.jsx, public, package.json]
 *             → focus moves to "components" (folders sorted first)
 *   Click "+ File" on src, type "app.jsx", Enter → validateName finds
 *   "App.jsx" already (case-insensitive) → error shown, nothing added.
 *
 * Time: add/delete O(n); toggle O(1) (Set copy is O(expanded)); keyboard
 * navigation O(visible) to build the flat list. Space: O(n).
 */
export function sortChildren(children) {
  return [...children].sort((a, b) =>
    a.isFolder === b.isFolder ? a.name.localeCompare(b.name) : a.isFolder ? -1 : 1,
  );
}

export function findNode(node, id) {
  if (node.id === id) return node;
  if (!node.isFolder) return null;
  for (const c of node.children) {
    const hit = findNode(c, id);
    if (hit) return hit;
  }
  return null;
}

export function validateName(folder, rawName) {
  const name = rawName.trim();
  if (!name) return 'Name is required';
  if (/[\\/]/.test(name)) return 'Name cannot contain / or \\';
  if (folder.children.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    return `"${name}" already exists in ${folder.name}`;
  }
  return null;
}

/** Visible rows in display order — used for arrow-key focus (and virtualization). */
export function flattenVisible(node, expanded, depth = 1, out = []) {
  out.push({ id: node.id, depth });
  if (node.isFolder && expanded.has(node.id)) {
    for (const c of sortChildren(node.children)) flattenVisible(c, expanded, depth + 1, out);
  }
  return out;
}

function NewItemInput({ folder, isFolder, onDone, onCancel }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState(null);
  return (
    <div role="none" style={{ paddingLeft: 20 }}>
      <input
        autoFocus
        aria-label={`New ${isFolder ? 'folder' : 'file'} name in ${folder.name}`}
        aria-invalid={Boolean(error)}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError(null);
        }}
        onKeyDown={(e) => {
          e.stopPropagation(); // don't let tree navigation steal arrow keys
          if (e.key === 'Escape') onCancel();
          if (e.key === 'Enter') {
            const err = validateName(folder, value);
            if (err) setError(err);
            else onDone(value.trim());
          }
        }}
      />
      {error && (
        <span role="alert" style={{ color: 'crimson', marginLeft: 8 }}>
          {error}
        </span>
      )}
    </div>
  );
}

function TreeNode({ node, depth, ctx }) {
  const { expanded, toggle, adding, setAdding, add, remove, focusedId, setFocusedId, registerRow, isRoot } = ctx;
  const isOpen = node.isFolder && expanded.has(node.id);
  const root = isRoot(node.id);

  return (
    <li
      role="treeitem"
      aria-level={depth}
      aria-expanded={node.isFolder ? isOpen : undefined}
      aria-selected={focusedId === node.id}
      aria-label={node.name}
      tabIndex={focusedId === node.id ? 0 : -1} // roving tabindex: one tab stop for the whole tree
      ref={(el) => registerRow(node.id, el)}
      onFocus={(e) => {
        if (e.target === e.currentTarget) setFocusedId(node.id);
      }}
      style={{ listStyle: 'none', outlineOffset: -2 }}
    >
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', paddingLeft: (depth - 1) * 16 }}>
        {node.isFolder ? (
          <button tabIndex={-1} aria-hidden="true" onClick={() => toggle(node.id)} style={{ width: 24 }}>
            {isOpen ? '▾' : '▸'}
          </button>
        ) : (
          <span style={{ width: 24 }} />
        )}
        <span onClick={() => node.isFolder && toggle(node.id)}>
          {node.isFolder ? '📁' : '📄'} {node.name}
        </span>
        {node.isFolder && (
          <>
            <button tabIndex={-1} onClick={() => setAdding({ parentId: node.id, isFolder: false })} aria-label={`New file in ${node.name}`}>
              + File
            </button>
            <button tabIndex={-1} onClick={() => setAdding({ parentId: node.id, isFolder: true })} aria-label={`New folder in ${node.name}`}>
              + Folder
            </button>
          </>
        )}
        {!root && (
          <button tabIndex={-1} onClick={() => remove(node.id)} aria-label={`Delete ${node.name}`}>
            🗑
          </button>
        )}
      </div>
      {node.isFolder && (isOpen || adding?.parentId === node.id) && (
        <ul role="group" style={{ padding: 0, margin: 0 }}>
          {adding?.parentId === node.id && (
            <NewItemInput
              folder={node}
              isFolder={adding.isFolder}
              onCancel={() => setAdding(null)}
              onDone={(name) => add(node.id, name, adding.isFolder)}
            />
          )}
          {sortChildren(node.children).map((c) => (
            <TreeNode key={c.id} node={c} depth={depth + 1} ctx={ctx} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function FileExplorer({ data = SAMPLE, label = 'File explorer' }) {
  const [tree, setTree] = useState(() => withIds(data));
  const [expanded, setExpanded] = useState(() => new Set([tree.id]));
  const [adding, setAdding] = useState(null);
  const [focusedId, setFocusedId] = useState(tree.id);
  const rows = useRef(new Map());

  const toggle = useCallback((id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const add = useCallback((parentId, name, isFolder) => {
    setTree((t) => insertNode(t, parentId, withIds({ name, isFolder, children: [] })));
    setExpanded((prev) => new Set(prev).add(parentId)); // show what was just added
    setAdding(null);
  }, []);

  const remove = useCallback(
    (id) => {
      if (id === tree.id) return; // never delete the root
      setTree((t) => deleteNode(t, id));
      setFocusedId((f) => (f === id ? tree.id : f));
    },
    [tree.id],
  );

  const visible = useMemo(() => flattenVisible(tree, expanded), [tree, expanded]);

  function focusRow(id) {
    setFocusedId(id);
    rows.current.get(id)?.focus();
  }

  function onKeyDown(e) {
    const i = visible.findIndex((r) => r.id === focusedId);
    const node = findNode(tree, focusedId);
    if (i === -1 || !node) return;
    const open = node.isFolder && expanded.has(node.id);
    switch (e.key) {
      case 'ArrowDown':
        if (i < visible.length - 1) focusRow(visible[i + 1].id);
        break;
      case 'ArrowUp':
        if (i > 0) focusRow(visible[i - 1].id);
        break;
      case 'ArrowRight':
        if (node.isFolder && !open) toggle(node.id);
        break;
      case 'ArrowLeft':
        if (open) toggle(node.id);
        break;
      case 'Enter':
        if (node.isFolder) toggle(node.id);
        break;
      case 'Delete':
        remove(node.id);
        break;
      default:
        return;
    }
    e.preventDefault();
  }

  const ctx = {
    expanded,
    toggle,
    adding,
    setAdding: (a) => {
      setAdding(a);
      if (a) setExpanded((prev) => new Set(prev).add(a.parentId));
    },
    add,
    remove,
    focusedId,
    setFocusedId,
    registerRow: (id, el) => (el ? rows.current.set(id, el) : rows.current.delete(id)),
    isRoot: (id) => id === tree.id,
  };

  return (
    <div>
      <button onClick={() => setExpanded(new Set([tree.id]))}>Collapse all</button>
      <ul role="tree" aria-label={label} onKeyDown={onKeyDown} style={{ padding: 0 }}>
        <TreeNode node={tree} depth={1} ctx={ctx} />
      </ul>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Normalized state: { byId: { id: { name, isFolder, parentId, childIds } }, rootId }.
 *    + Add/delete/rename/move are O(1) lookups; "move to folder" is just
 *      changing parentId and two childIds arrays. Best for drag-and-drop moves.
 *    - Must delete whole subtrees manually (see collectSubtree in Q12).
 *
 * B) Flat rendering of `flattenVisible()` instead of recursive components.
 *    Render visible rows as one flat list with paddingLeft = depth * 16.
 *    + Trivial to virtualize (react-window) for 100k-file trees; keyboard nav
 *      is just index ± 1. - Loses the nested DOM (use aria-level/aria-setsize).
 *
 * C) Native <details>/<summary> for folders.
 *    + Expand/collapse and keyboard toggle for free, zero state.
 *    - Hard to control from outside (collapse all), not an ARIA tree.
 *
 * D) Libraries: react-arborist, react-complex-tree. Mention, don't use.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 1 gets a working explorer in
 * ~25 minutes. Then lift `expanded` up and add validation (the core of
 * Approach 2). Mention A when asked about "move" and B for huge trees.
 */
export function NativeDetailsTree({ node }) {
  if (!node.isFolder) return <div style={{ paddingLeft: 16 }}>📄 {node.name}</div>;
  return (
    <details style={{ paddingLeft: 16 }}>
      <summary>{node.name}</summary>
      {node.children.map((c) => (
        <NativeDetailsTree key={c.name} node={c} />
      ))}
    </details>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Add rename." → Same inline input as add, pre-filled; validate against
 *    siblings EXCLUDING the node itself; updateNode(tree, id, { name }).
 * 2. "Persist the tree and expanded folders." → localStorage; store the Set
 *    as an array (JSON can't serialize a Set).
 * 3. "Move files by drag and drop." → Normalized state (3A); forbid dropping
 *    a folder into its own descendant (walk up parentId to check).
 * 4. "The tree comes from an API, lazily per folder." → Folder nodes get
 *    `children: null` until opened; on expand, fetch and insert; show a
 *    spinner row; cache loaded folders.
 * 5. "Search / filter files." → Keep nodes that match OR have a matching
 *    descendant; auto-expand those ancestors (derived with useMemo).
 * 6. "It's slow with 50,000 files." → Only expanded folders render already;
 *    then flatten + virtualize (3B); memo rows keyed by id.
 * 7. "Show file-type icons." → Map extension → icon in a lookup object.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Mutating the nested data: `folder.children.push(item); setTree(tree)` —
 *    same root reference, React bails out, nothing re-renders.
 * 2. key={index} or key={name}: two folders can contain "index.js", and
 *    deleting shifts indexes so expanded state jumps to the wrong row.
 * 3. Rendering children of collapsed folders and hiding them with CSS: the
 *    whole tree renders every time (slow) and screen readers still see it.
 * 4. Adding into a collapsed folder: the new item is "added" but invisible.
 *    Expand the parent on add.
 * 5. Allowing delete of the root → empty explorer with no way to add.
 * 6. Every row being a tab stop: 500 rows = 500 Tab presses. Use a roving
 *    tabindex (one row tabbable) + arrow keys.
 * 7. Sorting the state array in place during render (`children.sort()`)
 *    mutates state. Copy first: `[...children].sort()`.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery. Tab into the
// right-hand tree and use the arrow keys.
// Tests: `npm test -- 13-file-explorer` (see 13-file-explorer.test.jsx).
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: local open state</h3>
        <SimpleFileExplorer />
      </section>
      <section>
        <h3>Approach 2: ARIA tree + validation</h3>
        <FileExplorer />
      </section>
      <section>
        <h3>Approach 3C: native &lt;details&gt;</h3>
        <NativeDetailsTree node={SAMPLE} />
      </section>
    </div>
  );
}
