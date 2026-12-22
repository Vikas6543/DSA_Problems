import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import Demo, { HeadlessTabsExample, NaiveTabs, TABS, Tabs, nextEnabledIndex } from './03-tabs.jsx';

const tab = (name) => screen.getByRole('tab', { name });

describe('nextEnabledIndex', () => {
  it('wraps and skips disabled tabs', () => {
    expect(nextEnabledIndex(TABS, 0, 1)).toBe(1);
    expect(nextEnabledIndex(TABS, 1, 1)).toBe(3); // skips security
    expect(nextEnabledIndex(TABS, 3, 1)).toBe(0); // wraps
    expect(nextEnabledIndex(TABS, 0, -1)).toBe(3);
    expect(nextEnabledIndex(TABS, 3, -1)).toBe(1);
  });

  it('returns `from` when nothing else is enabled', () => {
    const items = [{ id: 'a' }, { id: 'b', disabled: true }];
    expect(nextEnabledIndex(items, 0, 1)).toBe(0);
  });
});

describe('Approach 1: NaiveTabs', () => {
  it('switches content on click but exposes no tab roles', () => {
    render(<NaiveTabs />);
    fireEvent.click(screen.getByText('Billing'));
    expect(screen.getByTestId('naive-panel')).toHaveTextContent('Cards and invoices.');
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
  });
});

describe('Approach 2: Tabs', () => {
  it('renders the ARIA structure with a roving tabindex', () => {
    render(<Tabs label="Settings" />);
    expect(screen.getByRole('tablist', { name: 'Settings' })).toBeInTheDocument();
    expect(tab('Profile')).toHaveAttribute('aria-selected', 'true');
    expect(tab('Profile')).toHaveAttribute('tabindex', '0');
    expect(tab('Billing')).toHaveAttribute('tabindex', '-1');
    const panel = screen.getByRole('tabpanel', { name: 'Profile' });
    expect(panel).toHaveTextContent('Your name and photo.');
    expect(tab('Profile')).toHaveAttribute('aria-controls', panel.id);
  });

  it('clicking selects; clicking a disabled tab does nothing', () => {
    render(<Tabs />);
    fireEvent.click(tab('Billing'));
    expect(tab('Billing')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Cards and invoices.');
    fireEvent.click(tab('Security'));
    expect(tab('Billing')).toHaveAttribute('aria-selected', 'true');
  });

  it('arrow keys move selection + focus, skip disabled tabs and wrap; Home/End jump', () => {
    render(<Tabs />);
    tab('Profile').focus();
    fireEvent.keyDown(tab('Profile'), { key: 'ArrowRight' });
    expect(tab('Billing')).toHaveFocus();
    expect(tab('Billing')).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(tab('Billing'), { key: 'ArrowRight' });
    expect(tab('Team')).toHaveFocus();
    fireEvent.keyDown(tab('Team'), { key: 'ArrowRight' });
    expect(tab('Profile')).toHaveFocus();
    fireEvent.keyDown(tab('Profile'), { key: 'ArrowLeft' });
    expect(tab('Team')).toHaveFocus();
    fireEvent.keyDown(tab('Team'), { key: 'Home' });
    expect(tab('Profile')).toHaveFocus();
    fireEvent.keyDown(tab('Profile'), { key: 'End' });
    expect(tab('Team')).toHaveFocus();
  });

  it('falls back to the first enabled tab when defaultValue is disabled', () => {
    render(<Tabs defaultValue="security" />);
    expect(tab('Profile')).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps inactive panels mounted but hidden', () => {
    const { container } = render(<Tabs />);
    const panels = container.querySelectorAll('[role="tabpanel"]');
    expect(panels).toHaveLength(4);
    expect([...panels].filter((p) => !p.hidden)).toHaveLength(1);
  });

  it('controlled mode calls onChange and follows `value`', () => {
    const onChange = vi.fn();
    function Parent() {
      const [v, setV] = useState('team');
      return (
        <Tabs
          value={v}
          onChange={(id) => {
            onChange(id);
            setV(id);
          }}
        />
      );
    }
    render(<Parent />);
    expect(tab('Team')).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(tab('Billing'));
    expect(onChange).toHaveBeenCalledWith('billing');
    expect(tab('Billing')).toHaveAttribute('aria-selected', 'true');
  });
});

describe('Approach 3: useTabs (headless)', () => {
  it('prop getters produce working tabs', () => {
    render(<HeadlessTabsExample />);
    const list = screen.getByRole('tablist', { name: 'Headless tabs' });
    const billing = within(list).getByRole('tab', { name: 'Billing' });
    fireEvent.click(billing);
    expect(billing).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(billing, { key: 'ArrowRight' });
    expect(within(list).getByRole('tab', { name: 'Team' })).toHaveFocus();
  });
});

it('Demo renders all three approaches', () => {
  render(<Demo />);
  expect(screen.getByRole('tablist', { name: 'Account settings' })).toBeInTheDocument();
  expect(screen.getByRole('tablist', { name: 'Headless tabs' })).toBeInTheDocument();
  expect(screen.getByTestId('naive-panel')).toBeInTheDocument();
});
