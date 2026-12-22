import { render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Demo, {
  AuthProvider,
  FocusInput,
  Greeting,
  LooseCart,
  LooseGreeting,
  TypedCart,
  cartReducer,
  useAuth,
} from './02-typing-hooks-state-ref-reducer-context';

describe('Approach 1: loose types', () => {
  it('a typo in the action type compiles and the click does nothing — the bug', async () => {
    const user = userEvent.setup();
    render(<LooseCart />);
    await user.click(screen.getByRole('button', { name: 'Add apple (typo action)' }));
    expect(screen.getByTestId('loose-count')).toHaveTextContent('Items: 0');
  });

  it('useState<any>(null) never forced a null check', () => {
    render(<LooseGreeting />);
    expect(screen.getByTestId('loose-greeting')).toHaveTextContent('no user');
  });
});

describe('Approach 2: typed reducer', () => {
  it('cartReducer handles add (merging qty), remove and clear', () => {
    const apple = { id: 1, name: 'apple', qty: 1 };
    let state = cartReducer([], { type: 'add', item: apple });
    state = cartReducer(state, { type: 'add', item: apple });
    expect(state).toEqual([{ id: 1, name: 'apple', qty: 2 }]);
    expect(cartReducer(state, { type: 'remove', id: 1 })).toEqual([]);
    expect(cartReducer(state, { type: 'clear' })).toEqual([]);
  });

  it('TypedCart buttons update the count', async () => {
    const user = userEvent.setup();
    render(<TypedCart />);
    await user.click(screen.getByRole('button', { name: 'Add apple' }));
    await user.click(screen.getByRole('button', { name: 'Add apple' }));
    expect(screen.getByTestId('typed-count')).toHaveTextContent('Items: 2');
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByTestId('typed-count')).toHaveTextContent('Items: 0');
  });
});

describe('Approach 2: typed refs', () => {
  it('DOM ref focuses the input; mutable ref counts clicks', async () => {
    const user = userEvent.setup();
    render(<FocusInput />);
    await user.click(screen.getByRole('button', { name: 'Focus' }));
    expect(screen.getByLabelText('focus target')).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Focus' }));
    expect(screen.getByTestId('focus-clicks')).toHaveTextContent('Focused 2 times');
  });
});

describe('Approach 2: typed context with a guard hook', () => {
  it('logs in and out through the provider', async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <Greeting />
      </AuthProvider>,
    );
    expect(screen.getByTestId('greeting')).toHaveTextContent('Hello, Guest');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByTestId('greeting')).toHaveTextContent('Hello, Ada');
    await user.click(screen.getByRole('button', { name: 'Log out' }));
    expect(screen.getByTestId('greeting')).toHaveTextContent('Hello, Guest');
  });

  it('useAuth throws a clear error outside the provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useAuth())).toThrow('useAuth must be used inside <AuthProvider>');
    spy.mockRestore();
  });
});

it('Demo renders both approaches', () => {
  render(<Demo />);
  expect(screen.getByText('Approach 1: any and string actions')).toBeInTheDocument();
  expect(screen.getByText('Approach 2: typed hooks')).toBeInTheDocument();
});
