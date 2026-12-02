import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import Seal from "../components/Seal.jsx";
import { USERNAME_PATTERN } from "../format.js";

export default function Register() {
  const { user, loading, register } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to="/" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const name = username.trim().toLowerCase();
    if (!USERNAME_PATTERN.test(name)) {
      setError(
        "Username must be 3 to 20 characters: letters, numbers, or underscores.",
      );
      return;
    }

    const length = [...password].length;
    if (length < 8 || length > 128) {
      setError("Password must be 8 to 128 characters long.");
      return;
    }

    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }

    setBusy(true);
    try {
      await register(name, password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="page narrow auth-page">
      <div className="auth-mark">
        <Seal size={34} />
      </div>
      <h1>Create your account</h1>
      <p className="muted">
        Creating an account generates your personal encryption keys. This can
        take a few seconds.
      </p>

      <form className="stack" onSubmit={handleSubmit} noValidate>
        <label>
          Username
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={20}
          />
          <span className="hint">
            3 to 20 characters: letters, numbers, underscores
          </span>
        </label>

        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            maxLength={128}
          />
          <span className="hint">At least 8 characters</span>
        </label>

        <label>
          Confirm password
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            maxLength={128}
          />
        </label>

        {error && (
          <p className="alert danger" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? "Creating your keys…" : "Create account"}
        </button>
      </form>

      <p className="muted">
        Already registered? <Link to="/login">Sign in</Link>
      </p>
    </main>
  );
}
