/**
 * ==========================================================================
 * React 19 Features | Q02: useOptimistic — instant UI with automatic rollback
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build two things that feel instant even though the server is slow:
 *      a) A "Like" button on a post. Every click adds one like (think
 *         Medium's clap button). The count must go up immediately; if the
 *         request fails, that like must be taken back and an error shown.
 *      b) A chat message list. A sent message appears at once, marked
 *         "sending…"; it becomes a normal message when the server confirms,
 *         and disappears (with an error) if sending fails.
 *    First write the like button with plain useState + "snapshot and restore",
 *    find its bug, then rewrite both with React 19's `useOptimistic`.
 *
 *    Example (server takes 1s, request #1 fails, #2 and #3 succeed):
 *      click, click, click   → "Likes: 3" at once
 *      #2 ok, #3 ok, #1 fails → correct final value: "Likes: 2" + error
 *
 *    Constraints: no flicker back to the old value while requests run; the
 *    final number must match what the server actually saved.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "optimistic UI" = show the result you
 *      EXPECT before the server confirms it. The hard part is not showing it,
 *      it is undoing it correctly when it fails — especially when several
 *      requests overlap and finish in any order.
 *    - Ask the interviewer: can requests overlap? Does the server return the
 *      new total (then trust it) or just "ok"? What should a failed message
 *      look like — removed, or kept with a "retry" button?
 *    - Expected output: a component whose displayed value = confirmed server
 *      state + the changes still in flight.
 *    - Solution path: keep TWO things apart: the confirmed state (useState)
 *      and the pending changes. `useOptimistic(confirmed, reducer)` does
 *      exactly that: while an Action is running it shows reducer(confirmed,
 *      pendingChange...), and when the Action ends it drops the pending changes
 *      and shows whatever the confirmed state is now. Rollback is free.
 *    - Edge cases: overlapping requests finishing out of order, a failure in
 *      the middle, unmount during a request, double submit of the same text.
 */
import { startTransition, useOptimistic, useRef, useState, useTransition } from 'react';

export const meta = {
  title: 'useOptimistic — instant UI with automatic rollback',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

// Fake APIs — never touch the network. `shouldFail` lets the demo/test decide.
export function fakeLikeApi({ delay = 800, shouldFail = () => false } = {}) {
  return () =>
    new Promise((resolve, reject) => {
      const fail = shouldFail();
      setTimeout(() => (fail ? reject(new Error('Could not save your like')) : resolve({ ok: true })), delay);
    });
}

let nextId = 100;
export function fakeSendMessage({ delay = 800, shouldFail = () => false } = {}) {
  return (text) =>
    new Promise((resolve, reject) => {
      const fail = shouldFail(text);
      setTimeout(() => {
        if (fail) reject(new Error(`Could not send "${text}"`));
        else resolve({ id: nextId++, text });
      }, delay);
    });
}

// ==========================================================================
// 2. APPROACH 1 — useState + "save a snapshot, restore it on failure"
// ==========================================================================
/*
 * Logic: the pattern most people write first:
 *   const previous = likes;      // snapshot
 *   setLikes(likes + 1);         // optimistic update
 *   try { await api() } catch { setLikes(previous) }   // rollback
 *
 * Code explanation:
 *   - One piece of state holds BOTH the confirmed likes and the optimistic
 *     ones; nothing tells them apart.
 *   - `previous` is captured from the render the click happened in.
 *
 * What's wrong: the snapshot is only correct if no other request ran in
 * between. With overlapping requests, restoring an OLD snapshot also throws
 * away likes that DID succeed.
 *
 * Dry run (3 quick clicks; #2 and #3 succeed, then #1 fails):
 *   click #1  previous=0  likes=1
 *   click #2  previous=1  likes=2
 *   click #3  previous=2  likes=3
 *   #2 ok, #3 ok           likes=3 (nothing to do)
 *   #1 fails → setLikes(0)  ← BUG: the server has 2 likes, the UI shows 0
 *
 * A partial fix is an inverse update: `setLikes(l => l - 1)` on failure. It
 * works for counters, but not for things that have no clean "inverse" (a
 * reordered list, an edited title), and you still carry the error/pending
 * bookkeeping yourself.
 *
 * Renders: one per click + one per failure. Time/space: O(1) per click.
 */
export function ManualLikeButton({ api = fakeLikeApi() }) {
  const [likes, setLikes] = useState(0);
  const [error, setError] = useState(null);

  async function handleClick() {
    const previous = likes; // snapshot from THIS render
    setLikes(likes + 1);
    setError(null);
    try {
      await api();
    } catch (err) {
      setLikes(previous); // restores a snapshot that may be out of date
      setError(err.message);
    }
  }

  return (
    <div>
      <button type="button" onClick={handleClick}>
        Like (manual)
      </button>
      <p>Likes: {likes}</p>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — useOptimistic (confirmed state + pending changes)
// ==========================================================================
/*
 * Why approach 1 can be improved: we need the UI value to be
 *   "confirmed value, plus every change that is still in flight".
 * useOptimistic gives us exactly that formula.
 *
 *   const [optimistic, addOptimistic] = useOptimistic(confirmed, reducer)
 *     - confirmed: the real state (here: likes the server has accepted).
 *     - reducer(currentValue, change) => valueToShow.
 *     - addOptimistic(change) MUST be called inside an Action (startTransition,
 *       a <form action>, or useActionState). Outside one, React warns and the
 *       update is dropped at once.
 *     - While any Action is pending, `optimistic` = confirmed with all queued
 *       changes applied. When the Actions finish, React throws the queued
 *       changes away and `optimistic` === confirmed again. If a request
 *       failed, we simply never added it to `confirmed` → automatic rollback.
 *
 * Code explanation (LikeButton):
 *   - `likes` = confirmed count. On success we do `setLikes(l => l + 1)`
 *     (functional update, so out-of-order successes add up correctly).
 *   - That setState comes AFTER an `await`, so we wrap it in startTransition
 *     again — React 19 cannot yet track that an update after `await` belongs
 *     to the same Action. Without it, the confirmed +1 would render
 *     immediately AND the optimistic +1 would still be applied → a flash of
 *     "one too many".
 *   - Errors are caught and stored as state — no snapshot needed.
 *
 * Dry run (same scenario as approach 1):
 *   click ×3        likes=0, pending [+1,+1,+1] → shows 3
 *   #2 ok, #3 ok    two setLikes(l=>l+1) queued in the Action  → still shows 3
 *   #1 fails        error stored; all Actions done → pending list dropped
 *   final           likes=2 → shows 2  ✔ matches the server
 *
 * Time: O(k) per render to re-apply k pending changes. Space: O(k).
 */
export function OptimisticLikeButton({ api = fakeLikeApi() }) {
  const [likes, setLikes] = useState(0); // confirmed by the server
  const [error, setError] = useState(null);
  const [optimisticLikes, addOptimisticLike] = useOptimistic(likes, (current, delta) => current + delta);
  const [isPending, startLikeTransition] = useTransition();

  function handleClick() {
    startLikeTransition(async () => {
      addOptimisticLike(1); // shown at once
      setError(null);
      try {
        await api();
        startTransition(() => setLikes((l) => l + 1)); // confirm
      } catch (err) {
        startTransition(() => setError(err.message)); // nothing to undo
      }
    });
  }

  return (
    <div>
      <button type="button" onClick={handleClick}>
        Like (useOptimistic)
      </button>
      <p>Likes: {optimisticLikes}</p>
      {isPending && <p>Saving…</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

/*
 * Part (b): message list with a <form action>.
 *
 *   - A form action is already an Action, so addOptimistic can be called
 *     directly inside it (no startTransition needed for the optimistic part).
 *   - The reducer appends `{ ...draft, sending: true }`, so the UI can grey it
 *     out and show "sending…".
 *   - On success the parent's confirmed list gets the server's message (with
 *     its real id). The optimistic copy disappears when the Action finishes,
 *     and the confirmed copy takes its place — no duplicate, no flicker.
 *   - On failure we store an error; the optimistic message vanishes on its own.
 *   - The uncontrolled input is reset by React after the form action
 *     completes, so the textbox is cleared without extra code.
 */
export function OptimisticMessageList({ send = fakeSendMessage(), initialMessages = [] }) {
  const [messages, setMessages] = useState(initialMessages);
  const [error, setError] = useState(null);
  const tempId = useRef(0);
  const [optimisticMessages, addOptimisticMessage] = useOptimistic(messages, (current, draft) => [
    ...current,
    { ...draft, sending: true },
  ]);

  async function sendAction(formData) {
    const text = String(formData.get('text') ?? '').trim();
    if (!text) return;
    addOptimisticMessage({ id: `temp-${tempId.current++}`, text });
    setError(null);
    try {
      const saved = await send(text);
      startTransition(() => setMessages((list) => [...list, saved]));
    } catch (err) {
      startTransition(() => setError(err.message));
    }
  }

  return (
    <div>
      <ul aria-label="messages">
        {optimisticMessages.map((m) => (
          <li key={m.id} style={{ opacity: m.sending ? 0.5 : 1 }}>
            {m.text}
            {m.sending && <small> (sending…)</small>}
          </li>
        ))}
      </ul>
      <form action={sendAction}>
        <input aria-label="message" name="text" defaultValue="" />
        <button type="submit">Send</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Inverse updates with plain useState:
 *      setLikes(l => l + 1); try { await api() } catch { setLikes(l => l - 1) }
 *    + Works in any React version, fixes the counter race.
 *    - Only for operations with an obvious inverse; pending/error by hand.
 *
 * B) Keep a list of pending changes yourself:
 *      const [pending, setPending] = useState([]);  shown = pending.reduce(apply, confirmed)
 *    + This is literally what useOptimistic does — good to explain in an
 *      interview to prove you understand it (the component below).
 *    - More code, and you must remove each pending entry on success AND failure.
 *
 * C) TanStack Query `useMutation` with onMutate / onError / onSettled:
 *      onMutate: snapshot the cache + setQueryData(optimistic)
 *      onError:  setQueryData(snapshot)      onSettled: invalidateQueries()
 *    + The standard answer when the data lives in a query cache shared by
 *      many components; refetch after settle fixes any drift.
 *    - It is "snapshot and restore" again, so it relies on the final refetch
 *      to correct races (cancelQueries in onMutate helps).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: on React 19, useOptimistic (Approach 2).
 * Explain the formula "shown = confirmed + pending", say why the snapshot
 * version breaks with overlapping requests, and mention TanStack Query's
 * onMutate/onError for apps that already use a server-state cache.
 */
export function PendingListLikeButton({ api = fakeLikeApi() }) {
  const [likes, setLikes] = useState(0);
  const [pending, setPending] = useState(0); // number of likes in flight
  const [error, setError] = useState(null);

  async function handleClick() {
    setPending((p) => p + 1);
    setError(null);
    try {
      await api();
      setLikes((l) => l + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending((p) => p - 1);
    }
  }

  return (
    <div>
      <button type="button" onClick={handleClick}>
        Like (pending counter)
      </button>
      <p>Likes: {likes + pending}</p>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "When does the optimistic value go back to the real value?"
 *    -> When the Action (transition) that added it finishes. Overlapping
 *       async Actions are entangled, so it happens when ALL of them finish.
 * 2. "How does rollback work if you never write rollback code?"
 *    -> Optimistic changes are never stored in real state. When the Action
 *       ends React re-renders from the confirmed state; if you didn't confirm
 *       the change, it's gone.
 * 3. "Why wrap the setState after `await` in startTransition?"
 *    -> In React 19 the async context is lost after `await`, so the update
 *       would be urgent and commit early, showing confirmed + optimistic
 *       together (a double count / duplicate message).
 * 4. "What if I call addOptimistic outside a transition?"
 *    -> React warns ("An optimistic state update occurred outside a
 *       transition or action") and the value reverts immediately.
 * 5. "How would you show a failed message with a Retry button instead of
 *    removing it?" -> On failure, add it to the CONFIRMED list with
 *    `{ failed: true }`; Retry calls the action again and removes the failed copy.
 * 6. "Does useOptimistic help with Server Actions in Next.js?"
 *    -> Yes, it's the same hook; the action just happens to run on the server.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Rolling back to a snapshot captured at click time (Approach 1 bug).
 * 2. Calling addOptimistic in a plain onClick without startTransition.
 * 3. Writing the optimistic value into the real state ("setLikes(l+1)" BEFORE
 *    the request) and then also using useOptimistic → double counting.
 * 4. Forgetting startTransition around the setState after `await` → a flash of
 *    the duplicated value.
 * 5. Using the optimistic item's temporary id after success — the server's id
 *    is different; keys must come from the confirmed list.
 * 6. Swallowing the error: optimistic UI hides the delay, so the user MUST be
 *    told when their action did not happen.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
//       Tick "make requests fail", click Like 3 times quickly, untick, click
//       again — compare the final counts in the two columns.
// Tests: `npm test -- 02-useoptimistic`.
export default function Demo() {
  const [failNext, setFailNext] = useState(false);
  const failRef = useRef(false); // read by the fake API when a request starts
  function toggleFail(checked) {
    failRef.current = checked; // refs are written in event handlers, not during render
    setFailNext(checked);
  }
  const [likeApi] = useState(() => fakeLikeApi({ delay: 1500, shouldFail: () => failRef.current }));
  const [send] = useState(() => fakeSendMessage({ delay: 1500, shouldFail: (t) => t.toLowerCase().includes('fail') }));

  return (
    <div>
      <label>
        <input type="checkbox" checked={failNext} onChange={(e) => toggleFail(e.target.checked)} /> make like
        requests fail
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
        <section>
          <h3>Approach 1: snapshot rollback</h3>
          <ManualLikeButton api={likeApi} />
        </section>
        <section>
          <h3>Approach 2: useOptimistic</h3>
          <OptimisticLikeButton api={likeApi} />
        </section>
        <section>
          <h3>Approach 3B: pending counter</h3>
          <PendingListLikeButton api={likeApi} />
        </section>
      </div>
      <h3>Messages (type a message containing "fail" to see the rollback)</h3>
      <OptimisticMessageList send={send} initialMessages={[{ id: 1, text: 'Hi! How are you?' }]} />
    </div>
  );
}
