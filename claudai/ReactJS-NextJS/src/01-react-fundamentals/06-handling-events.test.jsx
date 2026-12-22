import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Demo, {
  DelegatedDeleteList,
  DeleteList,
  EventOrderProbe,
  NaiveDeleteList,
  NaiveSearchForm,
  SearchForm,
} from './06-handling-events.jsx';

const ITEMS = [
  { id: 1, query: 'react hooks' },
  { id: 2, query: 'css grid' },
];

describe('passing arguments to handlers', () => {
  it('Approach 1: onClick={onDelete(id)} runs during render, and clicking does nothing — the bug', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(<NaiveDeleteList items={ITEMS} onDelete={onDelete} />);
    expect(onDelete).toHaveBeenCalledTimes(2);
    expect(onDelete.mock.calls).toEqual([[1], [2]]);
    await user.click(screen.getByRole('button', { name: 'naive: delete css grid' }));
    expect(onDelete).toHaveBeenCalledTimes(2);
  });

  it('Approach 2: the arrow calls onDelete(id) only on click', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(<DeleteList items={ITEMS} onDelete={onDelete} />);
    expect(onDelete).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'delete css grid' }));
    expect(onDelete).toHaveBeenCalledExactlyOnceWith(2);
  });

  it('Approach 3A: one delegated handler on the <ul> finds the row id', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(<DelegatedDeleteList items={ITEMS} onDelete={onDelete} />);
    await user.click(screen.getByRole('button', { name: 'delegated: delete react hooks' }));
    expect(onDelete).toHaveBeenCalledExactlyOnceWith(1);
    // clicking the row text (not a button) is ignored
    await user.click(within(screen.getByRole('list')).getAllByRole('listitem')[1]);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});

describe('preventDefault', () => {
  it('Approach 1: `return false` does not prevent the submit — the bug', () => {
    const onSearch = vi.fn();
    render(<NaiveSearchForm onSearch={onSearch} />);
    const notPrevented = fireEvent.submit(screen.getByRole('form', { name: 'naive search form' }));
    expect(onSearch).toHaveBeenCalled();
    expect(notPrevented).toBe(true);
  });

  it('Approach 2: preventDefault stops the submit and passes the trimmed query', () => {
    const onSearch = vi.fn();
    render(<SearchForm onSearch={onSearch} />);
    const input = screen.getByLabelText('query');
    fireEvent.change(input, { target: { value: '  vite ' } });
    const notPrevented = fireEvent.submit(screen.getByRole('form', { name: 'search form' }));
    expect(notPrevented).toBe(false);
    expect(onSearch).toHaveBeenCalledExactlyOnceWith('vite');
    expect(input).toHaveValue('');
  });

  it('Approach 2: Enter in the input submits; an empty query is ignored', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<SearchForm onSearch={onSearch} />);
    await user.type(screen.getByLabelText('query'), '   {Enter}');
    expect(onSearch).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('query'), 'grid{Enter}');
    expect(onSearch).toHaveBeenCalledWith('grid');
  });
});

describe('Approach 3C: React delegates at the root', () => {
  it('native element listener -> React onClick -> window listener', async () => {
    const user = userEvent.setup();
    render(<EventOrderProbe />);
    await user.click(screen.getByRole('button', { name: 'probe event order' }));
    const steps = within(screen.getByRole('list', { name: 'event order' }))
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    expect(steps).toEqual(['native listener on the button', 'React onClick', 'window listener']);
  });

  it('the synthetic event wraps a native MouseEvent', async () => {
    const user = userEvent.setup();
    render(<EventOrderProbe />);
    await user.click(screen.getByRole('button', { name: 'probe event order' }));
    expect(screen.getByTestId('event-info')).toHaveTextContent(
      'type: click, nativeEvent is MouseEvent: true, target: BUTTON, currentTarget: BUTTON',
    );
  });
});

it('Demo: naive side reports render-time calls and the leaked submit; correct side works', async () => {
  const user = userEvent.setup();
  render(<Demo />);
  expect(screen.getByTestId('naive-calls')).toHaveTextContent('onDelete ran 2 times before any click');

  fireEvent.submit(screen.getByRole('form', { name: 'naive search form' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Default NOT prevented');

  await user.type(screen.getByLabelText('query'), 'hooks{Enter}');
  expect(screen.getByTestId('searches')).toHaveTextContent('Searches: hooks');
  await user.click(screen.getByRole('button', { name: 'delete react hooks' }));
  expect(screen.queryByRole('button', { name: 'delete react hooks' })).not.toBeInTheDocument();
});
