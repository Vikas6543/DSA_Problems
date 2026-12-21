import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Demo, { Accordion, CloneTab, CloneTabs, Tabs } from './03-compound-components.jsx';

function SettingsTabs() {
  return (
    <Tabs defaultValue="a">
      <Tabs.List>
        <Tabs.Tab value="a">Account</Tabs.Tab>
        <div>
          <Tabs.Tab value="b">Billing</Tabs.Tab>
        </div>
      </Tabs.List>
      <Tabs.Panel value="a">Account settings</Tabs.Panel>
      <Tabs.Panel value="b">Billing settings</Tabs.Panel>
    </Tabs>
  );
}

describe('Approach 2: context Tabs', () => {
  it('shows the default panel with correct ARIA', () => {
    render(<SettingsTabs />);
    expect(screen.getByRole('tab', { name: 'Account' })).toHaveAttribute('aria-selected', 'true');
    const panel = screen.getByRole('tabpanel');
    expect(panel).toHaveTextContent('Account settings');
    expect(screen.getByRole('tab', { name: 'Account' })).toHaveAttribute('aria-controls', panel.id);
  });

  it('switches panels even when a tab is nested in a wrapper', async () => {
    const user = userEvent.setup();
    render(<SettingsTabs />);
    await user.click(screen.getByRole('tab', { name: 'Billing' }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Billing settings');
    expect(screen.getByRole('tab', { name: 'Billing' })).toHaveAttribute('aria-selected', 'true');
  });

  it('throws a helpful error outside <Tabs>', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Tabs.Tab value="x">X</Tabs.Tab>)).toThrow('<Tabs.Tab> must be used inside <Tabs>');
    spy.mockRestore();
  });
});

it('Approach 1: cloneElement misses a wrapped tab — the bug', async () => {
  const user = userEvent.setup();
  render(
    <CloneTabs defaultValue="a">
      <CloneTab value="a">A</CloneTab>
      <div>
        <CloneTab value="b">B</CloneTab>
      </div>
    </CloneTabs>,
  );
  await user.click(screen.getByRole('button', { name: 'B' }));
  expect(screen.getByTestId('clone-active')).toHaveTextContent('Active: a');
});

it('Approach 3: Accordion opens one item at a time by default', async () => {
  const user = userEvent.setup();
  render(<Demo />);
  const q1 = screen.getByRole('button', { name: 'What is React?' });
  const q2 = screen.getByRole('button', { name: 'What is JSX?' });
  await user.click(q1);
  expect(q1).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText('A UI library.')).toBeInTheDocument();
  await user.click(q2);
  expect(q1).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByText('A UI library.')).not.toBeInTheDocument();
  expect(screen.getByText('Syntax sugar for createElement.')).toBeInTheDocument();
});

it('Accordion with multiple keeps several open', async () => {
  const user = userEvent.setup();
  render(
    <Accordion multiple>
      <Accordion.Item id="1">
        <Accordion.Header>One</Accordion.Header>
        <Accordion.Content>first</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item id="2">
        <Accordion.Header>Two</Accordion.Header>
        <Accordion.Content>second</Accordion.Content>
      </Accordion.Item>
    </Accordion>,
  );
  await user.click(screen.getByRole('button', { name: 'One' }));
  await user.click(screen.getByRole('button', { name: 'Two' }));
  expect(screen.getAllByRole('region')).toHaveLength(2);
});
