# Build Progress Tracker

**Status: complete** (2026-12-21)

- 212 / 212 questions written across 21 topic folders
- All 212 pass `node run-all.js`
- Master [README.md](README.md) generated: roadmap, difficulty distribution, checkbox tracker, daily schedule, readiness checklist

Your own study progress lives in the README checkboxes, not here.

## Adding more questions later
1. Follow the file format in [_meta/WRITER_BRIEF.md](_meta/WRITER_BRIEF.md). Keep the header lines (`<Topic> | QNN: <Title>`, `Difficulty:`, `Interview Importance:`), since the README reads them.
2. Run `node run-all.js` to check the new file.
3. Run `node _meta/build-readme.js` to refresh the README. Your ticked boxes are kept.
