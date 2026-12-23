# Next.js | Q15: Environment Variables, next.config and Deployment — NEXT_PUBLIC_, Standalone Output, Edge vs Node

**Difficulty:** Intermediate
**Interview Importance:** Moderately Asked

## 1. The question
How interviewers phrase it:
- "How do environment variables work in Next.js? What does the `NEXT_PUBLIC_` prefix do?"
- "Why is my env var `undefined` in the browser?" / "I changed an env var in production and nothing changed — why?"
- "How do you keep API keys secret in a Next.js app?"
- "How would you deploy Next.js outside Vercel, e.g. in Docker?"
- "What's the difference between the Edge and Node.js runtimes?"

## How to think about it (mentor notes)
- **What they are really testing:** the **build time vs run time** distinction. `NEXT_PUBLIC_` values are **string-replaced into the JS bundle at build**; server-only vars are read from `process.env` on the server — at build for static pages, at request time for dynamic ones. Almost every env bug comes from mixing these up.
- **Structure your answer:** (1) loading order of `.env*` files; (2) server vs `NEXT_PUBLIC_` and how inlining works; (3) security (`server-only`, never prefix secrets); (4) runtime vs build-time values and the Docker "build once, deploy many" problem; (5) `next.config.ts` essentials; (6) deployment targets and `output`; (7) runtimes.

## 2. The 30-second answer
> Next loads `.env`, `.env.local`, and the mode-specific `.env.development` / `.env.production` files into `process.env`, with `.env.local` overriding the others and real environment variables winning over all files. By default variables are server-only — they're available in Server Components, Route Handlers, Server Actions and proxy, and are never sent to the browser. If I prefix a variable with `NEXT_PUBLIC_`, Next inlines its value into the client JavaScript at build time, so it's public and frozen for that build — changing it later requires a rebuild. Secrets never get that prefix, and I put code that uses them behind `import 'server-only'`. For self-hosting I set `output: 'standalone'` in `next.config.ts`, which produces a minimal Node server with only the needed `node_modules` — ideal for Docker. Static export (`output: 'export'`) works for sites without server features. Routes run on the Node.js runtime by default; the Edge runtime starts faster and runs close to users but supports only Web APIs, not full Node.

## 3. The deep explanation

### 3.1 The `.env` files
```
.env                 # defaults for all environments            — commit (no secrets)
.env.development     # `next dev`                               — commit
.env.production      # `next build` / `next start`              — commit
.env.test            # NODE_ENV=test (Jest/Vitest)              — commit
.env.local           # local overrides + secrets, all modes except test — GIT-IGNORE
.env.development.local / .env.production.local                  — GIT-IGNORE
```
Priority (first found wins): real `process.env` (shell, Docker, Vercel dashboard) → `.env.$(NODE_ENV).local` → `.env.local` (not in test) → `.env.$(NODE_ENV)` → `.env`.

```bash
# .env.local
DATABASE_URL="postgres://user:pass@localhost:5432/app"
STRIPE_SECRET_KEY="sk_test_..."
NEXT_PUBLIC_API_BASE_URL="https://api.example.com"
NEXT_PUBLIC_POSTHOG_KEY="phc_..."      # public by design
API_URL="$NEXT_PUBLIC_API_BASE_URL/v2" # $VAR expansion is supported
```

### 3.2 Server-only vs `NEXT_PUBLIC_` — what really happens
```tsx
// app/components/Analytics.tsx
'use client';
export function Analytics() {
  console.log(process.env.NEXT_PUBLIC_POSTHOG_KEY); // ✅ "phc_..." — inlined at build
  console.log(process.env.STRIPE_SECRET_KEY);       // empty in the browser ('' or undefined depending on version) — value never shipped
  return null;
}
```
At `next build`, the bundler does a **literal text replacement**:
```js
// source
console.log(process.env.NEXT_PUBLIC_POSTHOG_KEY);
// in the client bundle
console.log("phc_abc123");
```
Consequences:
- The value is **frozen at build time**. Change it in the hosting dashboard → you must **rebuild**.
- Only **direct, static** references are replaced:
```js
process.env.NEXT_PUBLIC_API_BASE_URL        // ✅ replaced
const name = 'NEXT_PUBLIC_API_BASE_URL';
process.env[name]                            // ❌ not replaced → undefined in browser
const { NEXT_PUBLIC_API_BASE_URL } = process.env; // ❌ destructuring isn't replaced
```
- Anyone can read it in DevTools → Sources. `NEXT_PUBLIC_` = "I'm fine with this being public".

Server code:
```ts
// lib/stripe.ts
import 'server-only'; // build error if a client component imports this
import Stripe from 'stripe';
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
```
Validate env at startup so a missing var fails fast (common with `zod` or `@t3-oss/env-nextjs`):
```ts
// env.ts
import { z } from 'zod';
export const env = z
  .object({
    DATABASE_URL: z.string().url(),
    STRIPE_SECRET_KEY: z.string().startsWith('sk_'),
    NEXT_PUBLIC_API_BASE_URL: z.string().url(),
  })
  .parse({
    DATABASE_URL: process.env.DATABASE_URL,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL, // must be referenced statically
  });
```

### 3.3 Build-time vs runtime server values
| Where `process.env.X` is read | When the value is captured |
| --- | --- |
| `NEXT_PUBLIC_X` anywhere | build (inlined) |
| Server code in a **statically prerendered** page | build (the HTML is generated then) |
| Server code in a **dynamic** route (cookies/headers/no-store/`connection()`) | each request (runtime) |
| Route handlers, Server Actions, proxy | at run time |

The Docker problem: "build once, deploy the same image to staging and prod" breaks for `NEXT_PUBLIC_` values and statically rendered pages. Options:
1. Read config on the server at request time and pass it to client components as props (`<Providers apiUrl={process.env.API_URL}>` in a dynamic layout — call `await connection()` from `next/server` to make sure it's evaluated at runtime).
2. Expose a small route handler `/api/config` that returns public config.
3. Build one image per environment (simplest, but slower pipelines).

### 3.4 `next.config.ts` essentials
```ts
// next.config.ts (TypeScript config supported since Next 15)
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',                  // self-hosting in Docker
  reactStrictMode: true,                 // default true in the App Router
  poweredByHeader: false,
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'cdn.acme.com' }],
  },
  async redirects() {
    return [{ source: '/old-blog/:slug', destination: '/blog/:slug', permanent: true }];
  },
  async rewrites() {
    return [{ source: '/api/legacy/:path*', destination: 'https://legacy.acme.com/:path*' }]; // proxy, URL unchanged
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
  serverExternalPackages: ['sharp', '@prisma/client'], // don't bundle these on the server
  experimental: {
    // version-specific flags live here; they change between releases
  },
};

export default nextConfig;
```
Notes: Next 16 made **Turbopack the default** bundler for `next dev` and `next build`, so custom `webpack()` config needs a Turbopack equivalent or an explicit opt-out flag. Next 16 also promoted some flags to top-level (e.g. `reactCompiler`, `cacheComponents`). Always check the upgrade guide for your version.

### 3.5 Deployment targets and `output`
| Target | Command / setting | Server features (SSR, ISR, actions, route handlers, image optimizer) | Notes |
| --- | --- | --- | --- |
| Vercel | git push | all, zero config | made by the Next team; edge network, ISR, image CDN |
| Node server | `next build && next start` | all | needs full `node_modules`; put behind a reverse proxy |
| Docker | `output: 'standalone'` | all | `.next/standalone` contains `server.js` + traced deps |
| Static hosting (S3, GitHub Pages, Nginx) | `output: 'export'` → `out/` | **none** (no SSR, actions, ISR, proxy, dynamic route handlers; images need `unoptimized` or a loader) | dynamic routes only via `generateStaticParams` |
| Other platforms (Netlify, AWS Amplify, Cloudflare via OpenNext) | adapters | most | Next 16 introduced a Build Adapters API (check status for your version) |

Dockerfile with standalone output:
```dockerfile
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG NEXT_PUBLIC_API_BASE_URL          # build-time public value must be present HERE
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
RUN npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static   # NOT included in standalone by default
COPY --from=build /app/public ./public               # NOT included in standalone by default
USER node
EXPOSE 3000
CMD ["node", "server.js"]                             # secrets like DATABASE_URL passed with `docker run -e`
```
Self-hosting gotchas: multiple instances need a **shared cache** for ISR/`revalidateTag` (custom `cacheHandler`), image optimization uses `sharp` (CPU heavy — consider a CDN loader), and set a stable Server Actions encryption key (`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`) and consistent build ids across instances so actions keep working during rolling deploys.

### 3.6 Edge vs Node.js runtime
```ts
// app/api/geo/route.ts
export const runtime = 'edge'; // default is 'nodejs'

export function GET(request: Request) {
  return Response.json({ hello: 'from a nearby edge location' });
}
```
| | Node.js runtime (default) | Edge runtime |
| --- | --- | --- |
| APIs | full Node (`fs`, `crypto`, `net`, native modules) + Web APIs | Web APIs only (`fetch`, `Request`, `Response`, Web Crypto, streams) |
| npm packages | all | only ones that avoid Node APIs |
| Cold start | slower | very fast |
| Location | region(s) you choose | many locations, close to the user |
| Limits | generous | small bundle size and CPU time limits |
| DB access | any driver | HTTP-based drivers only (or connection poolers) |
| ISR / some caching features | supported | limited (varies by version/platform) |
| Typical use | almost everything | lightweight personalisation, geo, redirects |

History worth knowing: middleware used to be Edge-only; Node.js middleware became stable in 15.5, and Next 16's `proxy.ts` runs on Node.js (Q09). The general direction is "Node by default, Edge when you have a specific reason". Data far from the edge function cancels the latency benefit — an edge function talking to a database in one region is often slower than a Node function next to the DB.

### 3.7 Pages Router equivalent
Env vars work identically. Pages Router–only legacy: `publicRuntimeConfig` / `serverRuntimeConfig` in `next.config.js` with `getConfig()` (runtime config, requires `getInitialProps`-style rendering; deprecated and not available in the App Router — removed in newer versions). `export const config = { runtime: 'edge' }` is the Pages Router way to pick a runtime for a page or API route.

## 4. Alternatives and trade-offs

| Need | Do | Don't |
| --- | --- | --- |
| Secret API key | server-only var + `server-only` module | `NEXT_PUBLIC_` prefix |
| Public key that differs per environment, single Docker image | read on server at request time, pass as prop | rely on `NEXT_PUBLIC_` (frozen at build) |
| Public key, per-env builds OK | `NEXT_PUBLIC_` | — |
| Fail fast on missing config | validate with zod at startup | discover `undefined` in production |
| Simplest deploy | Vercel | — |
| Own infra / Kubernetes | `output: 'standalone'` + Docker, shared cache handler | copy the whole repo + full node_modules |
| Pure marketing/docs site, CDN only | `output: 'export'` | use Server Actions or proxy (unsupported) |

## 5. Interview follow-up questions
1. **Why is my `NEXT_PUBLIC_` var still the old value after changing it on the server?** It was inlined at build. Rebuild.
2. **Why is `process.env.MY_KEY` empty in a client component?** It's not prefixed, so it's server-only (by design). Pass the needed value as a prop from a Server Component — if it's safe to expose.
3. **What's in `.next/standalone`?** A minimal `server.js` plus only the `node_modules` files traced as needed. You must copy `.next/static` and `public` yourself (or serve them from a CDN).
4. **Can you use Server Actions with `output: 'export'`?** No — there's no server. Same for proxy, ISR, cookies, dynamic route handlers and the default image optimizer.
5. **When would you choose the Edge runtime?** Small, latency-sensitive logic with no Node dependencies and no far-away DB — geo redirects, A/B bucketing, simple auth token verification.
6. **Should `.env.local` be committed?** No. Commit `.env.example` with names only.
7. **Are env vars available in `next.config.ts`?** Yes, at build/start time via `process.env` — e.g. to set `images.remotePatterns` per environment.

## 6. Common mistakes and misconceptions
- **Prefixing a secret with `NEXT_PUBLIC_`** to "make it work" in a client component — it's now public forever (rotate it).
- **Dynamic access** `process.env[key]` for public vars → undefined in the browser.
- **Expecting runtime changes** to `NEXT_PUBLIC_` values without a rebuild.
- **Forgetting `.next/static` and `public`** in a standalone Docker image → unstyled site, 404 for assets.
- **Committing `.env.local`.**
- **Choosing Edge for everything** and then hitting "module not supported" errors for Node APIs/DB drivers.
- **Static export with Server Actions or `cookies()`** → build errors.
- **Multiple self-hosted instances without a shared cache** → each instance serves a different ISR version.

## 7. Practice
1. Add `SECRET=abc` and `NEXT_PUBLIC_GREETING=hi` to `.env.local`; log both in a client component. **Expected:** `hi` and an empty value. Search the built `.next/static` folder for `hi` and for `abc`. **Expected:** only the public one is found.
2. Build, then change `NEXT_PUBLIC_GREETING` and run `next start` without rebuilding. **Expected:** the old value is still shown.
3. Set `output: 'standalone'`, build, and run `node .next/standalone/server.js` without copying static files. **Expected:** HTML works but CSS/JS assets 404. Copy them. **Expected:** works.
4. Add `export const runtime = 'edge'` to a route handler that imports `fs`. **Expected:** a build error about an unsupported Node.js module.
5. Compare with this repo: Vite exposes only `VITE_`-prefixed vars via `import.meta.env`, also inlined at build — the same idea with a different prefix.
