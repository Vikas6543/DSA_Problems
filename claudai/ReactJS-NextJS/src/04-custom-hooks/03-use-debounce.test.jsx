import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Demo, {
  DebouncedSearch,
  NaiveDebouncedSearch,
  useDebounce,
  useDebouncedCallback,
} from './03-use-debounce.jsx';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function typeSlowly(input, word) {
  // simulate typing one character every 100ms
  for (let i = 1; i <= word.length; i++) {
    fireEvent.change(input, { target: { value: word.slice(0, i) } });
    act(() => vi.advanceTimersByTime(100));
  }
}

describe('useDebounce', () => {
  it('returns the initial value immediately', () => {
    const { result } = renderHook(() => useDebounce('a', 500));
    expect(result.current).toBe('a');
  });

  it('updates only after the value stops changing for `delay` ms', () => {
    const { result, rerender } = renderHook(({ v }) => useDebounce(v, 500), {
      initialProps: { v: 'a' },
    });
    rerender({ v: 'ab' });
    act(() => vi.advanceTimersByTime(300));
    rerender({ v: 'abc' });
    act(() => vi.advanceTimersByTime(499));
    expect(result.current).toBe('a');
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe('abc');
  });
});

describe('search components', () => {
  it('Approach 1 (naive) fires once per keystroke — the bug', () => {
    const onSearch = vi.fn();
    render(<NaiveDebouncedSearch onSearch={onSearch} />);
    typeSlowly(screen.getByLabelText('naive search'), 'react');
    act(() => vi.advanceTimersByTime(500));
    expect(onSearch).toHaveBeenCalledTimes(5);
  });

  it('Approach 2 fires once, with the final text', () => {
    const onSearch = vi.fn();
    render(<DebouncedSearch onSearch={onSearch} />);
    typeSlowly(screen.getByLabelText('debounced search'), 'react');
    act(() => vi.advanceTimersByTime(500));
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith('react');
    expect(screen.getByText('Searching for: react')).toBeInTheDocument();
  });
});

describe('useDebouncedCallback', () => {
  it('calls the latest callback once after the quiet period', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { result, rerender } = renderHook(({ cb }) => useDebouncedCallback(cb, 200), {
      initialProps: { cb: first },
    });
    const debounced = result.current;
    debounced('x');
    debounced('y');
    rerender({ cb: second });
    expect(result.current).toBe(debounced); // stable identity
    act(() => vi.advanceTimersByTime(200));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledWith('y');
  });
});

it('Demo renders both approaches', () => {
  render(<Demo />);
  expect(screen.getByLabelText('naive search')).toBeInTheDocument();
  expect(screen.getByLabelText('debounced search')).toBeInTheDocument();
});
