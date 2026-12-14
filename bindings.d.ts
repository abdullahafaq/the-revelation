// Our Worker secrets; OpenNext declares the bindings it uses. Not named cloudflare-env.d.ts, which
// `wrangler types` would overwrite. Values come from `.dev.vars` locally and `wrangler secret` in
// production (docs/ARCHITECTURE.md → Environments).
interface CloudflareEnv {
  QF_CLIENT_ID?: string;
  QF_CLIENT_SECRET?: string;
  SESSION_SECRET?: string;
  /** Resend key with full access: adding a contact needs it. Without it the signup answers 503. */
  RESEND_API_KEY?: string;
  /** Signups per reader per minute (`ratelimits` in wrangler.jsonc). */
  NEWSLETTER_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}
