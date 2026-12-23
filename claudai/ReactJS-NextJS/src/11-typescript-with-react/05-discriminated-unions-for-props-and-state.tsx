/**
 * ==========================================================================
 * TypeScript with React | Q05: Discriminated unions for props and state — make impossible states impossible
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    a) Model the state of a data fetch so the UI can never be in an
 *       impossible combination (loading AND error, success with no data…).
 *       Render it with a `switch` that TypeScript proves is exhaustive: adding
 *       a new status must cause a compile error until it's handled.
 *    b) Write an <Action> component that renders either a <button> (needs
 *       onClick, may be `disabled`) or a link <a> (needs href, may have
 *       `external`). Passing `href` to the button variant, or forgetting
 *       `href` on the link variant, must be a compile error.
 *
 *    Example:
 *      type State = { status: 'loading' } | { status: 'success'; data: User[] } | ...
 *      case 'success': state.data   ✔ (narrowed)
 *      case 'loading': state.data   ✘ Property 'data' does not exist
 *      <Action as="link" onClick={...} />   ✘ href is missing
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a discriminated (tagged) union is a union
 *      of object types that share ONE literal property (the tag: `status`,
 *      `kind`, `as`). Checking the tag NARROWS the type to one member, so only
 *      that member's fields exist. Booleans + optional fields allow 2^n
 *      combinations; a union lists only the valid ones.
 *    - Ask the interviewer: which states exist (idle? refreshing with stale
 *      data?), should errors keep the previous data? For the component: is
 *      the discriminator explicit (`as`) or inferred from `href`?
 *    - Expected output: `type FetchState<T>` union + reducer + exhaustive
 *      switch using `never`; an `ActionProps` union; the demo shows both.
 *    - Solution path: list the states → one object type per state with a
 *      literal tag → `switch (state.status)` → `default: assertNever(state)`.
 *    - Edge cases: destructuring props BEFORE narrowing loses the link between
 *      tag and fields; spreading the rest of a union onto a DOM element;
 *      optional tag members; `never` props (`href?: never`) to forbid mixing.
 */
import { useEffect, useReducer, useState, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from 'react';

export const meta: {
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  importance: 'Frequently Asked' | 'Moderately Asked' | 'Less Common';
} = {
  title: 'Discriminated unions for props and state — make impossible states impossible',
  difficulty: 'Advanced',
  importance: 'Moderately Asked',
};

export interface User {
  id: number;
  name: string;
}

// Fake API: never touches the network. `fail` lets the demo trigger errors.
const fakeFetchUsers = (fail: boolean, { signal }: { signal?: AbortSignal } = {}) =>
  new Promise<User[]>((resolve, reject) => {
    const id = setTimeout(() => {
      if (fail) reject(new Error('Server error (500)'));
      else resolve([{ id: 1, name: 'Ada' }, { id: 2, name: 'Linus' }]);
    }, 600);
    signal?.addEventListener('abort', () => {
      clearTimeout(id);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

const box = { border: '1px solid #ccc', padding: 8, borderRadius: 6 };

// ==========================================================================
// 2. APPROACH 1 — NAIVE: boolean flags + optional fields
// ==========================================================================
/*
 * Logic: { isLoading: boolean; error?: string; data?: User[] } and set the
 * fields one by one.
 *
 * What's wrong:
 *   - 2 × 2 × 2 = 8 shapes are representable; only 3–4 are valid. Nothing
 *     stops { isLoading: true, error: 'x', data: [...] }.
 *   - Every consumer must remember the order of checks, and `data` is
 *     `User[] | undefined` everywhere → `data!` or `data?.` noise.
 *   - The bug in the demo: "Load (fails)" after a success sets `error` but
 *     forgets to clear `data`; "Load" after a failure forgets to clear
 *     `error`. The UI then shows the error AND the list at once.
 *
 * Dry run: Load → {isLoading:true} → {isLoading:false, data:[2]} →
 *   Load (fails) → {isLoading:true, data:[2]} → {isLoading:false, data:[2], error:'500'}
 *   → screen shows "Server error" and the old list together. TS: no complaint.
 */
interface FlagsState {
  isLoading: boolean;
  error?: string;
  data?: User[];
}

export function FlagsUserList() {
  const [state, setState] = useState<FlagsState>({ isLoading: false });

  async function load(fail: boolean) {
    setState((s) => ({ ...s, isLoading: true }));
    try {
      const data = await fakeFetchUsers(fail);
      setState((s) => ({ ...s, isLoading: false, data })); // forgot: error: undefined
    } catch (e) {
      setState((s) => ({ ...s, isLoading: false, error: (e as Error).message })); // forgot: data: undefined
    }
  }

  return (
    <div style={box}>
      <button onClick={() => load(false)}>Load</button> <button onClick={() => load(true)}>Load (fails)</button>
      <pre style={{ fontSize: 11 }}>{JSON.stringify(state)}</pre>
      {state.isLoading && <p>Loading…</p>}
      {state.error && <p role="alert">{state.error}</p>}
      {state.data && (
        <ul>
          {state.data.map((u) => (
            <li key={u.id}>{u.name}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: discriminated union + reducer + exhaustive switch
// ==========================================================================
/*
 * Why it's better: each state is ONE object with exactly the fields that
 * make sense for it. Transitions replace the whole object, so stale fields
 * can't survive. `switch (state.status)` narrows: inside `case 'success'`
 * TS knows `state.data: T` (no `!`). `assertNever` in `default` turns a
 * forgotten case into a compile error.
 *
 * Code explanation:
 *   FetchState<T>       4 members tagged by `status`.
 *   Action<T>           also a discriminated union (tag: `type`); the
 *                       reducer's switch narrows `action.data` / `action.error`.
 *   assertNever(x: never)  if every case is handled, `state` is `never` in
 *                       default, so this compiles. Add `{ status: 'refreshing' }`
 *                       without a case → "Argument of type '{status:"refreshing"}'
 *                       is not assignable to parameter of type 'never'".
 *   AbortController     cleanup aborts the in-flight fake request (StrictMode
 *                       mounts effects twice in dev — the first is aborted).
 *
 * Dry run: idle → click Load → {loading} → 600ms → {success, data:[2]} →
 *   Load (fails) → {loading} (data gone by construction) → {error:'500'}.
 *   Error and list can never render together.
 *
 * Renders: 2 per request (loading, then result). Type-level cost: none at runtime.
 */
export type FetchState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: string };

type FetchAction<T> =
  | { type: 'start' }
  | { type: 'resolve'; data: T }
  | { type: 'reject'; error: string };

export function assertNever(value: never): never {
  throw new Error(`Unhandled case: ${JSON.stringify(value)}`);
}

function fetchReducer<T>(_state: FetchState<T>, action: FetchAction<T>): FetchState<T> {
  switch (action.type) {
    case 'start':
      return { status: 'loading' };
    case 'resolve':
      return { status: 'success', data: action.data }; // action.data exists only here
    case 'reject':
      return { status: 'error', error: action.error };
    default:
      return assertNever(action);
  }
}

export function renderFetchState(state: FetchState<User[]>) {
  switch (state.status) {
    case 'idle':
      return <p>Click Load to fetch users.</p>;
    case 'loading':
      return <p>Loading…</p>;
    case 'success':
      return (
        <ul>
          {state.data.map((u) => (
            <li key={u.id}>{u.name}</li>
          ))}
        </ul>
      );
    case 'error':
      return <p role="alert">{state.error}</p>;
    default:
      return assertNever(state);
  }
}

export function UnionUserList() {
  const [state, dispatch] = useReducer(fetchReducer<User[]>, { status: 'idle' });
  const [request, setRequest] = useState<{ fail: boolean; n: number } | null>(null);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    dispatch({ type: 'start' });
    fakeFetchUsers(request.fail, { signal: controller.signal }).then(
      (data) => dispatch({ type: 'resolve', data }),
      (e: Error) => {
        if (e.name !== 'AbortError') dispatch({ type: 'reject', error: e.message });
      },
    );
    return () => controller.abort();
  }, [request]);

  return (
    <div style={box}>
      <button onClick={() => setRequest((r) => ({ fail: false, n: (r?.n ?? 0) + 1 }))}>Load</button>{' '}
      <button onClick={() => setRequest((r) => ({ fail: true, n: (r?.n ?? 0) + 1 }))}>Load (fails)</button>
      <pre style={{ fontSize: 11 }}>{JSON.stringify(state)}</pre>
      {renderFetchState(state)}
    </div>
  );
}

// --- (b) Button vs Link props ------------------------------------------------
/*
 * `as` is the tag. `never` props forbid the other variant's fields, so
 * <Action as="button" href="/x" /> is an error even though excess-property
 * checks wouldn't always catch it (e.g. when props come from a spread).
 *
 * IMPORTANT: narrow on `props.as` BEFORE destructuring the variant fields.
 * `const { as, href } = props` breaks the link between tag and fields in
 * older TS versions and forces you to handle `href: string | undefined`.
 */
type CommonProps = { children: ReactNode; variant?: 'primary' | 'ghost' };

type ButtonVariant = CommonProps & {
  as: 'button';
  href?: never;
  external?: never;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>;

type LinkVariant = CommonProps & {
  as: 'link';
  href: string;
  external?: boolean;
  disabled?: never;
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children' | 'href'>;

export type ActionProps = ButtonVariant | LinkVariant;

const actionStyle = (variant: CommonProps['variant'] = 'primary') => ({
  padding: '4px 10px',
  borderRadius: 4,
  border: '1px solid #335',
  background: variant === 'primary' ? '#335' : 'transparent',
  color: variant === 'primary' ? '#fff' : '#335',
  textDecoration: 'none',
  cursor: 'pointer',
});

export function Action(props: ActionProps) {
  if (props.as === 'link') {
    const { as: _as, href, external, variant, children, ...rest } = props; // props: LinkVariant here
    return (
      <a
        href={href}
        style={actionStyle(variant)}
        {...(external ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
        {...rest}
      >
        {children}
        {external ? ' ↗' : ''}
      </a>
    );
  }
  const { as: _as, variant, children, type = 'button', ...rest } = props; // props: ButtonVariant
  return (
    <button type={type} style={actionStyle(variant)} {...rest}>
      {children}
    </button>
  );
}

// Compile-time checks (uncomment to see the errors). Each fails with
// "TS2322: Type '{...}' is not assignable to type 'IntrinsicAttributes & ActionProps'"
// and the details explain why:
// <Action as="link">Docs</Action>                          // ✘ href is missing on the link variant
// <Action as="button" href="/x">Save</Action>              // ✘ href is `never` on the button variant
// <Action as="link" href="/x" disabled>Docs</Action>       // ✘ disabled is `never` on the link variant

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Infer the variant from `href` instead of an explicit `as`:
 *      type Props = (ButtonProps & { href?: never }) | (LinkProps & { href: string })
 *      if ('href' in props && props.href) ...
 *    + Nicer call site. - `in` checks and optional tags narrow less reliably.
 *
 * B) Polymorphic `as` component: <Box as="a" href> with
 *      type Props<E extends ElementType> = { as?: E } & ComponentPropsWithoutRef<E>
 *    + Any element. - Complex generic types, slower TS, harder errors.
 *
 * C) Pattern matching library (ts-pattern): match(state).with({ status: 'success' }, ...).exhaustive()
 *    + Exhaustiveness for nested shapes. - Extra dependency.
 *
 * D) `satisfies Record<Status, ...>` lookup map instead of switch:
 *      const titles = { idle: '', loading: '…', success: 'Done', error: 'Oops' } satisfies Record<FetchState<unknown>['status'], string>;
 *    + Exhaustive by construction for simple mappings.
 *
 * E) Libraries already model this: React Query's `status` + `data` narrowing
 *    (`if (query.isSuccess) query.data` is non-undefined), XState for complex flows.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (union + switch + assertNever)
 * for state, and the `as`-tagged ActionProps with `never` fields for props.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "What makes a union 'discriminated'?" -> Every member has a common
 *    property with a distinct LITERAL type ('success', 'error'); checking it narrows.
 * 2. "How does assertNever give exhaustiveness?" -> After all cases, the
 *    remaining type is `never`; passing a non-never value to a `never` param errors.
 * 3. "Why not `status: string`?" -> A wide `string` tag can't narrow; tags
 *    must be literal types (or use `as const` on the values).
 * 4. "How do you keep stale data while refetching?" -> Add a member:
 *    { status: 'refreshing'; data: T } — then the compiler shows every switch to update.
 * 5. "Why `href?: never` on the button variant?" -> Makes `href` explicitly
 *    forbidden; without it, `{ as: 'button', href: '/x' }` might slip through
 *    via spreads or union assignability.
 * 6. "Destructuring breaks narrowing?" -> Destructuring the tag and fields
 *    into separate consts works in TS 4.6+ only if all are `const` and from the
 *    same object; narrowing on `props.as` first is always safe.
 * 7. "Does this have runtime cost?" -> No — types are erased; the only
 *    runtime code is the `switch` and `assertNever` throw.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Boolean soup: { isLoading, isError, isSuccess } → impossible combos.
 * 2. Forgetting the default/assertNever → new statuses silently render nothing.
 * 3. Optional fields on the success member: { status: 'success'; data?: T } —
 *    defeats the purpose.
 * 4. Updating with spread `{ ...state, status: 'error' }` — keeps `data`
 *    around (and TS may reject it, which is the point).
 * 5. Spreading `...rest` that still contains the tag (`as`) onto a DOM element
 *    → React warning "unknown prop". Pull the tag out first.
 * 6. Using `as` casts to silence narrowing errors instead of fixing the type.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: boolean flags (Load, then Load (fails) → error + list together)</h3>
        <FlagsUserList />
      </section>
      <section>
        <h3>Approach 2: discriminated union + exhaustive switch</h3>
        <UnionUserList />
        <h3>Button vs Link props (one component, two shapes)</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <Action as="button" onClick={() => {}}>Save</Action>
          <Action as="button" variant="ghost" disabled>Disabled</Action>
          <Action as="link" href="https://www.typescriptlang.org/docs/handbook/2/narrowing.html" variant="ghost" external>
            TS narrowing
          </Action>
          <Action as="link" href="https://react.dev" external>react.dev</Action>
        </div>
      </section>
    </div>
  );
}
