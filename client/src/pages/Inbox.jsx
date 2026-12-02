import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import { formatDate } from "../format.js";

export default function Inbox() {
  const [params] = useSearchParams();
  const tab = params.get("tab") === "sent" ? "sent" : "inbox";

  const [messages, setMessages] = useState(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setMessages(null);
    setError("");

    api(`/messages/${tab}`, { signal: controller.signal })
      .then((data) => setMessages(data.messages))
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message);
      });

    return () => controller.abort();
  }, [tab, reloadKey]);

  return (
    <main className="page narrow">
      <div className="page-head">
        <h1>Messages</h1>
        <Link to="/compose" className="btn primary">
          Write a message
        </Link>
      </div>

      <div className="tabs" role="tablist" aria-label="Message folders">
        <Link
          to="/"
          role="tab"
          aria-selected={tab === "inbox"}
          className={tab === "inbox" ? "tab active" : "tab"}
        >
          Received
        </Link>
        <Link
          to="/?tab=sent"
          role="tab"
          aria-selected={tab === "sent"}
          className={tab === "sent" ? "tab active" : "tab"}
        >
          Sent
        </Link>
        <button
          type="button"
          className="btn ghost refresh"
          onClick={() => setReloadKey((n) => n + 1)}
        >
          Refresh
        </button>
      </div>

      {error && (
        <p className="alert danger" role="alert">
          {error}
        </p>
      )}

      {!error && messages === null && <p className="status-line">Loading…</p>}

      {messages && messages.length === 0 && (
        <p className="empty">
          {tab === "inbox" ? (
            "Nothing here yet. Messages sent to you will appear in this list."
          ) : (
            <>
              You haven't sent anything yet. <Link to="/compose">Write a message</Link>.
            </>
          )}
        </p>
      )}

      {messages && messages.length > 0 && (
        <ul className="list">
          {messages.map((m) =>
            tab === "inbox" ? (
              <li key={m.id}>
                <Link className="row link" to={`/messages/${m.id}`}>
                  <span className="who">{m.from}</span>
                  <time dateTime={m.createdAt}>{formatDate(m.createdAt)}</time>
                </Link>
              </li>
            ) : (
              <li key={m.id}>
                <div className="row">
                  <span className="who">To {m.to}</span>
                  <time dateTime={m.createdAt}>{formatDate(m.createdAt)}</time>
                </div>
              </li>
            ),
          )}
        </ul>
      )}

      {tab === "sent" && messages && messages.length > 0 && (
        <p className="hint">
          Each message is sealed for its recipient, so you can't reopen it here.
        </p>
      )}
    </main>
  );
}
