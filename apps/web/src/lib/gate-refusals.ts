/**
 * The text the auth gate refuses a request with (`auth-gate.ts`, `proxy.ts`).
 *
 * The browser recognises these two messages in `settled.ts`, so both sides
 * import them from here rather than from their own copy of the string.
 */
export const NOT_AUTHENTICATED = 'not authenticated';
export const AUTH_UNAVAILABLE = 'authentication is temporarily unavailable';
