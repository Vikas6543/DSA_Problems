import { StrictMode } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Demo, { Clock, NaiveTitleCounter, TitleCounter } from './01-useeffect-deep-dive.jsx';

afterEach(() => vi.useRealTimers());

describe('Approach 1 (naive)', () => {
  it('runs the effect on every render, even for unrelated state — the bug', async () => {
    const user = userEvent.setup();
    const onEffect = vi.fn();
    const onTrack = vi.fn();
    render(<NaiveTitleCounter onEffect={onEffect} onTrack={onTrack} />);
    expect(onTrack).toHaveBeenCalledTimes(1); // "click" tracked on mount, nobody clicked
    await user.type(screen.getByLabelText('naive name'), 'abc');
    expect(onEffect).toHaveBeenCalledTimes(4); // mount + 3 keystrokes, count never changed
  });
});

describe('Approach 2 (correct)', () => {
  it('skips the effect for unrelated renders and updates the title', async () => {
    const user = userEvent.setup();
    const onLog = vi.fn();
    render(<TitleCounter onLog={onLog} />);
    await user.type(screen.getByLabelText('correct name'), 'abc');
    expect(onLog.mock.calls.map((c) => c[0])).toEqual(['setup 0']);
    await user.click(screen.getByRole('button', { name: /correct \+1/ }));
    expect(document.title).toBe('Clicked 1 times');
  });

  it('runs the OLD cleanup before the new setup, and cleans up on unmount', async () => {
    const user = userEvent.setup();
    const onLog = vi.fn();
    const { unmount } = render(<TitleCounter onLog={onLog} />);
    await user.click(screen.getByRole('button', { name: /correct \+1/ }));
    unmount();
    expect(onLog.mock.calls.map((c) => c[0])).toEqual([
      'setup 0',
      'cleanup 0',
      'setup 1',
      'cleanup 1',
    ]);
  });

  it('StrictMode runs setup -> cleanup -> setup on mount (dev only)', () => {
    const onLog = vi.fn();
    render(
      <StrictMode>
        <TitleCounter onLog={onLog} />
      </StrictMode>,
    );
    expect(onLog.mock.calls.map((c) => c[0])).toEqual(['setup 0', 'cleanup 0', 'setup 0']);
  });

  it('tracks clicks in the handler: once per click, never on mount', async () => {
    const user = userEvent.setup();
    const onTrack = vi.fn();
    render(<TitleCounter onTrack={onTrack} />);
    expect(onTrack).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /correct \+1/ }));
    expect(onTrack).toHaveBeenCalledTimes(1);
  });
});

it('Clock: interval is cleaned up, so StrictMode does not double-tick', () => {
  vi.useFakeTimers();
  render(
    <StrictMode>
      <Clock intervalMs={100} />
    </StrictMode>,
  );
  act(() => vi.advanceTimersByTime(300));
  expect(screen.getByText('Clock ticks: 3')).toBeInTheDocument();
});

it('Demo renders', () => {
  render(<Demo />);
  expect(screen.getByLabelText('naive name')).toBeInTheDocument();
  expect(screen.getByLabelText('correct name')).toBeInTheDocument();
});
