# Next.js | Q09: Middleware (proxy.ts), Authentication and Protecting Routes and Data

**Difficulty:** Advanced
**Interview Importance:** Frequently Asked

## 1. The question
How interviewers phrase it:
- "How do you implement authentication in a Next.js App Router app?"
- "What is middleware in Next.js, where does it run, and what should and shouldn't it do? What is `proxy.ts`?"
- "How do you protect a page *and* the data behind it? Is middleware enough?"
- "How do you read and set cookies in Server Components, Server Actions and middleware?"
- "Where would you store the session — JWT in a cookie or a database session?"

## How to think about it (mentor notes)
- **What they are really testing:** defence in depth. The weak answer is "check the cookie in middleware and redirect". The strong answer: middleware/proxy does an **optimistic** check (cheap, cookie-only, for redirects/UX); the **real** authorization happens next to the data — in a Data Access Layer, in every Server Action and every Route Handler — because those are all public HTTP endpoints.
- **Structure your answer:** (1) session model (stateless JWT cookie vs DB session); (2) login flow with a Server Action setting an httpOnly cookie; (3) proxy/middleware for optimistic redirects + `matcher`; (4) Data Access Layer with `verifySession()`; (5) Server Actions/Route Handlers re-check; (6) DTOs so you don't leak fields; (7) libraries.
- **Mention first:** "Middleware runs before routing for matched requests. In Next 16 the file is renamed from `middleware.ts` to `proxy.ts`. I use it only for optimistic checks; real auth lives in the data layer."
- **Mention the 2025 CVE** (CVE-2025-29927): a crafted `x-middleware-subrequest` header could skip middleware in self-hosted apps on unpatched versions. It's the perfect illustration of why middleware must never be your only check.

## 2. The 30-second answer
> I keep the session in an encrypted, `httpOnly`, `secure`, `sameSite=lax` cookie — either a signed JWT (stateless) or a session id pointing to a DB row. Login is a Server Action that verifies credentials, creates the session and sets the cookie with `(await cookies()).set(...)`. Middleware — `proxy.ts` since Next 16 — runs before every matched request; I use it with a `matcher` to do a cheap optimistic check: read the cookie, redirect to `/login` if it's missing. But that's only UX. The real check is in a Data Access Layer: a `verifySession()` function wrapped in React `cache()` that every data function calls, and every Server Action and Route Handler calls it again, because they're public POST/GET endpoints anyone can hit directly. Layouts aren't re-rendered on every navigation, so I don't rely on a layout check either. Finally I return DTOs — only the fields the UI needs — so secrets never end up in the RSC payload.

## 3. The deep explanation

### 3.1 Middleware → proxy: what, where, when
```
request ──► proxy.ts / middleware.ts (matched paths) ──► route: page / route handler / action ──► response
             • can redirect, rewrite, set headers/cookies, return a response
             • runs before the cache and the page
```
| | Next 12–15 | Next 16 |
| --- | --- | --- |
| File | `middleware.ts` (root or `src/`) | `proxy.ts` (`middleware.ts` deprecated) |
| Exported function | `middleware` | `proxy` |
| Runtime | Edge by default; Node.js runtime option became stable in 15.5 | Node.js runtime; keep `middleware.ts` if you need Edge (check docs) |
| Migrate | — | `npx @next/codemod@latest middleware-to-proxy` |

Why the rename? The name "middleware" made people think of Express middleware (chainable, per-route, a good place for business logic). Next wants it to be seen as a **network-boundary proxy** in front of the app: lightweight redirects, rewrites, headers. One file, one function, runs for every matched request.

### 3.2 A real proxy for optimistic auth
```ts
// proxy.ts (Next 16) — same code works as middleware.ts with `export function middleware`
import { NextResponse, type NextRequest } from 'next/server';
import { decrypt } from '@/lib/session';

const protectedPrefixes = ['/dashboard', '/settings'];
const authPages = ['/login', '/signup'];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get('session')?.value;
  const session = token ? await decrypt(token) : null; // verify signature only — NO DB call

  const isProtected = protectedPrefixes.some((p) => pathname.startsWith(p));
  if (isProtected && !session?.userId) {
    const url = new URL('/login', request.url);
    url.searchParams.set('from', pathname);
    return NextResponse.redirect(url);
  }

  if (authPages.includes(pathname) && session?.userId) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  const res = NextResponse.next();
  res.headers.set('x-pathname', pathname); // e.g. pass info to the app via headers
  return res;
}

export const config = {
  // Skip static files, images, and API routes that do their own auth
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg)$).*)'],
};
```
`matcher` notes:
- Strings or objects: `matcher: ['/dashboard/:path*', '/settings/:path*']`.
- Values must be **static constants** (analysed at build time) — no variables computed at runtime.
- Objects can add `has` / `missing` conditions (e.g. skip prefetch requests by checking the `next-router-prefetch` header).
- Without a matcher it runs for **every** request including static assets — slow and wasteful.

Other common proxy jobs: i18n locale redirect, A/B test rewrite (`NextResponse.rewrite(new URL('/home-b', request.url))`), geo-based routing, adding security headers / CSP nonce, bot blocking.

What NOT to do in proxy: DB queries per request, heavy logic, fetching user profiles, final authorization decisions. It runs on every navigation including prefetches; keep it to milliseconds.

### 3.3 Sessions: stateless vs database
```ts
// lib/session.ts
import 'server-only';
import { SignJWT, jwtVerify } from 'jose'; // works on Edge and Node
import { cookies } from 'next/headers';

const key = new TextEncoder().encode(process.env.SESSION_SECRET); // never NEXT_PUBLIC_

export async function encrypt(payload: { userId: string; role: string; expiresAt: Date }) {
  return new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('7d').sign(key);
}

export async function decrypt(token: string | undefined) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
    return payload as { userId: string; role: string };
  } catch {
    return null;
  }
}

export async function createSession(userId: string, role: string) {
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const token = await encrypt({ userId, role, expiresAt });
  const cookieStore = await cookies(); // async since Next 15
  cookieStore.set('session', token, {
    httpOnly: true,      // JS can't read it → XSS can't steal it
    secure: true,        // HTTPS only
    sameSite: 'lax',     // basic CSRF protection
    path: '/',
    expires: expiresAt,
  });
}

export async function deleteSession() {
  (await cookies()).delete('session');
}
```
| | Stateless (signed JWT in cookie) | Database session (id in cookie) |
| --- | --- | --- |
| Check cost | verify signature, no DB | DB/Redis lookup |
| Works in proxy/edge | yes | needs an edge-friendly store |
| Revoke a session (logout everywhere, ban) | hard — valid until expiry (use short expiry + refresh) | easy — delete the row |
| Cookie size | grows with payload (~4KB limit) | tiny |
| Typical | small apps, proxy checks | apps needing revocation, audit |

Cookies rules in the App Router:
- **Read** `cookies()` anywhere on the server (Server Components, actions, route handlers). Reading makes the route dynamic.
- **Set/delete** only in Server Actions, Route Handlers, or proxy/middleware — **not** in Server Components (the response headers may already be streaming).

### 3.4 Login with a Server Action
```tsx
// app/login/actions.ts
'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { createSession, deleteSession } from '@/lib/session';
import { db } from '@/lib/db';

const schema = z.object({ email: z.string().email(), password: z.string().min(8) });

export async function login(_prev: { error?: string } | undefined, formData: FormData) {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: 'Invalid input' };

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  const ok = user && (await bcrypt.compare(parsed.data.password, user.passwordHash));
  if (!ok) return { error: 'Wrong email or password' }; // same message for both cases

  await createSession(user.id, user.role);
  redirect('/dashboard'); // throws; must be outside try/catch
}

export async function logout() {
  await deleteSession();
  redirect('/login');
}
```
```tsx
// app/login/page.tsx → renders <LoginForm/> ('use client') with useActionState(login, undefined)
```

### 3.5 The Data Access Layer — the real gate
```ts
// lib/dal.ts
import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { decrypt } from './session';
import { db } from './db';

export const verifySession = cache(async () => {
  const token = (await cookies()).get('session')?.value;
  const session = await decrypt(token);
  if (!session?.userId) redirect('/login');
  return { userId: session.userId, role: session.role };
}); // cache() → runs once per request no matter how many components call it

// DTO: only safe fields leave this module
export async function getCurrentUser() {
  const { userId } = await verifySession();
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return null;
  return { id: user.id, name: user.name, avatarUrl: user.avatarUrl }; // no passwordHash, no email unless needed
}

export async function getInvoice(invoiceId: string) {
  const { userId, role } = await verifySession();
  const invoice = await db.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) return null;
  if (invoice.ownerId !== userId && role !== 'admin') return null; // authorization, not just authentication
  return { id: invoice.id, amount: invoice.amount, status: invoice.status };
}
```
```tsx
// app/dashboard/invoices/[id]/page.tsx
import { notFound } from 'next/navigation';
import { getInvoice } from '@/lib/dal';

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const invoice = await getInvoice((await params).id); // auth check happens inside
  if (!invoice) notFound(); // don't reveal whether it exists for someone else
  return <p>{invoice.amount}</p>;
}
```

### 3.6 Server Actions and Route Handlers are public endpoints
```ts
// app/dashboard/actions.ts
'use server';
import { verifySession } from '@/lib/dal';

export async function deleteInvoice(id: string) {
  const { userId, role } = await verifySession(); // ✅ ALWAYS — the button being hidden is not security
  const invoice = await db.invoice.findUnique({ where: { id } });
  if (!invoice || (invoice.ownerId !== userId && role !== 'admin')) throw new Error('Forbidden');
  await db.invoice.delete({ where: { id } });
  revalidatePath('/dashboard/invoices');
}
```
Anyone can call a Server Action with a crafted POST once they know its id, and Route Handlers are plain URLs. Next does add protections — action ids are encrypted/unguessable, unused actions are removed from the bundle, and actions only accept POST with an Origin check against the Host (CSRF) — but none of that is authorization.

### 3.7 Why not just check in the layout?
```tsx
// ❌ app/dashboard/layout.tsx
export default async function Layout({ children }) {
  const session = await verifySession(); // feels safe…
  return <>{children}</>;
}
```
Problems: layouts **don't re-render on client navigation between sibling pages** (partial rendering), page and layout render in parallel (the page might fetch data anyway), and route handlers/actions under that folder aren't covered. A layout check is fine for UI (showing the user's name) but put the security check in the DAL that the page/data calls.

### 3.8 Libraries
Auth.js (NextAuth v5) — `auth()` helper usable in Server Components, actions and proxy; Clerk, Better Auth, Supabase Auth, Kinde, WorkOS — they all follow the same shape: a cookie session, a proxy helper for redirects, and a server helper (`auth()`, `currentUser()`) you call next to data. In an interview, say you'd use a library for OAuth/password reset/MFA, but explain the layers above.

### 3.9 Pages Router equivalent
| App Router | Pages Router |
| --- | --- |
| `proxy.ts` / `middleware.ts` | same `middleware.ts` (introduced in Next 12) |
| DAL `verifySession()` in Server Components | `getServerSideProps` reads `req.cookies`, returns `{ redirect: { destination: '/login', permanent: false } }` |
| Server Action re-checks session | `pages/api/*` handler re-checks session |
| `cookies()` from `next/headers` | `req.cookies` / `res.setHeader('Set-Cookie', …)` |
| Auth.js `auth()` | `getServerSession(req, res, authOptions)` (NextAuth v4) |
| Client: avoid | `useSession()` + client redirect (flashes protected UI — weak) |

## 4. Alternatives and trade-offs

| Where to check | Strength | Cost | Use it for |
| --- | --- | --- | --- |
| Client (`useEffect` redirect) | none (UI only) | flash of content, data already sent | never as security |
| Proxy/middleware | optimistic, fast | runs on every matched request; bypassable if misconfigured | redirects, "logged in?" check |
| Layout | UI only | not re-run on sibling navigation | showing user info |
| Page / Server Component | real, but per page | easy to forget one | page-level gating |
| **Data Access Layer** | **real, centralised** | one function call per data access | **the source of truth** |
| Server Action / Route Handler | real | must be repeated in each | every mutation / API |

## 5. Interview follow-up questions
1. **Why is middleware alone not enough?** It's coarse (path matching), can be misconfigured by the `matcher`, doesn't run for every way data is accessed, and has had bypass bugs (CVE-2025-29927). Authorization must sit next to the data.
2. **Why `httpOnly` cookie over `localStorage` for tokens?** `localStorage` is readable by any injected script (XSS) and isn't sent with server requests, so Server Components couldn't see it.
3. **How does `React.cache` help auth?** `verifySession()` can be called from the layout, the page and five components; it runs once per request.
4. **Can you set a cookie in a Server Component?** No — only in Server Actions, Route Handlers, or proxy. Server Components may read.
5. **How do you protect against CSRF with Server Actions?** POST-only + Origin/Host check built in, plus `sameSite=lax` cookies. Configure `serverActions.allowedOrigins` when behind proxies with different hosts.
6. **What's role-based authorization here?** Store `role` in the session; check it in the DAL (`if (role !== 'admin') return null`), and optionally use proxy to redirect non-admins from `/admin` for UX.
7. **How do you avoid leaking data to the client?** Return DTOs from the DAL, use `import 'server-only'`, and optionally React's taint APIs (`experimental_taintObjectReference`, behind a Next flag) to make passing a whole object to a client component an error.
8. **What changed in Next 16?** `middleware.ts` → `proxy.ts`, export `proxy`, Node.js runtime; the purpose is narrowed to network-boundary work.

## 6. Common mistakes and misconceptions
- **Only protecting pages, not Server Actions/Route Handlers** — anyone can POST to them.
- **DB calls in middleware/proxy on every request** — slows every navigation and prefetch.
- **A `matcher` that misses a path** (e.g. `/dashboard` but not `/dashboard/settings` — use `:path*`).
- **Storing the JWT in `localStorage`** or a non-`httpOnly` cookie.
- **Putting the auth check only in the layout.**
- **`redirect()` inside `try/catch`** — it works by throwing; the catch swallows it.
- **Returning the full user row to a client component** — `passwordHash` ends up in the page source.
- **Using `NEXT_PUBLIC_SESSION_SECRET`** — it's inlined into the browser bundle (Q15).

## 7. Practice
1. Build `proxy.ts` (or `middleware.ts` on Next ≤15) that redirects `/dashboard/*` to `/login?from=...` without a `session` cookie. **Expected:** visiting `/dashboard/settings` logged out redirects; static assets are untouched.
2. Write `verifySession` with `cache()` and log inside it; call it from a layout and two components. **Expected:** one log per request.
3. Create a Server Action that deletes an item *without* a session check, then call it from a different logged-out browser via the form. **Expected:** it works — the bug. Add `verifySession()`. **Expected:** it now redirects/fails.
4. Return a full user object from a Server Component to a client component and view page source. **Expected:** you can find `passwordHash` in the RSC payload. Fix with a DTO.
5. Think about a client-side `ProtectedRoute` in a React Router SPA (the `src/09-routing/` topic). **Expected:** you can explain that it only hides UI; the data API must still check the token — the same lesson as the DAL.
