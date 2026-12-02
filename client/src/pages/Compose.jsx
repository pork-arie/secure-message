import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { MAX_MESSAGE_CHARS, USERNAME_PATTERN, charCount } from "../format.js";

export default function Compose() {
  const [to, setTo] = useState("");
  const [body, setBody] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const recipient = to.trim().toLowerCase();

  // Look up usernames while typing (waits 250 ms after the last keystroke).
  useEffect(() => {
    if (!/^[a-z0-9_]{1,20}$/.test(recipient)) {
      setSuggestions([]);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      api(`/users?search=${encodeURIComponent(recipient)}`, {
        signal: controller.signal,
      })
        .then((data) => setSuggestions(data.users))
        .catch(() => setSuggestions([]));
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [recipient]);

  const showSuggestions =
    suggestions.length > 0 &&
    !(suggestions.length === 1 && suggestions[0].username === recipient);

  const length = charCount(body);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSent(false);

    if (!USERNAME_PATTERN.test(recipient)) {
      setError("Enter the recipient's full username.");
      return;
    }
    if (!body.trim()) {
      setError("Write a message first.");
      return;
    }
    if (charCount(body.trim()) > MAX_MESSAGE_CHARS) {
      setError(`Messages can be up to ${MAX_MESSAGE_CHARS} characters.`);
      return;
    }

    setBusy(true);
    try {
      await api("/messages", { method: "POST", body: { to: recipient, body } });
      setSent(true);
      setTo("");
      setBody("");
      setSuggestions([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page narrow">
      <h1>Write a message</h1>
      <p className="muted">
        The message is encrypted and signed before it is stored. Only the
        recipient can open it.
      </p>

      <form className="stack" onSubmit={handleSubmit} noValidate>
        <label>
          To
          <input
            type="text"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setSent(false);
            }}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={20}
            placeholder="Start typing a username"
          />
        </label>

        {showSuggestions && (
          <ul className="suggestions" aria-label="Matching usernames">
            {suggestions.map((u) => (
              <li key={u.id}>
                <button
                  type="button"
                  onClick={() => setTo(u.username)}
                >
                  {u.username}
                </button>
              </li>
            ))}
          </ul>
        )}

        <label>
          Message
          <textarea
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              setSent(false);
            }}
            rows={8}
          />
          <span className={length > MAX_MESSAGE_CHARS ? "hint over" : "hint"}>
            {length} of {MAX_MESSAGE_CHARS} characters
          </span>
        </label>

        {error && (
          <p className="alert danger" role="alert">
            {error}
          </p>
        )}

        {sent && (
          <p className="alert ok" role="status">
            Message sent. See it under <Link to="/?tab=sent">Sent</Link>.
          </p>
        )}

        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? "Sealing and sending…" : "Send message"}
        </button>
      </form>
    </main>
  );
}
