// Our Worker secrets; OpenNext declares the bindings it uses. Not named cloudflare-env.d.ts, which
// `wrangler types` would overwrite. Values come from `.dev.vars` locally and `wrangler secret` in
// production (docs/ARCHITECTURE.md → Environments).
interface CloudflareEnv {
  QF_CLIENT_ID?: string;
  QF_CLIENT_SECRET?: string;
  SESSION_SECRET?: string;
}
