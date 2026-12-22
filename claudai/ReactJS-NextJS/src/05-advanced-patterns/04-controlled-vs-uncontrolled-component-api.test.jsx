import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import Demo, {
  Accordion,
  NaiveToggle,
  Toggle,
  useControllableState,
} from './04-controlled-vs-uncontrolled-component-api.jsx';

describe('Approach 1: NaiveToggle', () => {
  it('ignores prop changes after the first render — the bug', () => {
    const { rerender } = render(<NaiveToggle on={true} />);
    expect(screen.getByRole('switch')).toHaveTextContent('ON');
    rerender(<NaiveToggle on={false} />);
    expect(screen.getByRole('switch')).toHaveTextContent('ON');
  });
});

describe('Approach 2: Toggle', () => {
  it('uncontrolled: owns its state and still calls onChange', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Toggle defaultOn={false} onChange={onChange} />);
    await user.click(screen.getByRole('switch'));
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('controlled: shows the prop and does not change on its own', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Toggle on={false} onChange={onChange} />);
    await user.click(screen.getByRole('switch'));
    expect(onChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch')).toHaveTextContent('OFF');
  });

  it('controlled: follows the parent state', async () => {
    const user = userEvent.setup();
    function Parent() {
      const [on, setOn] = useState(false);
      return (
        <>
          <Toggle on={on} onChange={setOn} />
          <span data-testid="parent">{String(on)}</span>
        </>
      );
    }
    render(<Parent />);
    await user.click(screen.getByRole('switch'));
    expect(screen.getByRole('switch')).toHaveTextContent('ON');
    expect(screen.getByTestId('parent')).toHaveTextContent('true');
  });
});

describe('useControllableState', () => {
  it('treats null as a controlled value', () => {
    const { result } = renderHook(() => useControllableState({ value: null, defaultValue: 3 }));
    expect(result.current[0]).toBeNull();
  });

  it('returns a stable setter', () => {
    const { result, rerender } = renderHook(({ v }) => useControllableState({ value: v }), {
      initialProps: { v: 1 },
    });
    const first = result.current[1];
    rerender({ v: 2 });
    expect(result.current[1]).toBe(first);
  });

  it('warns when switching from uncontrolled to controlled', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = renderHook(({ v }) => useControllableState({ value: v, defaultValue: 0, name: 'X' }), {
      initialProps: { v: undefined },
    });
    rerender({ v: 5 });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('from uncontrolled to controlled'));
    warn.mockRestore();
  });

  it('supports functional updates in uncontrolled mode', () => {
    const { result } = renderHook(() => useControllableState({ defaultValue: 1 }));
    act(() => result.current[1]((n) => n + 1));
    expect(result.current[0]).toBe(2);
  });
});

describe('Approach 3: Accordion', () => {
  const items = [
    { title: 'One', body: 'first' },
    { title: 'Two', body: 'second' },
  ];

  it('uncontrolled: opens the default item and toggles', async () => {
    const user = userEvent.setup();
    render(<Accordion items={items} defaultOpenIndex={0} />);
    expect(screen.getByText('first')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Two' }));
    expect(screen.queryByText('first')).not.toBeInTheDocument();
    expect(screen.getByText('second')).toBeInTheDocument();
  });

  it('Demo: parent can close the controlled accordion', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.click(screen.getByRole('button', { name: 'What is controlled?' }));
    expect(screen.getByText('The parent owns the value.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close all from parent' }));
    expect(screen.queryByText('The parent owns the value.')).not.toBeInTheDocument();
  });
});
