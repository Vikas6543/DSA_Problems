/**
 * ==========================================================================
 * State Management | Q04: Server state with TanStack Query
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Two components on the same page need the list of todos: a <TodoList/>
 *    and a <TodoCount/> badge. Users can add a todo.
 *      - Fetch todos once and share them (no duplicate requests).
 *      - Show loading / error / background-refetching states.
 *      - After adding a todo, the list and the badge update.
 *      - Explain query keys, staleTime vs gcTime, and invalidation.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: server state is a CACHE of data owned by
 *      the server. It can go stale, many components need it, and requests
 *      should be deduped, retried and refetched. useState + useEffect gives
 *      you none of that; TanStack Query is a cache keyed by `queryKey`.
 *    - Ask the interviewer: how fresh must the data be? Optimistic update or
 *      wait for the server? Pagination? Should it refetch on window focus?
 *    - Expected output: useQuery({ queryKey: ['todos'], queryFn }) in both
 *      components -> 1 request; useMutation + invalidateQueries(['todos']).
 *    - Key concepts:
 *        queryKey   -> identity of the data in the cache (an array, include
 *                      every variable: ['todos', { status, page }]).
 *        staleTime  -> how long data counts as FRESH (default 0). Fresh data
 *                      is served from cache with no refetch.
 *        gcTime     -> how long an UNUSED (no observers) query stays in memory
 *                      before garbage collection (default 5 min). Was called
 *                      cacheTime in v4.
 *        isPending  -> no data yet (first load).  isFetching -> any request in
 *                      flight, including background refetches.
 *    - Edge cases: StrictMode double mount (Query dedupes), errors (retry is
 *      on by default: 3 times — turned off here for a snappy demo), unmount
 *      during fetch (no setState-after-unmount issues), mutation failure.
 */
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

export const meta = {
  title: 'Server state with TanStack Query',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

// ---------- fake server, one per demo section ----------
function createFakeServer(onRequest = () => {}) {
  let todos = [
    { id: 1, title: 'Learn query keys' },
    { id: 2, title: 'Understand staleTime' },
  ];
  let nextId = 3;
  const respond = (label, ms, fn, signal) =>
    new Promise((resolve, reject) => {
      const t = setTimeout(() => {
        onRequest(label); // async, outside render -> safe to setState
        try {
          resolve(fn());
        } catch (e) {
          reject(e);
        }
      }, ms);
      signal?.addEventListener('abort', () => {
        clearTimeout(t);
        reject(new DOMException('Aborted', 'AbortError'));
      });
    });
  return {
    fetchTodos: ({ signal } = {}) => respond('GET /todos', 400, () => todos.map((t) => ({ ...t })), signal),
    addTodo: (title) =>
      respond(`POST "${title}"`, 400, () => {
        if (title.toLowerCase().includes('fail')) throw new Error('Server rejected the todo');
        const todo = { id: nextId++, title };
        todos = [...todos, todo];
        return todo;
      }),
  };
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE: useState + useEffect in every component
// ==========================================================================
/*
 * Logic: each component that needs todos fetches them itself.
 *
 * What's wrong:
 *   - No sharing: TodoList and TodoCount each fetch -> 2 requests (4 under
 *     StrictMode's double effect). N components = N requests.
 *   - After adding, the badge doesn't know -> stale UI unless you lift state
 *     or add a manual "refresh" mechanism.
 *   - Hand-written loading/error/race handling everywhere (the `ignore` flag),
 *     no caching between navigations, no retry, no refetch on focus.
 *
 * Dry run:
 *   mount (StrictMode): List effect x2, Count effect x2 -> 4 GETs (2 ignored)
 *   add "x" -> POST -> List refetches itself -> GET; Count stays at 2 (stale!)
 *
 * Requests: O(components x mounts). Renders: loading + data per component.
 */
function useTodosNaive(server, version) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  useEffect(() => {
    let ignore = false; // prevents a stale response overwriting a newer one
    setState((s) => ({ ...s, loading: true }));
    server
      .fetchTodos()
      .then((data) => !ignore && setState({ data, loading: false, error: null }))
      .catch((error) => !ignore && setState({ data: null, loading: false, error }));
    return () => {
      ignore = true;
    };
  }, [server, version]);
  return state;
}

function NaiveTodoCount({ server }) {
  const { data } = useTodosNaive(server, 0); // never refetches
  return <p>Badge: {data ? data.length : '…'} todos</p>;
}

function NaiveTodoList({ server }) {
  const [version, setVersion] = useState(0);
  const { data, loading, error } = useTodosNaive(server, version);
  const [title, setTitle] = useState('');
  async function add(e) {
    e.preventDefault();
    try {
      await server.addTodo(title);
      setTitle('');
      setVersion((v) => v + 1); // refetch THIS component only
    } catch {
      /* error handling left as an exercise... */
    }
  }
  return (
    <div>
      <form onSubmit={add}>
        <input aria-label="naive new todo" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button disabled={!title}>Add</button>
      </form>
      {loading && <p>Loading…</p>}
      {error && <p role="alert">{error.message}</p>}
      <ul>{data?.map((t) => <li key={t.id}>{t.title}</li>)}</ul>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — TanStack Query: useQuery + useMutation + invalidation
// ==========================================================================
/*
 * Code explanation:
 *   QueryClient: the cache. Created ONCE per demo with useState(() => new
 *     QueryClient(...)) — never at render time without memoizing, or you'd get
 *     a fresh empty cache on every render. Passed down by QueryClientProvider.
 *   useTodos(): a custom hook wrapping useQuery so the key + fn live in one
 *     place: { queryKey: ['todos'], queryFn: ({ signal }) => fetchTodos({ signal }),
 *     staleTime: 10_000 }.
 *     - Both components call it with the SAME key -> one cache entry, one
 *       request; both are "observers" of that entry.
 *     - staleTime 10s: re-mounting within 10s uses the cache with no request.
 *   useMutation({ mutationFn, onSuccess }):
 *     - mutate(title) runs addTodo; isPending/error track the mutation.
 *     - onSuccess -> queryClient.invalidateQueries({ queryKey: ['todos'] })
 *       marks every query whose key STARTS WITH ['todos'] as stale and
 *       refetches the active ones -> list AND badge update together.
 *   isFetching vs isPending: after invalidation, data is still shown
 *     (isPending=false) while isFetching=true -> "Refreshing…" hint.
 *
 * Dry run:
 *   mount (StrictMode): List + Count subscribe to ['todos'] -> 1 GET (deduped)
 *   ~400ms -> both render 2 todos
 *   add "x" -> POST -> onSuccess -> invalidate -> 1 GET -> both show 3
 *   add "fail" -> POST rejects -> mutation.error shown, cache untouched
 *   unmount + remount within gcTime -> data shown instantly from cache;
 *     refetched in the background only if older than staleTime.
 *
 * Requests: 1 per key per staleness window, regardless of how many components.
 */
const todoKeys = { all: ['todos'] };

function useTodos(server) {
  return useQuery({
    queryKey: todoKeys.all,
    queryFn: ({ signal }) => server.fetchTodos({ signal }),
    staleTime: 10_000,
  });
}

function TodoCount({ server }) {
  const { data, isFetching } = useTodos(server);
  return <p>Badge: {data ? data.length : '…'} todos {isFetching && <small>(fetching)</small>}</p>;
}

function TodoList({ server }) {
  const queryClient = useQueryClient();
  const { data, isPending, isFetching, error } = useTodos(server);
  const [title, setTitle] = useState('');
  const addMutation = useMutation({
    mutationFn: (t) => server.addTodo(t),
    onSuccess: () => {
      setTitle('');
      return queryClient.invalidateQueries({ queryKey: todoKeys.all }); // returning keeps isPending until refetched
    },
  });

  if (isPending) return <p>Loading…</p>;
  if (error) return <p role="alert">{error.message}</p>;
  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          addMutation.mutate(title);
        }}
      >
        <input aria-label="new todo" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button disabled={!title || addMutation.isPending}>{addMutation.isPending ? 'Adding…' : 'Add'}</button>
      </form>
      {addMutation.error && <p role="alert" style={{ color: 'crimson' }}>{addMutation.error.message}</p>}
      {isFetching && <small>Refreshing…</small>}
      <ul>{data.map((t) => <li key={t.id}>{t.title}</li>)}</ul>
    </div>
  );
}

export function QueryTodos({ server }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } })
  );
  const [showList, setShowList] = useState(true);
  return (
    <QueryClientProvider client={queryClient}>
      <TodoCount server={server} />
      <button onClick={() => setShowList((s) => !s)}>{showList ? 'Unmount' : 'Remount'} list (cache test)</button>
      {showList && <TodoList server={server} />}
    </QueryClientProvider>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Update the cache directly instead of refetching:
 *      onSuccess: (newTodo) => queryClient.setQueryData(['todos'], (old = []) => [...old, newTodo])
 *    + No extra GET. - You must replicate server logic (sorting, ids).
 *
 * B) Optimistic update (instant UI, rollback on error):
 *      onMutate: async (title) => {
 *        await queryClient.cancelQueries({ queryKey: ['todos'] });
 *        const prev = queryClient.getQueryData(['todos']);
 *        queryClient.setQueryData(['todos'], (old) => [...old, { id: 'temp', title }]);
 *        return { prev };
 *      },
 *      onError: (_e, _v, ctx) => queryClient.setQueryData(['todos'], ctx.prev),
 *      onSettled: () => queryClient.invalidateQueries({ queryKey: ['todos'] }),
 *
 * C) useSuspenseQuery + <Suspense>/<ErrorBoundary>: data is always defined,
 *    loading/error handled by boundaries. prefetchQuery on hover / in route
 *    loaders to avoid waterfalls.
 *
 * D) Other libraries: RTK Query (if you're already on Redux), SWR (smaller,
 *    fewer features). In Next.js App Router, fetch in Server Components first;
 *    use TanStack Query for client-side interactivity (hydrate with
 *    HydrationBoundary).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 with invalidation; mention
 * setQueryData and optimistic updates as the follow-up.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "staleTime vs gcTime?" -> staleTime: how long data is fresh (no
 *    refetch). gcTime: how long unused data stays cached before removal.
 *    Data can be stale but still cached (shown instantly, refetched behind).
 * 2. "When does a stale query refetch?" -> On new mount of an observer,
 *    window refocus, network reconnect (all configurable), on invalidation,
 *    or on a refetchInterval.
 * 3. "Why is the query key an array?" -> It's hashed deterministically and
 *    matched by prefix: invalidate ['todos'] hits ['todos', 1] and
 *    ['todos', { page: 2 }]. Put every input of queryFn in the key.
 * 4. "isPending vs isLoading vs isFetching?" -> isPending: no data yet.
 *    isFetching: a request is in flight. isLoading = isPending && isFetching.
 * 5. "How do you avoid creating QueryClient on every render?" -> Module scope
 *    for a client-only app, or useState(() => new QueryClient()) inside a
 *    component (needed for SSR so each request gets its own cache).
 * 6. "Dependent queries?" -> enabled: !!userId on the second query.
 * 7. "Should server data go into Redux/Zustand too?" -> No; one source of
 *    truth. Derive from the query cache (select option or useMemo).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Missing variables in the key: useQuery({ queryKey: ['todos'], queryFn: () => fetchTodos(page) })
 *    -> page 2 shows page 1's cached data.
 * 2. new QueryClient() in the component body without useState -> cache wiped every render.
 * 3. Copying query data into useState ("to edit it") -> two sources of truth;
 *    the copy goes stale.
 * 4. Expecting staleTime to remove data — that's gcTime.
 * 5. Calling refetch() in a useEffect when a dependency changes — just put
 *    the dependency in the query key.
 * 6. Forgetting that retries (3 by default, with backoff) delay error states in tests.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, open the gallery, add todos on both sides, compare requests.
function DemoSection({ title, render }) {
  const [log, setLog] = useState([]);
  const [server] = useState(() => createFakeServer((r) => setLog((l) => [...l, r])));
  return (
    <section>
      <h3>{title}</h3>
      {render(server)}
      <p>
        Requests ({log.length}): {log.join(' · ')}
      </p>
    </section>
  );
}

export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <DemoSection
        title="Approach 1: useState + useEffect per component"
        render={(server) => (
          <>
            <NaiveTodoCount server={server} />
            <NaiveTodoList server={server} />
          </>
        )}
      />
      <DemoSection title="Approach 2: TanStack Query" render={(server) => <QueryTodos server={server} />} />
    </div>
  );
}
