import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Demo, { DataFetcher, MouseTracker, NaiveFetcher, useFetch } from './02-render-props.jsx';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const show = ({ loading, data, error }) =>
  loading ? <p>Loading...</p> : error ? <p role="alert">{error.message}</p> : <p>{data.join(', ')}</p>;

describe('Approach 2: render props', () => {
  it('MouseTracker calls the render function with the position', () => {
    const renderFn = vi.fn(({ x, y }) => <span>at {x},{y}</span>);
    render(<MouseTracker render={renderFn} />);
    fireEvent.mouseMove(screen.getByTestId('tracker-box'), { clientX: 10, clientY: 20 });
    expect(screen.getByText('at 10,20')).toBeInTheDocument();
    expect(renderFn).toHaveBeenLastCalledWith({ x: 10, y: 20 });
  });

  it('DataFetcher passes loading then data to its children function', async () => {
    render(<DataFetcher query="react">{show}</DataFetcher>);
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(screen.getByText('react-dom, react-router, react-query')).toBeInTheDocument();
  });

  it('DataFetcher exposes errors', async () => {
    render(<DataFetcher query="fail">{show}</DataFetcher>);
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(screen.getByRole('alert')).toHaveTextContent('Server error');
  });

  it('DataFetcher ignores a slow stale request', async () => {
    const { rerender } = render(<DataFetcher query="slow">{show}</DataFetcher>);
    rerender(<DataFetcher query="vue">{show}</DataFetcher>);
    await act(() => vi.advanceTimersByTimeAsync(400));
    expect(screen.getByText('vue-router, pinia')).toBeInTheDocument();
  });
});

it('Approach 1: naive fetcher shows the stale result — the bug', async () => {
  const { rerender } = render(<NaiveFetcher query="slow" />);
  rerender(<NaiveFetcher query="vue" />);
  await act(() => vi.advanceTimersByTimeAsync(150));
  expect(screen.getByTestId('naive-result')).toHaveTextContent('vue-router, pinia');
  await act(() => vi.advanceTimersByTimeAsync(200));
  // "slow" resolved last and overwrote the newer "vue" result
  expect(screen.getByTestId('naive-result')).toHaveTextContent('(none)');
});

it('Approach 3: useFetch hook returns the same state shape', async () => {
  const { result } = renderHook(() => useFetch('vue'));
  expect(result.current.loading).toBe(true);
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(result.current).toEqual({ data: ['vue-router', 'pinia'], loading: false, error: null });
});

it('Demo renders', async () => {
  render(<Demo />);
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(screen.getByTestId('rp-result')).toHaveTextContent('react-dom');
});
