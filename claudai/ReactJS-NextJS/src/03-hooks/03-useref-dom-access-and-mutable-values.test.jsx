import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Demo, {
  AutoFocusField,
  FocusField,
  NaiveFocusField,
  NaiveStopwatch,
  RefVsState,
  Stopwatch,
} from './03-useref-dom-access-and-mutable-values.jsx';

afterEach(() => vi.useRealTimers());

const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const tick = (ms) => act(() => vi.advanceTimersByTime(ms));

describe('focus', () => {
  it('Approach 1 (getElementById): the second button focuses the FIRST input — the bug', () => {
    render(
      <>
        <NaiveFocusField label="one" />
        <NaiveFocusField label="two" />
      </>,
    );
    click('Focus two');
    expect(screen.getByLabelText('one')).toHaveFocus();
    expect(screen.getByLabelText('two')).not.toHaveFocus();
  });

  it('Approach 2 (useRef): each button focuses its own input', () => {
    render(
      <>
        <FocusField label="one" />
        <FocusField label="two" />
      </>,
    );
    click('Focus two');
    expect(screen.getByLabelText('two')).toHaveFocus();
    click('Focus one');
    expect(screen.getByLabelText('one')).toHaveFocus();
  });

  it('Approach 3A (callback ref): focuses the input when it mounts', () => {
    render(<AutoFocusField label="auto" />);
    expect(screen.getByLabelText('auto')).toHaveFocus();
  });
});

describe('stopwatch', () => {
  it('Approach 1 (let variable): Stop does not stop, the id was lost on re-render', () => {
    vi.useFakeTimers();
    render(<NaiveStopwatch intervalMs={100} />);
    click('naive start');
    tick(300);
    click('naive stop');
    tick(300);
    expect(screen.getByText('Naive ticks: 6')).toBeInTheDocument(); // kept ticking
  });

  it('Approach 2 (useRef): Stop stops, and a double Start does not double the speed', () => {
    vi.useFakeTimers();
    render(<Stopwatch intervalMs={100} />);
    click('start');
    click('start');
    tick(300);
    expect(screen.getByText('Ticks: 3')).toBeInTheDocument();
    click('stop');
    tick(300);
    expect(screen.getByText('Ticks: 3')).toBeInTheDocument();
    click('reset');
    expect(screen.getByText('Ticks: 0')).toBeInTheDocument();
  });

  it('Approach 2 clears the interval on unmount', () => {
    vi.useFakeTimers();
    const { unmount } = render(<Stopwatch intervalMs={100} />);
    click('start');
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('ref vs state', () => {
  it('changing a ref does not re-render; the next state update reveals it', () => {
    render(<RefVsState />);
    click('ref +1');
    click('ref +1');
    click('ref +1');
    expect(screen.getByText('Ref count: 0')).toBeInTheDocument();
    click('state +1');
    expect(screen.getByText('State count: 1')).toBeInTheDocument();
    expect(screen.getByText('Ref count: 3')).toBeInTheDocument();
  });
});

it('Demo renders', () => {
  render(<Demo />);
  expect(screen.getByLabelText('naive first')).toBeInTheDocument();
  expect(screen.getByLabelText('first')).toBeInTheDocument();
});
