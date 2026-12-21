import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Demo, {
  ActionStateSaveName,
  ManualSaveName,
  TransitionSaveName,
  fakeSaveName,
} from './01-actions-and-useactionstate.jsx';

afterEach(() => vi.useRealTimers());

// Fake-timer helper: click a submit button and flush React's work.
async function clickAt(button) {
  await act(async () => {
    fireEvent.click(button);
  });
}
const advance = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('Approach 1 — manual state', () => {
  it('turns "Saving…" off while a second request is still in flight — the bug', async () => {
    vi.useFakeTimers();
    render(<ManualSaveName delay={300} />);
    fireEvent.change(screen.getByLabelText('manual name'), { target: { value: 'Ada' } });
    const save = screen.getByRole('button', { name: 'Save (manual)' });

    await clickAt(save); // t=0
    await advance(100);
    await clickAt(save); // t=100
    expect(screen.getByText('In flight: 2')).toBeInTheDocument();

    await advance(200); // t=300: first finishes
    expect(screen.queryByText('Saving…')).not.toBeInTheDocument(); // UI says "done"…
    expect(screen.getByText('In flight: 1')).toBeInTheDocument(); // …but it isn't
  });
});

describe('Approach 2 — useActionState', () => {
  it('shows pending, then the saved name, and resets the form', async () => {
    const user = userEvent.setup();
    render(<ActionStateSaveName delay={20} />);
    await user.type(screen.getByLabelText('action name'), 'Ada');
    await user.click(screen.getByRole('button', { name: 'Save (useActionState)' }));
    expect(screen.getByText('Saving…')).toBeInTheDocument();
    expect(await screen.findByText('Saved: Ada')).toBeInTheDocument();
    expect(screen.queryByText('Saving…')).not.toBeInTheDocument();
    expect(screen.getByLabelText('action name')).toHaveValue(''); // auto form reset
  });

  it('returns errors as state instead of throwing', async () => {
    const user = userEvent.setup();
    render(<ActionStateSaveName delay={20} />);
    await user.type(screen.getByLabelText('action name'), 'taken');
    await user.click(screen.getByRole('button', { name: 'Save (useActionState)' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That name is taken');
  });

  it('queues a second submit and keeps isPending true until both finish', async () => {
    vi.useFakeTimers();
    const api = vi.fn(fakeSaveName);
    render(<ActionStateSaveName delay={300} api={api} />);
    fireEvent.change(screen.getByLabelText('action name'), { target: { value: 'Ada' } });
    const save = screen.getByRole('button', { name: 'Save (useActionState)' });

    await clickAt(save); // t=0
    await advance(100);
    await clickAt(save); // t=100 → queued
    expect(api).toHaveBeenCalledTimes(1); // second hasn't started yet

    await advance(250); // t=350: first done, second running
    expect(api).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Saving…')).toBeInTheDocument(); // honest pending state

    await advance(300); // t=650: both done
    expect(screen.queryByText('Saving…')).not.toBeInTheDocument();
    expect(screen.getByText('Successful saves: 2')).toBeInTheDocument();
  });
});

describe('Approach 3A — useTransition', () => {
  it('tracks the async function as pending', async () => {
    const user = userEvent.setup();
    render(<TransitionSaveName delay={20} />);
    await user.click(screen.getByRole('button', { name: 'Save (useTransition)' }));
    expect(screen.getByText('Saving…')).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent('Name is required');
  });
});

it('Demo renders all approaches', () => {
  render(<Demo />);
  expect(screen.getByLabelText('manual name')).toBeInTheDocument();
  expect(screen.getByLabelText('action name')).toBeInTheDocument();
  expect(screen.getByLabelText('transition name')).toBeInTheDocument();
});
