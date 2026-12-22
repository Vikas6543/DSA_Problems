/**
 * ==========================================================================
 * TypeScript with React | Q04: Generic components: List<T> and Select<T>
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build two reusable components that work with ANY item type and keep the
 *    item type flowing through to the callbacks:
 *      - <List items keyExtractor renderItem emptyText? />
 *      - <Select options value onChange getLabel getValue />
 *    The caller should get autocomplete on `item.` inside renderItem and get
 *    the real item (not a string) back from onChange.
 *
 *    Example:
 *      <List items={users} keyExtractor={(u) => u.id} renderItem={(u) => u.name} />
 *        -> `u` is inferred as User, no annotation at the call site
 *      <List items={users} renderItem={(u) => u.title} ... />
 *        -> compile error: 'title' does not exist on User
 *      <Select options={plans} value={plan} onChange={(p) => setPlan(p)} ... />
 *        -> `p` is Plan (the whole object), not a string id
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a generic component is just a generic
 *      function. TS INFERS `T` from the `items`/`options` prop and then checks
 *      every other prop against that T.
 *    - Ask the interviewer: Should keys come from a function or a property name
 *      (`keyExtractor` vs `keyField: keyof T`)? Can Select be cleared (value: T | null)?
 *      Does it need to be a native <select> (accessibility for free)?
 *    - Expected output: no `any`, no `unknown` casts at call sites, the type of
 *      `item` inferred inside callbacks.
 *    - Solution path: `function List<T>(props: ListProps<T>)` -> props interface
 *      generic over T -> callbacks take `T` -> for Select, map each option to a
 *      string value for the <select> and map back on change.
 *    - Edge cases: arrow-function generics in .tsx need `<T,>` (otherwise parsed
 *      as JSX); `React.FC` can't be generic; `memo`/`forwardRef` lose the generic
 *      (cast or use React 19 ref-as-prop); constraints like `T extends { id: string }`.
 */
import { useState, type ReactNode } from 'react';

export const meta: {
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  importance: 'Frequently Asked' | 'Moderately Asked' | 'Less Common';
} = {
  title: 'Generic components: List<T> and Select<T>',
  difficulty: 'Advanced',
  importance: 'Moderately Asked',
};

export interface User {
  id: number;
  name: string;
  email: string;
}

export interface Plan {
  code: string;
  label: string;
  price: number;
}

export const users: User[] = [
  { id: 1, name: 'Ada', email: 'ada@example.com' },
  { id: 2, name: 'Linus', email: 'linus@example.com' },
];

export const plans: Plan[] = [
  { code: 'free', label: 'Free', price: 0 },
  { code: 'pro', label: 'Pro', price: 12 },
];

// ==========================================================================
// 2. APPROACH 1 — WRONG TYPING (items: any[] / unknown[])
// ==========================================================================
/*
 * Logic: "a reusable list takes any array" -> `items: any[]`,
 * `renderItem: (item: any) => ReactNode`.
 *
 * What's wrong:
 *   - The link between `items` and `renderItem` is lost. `item` is `any` inside
 *     the callback, so `item.fullName` (a typo for `name`) compiles and renders
 *     nothing (see the demo).
 *   - Using `unknown[]` instead is "safe" but useless: every caller must cast
 *     (`(item as User).name`), which is `any` with extra steps.
 *   - A Select that returns `onChange(value: string)` forces the parent to look
 *     the object up again by id — and that lookup can fail.
 *
 * Code explanation:
 *   LooseList({ items, renderItem }) -> items.map(renderItem); no relation between them.
 *
 * Dry run (demo):
 *   <LooseList items={users} renderItem={(u) => u.fullName} />
 *     -> u.fullName is undefined -> two empty <li>s, no compile error.
 */
export function LooseList({
  items,
  renderItem,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  items: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  renderItem: (item: any) => ReactNode;
}) {
  return (
    <ul aria-label="loose list">
      {items.map((item, i) => (
        <li key={i}>{renderItem(item)}</li>
      ))}
    </ul>
  );
}

// ==========================================================================
// 3. APPROACH 2 — GENERIC COMPONENTS
// ==========================================================================
/*
 * Block by block:
 *
 *   interface ListProps<T> {
 *     items: readonly T[];                         -> T is inferred from here
 *     keyExtractor: (item: T) => string | number;  -> stable keys, typed per item
 *     renderItem: (item: T, index: number) => ReactNode;
 *     emptyText?: ReactNode;
 *   }
 *   export function List<T>(props: ListProps<T>)  -> a generic FUNCTION component.
 *
 *   At the call site:
 *     <List items={users} keyExtractor={(u) => u.id} renderItem={(u) => u.name} />
 *     -> TS infers T = User from `items`, then contextually types `u` as User
 *        in both callbacks. `u.fullName` is a compile error.
 *     -> You can also be explicit: <List<User> items={...} ... />.
 *
 *   `readonly T[]` accepts both mutable arrays and `as const` / readonly arrays.
 *
 *   interface SelectProps<T> {
 *     options: readonly T[];
 *     value: T | null;
 *     onChange: (value: T) => void;       -> parent gets the OBJECT back
 *     getLabel: (option: T) => string;
 *     getValue: (option: T) => string;    -> a <select> can only hold strings, so
 *   }                                        we map T -> string and back.
 *
 *   Arrow-function syntax in .tsx:
 *     const List = <T,>(props: ListProps<T>) => ...   // trailing comma, or
 *     const List = <T extends unknown>(props: ListProps<T>) => ...
 *     Plain `<T>` is parsed as a JSX tag in .tsx files.
 *
 * Dry run:
 *   Select options={plans} value={plans[0]}
 *     render: <option value="free">Free</option><option value="pro">Pro</option>, selected "free"
 *   user picks "Pro"
 *     -> e.target.value = "pro" -> options.find(o => getValue(o) === "pro") -> Plan{pro}
 *     -> onChange(Plan{pro})  (typed as Plan, not string)
 *
 * WHY it's better: one component, any item type, full checking and
 * autocomplete at every call site, zero runtime cost.
 */
export interface ListProps<T> {
  items: readonly T[];
  keyExtractor: (item: T) => string | number;
  renderItem: (item: T, index: number) => ReactNode;
  emptyText?: ReactNode;
  label?: string;
}

export function List<T>({ items, keyExtractor, renderItem, emptyText = 'No items', label }: ListProps<T>) {
  if (items.length === 0) return <p>{emptyText}</p>;
  return (
    <ul aria-label={label}>
      {items.map((item, i) => (
        <li key={keyExtractor(item)}>{renderItem(item, i)}</li>
      ))}
    </ul>
  );
}

export interface SelectProps<T> {
  label: string;
  options: readonly T[];
  value: T | null;
  onChange: (value: T) => void;
  getLabel: (option: T) => string;
  getValue: (option: T) => string;
}

export function Select<T>({ label, options, value, onChange, getLabel, getValue }: SelectProps<T>) {
  return (
    <label>
      {label}{' '}
      <select
        value={value === null ? '' : getValue(value)}
        onChange={(e) => {
          const picked = options.find((o) => getValue(o) === e.target.value);
          if (picked !== undefined) onChange(picked); // picked: T
        }}
      >
        {value === null && <option value="">Choose...</option>}
        {options.map((o) => (
          <option key={getValue(o)} value={getValue(o)}>
            {getLabel(o)}
          </option>
        ))}
      </select>
    </label>
  );
}

// Arrow-function form: note the `<T,>` (a bare `<T>` is JSX in a .tsx file).
export const Count = <T,>({ items }: { items: readonly T[] }) => <span>{items.length} items</span>;

// Constrained generic: T must have an `id`, so the key can be read directly.
export function IdList<T extends { id: string | number }>({
  items,
  render,
}: {
  items: readonly T[];
  render: (item: T) => ReactNode;
}) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>{render(item)}</li>
      ))}
    </ul>
  );
}

// Compile-time checks. Never called; `npx tsc --noEmit` fails if any of the
// expect-error lines below stops being an error.
function _compileTimeChecks() {
  const onPlan = (p: Plan) => void p.price;
  return (
    <>
      {/* @ts-expect-error 'fullName' does not exist on User (T inferred from items) */}
      <List items={users} keyExtractor={(u) => u.id} renderItem={(u) => u.fullName} />
      {/* @ts-expect-error keyExtractor must return string | number, not an object */}
      <List items={users} keyExtractor={(u) => u} renderItem={(u) => u.name} />
      {/* @ts-expect-error onChange receives a Plan, so a User handler is rejected */}
      <Select label="x" options={plans} value={null} onChange={(u: User) => u} getLabel={(p) => p.label} getValue={(p) => p.code} />
      {/* OK: explicit type argument */}
      <List<User> items={users} keyExtractor={(u) => u.email} renderItem={(u) => u.email} />
      <Select label="x" options={plans} value={plans[0]} onChange={onPlan} getLabel={(p) => p.label} getValue={(p) => p.code} />
      {/* @ts-expect-error strings have no `id`, so they fail the constraint */}
      <IdList items={['a', 'b']} render={(s) => s} />
    </>
  );
}
void _compileTimeChecks;

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Key by property name instead of a function
 *      interface ListProps<T> { items: T[]; keyField: keyof T; ... }
 *      <li key={String(item[keyField])}>
 *    + Shorter call sites (`keyField="id"`).
 *    - item[keyField] is T[keyof T] (could be an object), so you need String()
 *      or a stricter constraint. Functions are more flexible (composite keys).
 *
 * B) Constrain T instead of passing keyExtractor (IdList above)
 *      function IdList<T extends { id: string | number }>(...)
 *    + Simplest when every item has an id. - Forces a shape on callers.
 *
 * C) Children-as-function instead of renderItem
 *      <List items={users}>{(u) => <b>{u.name}</b>}</List>
 *    Same generics, different ergonomics (render-props pattern).
 *
 * D) Generic + memo / forwardRef
 *    `memo(List)` returns a NON-generic component (T becomes unknown). Fix:
 *      export const MemoList = memo(List) as typeof List;
 *    In React 19, prefer `ref` as a normal prop over forwardRef, which keeps
 *    the generic intact.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: function declaration `function List<T>`,
 * props interface generic over T, callbacks typed with T, and mention the
 * `<T,>` arrow quirk and the memo cast.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "How does TS know what T is? Do callers have to write <List<User>>?"
 *    -> No; T is inferred from the first prop that mentions it (`items`).
 *       Explicit type args are allowed when inference can't work (empty array).
 * 2. "Why can't I write `const List: React.FC<ListProps<T>>`?"
 *    -> There's no T in scope; FC takes a concrete props type. Use a generic
 *       function instead.
 * 3. "Why does `<T>(props) => ...` break in a .tsx file?"
 *    -> `<T>` is parsed as a JSX opening tag. Write `<T,>` or `<T extends unknown>`.
 * 4. "How do you keep the generic after React.memo?"
 *    -> `memo(List) as typeof List`.
 * 5. "How would you type a generic Table<T> with columns?"
 *    -> `columns: { key: keyof T; header: string; render?: (row: T) => ReactNode }[]`,
 *       optionally `{ [K in keyof T]: { key: K; render?: (v: T[K]) => ReactNode } }[keyof T][]`
 *       so each column's render gets the right value type.
 * 6. "What's the difference between unknown and a generic here?"
 *    -> unknown forgets the type (callers must cast); a generic remembers it and
 *       relates props to each other.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `items: any[]` — callbacks lose their types (Approach 1).
 * 2. `unknown[]` + casts at every call site.
 * 3. `<T>` in an arrow component in a .tsx file.
 * 4. Using the array index as key in a generic list — reorders break state.
 *    Make the caller provide a key.
 * 5. Returning only the string id from onChange and making the parent look
 *    the object up again.
 * 6. Wrapping a generic component in memo/forwardRef and silently losing T.
 * 7. Over-constraining (`T extends User`) — then it's not generic any more.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 04-generic-components`
// Types: `npx tsc --noEmit -p .` (the expect-error lines prove the checks).
export default function Demo() {
  const [plan, setPlan] = useState<Plan | null>(null);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: items: any[]</h3>
        {/* `fullName` is a typo for `name`; with any it compiles and renders empty rows */}
        <LooseList items={users} renderItem={(u) => u.fullName} />
      </section>
      <section>
        <h3>Approach 2: List&lt;T&gt; and Select&lt;T&gt;</h3>
        <List
          label="users"
          items={users}
          keyExtractor={(u) => u.id}
          renderItem={(u, i) => `${i + 1}. ${u.name} <${u.email}>`}
        />
        <Select
          label="Plan"
          options={plans}
          value={plan}
          onChange={setPlan}
          getLabel={(p) => `${p.label} ($${p.price})`}
          getValue={(p) => p.code}
        />
        <p data-testid="picked-plan">{plan ? `Picked ${plan.label}, $${plan.price}/mo` : 'No plan yet'}</p>
        <Count items={plans} />
      </section>
    </div>
  );
}
