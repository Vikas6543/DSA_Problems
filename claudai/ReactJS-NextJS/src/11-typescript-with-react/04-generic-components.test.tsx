import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Demo, { Count, IdList, List, LooseList, Select, plans, users } from './04-generic-components';

describe('Approach 1: items: any[]', () => {
  it('a typo inside renderItem compiles and renders empty rows — the bug', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    render(<LooseList items={users} renderItem={(u: any) => u.fullName} />);
    const rows = within(screen.getByRole('list', { name: 'loose list' })).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    rows.forEach((row) => expect(row).toBeEmptyDOMElement());
  });
});

describe('Approach 2: List<T>', () => {
  it('renders each item with renderItem and index', () => {
    render(
      <List label="people" items={users} keyExtractor={(u) => u.id} renderItem={(u, i) => `${i}:${u.name}`} />,
    );
    const rows = within(screen.getByRole('list', { name: 'people' })).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent)).toEqual(['0:Ada', '1:Linus']);
  });

  it('shows emptyText for an empty array', () => {
    render(<List<string> items={[]} keyExtractor={(s) => s} renderItem={(s) => s} emptyText="Nothing here" />);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });

  it('works with a different item type (strings) and constrained IdList', () => {
    render(
      <>
        <List label="letters" items={['a', 'b', 'c']} keyExtractor={(s) => s} renderItem={(s) => s.toUpperCase()} />
        <IdList items={users} render={(u) => u.email} />
        <Count items={[1, 2, 3]} />
      </>,
    );
    expect(within(screen.getByRole('list', { name: 'letters' })).getByText('B')).toBeInTheDocument();
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
    expect(screen.getByText('3 items')).toBeInTheDocument();
  });
});

describe('Approach 2: Select<T>', () => {
  it('calls onChange with the whole option object, not a string', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Select
        label="Plan"
        options={plans}
        value={null}
        onChange={onChange}
        getLabel={(p) => p.label}
        getValue={(p) => p.code}
      />,
    );
    await user.selectOptions(screen.getByRole('combobox', { name: /Plan/ }), 'pro');
    expect(onChange).toHaveBeenCalledWith({ code: 'pro', label: 'Pro', price: 12 });
  });

  it('Demo: picking a plan shows its price', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    expect(screen.getByTestId('picked-plan')).toHaveTextContent('No plan yet');
    await user.selectOptions(screen.getByRole('combobox', { name: /Plan/ }), 'pro');
    expect(screen.getByTestId('picked-plan')).toHaveTextContent('Picked Pro, $12/mo');
  });
});

it('Demo renders both approaches', () => {
  render(<Demo />);
  expect(screen.getByText('Approach 1: items: any[]')).toBeInTheDocument();
  expect(screen.getByText('Approach 2: List<T> and Select<T>')).toBeInTheDocument();
});
