import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import Demo, { LooseSignupForm, SignupForm, TextField } from './03-typing-events-and-forms';

describe('Approach 1: e: any', () => {
  it('submits age as a string and agree as "on" after unticking — the bugs', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<LooseSignupForm onSubmit={onSubmit} />);
    await user.type(screen.getByLabelText('loose age'), '30');
    const box = screen.getByRole('checkbox', { name: 'agree' });
    await user.click(box);
    await user.click(box);
    expect(box).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Submit loose' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ age: '30', agree: 'on' }));
  });
});

describe('Approach 2: typed events', () => {
  it('submits correctly typed values', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SignupForm onSubmit={onSubmit} />);
    await user.type(screen.getByLabelText('Name'), 'Ada');
    await user.type(screen.getByLabelText('Age'), '30');
    await user.selectOptions(screen.getByRole('combobox', { name: /Plan/ }), 'pro');
    await user.click(screen.getByRole('checkbox', { name: 'I agree' }));
    await user.click(screen.getByRole('button', { name: 'Submit typed' }));
    expect(onSubmit).toHaveBeenCalledWith({ name: 'Ada', age: 30, plan: 'pro', agree: true });
  });

  it('untick after tick gives agree: false', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SignupForm onSubmit={onSubmit} />);
    const box = screen.getByRole('checkbox', { name: 'I agree' });
    await user.click(box);
    await user.click(box);
    await user.click(screen.getByRole('button', { name: 'Submit typed' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ agree: false, age: 0 }));
  });
});

describe('TextField with ComponentProps<"input">', () => {
  it('links the label and passes native props and ref through', () => {
    const ref = createRef<HTMLInputElement>();
    render(<TextField label="Email" type="email" placeholder="you@x.com" required ref={ref} />);
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('type', 'email');
    expect(input).toHaveAttribute('placeholder', 'you@x.com');
    expect(input).toBeRequired();
    expect(ref.current).toBe(input);
  });
});

it('Demo renders both approaches', () => {
  render(<Demo />);
  expect(screen.getByText('Approach 1: e: any')).toBeInTheDocument();
  expect(screen.getByText('Approach 2: typed events')).toBeInTheDocument();
});
