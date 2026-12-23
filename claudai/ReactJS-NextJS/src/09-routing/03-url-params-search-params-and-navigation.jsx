/**
 * ==========================================================================
 * Routing | Q03: URL params, search params and navigation — the URL as state
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a product catalogue:
 *      /products?category=books&q=react&sort=price  → filtered list
 *      /products/:id                                → detail page
 *    Requirements:
 *      - Filters (category, search text, sort) live in the URL, so a filtered
 *        view can be shared, refreshed, and restored with the Back button.
 *      - The detail page reads :id from the URL, handles an unknown id, and
 *        has "Back to results" and "Next product" buttons.
 *
 *    Example: filter books → open "Learning React" (/products/3) → Back →
 *    the list is still filtered to books with the same search text.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "URL as state". Anything a user would
 *      want to bookmark or share (filters, page number, selected tab) belongs
 *      in the URL, not in useState. Path params identify a RESOURCE
 *      (/products/3); search params describe a VIEW of it (?sort=price).
 *    - Ask the interviewer: which filters must be shareable? Should typing in
 *      the search box create history entries? Defaults in the URL or omitted?
 *    - Expected output: a list that derives its filtered data from
 *      useSearchParams(), and a detail page using useParams() + useNavigate().
 *    - Solution path: read params → derive `visible` during render (no
 *      effect, no duplicated state) → update the URL on change with
 *      setSearchParams (replace while typing) → links/navigate to details.
 *    - Edge cases: params are always STRINGS (or null) — parse numbers; an
 *      invalid value (?sort=banana) should fall back to a default; unknown
 *      :id → not-found UI; empty values should be removed from the URL.
 */
import { useState } from 'react';
import {
  Link,
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router';

export const meta = {
  title: 'URL params, search params and navigation — the URL as state',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

const box = { border: '1px solid #ccc', padding: 8, borderRadius: 6 };

const PRODUCTS = [
  { id: 1, name: 'Mechanical keyboard', category: 'tech', price: 90 },
  { id: 2, name: 'USB-C hub', category: 'tech', price: 35 },
  { id: 3, name: 'Learning React', category: 'books', price: 40 },
  { id: 4, name: 'You Don’t Know JS', category: 'books', price: 25 },
  { id: 5, name: 'Desk lamp', category: 'home', price: 30 },
  { id: 6, name: 'React Hooks in Action', category: 'books', price: 45 },
];
const SORTS = ['name', 'price'];

function filterProducts({ category, q, sort }) {
  return PRODUCTS.filter((p) => (category ? p.category === category : true))
    .filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (sort === 'price' ? a.price - b.price : a.name.localeCompare(b.name)));
}

function AddressBar() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  return (
    <p>
      <button onClick={() => navigate(-1)}>Back</button> <code>{pathname + search}</code>
    </p>
  );
}

function Filters({ category, q, sort, onChange, label }) {
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      <select aria-label={`${label} category`} value={category} onChange={(e) => onChange('category', e.target.value)}>
        <option value="">All</option>
        <option value="tech">Tech</option>
        <option value="books">Books</option>
        <option value="home">Home</option>
      </select>
      <input aria-label={`${label} search`} value={q} onChange={(e) => onChange('q', e.target.value)} placeholder="Search" />
      <select aria-label={`${label} sort`} value={sort} onChange={(e) => onChange('sort', e.target.value)}>
        <option value="name">Name</option>
        <option value="price">Price</option>
      </select>
    </div>
  );
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE: filters in useState
// ==========================================================================
/*
 * Logic: three useState calls for category/q/sort, filter the list.
 *
 * What's wrong:
 *   - Open a product and press Back: the list component re-mounts and the
 *     filters reset to defaults (state died with the component).
 *   - The URL stays "/products": can't share or bookmark a filtered view;
 *     refresh loses it.
 *   - Detail page gets the product via a prop/closure instead of the URL,
 *     so /products/3 can't be opened directly.
 *
 * Dry run: set category=books → render 2 → click "Learning React" →
 *   list UNMOUNTS → Back → list MOUNTS with category="" → filter lost.
 */
function NaiveList() {
  const [filters, setFilters] = useState({ category: '', q: '', sort: 'name' });
  const visible = filterProducts(filters);
  return (
    <>
      <Filters {...filters} label="naive" onChange={(k, v) => setFilters((f) => ({ ...f, [k]: v }))} />
      <ul>
        {visible.map((p) => (
          <li key={p.id}>
            <Link to={`/products/${p.id}`}>{p.name}</Link> — ${p.price}
          </li>
        ))}
      </ul>
    </>
  );
}

export function NaiveCatalog() {
  return (
    <MemoryRouter initialEntries={['/products']}>
      <div style={box}>
        <AddressBar />
        <Routes>
          <Route path="/products" element={<NaiveList />} />
          <Route path="/products/:id" element={<ProductDetail />} />
        </Routes>
      </div>
    </MemoryRouter>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: useSearchParams for filters, useParams for the id
// ==========================================================================
/*
 * Why it's better: the URL is the single source of truth. The list just
 * READS it during render, so re-mounting (Back), refresh and sharing all
 * reproduce the same view. No useEffect to "sync" state and URL.
 *
 * Code explanation:
 *   const [params, setParams] = useSearchParams();
 *   readFilters(params)  parse + VALIDATE: unknown sort → 'name', missing → ''.
 *   setParams(prev => {...}, { replace })
 *        functional form so we only change one key and keep the others.
 *        Empty values are deleted to keep URLs clean.
 *        replace: true for keystrokes in the search box (one history entry
 *        per search, not per letter); push for select changes.
 *   <Link to={`/products/${id}`} state={{ fromSearch: location.search }}>
 *        the detail page can link back to the exact filtered list.
 *   useParams()  → { id: '3' } — a STRING; Number() it before comparing.
 *   useNavigate() → navigate(`/products/${nextId}`) for "Next", navigate(-1) for back.
 *
 * Dry run:
 *   /products → choose Books → URL /products?category=books (push)
 *   type "re" → /products?category=books&q=r → ...&q=re (replace, 1 entry)
 *   click "Learning React" → /products/3  (list unmounts)
 *   Back → /products?category=books&q=re → list mounts and READS the URL →
 *          same filtered view ✔
 *
 * Renders: 1 per URL change. Data work: O(n log n) filter+sort per render
 * (fine for small n; useMemo keyed on params.toString() for big lists).
 */
function readFilters(params) {
  const sort = params.get('sort');
  return {
    category: params.get('category') ?? '',
    q: params.get('q') ?? '',
    sort: SORTS.includes(sort) ? sort : 'name',
  };
}

export function ProductList() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const filters = readFilters(params);
  const visible = filterProducts(filters);

  function update(key, value) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: key === 'q' }, // typing shouldn't flood history
    );
  }

  return (
    <>
      <Filters {...filters} label="url" onChange={update} />
      <p>{visible.length} result(s)</p>
      <ul>
        {visible.map((p) => (
          <li key={p.id}>
            <Link to={`/products/${p.id}`} state={{ fromSearch: location.search }}>
              {p.name}
            </Link>{' '}
            — ${p.price}
          </li>
        ))}
      </ul>
      {params.toString() !== '' && <button onClick={() => setParams({})}>Clear filters</button>}
    </>
  );
}

export function ProductDetail() {
  const { id } = useParams(); // always a string
  const navigate = useNavigate();
  const location = useLocation();
  const index = PRODUCTS.findIndex((p) => p.id === Number(id));

  if (index === -1) {
    return (
      <p>
        No product with id <code>{id}</code>. <Link to="/products">All products</Link>
      </p>
    );
  }
  const product = PRODUCTS[index];
  const next = PRODUCTS[(index + 1) % PRODUCTS.length];
  const backTo = `/products${location.state?.fromSearch ?? ''}`;

  return (
    <div>
      <h4>{product.name}</h4>
      <p>
        Category: {product.category} · ${product.price}
      </p>
      <Link to={backTo}>Back to results</Link>{' '}
      <button onClick={() => navigate(`/products/${next.id}`, { state: location.state })}>
        Next product →
      </button>
    </div>
  );
}

export function UrlStateCatalog({ initialEntries = ['/products?category=books'] }) {
  return (
    <MemoryRouter initialEntries={initialEntries}>
      <div style={box}>
        <AddressBar />
        <Routes>
          <Route path="/products" element={<ProductList />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="*" element={<Link to="/products">Go to products</Link>} />
        </Routes>
      </div>
    </MemoryRouter>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) A typed URL-state library (nuqs, TanStack Router's validated search).
 *      const [q, setQ] = useQueryState('q', parseAsString.withDefault(''))
 *    + Parsing, defaults, throttled updates, type safety.
 *    - Another dependency; know the manual version first.
 *
 * B) Schema-validate params (zod): `FiltersSchema.catch(defaults).parse(Object.fromEntries(params))`.
 *    + One place for parsing/defaults. Good when there are many filters.
 *
 * C) Keep a local draft in useState and commit to the URL on submit / debounce.
 *    + Avoids a URL update per keystroke (good if each URL change triggers
 *      a fetch). - Two sources of truth to keep in sync briefly.
 *
 * D) Router state (navigate(to, { state })) for things that must NOT be in
 *    the URL (e.g. "came from search", modal background location).
 *    - Lost on refresh / not shareable — never use it for filters.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 with a small readFilters()
 * parser. Mention `replace` for typing and C (debounced commit) if the list
 * is fetched from an API.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Path param vs search param?" -> Path identifies the resource
 *    (/users/42); search describes optional view options (?tab=posts&page=2).
 * 2. "Why not copy params into useState with an effect?" -> Two sources of
 *    truth, an extra render, and Back/forward won't update the state unless
 *    you sync both ways. Derive from the URL instead.
 * 3. "How do you fetch when filters change?" -> Use params.toString() as the
 *    effect/query key: useQuery({ queryKey: ['products', filters], ... }).
 * 4. "Why `replace` for the search box?" -> Otherwise Back steps through
 *    every letter typed.
 * 5. "What does useNavigate(-1) do if there's no previous entry?" -> Leaves
 *    the app / does nothing; offer an explicit link fallback (like backTo here).
 * 6. "Numbers in params?" -> Everything is a string; `Number(id)` and
 *    validate (NaN → not found).
 * 7. "Link vs navigate()?" -> Link for user-visible navigation (a11y, open in
 *    new tab); navigate() after events like form submit or login.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Comparing a string param to a number: `p.id === id` → never matches.
 * 2. setParams({ q }) overwrites ALL other params — use the functional form
 *    or copy `prev`.
 * 3. Mirroring params in useState + useEffect → stale UI on Back.
 * 4. Trusting params: ?sort=banana or ?page=-5 must fall back to defaults.
 * 5. Putting non-shareable/huge data in the URL (whole objects as JSON).
 * 6. Pushing a history entry on every keystroke.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: filters in useState (open a product, press Back → lost)</h3>
        <NaiveCatalog />
      </section>
      <section>
        <h3>Approach 2: useSearchParams + useParams (Back restores the view)</h3>
        <UrlStateCatalog />
      </section>
    </div>
  );
}
