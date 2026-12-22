# Next.js | Q06: Route Handlers and API routes — app/api/.../route.ts vs pages/api

**Difficulty:** Intermediate
**Interview Importance:** Moderately Asked

## 1. The question
How interviewers phrase it:
- "How do you build an API endpoint in the App Router?"
- "What's the difference between Route Handlers and Pages Router API routes?"
- "When would you use a Route Handler instead of a Server Action?"
- "Are GET Route Handlers cached?"

## How to think about it (mentor notes)
- **What they are really testing:** that you know Route Handlers use the **Web `Request`/`Response` APIs**, export one function per HTTP method, and that you can say *when* an HTTP endpoint is the right tool. With Server Components and Server Actions you need far fewer of them.
- **Structure your answer:** (1) file convention and method exports; (2) reading params, query, body, cookies; (3) caching default by version; (4) use cases; (5) Pages Router comparison.
- **Mention first:** "A `route.ts` in `app/` exports `GET`, `POST` and so on, each taking a Web `Request` and returning a `Response`. It can't sit in the same folder as a `page.tsx`."

## 2. The 30-second answer
> A Route Handler is a `route.ts` file in the `app` directory that exports functions named after HTTP methods — `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS`. Each one receives a Web `Request` (or `NextRequest`) and returns a `Response`, so it's standard Web API code rather than Express-style `req`/`res`. Dynamic segments come in a second argument as `params`, which is a Promise since Next 15. GET handlers were cached by default in Next 14 and aren't since Next 15. I use Route Handlers when something outside my React UI needs an HTTP endpoint: webhooks, a mobile client, OAuth callbacks, file downloads, streaming responses. For my own UI I fetch in Server Components and mutate with Server Actions. The Pages Router equivalent is `pages/api/*.ts` with Node-style `req` and `res`.

## 3. The deep explanation

### 3.1 File structure
```
app/
├── api/
│   ├── posts/
│   │   ├── route.ts            → GET /api/posts, POST /api/posts
│   │   └── [id]/
│   │       └── route.ts        → GET/PATCH/DELETE /api/posts/42
│   └── webhooks/stripe/
│       └── route.ts            → POST /api/webhooks/stripe
├── feed.xml/
│   └── route.ts                → GET /feed.xml   (doesn't have to live under /api)
└── dashboard/
    ├── page.tsx
    └── route.ts                ❌ conflict: page and route in the same segment
```

### 3.2 A full CRUD example
```ts
// app/api/posts/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;          // /api/posts?page=2&q=next
  const page = Number(searchParams.get('page') ?? 1);
  const q = searchParams.get('q') ?? '';
  const posts = await db.post.findMany({
    where: { title: { contains: q } },
    skip: (page - 1) * 20,
    take: 20,
    select: { id: true, title: true, createdAt: true },
  });
  return NextResponse.json({ posts, page });
}

const CreatePost = z.object({ title: z.string().min(3), body: z.string().min(1) });

export async function POST(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const json = await request.json().catch(() => null);
  const parsed = CreatePost.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const post = await db.post.create({ data: { ...parsed.data, authorId: session.userId } });
  return NextResponse.json(post, { status: 201 });
}
```
```ts
// app/api/posts/[id]/route.ts
import { NextResponse } from 'next/server';

type Ctx = { params: Promise<{ id: string }> };   // Next 15+: params is a Promise

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const post = await db.post.findUnique({ where: { id } });
  if (!post) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(post);
}

export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  const session = await getSessionFromRequest(req);
  if (!session) return new Response(null, { status: 401 });
  const { count } = await db.post.deleteMany({ where: { id, authorId: session.userId } });
  return new Response(null, { status: count ? 204 : 404 });
}
```
Next 15.5+ also generates a global `RouteContext<'/api/posts/[id]'>` type helper so you don't have to hand-write `Ctx`. Unsupported methods automatically get `405 Method Not Allowed`.

### 3.3 Reading everything from the request
```ts
import { cookies, headers } from 'next/headers';

export async function POST(request: NextRequest) {
  const body = await request.json();                 // or .text(), .formData(), .arrayBuffer()
  const token = request.cookies.get('token')?.value; // NextRequest helper
  const ua = request.headers.get('user-agent');
  const cookieStore = await cookies();               // also works (async since 15)
  cookieStore.set('last-visit', Date.now().toString(), { httpOnly: true });
  const h = await headers();
  return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
```

### 3.4 Caching by version
| | Next 13–14 | Next 15 | Next 16 (`cacheComponents`) |
| --- | --- | --- | --- |
| `GET` with no dynamic APIs | cached (static at build) | **not cached** | not cached |
| Opt in | default | `export const dynamic = 'force-static'` / `revalidate = N` | `"use cache"` inside a helper function the handler calls |
| Other methods | never cached | never cached | never cached |

```ts
// app/feed.xml/route.ts — static RSS feed (Next 15)
export const dynamic = 'force-static';
export const revalidate = 3600;

export async function GET() {
  const posts = await getPublishedPosts();
  const xml = `<?xml version="1.0"?><rss version="2.0"><channel>${posts
    .map((p) => `<item><title>${escapeXml(p.title)}</title><link>https://acme.com/blog/${p.slug}</link></item>`)
    .join('')}</channel></rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
}
```

### 3.5 Common real-world handlers
```ts
// Webhook: verify signature on the RAW body
export async function POST(req: Request) {
  const raw = await req.text();
  const sig = req.headers.get('stripe-signature')!;
  const event = stripe.webhooks.constructEvent(raw, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  if (event.type === 'checkout.session.completed') await fulfil(event.data.object);
  revalidateTag('orders', 'max');
  return new Response('ok');
}
```
```ts
// Streaming response (e.g. LLM tokens, large CSV)
export async function GET() {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      for (const row of await getRows()) controller.enqueue(encoder.encode(toCsvLine(row)));
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="export.csv"' },
  });
}
```
```ts
// CORS for a public API
const cors = { 'Access-Control-Allow-Origin': 'https://partner.com', 'Access-Control-Allow-Methods': 'GET,POST' };
export function OPTIONS() { return new Response(null, { status: 204, headers: cors }); }
export async function GET() { return Response.json(await getData(), { headers: cors }); }
```
Segment config works here too: `export const runtime = 'nodejs' | 'edge'`, `export const maxDuration = 30` (on platforms that support it).

### 3.6 Pages Router API routes
```ts
// pages/api/posts/[id].ts
import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;                       // string | string[]
  switch (req.method) {
    case 'GET':
      return res.status(200).json(await db.post.findUnique({ where: { id: String(id) } }));
    case 'DELETE':
      await db.post.delete({ where: { id: String(id) } });
      return res.status(204).end();
    default:
      res.setHeader('Allow', ['GET', 'DELETE']);
      return res.status(405).end();
  }
}

export const config = { api: { bodyParser: { sizeLimit: '1mb' } } };
```
| | `pages/api/*.ts` | `app/**/route.ts` |
| --- | --- | --- |
| Signature | one default `handler(req, res)` | named exports per method |
| Request/response | Node `IncomingMessage`/`ServerResponse` helpers | Web `Request`/`Response` (`NextRequest`/`NextResponse`) |
| Method routing | manual `switch (req.method)` | automatic, 405 for others |
| Body parsing | automatic (`req.body`), configurable | explicit `await req.json()` etc. |
| URL | must be under `/api` | anywhere (`/feed.xml`, `/api/...`) |
| Streaming | `res.write` | `ReadableStream` |
| Caching | never | GET cacheable (opt-in since 15) |
| Runtime | Node (edge via config) | Node or edge |

## 4. Alternatives and trade-offs
| Need | Best tool | Why |
| --- | --- | --- |
| Read data for a page you render | Server Component calling the data layer | no HTTP hop, typed, cached |
| Mutation from your own form/button | Server Action | less code, revalidation in the same round-trip |
| Webhook (Stripe, CMS, GitHub) | Route Handler | external caller, needs raw body and a stable URL |
| Mobile app / third-party consumers | Route Handler (or a separate API service) | public HTTP contract |
| Client-side polling / React Query | Route Handler GET | browser needs a URL |
| File download, RSS, `sitemap.xml` | Route Handler (or the metadata file conventions, Q10) | non-HTML responses |
| Heavy, long-running backend logic | separate backend/queue | serverless time limits, scaling independently |

## 5. Interview follow-up questions
1. **Why shouldn't a Server Component `fetch` your own Route Handler?** It's an extra network round-trip to yourself; at build time no server is running, so it fails; and you lose type safety. Import the function the handler uses.
2. **Can `route.ts` and `page.tsx` live together?** Not in the same segment. Put the API under `/api` or in a sibling segment.
3. **How do you get the dynamic `id`?** The second argument: `{ params }`, which is a Promise in Next 15+ (`const { id } = await params`).
4. **How do you set cookies in a Route Handler?** `(await cookies()).set(...)` or `response.cookies.set(...)` on a `NextResponse`.
5. **What changed for GET caching in Next 15?** GET handlers became uncached by default; opt in with `dynamic = 'force-static'` or `revalidate`.
6. **Does proxy/middleware run for Route Handlers?** Yes, if the matcher includes the path — which is why many matchers exclude `api` and the handler checks auth itself.
7. **How would you protect a Route Handler?** Verify the session or API key inside the handler, validate the body, rate-limit, restrict CORS.

## 6. Common mistakes and misconceptions
- **Writing `export default function handler(req, res)` in `app/`** — that's the Pages Router signature.
- **Assuming GET handlers are cached (or not)** without naming the version.
- **Parsing the body before verifying a webhook signature** — signature checks need the raw text.
- **Calling your own API from Server Components** instead of the data layer.
- **Forgetting `await params`** in Next 15+ (and it's required in 16).
- **Building an API route for every form** when a Server Action would do.
- **Returning DB errors or full rows** to public callers.

## 7. Practice
1. Create `app/api/todos/route.ts` with an in-memory array: GET with `?done=true` filtering and POST with Zod validation. **Expected:** `curl -X POST -d '{}'` returns 400 with field errors; a valid body returns 201.
2. Add `app/api/todos/[id]/route.ts` with PATCH and DELETE. Call PUT. **Expected:** 405.
3. Build `app/feed.xml/route.ts` returning XML with `dynamic = 'force-static'`. Run `next build`. **Expected:** the route shows as static (○).
4. Write a Route Handler that streams numbers 1–5 with a 500 ms delay. Open it with `curl -N`. **Expected:** numbers arrive one by one, not all at once.
5. Take one `pages/api` handler from a project you know and convert it to a Route Handler. Write down what changed (signature, body parsing, method routing).
