import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Demo, {
  ManualLikeButton,
  OptimisticLikeButton,
  OptimisticMessageList,
  PendingListLikeButton,
} from './02-useoptimistic.jsx';

// A promise we can resolve/reject by hand, so each test decides the ORDER
// in which "server responses" arrive.
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

// An api whose n-th call returns the n-th deferred.
function controllableApi() {
  const calls = [];
  const api = vi.fn(() => {
    const d = deferred();
    calls.push(d);
    return d.promise;
  });
  return { api, calls };
}

const settle = (fn) => act(async () => fn());

// Scenario shared by all like buttons: 3 clicks; #2 and #3 succeed; then #1 fails.
async function threeClicksFirstFailsLast(buttonName) {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: buttonName }));
  await user.click(screen.getByRole('button', { name: buttonName }));
  await user.click(screen.getByRole('button', { name: buttonName }));
}

describe('Approach 1 — snapshot rollback', () => {
  it('shows the like at once', async () => {
    const { api } = controllableApi();
    render(<ManualLikeButton api={api} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Like (manual)' }));
    expect(screen.getByText('Likes: 1')).toBeInTheDocument();
  });

  it('restores a stale snapshot when an early request fails last — the bug', async () => {
    const { api, calls } = controllableApi();
    render(<ManualLikeButton api={api} />);
    await threeClicksFirstFailsLast('Like (manual)');
    expect(screen.getByText('Likes: 3')).toBeInTheDocument();

    await settle(() => calls[1].resolve({ ok: true }));
    await settle(() => calls[2].resolve({ ok: true }));
    await settle(() => calls[0].reject(new Error('Could not save your like')));

    // The server saved 2 likes, but the UI shows 0.
    expect(screen.getByText('Likes: 0')).toBeInTheDocument();
  });
});

describe('Approach 2 — useOptimistic', () => {
  it('shows the optimistic value while pending, then the confirmed value', async () => {
    const { api, calls } = controllableApi();
    render(<OptimisticLikeButton api={api} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Like (useOptimistic)' }));
    expect(screen.getByText('Likes: 1')).toBeInTheDocument();
    expect(screen.getByText('Saving…')).toBeInTheDocument();

    await settle(() => calls[0].resolve({ ok: true }));
    expect(screen.getByText('Likes: 1')).toBeInTheDocument();
    expect(screen.queryByText('Saving…')).not.toBeInTheDocument();
  });

  it('rolls back a single failed like automatically', async () => {
    const { api, calls } = controllableApi();
    render(<OptimisticLikeButton api={api} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Like (useOptimistic)' }));
    expect(screen.getByText('Likes: 1')).toBeInTheDocument();

    await settle(() => calls[0].reject(new Error('Could not save your like')));
    expect(screen.getByText('Likes: 0')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save your like');
  });

  it('ends with the server-confirmed count when requests finish out of order', async () => {
    const { api, calls } = controllableApi();
    render(<OptimisticLikeButton api={api} />);
    await threeClicksFirstFailsLast('Like (useOptimistic)');
    expect(screen.getByText('Likes: 3')).toBeInTheDocument();

    await settle(() => calls[1].resolve({ ok: true }));
    await settle(() => calls[2].resolve({ ok: true }));
    expect(screen.getByText('Likes: 3')).toBeInTheDocument(); // #1 still pending: no flicker
    await settle(() => calls[0].reject(new Error('Could not save your like')));

    expect(screen.getByText('Likes: 2')).toBeInTheDocument(); // matches the server
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});

describe('Approach 2 — optimistic message list', () => {
  it('shows "sending…" at once, then the confirmed message', async () => {
    const user = userEvent.setup();
    const { api, calls } = controllableApi();
    render(<OptimisticMessageList send={api} />);
    await user.type(screen.getByLabelText('message'), 'Hello');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    const list = screen.getByRole('list', { name: 'messages' });
    expect(list).toHaveTextContent('Hello (sending…)');
    expect(api).toHaveBeenCalledWith('Hello');

    await settle(() => calls[0].resolve({ id: 7, text: 'Hello' }));
    expect(list).toHaveTextContent('Hello');
    expect(list).not.toHaveTextContent('sending');
    expect(screen.getAllByRole('listitem')).toHaveLength(1); // no duplicate
  });

  it('removes the message and shows an error when sending fails', async () => {
    const user = userEvent.setup();
    const { api, calls } = controllableApi();
    render(<OptimisticMessageList send={api} initialMessages={[{ id: 1, text: 'Earlier' }]} />);
    await user.type(screen.getByLabelText('message'), 'Oops');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(2);

    await settle(() => calls[0].reject(new Error('Could not send "Oops"')));
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.queryByText(/Oops/, { selector: 'li' })).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Could not send "Oops"');
  });
});

describe('Approach 3B — pending counter', () => {
  it('also ends with the confirmed count', async () => {
    const { api, calls } = controllableApi();
    render(<PendingListLikeButton api={api} />);
    await threeClicksFirstFailsLast('Like (pending counter)');
    expect(screen.getByText('Likes: 3')).toBeInTheDocument();
    await settle(() => calls[1].resolve({ ok: true }));
    await settle(() => calls[2].resolve({ ok: true }));
    await settle(() => calls[0].reject(new Error('x')));
    expect(screen.getByText('Likes: 2')).toBeInTheDocument();
  });
});

it('Demo renders all approaches', () => {
  render(<Demo />);
  expect(screen.getByRole('button', { name: 'Like (manual)' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Like (useOptimistic)' })).toBeInTheDocument();
  expect(screen.getByText('Hi! How are you?')).toBeInTheDocument();
});
