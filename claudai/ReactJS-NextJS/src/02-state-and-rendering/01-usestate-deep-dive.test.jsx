import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Demo, {
  CorrectCounter,
  NaiveCounter,
  SingleUpdaterCounter,
} from './01-usestate-deep-dive.jsx';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const click = (name) => fireEvent.click(screen.getByRole('button', { name }));

describe('Approach 1 (naive) — the bugs', () => {
  it('"+3" only adds 1 because all three calls read the same snapshot', () => {
    render(<NaiveCounter />);
    click('+3');
    expect(screen.getByText('Count: 1')).toBeInTheDocument();
  });

  it('a delayed add uses the stale click-time count and loses clicks', () => {
    render(<NaiveCounter delay={1000} />);
    click('+1 in 1s');
    click('+1');
    click('+1');
    expect(screen.getByText('Count: 2')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText('Count: 1')).toBeInTheDocument();
  });

  it('runs init() on every render and shows the old value after setCount', () => {
    render(<NaiveCounter />);
    click('+1');
    click('+1');
    expect(screen.getByText('init() called 3 times')).toBeInTheDocument();
    expect(screen.getByText('right after setCount, count is still 1')).toBeInTheDocument();
  });
});

describe('Approach 2 (updaters + lazy init)', () => {
  it('"+3" adds 3 in one click', () => {
    render(<CorrectCounter />);
    click('+3');
    expect(screen.getByText('Count: 3')).toBeInTheDocument();
  });

  it('a delayed add is applied on top of the latest value', () => {
    render(<CorrectCounter delay={1000} />);
    click('+1 in 1s');
    click('+1');
    click('+1');
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText('Count: 3')).toBeInTheDocument();
  });

  it('calls the lazy initializer only once', () => {
    render(<CorrectCounter />);
    click('+1');
    click('+3');
    expect(screen.getByText('Count: 4')).toBeInTheDocument();
    expect(screen.getByText('init() called 1 times')).toBeInTheDocument();
  });

  it('clears pending timers on unmount (no update after unmount)', () => {
    const { unmount } = render(<CorrectCounter delay={1000} />);
    click('+1 in 1s');
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

it('Approach 3 adds 3 with a single updater, and Demo renders', () => {
  render(<SingleUpdaterCounter />);
  click('+3 (single updater)');
  expect(screen.getByText('Count: 3')).toBeInTheDocument();
  render(<Demo />);
  expect(screen.getByRole('heading', { name: /Approach 2/ })).toBeInTheDocument();
});
