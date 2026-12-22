import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Demo, { NaiveTagList, PropDrillingExample, TagList } from './03-components-and-props.jsx';

const items = (list) => within(list).getAllByRole('listitem').map((li) => li.firstChild.textContent.trim());

describe('Approach 1 — NaiveTagList', () => {
  it('sorts by mutating the parent array — the bug', () => {
    const tags = ['react', 'css', 'javascript'];
    render(<NaiveTagList tags={tags} title="Tags" />);
    expect(tags).toEqual(['css', 'javascript', 'react']); // the caller's array changed
  });

  it('crashes when tags is missing (no default)', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<NaiveTagList />)).toThrow();
    console.error.mockRestore();
  });
});

describe('Approach 2 — TagList', () => {
  it('shows tags sorted without touching the prop', () => {
    const tags = ['react', 'css', 'javascript'];
    render(<TagList tags={tags} />);
    expect(items(screen.getByRole('list', { name: 'sorted tags' }))).toEqual(['css', 'javascript', 'react']);
    expect(tags).toEqual(['react', 'css', 'javascript']);
  });

  it('uses default title and handles missing tags', () => {
    render(<TagList />);
    expect(screen.getByRole('heading', { name: 'Tags' })).toBeInTheDocument();
    expect(screen.getByText('No tags')).toBeInTheDocument();
  });

  it('calls onRemove with the tag (events flow up)', async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    render(<TagList tags={['b', 'a']} onRemove={onRemove} />);
    await user.click(screen.getByRole('button', { name: 'remove a' }));
    expect(onRemove).toHaveBeenCalledWith('a');
  });

  it('forwards extra props (...rest) to the root element', () => {
    render(<TagList tags={['x']} data-testid="root" aria-label="my tags" />);
    expect(screen.getByTestId('root')).toHaveAttribute('aria-label', 'my tags');
  });
});

it('Approach 3C: prop drilling still reaches the deep child', () => {
  render(<PropDrillingExample user={{ name: 'Grace' }} />);
  expect(screen.getByLabelText('avatar')).toHaveTextContent('G');
});

describe('Demo', () => {
  it('naive side: parent order is corrupted after an unrelated re-render', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    expect(screen.getByTestId('naive-parent-order')).toHaveTextContent('react, css, javascript');
    await user.click(screen.getByRole('button', { name: 're-render parent' }));
    expect(screen.getByTestId('naive-parent-order')).toHaveTextContent('css, javascript, react');
  });

  it('correct side: parent order is kept and remove updates the parent', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.click(screen.getByRole('button', { name: 're-render parent' }));
    expect(screen.getByTestId('parent-order')).toHaveTextContent('react, css, javascript');
    await user.click(screen.getByRole('button', { name: 'remove css' }));
    expect(screen.getByTestId('parent-order')).toHaveTextContent("Parent's added order: react, javascript");
  });
});
