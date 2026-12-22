import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createContext, useContext } from 'react';
import { describe, expect, it, vi } from 'vitest';
import Demo, { InlineModal, Modal } from './05-portals-and-modals.jsx';

describe('Approach 1: inline modal', () => {
  it('stays inside its parent in the DOM — the clipping problem', () => {
    const { container } = render(
      <div data-testid="card">
        <InlineModal open onClose={() => {}}>
          hi
        </InlineModal>
      </div>,
    );
    expect(screen.getByTestId('card')).toContainElement(screen.getByTestId('inline-modal'));
    expect(container).toContainElement(screen.getByTestId('inline-modal'));
  });
});

describe('Approach 2: portal Modal', () => {
  it('renders into document.body, outside the parent DOM node', () => {
    const { container } = render(
      <div data-testid="card">
        <Modal open onClose={() => {}} title="Hello">
          body
        </Modal>
      </div>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Hello' });
    expect(container).not.toContainElement(dialog);
    expect(dialog.parentElement.parentElement).toBe(document.body);
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  it('React events bubble through the React tree, not the DOM tree', async () => {
    const user = userEvent.setup();
    const onParentClick = vi.fn();
    render(
      <div onClick={onParentClick}>
        <Modal open onClose={() => {}} title="T">
          <button type="button">Inside</button>
        </Modal>
      </div>,
    );
    await user.click(screen.getByRole('button', { name: 'Inside' }));
    expect(onParentClick).toHaveBeenCalledTimes(1);
  });

  it('context reaches into the portal', () => {
    const Ctx = createContext('default');
    function Reader() {
      return <span>{useContext(Ctx)}</span>;
    }
    render(
      <Ctx.Provider value="from provider">
        <Modal open onClose={() => {}} title="T">
          <Reader />
        </Modal>
      </Ctx.Provider>,
    );
    expect(screen.getByText('from provider')).toBeInTheDocument();
  });

  it('closes on Escape and on backdrop mousedown, not on dialog mousedown', () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="T">
        text
      </Modal>,
    );
    fireEvent.mouseDown(screen.getByRole('dialog'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.mouseDown(screen.getByTestId('backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('removes the Escape listener when closed', () => {
    const onClose = vi.fn();
    const { rerender } = render(<Modal open onClose={onClose} title="T" />);
    rerender(<Modal open={false} onClose={onClose} title="T" />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });
});

it('Demo: opening, confirming and restoring focus', async () => {
  const user = userEvent.setup();
  render(<Demo />);
  const opener = screen.getByRole('button', { name: 'Open modal' });
  await user.click(opener);
  expect(screen.getByRole('dialog', { name: 'Delete file?' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  expect(screen.queryByRole('dialog', { name: 'Delete file?' })).not.toBeInTheDocument();
  expect(screen.getAllByText('card onClick ran').length).toBeGreaterThan(0);
  expect(opener).toHaveFocus();
});
