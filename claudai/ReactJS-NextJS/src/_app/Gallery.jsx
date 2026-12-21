/**
 * The study gallery: lists every question in src/ and shows it.
 * - .jsx/.tsx questions: renders the file's default export (the live demo)
 * - .md questions: renders the markdown
 * Selection lives in the URL hash (#/03-hooks/01-useeffect-deep-dive.jsx),
 * so the browser back button and bookmarks work.
 */
import { Component, Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { marked } from 'marked';

const codeModules = import.meta.glob([
  '../[0-9][0-9]-*/[0-9][0-9]-*.{jsx,tsx}',
  '!../**/*.test.*',
]);
const mdModules = import.meta.glob('../[0-9][0-9]-*/[0-9][0-9]-*.md', {
  query: '?raw',
  import: 'default',
});

// '../03-hooks/01-useeffect.jsx' -> { id: '03-hooks/01-useeffect.jsx', folder, file }
function toEntry(key, kind, load) {
  const id = key.replace('../', '');
  const [folder, file] = id.split('/');
  const name = file.replace(/\.(jsx|tsx|md)$/, '').replace(/^\d\d-/, '').replace(/-/g, ' ');
  return { id, folder, file, name, kind, load };
}

const ENTRIES = [
  ...Object.entries(codeModules).map(([k, load]) => toEntry(k, 'demo', load)),
  ...Object.entries(mdModules).map(([k, load]) => toEntry(k, 'md', load)),
].sort((a, b) => a.id.localeCompare(b.id));

const FOLDERS = [...new Set(ENTRIES.map((e) => e.folder))];

class DemoErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return <pre className="error">Demo crashed: {String(this.state.error)}</pre>;
    }
    return this.props.children;
  }
}

function useHashId() {
  const read = () => decodeURIComponent(window.location.hash.replace(/^#\/?/, ''));
  const [id, setId] = useState(read);
  useEffect(() => {
    const onChange = () => setId(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return id;
}

function MarkdownView({ load }) {
  const [html, setHtml] = useState('Loading…');
  useEffect(() => {
    let active = true;
    load().then((text) => active && setHtml(marked.parse(text)));
    return () => {
      active = false;
    };
  }, [load]);
  return <article className="markdown" dangerouslySetInnerHTML={{ __html: html }} />;
}

function DemoView({ entry }) {
  const [meta, setMeta] = useState(null);
  useEffect(() => {
    let active = true;
    entry.load().then((mod) => active && setMeta(mod.meta ?? null));
    return () => {
      active = false;
    };
  }, [entry]);
  const Demo = useMemo(
    () =>
      lazy(() =>
        entry.load().then((mod) => ({
          default: mod.default ?? (() => <p>This file has no default export.</p>),
        })),
      ),
    [entry],
  );
  return (
    <>
      {meta && (
        <p className="meta">
          {meta.difficulty} · {meta.importance}
        </p>
      )}
      <p className="hint">
        Live demo below. The explanation, approaches and interview notes are in the comments of{' '}
        <code>src/{entry.id}</code>.
      </p>
      <div className="demo">
        <DemoErrorBoundary key={entry.id}>
          <Suspense fallback={<p>Loading…</p>}>
            <Demo />
          </Suspense>
        </DemoErrorBoundary>
      </div>
    </>
  );
}

export default function Gallery() {
  const id = useHashId();
  const [filter, setFilter] = useState('');
  const current = ENTRIES.find((e) => e.id === id);
  const q = filter.trim().toLowerCase();

  return (
    <div className="layout">
      <nav className="sidebar">
        <h1>React & Next.js Prep</h1>
        <input
          placeholder="Filter questions…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        {FOLDERS.map((folder) => {
          const items = ENTRIES.filter(
            (e) => e.folder === folder && (!q || e.id.toLowerCase().includes(q)),
          );
          if (!items.length) return null;
          return (
            <section key={folder}>
              <h2>{folder}</h2>
              <ul>
                {items.map((e) => (
                  <li key={e.id}>
                    <a href={`#/${e.id}`} className={e.id === id ? 'active' : ''}>
                      {e.file.slice(0, 2)}. {e.name}
                      {e.kind === 'md' && <span className="tag">read</span>}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </nav>
      <main className="content">
        {current ? (
          <>
            <h1>{current.name}</h1>
            {current.kind === 'md' ? (
              <MarkdownView load={current.load} />
            ) : (
              <DemoView entry={current} />
            )}
          </>
        ) : (
          <div>
            <h1>Pick a question</h1>
            <p>
              {ENTRIES.length} questions in {FOLDERS.length} topics. Items tagged <em>read</em> are
              theory notes; the rest are live demos.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
