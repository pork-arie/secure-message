import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";
import { formatDate } from "../format.js";
import Seal from "../components/Seal.jsx";

export default function MessageView() {
  const { id } = useParams();
  const [state, setState] = useState({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });

    api(`/messages/${id}`, { signal: controller.signal })
      .then((message) => setState({ status: "ok", message }))
      .catch((err) => {
        if (err.name !== "AbortError") setState({ status: "error", error: err });
      });

    return () => controller.abort();
  }, [id]);

  return (
    <main className="page narrow">
      <p>
        <Link to="/">Back to messages</Link>
      </p>

      {state.status === "loading" && (
        <p className="status-line">Verifying and opening…</p>
      )}

      {state.status === "error" && state.error.status === 422 && (
        <section className="alert danger block" role="alert">
          <h2>This message was not opened</h2>
          <p>{state.error.message}</p>
          <p className="hint">
            The message may have been changed after it was sent. The attempt
            has been recorded in the security log.
          </p>
        </section>
      )}

      {state.status === "error" && state.error.status !== 422 && (
        <p className="alert danger" role="alert">
          {state.error.status === 404
            ? "This message doesn't exist, or it wasn't sent to you."
            : state.error.message}
        </p>
      )}

      {state.status === "ok" && (
        <article className="message">
          <ul className="checks" aria-label="Security checks">
            <li>
              <Seal size={16} />
              Sender signature verified
            </li>
            <li>
              <Seal size={16} />
              Decrypted for this request only, never stored as text
            </li>
          </ul>

          <h1 className="message-from">From {state.message.from}</h1>
          <time className="muted" dateTime={state.message.createdAt}>
            {formatDate(state.message.createdAt)}
          </time>

          {/* Rendered as plain text. React escapes it, so message content
              can never run as HTML or script. */}
          <div className="message-body">{state.message.body}</div>
        </article>
      )}
    </main>
  );
}
