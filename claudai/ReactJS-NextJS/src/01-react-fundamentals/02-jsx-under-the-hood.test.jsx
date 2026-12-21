import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Demo, {
  ChildValuesTable,
  CreateElementGreeting,
  JsxGreeting,
  NaiveUnreadBadge,
  UnreadBadge,
  describeElement,
} from './02-jsx-under-the-hood.jsx';

describe('unread badge', () => {
  it('Approach 1 renders a stray "0" when count is 0 — the bug', () => {
    render(<NaiveUnreadBadge count={0} />);
    expect(screen.getByTestId('naive-badge')).toHaveTextContent(/^0$/);
  });

  it('Approach 2 renders nothing for 0 and the message for a positive count', () => {
    const { rerender } = render(<UnreadBadge count={0} />);
    expect(screen.getByTestId('badge')).toBeEmptyDOMElement();
    rerender(<UnreadBadge count={2} />);
    expect(screen.getByTestId('badge')).toHaveTextContent('You have 2 new messages');
  });

  it('Approach 2 also hides NaN', () => {
    render(<UnreadBadge count={NaN} />);
    expect(screen.getByTestId('badge')).toBeEmptyDOMElement();
  });
});

describe('JSX is just function calls', () => {
  it('createElement and JSX produce the same HTML', () => {
    const { container: a } = render(<JsxGreeting name="Ada" />);
    const { container: b } = render(<CreateElementGreeting name="Ada" />);
    expect(a.innerHTML).toBe(b.innerHTML);
    expect(a.innerHTML).toBe('<h1 class="title">Hi Ada</h1>');
  });

  it('a JSX element is a plain object with type and props', () => {
    const info = describeElement(<h1 className="title">Hi</h1>);
    expect(info).toEqual({ type: 'h1', key: null, props: { className: 'title' }, children: 'Hi' });
  });
});

it('0 and NaN render as text; null/undefined/booleans render nothing', () => {
  render(<ChildValuesTable />);
  expect(screen.getByTestId('rendered-0')).toHaveTextContent('0');
  expect(screen.getByTestId('rendered-NaN')).toHaveTextContent('NaN');
  for (const label of ['null', 'undefined', 'true', 'false']) {
    expect(screen.getByTestId(`rendered-${label}`)).toBeEmptyDOMElement();
  }
});

it('Demo: clicking "read all" shows the bug only on the naive side', async () => {
  const user = userEvent.setup();
  render(<Demo />);
  await user.click(screen.getByRole('button', { name: 'read all' }));
  expect(screen.getByTestId('naive-badge')).toHaveTextContent(/^0$/);
  expect(screen.getByTestId('badge')).toBeEmptyDOMElement();
});
