import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Demo, {
  AsyncLoader,
  Bomb,
  DefaultFallback,
  ErrorBoundary,
  SaveButton,
  TryCatchWrapper,
} from './06-error-boundaries.jsx';

// React logs caught render errors to console.error in development; keep output clean.
let errorSpy;
beforeEach(() => {
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => errorSpy.mockRestore());

it('Approach 1: try/catch around children does not catch child render errors', () => {
  expect(() =>
    render(
      <TryCatchWrapper>
        <Bomb />
      </TryCatchWrapper>,
    ),
  ).toThrow('Bomb exploded');
});

describe('Approach 2: ErrorBoundary', () => {
  it('shows the fallback and reports the error with a component stack', () => {
    const onError = vi.fn();
    render(
      <div>
        <p>Rest of the page</p>
        <ErrorBoundary FallbackComponent={DefaultFallback} onError={onError}>
          <Bomb />
        </ErrorBoundary>
      </div>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong: Bomb exploded');
    expect(screen.getByText('Rest of the page')).toBeInTheDocument();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][1].componentStack).toContain('Bomb');
  });

  it('supports fallback element and fallbackRender', () => {
    render(
      <>
        <ErrorBoundary fallback={<p>static fallback</p>}>
          <Bomb />
        </ErrorBoundary>
        <ErrorBoundary fallbackRender={({ error }) => <p>render: {error.message}</p>}>
          <Bomb label="B2" />
        </ErrorBoundary>
      </>,
    );
    expect(screen.getByText('static fallback')).toBeInTheDocument();
    expect(screen.getByText('render: B2 exploded')).toBeInTheDocument();
  });

  it('"Try again" re-renders the children', async () => {
    const user = userEvent.setup();
    let shouldThrow = true;
    function Flaky() {
      if (shouldThrow) throw new Error('flaky');
      return <p>recovered</p>;
    }
    render(
      <ErrorBoundary FallbackComponent={DefaultFallback}>
        <Flaky />
      </ErrorBoundary>,
    );
    shouldThrow = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('recovered')).toBeInTheDocument();
  });

  it('resets automatically when resetKeys change (Demo)', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    const box = screen.getByRole('checkbox');
    await user.click(box);
    expect(screen.getByRole('alert')).toHaveTextContent('Widget exploded');
    expect(screen.getAllByText('logged: Widget exploded')).toHaveLength(1);
    await user.click(box);
    expect(screen.getByText('Widget is fine')).toBeInTheDocument();
  });
});

describe('Approach 3: errors outside rendering', () => {
  it('an event handler error is not caught by the boundary; handle it in the handler', async () => {
    const user = userEvent.setup();
    render(
      <ErrorBoundary FallbackComponent={DefaultFallback}>
        <SaveButton />
      </ErrorBoundary>,
    );
    await user.click(screen.getByRole('button', { name: 'Save (handler error)' }));
    expect(screen.getByText('Handled in the handler: Save failed')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('useShowBoundary forwards an async error into the boundary', async () => {
    const user = userEvent.setup();
    render(
      <ErrorBoundary FallbackComponent={DefaultFallback}>
        <AsyncLoader delay={1} />
      </ErrorBoundary>,
    );
    await user.click(screen.getByRole('button', { name: 'Load (async error)' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Network error');
  });
});

it('a boundary isolates failures: a sibling keeps its state', async () => {
  const user = userEvent.setup();
  function Counter() {
    const [n, setN] = useState(0);
    return (
      <button type="button" onClick={() => setN(n + 1)}>
        count {n}
      </button>
    );
  }
  render(
    <>
      <Counter />
      <ErrorBoundary fallback={<p>widget down</p>}>
        <Bomb />
      </ErrorBoundary>
    </>,
  );
  await user.click(screen.getByRole('button', { name: 'count 0' }));
  expect(screen.getByRole('button', { name: 'count 1' })).toBeInTheDocument();
  expect(screen.getByText('widget down')).toBeInTheDocument();
});
