/**
 * Where to send someone after sign-in. Only same-site paths are allowed, so a
 * crafted "?callbackUrl=https://evil.example" link cannot bounce a user off
 * the site. Anything doubtful falls back to `fallback`.
 */
export function safeCallbackPath(value: unknown, fallback = "/assets"): string {
  if (typeof value !== "string" || value.length > 512) return fallback;
  // One leading slash, then not a slash or backslash ("//host" and "/\host" are other sites).
  if (!/^\/(?![/\\])/.test(value)) return fallback;
  // Control characters and backslashes have no place in our own paths.
  if (/[\u0000-\u001f\\]/.test(value)) return fallback;
  try {
    const url = new URL(value, "http://same.invalid");
    if (url.origin !== "http://same.invalid") return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
