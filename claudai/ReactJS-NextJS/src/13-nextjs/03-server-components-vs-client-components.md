# Next.js | Q03: Server Components vs Client Components — the "use client" boundary

**Difficulty:** Intermediate
**Interview Importance:** Frequently Asked

## 1. The question
How interviewers phrase it:
- "What is the difference between a Server Component and a Client Component?"
- "What does `"use client"` actually do? Does it mean the component only renders in the browser?"
- "Can a Client Component import a Server Component? How do you put a Server Component inside a Client Component?"
- "What props can you pass from a Server Component to a Client Component?"
- "How do Server Components reduce bundle size?"

## How to think about it (mentor notes)
- **What they are really testing:** whether you understand that `"use client"` marks a **module boundary**, not a single component, and that everything imported below it joins the client bundle. Senior candidates also explain *serialization* (what can cross the boundary) and the *composition* pattern (pass Server Components as `children`).
- **Structure your answer:** (1) default is Server; (2) what each kind can and can't do; (3) the boundary and its rules; (4) composition; (5) bundle impact; (6) when you need each.
- **Mention first:** "In the App Router every component is a Server Component unless it, or a module that imports it, is under a `"use client"` directive. Client Components are *still prerendered to HTML on the server*; the directive means their code is *also* sent to the browser and hydrated."
- **Avoid:** saying "Server Components = SSR". SSR is about producing HTML; Server Components are about *which components run only on the server and never ship JS*. Pages Router SSR has no Server Components at all.

## 2. The 30-second answer
> In the App Router components are Server Components by default. They run only on the server — at build time or per request — can be `async`, can read the database, files and secrets directly, and their code never goes to the browser. What the browser gets is their rendered output in the RSC payload. They can't use state, effects, event handlers, context or browser APIs. When I need interactivity I add `"use client"` at the top of a file; that file and everything it imports become Client Components, which are still prerendered to HTML on the server and then hydrated in the browser. Props crossing from server to client must be serializable — plain data, Dates, Maps, Promises, JSX, and Server Actions are fine; ordinary functions and class instances are not. A Client Component can't import a Server Component, but it can receive one as `children` or another prop. So I keep `"use client"` at the leaves — a button, a form, a chart — and keep pages and layouts on the server to minimise client JavaScript.

## 3. The deep explanation

### 3.1 The two kinds side by side
| | Server Component (default) | Client Component (`"use client"`) |
| --- | --- | --- |
| Where it runs | Server only (build or request) | Server (for initial HTML) **and** browser |
| JS sent to browser | None for the component code | Yes: component code and its imports |
| `async` component / `await` data | Yes | No (use `use(promise)`, React Query, etc.) |
| `useState`, `useReducer`, `useEffect` | No | Yes |
| Event handlers (`onClick`) | No | Yes |
| `useContext` / context providers | No | Yes |
| Browser APIs (`window`, `localStorage`) | No | Yes (inside effects or handlers) |
| DB, file system, secrets, `server-only` libs | Yes | No |
| `cookies()`, `headers()` from `next/headers` | Yes | No |
| Can render the other kind | Yes, imports Client Components freely | Only through props/`children` |

### 3.2 What `"use client"` actually does
```
app/
├── page.tsx              (server)  imports → ProductList, AddToCart
├── ProductList.tsx       (server)  imports → formatPrice
├── AddToCart.tsx         "use client"  imports → Counter, analytics.ts
├── Counter.tsx           (no directive, but imported from a client file → CLIENT)
└── analytics.ts          (imported from a client file → in client bundle)
```
- The directive goes at the **top of the file**, before imports.
- It marks an **entry point** into the client bundle. You don't need it in every client file — only at the boundary. `Counter.tsx` has no directive but becomes client because a client module imports it.
- The same component can be "both": a file without a directive is a Server Component when imported from a server file and a Client Component when imported from a client file. The directive only matters at the boundary.

How a request renders:
```
Server:  render Server Components → RSC payload (a serialized tree: HTML-ish output
         of server components + "slots" pointing at client component modules and their props)
         → also prerender Client Components to HTML
Browser: show HTML immediately → download client JS → hydrate Client Components
         using the RSC payload. Server Components are never hydrated (they have no JS).
On client navigation: only the RSC payload for the new route is fetched; no HTML.
```

### 3.3 Real code: a server page with a client island
```tsx
// app/products/[id]/page.tsx — Server Component
import { db } from '@/lib/db';
import { AddToCart } from './AddToCart';
import { marked } from 'marked'; // heavy lib: runs on the server, 0 KB in the client bundle

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await db.product.findUnique({ where: { id } }); // direct DB access

  return (
    <article>
      <h1>{product!.name}</h1>
      <div dangerouslySetInnerHTML={{ __html: marked(product!.descriptionMd) }} />
      {/* Only this small component ships JS */}
      <AddToCart productId={product!.id} price={product!.price} />
    </article>
  );
}
```
```tsx
// app/products/[id]/AddToCart.tsx — Client Component
'use client';
import { useState } from 'react';

export function AddToCart({ productId, price }: { productId: string; price: number }) {
  const [qty, setQty] = useState(1);
  return (
    <div>
      <button onClick={() => setQty((q) => Math.max(1, q - 1))}>-</button>
      <span>{qty}</span>
      <button onClick={() => setQty((q) => q + 1)}>+</button>
      <button onClick={() => addToCart(productId, qty)}>Add · ${(price * qty).toFixed(2)}</button>
    </div>
  );
}
```

### 3.4 What can cross the boundary (server → client props)
Props from a Server Component to a Client Component are serialized into the RSC payload.

| Allowed | Not allowed |
| --- | --- |
| string, number, bigint, boolean, `null`, `undefined` | ordinary functions / callbacks (`onSelect={() => …}`) |
| plain objects and arrays of allowed values | class instances (`new User()`, Mongoose docs, Prisma `Decimal`) |
| `Date`, `Map`, `Set`, typed arrays, `FormData` | Symbols not created with `Symbol.for` |
| Promises (unwrap in the client with `use()`) | objects with a null prototype from some libs, circular structures with class instances |
| JSX / Server Component elements (as `children` or any prop) | |
| **Server Actions** (functions marked `"use server"`) | |

```tsx
// ❌ Error: Functions cannot be passed directly to Client Components
<FilterPanel onChange={(v) => console.log(v)} />

// ✅ A Server Action is a reference, not a closure, so it can cross
import { saveFilter } from './actions'; // file starts with 'use server'
<FilterPanel onChange={saveFilter} />

// ✅ Pass plain data, not the ORM object
<UserCard user={{ id: user.id, name: user.name }} />  // also avoids leaking passwordHash
```
Everything you pass is **visible in the page source** (the RSC payload is inlined). Never pass a whole DB row "because it's convenient" — pick fields (a DTO). See Q09.

Passing a Promise lets the server start fetching and the client unwrap it while streaming:
```tsx
// page.tsx (server) — don't await; pass the promise
const commentsPromise = getComments(id);
return (
  <Suspense fallback={<p>Loading comments…</p>}>
    <Comments commentsPromise={commentsPromise} />
  </Suspense>
);

// Comments.tsx
'use client';
import { use } from 'react';
export function Comments({ commentsPromise }: { commentsPromise: Promise<Comment[]> }) {
  const comments = use(commentsPromise);
  return <ul>{comments.map((c) => <li key={c.id}>{c.text}</li>)}</ul>;
}
```

### 3.5 The composition pattern — Server inside Client
A Client Component **cannot import** a Server Component (the import would turn it into client code and break things like `await db…`). But it can render one it receives as a prop:
```tsx
// ❌ Modal.tsx ('use client') imports a server component
import { ServerCart } from './ServerCart'; // now bundled for the client — DB code fails
```
```tsx
// ✅ Modal.tsx
'use client';
import { useState } from 'react';
export function Modal({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open cart</button>
      {open && <div role="dialog">{children}</div>}
    </>
  );
}

// ✅ page.tsx (server) composes them
import { Modal } from './Modal';
import { ServerCart } from './ServerCart';
export default function Page() {
  return (
    <Modal>
      <ServerCart /> {/* rendered on the server, passed as already-rendered output */}
    </Modal>
  );
}
```
The server renders `<ServerCart />` first; the client component just places the result. The same trick is how providers work:
```tsx
// app/providers.tsx
'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from './theme';
import { useState } from 'react';

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <ThemeProvider>{children}</ThemeProvider>
    </QueryClientProvider>
  );
}

// app/layout.tsx — stays a Server Component
import { Providers } from './providers';
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
```
Wrapping the tree in a client provider does **not** make the pages inside it client components — `children` were rendered on the server.

### 3.6 Third-party components and guarding server code
```tsx
// app/_components/carousel.tsx — wrap a library that uses hooks but has no "use client"
'use client';
export { Carousel } from 'acme-carousel';
```
```ts
// lib/db.ts
import 'server-only'; // build error if a client module ever imports this file
export const db = new PrismaClient();
```
There is also `client-only` for the reverse (code using `window`). Env vars without `NEXT_PUBLIC_` are empty strings in client bundles (Q15), which is another reason to keep secret-using code behind `server-only`.

### 3.7 Bundle impact — why it matters
```
Page with a markdown renderer, a date library and a "Like" button

All client (Pages Router / everything 'use client'):
  marked (~40 KB) + date-fns (~20 KB used) + page code + LikeButton  → all shipped, all hydrated

Server Components with one client leaf:
  LikeButton (~1 KB) + React runtime                                → shipped
  marked, date-fns, page code                                       → stay on the server
```
Less JS means faster download, parse and hydration — better INP and TBT on slow phones. The rule: **push `"use client"` down to the leaves.** Putting it on a page or layout pulls the entire subtree's imports into the bundle.

### 3.8 Pages Router equivalent
The Pages Router has **no Server Components**. Every component in `pages/` is what the App Router would call a Client Component: server-rendered to HTML (via `getServerSideProps`/`getStaticProps` data) and then fully hydrated, with all its code shipped. Data must be fetched in the page-level data function and drilled down as props. That is the main reason the App Router produces smaller bundles for content-heavy pages.

## 4. Alternatives and trade-offs

| Need | Choose | Why |
| --- | --- | --- |
| Fetch data, access DB/secrets, render static content | Server Component | no JS shipped, direct data access, no client waterfalls |
| `onClick`, `onChange`, state, effects | Client Component | needs the browser |
| Browser APIs (`localStorage`, `IntersectionObserver`) | Client Component | doesn't exist on the server |
| Context provider (theme, React Query) | Client wrapper, rendered from a server layout | Server Components can't create/consume context |
| Heavy library used only for rendering (markdown, syntax highlight) | Server Component | library never reaches the browser |
| Real-time data (live prices, chat) | Client Component (+ initial data from server) | needs subscriptions |
| Shared "both" utility component without hooks | No directive | becomes server or client based on who imports it |

Trade-offs of Server Components: every interaction that needs new server data is a round-trip (navigation, `router.refresh()`, Server Action); you can't keep server-rendered UI "live" without client code; and the mental model is new for teams used to SPAs.

## 5. Interview follow-up questions
1. **Does a Client Component render on the server?** Yes, for the initial HTML. `"use client"` means "also ships to and hydrates in the browser". To render something truly browser-only, use `useEffect` or `dynamic(() => import(...), { ssr: false })` inside a client component (Q13).
2. **Why can't Server Components use `useState`?** They render once per request on the server and have no instance in the browser to re-render; there's nothing to hold state or attach handlers to.
3. **Can Server Components be re-rendered?** Not by state. They re-run on navigation, `router.refresh()`, or after a Server Action calls `revalidatePath`/`revalidateTag`; the new RSC payload merges into the page and client state is preserved.
4. **How do Server Components share data without props drilling?** Each one fetches what it needs; `fetch` GET requests are memoized per request, and `React.cache(fn)` memoizes non-fetch calls like DB queries — so `getUser()` in the layout and in the page runs once.
5. **Can a Client Component be `async`?** No. Async components are a Server Component feature. In the client, use `use(promise)` with Suspense, or a data library.
6. **What's in the RSC payload?** The rendered result of Server Components, placeholders referencing Client Component modules, and their serialized props. It's what's used for client navigation and to reconcile the tree.
7. **Is `"use server"` the opposite of `"use client"`?** No. `"use server"` marks **Server Actions** (functions callable from the client), not Server Components. Server Components need no directive.

## 6. Common mistakes and misconceptions
- **"`use client` = client-side rendering only."** It's still SSR'd. Accessing `window` at render time in a client component crashes on the server.
- **Adding `"use client"` to the root layout or every page** to make an error go away — the whole app becomes client code and you lose the benefits.
- **Passing an event handler from a server page to a client child** — "Functions cannot be passed directly to Client Components". Define the handler inside the client component or pass a Server Action.
- **Passing ORM objects or whole user records as props** — serialization errors (class instances, `Decimal`) and data leaks in the page source.
- **Importing a Server Component into a Client Component** — use `children`/props instead.
- **Thinking a client provider at the root makes everything client** — `children` stay server-rendered.
- **Forgetting `import 'server-only'`** on modules holding secrets or DB access.

## 7. Practice
1. Create a page that renders a markdown string with `marked` in a Server Component and a `LikeButton` client component. Run `next build`. **Expected:** the route's client JS doesn't include `marked` (check with `@next/bundle-analyzer`, Q16).
2. Pass `onClick={() => {}}` from a Server Component to a client button. **Expected:** an error saying functions can't be passed to Client Components. Fix it by moving the handler into the client file.
3. Build a client `Tabs` component that takes `tabs: { label: string; content: React.ReactNode }[]`, and fill `content` with async Server Components from the page. **Expected:** each tab's content is server-rendered; switching tabs works with no extra fetch.
4. Add `import 'server-only'` to `lib/db.ts` and import it from a `"use client"` file. **Expected:** a build error naming the import chain.
5. Compare with this repo's Vite gallery: every component there is a "client component". List three components in `src/` that could be Server Components in a Next app and one that must stay client.
