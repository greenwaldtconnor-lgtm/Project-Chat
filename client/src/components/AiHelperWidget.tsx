import { useState } from "react";

function HackerIcon() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="10" y="12" width="44" height="40" rx="18" fill="currentColor" opacity="0.14" />
      <path
        d="M15 28C17.8 17.5 24.4 13 32 13C39.6 13 46.2 17.5 49 28C45 24.7 40.4 23.1 32 23.1C23.6 23.1 19 24.7 15 28Z"
        fill="currentColor"
      />
      <path
        d="M20 30C20 22.1 25.2 17 32 17C38.8 17 44 22.1 44 30V38C44 45 39 50 32 50C25 50 20 45 20 38V30Z"
        fill="currentColor"
        opacity="0.92"
      />
      <rect x="21.5" y="28.5" width="21" height="8.5" rx="4.25" fill="#0c1118" />
      <path d="M23.5 28.5L26 22.5H38L40.5 28.5" fill="none" stroke="#0c1118" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="28" cy="33" r="2.05" fill="#77d0c6" />
      <circle cx="36" cy="33" r="2.05" fill="#77d0c6" />
      <path d="M27.4 41.2C29.8 43.1 34.2 43.1 36.6 41.2" stroke="#0c1118" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M18 29.5L14.5 32.5L18 35.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M46 29.5L49.5 32.5L46 35.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AiHelperWidget({
  visible,
  onSubmit
}: {
  visible: boolean;
  onSubmit: (prompt: string) => Promise<string>;
}) {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(false);

  if (!visible) {
    return null;
  }

  async function handleAsk() {
    if (!prompt.trim()) {
      return;
    }

    setLoading(true);
    const result = await onSubmit(prompt);
    setReply(result);
    setLoading(false);
  }

  return (
    <>
      {open ? (
        <div className="helper-panel">
          <div className="modal-head">
            <h3>ChatGPT</h3>
            <button onClick={() => setOpen(false)}>Close</button>
          </div>
          <textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Ask ChatGPT to summarize flags or explain why a message may be risky."
          />
          <button onClick={handleAsk} disabled={loading}>
            {loading ? "Thinking..." : "Ask ChatGPT"}
          </button>
          <div className="helper-reply">{reply || "No reply yet."}</div>
        </div>
      ) : null}
      <button
        className="icon-button helper-toggle"
        onClick={() => setOpen((value) => !value)}
        aria-label="Open ChatGPT helper"
        title="ChatGPT"
      >
        <HackerIcon />
      </button>
    </>
  );
}
