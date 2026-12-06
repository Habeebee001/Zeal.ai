# Zeal

Zeal is an early mobile-first AI agent foundation: an Expo chat shell and a TypeScript API with fast/reasoning routing. It supports a mock provider by default, and opt-in server-side adapters for Mistral, Groq's OpenAI-compatible API, and Gemini. Only one selected provider receives each request; there is no automatic cross-provider fallback.

## Run locally

Requires Node.js 20+ and npm. Run `npm install`, `npm run api` in one terminal and `npm start` in another. The API defaults to mock mode, listening on `127.0.0.1:3001`. For a physical device, the API must listen on a reachable interface (for example, set `HOST=0.0.0.0` on a trusted private network) and set `EXPO_PUBLIC_API_URL` to the development machine's reachable address, e.g. `EXPO_PUBLIC_API_URL=http://192.168.1.10:3001 npm start`. Do not expose this unauthenticated server to public or untrusted networks. Browser requests are limited to default local Expo web origins; set `ALLOWED_ORIGINS` to a comma-separated list of exact trusted origins if your local web app uses another origin. CORS is not authentication and does not protect against non-browser clients. For web, set `EXPO_PUBLIC_API_URL=http://localhost:3001` before `npm run web`, or use a same-origin proxy for `/api/chat`.

## Real models (local development only)

Replace any credentials previously shared in chat; treat them as compromised. Set the values shown in `.env.example` as **server process environment variables** using your shell or a secure secret manager; the app does not automatically load `.env` files. Set `ZEAL_MODE=live`, provider and model for both roles, and the corresponding provider keys. Sample model IDs are examples, not a guarantee of access; choose models available to your account. Restart the API after configuration. For Gemini, set either role’s provider to `gemini`, its model to an available model ID such as `gemini-flash-latest`, and set `GEMINI_API_KEY` server-side. Never put keys in source control, an Expo `EXPO_PUBLIC_` variable, or chat. An API key beginning `gsk_` is typically a Groq key, not an OpenAI key; the Groq adapter uses Groq's endpoint. No real keys are included.

### Configure and verify safely

Node 20.6 or newer supports the convenience commands below. On the machine running the API:

1. Copy `.env.example` to `server/.env.local`. That file is ignored by Git; keep it private and do not share it. Edit it locally, set `ZEAL_MODE=live`, fill in the keys for the selected providers (Mistral, Groq, or Gemini), and check that both model IDs are available to your accounts. Never enter keys in chat.
2. Run `npm run verify:models:env`. It sends a fixed, non-sensitive prompt to each role, reports only pass/fail, and may incur provider charges. If either fails, check the keys, model access, provider quota, and network access; provider error details are intentionally suppressed.
3. Run `npm run api:env` to start the API with that server-only file. Start the Expo app separately as described above. To keep using mock mode, use `npm run api` instead.

Alternatively, inject the same variables from a secure secret manager and run `npm run verify:models` and `npm run api`. The verification requires outbound access to the selected provider(s); no real model is contacted by the automated unit tests.

In live mode conversation messages are sent to the provider selected for each request. As the route can change between turns, prior messages in the conversation may be sent to a different configured provider on later turns. Avoid sensitive information in this early build. No logs of request bodies or upstream error details are deliberately recorded. No retries or cross-provider fallback are enabled.

Run `npm test` and `npm run typecheck` to check the foundation.

## Current boundaries

- The API is **unauthenticated, development-only**, without user isolation, quotas, spend limits or production security. Do not expose it publicly or use private data.
- Conversations live only in app memory; new chat clears the session. Failed messages can be retried without duplicating them. There is no conversation persistence, streaming or retention control. An optional email/password sign-in prototype is available.
- Search, uploads, integrations, external actions, and approval flows are not implemented. No tools are enabled. The other services mentioned in chat are not configured or used.
- Before real users: add authentication and isolation, limits, privacy controls, provider timeouts/fallback policy, and informed consent. Design approval before enabling external writes. Validate routing quality and provider access/pricing.

No deployment configuration or credentials are included. Connections in the development conversation do not transfer to this standalone app.

## Web preview

For a standalone browser preview with a same-origin **mock** chat API, run `npm run preview:build` then `npm run preview`. It listens on port 3001 (or `PORT`) on all interfaces for preview environments. It never loads model keys and cannot test live provider access. This is a demonstration server, not a production deployment.

## Protected backend prototype (not production-ready)

`npm run api:protected` starts a separate, fail-closed API prototype. It verifies Supabase Auth asymmetric JWTs against Supabase's published JWKS and requires the `authenticated` audience and role. It reserves both a global and per-user daily request quota atomically in Postgres before calling a provider. A quota database failure blocks the call. Failed provider calls still consume a reservation. Counters reset at midnight UTC. This limits requests, **not monetary spend**; set hard billing limits with your model provider and validate costs separately. It does not yet include per-minute rate limiting, account abuse controls, audit/monitoring, or a client sign-in screen.

To integrate it, provision your own Supabase project with asymmetric JWT signing, run `server/migrations/001_daily_quotas.sql` in its database, configure `SUPABASE_URL`, a server-only TLS-protected `DATABASE_URL`, `GLOBAL_DAILY_REQUEST_LIMIT`, `USER_DAILY_REQUEST_LIMIT`, `ALLOWED_ORIGINS`, and the model-provider settings in server-side environment variables. The database role needs access to the quota table and must bypass its RLS; use a dedicated least-privilege backend role. Database credentials must never go into Expo public variables or Git. Production hosting must enforce TLS and protect direct database access. JWT validation requires network access to the Supabase JWKS endpoint. Legacy symmetric-only Supabase JWTs are not supported. The optional Expo sign-in flow sends user access tokens to the protected endpoint, but it has not been tested against a real account. The protected handler can also be enabled explicitly on Vercel for integration testing. Do not expose it publicly as a finished product.

Before launch: test client sign-in, email confirmation, JWT compatibility and quotas against the real Supabase project and provider, add rate limiting and monitoring, set provider-side hard spend limits, address dependency vulnerabilities, and configure deployment infrastructure. The development and preview scripts remain separate and are not secured by this prototype.

## Optional client sign-in prototype

The default is `EXPO_PUBLIC_AUTH_MODE=preview`, which skips sign-in and is only for the mock preview. To test the protected backend, set `EXPO_PUBLIC_AUTH_MODE=supabase`, `EXPO_PUBLIC_SUPABASE_URL`, and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the Expo process environment; set `EXPO_PUBLIC_API_URL` to the protected API origin. Only use Supabase's **public publishable/anon key** in the client. Never put the service role key, model keys, or database password in public Expo settings. Expo public variables are embedded in the client build.

The screen supports email/password sign-in, sign-up, and local sign-out. Sessions are held in memory only and cleared on app restart; refresh is attempted before sending a message. Confirmation emails and redirects must be configured and tested in Supabase before account creation is usable. The protected endpoint requires asymmetric Supabase JWTs; verify signing configuration in your project. No live integration test has been performed, and the default mock preview does not authenticate users.

## Vercel automatic branch previews

The Vercel project is linked to this GitHub repository. `vercel.json` builds the Expo web export, and `api/chat.ts` defaults to a mock-only endpoint; protected mode must be explicitly enabled and configured. Git pushes can trigger branch preview deployments when Vercel's Git integration is enabled. These previews do not call models and are not the protected backend. Production requires end-to-end testing of the protected serverless handler, authentication, quota and spending controls, and secure environment configuration; do not treat the preview as a live AI service. Native iOS/Android builds are separate from the web deployment.

## Protected Vercel integration testing

The Vercel function defaults to mock mode. To opt in for a private test, configure `ZEAL_API_MODE=protected` on the server and set `SUPABASE_URL`, `POSTGRES_URL` (or `DATABASE_URL`), `ALLOWED_ORIGINS`, `GLOBAL_DAILY_REQUEST_LIMIT`, `USER_DAILY_REQUEST_LIMIT`, and both model role/provider settings and API keys. `POSTGRES_URL` can be supplied by the Supabase integration; it must have permissions on the quota table. Use server-only encrypted/sensitive environment variables for all secrets. Set the Expo public Supabase URL, publishable key, and auth mode at build time, then redeploy. Never put database or model credentials in `EXPO_PUBLIC_` variables. Configure exact browser origins and Supabase email confirmation redirects for the test deployment.

This path has not been verified against the real Supabase database, Vercel deployment, or provider. Test with non-sensitive data, verify asymmetric JWT signing and deny-by-default authentication, enable appropriate deployment protection, and set provider-side billing controls before enabling live requests. The $30/day testing target is not enforced by the request counters; calculate conservative request limits using verified provider pricing and set a provider-side cap where available. Counters are per UTC day, not a monetary budget or per-minute rate limit.
