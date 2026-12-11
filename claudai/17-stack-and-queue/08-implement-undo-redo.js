/**
 * ==========================================================================
 * Stack & Queue | Q08: Implement Undo / Redo (text editor)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a tiny text editor model with:
 *      type(text)        - append text
 *      deleteChars(n)    - remove the last n characters
 *      undo()            - revert the last change (no-op if nothing to undo)
 *      redo()            - re-apply the last undone change (no-op if none)
 *      getText()         - current content
 *      canUndo(), canRedo()
 *    Rule: making a NEW change after an undo clears the redo history (like
 *    every real editor).
 *
 *    Example:
 *      type("Hello")  -> "Hello"
 *      type(" World") -> "Hello World"
 *      undo()         -> "Hello"
 *      redo()         -> "Hello World"
 *      undo(); type("!") -> "Hello!"   and redo() now does nothing
 *
 *    Constraints: optional history limit (e.g. keep only last 100 steps).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: undo goes back to the MOST RECENT change ->
 *      stack. Redo needs the most recently UNDONE change -> a second stack.
 *      Ask: "Store full snapshots or commands/diffs?", "History limit?",
 *      "Should consecutive typing merge into one undo step?"
 *    - Identifying the expected output: an object/class; methods mutate state
 *      and getText() returns a string.
 *    - Thinking about a solution: simplest - snapshot the WHOLE text before
 *      every change (undo stack of strings). Works, but memory = O(changes x
 *      text size). Better - Command pattern: store only what changed (the
 *      inserted/deleted text) with a way to apply and reverse it.
 *    - Edge cases: undo/redo on empty history, new change after undo (must
 *      clear redo), deleting more chars than exist, history limit overflow,
 *      empty string typed.
 *
 *    HOW TO RECOGNISE THIS PATTERN (two stacks)
 *      - "undo/redo", "back/forward" (browser history), "revert last action",
 *        "time travel" (Redux DevTools). Going backward = pop from one stack,
 *        and to go forward again you push onto the other.
 *
 *    Frontend note: the same idea powers React state history:
 *      { past: [], present, future: [] } (the Redux "undo history" shape).
 *      The DOM demo at the bottom only runs in a browser.
 *      Paste into the browser console / an HTML page to see the DOM part.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (full snapshots)
// ==========================================================================
/*
 * Logic in simple English:
 *   Before each change, push the current text onto undoStack and clear
 *   redoStack. undo: push current text to redoStack, restore undoStack.pop().
 *   redo: push current to undoStack, restore redoStack.pop().
 *
 * Dry run:
 *   | op            | text          | undo stack            | redo stack      |
 *   | type Hello    | Hello         | [""]                  | []              |
 *   | type " World" | Hello World   | ["", "Hello"]         | []              |
 *   | undo          | Hello         | [""]                  | ["Hello World"] |
 *   | redo          | Hello World   | ["", "Hello"]         | []              |
 *   | undo          | Hello         | [""]                  | ["Hello World"] |
 *   | type "!"      | Hello!        | ["", "Hello"]         | []  (cleared)   |
 *
 * Time complexity: each op O(L) where L = text length (copying the string is
 *   cheap in JS thanks to immutable strings, but conceptually a snapshot).
 * Space complexity: O(k * L) for k history entries - double the document
 *   size and you double the memory per step. Bad for big documents.
 */
class SnapshotEditor {
  constructor(limit = Infinity) {
    this.text = '';
    this.undoStack = [];
    this.redoStack = [];
    this.limit = limit;
  }
  _save() {
    this.undoStack.push(this.text);
    if (this.undoStack.length > this.limit) this.undoStack.shift(); // drop oldest
    this.redoStack = []; // a new change invalidates redo
  }
  type(str) {
    this._save();
    this.text += str;
  }
  deleteChars(n) {
    this._save();
    this.text = this.text.slice(0, Math.max(0, this.text.length - n));
  }
  undo() {
    if (!this.canUndo()) return;
    this.redoStack.push(this.text);
    this.text = this.undoStack.pop();
  }
  redo() {
    if (!this.canRedo()) return;
    this.undoStack.push(this.text);
    this.text = this.redoStack.pop();
  }
  canUndo() {
    return this.undoStack.length > 0;
  }
  canRedo() {
    return this.redoStack.length > 0;
  }
  getText() {
    return this.text;
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Command pattern: store diffs, not snapshots)
// ==========================================================================
/*
 * Why approach 1 can be improved: storing the whole document for every
 * keystroke wastes memory. A change can be described by what it did.
 *
 * Optimized logic:
 *   Each command knows how to execute() and undo() itself:
 *     InsertCommand(text): execute -> append; undo -> remove text.length chars.
 *     DeleteCommand(n):    execute -> remember the removed chars, cut them;
 *                          undo -> append the remembered chars back.
 *   Editor.run(cmd): cmd.execute(); undoStack.push(cmd); redoStack = [].
 *   undo(): cmd = undoStack.pop(); cmd.undo(); redoStack.push(cmd).
 *   redo(): cmd = redoStack.pop(); cmd.execute(); undoStack.push(cmd).
 *
 * Dry run: type "ab", type "c", delete 2, undo, undo, redo
 *   | op        | text | undo stack             | redo stack   |
 *   | type ab   | ab   | [Ins ab]               | []           |
 *   | type c    | abc  | [Ins ab, Ins c]        | []           |
 *   | delete 2  | a    | [.., Del(removed "bc")]| []           |
 *   | undo      | abc  | [Ins ab, Ins c]        | [Del]        |
 *   | undo      | ab   | [Ins ab]               | [Del, Ins c] |
 *   | redo      | abc  | [Ins ab, Ins c]        | [Del]        |
 *
 * Time complexity: run/undo/redo O(size of the change) - not of the document
 *   (string slicing in JS copies, but the stored history is tiny).
 * Space complexity: O(total size of changes) instead of O(k * L).
 *
 * WHY it works: every command is reversible and commands are undone in
 * reverse order (LIFO), so each undo sees exactly the state its execute()
 * left behind.
 */
class InsertCommand {
  constructor(text) {
    this.text = text;
  }
  execute(doc) {
    doc.text += this.text;
  }
  undo(doc) {
    doc.text = doc.text.slice(0, doc.text.length - this.text.length);
  }
}

class DeleteCommand {
  constructor(n) {
    this.n = n;
    this.removed = '';
  }
  execute(doc) {
    const count = Math.min(this.n, doc.text.length); // can't delete more than exists
    this.removed = doc.text.slice(doc.text.length - count);
    doc.text = doc.text.slice(0, doc.text.length - count);
  }
  undo(doc) {
    doc.text += this.removed;
  }
}

class CommandEditor {
  constructor(limit = Infinity) {
    this.doc = { text: '' };
    this.undoStack = [];
    this.redoStack = [];
    this.limit = limit;
  }
  run(command) {
    command.execute(this.doc);
    this.undoStack.push(command);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack.length = 0; // new branch of history: forget the redo future
  }
  type(str) {
    this.run(new InsertCommand(str));
  }
  deleteChars(n) {
    this.run(new DeleteCommand(n));
  }
  undo() {
    const cmd = this.undoStack.pop();
    if (!cmd) return;
    cmd.undo(this.doc);
    this.redoStack.push(cmd);
  }
  redo() {
    const cmd = this.redoStack.pop();
    if (!cmd) return;
    cmd.execute(this.doc);
    this.undoStack.push(cmd);
  }
  canUndo() {
    return this.undoStack.length > 0;
  }
  canRedo() {
    return this.redoStack.length > 0;
  }
  getText() {
    return this.doc.text;
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Generic history hook shape (React/Redux style): { past, present, future }.
 *    set(v): past.push(present); present = v; future = [].
 *    undo: future.unshift(present); present = past.pop().
 *    Pros: framework-agnostic, works with any immutable state (objects too).
 *    Cons: snapshots (but with immutable data + structural sharing, a snapshot
 *    is cheap - only changed branches are new objects).
 *    Note: future uses unshift here for readability (O(n)); push/pop on an
 *    array where the END is "next" is the O(1) version used below.
 *
 * B) Single array + pointer: history = [s0, s1, s2], index = current.
 *    undo: index--. redo: index++. new change: history.length = index + 1,
 *    then push. Pros: very small code. Cons: still snapshots.
 *
 * C) Grouping/debouncing: merge consecutive InsertCommands typed within e.g.
 *    500ms into one undo step (that's what real editors do).
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Explain the two-stack idea first, code the Command pattern version for a
 *   text editor, and mention the {past, present, future} shape for React.
 */
function createHistory(initial) {
  const past = [];
  let present = initial;
  const future = []; // end of the array = the next state to redo
  return {
    set(value) {
      past.push(present);
      present = value;
      future.length = 0;
    },
    undo() {
      if (!past.length) return present;
      future.push(present);
      present = past.pop();
      return present;
    },
    redo() {
      if (!future.length) return present;
      past.push(present);
      present = future.pop();
      return present;
    },
    get value() {
      return present;
    },
  };
}

class PointerHistory {
  constructor(initial) {
    this.states = [initial];
    this.index = 0;
  }
  set(value) {
    this.states.length = this.index + 1; // drop the redo branch
    this.states.push(value);
    this.index++;
  }
  undo() {
    if (this.index > 0) this.index--;
    return this.states[this.index];
  }
  redo() {
    if (this.index < this.states.length - 1) this.index++;
    return this.states[this.index];
  }
  get value() {
    return this.states[this.index];
  }
}

// Browser-only demo: wires Ctrl+Z / Ctrl+Y to a <textarea>.
// Paste into the browser console / an HTML page to see the DOM part.
function attachUndoRedoToTextarea(textarea) {
  const history = createHistory(textarea.value);
  let timer = null;
  textarea.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => history.set(textarea.value), 300); // group typing
  });
  textarea.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key === 'z') {
      e.preventDefault();
      textarea.value = history.undo();
    } else if (mod && e.key === 'y') {
      e.preventDefault();
      textarea.value = history.redo();
    }
  });
}
if (typeof document !== 'undefined') {
  const ta = document.createElement('textarea');
  document.body.appendChild(ta);
  attachUndoRedoToTextarea(ta);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why clear redo on a new change?" -> the redo future was based on a
 *    state that no longer exists; replaying it could corrupt the document.
 * 2. "Limit memory to the last N steps?" -> drop the oldest from the bottom
 *    of undoStack (shift, or a ring buffer for O(1)).
 * 3. "Group keystrokes into words?" -> debounce, or merge with the previous
 *    InsertCommand if it happened < X ms ago and has no whitespace.
 * 4. "Insert/delete at a cursor position?" -> commands store position too:
 *    Insert(pos, text) undo = delete(pos, text.length).
 * 5. "Browser back/forward?" -> exactly two stacks: back stack and forward
 *    stack; visiting a new page clears forward.
 * 6. "Collaborative editing (Google Docs)?" -> plain stacks are not enough;
 *    need Operational Transform or CRDTs so undo only reverts YOUR ops.
 * 7. "How would you do this in React?" -> useReducer with { past, present,
 *    future } and actions SET / UNDO / REDO.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Not clearing the redo stack after a new change.
 * 2. Undo without pushing the current state to redo -> redo has nothing.
 * 3. Storing references to a MUTABLE object as snapshots:
 *       undoStack.push(state); state.items.push(x);  // snapshot changed too!
 *    Copy or use immutable updates.
 * 4. DeleteCommand not remembering what it removed -> undo can't restore it.
 * 5. Deleting more characters than exist and then "restoring" n chars that
 *    were never there -> remember the actual removed text, not just n.
 * 6. undo() on an empty stack throwing (`stack.pop().undo()` on undefined).
 */

// ==========================================================================
// 7. RUN & TEST   (node 08-implement-undo-redo.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

function scenario(EditorClass) {
  const e = new EditorClass();
  const log = [];
  e.undo(); // no-op on empty
  e.type('Hello');
  e.type(' World');
  log.push(e.getText());
  e.undo();
  log.push(e.getText());
  e.redo();
  log.push(e.getText());
  e.deleteChars(6);
  log.push(e.getText());
  e.undo();
  log.push(e.getText());
  e.undo();
  e.type('!');
  log.push(e.getText());
  log.push(e.canRedo());
  e.redo(); // must do nothing
  log.push(e.getText());
  e.deleteChars(100); // more than exists
  log.push(e.getText());
  e.undo();
  log.push(e.getText());
  return log;
}

const expectedLog = ['Hello World', 'Hello', 'Hello World', 'Hello', 'Hello World', 'Hello!', false, 'Hello!', '', 'Hello!'];
check('SnapshotEditor scenario', scenario(SnapshotEditor), expectedLog);
check('CommandEditor scenario', scenario(CommandEditor), expectedLog);

const limited = new CommandEditor(2);
limited.type('a');
limited.type('b');
limited.type('c');
limited.undo();
limited.undo();
limited.undo(); // only 2 steps kept -> third undo does nothing
check('CommandEditor history limit 2', limited.getText(), 'a');

const h = createHistory(0);
h.set(1);
h.set(2);
check('createHistory undo/undo/redo', [h.undo(), h.undo(), h.undo(), h.redo()], [1, 0, 0, 1]);
h.set(5);
check('createHistory new set clears future', [h.redo(), h.value], [5, 5]);

const p = new PointerHistory('a');
p.set('b');
p.set('c');
p.undo();
p.set('d');
check('PointerHistory branch drop', [p.value, p.redo(), p.undo(), p.undo()], ['d', 'd', 'b', 'a']);
