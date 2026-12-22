import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Demo, {
  CartSummary,
  NaiveCartSummary,
  NaiveRequestStatus,
  RequestStatus,
  RequestStatusLookup,
} from './04-conditional-rendering.jsx';

describe('cart summary', () => {
  it('Approach 1 renders a stray "0" for an empty cart — the bug', () => {
    render(<NaiveCartSummary items={[]} />);
    expect(screen.getByTestId('naive-cart')).toHaveTextContent(/^0$/);
  });

  it('Approach 2 renders nothing for an empty cart', () => {
    const { container } = render(<CartSummary items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('Approach 2 uses singular and plural correctly', () => {
    const { rerender } = render(<CartSummary items={['pen']} />);
    expect(screen.getByTestId('cart')).toHaveTextContent('1 item in your cart');
    rerender(<CartSummary items={['pen', 'ink']} />);
    expect(screen.getByTestId('cart')).toHaveTextContent('2 items in your cart');
  });
});

describe('request status', () => {
  it('Approach 1 says "No results found" while idle — the bug', () => {
    render(<NaiveRequestStatus status="idle" />);
    expect(screen.getByTestId('naive-status')).toHaveTextContent('No results found');
  });

  describe.each([
    ['Approach 2 (early returns)', RequestStatus],
    ['Approach 3A (lookup object)', RequestStatusLookup],
  ])('%s', (_, Status) => {
    it('idle', () => {
      render(<Status status="idle" />);
      expect(screen.getByText('Type a query to search')).toBeInTheDocument();
    });
    it('loading', () => {
      render(<Status status="loading" />);
      expect(screen.getByText('Loading…')).toBeInTheDocument();
    });
    it('error shows an alert with the message', () => {
      render(<Status status="error" error="Timeout" />);
      expect(screen.getByRole('alert')).toHaveTextContent('Error: Timeout');
    });
    it('success with results renders the list', () => {
      render(<Status status="success" results={['a', 'b']} />);
      expect(screen.getAllByRole('listitem')).toHaveLength(2);
    });
    it('success with no results', () => {
      render(<Status status="success" results={[]} />);
      expect(screen.getByText('No results found')).toBeInTheDocument();
    });
    it('unknown status has an explicit fallback', () => {
      render(<Status status="weird" />);
      expect(screen.getByText('Unknown status: weird')).toBeInTheDocument();
    });
  });
});

it('Demo: emptying the cart shows "0" only on the naive side; status buttons switch UI', async () => {
  const user = userEvent.setup();
  render(<Demo />);
  expect(screen.getByTestId('cart')).toHaveTextContent('2 items in your cart');
  await user.click(screen.getByRole('button', { name: 'empty cart' }));
  expect(screen.getByTestId('naive-cart')).toHaveTextContent(/^0$/);
  expect(screen.getByTestId('cart-box')).toBeEmptyDOMElement();

  await user.click(screen.getByRole('button', { name: 'error' }));
  expect(screen.getByTestId('status-box')).toHaveTextContent('Error: Request timed out');
  await user.click(screen.getByRole('button', { name: 'success' }));
  expect(screen.getByTestId('lookup-box')).toHaveTextContent('React docs');
});
