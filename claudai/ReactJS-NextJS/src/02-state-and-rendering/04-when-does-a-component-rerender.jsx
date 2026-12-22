/**
 * ==========================================================================
 * State and Rendering | Q04: When does a component re-render?
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    "List every reason a React component re-renders." Then prove it: build a
 *    small lab with on-screen render counters that shows
 *      a) a state change re-renders the component that owns the state,
 *      b) a parent re-render re-renders ALL its children, even ones with no props,
 *      c) a context change re-renders the consumers, even inside React.memo,
 *      d) "props changing" on its own does NOTHING — mutating an object that
 *         was passed as a prop does not re-render anyone.
 *
 *    Expected results (render counters, starting at 1):
 *      click "Parent state +1" -> Parent 2, PlainChild 2, MemoChild 1, ThemeReader 1
 *      click "Toggle theme"    -> Parent 3, PlainChild 3, MemoChild 1, ThemeReader 2
 *      click "Mutate prop object (no setState)" -> every counter unchanged
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the common wrong answer is "a component
 *      re-renders when its props or state change". The precise answer:
 *        There are exactly THREE triggers:
 *          1. its own state changes (useState / useReducer setter with a new value),
 *          2. its parent re-renders (by default, every child re-renders),
 *          3. a context it reads (useContext / use) gets a new value.
 *        (+ a store it subscribes to via useSyncExternalStore — that is the
 *        same mechanism as #1 under the hood.)
 *      Props are just the arguments of the call. New props only ever arrive
 *      BECAUSE the parent re-rendered (#2). React.memo is the opt-out of #2:
 *      it skips the child when every prop is Object.is-equal to last time.
 *    - Ask the interviewer: "Do you mean render (calling the function) or the
 *      DOM actually changing?" A render can produce zero DOM changes.
 *    - Expected output: counters on screen + a clear verbal rule.
 *    - Solution path: a useRenderCount() hook (a ref incremented in the body),
 *      a parent with state + a context provider, and four kinds of children.
 *    - Edge cases: setting the SAME value bails out (Object.is); StrictMode
 *      calls the component body twice in development (the counters show
 *      double in the gallery, exact counts in tests/production); a memo child
 *      with an inline object/function prop still re-renders (new reference).
 */
import { Profiler, createContext, memo, useContext, useRef, useState } from 'react';

export const meta = {
  title: 'When does a component re-render?',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

/**
 * Counts how many times the calling component's body ran.
 * Reading/writing a ref during render is normally discouraged (it is not pure),
 * which is exactly why it is a good DEBUG tool here — never use it for logic.
 * In StrictMode (dev) the body runs twice per render, so numbers grow by 2.
 */
export function useRenderCount() {
  const renders = useRef(0);
  renders.current += 1;
  return renders.current;
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE: "change the data and React will notice"
// ==========================================================================
/*
 * Logic: the mental model many people bring from other frameworks: "if the
 * data a component shows changes, it re-renders". So they:
 *   - mutate a local `let` variable,
 *   - mutate an object stored in a ref, and pass it down as a prop.
 *
 * Why it's wrong: React does not watch your variables or props. Only calling
 * a state setter (or a context/store update) schedules a render. A plain
 * variable is recreated on each render anyway; a mutated object keeps the same
 * reference, so even memo would think nothing changed.
 *
 * Dry run:
 *   click "Increment variable" -> clicks = 1 inside the handler, no render,
 *                                 screen still says 0
 *   click "Mutate prop object" -> box.current.value = 1, no render, child
 *                                 still says 0
 *   (the next REAL render would show the mutated object value 1, but the `let`
 *    variable resets to 0 because the function runs again from the top)
 */
function ShowsProp({ data }) {
  const renders = useRenderCount();
  return (
    <p>
      ShowsProp sees value {data.value} (renders: {renders})
    </p>
  );
}

export function NaiveNoRender() {
  let clicks = 0; // recreated on every render
  const box = useRef({ value: 0 });
  const renders = useRenderCount();

  return (
    <div>
      <p>
        Variable clicks: {clicks} (NaiveNoRender renders: {renders})
      </p>
      <button
        onClick={() => {
          clicks += 1; // changes the variable, schedules nothing
        }}
      >
        Increment variable
      </button>{' '}
      <button
        onClick={() => {
          box.current.value += 1; // "the prop changed" — nobody is told
        }}
      >
        Mutate prop object
      </button>
      <ShowsProp data={box.current} />
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT MODEL: the render lab
// ==========================================================================
/*
 * Logic: one parent (<RenderLab>) owns two pieces of state: `count` and
 * `theme`. It provides `theme` through ThemeContext and renders:
 *   PlainChild        -> no props, not memoized
 *   MemoChild         -> no props, wrapped in memo
 *   MemoThemeReader   -> wrapped in memo, but reads ThemeContext
 *   MutablePropChild  -> receives an object from a ref that we mutate
 *
 * Code explanation:
 *   memo(Component)     -> before rendering, React compares old vs new props
 *                          with Object.is per key. No props => always equal =>
 *                          skipped when the parent re-renders.
 *   useContext(Theme)   -> subscribes this component to the context. When the
 *                          provider's `value` changes (Object.is), React
 *                          re-renders every consumer below it, IGNORING memo.
 *   <ThemeContext value={theme}>  -> React 19 syntax (same as .Provider).
 *
 * Dry run (counters start at 1):
 *   | action                   | Parent | Plain | Memo | ThemeReader | why                                   |
 *   |--------------------------|--------|-------|------|-------------|---------------------------------------|
 *   | click "Parent state +1"  |   2    |   2   |  1   |     1       | state -> parent; parent -> plain child |
 *   | click "Toggle theme"     |   3    |   3   |  1   |     2       | theme is parent state AND context      |
 *   | click "Mutate prop obj"  |   3    |   3   |  1   |     2       | no setter called -> nothing renders    |
 *   | click "Parent state +1"  |   4    |   4   |  1   |     2       | MutablePropChild now SHOWS the mutation|
 *
 * WHY it matters: once you know the three triggers you can answer every
 * "why did this render?" question, and you know the fixes: memo (stops #2),
 * stable props (so memo can work), splitting context (limits #3), and moving
 * state down (limits #1 + #2). Those fixes live in src/06-performance/.
 *
 * Cost: a render is O(size of the subtree that re-renders). The DOM is only
 * touched where the output differs.
 */
export const ThemeContext = createContext('light');

export function PlainChild() {
  const renders = useRenderCount();
  return <p>PlainChild renders: {renders}</p>;
}

export const MemoChild = memo(function MemoChild() {
  const renders = useRenderCount();
  return <p>MemoChild renders: {renders}</p>;
});

export const MemoThemeReader = memo(function MemoThemeReader() {
  const theme = useContext(ThemeContext);
  const renders = useRenderCount();
  return (
    <p>
      ThemeReader renders: {renders} (theme: {theme})
    </p>
  );
});

function MutablePropChild({ data }) {
  return <p>MutablePropChild shows clicks: {data.clicks}</p>;
}

export function RenderLab() {
  const [count, setCount] = useState(0);
  const [theme, setTheme] = useState('light');
  const mutable = useRef({ clicks: 0 });
  const renders = useRenderCount();

  return (
    <ThemeContext value={theme}>
      <p>
        Parent renders: {renders} (count: {count})
      </p>
      <button onClick={() => setCount((c) => c + 1)}>Parent state +1</button>{' '}
      <button onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}>Toggle theme</button>{' '}
      <button onClick={() => setCount((c) => c)}>Set same value</button>{' '}
      <button
        onClick={() => {
          mutable.current.clicks += 1;
        }}
      >
        Mutate prop object (no setState)
      </button>
      <PlainChild />
      <MemoChild />
      <MemoThemeReader />
      <MutablePropChild data={mutable.current} />
    </ThemeContext>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE WAYS TO OBSERVE RENDERS
// ==========================================================================
/*
 * A) <Profiler id onRender> (built into React): calls onRender(id, phase,
 *    actualDuration, ...) after every commit of the wrapped tree. phase is
 *    "mount" | "update" | "nested-update".
 *    + Works in production profiling builds; gives timings.
 *    - Reports per commit of the subtree, not per component.
 *    Implemented below as `ProfiledCounter`.
 *
 * B) React DevTools: Components tab -> settings -> "Highlight updates when
 *    components render"; Profiler tab -> record -> click a bar -> "Why did
 *    this render?" (enable "Record why each component rendered").
 *    + Zero code. - Dev only, manual.
 *
 * C) console.log('render', name) in the body.
 *    + Fastest check. - Doubled by StrictMode; noisy.
 *
 * D) useEffect(() => { commits.current++ }) with no deps counts COMMITS, not
 *    renders (a render that is thrown away in concurrent mode won't count).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: state the three triggers first, then say
 * how you would verify in a real app: "DevTools Profiler with 'why did this
 * render', or a render counter". Mention <Profiler> if asked about metrics.
 */
export function ProfiledCounter({ onRender = () => {} }) {
  const [n, setN] = useState(0);
  return (
    <Profiler id="counter" onRender={(id, phase) => onRender(id, phase)}>
      <button onClick={() => setN((x) => x + 1)}>Profiled +1 ({n})</button>
    </Profiler>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "If props don't change, does the child re-render?" -> Yes, by default,
 *    whenever the parent renders. Only memo/PureComponent/shouldComponentUpdate
 *    skip it.
 * 2. "Does a context change re-render components that don't call useContext?"
 *    -> Not because of the context. Only consumers are scheduled. (If the
 *    provider's owner re-renders, its children render for reason #2.)
 * 3. "Why does my memo child still re-render?" -> A prop is a new reference
 *    each render (inline object/array/function), or it consumes a context that
 *    changed, or it has its own state change. See
 *    src/06-performance/01-identifying-unnecessary-rerenders.jsx.
 * 4. "Does setState with the same value re-render?" -> React compares with
 *    Object.is and bails out. It may call the component one extra time before
 *    bailing out, but it never re-renders the children or commits.
 * 5. "Is a re-render bad?" -> Not by itself. It is a function call; it only
 *    matters when it is slow or very frequent. Measure before memoizing.
 * 6. "How does the children prop affect this?" -> Elements passed as children
 *    are created by the grandparent; if only the middle component's state
 *    changes, the `children` element is the same object and React skips it.
 *    See src/06-performance/02-state-colocation-and-moving-state-down.jsx.
 * 7. "What about the React Compiler?" -> It auto-memoizes components and
 *    values, so trigger #2 is mostly skipped for unchanged props. The triggers
 *    are the same; the compiler just inserts the memo for you.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Saying "re-renders when props change". Props can't change on their own.
 * 2. Mutating state or a prop object and expecting the UI to update:
 *      user.name = 'Bob'; setUser(user);   // same reference -> bail out
 * 3. Thinking memo stops context updates. It doesn't; consumers always update.
 * 4. Wrapping everything in memo without making props stable — the comparison
 *    costs time and still fails on every render.
 * 5. Confusing render with commit/paint: a render can change nothing in the DOM.
 * 6. Using a render counter (ref mutation in render) for app logic. It is impure
 *    and differs between StrictMode/dev and production.
 * 7. Putting a new object in the provider value every render:
 *      <Ctx value={{ user, setUser }}>  -> every consumer re-renders on every
 *    provider render. Memoize it (see src/06-performance/03-splitting-context-for-performance.jsx).
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery. The gallery runs in
// StrictMode, so counters go up by 2 per render; tests show exact numbers.
// Tests: `npm test -- 04-when-does-a-component-rerender`.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: mutate and hope (nothing renders)</h3>
        <NaiveNoRender />
      </section>
      <section>
        <h3>Approach 2: the render lab</h3>
        <RenderLab />
      </section>
      <section>
        <h3>Approach 3A: &lt;Profiler&gt;</h3>
        <ProfiledCounter onRender={(id, phase) => console.log(`[Profiler] ${id} ${phase}`)} />
      </section>
    </div>
  );
}
