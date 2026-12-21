import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Demo, { Card, IconButton, LooseCard, Panel } from './01-typing-props-and-children';

describe('Approach 1: props: any', () => {
  it('a typo in a prop name compiles and renders an EMPTY heading — the bug', () => {
    render(<LooseCard titel="Typo title">Body</LooseCard>);
    expect(screen.getByTestId('loose-card-title')).toBeEmptyDOMElement();
    expect(screen.queryByText('Typo title')).not.toBeInTheDocument();
  });
});

describe('Approach 2: typed props', () => {
  it('renders title and children, and defaults variant to "info"', () => {
    render(<Card title="Hello">Body text</Card>);
    expect(screen.getByRole('heading', { name: 'Hello' })).toBeInTheDocument();
    expect(screen.getByText('Body text')).toBeInTheDocument();
    expect(screen.getByRole('article')).toHaveAttribute('data-variant', 'info');
  });

  it('accepts any ReactNode as footer and an explicit variant', () => {
    render(
      <Card title="T" variant="warning" footer={<em>foot</em>}>
        text {42} {null}
      </Card>,
    );
    expect(screen.getByRole('article')).toHaveAttribute('data-variant', 'warning');
    expect(screen.getByText('foot')).toBeInTheDocument();
  });

  it('PropsWithChildren makes children optional', () => {
    render(<Panel heading="P" />);
    expect(screen.getByText('(empty panel)')).toBeInTheDocument();
  });

  it('IconButton takes a single element as icon and calls onClick', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<IconButton icon={<span>★</span>} label="Star" onClick={onClick} />);
    await user.click(screen.getByRole('button', { name: 'Star' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

it('Demo renders both approaches', () => {
  render(<Demo />);
  expect(screen.getByText('Approach 1: props: any')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Typed card' })).toBeInTheDocument();
});
