import { NameInput } from "../components/ValidatedInputs";
import { useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { studentRequest } from "../services/api";
import "./ContactDialog.css";

export default function ContactDialog({ dialog }) {
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    setError("");
    setPending(true);
    const result = await studentRequest(
      "/contact",
      "POST",
      Object.fromEntries(new FormData(form)),
    );
    setPending(false);
    if (!result.reference)
      return setError(result.error || "Submission could not be confirmed.");
    form.reset();
    setReference(result.reference);
  }
  return createPortal(
    <dialog
      ref={dialog}
      className="contact-window"
      aria-labelledby="contact-heading"
      onClose={() => {
        setReference("");
        setError("");
      }}
    >
      <button
        type="button"
        className="contact-close"
        aria-label="Close contact form"
        onClick={() => dialog.current.close()}
      >
        <X size={20} />
      </button>
      <h2 id="contact-heading">Contact Us</h2>
      {reference ? (
        <div role="status">
          <p>
            Your message is in the MindCoZ support inbox. Your reference is{" "}
            <strong>{reference}</strong>.
          </p>
          <button
            className="contact-submit"
            onClick={() => dialog.current.close()}
          >
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <p>
            Send a question or report a problem. Please leave out passwords and
            private health details.
          </p>
          <label>
            Your name
            <NameInput name="name" autoComplete="name" required maxLength={100} />
          </label>
          <label>
            Reply email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
          <label>
            Message
            <textarea name="message" rows={5} required maxLength={2000} />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="contact-submit" disabled={pending}>
            {pending ? "Submitting..." : "Send message"}
          </button>
        </form>
      )}
    </dialog>,
    document.body,
  );
}
