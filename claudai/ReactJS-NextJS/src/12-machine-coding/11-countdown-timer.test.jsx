import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Demo, { CountdownTimer, NaiveCountdown, formatHMS, toMs } from './11-countdown-timer.jsx';

beforeEach(() => vi.useFakeTimers()); // fakes Date.now too, so timestamps move with the clock
afterEach(() => vi.useRealTimers());

const advance = (ms) => act(() => vi.advanceTimersByTime(ms));

describe('helpers', () => {
  it('formatHMS rounds up to whole seconds', () => {
    expect(formatHMS(0)).toBe('00:00:00');
    expect(formatHMS(4200)).toBe('00:00:05');
    expect(formatHMS(3_661_000)).toBe('01:01:01');
    expect(formatHMS(-50)).toBe('00:00:00');
  });

  it('toMs clamps bad input', () => {
    expect(toMs('1', '2', '3')).toBe(3_723_000);
    expect(toMs('', 'abc', '-5')).toBe(0);
    expect(toMs('200', '75', '99')).toBe((99 * 3600 + 59 * 60 + 59) * 1000);
  });
});

describe('Approach 1: NaiveCountdown', () => {
  it('counts down once per tick and stops at zero', () => {
    render(<NaiveCountdown initialSeconds={3} />);
    fireEvent.click(screen.getByText('Start'));
    advance(1000);
    expect(screen.getByLabelText('naive time remaining')).toHaveTextContent('00:00:02');
    advance(5000);
    expect(screen.getByLabelText('naive time remaining')).toHaveTextContent('00:00:00');
    expect(screen.getByText('Start')).toBeDisabled();
  });
});

describe('Approach 2: CountdownTimer', () => {
  it('disables Start when the duration is zero', () => {
    render(<CountdownTimer initial={{ h: '0', m: '0', s: '0' }} />);
    expect(screen.getByText('Start')).toBeDisabled();
  });

  it('runs, pauses (time frozen), resumes and finishes once', () => {
    const onComplete = vi.fn();
    render(<CountdownTimer initial={{ h: '0', m: '0', s: '3' }} onComplete={onComplete} />);
    const display = screen.getByLabelText('time remaining');

    fireEvent.click(screen.getByText('Start'));
    expect(screen.getByLabelText('Seconds')).toBeDisabled();
    advance(1000);
    expect(display).toHaveTextContent('00:00:02');

    fireEvent.click(screen.getByText('Pause'));
    advance(5000);
    expect(display).toHaveTextContent('00:00:02');

    fireEvent.click(screen.getByText('Resume'));
    advance(2250);
    expect(display).toHaveTextContent('00:00:00');
    expect(screen.getByRole('status')).toHaveTextContent("Time's up!");
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('stays accurate when ticks are skipped (drift-safe)', () => {
    render(<CountdownTimer initial={{ h: '0', m: '0', s: '10' }} />);
    fireEvent.click(screen.getByText('Start'));
    // Jump the wall clock 6s ahead without running any intervals, then let one tick fire.
    act(() => vi.setSystemTime(Date.now() + 6000));
    advance(250);
    expect(screen.getByLabelText('time remaining')).toHaveTextContent('00:00:04');
  });

  it('Reset returns to idle and shows the input duration', () => {
    render(<CountdownTimer initial={{ h: '0', m: '1', s: '0' }} />);
    fireEvent.click(screen.getByText('Start'));
    advance(3000);
    fireEvent.click(screen.getByText('Reset'));
    expect(screen.getByLabelText('time remaining')).toHaveTextContent('00:01:00');
    expect(screen.getByText('Start')).toBeEnabled();
  });
});

it('Demo renders all three approaches', () => {
  render(<Demo />);
  expect(screen.getByLabelText('naive time remaining')).toBeInTheDocument();
  expect(screen.getByLabelText('time remaining')).toBeInTheDocument();
  expect(screen.getByLabelText('aligned time remaining')).toBeInTheDocument();
});
