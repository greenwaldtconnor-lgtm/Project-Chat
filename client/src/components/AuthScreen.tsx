import { useState } from "react";
import { CatLogo } from "./CatLogo";
import { useAuth } from "../context/AuthContext";

export function AuthScreen() {
  const { login } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("register");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      await login(mode, username, password);
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <CatLogo className="brand-logo" />
          <div>
            <h1>ProjectChat</h1>
            <p>Simple real-time chat with moderation built in.</p>
          </div>
        </div>

        <div className="auth-switch">
          <button className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>
            Sign Up
          </button>
          <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>
            Log In
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <label>
            Username
            <input value={username} onChange={(event) => setUsername(event.target.value)} placeholder="catlover42" />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
            />
          </label>
          {error ? <p className="error-text">{error}</p> : null}
          <button type="submit" disabled={submitting}>
            {submitting ? "Please wait..." : mode === "register" ? "Create account" : "Enter chat"}
          </button>
          <p className="auth-hint">
            The first registered account automatically becomes the owner.
          </p>
        </form>
      </div>
    </div>
  );
}
