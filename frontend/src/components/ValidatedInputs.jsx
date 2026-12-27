import { useState } from "react";

// Allow composed characters while the keyboard is building a word.
const cleanName = (value) =>
  value.replace(/[^\p{L}\p{M} ]/gu, "").replace(/(^| )\p{M}+/gu, "$1");

export function NameInput({ value, defaultValue, onChange, ...props }) {
  const [draft, setDraft] = useState(null);
  const [warning, setWarning] = useState(false);
  const [local, setLocal] = useState(defaultValue ?? "");
  function update(input) {
    const raw = input.value;
    const clean = cleanName(raw);
    if (clean !== raw) {
      const caret = cleanName(raw.slice(0, input.selectionStart)).length;
      input.value = clean;
      input.setSelectionRange(caret, caret);
    }
    setWarning(raw !== clean);
    setDraft(null);
    setLocal(clean);
    onChange?.(clean);
  }
  return (
    <>
      <input
        {...props}
        value={draft ?? value ?? local}
        pattern="[ ]*\p{L}[\p{L}\p{M} ]*"
        title="Use letters and spaces only"
        onChange={(event) =>
          event.nativeEvent.isComposing
            ? setDraft(event.target.value)
            : update(event.target)
        }
        onCompositionEnd={(event) => update(event.target)}
      />
      {warning && (
        <small role="status" className="field-hint">
          Names can contain only letters and spaces.
        </small>
      )}
    </>
  );
}

export function PortInput({ value, onChange, ...props }) {
  const [warning, setWarning] = useState(false);
  return (
    <>
      <input
        {...props}
        type="text"
        aria-label="Port"
        inputMode="numeric"
        pattern="[0-9]*"
        value={value}
        title="Port number from 1 to 65535"
        onChange={(event) => {
          const raw = event.target.value;
          const digits = raw.replace(/[^0-9]/g, "");
          const valid =
            digits === "" ||
            (digits.length <= 5 &&
              Number(digits) >= 1 &&
              Number(digits) <= 65535);
          setWarning(!valid || raw !== digits);
          if (valid) onChange(digits);
        }}
      />
      {warning && (
        <small role="status" className="field-hint">
          Use digits only, from 1 to 65535.
        </small>
      )}
    </>
  );
}
export function PhoneField({ initial = "", className = "", required = false }) {
  const [digits, setDigits] = useState(initial);
  const [filtered, setFiltered] = useState(false);
  const valid = /^[6-9][0-9]{9}$/.test(digits);
  return (
    <div className="landing-form-group">
      <label className="landing-form-label" htmlFor="account-phone">
        Phone number {required ? "(required)" : "(optional)"}
      </label>
      <input
        id="account-phone"
        required={required}
        className={className}
        type="tel"
        name="phone"
        autoComplete="tel-national"
        inputMode="numeric"
        maxLength={10}
        pattern="[6-9][0-9]{9}"
        onPaste={(event) => {
          event.preventDefault();
          const input = event.currentTarget;
          const start = input.selectionStart;
          const end = input.selectionEnd;
          const raw = event.clipboardData.getData("text");
          const added = raw
            .replace(/[^0-9]/g, "")
            .slice(0, 10 - digits.length + end - start);
          setFiltered(/[^0-9]/.test(raw));
          if (!added) return;
          setDigits(digits.slice(0, start) + added + digits.slice(end));
          requestAnimationFrame(() =>
            input.setSelectionRange(start + added.length, start + added.length),
          );
        }}
        title="Enter 10 digits starting with 6, 7, 8 or 9"
        placeholder="10-digit Indian mobile number"
        value={digits}
        aria-invalid={Boolean(digits) && !valid}
        aria-describedby="phone-check"
        onChange={(e) => {
          const value = e.target.value;
          setDigits(value.replace(/[^0-9]/g, "").slice(0, 10));
          setFiltered(/[^0-9]/.test(value));
        }}
      />
      <small
        id="phone-check"
        aria-live="polite"
        className="live-validation"
        data-state={valid ? "pass" : digits || filtered ? "fail" : "idle"}
      >
        {filtered ? "Digits only. " : ""}
        {valid
          ? "Valid mobile number format"
          : digits.length +
            "/10 digits. Enter 10 digits starting with 6, 7, 8 or 9."}
      </small>
    </div>
  );
}
