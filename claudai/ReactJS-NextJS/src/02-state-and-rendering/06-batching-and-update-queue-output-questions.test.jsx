import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Demo, {
  BatchingDemo,
  FlushSyncDemo,
  NaiveTripleIncrement,
  UpdaterIncrement,
  processQueue,
} from './06-batching-and-update-queue-output-questions.jsx';

const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const count = (re) => Number(screen.getByText(re).textContent.match(/-?\d+/)[0]);

afterEach(() => vi.useRealTimers());

describe('processQueue', () => {
  it('folds values and updaters in order', () => {
    const inc = (c) => c + 1;
    expect(processQueue(0, [1, 1, 1])).toBe(1);
    expect(processQueue(0, [inc, inc, inc])).toBe(3);
    expect(processQueue(0, [5, inc])).toBe(6);
    expect(processQueue(0, [inc, 42])).toBe(42);
    expect(processQueue(0, [inc, 5, (c) => c * 2])).toBe(10);
  });
});

describe('Approach 1 — value updates', () => {
  it('P1: count + 1 three times gives 1, in one render', () => {
    render(<NaiveTripleIncrement />);
    click('P1: setCount(count + 1) x3');
    expect(count(/^Naive count:/)).toBe(1);
    expect(count(/^Naive renders:/)).toBe(2);
  });

  it('P3: count + 5 then updater gives 6', () => {
    render(<NaiveTripleIncrement />);
    click('P3: count + 5, then c => c + 1');
    expect(count(/^Naive count:/)).toBe(6);
  });

  it('P5: the logged value is the old snapshot', () => {
    render(<NaiveTripleIncrement />);
    click('P1: setCount(count + 1) x3');
    click('P5: set, then log count');
    expect(screen.getByText('Logged right after setCount: 1')).toBeInTheDocument();
    expect(count(/^Naive count:/)).toBe(2);
  });
});

describe('Approach 2 — updaters', () => {
  it('P2: three updaters give 3 in one render', () => {
    render(<UpdaterIncrement />);
    click('P2: setCount(c => c + 1) x3');
    expect(count(/^Updater count:/)).toBe(3);
    expect(count(/^Updater renders:/)).toBe(2);
  });

  it('P4: a value replaces what was queued before it', () => {
    render(<UpdaterIncrement />);
    click('P4: c => c + 1, then 42');
    expect(count(/^Updater count:/)).toBe(42);
  });
});

describe('Approach 3 — batching outside events and flushSync', () => {
  it('P6: two updates in a timeout cause one render', () => {
    vi.useFakeTimers();
    render(<BatchingDemo />);
    click('P6: two updates in setTimeout');
    act(() => vi.runAllTimers());
    expect(screen.getByText('a = 1, b = 1')).toBeInTheDocument();
    expect(count(/^BatchingDemo renders:/)).toBe(2);
  });

  it('P7: two updates after await cause one render', async () => {
    render(<BatchingDemo />);
    await act(async () => {
      click('P7: two updates after await');
    });
    expect(screen.getByText('a = 1, b = 1')).toBeInTheDocument();
    expect(count(/^BatchingDemo renders:/)).toBe(2);
  });

  it('without flushSync the DOM is still old; with it, the DOM is already new', () => {
    render(<FlushSyncDemo />);
    click('+1 (batched)');
    expect(screen.getByText('Without flushSync the DOM still said 0')).toBeInTheDocument();
    expect(count(/^FlushSyncDemo renders:/)).toBe(2);
    click('+1 with flushSync');
    expect(screen.getByText('After flushSync the DOM said 2')).toBeInTheDocument();
    expect(count(/^FlushSyncDemo renders:/)).toBe(4); // flushSync forced an extra render
  });
});

it('Demo renders all approaches', () => {
  render(<Demo />);
  expect(screen.getByText(/^FlushSyncDemo renders:/)).toBeInTheDocument();
});
