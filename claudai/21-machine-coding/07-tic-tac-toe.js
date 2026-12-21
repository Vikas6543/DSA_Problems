/**
 * ==========================================================================
 * Machine Coding | Q07: Tic-Tac-Toe (n x n, winner, draw, reset, undo)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build Tic-Tac-Toe for an n x n board (default 3). Players X and O take
 *    turns clicking empty cells. A player wins with a full row, column or
 *    one of the two diagonals. Board full with no winner = draw. Show
 *    status ("X's turn" / "O wins" / "Draw"), highlight the winning line,
 *    Reset, and (optional) Undo.
 *
 *    Board = flat array of length n*n, index = row * n + col.
 *      3x3, moves X0 O3 X1 O4 X2        -> X wins, line [0,1,2]
 *      3x3, X4 O0 X2 O6 X3 O5 X1 O7 X8  -> draw (full, no line)
 *      clicking a filled cell / after game over -> ignored
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - REQUIREMENTS CLARIFICATION:
 *        * Board size fixed at 3 or configurable n? Win length = n, or
 *          "k in a row" (Gomoku style) on a bigger board?
 *        * Who starts? Alternate starter on reset? Score board?
 *        * Undo / time-travel history? Play vs computer?
 *    - COMPONENT / STATE DESIGN:
 *        state = { n, board: (null|'X'|'O')[n*n], history: board[], winner, line }
 *        DERIVED: currentPlayer (from count of moves / history length),
 *                 isDraw (board full && !winner), status text.
 *        actions: MOVE(index), UNDO, RESET(n?)
 *    - Thinking about a solution: simplest = after every move, scan ALL rows,
 *      columns and diagonals (Approach 1, O(n²)). Better = only the lines
 *      THROUGH the last move can have become winning -> check row, col and
 *      (maybe) 2 diagonals = O(n) (Approach 2). Even better for huge n:
 *      O(1) per move with counters (Approach 3).
 *    - Edge cases: click on filled cell, click after win, win on the LAST
 *      cell (it's a win, not a draw!), n = 1, undo after win (game resumes),
 *      invalid index.
 *
 *    Paste into the browser console / an HTML page to see the DOM part.
 *
 *    MINIMAL HTML:
 *    <style>#ttt-board{display:grid;gap:4px;width:max-content}
 *      #ttt-board button{width:60px;height:60px;font-size:28px} .win{background:#cfc}</style>
 *    <p id="ttt-status" aria-live="polite"></p>
 *    <div id="ttt-board" role="grid" aria-label="Tic-tac-toe board"></div>
 *    <button id="ttt-undo">Undo</button> <button id="ttt-reset">Reset</button>
 *    <script src="07-tic-tac-toe.js"></script>
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (scan every line after each move)
// ==========================================================================
/*
 * Logic: build the list of all 2n+2 lines (n rows, n cols, 2 diagonals),
 * each a list of n indices. A line wins if its first cell is non-null and
 * every cell equals it.
 *
 * Dry run (3x3, board X X X / O O . / . . .):
 *   | line       | cells       | win? |
 *   | row0 0,1,2 | X X X       | YES -> { winner: 'X', line: [0,1,2] } |
 *
 * Time: O(n²) per check (2n+2 lines x n cells). For 3x3 = 24 reads — fine.
 * Space: O(n²) for the lines list (can be cached per n).
 */
function getAllLines(n) {
  const lines = [];
  for (let r = 0; r < n; r++) lines.push(Array.from({ length: n }, (_, c) => r * n + c));
  for (let c = 0; c < n; c++) lines.push(Array.from({ length: n }, (_, r) => r * n + c));
  lines.push(Array.from({ length: n }, (_, i) => i * n + i));
  lines.push(Array.from({ length: n }, (_, i) => i * n + (n - 1 - i)));
  return lines;
}

function getWinnerBrute(board, n) {
  for (const line of getAllLines(n)) {
    const first = board[line[0]];
    if (first && line.every((i) => board[i] === first)) return { winner: first, line };
  }
  return null;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (check only lines through the last move + reducer)
// ==========================================================================
/*
 * Why better: a move at (r, c) can only complete row r, column c, the main
 * diagonal (if r === c) or the anti-diagonal (if r + c === n - 1). So check
 * at most 4 lines of n cells -> O(n) instead of O(n²).
 *
 * Reducer:
 *   MOVE  -> ignore if game over / cell filled / bad index; else push the
 *            current board to history, place the mark, check win.
 *   UNDO  -> pop history; recompute winner (null — the previous state was
 *            not over, since no moves happen after a win).
 *   RESET -> fresh state (optionally new n).
 * currentPlayer is DERIVED: X if history length is even.
 *
 * Dry run (3x3):
 *   | action  | player | board       | result                   |
 *   | MOVE 0  | X      | X........   |                          |
 *   | MOVE 3  | O      | X..O.....   |                          |
 *   | MOVE 1  | X      | XX.O.....   |                          |
 *   | MOVE 4  | O      | XX.OO....   |                          |
 *   | MOVE 2  | X      | XXXOO....   | row 0 -> X wins [0,1,2]  |
 *   | MOVE 5  |        | ignored (game over)                    |
 *
 * Time: MOVE O(n) win check + O(n²) board copy (immutability). Space:
 * O(m * n²) for history of m moves (fine for small boards; store just
 * move indices to make it O(m)).
 */
function checkWinAt(board, n, index) {
  const player = board[index];
  if (!player) return null;
  const r = Math.floor(index / n);
  const c = index % n;
  const candidates = [
    Array.from({ length: n }, (_, i) => r * n + i), // row
    Array.from({ length: n }, (_, i) => i * n + c), // column
  ];
  if (r === c) candidates.push(Array.from({ length: n }, (_, i) => i * n + i));
  if (r + c === n - 1) candidates.push(Array.from({ length: n }, (_, i) => i * n + (n - 1 - i)));
  for (const line of candidates) if (line.every((i) => board[i] === player)) return { winner: player, line };
  return null;
}

const createGame = (n = 3) => ({ n, board: Array(n * n).fill(null), history: [], winner: null, line: null });
const currentPlayer = (s) => (s.history.length % 2 === 0 ? 'X' : 'O');
const isDraw = (s) => !s.winner && s.board.every(Boolean);
const statusText = (s) => (s.winner ? `${s.winner} wins!` : isDraw(s) ? 'Draw!' : `${currentPlayer(s)}'s turn`);

function gameReducer(state, action) {
  switch (action.type) {
    case 'MOVE': {
      const i = action.index;
      if (state.winner || !Number.isInteger(i) || i < 0 || i >= state.board.length || state.board[i]) return state;
      const board = state.board.slice();
      board[i] = currentPlayer(state);
      const win = checkWinAt(board, state.n, i);
      return { ...state, board, history: [...state.history, state.board], winner: win ? win.winner : null, line: win ? win.line : null };
    }
    case 'UNDO': {
      if (!state.history.length) return state;
      const history = state.history.slice(0, -1);
      return { ...state, board: state.history[state.history.length - 1], history, winner: null, line: null };
    }
    case 'RESET':
      return createGame(action.n ?? state.n);
    default:
      return state;
  }
}

function renderBoard(s) {
  const over = Boolean(s.winner) || isDraw(s);
  return s.board.map((cell, i) => {
    const r = Math.floor(i / s.n) + 1;
    const c = (i % s.n) + 1;
    const win = s.line && s.line.includes(i);
    return `<button type="button" data-index="${i}" class="${win ? 'win' : ''}"` +
      ` aria-label="Row ${r}, column ${c}, ${cell || 'empty'}"${cell || over ? ' disabled' : ''}>${cell || ''}</button>`;
  }).join('');
}

function mountTicTacToe(boardEl, statusEl, undoBtn, resetBtn, n = 3) {
  let state = createGame(n);
  const paint = () => {
    boardEl.style.gridTemplateColumns = `repeat(${state.n}, 60px)`;
    boardEl.innerHTML = renderBoard(state);
    statusEl.textContent = statusText(state);
    undoBtn.disabled = state.history.length === 0;
  };
  const dispatch = (action) => { const next = gameReducer(state, action); if (next !== state) { state = next; paint(); } };
  boardEl.addEventListener('click', (e) => { // one delegated listener for all cells
    const btn = e.target.closest('button[data-index]');
    if (btn) dispatch({ type: 'MOVE', index: Number(btn.dataset.index) });
  });
  undoBtn.addEventListener('click', () => dispatch({ type: 'UNDO' }));
  resetBtn.addEventListener('click', () => dispatch({ type: 'RESET' }));
  paint();
}

if (typeof document !== 'undefined' && document.getElementById('ttt-board')) {
  mountTicTacToe(document.getElementById('ttt-board'), document.getElementById('ttt-status'),
    document.getElementById('ttt-undo'), document.getElementById('ttt-reset'));
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) O(1) per move with counters (classic LeetCode 348 "Design Tic-Tac-Toe"):
 *    rows[n], cols[n], diag, anti. X adds +1, O adds -1. If any counter
 *    reaches +n or -n, that player owns the whole line. No board scan at
 *    all. Pros: O(1) time per move, O(n) space. Cons: doesn't tell you WHICH
 *    cells (easy to rebuild from r/c) and undo means subtracting again.
 *
 * B) "k in a row" on a big board (Gomoku, Connect-Four style): from the last
 *    move walk in 4 directions (→, ↓, ↘, ↙), counting same-player cells both
 *    forward and backward. Win if count >= k. O(k) per move.
 *
 * C) Hardcoded 8 winning lines for 3x3 only -> fine for a quick start, but
 *    say "I'll generalise to n" before the interviewer asks.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (reducer + O(n) check).
 * Mention the counters trick if they ask "can you make the win check O(1)?".
 */
function createFastWinTracker(n) {
  const rows = Array(n).fill(0);
  const cols = Array(n).fill(0);
  let diag = 0;
  let anti = 0;
  return function move(r, c, player) { // returns winner or null
    const d = player === 'X' ? 1 : -1;
    rows[r] += d; cols[c] += d;
    if (r === c) diag += d;
    if (r + c === n - 1) anti += d;
    return [rows[r], cols[c], diag, anti].some((v) => Math.abs(v) === n) ? player : null;
  };
}

function checkKInRow(board, n, index, k) {
  const player = board[index];
  if (!player) return false;
  const r0 = Math.floor(index / n);
  const c0 = index % n;
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  const countDir = (dr, dc) => {
    let count = 0;
    let r = r0 + dr, c = c0 + dc;
    while (r >= 0 && r < n && c >= 0 && c < n && board[r * n + c] === player) { count++; r += dr; c += dc; }
    return count;
  };
  return dirs.some(([dr, dc]) => 1 + countDir(dr, dc) + countDir(-dr, -dc) >= k);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS  (+ accessibility & performance notes)
// ==========================================================================
/*
 * EXTENSIONS INTERVIEWERS ASK FOR:
 * 1. Time travel ("go to move 3") -> history list of boards; jump = slice.
 * 2. Scoreboard across games -> separate state { X: 0, O: 0, draws: 0 }.
 * 3. Computer opponent -> win if possible, else block, else center, else
 *    corner; or full minimax for 3x3 (9! states max, fine).
 * 4. Configurable n and k -> RESET { n }, checkKInRow.
 * 5. Persist game in localStorage -> board + history are plain JSON.
 * 6. Online multiplayer -> server is the source of truth; client sends MOVE,
 *    validates optimistic updates.
 *
 * ACCESSIBILITY: cells are real <button>s (keyboard + focus for free),
 * aria-label "Row 2, column 3, X", disabled when filled / game over, status
 * in an aria-live region. For a proper grid: role="grid" + arrow-key
 * navigation with roving tabindex (only one cell has tabindex=0).
 * PERFORMANCE: one delegated click listener; win check O(n) (or O(1));
 * for big boards patch only the clicked cell instead of re-rendering all.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Checking draw BEFORE win -> the last move that wins is reported as draw.
 * 2. Not blocking moves after a win -> players keep playing.
 * 3. Storing currentPlayer separately AND toggling it -> gets out of sync
 *    with undo. Derive it from the move count.
 * 4. Hardcoding the 8 lines when the interviewer said n x n.
 * 5. `if (board[a] === board[b] && board[b] === board[c])` without checking
 *    board[a] is non-null -> three empty cells "win".
 * 6. Mutating the board array (board[i] = 'X') -> history/undo breaks
 *    because every history entry is the same array.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}
const play = (moves, n = 3) => moves.reduce((s, index) => gameReducer(s, { type: 'MOVE', index }), createGame(n));
const parse = (str) => [...str].map((ch) => (ch === '.' ? null : ch));

// Approach 1
check('getAllLines(3) has 8 lines', getAllLines(3).length, 8);
check('Brute: row win', getWinnerBrute(parse('XXXOO....'), 3), { winner: 'X', line: [0, 1, 2] });
check('Brute: anti-diagonal', getWinnerBrute(parse('XXOXO.O..'), 3), { winner: 'O', line: [2, 4, 6] });
check('Brute: empty board no winner', getWinnerBrute(parse('.........'), 3), null);

// Approach 2
{
  const s = play([0, 3, 1, 4, 2]);
  check('X wins row 0', [s.winner, s.line, statusText(s)], ['X', [0, 1, 2], 'X wins!']);
  check('move after win ignored', gameReducer(s, { type: 'MOVE', index: 5 }) === s, true);
}
{
  const s = play([4, 0, 2, 6, 3, 5, 1, 7, 8]);
  check('draw', [s.winner, isDraw(s), statusText(s)], [null, true, 'Draw!']);
}
{
  const s = play([0, 1, 3, 2, 4, 5, 7, 6, 8]); // X wins on the last free cell (diagonal 0,4,8)
  check('win on last cell is a win, not a draw', [s.winner, isDraw(s)], ['X', false]);
}
{
  const s = play([0, 0, 99, -1, 1.5]);
  check('filled / invalid cells ignored', [s.history.length, currentPlayer(s)], [1, 'O']);
}
{
  let s = play([0, 3, 1, 4, 2]);
  s = gameReducer(s, { type: 'UNDO' });
  check('undo after win resumes game', [s.winner, s.board[2], currentPlayer(s)], [null, null, 'X']);
  s = gameReducer(gameReducer(gameReducer(s, { type: 'UNDO' }), { type: 'UNDO' }), { type: 'UNDO' });
  s = gameReducer(gameReducer(s, { type: 'UNDO' }), { type: 'UNDO' }); // extra undo is a no-op
  check('undo all the way back', s.board.every((c) => c === null), true);
}
{
  const s = play([0, 1, 5, 2, 10, 3, 15], 4); // X: main diagonal on 4x4 (O has 1,2,3 — not a line)
  check('4x4 main diagonal win', [s.winner, s.line], ['X', [0, 5, 10, 15]]);
  const one = play([0], 1);
  check('n = 1: first move wins', one.winner, 'X');
  check('RESET with new size', gameReducer(one, { type: 'RESET', n: 5 }).board.length, 25);
}
{
  const board = parse('XO.......');
  const before = board.slice();
  checkWinAt(board, 3, 0);
  check('checkWinAt does not mutate', board, before);
  const html = renderBoard(play([0, 3, 1, 4, 2]));
  check('render: winning cells marked, all disabled after win', [(html.match(/class="win"/g) || []).length, (html.match(/disabled/g) || []).length], [3, 9]);
  check('render: aria-label', renderBoard(createGame(3)).includes('aria-label="Row 1, column 1, empty"'), true);
}
{ // checkWinAt agrees with brute force on every reachable final position of random games
  let agree = true;
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let g = 0; g < 200; g++) {
    let s = createGame(3);
    while (!s.winner && !isDraw(s)) {
      const free = s.board.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
      s = gameReducer(s, { type: 'MOVE', index: free[Math.floor(rand() * free.length)] });
    }
    const brute = getWinnerBrute(s.board, 3);
    if ((brute ? brute.winner : null) !== s.winner) agree = false;
  }
  check('optimized winner === brute winner on 200 random games', agree, true);
}

// Approach 3
{
  const move = createFastWinTracker(3);
  const results = [move(0, 0, 'X'), move(1, 0, 'O'), move(0, 1, 'X'), move(1, 1, 'O'), move(0, 2, 'X')];
  check('O(1) counters: X wins on 5th move', results, [null, null, null, null, 'X']);
  const n = 6;
  const b = Array(n * n).fill(null);
  [7, 14, 21, 28].forEach((i) => { b[i] = 'O'; }); // diagonal ↘ of 4 on 6x6
  check('k-in-row: 4 on a diagonal (k=4)', checkKInRow(b, n, 14, 4), true);
  check('k-in-row: not 5 (k=5)', checkKInRow(b, n, 14, 5), false);
}
