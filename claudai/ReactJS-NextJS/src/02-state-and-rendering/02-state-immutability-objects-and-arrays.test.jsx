import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Demo, {
  ImmutableTodos,
  NaiveTodos,
  addTodo,
  removeTodo,
  setCity,
  sortByText,
  toggleTodo,
} from './02-state-immutability-objects-and-arrays.jsx';

describe('Approach 1 (mutation) — the bug', () => {
  it('adding does not re-render until an unrelated render happens', async () => {
    const user = userEvent.setup();
    render(<NaiveTodos />);
    await user.type(screen.getByLabelText('New todo'), 'Milk');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByText('Items on screen: 0')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Unrelated re-render' }));
    expect(screen.getByText('Items on screen: 1')).toBeInTheDocument(); // the "ghost" item
  });

  it('mutating a nested object does not update the screen', async () => {
    const user = userEvent.setup();
    render(<NaiveTodos />);
    await user.click(screen.getByRole('button', { name: 'Move to Delhi' }));
    expect(screen.getByText('City: Pune')).toBeInTheDocument();
  });
});

describe('Approach 2 (immutable updates)', () => {
  it('adds, toggles and removes todos', async () => {
    const user = userEvent.setup();
    render(<ImmutableTodos />);
    await user.type(screen.getByLabelText('New todo'), 'Milk');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByText('Items on screen: 1')).toBeInTheDocument();
    const box = screen.getByRole('checkbox', { name: 'Milk' });
    await user.click(box);
    expect(box).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Remove Milk' }));
    expect(screen.getByText('Items on screen: 0')).toBeInTheDocument();
  });

  it('updates the nested city', async () => {
    const user = userEvent.setup();
    render(<ImmutableTodos />);
    await user.click(screen.getByRole('button', { name: 'Move to Delhi' }));
    expect(screen.getByText('City: Delhi')).toBeInTheDocument();
  });

  it('helpers never mutate and share untouched items', () => {
    const a = addTodo([], 'a');
    const b = addTodo(a, 'b');
    expect(a).toHaveLength(1);
    const toggled = toggleTodo(b, b[1].id);
    expect(toggled).not.toBe(b);
    expect(toggled[0]).toBe(b[0]); // structural sharing
    expect(b[1].done).toBe(false);
    expect(removeTodo(b, b[0].id)).toEqual([b[1]]);
    expect(sortByText([b[1], b[0]])[0]).toBe(b[0]);

    const user = { name: 'A', address: { city: 'Pune', zip: '1' } };
    const moved = setCity(user, 'Delhi');
    expect(user.address.city).toBe('Pune');
    expect(moved.address).toEqual({ city: 'Delhi', zip: '1' });
  });
});

it('Demo renders both approaches', () => {
  render(<Demo />);
  expect(screen.getAllByLabelText('New todo')).toHaveLength(2);
});
