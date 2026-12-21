import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Demo, {
  HookProfile,
  NaiveHocInRender,
  Profile,
  SecureProfile,
  withLoading,
  withLoadingForwardRef,
} from './01-higher-order-components.jsx';

describe('Approach 2: withAuth(withLoading(Profile))', () => {
  it('guards on auth first, then loading, then renders the component', () => {
    const { rerender } = render(<SecureProfile user={null} isLoading />);
    expect(screen.getByText('Please log in')).toBeInTheDocument();
    rerender(<SecureProfile user={{ name: 'Ada' }} isLoading />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading...');
    rerender(<SecureProfile user={{ name: 'Ada' }} isLoading={false} />);
    expect(screen.getByTestId('profile')).toHaveTextContent('Hello, Ada');
  });

  it('forwards extra props and the ref, but not its own isLoading prop', () => {
    const ref = createRef();
    render(<SecureProfile user={{ name: 'Ada' }} ref={ref} className="card" isLoading={false} />);
    const el = screen.getByTestId('profile');
    expect(el).toHaveClass('card');
    expect(el).not.toHaveAttribute('isLoading');
    expect(ref.current).toBe(el);
  });

  it('sets a readable displayName', () => {
    expect(SecureProfile.displayName).toBe('withAuth(withLoading(Profile))');
  });
});

it('Approach 1: HOC created in render loses child state — the bug', async () => {
  const user = userEvent.setup();
  render(<NaiveHocInRender />);
  await user.click(screen.getByRole('button', { name: /inner count/ }));
  expect(screen.getByRole('button', { name: /inner count/ })).toHaveTextContent('inner count: 1');
  await user.click(screen.getByRole('button', { name: /re-render parent/ }));
  expect(screen.getByRole('button', { name: /inner count/ })).toHaveTextContent('inner count: 0');
});

describe('Approach 3', () => {
  it('forwardRef HOC passes the ref through', () => {
    const Enhanced = withLoadingForwardRef(Profile);
    const ref = createRef();
    render(<Enhanced user={{ name: 'Bo' }} ref={ref} />);
    expect(ref.current).toBe(screen.getByTestId('profile'));
  });

  it('hook version renders the guard', () => {
    render(<HookProfile user={null} />);
    expect(screen.getByText('Please log in')).toBeInTheDocument();
  });
});

it('module-level withLoading keeps state across parent renders', async () => {
  const user = userEvent.setup();
  render(<Demo />);
  const [, stable] = screen.getAllByRole('button', { name: /inner count/ });
  await user.click(stable);
  await user.click(screen.getAllByRole('button', { name: /re-render parent/ })[1]);
  expect(screen.getAllByRole('button', { name: /inner count/ })[1]).toHaveTextContent('inner count: 1');
  expect(withLoading(Profile).displayName).toBe('withLoading(Profile)');
});
