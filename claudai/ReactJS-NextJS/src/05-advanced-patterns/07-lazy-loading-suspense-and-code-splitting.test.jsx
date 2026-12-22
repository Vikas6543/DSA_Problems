import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Demo, {
  Chart,
  ChartPanel,
  ManualLazyChart,
  MiniRouter,
  Settings,
  createLazy,
  fakeImport,
} from './07-lazy-loading-suspense-and-code-splitting.jsx';

describe('Approach 1: manual import()', () => {
  it('shows loading, then the component', async () => {
    const load = () => fakeImport(Chart, 5);
    render(<ManualLazyChart load={load} />);
    expect(screen.getByText('Loading chart…')).toBeInTheDocument();
    expect(await screen.findByLabelText('sales chart')).toBeInTheDocument();
  });

  it('shows an error when the import fails', async () => {
    const load = () => fakeImport(Chart, 5, { fail: true });
    render(<ManualLazyChart load={load} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to fetch dynamically imported module');
  });
});

describe('Approach 2: lazy + Suspense', () => {
  it('does not download until shown, shows the fallback, then caches', async () => {
    const user = userEvent.setup();
    const factory = vi.fn(() => fakeImport(Chart, 20));
    const LazyChart = createLazy(factory);
    render(<ChartPanel LazyComponent={LazyChart} />);
    expect(factory).not.toHaveBeenCalled();

    const button = screen.getByRole('button', { name: 'Show chart' });
    await user.click(button);
    expect(screen.getByText('Loading chart…')).toBeInTheDocument();
    expect(await screen.findByLabelText('sales chart')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hide chart' }));
    await user.click(screen.getByRole('button', { name: 'Show chart' }));
    expect(screen.queryByText('Loading chart…')).not.toBeInTheDocument();
    expect(screen.getByLabelText('sales chart')).toBeInTheDocument();
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('preloads on hover (same promise is reused by lazy)', async () => {
    const user = userEvent.setup();
    const factory = vi.fn(() => fakeImport(Chart, 20));
    const LazyChart = createLazy(factory);
    render(<ChartPanel LazyComponent={LazyChart} />);
    await user.hover(screen.getByRole('button', { name: 'Show chart' }));
    expect(factory).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Show chart' }));
    expect(await screen.findByLabelText('sales chart')).toBeInTheDocument();
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('a failed chunk shows the error boundary fallback', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    const LazyBroken = createLazy(() => fakeImport(Chart, 5, { fail: true }));
    render(<ChartPanel LazyComponent={LazyBroken} />);
    await user.click(screen.getByRole('button', { name: 'Show chart' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this part of the page.');
    spy.mockRestore();
  });
});

describe('Approach 3: lazy route with startTransition', () => {
  it('keeps the old page visible instead of the fallback while the chunk loads', async () => {
    const user = userEvent.setup();
    const LazySettings = createLazy(() => fakeImport(Settings, 30));
    render(<MiniRouter SettingsPage={LazySettings} />);
    await user.click(screen.getByRole('button', { name: 'Settings (lazy route)' }));
    expect(screen.getByText('Home page')).toBeInTheDocument();
    expect(screen.queryByText('Loading page…')).not.toBeInTheDocument();
    expect(await screen.findByText('Settings page')).toBeInTheDocument();
  });
});

it('Demo renders all three approaches', () => {
  render(<Demo />);
  expect(screen.getByRole('button', { name: 'Load manually' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Show chart' })).toBeInTheDocument();
  expect(screen.getByText('Home page')).toBeInTheDocument();
});
