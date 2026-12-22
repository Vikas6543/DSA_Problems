import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Demo, {
  fakeFetch,
  NaiveUserCard,
  useFetch,
  useFetchIgnoreFlag,
  UserCard,
} from './02-use-fetch.jsx';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

// advance fake time AND let the resolved promises' .then callbacks run
const advance = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('fakeFetch', () => {
  it('rejects with an AbortError when aborted', async () => {
    const controller = new AbortController();
    const p = fakeFetch('/api/users/1', { signal: controller.signal });
    controller.abort();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('Approach 1 (naive)', () => {
  it('shows the WRONG user when an older, slower request finishes last', async () => {
    const { rerender } = render(<NaiveUserCard userId={1} />);
    rerender(<NaiveUserCard userId={2} />); // user 1: 900ms, user 2: 300ms
    await advance(300);
    expect(screen.getByTestId('naive-user')).toHaveTextContent('Alan Turing');
    await advance(600);
    expect(screen.getByTestId('naive-user')).toHaveTextContent('Ada Lovelace'); // the bug
  });
});

describe('useFetch', () => {
  it('goes loading -> data', async () => {
    const { result } = renderHook(() => useFetch('/api/users/3'));
    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBeNull();
    await advance(500);
    expect(result.current).toMatchObject({
      loading: false,
      error: null,
      data: { name: 'Grace Hopper' },
    });
  });

  it('goes loading -> error for a 404', async () => {
    const { result } = renderHook(() => useFetch('/api/users/404'));
    await advance(500);
    expect(result.current.loading).toBe(false);
    expect(result.current.error.message).toMatch(/404/);
  });

  it('aborts the old request when the url changes (no race)', async () => {
    const { result, rerender } = renderHook(({ url }) => useFetch(url), {
      initialProps: { url: '/api/users/1' },
    });
    rerender({ url: '/api/users/2' });
    await advance(1000);
    expect(result.current.data.name).toBe('Alan Turing');
    expect(result.current.error).toBeNull(); // AbortError is not reported
  });

  it('aborts on unmount', async () => {
    let signal;
    const fetcher = vi.fn((url, opts) => {
      signal = opts.signal;
      return new Promise(() => {});
    });
    const { unmount } = renderHook(() => useFetch('/x', { fetcher }));
    await advance(0);
    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);
  });

  it('refetch runs the request again and keeps old data while loading', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce({ v: 1 }).mockResolvedValueOnce({ v: 2 });
    const { result } = renderHook(() => useFetch('/x', { fetcher }));
    await advance(0);
    expect(result.current.data).toEqual({ v: 1 });
    act(() => result.current.refetch());
    expect(result.current.loading).toBe(true);
    expect(result.current.data).toEqual({ v: 1 }); // stale-while-revalidate
    await advance(0);
    expect(result.current.data).toEqual({ v: 2 });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('does not fetch when url is null', () => {
    const fetcher = vi.fn();
    const { result } = renderHook(() => useFetch(null, { fetcher }));
    expect(result.current.loading).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('turns a synchronous throw into an error state', async () => {
    const fetcher = () => {
      throw new Error('boom');
    };
    const { result } = renderHook(() => useFetch('/x', { fetcher }));
    await advance(0);
    expect(result.current.error.message).toBe('boom');
  });
});

describe('useFetchIgnoreFlag', () => {
  it('also avoids the race', async () => {
    const { result, rerender } = renderHook(({ url }) => useFetchIgnoreFlag(url), {
      initialProps: { url: '/api/users/1' },
    });
    rerender({ url: '/api/users/2' });
    await advance(1000);
    expect(result.current.name).toBe('Alan Turing');
  });
});

describe('UserCard + Demo', () => {
  it('UserCard shows the error and the refetch button', async () => {
    render(<UserCard userId={404} />);
    await advance(500);
    expect(screen.getByRole('alert')).toHaveTextContent('404');
    expect(screen.getByRole('button', { name: 'Refetch' })).toBeEnabled();
  });

  it('Demo switches users', async () => {
    render(<Demo />);
    fireEvent.click(screen.getByRole('button', { name: 'User 2' }));
    await advance(1000);
    expect(screen.getByTestId('user-card')).toHaveTextContent('Alan Turing');
  });
});
