# Build Progress Tracker

**Status: complete** (2026-12-23)

- **120 / 120 questions** written across 14 topic folders: 87 live demos (`.jsx`/`.tsx`) and 33 theory notes (`.md`)
- `npm test`: 40 test files and 538 tests pass. This includes the smoke test, which renders every demo and checks every header.
- `npm run build` succeeds
- Master [README.md](README.md) generated: roadmap, difficulty distribution, checkbox tracker, daily schedule, readiness checklist

Your own study progress lives in the README checkboxes, not here.

## Notes
- Questions written before 2026-12-22 have their own `.test.jsx` file. Newer ones don't: the user chose speed over per-question tests. The smoke test still covers every question.
- `10-testing` is theory notes. Its test code is in code blocks and hasn't been run.
- Next.js isn't installed, so `13-nextjs` is theory notes. The Next.js 16 details (`proxy.ts`, `"use cache"`, image `preload`, `updateTag`) are marked as version-specific inside the files.

## Adding more questions later
1. Follow [_meta/WRITER_BRIEF.md](_meta/WRITER_BRIEF.md). Keep the header lines; the README and smoke test read them.
2. Check the folder with `npx vitest run src/_app -t "<folder>"`.
3. Run `npm run readme` to refresh the README. Your ticked boxes are kept.
