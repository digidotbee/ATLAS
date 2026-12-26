/**
 * The security headers on pages the Worker answers itself. Cloudflare applies `public/_headers` only
 * to static files, so these repeat it (invite.test.ts keeps them the same): no other site can frame
 * the app, and only the app's own script files run.
 */
export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': "base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; script-src 'self'",
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
};

/** The same response with the security headers. */
export function secured(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
