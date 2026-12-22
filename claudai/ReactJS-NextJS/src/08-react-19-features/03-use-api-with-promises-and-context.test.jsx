import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Demo, {
  EffectUserCard,
  LoadOnClick,
  RoleBadge,
  RoleBadgeWithUseContext,
  ThemeContext,
  UserCardWithBoundaries,
  createUserCache,
  fakeFetchUser,
} from './03-use-api-with-promises-and-context.jsx';

afterEach(() => vi.restoreAllMocks());

// A fast fetcher so tests don't wait 500ms.
const quickFetch = () => vi.fn((id) => fakeFetchUser(id, 5));

// React logs errors caught by Error Boundaries; keep the test output clean.
const silenceErrors = () => vi.spyOn(console, 'error').mockImplementation(() => {});

describe('Approach 1 — useEffect', () => {
  it('shows loading, then the user', async () => {
    render(<EffectUserCard id={1} fetchUser={quickFetch()} />);
    expect(screen.getByText('Loading user…')).toBeInTheDocument();
    expect(await screen.findByText('Ada Lovelace (admin)')).toBeInTheDocument();
  });

  it('shows the error state', async () => {
    render(<EffectUserCard id={99} fetchUser={quickFetch()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('User 99 not found');
  });
});

describe('createUserCache', () => {
  it('returns the SAME promise for the same id (this is what makes use() work)', () => {
    const fetchUser = quickFetch();
    const getUser = createUserCache(fetchUser);
    expect(getUser(1)).toBe(getUser(1));
    expect(fetchUser).toHaveBeenCalledTimes(1);
  });

  it('forgets a failed promise so a retry refetches', async () => {
    const fetchUser = quickFetch();
    const getUser = createUserCache(fetchUser);
    await expect(getUser(99)).rejects.toThrow('User 99 not found');
    getUser(99).catch(() => {});
    expect(fetchUser).toHaveBeenCalledTimes(2);
  });
});

describe('Approach 2 — use(promise) with Suspense', () => {
  it('suspends (fallback) and then renders the value', async () => {
    const getUser = createUserCache(quickFetch());
    render(<UserCardWithBoundaries id={1} getUser={getUser} />);
    expect(screen.getByText('Loading user…')).toBeInTheDocument();
    expect(await screen.findByText('Ada Lovelace (admin)')).toBeInTheDocument();
  });

  it('two cards with the same id share one request', async () => {
    const fetchUser = quickFetch();
    const getUser = createUserCache(fetchUser);
    render(
      <>
        <UserCardWithBoundaries id={2} getUser={getUser} />
        <UserCardWithBoundaries id={2} getUser={getUser} />
      </>,
    );
    expect(await screen.findAllByText('Alan Turing (editor)')).toHaveLength(2);
    expect(fetchUser).toHaveBeenCalledTimes(1);
  });

  it('sends a rejected promise to the Error Boundary', async () => {
    silenceErrors();
    const getUser = createUserCache(quickFetch());
    render(<UserCardWithBoundaries id={99} getUser={getUser} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong: User 99 not found');
  });

  it('a new id resets the boundary (key={id}) and loads the new user', async () => {
    silenceErrors();
    const getUser = createUserCache(quickFetch());
    const { rerender } = render(<UserCardWithBoundaries id={99} getUser={getUser} />);
    await screen.findByRole('alert');
    rerender(<UserCardWithBoundaries id={3} getUser={getUser} />);
    expect(await screen.findByText('Grace Hopper (viewer)')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('Approach 3A — promise created in an event handler', () => {
  it('loads after the click', async () => {
    const user = userEvent.setup();
    render(<LoadOnClick fetchUser={quickFetch()} />);
    await user.click(screen.getByRole('button', { name: 'Load user 2' }));
    expect(await screen.findByText('Loaded: Alan Turing')).toBeInTheDocument();
  });
});

describe('use(Context)', () => {
  it('can be read after an early return', () => {
    render(
      <ThemeContext value="dark">
        <RoleBadge role="admin" />
        <RoleBadge role={null} />
      </ThemeContext>,
    );
    expect(screen.getAllByTestId('badge')).toHaveLength(1);
    expect(screen.getByTestId('badge')).toHaveAttribute('data-theme', 'dark');
  });

  it('falls back to the default value without a provider', () => {
    render(<RoleBadge role="viewer" />);
    expect(screen.getByText('viewer badge (light)')).toBeInTheDocument();
  });

  it('useContext version gives the same result', () => {
    render(
      <ThemeContext value="dark">
        <RoleBadgeWithUseContext role="editor" />
      </ThemeContext>,
    );
    expect(screen.getByText('editor badge (dark)')).toBeInTheDocument();
  });
});

it('Demo renders', () => {
  render(<Demo />);
  expect(screen.getByRole('heading', { name: 'Approach 2: use(cachedPromise)' })).toBeInTheDocument();
});
