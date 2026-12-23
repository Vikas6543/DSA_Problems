/**
 * ==========================================================================
 * Machine Coding | Q09: OTP Input (auto-advance, backspace, paste, digits only)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a 6-box one-time-password input.
 *      - Each box takes one digit; typing a digit moves focus to the next box.
 *      - Non-digits are ignored.
 *      - Backspace clears the current box; on an EMPTY box it moves to the
 *        previous box (and clears it).
 *      - ArrowLeft/ArrowRight move between boxes.
 *      - Pasting "123456" (or "12 34-56") into any box fills all boxes.
 *      - When all 6 digits are filled, call onComplete(code).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the value is ONE string/array of digits;
 *      the boxes are just a view of it. Focus movement is imperative
 *      (refs + .focus()), not state. Keep those two ideas separate.
 *    - Requirement clarification questions to ask:
 *        * Length fixed (6) or a prop? Digits only or alphanumeric?
 *        * Auto-submit on completion, or a Verify button?
 *        * Mask the digits (type="password")?
 *        * Support SMS autofill (autocomplete="one-time-code")?
 *    - Component tree:
 *        OtpInput (digits: string[length])
 *        └── <input maxLength=1 inputMode="numeric"> × length (refs array)
 *    - State shape:
 *        digits: string[]   e.g. ['1','2','','','','']   (controlled inputs)
 *        inputsRef: useRef([])   DOM nodes, for focus only
 *        derived: code = digits.join(''), complete = code.length === length
 *    - Suggested 60–90 min plan:
 *        0–10  clarify, state = array of digits
 *        10–25 render boxes, onChange sets digit + focus next
 *        25–40 Backspace (empty box -> previous), arrows
 *        40–55 paste: strip non-digits, fill from the current box
 *        55–70 onComplete, a11y labels, autocomplete one-time-code
 *        70–90 follow-ups (single hidden input approach, resend timer)
 *    - Edge cases: typing into an already-filled box (replace, not ignore),
 *      paste longer than remaining boxes (truncate), paste with letters or
 *      spaces, mobile keyboards that fire onChange with the full new value
 *      ("1" + "2" = "12" in a box), selecting text then typing.
 */
import { useRef, useState } from 'react';

export const meta = {
  title: 'OTP Input (auto-advance, backspace, paste, digits only)',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

const boxStyle = { width: 36, height: 42, fontSize: 20, textAlign: 'center', marginRight: 6 };

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST WORKING VERSION (under time pressure)
// ==========================================================================
/*
 * Logic: array of digits; onChange takes the input's value, keeps it if it
 * is a digit, and focuses the next input via
 * `e.target.nextElementSibling?.focus()`.
 *
 * Limits:
 *   - Backspace on an empty box does nothing (user is stuck).
 *   - Typing in a filled box: maxLength=1 blocks the new character, so the
 *     user must delete first.
 *   - Paste puts only the first character in one box.
 *   - DOM sibling traversal breaks as soon as the markup changes (a
 *     separator span between groups of 3).
 *
 * Dry run: digits ['','','',''] -> type 4 in box0 -> ['4','','',''], focus box1
 *   -> type 'a' -> ignored -> Backspace in empty box1 -> nothing happens ✘
 */
export function NaiveOtpInput({ length = 4 }) {
  const [digits, setDigits] = useState(Array(length).fill(''));
  return (
    <div>
      {digits.map((d, i) => (
        <input
          key={i}
          aria-label={`Naive digit ${i + 1}`}
          value={d}
          maxLength={1}
          style={boxStyle}
          onChange={(e) => {
            const v = e.target.value;
            if (v && !/^\d$/.test(v)) return;
            const next = [...digits];
            next[i] = v;
            setDigits(next);
            if (v) e.target.nextElementSibling?.focus();
          }}
        />
      ))}
      <p>Code: {digits.join('') || '—'}</p>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — REFS ARRAY, BACKSPACE, ARROWS, PASTE, onComplete
// ==========================================================================
/*
 * Why it is better: every keyboard path is handled, paste works from any
 * box, typing over a filled box replaces it, and focus uses refs (markup
 * independent).
 *
 * Logic:
 *   - fillFrom(index, text): strip non-digits, write chars into digits
 *     starting at index (truncate at length), focus the box after the last
 *     written char (or the last box). Used by BOTH paste and onChange.
 *   - onChange: take only the LAST typed character(s). If a box had "3" and
 *     the user types "7", the value is "37" (no maxLength) -> we keep "7".
 *     If a mobile keyboard/autofill sends "123456" at once -> fillFrom.
 *   - onKeyDown:
 *       Backspace: box has a digit -> clear it (stay). Empty -> clear the
 *         previous box and focus it. preventDefault so the browser doesn't
 *         also delete.
 *       ArrowLeft/ArrowRight -> move focus.
 *   - onPaste: preventDefault, read clipboardData.getData('text'), fillFrom.
 *   - onFocus: select() the content so typing replaces it.
 *   - After every change, if all boxes are filled -> onComplete(code).
 *   - a11y: role="group" with a label, each box "Digit 2 of 6",
 *     inputMode="numeric", autoComplete="one-time-code" on the first box
 *     (iOS/Android SMS autofill), pattern="\d*".
 *
 * Dry run (length 6):
 *   type 1,2,3           -> ['1','2','3','','',''], focus box3
 *   Backspace (box3 empty)-> clear box2 -> ['1','2','','','',''], focus box2
 *   paste "9 8-7654" in box2 -> digits "987654" -> fill from 2, truncate to 4
 *        -> ['1','2','9','8','7','6'] -> complete -> onComplete('129876')
 *
 * Complexity: O(length) per change. 1 render per keystroke/paste.
 */
export function OtpInput({ length = 6, onComplete, disabled = false, label = 'One-time code' }) {
  const [digits, setDigits] = useState(() => Array(length).fill(''));
  const inputsRef = useRef([]);

  const focusBox = (i) => {
    const el = inputsRef.current[Math.max(0, Math.min(length - 1, i))];
    el?.focus();
    el?.select?.();
  };

  function update(next) {
    setDigits(next);
    if (next.every((d) => d !== '')) onComplete?.(next.join(''));
  }

  function fillFrom(index, text) {
    const chars = text.replace(/\D/g, '').split('');
    if (chars.length === 0) return;
    const next = [...digits];
    let i = index;
    for (const c of chars) {
      if (i >= length) break;
      next[i] = c;
      i += 1;
    }
    update(next);
    focusBox(i >= length ? length - 1 : i);
  }

  function handleChange(e, index) {
    const raw = e.target.value;
    if (raw === '') {
      const next = [...digits];
      next[index] = '';
      return update(next);
    }
    // Typed next to an existing digit ("37" or "73"): keep the NEW char only.
    // Longer values (autofill / mobile keyboards) go to fillFrom as-is.
    const old = digits[index];
    const typed = old && raw.length === 2 ? (raw[0] === old ? raw[1] : raw[0]) : raw;
    fillFrom(index, typed);
  }

  function handleKeyDown(e, index) {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = [...digits];
      if (next[index]) {
        next[index] = '';
        update(next);
      } else if (index > 0) {
        next[index - 1] = '';
        update(next);
        focusBox(index - 1);
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focusBox(index - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      focusBox(index + 1);
    }
  }

  return (
    <div role="group" aria-label={label}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (inputsRef.current[i] = el)}
          aria-label={`Digit ${i + 1} of ${length}`}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          pattern="\d*"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          style={boxStyle}
          onChange={(e) => handleChange(e, i)}
          onKeyDown={(e) => handleKeyDown(e, i)}
          onPaste={(e) => {
            e.preventDefault();
            fillFrom(i, e.clipboardData.getData('text'));
          }}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) ONE real input + fake boxes. A single <input maxLength={6}
 *    inputMode="numeric" autoComplete="one-time-code"> (transparent, on top
 *    of / behind 6 styled divs that display value[i]). The caret position
 *    decides which box looks active.
 *    + Paste, SMS autofill, backspace, selection, screen readers: all native.
 *      No focus juggling at all. Libraries like input-otp use this.
 *    - Styling the "active box" and caret takes some CSS care.
 *
 * B) Uncontrolled inputs (no state; read values from refs on change).
 *    + Fewer renders.
 *    - Harder to reset/prefill and to compute "complete"; less React-y.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 — it's what they expect to
 * see (refs array + key handling). Mention A as the production-grade
 * trick; it shows you think about autofill and accessibility.
 */
export function SingleInputOtp({ length = 6, onComplete }) {
  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);
  return (
    <label style={{ position: 'relative', display: 'inline-block' }}>
      <input
        aria-label="One-time code (single input)"
        value={value}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={length}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, '').slice(0, length);
          setValue(v);
          if (v.length === length) onComplete?.(v);
        }}
        style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%' }}
      />
      {Array.from({ length }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          style={{
            ...boxStyle,
            display: 'inline-grid',
            placeItems: 'center',
            border: `2px solid ${focused && i === Math.min(value.length, length - 1) ? '#3b82f6' : '#aaa'}`,
          }}
        >
          {value[i] ?? ''}
        </span>
      ))}
    </label>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Support SMS autofill." -> autoComplete="one-time-code" (+ the WebOTP
 *    API on Android: navigator.credentials.get({ otp: { transport: ['sms'] } })).
 * 2. "Verify against an API and show an error + shake." -> onComplete calls
 *    the API; on failure clear digits, focus box 0, show role="alert".
 * 3. "Resend code after 30 s." -> countdown with setInterval in an effect
 *    (see 11-countdown-timer).
 * 4. "Mask the digits." -> type="password" per box (keep inputMode numeric).
 * 5. "Make length configurable at runtime." -> key={length} to reset state,
 *    or resize the array in an effect.
 * 6. "Why not rely on maxLength=1?" -> It blocks typing over a filled box
 *    and breaks autofill that sends all digits to the first box.
 * 7. "Controlled from the parent?" -> value (string) + onChange(string);
 *    derive digits = value.padEnd(length).split('').
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Storing focus index in state and focusing in an effect -> extra render
 *    and lag; focus is a side effect — call .focus() in the event handler.
 * 2. Mutating the array: `digits[i] = v; setDigits(digits)` -> no re-render.
 * 3. Using `type="number"`: allows e, +, -, scroll-wheel changes and drops
 *    leading zeros. Use type="text" + inputMode="numeric".
 * 4. Backspace handled only in onChange -> an empty box fires no change, so
 *    you can never move back. Use onKeyDown.
 * 5. Not calling preventDefault on paste -> the browser also inserts the
 *    whole text into the box.
 * 6. Calling onComplete in an effect on digits -> fires again in StrictMode
 *    and on every re-render while complete. Call it from the event.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  const [code, setCode] = useState(null);
  const [single, setSingle] = useState(null);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: naive (Backspace on empty box is stuck, paste breaks)</h3>
        <NaiveOtpInput />
      </section>
      <section>
        <h3>Approach 2: refs + keys + paste</h3>
        <OtpInput onComplete={setCode} />
        <p>Completed: {code ?? '—'} (try pasting "12 34-56")</p>
      </section>
      <section>
        <h3>Approach 3: single hidden input</h3>
        <SingleInputOtp onComplete={setSingle} />
        <p>Completed: {single ?? '—'}</p>
      </section>
    </div>
  );
}
