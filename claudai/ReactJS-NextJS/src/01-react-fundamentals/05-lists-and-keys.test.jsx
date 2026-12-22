import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Demo, { NaiveShoppingList, RandomKeyList, ShoppingList } from './05-lists-and-keys.jsx';

const rowNames = (list) => within(list).getAllByRole('listitem').map((li) => li.firstChild.textContent);

describe('Approach 1 — key={index}', () => {
  it('a typed note sticks to the POSITION after adding to the top — the bug', async () => {
    const user = userEvent.setup();
    render(<NaiveShoppingList />);
    await user.type(screen.getByLabelText('naive note for Milk'), 'buy 2');
    await user.click(screen.getByRole('button', { name: 'naive: add to top' }));

    expect(rowNames(screen.getByRole('list', { name: 'naive list' }))).toEqual(['Bread', 'Milk', 'Eggs']);
    expect(screen.getByLabelText('naive note for Bread')).toHaveValue('buy 2');
    expect(screen.getByLabelText('naive note for Milk')).toHaveValue('');
  });

  it('reversing also leaves notes behind', async () => {
    const user = userEvent.setup();
    render(<NaiveShoppingList />);
    await user.type(screen.getByLabelText('naive note for Milk'), 'x');
    await user.click(screen.getByRole('button', { name: 'naive: reverse' }));
    expect(screen.getByLabelText('naive note for Eggs')).toHaveValue('x');
  });
});

describe('Approach 2 — key={item.id}', () => {
  it('the note follows its item when adding to the top', async () => {
    const user = userEvent.setup();
    render(<ShoppingList />);
    await user.type(screen.getByLabelText('note for Milk'), 'buy 2');
    await user.click(screen.getByRole('button', { name: 'keyed: add to top' }));

    expect(rowNames(screen.getByRole('list', { name: 'keyed list' }))).toEqual(['Bread', 'Milk', 'Eggs']);
    expect(screen.getByLabelText('note for Milk')).toHaveValue('buy 2');
    expect(screen.getByLabelText('note for Bread')).toHaveValue('');
  });

  it('the note follows its item through reverse and removal', async () => {
    const user = userEvent.setup();
    render(<ShoppingList />);
    await user.type(screen.getByLabelText('note for Eggs'), 'free range');
    await user.click(screen.getByRole('button', { name: 'keyed: reverse' }));
    expect(rowNames(screen.getByRole('list', { name: 'keyed list' }))).toEqual(['Eggs', 'Milk']);
    await user.click(screen.getByRole('button', { name: 'remove Milk' }));
    expect(screen.getByLabelText('note for Eggs')).toHaveValue('free range');
  });

  it('shows an empty message when everything is removed', async () => {
    const user = userEvent.setup();
    render(<ShoppingList />);
    await user.click(screen.getByRole('button', { name: 'remove Milk' }));
    await user.click(screen.getByRole('button', { name: 'remove Eggs' }));
    expect(screen.getByText('The list is empty')).toBeInTheDocument();
  });

  it('each added item gets a unique id (no duplicate-key reuse)', async () => {
    const user = userEvent.setup();
    render(<ShoppingList />);
    await user.click(screen.getByRole('button', { name: 'keyed: add to top' }));
    await user.click(screen.getByRole('button', { name: 'keyed: add to top' }));
    expect(rowNames(screen.getByRole('list', { name: 'keyed list' }))).toEqual(['Butter', 'Bread', 'Milk', 'Eggs']);
  });
});

it('Approach 3C — random keys remount rows and lose typed text on any re-render', async () => {
  const user = userEvent.setup();
  render(<RandomKeyList />);
  await user.type(screen.getByLabelText('random note for Milk'), 'hello');
  await user.click(screen.getByRole('button', { name: 'random keys: re-render' }));
  expect(screen.getByLabelText('random note for Milk')).toHaveValue('');
});

it('Demo renders all three lists', () => {
  render(<Demo />);
  expect(screen.getByRole('list', { name: 'naive list' })).toBeInTheDocument();
  expect(screen.getByRole('list', { name: 'keyed list' })).toBeInTheDocument();
  expect(screen.getByRole('list', { name: 'random key list' })).toBeInTheDocument();
});
