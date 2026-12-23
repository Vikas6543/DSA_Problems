/**
 * ==========================================================================
 * Advanced Patterns | Q09: Polymorphic components with the `as` prop
 * Difficulty: Advanced
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build design-system primitives that can render as a different element:
 *      <Button>Save</Button>                   -> <button type="button">
 *      <Button as="a" href="/docs">Docs</Button> -> <a href="/docs"> styled as a button
 *      <Button as={RouterLink} to="/x">        -> any component
 *      <Box as="section" p={16}> / <Text as="h2" size="lg">
 *    Styles and behaviour stay the same; only the rendered element changes.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: in JSX, `<X />` compiles to
 *      jsx(X, props). X can be a STRING ('a', 'button') or a COMPONENT. So a
 *      variable holding either works — it just has to be Capitalised
 *      (`<Component />`), because lower-case JSX tags are treated as HTML tags.
 *    - Ask the interviewer: which elements must be supported? Should native
 *      props (href, target, onClick, ref) pass through? Do we need TypeScript
 *      types? Is `asChild` (Radix style) acceptable instead?
 *    - Expected output: a Box primitive that takes `as`, and Button/Text built
 *      on it; correct semantics (a link is an <a>, an action is a <button>).
 *    - Solution path: destructure `as: Component = 'div'`, pull out the props
 *      you own (variant, size), spread the rest onto <Component>.
 *    - Edge cases: `type="button"` only for real buttons (forms submit by
 *      default!); `disabled` doesn't exist on <a> -> aria-disabled + prevent
 *      click; refs (React 19: ref is a normal prop, so ...rest carries it);
 *      don't leak custom props (variant) to the DOM.
 */
import { Children, cloneElement, isValidElement, useRef, useState } from 'react';

export const meta = {
  title: 'Polymorphic components with the `as` prop',
  difficulty: 'Advanced',
  importance: 'Less Common',
};

const VARIANTS = {
  primary: { background: '#2563eb', color: 'white', border: '1px solid #2563eb' },
  ghost: { background: 'transparent', color: '#2563eb', border: '1px solid #2563eb' },
};
const baseButton = {
  display: 'inline-block',
  padding: '6px 12px',
  borderRadius: 6,
  font: 'inherit',
  textDecoration: 'none',
  cursor: 'pointer',
  margin: 4,
};

// ==========================================================================
// 2. APPROACH 1 — NAIVE: boolean props and if/else per element
// ==========================================================================
/*
 * Logic: add a prop for every new need: `href` -> render <a>, `isRouterLink`
 * -> render <RouterLink>, otherwise <button>. Or worse, wrap: <a><button/></a>.
 *
 * What's wrong:
 *   - Each branch duplicates the styling and prop handling; every new element
 *     (label, summary, RouterLink) needs another branch -> prop explosion.
 *   - The "wrap" version produces <a><button></a>: interactive content inside
 *     interactive content is invalid HTML; two tab stops, confused screen readers.
 *   - Only the props we thought about are forwarded (target? rel? download?).
 *
 * Dry run: <NaiveButton href="#docs">Docs</NaiveButton>
 *   href truthy -> branch 2 -> <a href="#docs" style=...>  (ok)
 *   <NaiveButton href="#x" target="_blank"> -> target dropped (bug)
 */
export function NaiveButton({ href, isWrapped, variant = 'primary', onClick, children }) {
  const style = { ...baseButton, ...VARIANTS[variant] };
  if (isWrapped) {
    return (
      <a href={href}>
        <button type="button" style={style}>{children}</button>
      </a>
    );
  }
  if (href) {
    return <a href={href} style={style}>{children}</a>;
  }
  return (
    <button type="button" style={style} onClick={onClick}>
      {children}
    </button>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: an `as` prop on a Box primitive
// ==========================================================================
/*
 * Why approach 1 can be improved: the element type is just data. Accept it as
 * a prop, keep ONE code path, and forward every other prop untouched.
 *
 * Code explanation:
 *   Box:    ({ as: Component = 'div', p, style, ...rest })
 *           -> renames `as` to a Capitalised variable so JSX treats it as a
 *              component/tag variable; converts its own props (p) to styles;
 *              spreads the rest (href, onClick, ref, aria-*) through.
 *   Text:   Box with as='span' default and a size scale.
 *   Button: Box with as='button' default and variants.
 *           - type="button" only when Component === 'button' (a plain <button>
 *             inside a <form> would SUBMIT otherwise).
 *           - disabled: native for <button>; for anything else set
 *             aria-disabled, tabIndex -1 and block onClick.
 *   ref:    React 19 passes `ref` as a normal prop, so ...rest forwards it.
 *           (React 18: wrap Box in forwardRef.)
 *
 * Dry run: <Button as="a" href="#docs" variant="ghost">Docs</Button>
 *   Button -> Component='a', isButton=false -> Box as='a'
 *   Box    -> <a href="#docs" style={base+ghost}>Docs</a>    (no type attr)
 *   <Button onClick={f}>Save</Button> -> <button type="button" onClick={f}>
 *
 * Cost: one extra component layer; no extra renders.
 */
export function Box({ as: Component = 'div', p, m, style, ...rest }) {
  return <Component style={{ padding: p, margin: m, ...style }} {...rest} />;
}

const SIZES = { sm: 12, md: 16, lg: 22 };
export function Text({ as = 'span', size = 'md', weight, style, ...rest }) {
  return <Box as={as} m={0} style={{ fontSize: SIZES[size], fontWeight: weight, ...style }} {...rest} />;
}

export function Button({ as = 'button', variant = 'primary', disabled, onClick, style, ...rest }) {
  const isButton = as === 'button';
  const a11y = isButton
    ? { type: rest.type ?? 'button', disabled }
    : disabled
      ? { 'aria-disabled': true, tabIndex: -1 }
      : {};
  function handleClick(e) {
    if (disabled) {
      e.preventDefault(); // stops <a> navigation when "disabled"
      return;
    }
    onClick?.(e);
  }
  return (
    <Box
      as={as}
      style={{ ...baseButton, ...VARIANTS[variant], opacity: disabled ? 0.5 : 1, ...style }}
      {...rest}
      {...a11y}
      onClick={handleClick}
    />
  );
}

// A stand-in for react-router's <Link>: any component that renders an <a>.
function FakeRouterLink({ to, children, ...rest }) {
  return <a href={`#${to}`} data-router-link="true" {...rest}>{children}</a>;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) `asChild` + Slot (Radix UI / shadcn style):
 *      <Button asChild><a href="/docs">Docs</a></Button>
 *    The Button doesn't render its own element; it clones its only child and
 *    merges its props/styles into it.
 *    + Child keeps its own props and types (great with TypeScript and router
 *      links). - cloneElement is "legacy-ish", must merge handlers/styles carefully.
 *
 * B) TypeScript polymorphic types (what interviewers probe for in TS roles):
 *      type BoxProps<C extends React.ElementType> =
 *        { as?: C } & Omit<React.ComponentPropsWithoutRef<C>, 'as'>;
 *      function Box<C extends React.ElementType = 'div'>({ as, ...rest }: BoxProps<C>) {...}
 *    Now <Box as="a" href="..."> type-checks href, and <Box as="div" href> errors.
 *
 * C) Separate components (Button + LinkButton) sharing a style helper.
 *    + Simplest, explicit. - Duplicated logic as the list of elements grows.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (`as`), and mention the
 * button-vs-link semantics, type="button", disabled links and the TS generic.
 * Mention asChild as the modern design-system alternative.
 */
export function Slot({ children, style, ...slotProps }) {
  const child = Children.only(children);
  if (!isValidElement(child)) return null;
  return cloneElement(child, {
    ...slotProps,
    ...child.props,
    style: { ...style, ...child.props.style },
    onClick: (e) => {
      child.props.onClick?.(e);
      if (!e.defaultPrevented) slotProps.onClick?.(e);
    },
  });
}
export function SlotButton({ asChild, variant = 'primary', style, ...rest }) {
  const Comp = asChild ? Slot : 'button';
  return <Comp style={{ ...baseButton, ...VARIANTS[variant], ...style }} {...rest} />;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why `as: Component` and not `<as />`?" -> Lower-case JSX tags compile to
 *    strings ('as'), so <as/> would render an unknown <as> element.
 * 2. "How do you forward refs?" -> React 19: ref is a regular prop, spread it.
 *    React 18: forwardRef((props, ref) => <Component ref={ref} {...props}/>).
 * 3. "When should something be a link vs a button?" -> Navigates to a URL =
 *    <a href> (works with middle-click, open in new tab). Performs an action =
 *    <button>. Styling must not decide semantics.
 * 4. "How do you stop custom props reaching the DOM?" -> Destructure them out
 *    before spreading (variant, size, p). Otherwise React warns about unknown
 *    attributes (styled-components uses `$transient` props for this).
 * 5. "How would you type it in TS?" -> Generic C extends ElementType, props =
 *    { as?: C } & Omit<ComponentPropsWithoutRef<C>, keyof OwnProps>.
 * 6. "Performance concern with `as` = inline component?" -> as={() => <a/>}
 *    creates a NEW component type each render -> React unmounts/remounts it.
 *    Pass a stable component reference.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Always adding type="button" — <a type="button"> is meaningless; only set
 *    it for real buttons.
 * 2. Using `disabled` on an <a> — it's not a valid attribute; the link still
 *    navigates. Use aria-disabled + preventDefault.
 * 3. Spreading props BEFORE your own handlers and then losing the user's onClick
 *    (or the reverse: overwriting your internal onClick). Compose them.
 * 4. Inline component as `as`: as={(p) => <Link {...p}/>} -> remount every render.
 * 5. <a><button/></a> nesting (Approach 1's isWrapped) — invalid HTML.
 * 6. `<div onClick>` styled as a button: not focusable, no keyboard support.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery and inspect the DOM.
export default function Demo() {
  const [clicks, setClicks] = useState(0);
  const linkRef = useRef(null);
  const [refTag, setRefTag] = useState('—');

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: if/else + boolean props</h3>
        <NaiveButton onClick={() => setClicks((c) => c + 1)}>Button</NaiveButton>
        <NaiveButton href="#docs">Link</NaiveButton>
        <NaiveButton href="#docs" isWrapped>
          Wrapped (a &gt; button: invalid)
        </NaiveButton>
        <p>No way to render a router link or pass target/rel without new props.</p>
      </section>
      <section>
        <h3>Approach 2: `as` prop</h3>
        <Text as="p" size="sm">Clicks: {clicks}</Text>
        <Button onClick={() => setClicks((c) => c + 1)}>&lt;button&gt;</Button>
        <Button as="a" href="#docs" variant="ghost" ref={linkRef} onClick={() => setRefTag(linkRef.current?.tagName ?? '—')}>
          &lt;a&gt; (click: ref → {refTag})
        </Button>
        <Button as={FakeRouterLink} to="/settings">Router link</Button>
        <Button as="a" href="#nowhere" disabled>Disabled link</Button>
        <Box as="section" p={8} style={{ border: '1px dashed #999', marginTop: 8 }}>
          <Text as="h4" size="lg" weight={600}>Box as section, Text as h4</Text>
        </Box>
        <h4>Alternative: asChild</h4>
        <SlotButton asChild variant="ghost">
          <a href="#slot">I am the child &lt;a&gt; with Button styles</a>
        </SlotButton>
      </section>
    </div>
  );
}
