# Next.js | Q05: Server Actions and mutations — "use server", forms, revalidation and security

**Difficulty:** Intermediate
**Interview Importance:** Frequently Asked

## 1. The question
How interviewers phrase it:
- "What are Server Actions? How are they different from API routes?"
- "Walk me through submitting a form in the App Router, including validation errors and a pending state."
- "After a mutation, how does the UI get the new data?"
- "Are Server Actions secure? What do you have to check inside them?"

## How to think about it (mentor notes)
- **What they are really testing:** the full mutation loop — form → action → validate → authorise → write → revalidate/redirect → UI update — and the **security** point that a Server Action is a public HTTP endpoint.
- **Structure your answer:** (1) definition; (2) form example with `useActionState`; (3) revalidation and redirect; (4) security checklist; (5) when to prefer a Route Handler.
- **Mention first:** "A Server Action is an async function marked `"use server"`. Next gives it an ID and exposes it as a POST endpoint; the client calls it like a function. So I treat every action like a public API: validate input and check auth inside it."

## 2. The 30-second answer
> A Server Action is an async function marked with `"use server"` that runs on the server but can be called from the client — usually as a form's `action`, or from an event handler. Next creates a POST endpoint behind it, so I don't write an API route or a `fetch`. A form action receives `FormData` and works before JavaScript loads (progressive enhancement). On the client I use React 19's `useActionState` for the returned state, such as validation errors, plus `useFormStatus` or the `isPending` flag for the pending UI. After writing I call `revalidatePath` or `revalidateTag` (or `updateTag` in Next 16) so the server re-renders the affected data, and `redirect()` if needed; the updated RSC payload comes back in the same response. For security, an action is a public endpoint that anyone can call with any arguments. So inside every action I validate the input with something like Zod, check authentication and authorisation, and return only safe data.

## 3. The deep explanation

### 3.1 Defining actions
```ts
// app/posts/actions.ts — file-level directive: every export is a Server Action
'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { verifySession } from '@/lib/dal';   // Q09
import { db } from '@/lib/db';

const PostSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
  body: z.string().trim().min(1, 'Body is required'),
});

export type FormState = {
  errors?: { title?: string[]; body?: string[] };
  message?: string;
  values?: { title: string; body: string };
};

export async function createPost(prevState: FormState, formData: FormData): Promise<FormState> {
  // 1. Authenticate — never trust that the button was only shown to logged-in users
  const session = await verifySession();
  if (!session) return { message: 'Please sign in.' };

  // 2. Validate — FormData is untrusted user input
  const raw = { title: String(formData.get('title') ?? ''), body: String(formData.get('body') ?? '') };
  const parsed = PostSchema.safeParse(raw);
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, values: raw };
  }

  // 3. Mutate — expected failures become return values, not thrown errors
  let post;
  try {
    post = await db.post.create({ data: { ...parsed.data, authorId: session.userId } });
  } catch {
    return { message: 'Database error. Please try again.', values: raw };
  }

  // 4. Revalidate + redirect — outside try/catch (redirect throws on purpose)
  revalidatePath('/posts');
  redirect(`/posts/${post.id}`);
}
```
Inline form (only inside a **Server Component**):
```tsx
// app/posts/[id]/page.tsx
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  async function deletePost() {
    'use server';
    const session = await verifySession();
    if (!session) throw new Error('Unauthorized');
    await db.post.delete({ where: { id, authorId: session.userId } }); // authorise by owner
    revalidatePath('/posts');
    redirect('/posts');
  }
  return <form action={deletePost}><button>Delete</button></form>;
}
```
Client Components can't define actions inline — they import them from a `"use server"` file or receive them as props.

### 3.2 The form with validation errors and pending state
```tsx
// app/posts/new/NewPostForm.tsx
'use client';
import { useActionState } from 'react';
import { createPost, type FormState } from '../actions';

const initial: FormState = {};

export function NewPostForm() {
  const [state, formAction, isPending] = useActionState(createPost, initial);

  return (
    <form action={formAction}>
      <label htmlFor="title">Title</label>
      <input id="title" name="title" defaultValue={state.values?.title} aria-describedby="title-error" />
      {state.errors?.title && <p id="title-error" role="alert">{state.errors.title[0]}</p>}

      <label htmlFor="body">Body</label>
      <textarea id="body" name="body" defaultValue={state.values?.body} />
      {state.errors?.body && <p role="alert">{state.errors.body[0]}</p>}

      {state.message && <p role="alert">{state.message}</p>}
      <button disabled={isPending}>{isPending ? 'Saving…' : 'Publish'}</button>
    </form>
  );
}
```
- `useActionState(action, initialState)` (from `react`) wraps the action; the action's signature becomes `(prevState, formData)`. It replaced `useFormState` from `react-dom` (Next 14 / React canary).
- React 19 resets uncontrolled form fields after a successful action — returning `values` and using `defaultValue` keeps what the user typed when validation fails.
- `useFormStatus()` (from `react-dom`) gives `{ pending }` to a child component like a reusable `<SubmitButton>`.
- `useOptimistic` shows the result before the server answers (see `src/08-react-19-features`).

### 3.3 Calling actions outside forms and passing extra arguments
```tsx
'use client';
import { useTransition } from 'react';
import { toggleLike } from './actions';

export function LikeButton({ postId, liked }: { postId: string; liked: boolean }) {
  const [isPending, startTransition] = useTransition();
  return (
    <button disabled={isPending} onClick={() => startTransition(() => toggleLike(postId))}>
      {liked ? 'Unlike' : 'Like'}
    </button>
  );
}
```
```tsx
// Bind a value instead of a hidden input
const updateWithId = updateUser.bind(null, user.id);
<form action={updateWithId}>…</form>
// action signature: updateUser(userId: string, formData: FormData)
```
Bound arguments and closed-over variables of inline actions are encrypted by Next. But the caller can still call the action itself with *any* ID, so authorise anyway.

### 3.4 How the UI updates
```
submit → POST to the current URL with the action ID header and the encoded args
       → action runs: validate, authorise, mutate, revalidatePath/Tag
       → ONE response: action return value + the new RSC payload for the affected route
       → React merges the payload; client state (inputs, scroll) is preserved
```
Without revalidation the action still runs, but the page shows stale data. Next 16 also adds `refresh()` from `next/cache`, which refreshes the client router from inside an action without invalidating any tag.

### 3.5 Security checklist (interviewers love this)
| Risk | What to do |
| --- | --- |
| Anyone can POST to the action with any arguments | **Authenticate** inside the action, not just in the page or proxy |
| User edits another user's record | **Authorise**: `where: { id, ownerId: session.userId }`, role checks |
| Malformed or malicious input | **Validate** with Zod/Valibot; types in TS are not runtime checks |
| Hidden inputs / bound IDs tampered with | Treat them as input; re-check ownership |
| Leaking data in the return value | Return only what the UI needs (no stack traces, no full rows) |
| CSRF | Actions only accept POST, and Next compares `Origin` with `Host`; add `serverActions.allowedOrigins` behind proxies; use `SameSite` cookies |
| Large payload abuse | `serverActions.bodySizeLimit` (default 1 MB) |
| Rate abuse (login, signup) | Rate-limit by IP or user inside the action |

Next's built-in protections help: action IDs are unguessable and re-generated per build, unused actions are removed from the bundle, and closures are encrypted. None of these replace auth and validation — **an exported action is reachable even if no page renders its form**.

### 3.6 Server Action vs Route Handler
| | Server Action | Route Handler (Q06) |
| --- | --- | --- |
| Caller | your own React UI | anyone: mobile app, webhook, third party |
| HTTP method | POST only | any |
| URL | internal, generated | stable, public, documented |
| Progressive enhancement | yes (forms work without JS) | no |
| Revalidation + new UI in one round-trip | yes | no (client must refresh) |
| Good for data fetching | no — actions run one at a time and aren't cached | yes (GET) |

### 3.7 Pages Router equivalent
No Server Actions. The pattern was: a client form with `onSubmit` → `fetch('/api/posts', { method: 'POST' })` → `pages/api/posts.ts` validates and writes → client calls `router.replace(router.asPath)` or mutates SWR/React Query cache, or `res.revalidate()` for ISR pages.
```ts
// pages/api/posts.ts
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).end();
  const session = await getSession(req);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });
  const parsed = PostSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  const post = await db.post.create({ data: { ...parsed.data, authorId: session.userId } });
  res.status(201).json(post);
}
```

## 4. Alternatives and trade-offs
| Approach | Pros | Cons |
| --- | --- | --- |
| Server Action + `useActionState` | no API boilerplate, typed end to end, progressive enhancement, revalidation built in | POST only, sequential, tied to Next/React, easy to forget it's public |
| Route Handler + `fetch` / React Query mutation | explicit HTTP contract, reusable by other clients | more code, manual cache invalidation |
| Client-only mutation to a separate backend | backend team owns the API | no server-side revalidation; must refresh manually |
| Libraries (`next-safe-action`, tRPC) | middleware for auth/validation, typed errors | extra dependency |

## 5. Interview follow-up questions
1. **Why must `redirect()` be outside `try/catch`?** It throws a special `NEXT_REDIRECT` error that Next catches; a `catch` swallows it. Use `unstable_rethrow(err)` if you must catch broadly.
2. **Can Server Actions be used for fetching data?** Technically yes, but don't: they run sequentially per client, use POST (no caching), and add latency. Fetch in Server Components.
3. **What should be thrown vs returned?** Return expected errors (validation, "email taken") as state; throw unexpected ones to hit `error.tsx`.
4. **How does a form work without JavaScript?** In a Server Component the `<form action={fn}>` renders a real POST form with the action ID. The browser submits it natively, and the server runs the action and returns the new page.
5. **Can you call a Server Action from `useEffect`?** You can, but it's a smell; actions are for mutations triggered by the user.
6. **How do you show optimistic UI?** `useOptimistic(state, updateFn)`, called inside the transition before awaiting the action.
7. **What's `updateTag` vs `revalidateTag` in Next 16?** `updateTag` (actions only) expires the tag immediately so the user sees their own write; `revalidateTag(tag, 'max')` marks it stale with stale-while-revalidate for other visitors.

## 6. Common mistakes and misconceptions
- **Checking auth only in the page/proxy and not in the action.**
- **Trusting TypeScript types for runtime input** — `formData.get('price')` is `string | File | null`.
- **Wrapping `redirect()` in try/catch.**
- **Forgetting `revalidatePath`/`revalidateTag`** — mutation succeeds, UI is stale.
- **Returning full DB rows or error objects** to the client.
- **Defining `'use server'` functions inside a Client Component file** — not allowed; put them in a separate file.
- **Putting `'use server'` at the top of a utility file that exports non-async values** — every export must be an async function.

## 7. Practice
1. Build a "new post" form with `useActionState`, Zod validation and field errors. **Expected:** submitting an empty title shows the error and keeps the body text; valid data redirects to the new post.
2. Disable JavaScript in DevTools and submit a form whose action is defined in a Server Component. **Expected:** it still works (full page POST).
3. Call your exported `deletePost(id)` from the browser console via a crafted request (or from another user's session). **Expected:** before adding an ownership check, it deletes someone else's post; after it, it returns "Unauthorized".
4. Add `useOptimistic` to a like button. **Expected:** the count changes instantly and rolls back if the action throws.
5. Compare with `src/08-react-19-features/01-actions-and-useactionstate.jsx` in this repo: the same `useActionState` API, but there the "action" is a client function; in Next it runs on the server.
