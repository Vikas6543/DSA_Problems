import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import Demo, { Accordion, DetailsAccordion, NaiveAccordion } from './02-accordion.jsx';

const header = (name) => screen.getByRole('button', { name });
const isOpen = (name) => header(name).getAttribute('aria-expanded') === 'true';

describe('Approach 1: NaiveAccordion', () => {
  it('opens one section at a time with the mouse', () => {
    render(<NaiveAccordion />);
    fireEvent.click(screen.getByTestId('naive-header-shipping'));
    expect(screen.getByText('Orders ship within 2 business days.')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('naive-header-returns'));
    expect(screen.queryByText('Orders ship within 2 business days.')).not.toBeInTheDocument();
  });

  it('has no buttons — the accessibility gap', () => {
    render(<NaiveAccordion />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});

describe('Approach 2: Accordion', () => {
  it('single mode: opening one closes the others; clicking again closes it', () => {
    render(<Accordion />);
    fireEvent.click(header('Shipping'));
    expect(isOpen('Shipping')).toBe(true);
    fireEvent.click(header('Returns'));
    expect(isOpen('Returns')).toBe(true);
    expect(isOpen('Shipping')).toBe(false);
    fireEvent.click(header('Returns'));
    expect(isOpen('Returns')).toBe(false);
  });

  it('multiple mode keeps several open', () => {
    render(<Accordion allowMultiple />);
    fireEvent.click(header('Shipping'));
    fireEvent.click(header('Returns'));
    expect(isOpen('Shipping')).toBe(true);
    expect(isOpen('Returns')).toBe(true);
  });

  it('wires aria-controls to a labelled region that is hidden when closed', () => {
    render(<Accordion defaultOpenIds={['shipping']} />);
    const panel = document.getElementById(header('Shipping').getAttribute('aria-controls'));
    expect(panel).toHaveAttribute('role', 'region');
    expect(panel).toHaveTextContent('Orders ship');
    expect(screen.getByRole('region', { name: 'Shipping' })).toBe(panel);
    const returnsPanel = document.getElementById(header('Returns').getAttribute('aria-controls'));
    expect(returnsPanel).toHaveAttribute('hidden');
  });

  it('keeps only the first defaultOpenId in single mode', () => {
    render(<Accordion defaultOpenIds={['shipping', 'returns']} />);
    expect(isOpen('Shipping')).toBe(true);
    expect(isOpen('Returns')).toBe(false);
  });

  it('ArrowDown / ArrowUp / Home / End move focus between headers (wrapping)', () => {
    render(<Accordion />);
    header('Shipping').focus();
    fireEvent.keyDown(header('Shipping'), { key: 'ArrowDown' });
    expect(header('Returns')).toHaveFocus();
    fireEvent.keyDown(header('Returns'), { key: 'End' });
    expect(header('Warranty')).toHaveFocus();
    fireEvent.keyDown(header('Warranty'), { key: 'ArrowDown' });
    expect(header('Shipping')).toHaveFocus();
    fireEvent.keyDown(header('Shipping'), { key: 'ArrowUp' });
    expect(header('Warranty')).toHaveFocus();
    fireEvent.keyDown(header('Warranty'), { key: 'Home' });
    expect(header('Shipping')).toHaveFocus();
  });

  it('works controlled: parent owns openIds, onChange reports the next ids', () => {
    const onChange = vi.fn();
    function Parent() {
      const [ids, setIds] = useState(['warranty']);
      return (
        <Accordion
          openIds={ids}
          onChange={(next) => {
            onChange(next);
            setIds(next);
          }}
        />
      );
    }
    render(<Parent />);
    expect(isOpen('Warranty')).toBe(true);
    fireEvent.click(header('Shipping'));
    expect(onChange).toHaveBeenCalledWith(['shipping']);
    expect(isOpen('Shipping')).toBe(true);
    expect(isOpen('Warranty')).toBe(false);
  });

  it('renders an empty state', () => {
    render(<Accordion items={[]} />);
    expect(screen.getByText('No sections.')).toBeInTheDocument();
  });
});

describe('Approach 3: DetailsAccordion', () => {
  it('renders native details with a shared name when exclusive', () => {
    const { container } = render(<DetailsAccordion />);
    const details = container.querySelectorAll('details');
    expect(details).toHaveLength(3);
    const names = new Set([...details].map((d) => d.getAttribute('name')));
    expect(names.size).toBe(1);
    expect([...names][0]).toBeTruthy();
  });
});

it('Demo renders all three approaches', () => {
  render(<Demo />);
  expect(screen.getByTestId('naive-header-shipping')).toBeInTheDocument();
  expect(header('Shipping')).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByLabelText(/Allow/)).toBeInTheDocument();
});
