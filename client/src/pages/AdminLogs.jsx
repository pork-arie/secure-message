import { useEffect, useState } from "react";
import { api } from "../api.js";
import { formatDate } from "../format.js";

const EVENTS = [
  "register_success",
  "login_success",
  "login_failed",
  "rate_limited",
  "logout",
  "message_sent",
  "message_read",
  "signature_invalid",
  "decrypt_failed",
  "admin_logs_viewed",
];

export default function AdminLogs() {
  const [event, setEvent] = useState("");
  const [logs, setLogs] = useState(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLogs(null);
    setError("");

    const query = event ? `?event=${encodeURIComponent(event)}` : "";
    api(`/admin/logs${query}`, { signal: controller.signal })
      .then((data) => setLogs(data.logs))
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message);
      });

    return () => controller.abort();
  }, [event, reloadKey]);

  return (
    <main className="page">
      <div className="page-head">
        <h1>Security log</h1>
        <div className="filters">
          <label className="inline">
            Show
            <select value={event} onChange={(e) => setEvent(e.target.value)}>
              <option value="">All events</option>
              {EVENTS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn ghost"
            onClick={() => setReloadKey((n) => n + 1)}
          >
            Refresh
          </button>
        </div>
      </div>

      <p className="muted">
        The latest 100 entries. The log never contains passwords, keys, or
        message text.
      </p>

      {error && (
        <p className="alert danger" role="alert">
          {error}
        </p>
      )}

      {!error && logs === null && <p className="status-line">Loading…</p>}

      {logs && logs.length === 0 && <p className="empty">No entries match.</p>}

      {logs && logs.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Event</th>
                <th>User</th>
                <th>IP address</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr
                  key={log._id}
                  className={
                    log.event === "signature_invalid" ||
                    log.event === "decrypt_failed"
                      ? "flag"
                      : undefined
                  }
                >
                  <td>{formatDate(log.createdAt)}</td>
                  <td>{log.event}</td>
                  <td>{log.username || log.userId || "unknown"}</td>
                  <td>{log.ip}</td>
                  <td>{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
