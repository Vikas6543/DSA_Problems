/**
 * ==========================================================================
 * Performance | Q02: State colocation — moving state down and lifting content up
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A page has a text input and, next to it, a slow component (a big chart,
 *    simulated here with a busy loop). Typing feels laggy: each keystroke
 *    waits for the slow component to render. Fix it WITHOUT memo, useMemo or
 *    useCallback.
 *
 *    Two variants:
 *      a) The slow part doesn't need the input's state at all.
 *      b) A WRAPPER around the slow part needs the state (e.g. its background
 *         colour comes from a colour picker), so it can't simply move away.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: when state changes, React re-renders the
 *      component that OWNS the state and everything it RENDERS (its JSX).
 *      So the cost of a keystroke = the size of the subtree under the state
 *      owner. Make that subtree small.
 *    - Ask the interviewer: who reads this state? Can I change the component
 *      structure? Is memo allowed? (They're testing if you know a fix without it.)
 *    - Expected output: typing is instant; slow component's commit counter
 *      stays still while typing.
 *    - Solution path:
 *        (a) MOVE STATE DOWN: extract the input + its state into <SearchForm/>.
 *            The parent no longer re-renders on keystrokes.
 *        (b) LIFT CONTENT UP: the component with state takes `children`; the
 *            PARENT creates <SlowChart/> and passes it in. When the state owner
 *            re-renders, `children` is the same element object from the
 *            parent's last render, so React skips it.
 *    - Edge cases: StrictMode doubles the slow render in dev; if the slow part
 *      really needs the value, use useDeferredValue or memo instead (Approach 3).
 *    - This is "the first thing to try" before memo
 *      (memo version: src/03-hooks/05-usecallback-and-react-memo.jsx).
 */
import { memo, useDeferredValue, useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'State colocation — moving state down and lifting content up',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

// Simulates an expensive render (~ms of CPU). Kept small so tests stay fast;
// in the browser StrictMode runs it twice per render, which is noticeable.
function burn(ms) {
  const start = performance.now();
  while (performance.now() - start < ms) {
    /* busy wait */
  }
}

function useCommitCount() {
  const count = useRef(0);
  const el = useRef(null);
  useEffect(() => {
    count.current += 1;
    if (el.current) el.current.textContent = String(count.current);
  });
  return el;
}

export function SlowChart({ ms = 40 }) {
  burn(ms);
  const el = useCommitCount();
  return (
    <div style={{ padding: 8, border: '1px solid #ccc', marginTop: 8 }}>
      📈 SlowChart ({ms}ms render) — commits: <span ref={el}>0</span>
    </div>
  );
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE: state lives too high
// ==========================================================================
/*
 * Logic: the page owns `text` and `color` and renders everything inline.
 *
 * Why it's slow: every keystroke -> setText -> NaivePage re-renders -> its JSX
 * includes <SlowChart/> -> SlowChart re-renders (40ms, 80ms in StrictMode) ->
 * the input can't update until that finishes. Typing "hello" = 5 slow renders.
 *
 * Dry run:
 *   render 1: text=""     -> SlowChart renders (commit 1)
 *   type "h"  -> render 2: text="h" -> SlowChart renders again (commit 2)
 *   type "e"  -> render 3: text="he" -> SlowChart (commit 3)  ... laggy
 *
 * Renders per keystroke: whole page incl. SlowChart -> O(page) per key.
 */
export function NaivePage() {
  const [text, setText] = useState('');
  const [color, setColor] = useState('#ffffff');
  return (
    <div>
      <input aria-label="naive search" value={text} onChange={(e) => setText(e.target.value)} />
      <p>You typed: {text}</p>
      <label>
        Colour <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
      </label>
      <div style={{ background: color, padding: 4 }}>
        <SlowChart />
      </div>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — FIXED: move state down + lift content up (no memo)
// ==========================================================================
/*
 * (a) Move state down
 *   Only the input and "You typed" read `text`, so they move into
 *   <SearchForm/> together with the state. Page no longer owns `text`.
 *   Keystroke -> only SearchForm re-renders. SlowChart isn't in its subtree.
 *
 * (b) Lift content up (children as a prop)
 *   `color` is needed by the wrapper <div style={{background: color}}> that
 *   SURROUNDS SlowChart, so we can't move SlowChart out of the state owner.
 *   Instead: <ColorBox> owns `color` and renders {children}. The Page writes
 *   <ColorBox><SlowChart/></ColorBox>.
 *   When ColorBox's state changes, ColorBox re-renders, but `children` is the
 *   element object the Page created on ITS last render — same reference — so
 *   React bails out of SlowChart. The Page itself didn't re-render.
 *
 * Dry run:
 *   render 1: Page, SearchForm, ColorBox, SlowChart (commit 1)
 *   type "h"      -> SearchForm re-renders only. SlowChart commits: 1
 *   pick a colour -> ColorBox re-renders; children same ref -> SlowChart skip.
 *
 * Renders per keystroke: O(SearchForm). Zero memo APIs used.
 */
export function SearchForm() {
  const [text, setText] = useState('');
  return (
    <div>
      <input aria-label="colocated search" value={text} onChange={(e) => setText(e.target.value)} />
      <p>You typed: {text}</p>
    </div>
  );
}

export function ColorBox({ children }) {
  const [color, setColor] = useState('#ffffff');
  return (
    <div>
      <label>
        Colour <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
      </label>
      <div style={{ background: color, padding: 4 }}>{children}</div>
    </div>
  );
}

export function ColocatedPage() {
  return (
    <div>
      <SearchForm />
      <ColorBox>
        <SlowChart />
      </ColorBox>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) memo(SlowChart): works when SlowChart's props are stable. More fragile
 *    (an inline prop breaks it) but needed when you can't restructure.
 *
 * B) useDeferredValue — when the slow part DOES need the typed value
 *    (e.g. a filtered chart). The input uses `text`; the slow part gets
 *    `deferred`, which React updates in a lower-priority, interruptible render.
 *    Must be combined with memo on the slow child, otherwise the urgent render
 *    still re-renders it. Demo: <DeferredPage/>.
 *
 * C) Uncontrolled input (ref / form action) — no state per keystroke at all;
 *    fine for forms you only read on submit.
 *
 * D) React Compiler auto-memoizes JSX, so the naive page becomes fast too —
 *    but colocation is still better design (less state in the wrong place).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Say: "Before memo, I check
 * where the state lives. Move it down to who uses it, or pass the expensive
 * part as children so it's created by a component that doesn't re-render."
 */
const MemoSlowList = memo(function MemoSlowList({ query }) {
  burn(20);
  const items = ['react', 'redux', 'router', 'query', 'vite'].filter((w) => w.includes(query));
  return <p>Matches: {items.join(', ') || '—'}</p>;
});

export function DeferredPage() {
  const [text, setText] = useState('');
  const deferred = useDeferredValue(text);
  return (
    <div>
      <input aria-label="deferred search" value={text} onChange={(e) => setText(e.target.value)} />
      <div style={{ opacity: text !== deferred ? 0.5 : 1 }}>
        <MemoSlowList query={deferred} />
      </div>
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why doesn't `children` re-render when ColorBox's state changes?"
 *    -> Elements are plain objects created by whoever writes the JSX. The Page
 *       didn't re-render, so props.children is the same object; React sees an
 *       identical element and bails out.
 * 2. "So does a child always re-render when its parent re-renders?" -> Only if
 *    the parent CREATES that child element in its render. Elements received as
 *    props are not re-created.
 * 3. "What if SearchForm's value is needed by a sibling later?" -> Lift it to
 *    their closest common parent — and only that far. Colocation = as low as
 *    possible, as high as necessary.
 * 4. "Is this the same as 'composition over context'?" -> Related: passing
 *    elements down as children/slots also avoids prop drilling.
 * 5. "useDeferredValue vs debounce?" -> Deferred has no fixed delay and is
 *    about rendering priority; debounce reduces work/requests
 *    (src/04-custom-hooks/03-use-debounce.jsx).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Keeping all form state in the page component "to be safe".
 * 2. Putting fast-changing UI state (input text, hover, scroll) in global
 *    context/store -> the whole app re-renders per keystroke.
 * 3. Reaching for memo/useCallback everywhere instead of restructuring.
 * 4. Thinking `children` is re-rendered "because it's inside" the component —
 *    ownership (who creates the element) matters, not nesting.
 * 5. useDeferredValue without memo on the slow child -> no improvement.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, open this question in the gallery, type fast on both sides.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: state too high (laggy)</h3>
        <NaivePage />
      </section>
      <section>
        <h3>Approach 2: move state down + children</h3>
        <ColocatedPage />
        <h4>Alternative: useDeferredValue + memo</h4>
        <DeferredPage />
      </section>
    </div>
  );
}
