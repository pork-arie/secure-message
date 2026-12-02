// One place for every request to the server.
// - credentials: "include" sends the session cookie.
// - Errors become ApiError with the server's message and HTTP status.

let onUnauthorized = () => {};

export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function api(path, { method = "GET", body, signal } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "include",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new ApiError("Cannot reach the server. Check that it is running.", 0);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    // empty or non-JSON body
  }

  if (!res.ok) {
    // Session expired or missing: clear the signed-in user.
    // (A wrong password on the login form also returns 401, so skip that one.)
    if (res.status === 401 && !path.startsWith("/auth/login")) {
      onUnauthorized();
    }
    throw new ApiError((data && data.message) || "Something went wrong.", res.status);
  }

  return data;
}
