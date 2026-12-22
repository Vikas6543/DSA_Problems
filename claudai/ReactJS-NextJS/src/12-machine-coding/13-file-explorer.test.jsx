import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Demo, {
  FileExplorer,
  SimpleFileExplorer,
  deleteNode,
  flattenVisible,
  insertNode,
  sortChildren,
  validateName,
  withIds,
} from './13-file-explorer.jsx';

const data = {
  name: 'root',
  isFolder: true,
  children: [
    { name: 'src', isFolder: true, children: [{ name: 'App.jsx' }] },
    { name: 'package.json' },
  ],
};

describe('pure helpers', () => {
  const tree = withIds(data);
  const src = tree.children[0];

  it('insertNode adds into the right folder immutably', () => {
    const next = insertNode(tree, src.id, { id: 'x', name: 'main.jsx' });
    expect(next.children[0].children.map((c) => c.name)).toEqual(['App.jsx', 'main.jsx']);
    expect(tree.children[0].children).toHaveLength(1);
    expect(next.children[1]).toBe(tree.children[1]); // files are returned as-is
  });

  it('deleteNode removes a folder with everything inside', () => {
    const next = deleteNode(tree, src.id);
    expect(next.children.map((c) => c.name)).toEqual(['package.json']);
  });

  it('sortChildren puts folders first, then A→Z, without mutating', () => {
    const kids = [{ name: 'b.js' }, { name: 'z', isFolder: true }, { name: 'a.js' }, { name: 'c', isFolder: true }];
    expect(sortChildren(kids).map((k) => k.name)).toEqual(['c', 'z', 'a.js', 'b.js']);
    expect(kids[0].name).toBe('b.js');
  });

  it('validateName rejects empty, slashes and case-insensitive duplicates', () => {
    expect(validateName(src, '   ')).toBe('Name is required');
    expect(validateName(src, 'a/b')).toMatch(/cannot contain/);
    expect(validateName(src, 'app.JSX')).toMatch(/already exists/);
    expect(validateName(src, 'new.js')).toBeNull();
  });

  it('flattenVisible lists only expanded rows, with depth', () => {
    expect(flattenVisible(tree, new Set([tree.id])).map((r) => r.depth)).toEqual([1, 2, 2]);
    expect(flattenVisible(tree, new Set([tree.id, src.id]))).toHaveLength(4);
  });
});

describe('Approach 1: SimpleFileExplorer', () => {
  it('expands, adds a file with Enter, deletes it', () => {
    render(<SimpleFileExplorer data={data} />);
    expect(screen.queryByText(/App\.jsx/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText(/src/));
    expect(screen.getByText(/App\.jsx/)).toBeInTheDocument();

    fireEvent.click(screen.getAllByText('+ File')[1]); // src's button
    fireEvent.keyDown(screen.getByLabelText('new file name'), {
      key: 'Enter',
      target: { value: 'main.jsx' },
    });
    expect(screen.getByText(/main\.jsx/)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('delete main.jsx'));
    expect(screen.queryByText(/main\.jsx/)).not.toBeInTheDocument();
  });
});

describe('Approach 2: FileExplorer', () => {
  it('renders an ARIA tree with aria-expanded and aria-level', () => {
    render(<FileExplorer data={data} />);
    const tree = screen.getByRole('tree', { name: 'File explorer' });
    const src = within(tree).getByRole('treeitem', { name: 'src' });
    expect(src).toHaveAttribute('aria-expanded', 'false');
    expect(src).toHaveAttribute('aria-level', '2');
    fireEvent.click(within(src).getByText(/src/));
    expect(src).toHaveAttribute('aria-expanded', 'true');
    expect(within(src).getByRole('treeitem', { name: 'App.jsx' })).toHaveAttribute('aria-level', '3');
  });

  it('adds a folder into a collapsed folder (auto-expands) and validates duplicates', () => {
    render(<FileExplorer data={data} />);
    fireEvent.click(screen.getByLabelText('New folder in src'));
    const input = screen.getByLabelText('New folder name in src');
    fireEvent.change(input, { target: { value: 'app.jsx' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByRole('alert')).toHaveTextContent('already exists');

    fireEvent.change(input, { target: { value: 'hooks' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    const hooks = screen.getByRole('treeitem', { name: 'hooks' });
    expect(hooks).toHaveAttribute('aria-expanded', 'false');
    // folders sort before files inside src
    const names = within(screen.getByRole('treeitem', { name: 'src' }))
      .getAllByRole('treeitem')
      .map((el) => el.getAttribute('aria-label'));
    expect(names).toEqual(['hooks', 'App.jsx']);
  });

  it('Escape cancels adding; root cannot be deleted; delete removes a node', () => {
    render(<FileExplorer data={data} />);
    fireEvent.click(screen.getByLabelText('New file in root'));
    fireEvent.keyDown(screen.getByLabelText('New file name in root'), { key: 'Escape' });
    expect(screen.queryByLabelText('New file name in root')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Delete root')).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Delete package.json'));
    expect(screen.queryByRole('treeitem', { name: 'package.json' })).not.toBeInTheDocument();
  });

  it('keyboard: ArrowDown moves focus, ArrowRight/Left expand and collapse', () => {
    render(<FileExplorer data={data} />);
    const tree = screen.getByRole('tree');
    const root = screen.getByRole('treeitem', { name: 'root' });
    expect(root).toHaveAttribute('tabindex', '0');
    root.focus();
    fireEvent.keyDown(tree, { key: 'ArrowDown' });
    const src = screen.getByRole('treeitem', { name: 'src' });
    expect(src).toHaveFocus();
    fireEvent.keyDown(tree, { key: 'ArrowRight' });
    expect(src).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(tree, { key: 'ArrowLeft' });
    expect(src).toHaveAttribute('aria-expanded', 'false');
  });

  it('Collapse all closes every folder except the root', () => {
    render(<FileExplorer data={data} />);
    fireEvent.click(within(screen.getByRole('treeitem', { name: 'src' })).getByText(/src/));
    fireEvent.click(screen.getByText('Collapse all'));
    expect(screen.getByRole('treeitem', { name: 'src' })).toHaveAttribute('aria-expanded', 'false');
  });
});

it('Demo renders all approaches', () => {
  render(<Demo />);
  expect(screen.getByLabelText('simple explorer')).toBeInTheDocument();
  expect(screen.getByRole('tree')).toBeInTheDocument();
});
