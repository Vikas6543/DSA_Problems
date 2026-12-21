/**
 * ==========================================================================
 * TypeScript with React | Q01: Typing props and children
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Type a small set of components the way you would in a real codebase:
 *      - <Card title variant? footer?>children</Card>   (required + optional + default props)
 *      - <Panel heading>children</Panel>                 (using PropsWithChildren)
 *      - <IconButton icon={<svg/>} label="Save" />       (a prop that must be ONE element)
 *    Then answer the classic questions: interface vs type? ReactNode vs
 *    ReactElement vs JSX.Element? Should I use React.FC?
 *
 *    Example:
 *      <Card title="Hello">Body</Card>            -> OK, variant defaults to "info"
 *      <Card titel="Hello">Body</Card>            -> compile error: 'titel' does not exist
 *      <Card title="Hi" variant="danger">x</Card> -> compile error: not 'info' | 'warning'
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: props are just a function parameter. Typing
 *      them = describing the shape of that one object. The interviewer wants to
 *      see that you know WHICH React types to reach for and why.
 *    - Ask the interviewer: Is this a design-system component (should it accept
 *      every native attribute too)? Do they use React.FC in the codebase? Do
 *      they want `interface` or `type` by convention?
 *    - Expected output: components whose misuse fails at COMPILE time, with
 *      defaults handled by destructuring (not `defaultProps`, which is gone for
 *      function components in React 19).
 *    - Solution path: write the props shape (interface/type) -> mark optional
 *      props with `?` -> give defaults in the destructuring -> pick the right
 *      type for children (`ReactNode` almost always).
 *    - Edge cases: children that are strings/numbers/null/arrays (all valid
 *      ReactNode), a prop that must be a single element (ReactElement), union
 *      literal props ('info' | 'warning'), the global `JSX` namespace being
 *      removed in @types/react 19 (use `React.JSX.Element`).
 */
import type * as React from 'react';
import type { PropsWithChildren, ReactElement, ReactNode } from 'react';

export const meta: {
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  importance: 'Frequently Asked' | 'Moderately Asked' | 'Less Common';
} = {
  title: 'Typing props and children',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

// ==========================================================================
// 2. APPROACH 1 — WRONG TYPING (props: any, loose types)
// ==========================================================================
/*
 * Logic: "make TypeScript stop complaining" — type props as `any`, children
 * as `any`, variant as `string`.
 *
 * What's wrong:
 *   - `props: any` turns OFF type checking for this component. A typo like
 *     `titel="..."` compiles, and the heading renders EMPTY (see the demo).
 *   - `variant: string` accepts "danger", "warnign", "" ... and the style map
 *     lookup silently returns undefined.
 *   - No autocomplete for callers; refactors (renaming `title`) don't flag
 *     call sites.
 *   - Writing `function Card({ title })` with NO type at all is an error under
 *     `strict` ("Binding element 'title' implicitly has an 'any' type"), so
 *     people "fix" it with `any` — which is the same bug in disguise.
 *
 * Code explanation:
 *   LooseCard(props: any)     -> any property access is allowed, any value too.
 *   styles[props.variant]     -> undefined for unknown variants, no warning.
 *
 * Dry run (demo):
 *   render <LooseCard titel="Typo title">Body</LooseCard>
 *     -> props.title is undefined -> <h4></h4> is empty -> bug only seen at runtime
 *
 * Complexity: not about runtime — this costs you bugs at runtime that the
 * compiler could have caught for free.
 */
const variantStyles = {
  info: { border: '2px solid #3b82f6' },
  warning: { border: '2px solid #f59e0b' },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function LooseCard(props: any) {
  // `variant` is effectively `string` here: nothing stops "danger"
  const style = (variantStyles as Record<string, React.CSSProperties>)[props.variant] ?? {};
  return (
    <article style={{ padding: 8, ...style }} data-variant={props.variant}>
      <h4 data-testid="loose-card-title">{props.title}</h4>
      <div>{props.children}</div>
    </article>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT TYPING (interface, optional + default props, ReactNode)
// ==========================================================================
/*
 * Logic: describe the props object precisely, then let the compiler check
 * every call site.
 *
 * Block by block:
 *   interface CardProps {
 *     title: string;                     -> required. Missing/typo'd -> error.
 *     variant?: 'info' | 'warning';      -> optional + literal union. "danger" -> error,
 *                                           and the editor autocompletes both values.
 *     footer?: ReactNode;                -> optional slot that accepts anything renderable.
 *     children: ReactNode;               -> REQUIRED children (since React 18 types,
 *                                           children are never implicit — you declare them).
 *   }
 *   function Card({ title, variant = 'info', footer, children }: CardProps)
 *                                        -> default via destructuring. Inside the
 *                                           body `variant` is 'info' | 'warning' (never
 *                                           undefined), so `variantStyles[variant]` is safe.
 *
 *   PropsWithChildren<{ heading: string }>
 *                                        -> shorthand for `{ heading: string; children?: ReactNode }`.
 *                                           Note: children become OPTIONAL. Use it for
 *                                           wrappers where empty is fine; declare
 *                                           `children: ReactNode` yourself when required.
 *
 *   icon: ReactElement                   -> must be exactly ONE element (<svg/>, <Icon/>).
 *                                           A string or an array is rejected. Use this when
 *                                           you'll cloneElement it or need it to be an element.
 *
 * ReactNode vs ReactElement vs JSX.Element:
 *   ReactNode       = anything React can render: element | string | number | bigint |
 *                     boolean | null | undefined | Iterable<ReactNode> | Promise (React 19).
 *                     -> use for children and "slot" props. Widest.
 *   ReactElement    = the object returned by JSX / createElement: { type, props, key }.
 *                     -> use when you need exactly one element.
 *   JSX.Element     = ReactElement<any, any>. It's what a JSX expression's type is.
 *                     In @types/react 19 the GLOBAL `JSX` namespace is gone: write
 *                     `React.JSX.Element`. Mostly used as a return type (and you can
 *                     usually let TS infer return types instead).
 *
 * Dry run:
 *   <Card title="Hello">Body</Card>
 *     -> compile: title ✓, children ✓, variant omitted ✓
 *     -> render: variant = 'info' (default) -> blue border, data-variant="info"
 *   <Card titel="Hello">Body</Card>
 *     -> compile error, never reaches the browser.
 *
 * WHY it's better: errors move from runtime (empty heading in prod) to the
 * editor (red squiggle). Same JS output, zero runtime cost.
 */
export interface CardProps {
  title: string;
  variant?: 'info' | 'warning';
  footer?: ReactNode;
  children: ReactNode;
}

export function Card({ title, variant = 'info', footer, children }: CardProps): React.JSX.Element {
  return (
    <article style={{ padding: 8, ...variantStyles[variant] }} data-variant={variant}>
      <h4>{title}</h4>
      <div>{children}</div>
      {footer ? <footer style={{ fontSize: 12 }}>{footer}</footer> : null}
    </article>
  );
}

export type PanelProps = PropsWithChildren<{ heading: string }>;

export function Panel({ heading, children }: PanelProps) {
  return (
    <section aria-label={heading}>
      <h4>{heading}</h4>
      {children ?? <p>(empty panel)</p>}
    </section>
  );
}

export interface IconButtonProps {
  icon: ReactElement; // exactly one element
  label: string;
  onClick?: () => void;
}

export function IconButton({ icon, label, onClick }: IconButtonProps) {
  return (
    <button type="button" aria-label={label} onClick={onClick}>
      {icon} {label}
    </button>
  );
}

// Compile-time checks. This function is never called; it exists so
// `npx tsc --noEmit` proves the types reject misuse. Each @ts-expect-error
// line FAILS the type check if the line below it stops being an error.
function _compileTimeChecks() {
  return (
    <>
      {/* @ts-expect-error 'titel' is not a prop (typo) and 'title' is missing */}
      <Card titel="x">Body</Card>
      {/* @ts-expect-error "danger" is not 'info' | 'warning' */}
      <Card title="x" variant="danger">Body</Card>
      {/* @ts-expect-error children are required on Card */}
      <Card title="x" />
      {/* @ts-expect-error a string is a ReactNode but NOT a ReactElement */}
      <IconButton icon="★" label="Star" />
      {/* OK: PropsWithChildren makes children optional */}
      <Panel heading="Empty" />
    </>
  );
}
void _compileTimeChecks;

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) `type` instead of `interface`
 *      type CardProps = { title: string; variant?: 'info' | 'warning'; children: ReactNode };
 *    + Can express unions/intersections/mapped types (`A | B`, `Omit<...>`).
 *    - Can't be re-opened (declaration merging) — rarely matters for props.
 *    interface: + `extends` reads nicely, slightly better error messages,
 *               + merging (useful for library augmentation).
 *    Rule of thumb: either is fine; be consistent. Use `type` when you need a
 *    union (see Q05 discriminated unions).
 *
 * B) React.FC<Props>
 *      const Card: React.FC<CardProps> = ({ title, children }) => ...
 *    + Return type is checked; reads clearly.
 *    - Since React 18 types it NO LONGER adds `children` implicitly (good).
 *    - Awkward with generics (`<T,>` components can't be React.FC<T>), and
 *      default props via destructuring work the same either way.
 *    Many teams now prefer plain functions with typed params.
 *
 * C) Extending native element props (design-system style)
 *      interface CardProps extends React.ComponentProps<'article'> { title: string }
 *    + Callers can pass id, className, aria-*, onClick... for free.
 *    - You must spread `...rest` onto the element. Covered in Q03.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: plain function + `interface XProps`, optional
 * props with `?`, defaults in destructuring, `children: ReactNode`. Then say
 * one line on React.FC and one on interface vs type.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "ReactNode vs ReactElement — which for children?"
 *    -> ReactNode. ReactElement rejects strings, numbers, null and arrays.
 * 2. "How do you give a default value to an optional prop?"
 *    -> Destructuring default: `({ variant = 'info' }: Props)`. defaultProps is
 *       removed for function components in React 19.
 * 3. "What does PropsWithChildren do?"
 *    -> `P & { children?: ReactNode }`. Children are OPTIONAL with it.
 * 4. "Why did `JSX.Element` stop compiling after upgrading to React 19 types?"
 *    -> The global JSX namespace was removed; use `React.JSX.Element` (or
 *       `import type { JSX } from 'react'`).
 * 5. "How do you type a prop that is a component, not an element?"
 *    -> `icon: React.ComponentType<{ size?: number }>` and render `<Icon size={16} />`.
 *       (ElementType if it can also be a string tag like 'a'.)
 * 6. "How do you get a component's props type when it isn't exported?"
 *    -> `React.ComponentProps<typeof Card>`.
 * 7. "Do types exist at runtime? Can they validate API data?"
 *    -> No, they're erased. Validate untrusted data at runtime (e.g. zod) and
 *       infer the TS type from the schema.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `props: any` / `{ title }: any` — silences every check (Approach 1).
 * 2. Typing children as `JSX.Element` or `ReactElement`:
 *      <Card title="x">Plain text</Card>   // error: string is not an element
 * 3. Expecting `children` to exist without declaring it (React 18+ types).
 * 4. Making a prop optional but then using it as if defined:
 *      footer.toUpperCase()   // 'footer' is possibly undefined
 * 5. `variant: string` instead of a literal union — loses autocomplete and checks.
 * 6. Using `Card.defaultProps = {...}` on function components (removed in React 19).
 * 7. Using `{}` as a type for "an object": `{}` means "any non-null value".
 *    Use `Record<string, unknown>` or a real interface.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 01-typing-props-and-children`
// Types: `npx tsc --noEmit -p .` (the @ts-expect-error lines prove the checks).
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: props: any</h3>
        <LooseCard titel="Typo title" variant="danger">
          Body renders, but the heading above is EMPTY (typo "titel" compiled fine)
          and the unknown variant "danger" has no border.
        </LooseCard>
      </section>
      <section>
        <h3>Approach 2: typed props</h3>
        <Card title="Typed card" footer="variant defaulted to info">
          Typos and bad variants are compile errors.
        </Card>
        <Panel heading="PropsWithChildren panel" />
        <IconButton icon={<span aria-hidden="true">★</span>} label="Star" />
      </section>
    </div>
  );
}
