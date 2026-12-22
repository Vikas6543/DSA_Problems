import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Demo, {
  DerivedProfile,
  FilteredList,
  FruitPicker,
  FRUITS,
  NaiveFruitPicker,
  NaiveProfile,
  filterFruits,
} from './05-derived-state-and-avoiding-redundant-state.jsx';

function rendersOnScreen() {
  return Number(screen.getByText(/^Profile renders:/).textContent.match(/\d+/)[0]);
}

async function rendersForOneKeystroke(Component) {
  const user = userEvent.setup();
  render(<Component />);
  await user.type(screen.getByLabelText('First name'), 'A');
  const before = rendersOnScreen();
  await user.type(screen.getByLabelText('First name'), 'B');
  return rendersOnScreen() - before;
}

describe('full name', () => {
  it('Approach 1 renders twice per keystroke', async () => {
    expect(await rendersForOneKeystroke(NaiveProfile)).toBe(2);
  });

  it('Approach 2 renders once per keystroke', async () => {
    expect(await rendersForOneKeystroke(DerivedProfile)).toBe(1);
  });

  it('both eventually show the full name', async () => {
    const user = userEvent.setup();
    render(<DerivedProfile />);
    await user.type(screen.getByLabelText('First name'), 'Ada');
    await user.type(screen.getByLabelText('Last name'), 'Lovelace');
    expect(screen.getByText('Full name: Ada Lovelace')).toBeInTheDocument();
  });
});

describe('selection', () => {
  it('Approach 1 keeps a stale copy after rename — the bug', async () => {
    const user = userEvent.setup();
    render(<NaiveFruitPicker />);
    await user.click(screen.getByRole('button', { name: 'Apple' }));
    await user.click(screen.getByRole('button', { name: 'Rename Apple to Apricot' }));
    expect(screen.getByRole('button', { name: 'Apricot' })).toBeInTheDocument();
    expect(screen.getByText('Selected: Apple')).toBeInTheDocument();
  });

  it('Approach 2 derives the selected item from the id', async () => {
    const user = userEvent.setup();
    render(<FruitPicker />);
    await user.click(screen.getByRole('button', { name: 'Apple' }));
    await user.click(screen.getByRole('button', { name: 'Rename Apple to Apricot' }));
    expect(screen.getByText('Selected: Apricot')).toBeInTheDocument();
  });
});

describe('Approach 3 — memoized filter', () => {
  it('filterFruits is case-insensitive and returns the same array for an empty query', () => {
    expect(filterFruits(FRUITS, 'AN').map((f) => f.name)).toEqual(['Banana']);
    expect(filterFruits(FRUITS, '  ')).toBe(FRUITS);
  });

  it('FilteredList shows the count', async () => {
    const user = userEvent.setup();
    render(<FilteredList />);
    await user.type(screen.getByLabelText('Filter fruits'), 'err');
    expect(screen.getByText('Showing 1 of 3')).toBeInTheDocument();
  });
});

it('Demo renders all approaches', () => {
  render(<Demo />);
  expect(screen.getAllByLabelText('First name')).toHaveLength(2);
});
