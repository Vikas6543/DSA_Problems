/**
 * ==========================================================================
 * Machine Coding | Q12: Nested comments (reply / edit / delete, any depth)
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a comment section like Reddit or YouTube. Every comment can be
 *    replied to, and replies can be replied to, to any depth. Each comment can
 *    be edited and deleted. Deleting a comment removes its whole thread.
 *
 *    Example:
 *      Alice: "Great post"            [Reply] [Edit] [Delete]
 *        └ Bob: "Agreed"              [Reply] [Edit] [Delete]
 *            └ Alice: "Thanks Bob"
 *      Carol: "I have a question"
 *    Delete "Great post" → Alice, Bob and the nested reply all disappear.
 *
 *    Constraints: unlimited depth, empty text not allowed, only one reply box
 *    open at a time is a nice touch.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: two things are being tested. (1) Can you
 *      write a RECURSIVE component (a Comment renders a list of Comments)?
 *      (2) How do you SHAPE the state so updates deep in the tree are easy?
 *      Nested state mirrors the UI but every update needs a recursive walk.
 *      Normalized state (a flat map by id) makes every update O(1).
 *    - Clarifying questions to ask:
 *        * Max depth? Should deep threads collapse or show "Continue thread"?
 *        * Delete: remove the subtree, or show "[deleted]" and keep the replies?
 *        * Who can edit/delete? (Assume the current user can do everything.)
 *        * Data source: is the tree given nested, or as a flat list with parentId?
 *        * Votes / sorting / timestamps needed?
 *    - Component tree:
 *        <CommentSection>
 *          <CommentForm />                 (new top-level comment)
 *          <CommentList ids={rootIds}>
 *            <Comment id>                  (text, Reply / Edit / Delete)
 *              <CommentForm />             (reply or edit box, when open)
 *              <CommentList ids={childIds}/>   ← recursion
 *    - State shape (normalized):
 *        {
 *          byId: { c1: { id, text, author, parentId: null, childIds: ['c2'] }, … },
 *          rootIds: ['c1', 'c4'],
 *        }
 *        + UI state: which comment has an open reply/edit box (local to <Comment>).
 *    - Suggested 60–90 min plan:
 *        0–10   clarify; decide nested vs normalized; sketch the tree
 *        10–30  render a hard-coded nested tree recursively
 *        30–50  add reply (insert child) and delete (remove subtree)
 *        50–65  edit in place; empty-text validation; cancel buttons
 *        65–80  refactor to normalized state + reducer if time allows
 *        80–90  a11y (labels, list semantics), talk about perf and follow-ups
 *    - Edge cases: deleting a comment whose reply box is open, deleting the
 *      last child (childIds becomes []), whitespace-only text, very deep
 *      threads (indentation runs off screen), duplicate ids (use a counter or
 *      crypto.randomUUID, never Date.now() alone).
 */
import { useId, useReducer, useState } from 'react';

export const meta = {
  title: 'Nested comments (reply / edit / delete, any depth)',
  difficulty: 'Advanced',
  importance: 'Moderately Asked',
};

let seq = 100;
const nextId = () => `c${++seq}`;

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST: nested state + recursive helper functions
// ==========================================================================
/*
 * Logic: store comments exactly the way they look:
 *   [{ id, text, replies: [{ id, text, replies: [...] }] }]
 * Every change is a recursive walk that copies the path to the changed node
 * (immutability!) and leaves the rest untouched.
 *
 * Code explanation:
 *   addReplyNested(tree, parentId, node) → map over the level; if this is the
 *     parent, return a copy with the new reply appended; else recurse into
 *     its replies.
 *   editNested / deleteNested → the same walk; delete uses filter at each level.
 *   <NestedComment> renders itself, then renders its replies with <NestedComment>.
 *
 * What's limited: every update walks the whole tree, O(n). Every comment
 * object on the path is new, so memoising rows doesn't help much. Finding
 * "the parent of X" needs another walk. Fine for a 30-minute round.
 *
 * Dry run: tree = [A[B]], reply to B with "C"
 *   level 0: A is not B → recurse into A.replies
 *   level 1: B matches → { ...B, replies: [...B.replies, C] }
 *   back up: { ...A, replies: [newB] } → new root array [newA]
 *
 * Time: O(n) per update. Space: O(depth) recursion + O(depth) copied nodes.
 */
export function addReplyNested(list, parentId, node) {
  return list.map((c) =>
    c.id === parentId
      ? { ...c, replies: [...c.replies, node] }
      : { ...c, replies: addReplyNested(c.replies, parentId, node) },
  );
}

export function editNested(list, id, text) {
  return list.map((c) =>
    c.id === id ? { ...c, text } : { ...c, replies: editNested(c.replies, id, text) },
  );
}

export function deleteNested(list, id) {
  return list
    .filter((c) => c.id !== id)
    .map((c) => ({ ...c, replies: deleteNested(c.replies, id) }));
}

const SAMPLE_NESTED = [
  {
    id: 'n1',
    text: 'Great post',
    replies: [{ id: 'n2', text: 'Agreed', replies: [] }],
  },
  { id: 'n3', text: 'I have a question', replies: [] },
];

function NestedComment({ comment, onReply, onEdit, onDelete }) {
  const [mode, setMode] = useState(null); // 'reply' | 'edit' | null
  const [draft, setDraft] = useState('');

  function submit() {
    if (!draft.trim()) return;
    if (mode === 'reply') onReply(comment.id, draft.trim());
    else onEdit(comment.id, draft.trim());
    setMode(null);
    setDraft('');
  }

  return (
    <li>
      <span>{comment.text}</span>{' '}
      <button onClick={() => { setMode('reply'); setDraft(''); }}>Reply</button>
      <button onClick={() => { setMode('edit'); setDraft(comment.text); }}>Edit</button>
      <button onClick={() => onDelete(comment.id)}>Delete</button>
      {mode && (
        <div>
          <input aria-label={`${mode} text`} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button onClick={submit}>Save</button>
        </div>
      )}
      {comment.replies.length > 0 && (
        <ul>
          {comment.replies.map((r) => (
            <NestedComment key={r.id} comment={r} onReply={onReply} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function NestedComments({ initial = SAMPLE_NESTED }) {
  const [comments, setComments] = useState(initial);
  return (
    <ul aria-label="nested comments">
      {comments.map((c) => (
        <NestedComment
          key={c.id}
          comment={c}
          onReply={(pid, text) => setComments((t) => addReplyNested(t, pid, { id: nextId(), text, replies: [] }))}
          onEdit={(id, text) => setComments((t) => editNested(t, id, text))}
          onDelete={(id) => setComments((t) => deleteNested(t, id))}
        />
      ))}
    </ul>
  );
}

// ==========================================================================
// 3. APPROACH 2 — NORMALIZED STATE + reducer + reusable form
// ==========================================================================
/*
 * Why it is better: a flat `byId` map means "find comment X" is a lookup, not
 * a search. Reply / edit touch only 1–2 entries, and untouched comments keep
 * the SAME object. All logic lives in one pure reducer that is easy to test.
 *
 * Logic:
 *   ADD    → create the node; push its id to parent.childIds (or rootIds).
 *   EDIT   → replace one node's text.
 *   DELETE → collect the subtree ids (DFS over childIds), remove them from
 *            byId, and remove the id from its parent's childIds / rootIds.
 *
 * Code explanation:
 *   commentsReducer      → pure; returns new byId / rootIds, copies only what changes.
 *   collectSubtree(id)   → iterative DFS with a stack (no recursion limit).
 *   <Comment node>       → renders its children with <CommentList ids={node.childIds}>.
 *                          Note: we pass `byId` down, and byId is a new object
 *                          after every action, so React.memo would NOT skip
 *                          anything here. For real per-row skipping, each row
 *                          must subscribe to its own node (follow-up 6).
 *   <CommentForm>        → one reusable form for new / reply / edit; trims and
 *                          rejects empty text; labelled textarea; Escape cancels.
 *   a11y                 → nested <ul>/<li> gives screen readers the depth;
 *                          buttons carry aria-labels that name the author.
 *
 * Dry run: state { byId: {c1:{childIds:[c2]}, c2:{childIds:[]}}, rootIds:[c1] }
 *   DELETE c1 → subtree = [c1, c2] → byId = {} → rootIds = []
 *   ADD reply to c2 "hi" → byId.c9 = {parentId:c2}, byId.c2.childIds = [c9]
 *
 * Time: ADD/EDIT O(1) (plus copying the byId object, O(n) shallow);
 *       DELETE O(size of subtree + n). Space: O(n).
 */
export function normalize(nested, parentId = null, out = { byId: {}, rootIds: [] }) {
  for (const c of nested) {
    out.byId[c.id] = {
      id: c.id,
      text: c.text,
      author: c.author ?? 'You',
      parentId,
      childIds: (c.replies ?? []).map((r) => r.id),
    };
    if (parentId === null) out.rootIds.push(c.id);
    normalize(c.replies ?? [], c.id, out);
  }
  return out;
}

export function collectSubtree(byId, id) {
  const ids = [];
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop();
    if (!byId[cur]) continue;
    ids.push(cur);
    stack.push(...byId[cur].childIds);
  }
  return ids;
}

export function commentsReducer(state, action) {
  switch (action.type) {
    case 'ADD': {
      const { id, parentId = null, text, author = 'You' } = action;
      const byId = { ...state.byId, [id]: { id, text, author, parentId, childIds: [] } };
      if (parentId === null) return { byId, rootIds: [...state.rootIds, id] };
      const parent = state.byId[parentId];
      if (!parent) return state;
      byId[parentId] = { ...parent, childIds: [...parent.childIds, id] };
      return { ...state, byId };
    }
    case 'EDIT': {
      const node = state.byId[action.id];
      if (!node) return state;
      return { ...state, byId: { ...state.byId, [action.id]: { ...node, text: action.text } } };
    }
    case 'DELETE': {
      const node = state.byId[action.id];
      if (!node) return state;
      const byId = { ...state.byId };
      for (const id of collectSubtree(state.byId, action.id)) delete byId[id];
      if (node.parentId === null) {
        return { byId, rootIds: state.rootIds.filter((id) => id !== action.id) };
      }
      const parent = byId[node.parentId];
      byId[node.parentId] = { ...parent, childIds: parent.childIds.filter((id) => id !== action.id) };
      return { ...state, byId };
    }
    default:
      return state;
  }
}

export function CommentForm({ label, initialText = '', submitLabel = 'Post', onSubmit, onCancel }) {
  const [text, setText] = useState(initialText);
  const [error, setError] = useState('');
  const errorId = useId();

  function handleSubmit(e) {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) {
      setError('Comment cannot be empty');
      return;
    }
    onSubmit(clean);
    setText('');
    setError('');
  }

  return (
    <form onSubmit={handleSubmit} onKeyDown={(e) => e.key === 'Escape' && onCancel?.()}>
      <textarea
        aria-label={label}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        value={text}
        rows={2}
        onChange={(e) => setText(e.target.value)}
      />
      <div>
        <button type="submit">{submitLabel}</button>
        {onCancel && (
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
      {error && (
        <p id={errorId} role="alert" style={{ color: 'crimson', margin: 0 }}>
          {error}
        </p>
      )}
    </form>
  );
}

function CommentList({ ids, byId, dispatch, label }) {
  if (ids.length === 0) return null;
  return (
    <ul aria-label={label} style={{ listStyle: 'none', paddingLeft: 16, borderLeft: '1px solid #ccc' }}>
      {ids.map((id) => (
        <Comment key={id} node={byId[id]} byId={byId} dispatch={dispatch} />
      ))}
    </ul>
  );
}

function Comment({ node, byId, dispatch }) {
  const [mode, setMode] = useState(null); // 'reply' | 'edit' | null
  const close = () => setMode(null);

  return (
    <li style={{ margin: '6px 0' }}>
      {mode === 'edit' ? (
        <CommentForm
          label={`Edit comment by ${node.author}`}
          initialText={node.text}
          submitLabel="Save"
          onCancel={close}
          onSubmit={(text) => {
            dispatch({ type: 'EDIT', id: node.id, text });
            close();
          }}
        />
      ) : (
        <p style={{ margin: 0 }}>
          <strong>{node.author}:</strong> {node.text}
        </p>
      )}
      <div>
        <button aria-expanded={mode === 'reply'} onClick={() => setMode(mode === 'reply' ? null : 'reply')}>
          Reply
        </button>
        <button onClick={() => setMode('edit')}>Edit</button>
        <button onClick={() => dispatch({ type: 'DELETE', id: node.id })}>Delete</button>
      </div>
      {mode === 'reply' && (
        <CommentForm
          label={`Reply to ${node.author}`}
          submitLabel="Reply"
          onCancel={close}
          onSubmit={(text) => {
            dispatch({ type: 'ADD', id: nextId(), parentId: node.id, text });
            close();
          }}
        />
      )}
      <CommentList ids={node.childIds} byId={byId} dispatch={dispatch} label={`Replies to ${node.author}`} />
    </li>
  );
}

const SAMPLE = [
  {
    id: 'c1',
    author: 'Alice',
    text: 'Great post',
    replies: [{ id: 'c2', author: 'Bob', text: 'Agreed', replies: [{ id: 'c3', author: 'Alice', text: 'Thanks Bob', replies: [] }] }],
  },
  { id: 'c4', author: 'Carol', text: 'I have a question', replies: [] },
];

export function CommentSection({ initial = SAMPLE }) {
  const [state, dispatch] = useReducer(commentsReducer, initial, normalize);
  const count = Object.keys(state.byId).length;
  return (
    <section aria-label="comments">
      <h4>{count} comments</h4>
      <CommentForm label="New comment" onSubmit={(text) => dispatch({ type: 'ADD', id: nextId(), text })} />
      <CommentList ids={state.rootIds} byId={state.byId} dispatch={dispatch} label="Top-level comments" />
    </section>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Flat list from the API + build the tree on render (below).
 *    APIs usually return comments as rows: { id, parentId, text }. Keep that
 *    flat array as state (add = push, edit = map, delete = filter subtree) and
 *    derive the tree with a groupBy-parentId map in useMemo.
 *    + State is trivial and matches the database. - Rebuilding the tree is
 *      O(n) per change, and every row gets new objects (memo helps less).
 *
 * B) Soft delete: keep the node, set `deleted: true`, render "[deleted]".
 *    + Replies stay readable (this is what Reddit does). - Need cleanup rules.
 *
 * C) Context instead of prop-drilling `dispatch`: put dispatch in a context.
 *    + Cleaner props. dispatch is stable, so the context never triggers renders.
 *
 * D) Lazy-loaded replies ("View 12 replies") fetching children on demand.
 *    + Scales to huge threads. - Needs loading/error state per node.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: start with Approach 1 if the round is 45
 * minutes. Say out loud "nested state makes every update a tree walk; in
 * production I'd normalize" and switch to Approach 2 if time allows. Mention
 * A when the interviewer says "the API returns a flat list".
 */
export function buildTree(flat) {
  const byParent = new Map();
  for (const c of flat) {
    const key = c.parentId ?? null;
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(c);
  }
  const attach = (parentId) =>
    (byParent.get(parentId) ?? []).map((c) => ({ ...c, replies: attach(c.id) }));
  return attach(null);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Limit nesting to 3 levels visually." → Pass `depth` down; at depth ≥ 3
 *    stop indenting, or show a "Continue this thread →" link.
 * 2. "Collapse / expand a thread." → A `collapsed` boolean in <Comment>
 *    local state; show "[+] 4 replies" using collectSubtree(id).length - 1.
 * 3. "Add upvotes and sort replies by score." → Store `score` on the node;
 *    sort childIds with useMemo when rendering, not in state.
 * 4. "Keep replies when a parent is deleted." → Soft delete (Approach 3B).
 * 5. "Persist to a server with optimistic updates." → Dispatch immediately
 *    with a temp id, call the API, replace the temp id on success, roll back
 *    on error (React 19: useOptimistic).
 * 6. "10,000 comments are slow." → Keep normalized state in a store (Redux,
 *    Zustand, useSyncExternalStore) and let each memo'd row select only
 *    byId[id], so editing one comment re-renders one row. Also collapse by
 *    default, paginate replies, virtualize the flattened visible list.
 * 7. "Why not recursion in the delete helper?" → Fine for real data; the
 *    iterative stack avoids stack overflow on extremely deep chains.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Mutating the nested tree:
 *      parent.replies.push(newReply); setComments(comments)   // same reference → no render
 * 2. Using the array index as key: deleting comment 0 shifts the keys and the
 *    open reply box "moves" to a different comment. Use the comment id.
 * 3. Generating ids with Date.now(): two quick replies can get the same id.
 * 4. Deleting only the node in normalized state: its children stay in byId
 *    forever (memory leak, wrong comment count). Delete the whole subtree.
 * 5. Forgetting to remove the id from parent.childIds → <Comment> tries to
 *    render byId[deletedId] (undefined) and crashes.
 * 6. Keeping "which reply box is open" in the global reducer for no reason.
 *    It is local UI state; keep it in <Comment>.
 * 7. Allowing whitespace-only comments: always trim before validating.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 12-nested-comments` (see 12-nested-comments.test.jsx).
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: nested state</h3>
        <NestedComments />
      </section>
      <section>
        <h3>Approach 2: normalized state + reducer</h3>
        <CommentSection />
      </section>
    </div>
  );
}
