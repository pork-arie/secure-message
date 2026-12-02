export function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

// Same rules as the server.
export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;
export const MAX_MESSAGE_CHARS = 2000;
export const charCount = (text) => [...text].length;
