import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Demo, {
  CommentSection,
  NestedComments,
  addReplyNested,
  buildTree,
  collectSubtree,
  commentsReducer,
  deleteNested,
  editNested,
  normalize,
} from './12-nested-comments.jsx';

const tree = [
  { id: 'a', text: 'A', replies: [{ id: 'b', text: 'B', replies: [{ id: 'c', text: 'C', replies: [] }] }] },
  { id: 'd', text: 'D', replies: [] },
];

describe('Approach 1 helpers (nested state)', () => {
  it('adds a reply deep in the tree without mutating the input', () => {
    const next = addReplyNested(tree, 'c', { id: 'x', text: 'X', replies: [] });
    expect(next[0].replies[0].replies[0].replies[0].text).toBe('X');
    expect(tree[0].replies[0].replies[0].replies).toHaveLength(0);
    expect(next[1]).not.toBe(tree[1]); // the walk copies every level (a known cost)
  });

  it('edits and deletes at any depth', () => {
    expect(editNested(tree, 'b', 'B2')[0].replies[0].text).toBe('B2');
    const del = deleteNested(tree, 'b');
    expect(del[0].replies).toEqual([]);
    expect(deleteNested(tree, 'a').map((c) => c.id)).toEqual(['d']);
  });
});

describe('Approach 2 reducer (normalized state)', () => {
  const state = normalize(tree);

  it('normalizes a nested tree', () => {
    expect(state.rootIds).toEqual(['a', 'd']);
    expect(state.byId.b).toMatchObject({ parentId: 'a', childIds: ['c'] });
  });

  it('ADD appends to the parent and keeps untouched nodes identical', () => {
    const next = commentsReducer(state, { type: 'ADD', id: 'x', parentId: 'c', text: 'X' });
    expect(next.byId.c.childIds).toEqual(['x']);
    expect(next.byId.x.parentId).toBe('c');
    expect(next.byId.a).toBe(state.byId.a);
    const root = commentsReducer(state, { type: 'ADD', id: 'y', text: 'Y' });
    expect(root.rootIds).toEqual(['a', 'd', 'y']);
  });

  it('EDIT changes only one node', () => {
    const next = commentsReducer(state, { type: 'EDIT', id: 'c', text: 'C2' });
    expect(next.byId.c.text).toBe('C2');
    expect(next.byId.b).toBe(state.byId.b);
  });

  it('DELETE removes the whole subtree and unlinks it from the parent', () => {
    expect(collectSubtree(state.byId, 'a').sort()).toEqual(['a', 'b', 'c']);
    const next = commentsReducer(state, { type: 'DELETE', id: 'b' });
    expect(Object.keys(next.byId).sort()).toEqual(['a', 'd']);
    expect(next.byId.a.childIds).toEqual([]);
    const rootDel = commentsReducer(state, { type: 'DELETE', id: 'a' });
    expect(rootDel.rootIds).toEqual(['d']);
  });

  it('ignores unknown ids', () => {
    expect(commentsReducer(state, { type: 'DELETE', id: 'nope' })).toBe(state);
    expect(commentsReducer(state, { type: 'EDIT', id: 'nope', text: '' })).toBe(state);
  });
});

it('Approach 3 buildTree turns a flat list into a nested tree', () => {
  const flat = [
    { id: '1', parentId: null, text: 'root' },
    { id: '2', parentId: '1', text: 'child' },
    { id: '3', parentId: '2', text: 'grandchild' },
  ];
  expect(buildTree(flat)[0].replies[0].replies[0].text).toBe('grandchild');
});

describe('UI', () => {
  it('Approach 1: reply and delete', () => {
    render(<NestedComments />);
    const first = screen.getByText('Great post').closest('li');
    fireEvent.click(within(first).getAllByText('Reply')[0]);
    fireEvent.change(screen.getByLabelText('reply text'), { target: { value: 'New reply' } });
    fireEvent.click(screen.getByText('Save'));
    expect(screen.getByText('New reply')).toBeInTheDocument();
    fireEvent.click(within(first).getAllByText('Delete')[0]);
    expect(screen.queryByText('Great post')).not.toBeInTheDocument();
    expect(screen.queryByText('New reply')).not.toBeInTheDocument();
  });

  it('Approach 2: posts, replies, edits, rejects empty text, deletes a thread', () => {
    render(<CommentSection />);
    expect(screen.getByText('4 comments')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Post'));
    expect(screen.getByRole('alert')).toHaveTextContent('Comment cannot be empty');

    fireEvent.change(screen.getByLabelText('New comment'), { target: { value: '  Hello  ' } });
    fireEvent.click(screen.getByText('Post'));
    expect(screen.getByText('Hello')).toBeInTheDocument();

    const carol = screen.getByText('I have a question').closest('li');
    fireEvent.click(within(carol).getByText('Reply'));
    fireEvent.change(screen.getByLabelText('Reply to Carol'), { target: { value: 'Answer' } });
    fireEvent.click(within(carol).getAllByText('Reply').at(-1)); // the form's submit button
    expect(within(carol).getByText('Answer')).toBeInTheDocument();

    fireEvent.click(within(carol).getAllByText('Edit')[0]);
    fireEvent.change(screen.getByLabelText('Edit comment by Carol'), { target: { value: 'Edited q' } });
    fireEvent.click(screen.getByText('Save'));
    expect(screen.getByText('Edited q')).toBeInTheDocument();

    const alice = screen.getByText('Great post').closest('li');
    fireEvent.click(within(alice).getAllByText('Delete')[0]);
    expect(screen.queryByText('Thanks Bob')).not.toBeInTheDocument();
    // 4 + Hello + Answer = 6, minus Alice's thread of 3 = 3
    expect(screen.getByText('3 comments')).toBeInTheDocument();
  });
});

it('Demo renders both approaches', () => {
  render(<Demo />);
  expect(screen.getByLabelText('nested comments')).toBeInTheDocument();
  expect(screen.getByLabelText('comments')).toBeInTheDocument();
});
