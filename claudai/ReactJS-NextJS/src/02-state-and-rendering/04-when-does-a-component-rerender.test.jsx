import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Demo, { NaiveNoRender, ProfiledCounter, RenderLab } from './04-when-does-a-component-rerender.jsx';

const text = (t) => screen.getByText(t, { exact: false });

describe('Approach 1 — mutation never renders', () => {
  it('neither the variable nor the mutated prop object updates the screen', async () => {
    const user = userEvent.setup();
    render(<NaiveNoRender />);
    await user.click(screen.getByRole('button', { name: 'Increment variable' }));
    await user.click(screen.getByRole('button', { name: 'Mutate prop object' }));
    expect(text('Variable clicks: 0')).toBeInTheDocument();
    expect(text('ShowsProp sees value 0 (renders: 1)')).toBeInTheDocument();
  });
});

describe('Approach 2 — the render lab', () => {
  it('starts with every counter at 1', () => {
    render(<RenderLab />);
    expect(text('Parent renders: 1')).toBeInTheDocument();
    expect(text('PlainChild renders: 1')).toBeInTheDocument();
    expect(text('MemoChild renders: 1')).toBeInTheDocument();
    expect(text('ThemeReader renders: 1')).toBeInTheDocument();
  });

  it('parent state change re-renders plain children, not memo children', async () => {
    const user = userEvent.setup();
    render(<RenderLab />);
    await user.click(screen.getByRole('button', { name: 'Parent state +1' }));
    expect(text('Parent renders: 2')).toBeInTheDocument();
    expect(text('PlainChild renders: 2')).toBeInTheDocument();
    expect(text('MemoChild renders: 1')).toBeInTheDocument();
    expect(text('ThemeReader renders: 1')).toBeInTheDocument();
  });

  it('context change re-renders a memo consumer', async () => {
    const user = userEvent.setup();
    render(<RenderLab />);
    await user.click(screen.getByRole('button', { name: 'Toggle theme' }));
    expect(text('ThemeReader renders: 2 (theme: dark)')).toBeInTheDocument();
    expect(text('MemoChild renders: 1')).toBeInTheDocument();
  });

  it('mutating a prop object renders nothing until the parent renders for another reason', async () => {
    const user = userEvent.setup();
    render(<RenderLab />);
    await user.click(screen.getByRole('button', { name: 'Mutate prop object (no setState)' }));
    expect(text('Parent renders: 1')).toBeInTheDocument();
    expect(text('MutablePropChild shows clicks: 0')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Parent state +1' }));
    expect(text('MutablePropChild shows clicks: 1')).toBeInTheDocument();
  });

  it('setting the same value does not re-render the children', async () => {
    const user = userEvent.setup();
    render(<RenderLab />);
    await user.click(screen.getByRole('button', { name: 'Set same value' }));
    expect(text('PlainChild renders: 1')).toBeInTheDocument();
  });
});

describe('Approach 3 — Profiler', () => {
  it('reports mount then update', async () => {
    const user = userEvent.setup();
    const onRender = vi.fn();
    render(<ProfiledCounter onRender={onRender} />);
    await user.click(screen.getByRole('button', { name: /Profiled \+1/ }));
    expect(onRender.mock.calls.map((c) => c[1])).toEqual(['mount', 'update']);
  });
});

it('Demo renders all approaches', () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  render(<Demo />);
  expect(screen.getByRole('button', { name: 'Toggle theme' })).toBeInTheDocument();
  vi.restoreAllMocks();
});
