import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Demo, {
  AbortSearch,
  BuggySearch,
  IntervalCounter,
  ObjectDepBuggy,
  ObjectDepFixed,
  SafeSearch,
  StaleIntervalCounter,
  fakeFetch,
} from './02-useeffect-pitfalls-and-race-conditions.jsx';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

// Type "a", then "ab" 10ms later: "a" (300ms) resolves AFTER "ab" (100ms).
async function typeRacingQueries(input) {
  fireEvent.change(input, { target: { value: 'a' } });
  await act(() => vi.advanceTimersByTimeAsync(10));
  fireEvent.change(input, { target: { value: 'ab' } });
  await act(() => vi.advanceTimersByTimeAsync(400)); // both responses have arrived
}

const items = (label) =>
  within(screen.getByRole('list', { name: label }))
    .queryAllByRole('listitem')
    .map((li) => li.textContent);

describe('fakeFetch', () => {
  it('rejects with AbortError when aborted, like the real fetch', async () => {
    const controller = new AbortController();
    const p = fakeFetch('a', { signal: controller.signal });
    controller.abort();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('fetch race', () => {
  it('Approach 1 (buggy): the slow, stale response overwrites the latest one', async () => {
    render(<BuggySearch />);
    await typeRacingQueries(screen.getByLabelText('buggy search'));
    expect(screen.getByLabelText('buggy search')).toHaveValue('ab');
    expect(items('buggy results')).toEqual(['a result 1', 'a result 2']); // the bug
  });

  it('Approach 2 (ignore flag): shows results for the latest query', async () => {
    render(<SafeSearch />);
    await typeRacingQueries(screen.getByLabelText('safe search'));
    expect(items('safe results')).toEqual(['ab result 1', 'ab result 2']);
  });

  it('Approach 3A (AbortController): shows the latest results and hides AbortError', async () => {
    render(<AbortSearch />);
    await typeRacingQueries(screen.getByLabelText('abort search'));
    expect(items('abort results')).toEqual(['ab result 1', 'ab result 2']);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('clearing the query clears the results', async () => {
    render(<SafeSearch />);
    const input = screen.getByLabelText('safe search');
    await typeRacingQueries(input);
    fireEvent.change(input, { target: { value: '' } });
    expect(items('safe results')).toEqual([]);
  });
});

describe('object dependency', () => {
  it('Approach 1: a new object each render re-runs the effect on unrelated updates', () => {
    const onRun = vi.fn();
    render(<ObjectDepBuggy onRun={onRun} />);
    fireEvent.click(screen.getByLabelText('buggy dark mode'));
    fireEvent.click(screen.getByLabelText('buggy dark mode'));
    expect(onRun).toHaveBeenCalledTimes(3); // mount + 2 toggles
  });

  it('Approach 2: a primitive dependency runs the effect once', () => {
    const onRun = vi.fn();
    render(<ObjectDepFixed onRun={onRun} />);
    fireEvent.click(screen.getByLabelText('fixed dark mode'));
    fireEvent.click(screen.getByLabelText('fixed dark mode'));
    expect(onRun).toHaveBeenCalledTimes(1);
    expect(onRun).toHaveBeenCalledWith('react');
  });
});

describe('stale closure in setInterval', () => {
  it('Approach 1: the counter is stuck at 1', () => {
    render(<StaleIntervalCounter intervalMs={100} />);
    act(() => vi.advanceTimersByTime(500));
    expect(screen.getByText('Stale counter: 1')).toBeInTheDocument();
  });

  it('Approach 2: the functional update counts every tick', () => {
    render(<IntervalCounter intervalMs={100} />);
    act(() => vi.advanceTimersByTime(500));
    expect(screen.getByText('Correct counter: 5')).toBeInTheDocument();
  });
});

it('Demo renders all approaches', () => {
  render(<Demo />);
  expect(screen.getByLabelText('buggy search')).toBeInTheDocument();
  expect(screen.getByLabelText('safe search')).toBeInTheDocument();
  expect(screen.getByLabelText('abort search')).toBeInTheDocument();
});
