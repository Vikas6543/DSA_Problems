/**
 * Repo-wide smoke test: every question file must
 *  - (.jsx/.tsx) export a valid `meta` and a default Demo that renders without crashing
 *  - (.md) contain the header lines the README generator reads
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

const DIFFICULTY = ['Beginner', 'Intermediate', 'Advanced'];
const IMPORTANCE = ['Frequently Asked', 'Moderately Asked', 'Less Common'];

const code = import.meta.glob(['../[0-9][0-9]-*/[0-9][0-9]-*.{jsx,tsx}', '!../**/*.test.*'], {
  eager: true,
});
const md = import.meta.glob('../[0-9][0-9]-*/[0-9][0-9]-*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
});

describe.each(Object.entries(code))('%s', (path, mod) => {
  it('exports meta with title, difficulty and importance', () => {
    expect(mod.meta?.title).toBeTruthy();
    expect(DIFFICULTY).toContain(mod.meta.difficulty);
    expect(IMPORTANCE).toContain(mod.meta.importance);
  });
  it('renders its default Demo', () => {
    expect(typeof mod.default).toBe('function');
    const Demo = mod.default;
    render(<Demo />);
  });
});

describe.each(Object.entries(md))('%s', (path, text) => {
  it('has the title, difficulty and importance header', () => {
    expect(text).toMatch(/^# .+\| Q\d{2}: .+/m);
    expect(text).toMatch(new RegExp(`\\*\\*Difficulty:\\*\\* (${DIFFICULTY.join('|')})`));
    expect(text).toMatch(new RegExp(`\\*\\*Interview Importance:\\*\\* (${IMPORTANCE.join('|')})`));
  });
});
