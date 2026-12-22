import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Demo, {
  NaiveScrollBox,
  ThrottledScrollBox,
  ThrottledValueReadout,
  useThrottle,
  useThrottledCallback,
} from './04-use-throttle.jsx';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

// Fire 10 scroll events, 50ms apart, with scrollTop 50, 100, ..., 500.
// (Every value differs from the initial 0, so each update really re-renders.)
function scrollBurst(box) {
  for (let i = 0; i < 10; i++) {
    fireEvent.scroll(box, { target: { scrollTop: (i + 1) * 50 } });
    act(() => vi.advanceTimersByTime(50));
  }
}

describe('useThrottle (value)', () => {
  it('updates immediately on the first change (leading edge)', () => {
    const { result, rerender } = renderHook(({ v }) => useThrottle(v, 200), {
      initialProps: { v: 0 },
    });
    act(() => vi.advanceTimersByTime(500)); // a quiet period
    rerender({ v: 10 });
    expect(result.current).toBe(10);
  });

  it('holds further changes until the interval passes, then shows the latest (trailing)', () => {
    const { result, rerender } = renderHook(({ v }) => useThrottle(v, 200), {
      initialProps: { v: 0 },
    });
    act(() => vi.advanceTimersByTime(500));
    rerender({ v: 1 }); // leading
    act(() => vi.advanceTimersByTime(50));
    rerender({ v: 2 });
    act(() => vi.advanceTimersByTime(50));
    rerender({ v: 3 });
    expect(result.current).toBe(1);
    act(() => vi.advanceTimersByTime(100));
    expect(result.current).toBe(3); // 2 was skipped, 3 is not lost
  });
});

describe('useThrottledCallback', () => {
  it('calls at most once per interval with leading + trailing edges', () => {
    const fn = vi.fn();
    const { result } = renderHook(() => useThrottledCallback(fn, 200));
    act(() => vi.advanceTimersByTime(1000));
    for (let i = 0; i < 10; i++) {
      result.current(i * 50);
      act(() => vi.advanceTimersByTime(50));
    }
    act(() => vi.advanceTimersByTime(200));
    expect(fn.mock.calls.map((c) => c[0])).toEqual([0, 150, 350, 450]);
  });

  it('returns a stable function that calls the LATEST callback', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { result, rerender } = renderHook(({ cb }) => useThrottledCallback(cb, 200), {
      initialProps: { cb: first },
    });
    const throttled = result.current;
    rerender({ cb: second });
    expect(result.current).toBe(throttled);
    act(() => vi.advanceTimersByTime(1000));
    result.current('x');
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith('x');
  });

  it('clears the pending trailing call on unmount', () => {
    const fn = vi.fn();
    const { result, unmount } = renderHook(() => useThrottledCallback(fn, 200));
    act(() => vi.advanceTimersByTime(1000));
    result.current(1);
    result.current(2); // schedules a trailing call
    unmount();
    act(() => vi.advanceTimersByTime(500));
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('scroll boxes', () => {
  it('Approach 1 (throttle in render) runs on every event — the bug', () => {
    const onUpdate = vi.fn();
    render(<NaiveScrollBox onUpdate={onUpdate} />);
    act(() => vi.advanceTimersByTime(1000));
    scrollBurst(screen.getByLabelText('naive scroll box'));
    expect(onUpdate).toHaveBeenCalledTimes(10);
  });

  it('Approach 2 throttles and ends on the final position', () => {
    const onUpdate = vi.fn();
    render(<ThrottledScrollBox onUpdate={onUpdate} />);
    act(() => vi.advanceTimersByTime(1000));
    scrollBurst(screen.getByLabelText('throttled scroll box'));
    act(() => vi.advanceTimersByTime(200));
    expect(onUpdate.mock.calls.length).toBeLessThan(10);
    expect(onUpdate).toHaveBeenLastCalledWith(500);
    expect(screen.getByText('Position shown: 500px')).toBeInTheDocument();
  });
});

it('ThrottledValueReadout shows raw vs throttled', () => {
  render(<ThrottledValueReadout />);
  act(() => vi.advanceTimersByTime(1000));
  const slider = screen.getByLabelText('Simulated scroll position');
  fireEvent.change(slider, { target: { value: '100' } });
  fireEvent.change(slider, { target: { value: '300' } });
  expect(screen.getByText('Raw: 300')).toBeInTheDocument();
  expect(screen.getByText('Throttled: 100')).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(200));
  expect(screen.getByText('Throttled: 300')).toBeInTheDocument();
});

it('Demo renders', () => {
  render(<Demo />);
  expect(screen.getByLabelText('naive scroll box')).toBeInTheDocument();
  expect(screen.getByLabelText('throttled scroll box')).toBeInTheDocument();
});
