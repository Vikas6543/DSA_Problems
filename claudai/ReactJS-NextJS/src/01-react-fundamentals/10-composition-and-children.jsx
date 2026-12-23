/**
 * ==========================================================================
 * React Fundamentals | Q10: Composition and children (slots, composition vs inheritance)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A dashboard page renders: Page -> Layout -> Sidebar -> UserMenu, and
 *    only UserMenu needs `user`. Also build a reusable <Card> that can show
 *    any header, body and footer actions.
 *      a) Show the naive version: `user` is passed through every level (prop
 *         drilling) and Card is configured with lots of flags.
 *      b) Refactor with COMPOSITION: `children` and slot props (`header`,
 *         `footer`), so the page builds the UserMenu itself and passes the
 *         ready element down. No context needed.
 *      c) Explain why React prefers composition over inheritance.
 *
 *    Example:
 *      <Card header={<h4>Plan</h4>} footer={<button>Upgrade</button>}>
 *        Pro plan, 10 seats
 *      </Card>
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: `children` is just a prop. Any prop can hold
 *      JSX ("slots"). A component that renders `{children}` doesn't need to
 *      know what's inside, so the data for the inside never passes through it.
 *    - The "aha" for prop drilling: if the intermediate layers only FORWARD a
 *      prop, lift the element up instead of the data:
 *        <Layout sidebar={<Sidebar menu={<UserMenu user={user} />} />} />
 *      Layout and Sidebar no longer know `user` exists.
 *    - Ask the interviewer: how many levels? Do many distant components need
 *      the value (-> context) or just one (-> composition)?
 *    - Expected output: a Card with slots, a Layout that takes elements, and
 *      a short "composition vs inheritance" explanation.
 *    - Edge cases: optional slots (render nothing if absent), function as
 *      children (render props), children being an array/string/null,
 *      re-render behaviour (elements created by the parent).
 */
import { useState } from 'react';

export const meta = {
  title: 'Composition and children (slots, composition vs inheritance)',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

const box = { border: '1px solid #ccc', borderRadius: 6, padding: 8, margin: '6px 0' };

// ==========================================================================
// 2. APPROACH 1 — NAIVE: prop drilling + a "configurable" Card with flags
// ==========================================================================
/*
 * Logic: Page owns `user`, passes it to Layout, which passes it to Sidebar,
 * which passes it to UserMenu. Card takes title/showFooter/buttonText/
 * onButtonClick props and decides the markup itself.
 *
 * What's wrong:
 *   - Layout and Sidebar take `user` only to forward it. Renaming the prop
 *     or adding `onLogout` means editing every layer.
 *   - Card grows a new flag for every variant (two buttons? an icon in the
 *     title? a link instead of a button?) -> "prop explosion".
 *
 * Dry run (counting who must know about `user`):
 *   Page(user) -> Layout(user) -> Sidebar(user) -> UserMenu(user)
 *   4 components depend on `user`; only 1 uses it.
 *
 * Renders: changing `user` re-renders Page, Layout, Sidebar, UserMenu.
 */
export function FlagCard({ title, body, showFooter, buttonText, onButtonClick }) {
  return (
    <div style={box}>
      <h4>{title}</h4>
      <p>{body}</p>
      {showFooter && (
        <button type="button" onClick={onButtonClick}>
          {buttonText}
        </button>
      )}
    </div>
  );
}

function DrilledUserMenu({ user }) {
  return <p>Signed in as {user.name}</p>;
}
function DrilledSidebar({ user }) {
  return (
    <aside style={box}>
      Sidebar <DrilledUserMenu user={user} />
    </aside>
  );
}
function DrilledLayout({ user, children }) {
  return (
    <div>
      <DrilledSidebar user={user} />
      <main>{children}</main>
    </div>
  );
}

export function DrilledPage({ user }) {
  return (
    <DrilledLayout user={user}>
      <FlagCard title="Plan" body="Pro plan, 10 seats" showFooter buttonText="Upgrade" onButtonClick={() => {}} />
    </DrilledLayout>
  );
}

// ==========================================================================
// 3. APPROACH 2 — COMPOSITION: children + slot props
// ==========================================================================
/*
 * Why it's better:
 *   - Card renders `header`, `children`, `footer` wherever it wants; the
 *     caller decides WHAT they are. New variants need no new props.
 *   - The Page creates <UserMenu user={user} /> itself and hands the
 *     finished element to Layout via a `sidebar` slot. Layout/Sidebar never
 *     see `user` -> no drilling, no context.
 *
 * Code explanation:
 *   Card({ header, footer, children }) -> {header && <header>…} {children} {footer && …}
 *   Layout({ sidebar, children })      -> places the two slots in a grid
 *   Sidebar({ children })              -> a frame; it renders whatever it's given
 *
 * Dry run (who must know about `user` now):
 *   Page(user) builds <UserMenu user={user}/> -> passes as sidebar's child
 *   Layout(sidebar, children) -> Sidebar(children) -> just renders it
 *   2 components touch `user` (Page and UserMenu), down from 4.
 *
 * Re-render note: elements are created by Page, so when Page re-renders
 * they're new objects and Layout re-renders too. But when Layout re-renders
 * on its OWN state (e.g. collapsing the sidebar), the `children` element is
 * the same object as before, so React can skip re-rendering it. That's the
 * "pass children to avoid re-renders" trick (see 02-state-and-rendering/04).
 */
export function Card({ header, footer, children }) {
  return (
    <div style={box}>
      {header && <header>{header}</header>}
      <div>{children}</div>
      {footer && <footer style={{ display: 'flex', gap: 8 }}>{footer}</footer>}
    </div>
  );
}

export function Sidebar({ children }) {
  return <aside style={box}>Sidebar {children}</aside>;
}

export function Layout({ sidebar, children }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: collapsed ? '0 1fr' : '1fr 2fr', gap: 8 }}>
      <div style={{ overflow: 'hidden' }}>{sidebar}</div>
      <main>
        <button type="button" onClick={() => setCollapsed((c) => !c)}>
          {collapsed ? 'Show sidebar' : 'Hide sidebar'}
        </button>
        {children}
      </main>
    </div>
  );
}

export function UserMenu({ user }) {
  return <p>Signed in as {user.name}</p>;
}

export function ComposedPage({ user }) {
  return (
    <Layout
      sidebar={
        <Sidebar>
          <UserMenu user={user} />
        </Sidebar>
      }
    >
      <Card
        header={<h4>Plan</h4>}
        footer={
          <>
            <button type="button">Upgrade</button>
            <a href="#billing">Billing</a>
          </>
        }
      >
        Pro plan, 10 seats
      </Card>
    </Layout>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Inheritance (what React docs explicitly don't recommend):
 *      class FancyButton extends Button { render() { ... super.render() ... } }
 *    - Tight coupling to the parent's internals; you can only inherit from
 *      one class; hooks don't work with it. React has never needed it:
 *      "specialisation" is just composition with fixed props:
 *        const DangerButton = (props) => <Button {...props} color="red" />;
 *
 * B) Context: when MANY components at different depths need the value
 *    (theme, auth, locale). Composition fixes one deep consumer; context
 *    fixes many. Context makes components less reusable (they depend on a
 *    provider), so try composition first (useContext is covered in 03-hooks).
 *
 * C) Render props / function as children: when the slot needs data FROM the
 *    child: <List items={x}>{(item) => <Row item={item} />}</List>.
 *    See 05-advanced-patterns/02.
 *
 * D) Compound components (<Tabs><Tabs.Tab/></Tabs>) for a set of
 *    cooperating pieces with shared implicit state. See 05-advanced-patterns/03.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: lead with Approach 2 — "pass elements,
 * not data". Mention context for widely shared values and that React favours
 * composition over inheritance (specialise by wrapping with fixed props).
 */
export function SpecialisedButton({ children, ...props }) {
  // "Inheritance" done the React way: wrap and fix some props.
  return (
    <button type="button" {...props} style={{ background: 'crimson', color: 'white' }}>
      {children}
    </button>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "What is `children`?" -> A normal prop holding whatever is between the
 *    tags: an element, string, array, function, or undefined.
 * 2. "How do you render something only if children exist?" -> Check
 *    `children != null` (careful: `0` and '' are rendered/falsy edge cases),
 *    or React.Children.count for arrays.
 * 3. "Should I use React.Children.map / cloneElement?" -> Legacy, fragile
 *    (breaks with fragments/wrappers). Prefer explicit props or context.
 * 4. "Composition vs context for prop drilling?" -> Composition when only
 *    the leaf needs the data and middle layers just forward; context when
 *    many components at different depths need it.
 * 5. "Does passing children cause re-renders?" -> The element is created by
 *    the parent; if only the wrapper's state changes, the same children
 *    element is reused and React skips it.
 * 6. "Why no inheritance in React?" -> Composition covers every case with
 *    looser coupling; hooks share logic between function components.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Reaching for context (or Redux) for one deeply nested consumer —
 *    composition is simpler.
 * 2. Boolean-flag APIs (`showFooter`, `hasIcon`, `iconLeft`) instead of slots.
 * 3. Rendering `{count && <Badge/>}` in a slot -> prints "0".
 * 4. Calling a component as a function: {Sidebar({ children })} -> its hooks
 *    belong to the parent; use <Sidebar>…</Sidebar>.
 * 5. Defining components inside another component's body -> new type every
 *    render -> remount and state loss.
 * 6. Using cloneElement to inject props into children instead of an
 *    explicit API.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
export default function Demo() {
  const [name, setName] = useState('Ada');
  const user = { name };
  return (
    <div>
      <label>
        User name <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <section>
          <h3>Approach 1: prop drilling + flag Card</h3>
          <DrilledPage user={user} />
        </section>
        <section>
          <h3>Approach 2: composition (slots + children)</h3>
          <ComposedPage user={user} />
        </section>
      </div>
      <h3>Approach 3: specialise by wrapping, not inheriting</h3>
      <SpecialisedButton>Delete</SpecialisedButton>
    </div>
  );
}
