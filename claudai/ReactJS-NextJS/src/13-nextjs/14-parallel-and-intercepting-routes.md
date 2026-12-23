# Next.js | Q14: Parallel Routes and Intercepting Routes — @slot, default.tsx and the (.)photo Modal Pattern

**Difficulty:** Advanced
**Interview Importance:** Less Common

## 1. The question
How interviewers phrase it:
- "What are parallel routes? What is a slot (`@folder`)?"
- "What are intercepting routes and what is the `(.)` convention?"
- "How would you build an Instagram-style photo modal that has its own URL, shows as a modal when clicked from the feed, and as a full page when the URL is opened directly or refreshed?"
- "What is `default.tsx` for and why do I get a 404 on refresh?"

## How to think about it (mentor notes)
- **What they are really testing:** advanced App Router routing — that you understand **soft vs hard navigation**, because both features behave differently depending on whether the user navigated client-side (`<Link>`) or loaded the URL directly. The modal pattern is the classic question that combines both.
- **Structure your answer:** (1) parallel routes: slots are extra props on the layout, each with independent navigation and loading/error states; (2) `default.tsx` and the soft/hard navigation rule; (3) intercepting routes: show a different route's content in the current layout on soft navigation; (4) combine them for the modal; (5) closing the modal and edge cases.
- **Mention first:** "A folder starting with `@` is a slot. It doesn't change the URL; the parent layout receives it as a prop next to `children`. An intercepting folder like `(.)photo` catches a soft navigation to `/photo/…` and renders it inside the current layout instead."

## 2. The 30-second answer
> Parallel routes let one layout render several pages at once. Each `@name` folder is a slot, passed to the parent layout as a prop with the same name; `children` is an implicit slot. Slots don't affect the URL, can have their own `loading.tsx` and `error.tsx`, and can be shown conditionally — for example `@admin` vs `@user` dashboards based on role. On a client-side navigation, a slot that doesn't match the new URL keeps showing what it had; on a hard load or refresh Next can't know that state, so it renders the slot's `default.tsx` — or a 404 if there isn't one. Intercepting routes use `(.)`, `(..)`, `(..)(..)` or `(...)` to catch a client-side navigation to another route and render it in the current context. Combined, `@modal/(.)photo/[id]/page.tsx` shows the photo in a modal over the feed when you click a link, while `/photo/[id]/page.tsx` still renders the full page on refresh or a shared link. The modal closes with `router.back()`.

## 3. The deep explanation

### 3.1 Parallel routes: slots
```
app/dashboard/
├── layout.tsx            receives { children, analytics, team }
├── page.tsx              → children        at /dashboard
├── @analytics/
│   ├── page.tsx          → analytics       at /dashboard
│   ├── loading.tsx       (independent loading state)
│   └── error.tsx         (independent error boundary)
└── @team/
    ├── page.tsx          → team            at /dashboard
    └── settings/
        └── page.tsx      → team            at /dashboard/settings
```
```tsx
// app/dashboard/layout.tsx
export default function DashboardLayout({
  children,
  analytics,
  team,
}: {
  children: React.ReactNode;
  analytics: React.ReactNode;
  team: React.ReactNode;
}) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
      <main>{children}</main>
      <aside>
        {analytics} {/* streams in on its own; its error doesn't break the page */}
        {team}
      </aside>
    </div>
  );
}
```
Why use slots instead of just importing components?
- Each slot is a **route segment**: it gets its own `loading.tsx`, `error.tsx`, and can **navigate independently** (`/dashboard/settings` changes only the `@team` slot).
- **Conditional rendering by role or state:**
```tsx
// app/dashboard/layout.tsx
import { verifySession } from '@/lib/dal';
export default async function Layout({ admin, user }: { admin: React.ReactNode; user: React.ReactNode }) {
  const { role } = await verifySession();
  return role === 'admin' ? admin : user;
}
```
(The data inside the admin slot must still be protected in the DAL — Q09.)

Slots are **not** URL segments: `/dashboard/@team/settings` is not a URL; it's `/dashboard/settings`.

### 3.2 `default.tsx` and soft vs hard navigation
```
User at /dashboard, then clicks <Link href="/dashboard/settings">   (SOFT navigation)
  children:   no /dashboard/settings page in children?  → keeps showing current page
  @team:      has settings/page.tsx                      → renders it
  @analytics: no settings page                           → keeps showing current content

User refreshes /dashboard/settings                                   (HARD navigation)
  Next has no memory of the previous state. For each slot without a match:
  → renders that slot's default.tsx
  → no default.tsx? → the whole route 404s
```
```tsx
// app/dashboard/@analytics/default.tsx
export default function Default() {
  return null; // or the same content as page.tsx
}
// app/dashboard/default.tsx — fallback for the implicit `children` slot
```
> Version note: Next 16 made `default.js` **required** for every parallel route slot — the build fails instead of 404ing at runtime. In earlier versions a missing default only showed up as a 404 on refresh.

### 3.3 Intercepting routes
Interception lets you load a route from elsewhere in the app **inside the current layout** during a soft navigation.

| Convention | Matches | Like |
| --- | --- | --- |
| `(.)folder` | a segment on the **same level** | `./` |
| `(..)folder` | one level **above** | `../` |
| `(..)(..)folder` | two levels above | `../../` |
| `(...)folder` | from the **root** `app` | `/` |

The levels count **route segments, not file-system folders**: slots (`@modal`) and route groups (`(shop)`) don't count. This is the most confusing part — e.g. `app/@modal/(.)photo` intercepts `/photo` because `@modal` isn't a segment, so `photo` is at the same level.

### 3.4 The photo modal pattern (the classic question)
Requirements: clicking a photo in the feed opens a modal and the URL becomes `/photo/42`; the feed stays visible behind it; Back closes the modal; refresh or opening the shared link shows a full photo page; forward navigation re-opens the modal.

```
app/
├── layout.tsx                 renders {children} and {modal}
├── page.tsx                   the feed  (/)
├── photo/
│   └── [id]/
│       └── page.tsx           FULL PAGE  — hard navigation / refresh / shared link
└── @modal/
    ├── default.tsx            returns null — no modal by default
    ├── [...catchAll]/
    │   └── page.tsx           returns null — closes modal on other soft navigations
    └── (.)photo/
        └── [id]/
            └── page.tsx       MODAL — soft navigation from inside the app
```
```tsx
// app/layout.tsx
export default function RootLayout({ children, modal }: { children: React.ReactNode; modal: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        {modal}
      </body>
    </html>
  );
}
```
```tsx
// app/page.tsx — the feed
import Link from 'next/link';
import { getPhotos } from '@/lib/photos';

export default async function Feed() {
  const photos = await getPhotos();
  return (
    <ul style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
      {photos.map((p) => (
        <li key={p.id}>
          <Link href={`/photo/${p.id}`}>       {/* soft navigation → intercepted */}
            <img src={p.thumbUrl} alt={p.alt} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
```
```tsx
// app/photo/[id]/page.tsx — full page
import { notFound } from 'next/navigation';
import { getPhoto } from '@/lib/photos';

export default async function PhotoPage({ params }: { params: Promise<{ id: string }> }) {
  const photo = await getPhoto((await params).id);
  if (!photo) notFound();
  return (
    <main>
      <img src={photo.url} alt={photo.alt} />
      <h1>{photo.title}</h1>
      <p>{photo.description}</p>
    </main>
  );
}
```
```tsx
// app/@modal/(.)photo/[id]/page.tsx — intercepted version (Server Component)
import { getPhoto } from '@/lib/photos';
import { Modal } from './Modal';

export default async function PhotoModal({ params }: { params: Promise<{ id: string }> }) {
  const photo = await getPhoto((await params).id);
  if (!photo) return null;
  return (
    <Modal>
      <img src={photo.url} alt={photo.alt} style={{ maxWidth: '80vw' }} />
    </Modal>
  );
}
```
```tsx
// app/@modal/(.)photo/[id]/Modal.tsx
'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

export function Modal({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!dialogRef.current?.open) dialogRef.current?.showModal(); // native dialog: focus trap + Esc
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={() => router.back()}   // Esc key → history back → URL returns to the feed
      onClick={(e) => e.target === dialogRef.current && router.back()} // backdrop click
      aria-label="Photo"
    >
      {children}
      <button onClick={() => router.back()}>Close</button>
    </dialog>
  );
}
```
```tsx
// app/@modal/default.tsx and app/@modal/[...catchAll]/page.tsx
export default function Nothing() {
  return null;
}
```
Behaviour trace:
```
1. At /            click photo 42  → soft nav → (.)photo/[id] intercepts → modal over feed, URL /photo/42
2. Press Back      → URL /           → @modal falls back (default / catch-all) → modal gone, feed state intact
3. Press Forward   → URL /photo/42   → soft nav again → modal re-opens
4. Refresh         → hard nav        → NO interception → app/photo/[id]/page.tsx full page;
                                        @modal renders default.tsx (null)
5. Share link      → same as refresh → full page
```
Why the `[...catchAll]` route in `@modal`? Without it, when you soft-navigate from the modal to another page (e.g. click a link inside it to `/profile`), the `@modal` slot has no match and keeps showing the photo — the modal would stay open. The catch-all returns `null` for any other URL. (Alternatively, render the modal conditionally with `useSelectedLayoutSegment('modal')`.)

### 3.5 Other uses
- Login modal: `@auth/(.)login` over the current page, `/login` as a full page on refresh.
- Shopping cart / quick view drawer: `(.)product/[id]` in a side sheet.
- Tabs within a dashboard section with independent sub-navigation (parallel routes only).
- Split views (inbox list + message) where each pane has its own loading/error state.

### 3.6 Pages Router equivalent
There's no built-in equivalent. The old pattern (the "Nextgram" example) used a query param and `as`:
```tsx
// pages/index.tsx (Pages Router)
router.push(`/?photoId=${id}`, `/photo/${id}`, { shallow: true }); // URL shows /photo/42
// render <Modal> when router.query.photoId exists; pages/photo/[id].tsx handles refresh
```
It works but is manual and fragile (the "as" URL and the real route can diverge). In a plain SPA (React Router) the equivalent is the "background location" pattern: store the previous location in `location.state` and render two `<Routes>`.

## 4. Alternatives and trade-offs

| Approach | URL changes / shareable | Back button closes | Refresh shows | Complexity |
| --- | --- | --- | --- | --- |
| Local state `useState(open)` | no | no | modal gone | low |
| Query param `?photo=42` + client modal | yes | yes | modal (needs client logic) | medium |
| Parallel + intercepting routes | yes, clean `/photo/42` | yes | full page (good for SEO/sharing) | higher |

| Feature | Use when | Avoid when |
| --- | --- | --- |
| Parallel routes | independent sections with own loading/error/navigation; role-based layouts | a simple component would do — slots add files and `default.tsx` rules |
| Intercepting routes | a route should appear in context (modal/drawer) when navigated to, but be a full page when loaded directly | the modal has no meaningful standalone URL |

## 5. Interview follow-up questions
1. **Why do I get a 404 on refresh with parallel routes?** A slot has no match for the URL on a hard navigation and no `default.tsx`. Add one (required in Next 16).
2. **Does interception happen when the user pastes the URL?** No — only on soft (client-side) navigation. Hard loads render the real route.
3. **Do `(..)` levels count `@slot` folders?** No. They are based on route segments; slots and route groups are ignored.
4. **How do you close the intercepted modal?** `router.back()` so the history entry is removed. `router.push('/')` would add a new entry, so Back would reopen the modal.
5. **Is `children` a slot?** Yes — an implicit slot; it may need `app/.../default.tsx` too.
6. **Can slots have their own loading and error UI?** Yes, which is one main reason to use them: one slow/failed widget doesn't block or break the page.
7. **How would you make the modal accessible?** Use `<dialog>` with `showModal()` (focus trap, Esc, inert background), label it, and return focus to the trigger on close.

## 6. Common mistakes and misconceptions
- **Missing `default.tsx`** for slots (including `children`) → 404 on refresh / build error in Next 16.
- **Counting file-system folders** in `(..)` instead of route segments.
- **Closing with `router.push`** instead of `router.back()`.
- **No catch-all in `@modal`** → modal stays open after navigating elsewhere.
- **Thinking `@slot` changes the URL.**
- **Testing interception by refreshing** — refresh is a hard navigation; it should show the full page.
- **Using these features when local state would do** — more files and more edge cases.

## 7. Practice
1. Build the `@analytics` + `@team` dashboard with a 2s delay in `@analytics/page.tsx` and its own `loading.tsx`. **Expected:** the main page shows immediately; analytics streams in after 2s.
2. Add `@team/settings/page.tsx`, navigate to `/dashboard/settings` with a Link, then refresh. **Expected:** soft nav keeps the analytics content; refresh 404s (or fails the build in Next 16) until you add `@analytics/default.tsx` and `app/dashboard/default.tsx`.
3. Implement the photo modal exactly as in 3.4. **Expected:** the 5-step behaviour trace holds.
4. Remove `[...catchAll]` and click a link inside the modal to another page. **Expected:** the modal stays visible — explain why, then restore the catch-all.
