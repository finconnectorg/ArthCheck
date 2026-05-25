# ArthCheck

AI-powered fact-checking and misinformation detection portal — paste any suspicious forward, article, or claim and get a sourced, visual verdict in seconds.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, proxied to /api)
- `pnpm --filter @workspace/arthcheck run dev` — run the frontend (port 24473, proxied to /)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required env: `AI_INTEGRATIONS_ANTHROPIC_BASE_URL` + `AI_INTEGRATIONS_ANTHROPIC_API_KEY` — set automatically via Replit AI Integrations

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + TailwindCSS + shadcn/ui + wouter routing
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- AI Core: Claude claude-sonnet-4-6 via Anthropic API (Replit-managed, no user key needed)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — single source of truth for all API contracts
- `lib/db/src/schema/fact-checks.ts` — factChecksTable + claimsTable schema
- `lib/db/src/schema/conversations.ts` + `messages.ts` — Anthropic chat schema (from template)
- `artifacts/api-server/src/lib/analyzer.ts` — Claude-powered fact-checking engine (streaming SSE)
- `artifacts/api-server/src/routes/checks.ts` — fact-check CRUD + analyze SSE endpoint
- `artifacts/api-server/src/routes/anthropic/` — Anthropic conversation routes
- `artifacts/arthcheck/src/pages/` — home, check (result), history, about pages
- `artifacts/arthcheck/src/components/` — VerdictBadge, AccuracyGauge, AppLayout

## Architecture decisions

- Fact-checking uses streaming SSE (`/api/checks/:id/analyze`) so the UI shows live progress steps as Claude reasons through claims.
- The frontend polls `useGetCheck` every 3s while status is "analyzing" and connects to the SSE stream for progress events.
- All claim analysis is done in a single Claude call that returns structured JSON, parsed and stored per-claim in the DB.
- Routes `/api/checks/stats` and `/api/checks/recent-verdicts` are registered before `/api/checks/:id` to avoid Express 5 param matching issues.
- Anthropic integration uses Replit-managed proxy (no user API key required, billed to Replit credits).

## Product

- **Home**: Paste suspicious content → instant submission → redirect to live analysis page
- **Check Result**: Real-time progress while Claude analyzes; then displays accuracy score (0–100 arc gauge), verdict badge, claim-by-claim breakdown with claimed vs. verified figures, manipulation tactics detected, and source links
- **History Archive**: Browse/search/filter all past fact-checks by verdict
- **About/Methodology**: Editorial page explaining scoring, sources, and methodology

## User preferences

- Politically neutral, no editorial opinion
- 100% free, no login required for basic use
- Mobile-first, accessible design
- Uses Replit AI Integrations for Anthropic (no user API key needed)

## Gotchas

- Always register specific routes (e.g. `/checks/stats`) BEFORE param routes (`/checks/:id`) to prevent Express param matching eating them
- After `pnpm --filter @workspace/api-spec run codegen`, check `lib/api-zod/src/generated/api.ts` for exact schema names before writing routes (Orval naming varies by parameter location)
- The Anthropic schema templates export `conversations` and `messages` (not `conversationsTable`/`messagesTable`) — import with aliases if needed
- `pnpm --filter @workspace/db run push` must be re-run after adding new schema files

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See `lib/integrations-anthropic-ai/` for the Anthropic SDK client and batch utilities
