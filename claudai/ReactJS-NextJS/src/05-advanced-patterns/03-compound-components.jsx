/**
 * ==========================================================================
 * Advanced Patterns | Q03: Compound Components (Tabs and Accordion with context)
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a Tabs component with a compound API:
 *
 *      <Tabs defaultValue="a">
 *        <Tabs.List>
 *          <Tabs.Tab value="a">Account</Tabs.Tab>
 *          <Tabs.Tab value="b">Billing</Tabs.Tab>
 *        </Tabs.List>
 *        <Tabs.Panel value="a">Account settings</Tabs.Panel>
 *        <Tabs.Panel value="b">Billing settings</Tabs.Panel>
 *      </Tabs>
 *
 *    The parent owns the active tab; children read/update it without the user
 *    passing props manually. Children may be wrapped in other elements
 *    (<div>, fragments). Use proper ARIA roles (tablist / tab / tabpanel).
 *    Then build an Accordion with the same idea.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "compound components" = several components
 *      that work together and share IMPLICIT state, like <select> + <option>.
 *      The user composes the markup freely; the parent provides state.
 *    - Ask the interviewer: controlled (value/onChange) or uncontrolled
 *      (defaultValue) or both (see Q04)? Keyboard navigation? Can panels be
 *      anywhere in the tree?
 *    - Expected output: Tabs + Tabs.List/Tab/Panel sharing state via context;
 *      a clear error when Tabs.Tab is used outside Tabs.
 *    - Solution path: createContext -> Tabs holds `active` in state and
 *      provides { active, setActive } -> Tab reads it to set aria-selected and
 *      onClick; Panel renders only if its value matches.
 *    - Edge cases: missing provider, unique ids for aria-controls (useId),
 *      context value identity causing extra renders (useMemo).
 */
import { Children, cloneElement, createContext, useContext, useId, useMemo, useState } from 'react';

export const meta = {
  title: 'Compound Components (Tabs and Accordion with context)',
  difficulty: 'Advanced',
  importance: 'Moderately Asked',
};

// ==========================================================================
// 2. APPROACH 1 — cloneElement on direct children
// ==========================================================================
/*
 * Logic: the parent maps over `children` and injects `isActive` / `onSelect`
 * props with React.cloneElement.
 *
 * What's wrong / limited:
 *   - It only reaches DIRECT children. Wrap a tab in a <div> and cloneElement
 *     injects props into the <div>, not the tab — the tab silently breaks.
 *   - Fragile: relies on children order/type; the React docs list
 *     cloneElement as a legacy API ("uncommon and fragile").
 *
 * Dry run:
 *   <CloneTabs><CloneTab value="a"/><div><CloneTab value="b"/></div></CloneTabs>
 *   render 1: clone(tab a, {active:true}) OK; clone(<div>, {active:false}) -> the
 *   inner tab "b" never receives onSelect -> clicking it does nothing.
 *
 * Time: O(n) children per render.
 */
export function CloneTabs({ defaultValue, children }) {
  const [active, setActive] = useState(defaultValue);
  return (
    <div>
      {Children.map(children, (child) =>
        child ? cloneElement(child, { active, onSelect: setActive }) : child,
      )}
      <p data-testid="clone-active">Active: {active}</p>
    </div>
  );
}

export function CloneTab({ value, active, onSelect, children }) {
  return (
    <button type="button" aria-pressed={active === value} onClick={() => onSelect?.(value)}>
      {children}
    </button>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CONTEXT-BASED COMPOUND COMPONENTS
// ==========================================================================
/*
 * Why it's better: context reaches ANY depth, so users can wrap tabs in
 * layout elements. The parent's state is the single source of truth; children
 * subscribe through a hook that throws a helpful error outside <Tabs>.
 *
 * Code explanation:
 *   TabsContext = createContext(null)      -> null = "no provider" sentinel
 *   useTabs()                               -> reads context, throws if null
 *   Tabs: useState(defaultValue), useId() for stable aria ids, a memoised
 *         context value so consumers re-render only when `active` changes.
 *   Tab:   role="tab", aria-selected, aria-controls -> panel id, onClick
 *   Panel: role="tabpanel", renders children only when active
 *   Tabs.List = TabList ... -> attach as static properties for the dot API.
 *
 * Dry run:
 *   render 1: active="a" -> Tab a aria-selected=true, Panel a visible
 *   click Tab b -> setActive("b") -> Tabs re-renders -> new context value ->
 *   render 2: Tab b selected, Panel a returns null, Panel b visible
 *
 * Renders: one Tabs render + every context consumer per change. Space: O(1).
 */
const TabsContext = createContext(null);

function useTabs(componentName) {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error(`<${componentName}> must be used inside <Tabs>`);
  return ctx;
}

export function Tabs({ defaultValue, children }) {
  const [active, setActive] = useState(defaultValue);
  const baseId = useId();
  const value = useMemo(() => ({ active, setActive, baseId }), [active, baseId]);
  return <TabsContext.Provider value={value}>{children}</TabsContext.Provider>;
}

function TabList({ children, label = 'Tabs' }) {
  return (
    <div role="tablist" aria-label={label}>
      {children}
    </div>
  );
}

function Tab({ value, children }) {
  const { active, setActive, baseId } = useTabs('Tabs.Tab');
  const selected = active === value;
  return (
    <button
      type="button"
      role="tab"
      id={`${baseId}-tab-${value}`}
      aria-selected={selected}
      aria-controls={`${baseId}-panel-${value}`}
      tabIndex={selected ? 0 : -1}
      onClick={() => setActive(value)}
      style={{ fontWeight: selected ? 'bold' : 'normal' }}
    >
      {children}
    </button>
  );
}

function Panel({ value, children }) {
  const { active, baseId } = useTabs('Tabs.Panel');
  if (active !== value) return null;
  return (
    <div role="tabpanel" id={`${baseId}-panel-${value}`} aria-labelledby={`${baseId}-tab-${value}`}>
      {children}
    </div>
  );
}

Tabs.List = TabList;
Tabs.Tab = Tab;
Tabs.Panel = Panel;

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Accordion — same pattern, different state shape: a Set of open items
 *    (or a single id if `multiple` is false). Item provides its own nested
 *    context so Header/Content know which item they belong to.
 *
 * B) Config-object API: <Tabs items={[{ id, label, content }]} />.
 *    + Simple, easy to type, impossible to misuse.
 *    - No flexibility: custom layouts, badges in tabs, panels elsewhere all
 *      require new props ("prop explosion").
 *
 * C) Headless libraries (Radix UI, React Aria, Headless UI, Ark) implement
 *    exactly this pattern plus keyboard navigation and focus management.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: context-based compound components
 * (Approach 2). Mention cloneElement as the old approach and why it breaks with
 * wrappers, and mention arrow-key navigation as the next step.
 */
const AccordionContext = createContext(null);
const AccordionItemContext = createContext(null);

export function Accordion({ multiple = false, children }) {
  const [open, setOpen] = useState(() => new Set());
  const toggle = (id) =>
    setOpen((prev) => {
      const next = new Set(multiple ? prev : []);
      if (prev.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return <AccordionContext.Provider value={{ open, toggle }}>{children}</AccordionContext.Provider>;
}

function AccordionItem({ id, children }) {
  return <AccordionItemContext.Provider value={id}>{children}</AccordionItemContext.Provider>;
}

function AccordionHeader({ children }) {
  const ctx = useContext(AccordionContext);
  const id = useContext(AccordionItemContext);
  if (!ctx || id == null) throw new Error('<Accordion.Header> must be inside <Accordion.Item>');
  return (
    <button type="button" aria-expanded={ctx.open.has(id)} onClick={() => ctx.toggle(id)}>
      {children}
    </button>
  );
}

function AccordionContent({ children }) {
  const { open } = useContext(AccordionContext);
  const id = useContext(AccordionItemContext);
  return open.has(id) ? <div role="region">{children}</div> : null;
}

Accordion.Item = AccordionItem;
Accordion.Header = AccordionHeader;
Accordion.Content = AccordionContent;

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why context instead of cloneElement?" -> Works at any depth, doesn't
 *    depend on children types/order, no prop injection surprises.
 * 2. "How would you make it controlled?" -> Accept `value`/`onValueChange`;
 *    if value !== undefined use it, else internal state (Q04).
 * 3. "Add keyboard support." -> In TabList, handle ArrowLeft/Right/Home/End,
 *    move focus between role="tab" buttons (roving tabIndex, as above).
 * 4. "Every Tab re-renders when active changes — is that a problem?" -> It's
 *    tiny here. For large lists split contexts or use a selector store.
 * 5. "Why useMemo on the provider value?" -> So consumers don't re-render when
 *    Tabs re-renders for unrelated reasons (new object identity each render).
 * 6. "Why throw outside the provider?" -> Fail fast with a clear message
 *    instead of `Cannot read properties of null`.
 * 7. "How do you type `Tabs.Tab` in TS?" -> `Object.assign(TabsRoot, { Tab, ... })`
 *    or declare a type with the static members.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Default context value `{}` instead of null -> no error when used outside.
 * 2. New provider value object every render -> all consumers re-render.
 * 3. Hiding panels with CSS but leaving them in the a11y tree with wrong roles.
 * 4. Using the array index as the tab identity -> reordering breaks selection.
 * 5. cloneElement on children that may be strings/fragments/null -> crashes
 *    or props injected into the wrong element.
 * 6. Hard-coded ids (`id="panel-1"`) -> collisions with two Tabs on the page;
 *    use useId.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 03-compound-components`.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: cloneElement</h3>
        <p>Tab "Billing" is wrapped in a div, so it never gets onSelect.</p>
        <CloneTabs defaultValue="a">
          <CloneTab value="a">Account (clone)</CloneTab>
          <div>
            <CloneTab value="b">Billing (clone)</CloneTab>
          </div>
        </CloneTabs>
      </section>
      <section>
        <h3>Approach 2: context Tabs</h3>
        <Tabs defaultValue="a">
          <Tabs.List label="Settings">
            <Tabs.Tab value="a">Account</Tabs.Tab>
            <div style={{ display: 'inline' }}>
              <Tabs.Tab value="b">Billing</Tabs.Tab>
            </div>
          </Tabs.List>
          <Tabs.Panel value="a">Account settings</Tabs.Panel>
          <Tabs.Panel value="b">Billing settings</Tabs.Panel>
        </Tabs>
      </section>
      <section>
        <h3>Approach 3: Accordion</h3>
        <Accordion>
          <Accordion.Item id="q1">
            <Accordion.Header>What is React?</Accordion.Header>
            <Accordion.Content>A UI library.</Accordion.Content>
          </Accordion.Item>
          <Accordion.Item id="q2">
            <Accordion.Header>What is JSX?</Accordion.Header>
            <Accordion.Content>Syntax sugar for createElement.</Accordion.Content>
          </Accordion.Item>
        </Accordion>
      </section>
    </div>
  );
}
