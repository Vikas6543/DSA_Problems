# Shared brief for every writer agent

You are writing part of a JavaScript interview-preparation repository for a frontend developer with ~4 years of experience (JS/TS/React/Next). The goal is interview readiness at 3–5 YOE companies. Act as a senior JS developer and patient mentor: teach HOW TO THINK, not just answers. Simple, clear English.

Root folder (absolute): `C:/Users/Smart User/Desktop/vikas/Coding_Practice/claudai`
Create ONLY the folders/files assigned to you. Do not touch anything else (do NOT create or edit README.md — the lead does that).

## File rules
- One question = one `.js` file. Name: `NN-kebab-case-title.js` (two-digit, sequential, ordered Beginner -> Intermediate -> Advanced as given in your assignment).
- Vanilla ES6+ only, no libraries, no imports/requires between files. Each file self-contained.
- Every file MUST run cleanly with `node <file>` (Node v24), print its test results, and EXIT on its own (keep timers short, < 2s total; clear intervals).
- Browser/DOM questions: put the core logic in pure functions that run in Node; put DOM code in functions guarded by `if (typeof document !== 'undefined')`, or demonstrate with a tiny hand-written mock object. Add a note: "Paste into the browser console / an HTML page to see the DOM part."
- No placeholders, no "TODO", no "left as exercise". Complete content.
- Explanations go in comments; code is real and executed. Give each approach a distinct function name (e.g. `reverseStringBrute`, `reverseStringOptimized`, `reverseStringReduce`).
- Length: as long as needed to teach properly, typically 150–400 lines. Don't pad.

## Mandatory structure of every file (keep these section headings, in this order)

```js
/**
 * ==========================================================================
 * <Topic> | Q<NN>: <Title>
 * Difficulty: Beginner | Intermediate | Advanced
 * Interview Importance: Frequently Asked | Moderately Asked | Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Clear description. Input -> Expected output examples (2-3). Constraints.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: restate it; what questions to ask the interviewer.
 *    - Identifying the expected output: type/shape of the result.
 *    - Thinking about a solution: the simplest idea first, then what to improve.
 *    - Edge cases to consider: list them.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE
// ==========================================================================
/*
 * Logic in simple English.
 * Code explanation (block by block).
 * Dry run: step-by-step trace on a small example (a table is great).
 * Time complexity: O(?) — explained in plain English.  Space complexity: O(?) — explained.
 */
function xBrute(...) { ... }

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED
// ==========================================================================
/* Why approach 1 can be improved; optimized logic; code explanation; dry run;
   time & space complexity; WHY the optimization works. */
function xOptimized(...) { ... }

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/* Only meaningful alternatives (for/while/for...of/forEach/map/filter/reduce/
   Set/Map/two pointers/recursion/...). For each: short code + pros/cons.
   End with: "WHICH ONE TO USE IN AN INTERVIEW" and why. */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/* 4-8 realistic follow-ups/variations, each with a short answer or hint. */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/* 4-8 concrete mistakes, each with why it is wrong (show a tiny wrong snippet where useful). */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
// Small test harness: run every approach on normal + edge cases and print
// "PASS"/"FAIL" lines (use a tiny local `check(label, actual, expected)` helper
// comparing with JSON.stringify), or print clearly labelled output.
```

Adapting the structure: for concept / "predict the output" / polyfill / machine-coding questions where "brute force vs optimized" is not literal, keep the same headings but interpret them sensibly, e.g. Approach 1 = "naive / first-attempt implementation (and what's wrong or limited about it)", Approach 2 = "correct, production-quality implementation", Approach 3 = alternative implementations. For JS-concept questions, explain the INTERNAL behaviour (execution context, scope chain, hoisting, prototype chain, event loop, microtask vs macrotask queues, `this` binding rules, etc.) so the learner understands WHY.

## Quality bar
- Correct code. After writing ALL your files, run every one of them with node (e.g. `for f in <folder>/*.js; do node "$f" > /dev/null || echo "FAILED $f"; done`, and also check output for "FAIL"). Fix anything that errors or fails. Make sure each process exits.
- No duplicate questions with other topics (your assignment list is already de-duplicated; stick to it).
- Big O explained in plain English (e.g. "O(n): if the array doubles, the work doubles").

## What to return (your final message)
Only a Markdown table per folder, one row per file, in order:
`| folder/file.js | Title | Difficulty | Importance |`
followed by one line: "All N files run cleanly with node" (or list any problems you could not fix). Nothing else.
