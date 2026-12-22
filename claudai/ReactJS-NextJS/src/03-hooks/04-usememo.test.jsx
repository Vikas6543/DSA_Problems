import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Demo, {
  MemoProductList,
  NaiveProductList,
  SplitProductPage,
  filterAndSort,
  makeProducts,
} from './04-usememo.jsx';

const products = makeProducts(40);

describe('filterAndSort', () => {
  it('filters by name and sorts by price without mutating the input', () => {
    const input = makeProducts(16);
    const snapshot = input.map((p) => p.id);
    const result = filterAndSort(input, 'apple', 'asc');
    expect(result.every((p) => p.name.startsWith('apple'))).toBe(true);
    expect(result.map((p) => p.price)).toEqual([...result.map((p) => p.price)].sort((a, b) => a - b));
    expect(input.map((p) => p.id)).toEqual(snapshot);
  });
});

describe('Approach 1 (naive)', () => {
  it('recomputes and re-runs the child effect on an unrelated theme toggle — the bug', () => {
    const onCompute = vi.fn();
    const onEffect = vi.fn();
    render(<NaiveProductList products={products} onCompute={onCompute} onEffect={onEffect} />);
    expect(onCompute).toHaveBeenCalledTimes(1);
    expect(onEffect).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByLabelText('naive dark theme'));
    fireEvent.click(screen.getByLabelText('naive dark theme'));
    expect(onCompute).toHaveBeenCalledTimes(3);
    expect(onEffect).toHaveBeenCalledTimes(3);
  });
});

describe('Approach 2 (useMemo)', () => {
  it('skips the work and keeps the filters object stable on a theme toggle', () => {
    const onCompute = vi.fn();
    const onEffect = vi.fn();
    render(<MemoProductList products={products} onCompute={onCompute} onEffect={onEffect} />);
    fireEvent.click(screen.getByLabelText('memo dark theme'));
    fireEvent.click(screen.getByLabelText('memo dark theme'));
    expect(onCompute).toHaveBeenCalledTimes(1);
    expect(onEffect).toHaveBeenCalledTimes(1);
  });

  it('recomputes when a dependency changes', () => {
    const onCompute = vi.fn();
    const onEffect = vi.fn();
    render(<MemoProductList products={products} onCompute={onCompute} onEffect={onEffect} />);
    fireEvent.change(screen.getByLabelText('memo query'), { target: { value: 'pear' } });
    expect(onCompute).toHaveBeenCalledTimes(2);
    expect(onEffect).toHaveBeenLastCalledWith({ query: 'pear', sortDir: 'asc' });
    expect(screen.getByText('memo count: 5')).toBeInTheDocument(); // 40 items / 8 fruits
    fireEvent.click(screen.getByRole('button', { name: 'memo sort asc' }));
    expect(onCompute).toHaveBeenCalledTimes(3);
    expect(onEffect).toHaveBeenCalledTimes(3);
  });

  it('shows the same results as the naive version', () => {
    render(
      <>
        <NaiveProductList products={products} />
        <MemoProductList products={products} />
      </>,
    );
    fireEvent.change(screen.getByLabelText('naive query'), { target: { value: 'mango' } });
    fireEvent.change(screen.getByLabelText('memo query'), { target: { value: 'mango' } });
    expect(screen.getByText('naive count: 5')).toBeInTheDocument();
    expect(screen.getByText('memo count: 5')).toBeInTheDocument();
  });
});

describe('Approach 3A (move state down)', () => {
  it('a theme toggle in a sibling does not re-render the list, with no useMemo', () => {
    const onCompute = vi.fn();
    render(<SplitProductPage products={products} onCompute={onCompute} />);
    fireEvent.click(screen.getByLabelText('split dark theme'));
    expect(onCompute).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByLabelText('split query'), { target: { value: 'pear' } });
    expect(onCompute).toHaveBeenCalledTimes(2);
  });
});

it('Demo renders and does not loop', () => {
  render(<Demo />);
  fireEvent.click(screen.getByLabelText('naive dark theme'));
  expect(screen.getByLabelText('memo query')).toBeInTheDocument();
});
