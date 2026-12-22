import { fireEvent, render, renderHook, act, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import Demo, {
  Counter,
  NaiveCounter,
  NaiveTodoApp,
  TodoApp,
  todoReducer,
  usePersistedReducer,
} from './01-counter-and-todo-app.jsx';

function addTodo(label, text) {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value: text } });
  fireEvent.submit(input.closest('form'));
}

describe('Approach 1 (naive) — the classic bugs', () => {
  it('+3 only adds 1 (stale closure)', () => {
    render(<NaiveCounter />);
    fireEvent.click(screen.getByText('+3'));
    expect(screen.getByText('Count: 1')).toBeInTheDocument();
  });

  it('editing by index overwrites the wrong todo after a delete', () => {
    render(<NaiveTodoApp />);
    ['a', 'b', 'c'].forEach((t) => addTodo('naive new todo', t));
    fireEvent.click(screen.getByText('Edit b'));
    fireEvent.click(screen.getByText('Delete a'));
    fireEvent.click(screen.getByText('Save'));
    const items = screen.getAllByRole('listitem').map((li) => li.querySelector('span')?.textContent);
    expect(items).toEqual(['b', 'b']); // "c" was lost
  });
});

describe('Approach 2: Counter', () => {
  it('+3 adds 3 with functional updates, and Reset/-1 work', () => {
    render(<Counter />);
    fireEvent.click(screen.getByText('+3'));
    expect(screen.getByText('Count: 3')).toBeInTheDocument();
    fireEvent.click(screen.getByText('-1'));
    expect(screen.getByText('Count: 2')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Reset'));
    expect(screen.getByText('Count: 0')).toBeInTheDocument();
  });
});

describe('todoReducer', () => {
  it('handles every action immutably', () => {
    const s0 = [];
    const s1 = todoReducer(s0, { type: 'add', id: 1, text: 'milk' });
    expect(s1).toEqual([{ id: 1, text: 'milk', done: false }]);
    expect(s0).toEqual([]);
    const s2 = todoReducer(s1, { type: 'toggle', id: 1 });
    expect(s2[0].done).toBe(true);
    expect(s1[0].done).toBe(false);
    expect(todoReducer(s2, { type: 'edit', id: 1, text: 'oat milk' })[0].text).toBe('oat milk');
    expect(todoReducer(s2, { type: 'clearCompleted' })).toEqual([]);
    expect(todoReducer(s1, { type: 'delete', id: 1 })).toEqual([]);
    expect(() => todoReducer(s0, { type: 'nope' })).toThrow('Unknown action');
  });
});

describe('Approach 2: TodoApp', () => {
  it('adds (ignoring whitespace), toggles, filters and counts', () => {
    render(<TodoApp />);
    addTodo('New todo', '   ');
    expect(screen.getByText('No todos here.')).toBeInTheDocument();
    addTodo('New todo', 'milk');
    addTodo('New todo', 'eggs');
    expect(screen.getByText('2 items left')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('milk'));
    expect(screen.getByText('1 item left')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Active' }));
    const list = screen.getByRole('list', { name: 'Todos' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(within(list).getByText('eggs')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Active' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Completed' }));
    expect(within(screen.getByRole('list', { name: 'Todos' })).getByText('milk')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Clear completed'));
    expect(screen.getByText('No todos here.')).toBeInTheDocument();
  });

  it('edit state follows the todo by id (the Approach 1 bug is fixed)', () => {
    render(
      <TodoApp
        initialTodos={[
          { id: 1, text: 'a', done: false },
          { id: 2, text: 'b', done: false },
          { id: 3, text: 'c', done: false },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit b' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete a' }));
    const editBox = screen.getByRole('textbox', { name: 'Edit b' });
    fireEvent.change(editBox, { target: { value: 'B!' } });
    fireEvent.keyDown(editBox, { key: 'Enter' });
    expect(screen.getByLabelText('B!')).toBeInTheDocument();
    expect(screen.getByLabelText('c')).toBeInTheDocument();
  });

  it('Escape cancels an edit and empty text is rejected', () => {
    render(<TodoApp initialTodos={[{ id: 1, text: 'milk', done: false }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit milk' }));
    const box = screen.getByRole('textbox', { name: 'Edit milk' });
    fireEvent.change(box, { target: { value: '  ' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(screen.getByRole('textbox', { name: 'Edit milk' })).toBeInTheDocument(); // still editing
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(screen.getByLabelText('milk')).toBeInTheDocument();
  });
});

describe('usePersistedReducer', () => {
  afterEach(() => window.localStorage.clear());

  it('reads the saved state once and writes on change', () => {
    window.localStorage.setItem('todos-test', JSON.stringify([{ id: 9, text: 'saved', done: false }]));
    const { result } = renderHook(() => usePersistedReducer(todoReducer, [], 'todos-test'));
    expect(result.current[0]).toHaveLength(1);
    act(() => result.current[1]({ type: 'add', id: 10, text: 'new' }));
    expect(JSON.parse(window.localStorage.getItem('todos-test'))).toHaveLength(2);
  });

  it('falls back to the initial state on corrupt JSON', () => {
    window.localStorage.setItem('todos-test', '{oops');
    const { result } = renderHook(() => usePersistedReducer(todoReducer, [], 'todos-test'));
    expect(result.current[0]).toEqual([]);
  });
});

it('Demo renders both approaches', () => {
  render(<Demo />);
  expect(screen.getByLabelText('naive new todo')).toBeInTheDocument();
  expect(screen.getByLabelText('New todo')).toBeInTheDocument();
});
