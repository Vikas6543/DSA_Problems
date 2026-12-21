import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Demo, {
  useCounter,
  useCounterNaive,
  useToggle,
  useToggleNaive,
  useToggleReducer,
} from './01-use-toggle-and-use-counter.jsx';

describe('useToggle', () => {
  it('Approach 1 (naive) flips only once when called twice in one event — the bug', () => {
    const { result } = renderHook(() => useToggleNaive(false));
    act(() => {
      result.current[1]();
      result.current[1]();
    });
    expect(result.current[0]).toBe(true); // stale `on` read twice
  });

  it('Approach 2 flips twice, accepts a forced value, and keeps a stable toggle', () => {
    const { result, rerender } = renderHook(() => useToggle(false));
    const firstToggle = result.current[1];
    act(() => {
      result.current[1]();
      result.current[1]();
    });
    expect(result.current[0]).toBe(false);
    act(() => result.current[1](true));
    act(() => result.current[1](true));
    expect(result.current[0]).toBe(true);
    rerender();
    expect(result.current[1]).toBe(firstToggle);
  });

  it('useReducer alternative toggles with a stable dispatch', () => {
    const { result } = renderHook(() => useToggleReducer(false));
    const dispatch = result.current[1];
    act(() => dispatch());
    expect(result.current[0]).toBe(true);
    expect(result.current[1]).toBe(dispatch);
  });
});

describe('useCounter', () => {
  it('naive counter adds only one step for two calls — the bug', () => {
    const { result } = renderHook(() => useCounterNaive());
    act(() => {
      result.current.increment();
      result.current.increment();
    });
    expect(result.current.count).toBe(1);
  });

  it('increments, clamps to min/max, resets, and keeps stable functions', () => {
    const { result, rerender } = renderHook(() => useCounter({ initial: 1, max: 3, min: 0 }));
    const { increment } = result.current;
    act(() => {
      for (let i = 0; i < 5; i++) result.current.increment();
    });
    expect(result.current.count).toBe(3);
    act(() => result.current.set((c) => c - 10));
    expect(result.current.count).toBe(0);
    act(() => result.current.reset());
    expect(result.current.count).toBe(1);
    rerender();
    expect(result.current.increment).toBe(increment);
  });
});

it('Demo: memo child re-renders with the naive toggle but not with the stable one', async () => {
  const user = userEvent.setup();
  render(<Demo />);
  await user.click(screen.getByRole('button', { name: 'Naive +2' }));
  await user.click(screen.getByRole('button', { name: '+2' }));
  expect(screen.getByRole('button', { name: /Naive memo child toggle/ })).toHaveTextContent('child renders: 2');
  expect(screen.getByRole('button', { name: /^Memo child toggle/ })).toHaveTextContent('child renders: 1');
  expect(screen.getByText('Count (max 10): 2')).toBeInTheDocument();
});
