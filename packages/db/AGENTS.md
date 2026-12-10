# packages/db agent rules

- Tables in `schema/[name].schema.ts`, re-exported from `schema/index.ts`; brand UUID keys with `$type<UserId>()`; always declare `onDelete`.
- Never edit a generated migration; change the schema and run `bun run db:generate`. Deployed migrations are immutable.
- Server-only: never import `@soonlane/db` from browser code.
- Besides the schema, the root exports `findDriverErrorCode` (`driver-error-code.helper.ts`), the one reader of a driver error's SQLSTATE or Node code that `packages/auth` and the API share; never copy its pattern.
- Better Auth owns `user`, `session`, `account` and `verification`, its OAuth provider and `jwt` plugins own the tables in `schema/oauth.schema.ts`, and its Stripe plugin owns `billing_subscription` and `user.stripe_customer_id` (ADR 0022); change them only together with `packages/auth`, following the plugins' fields. The Soonlane columns there are `oauth_consent.last_used_at`, which the API's `mcp` module writes from MCP requests, and `account.workspace_name`, the Linear workspace's name the API's `linear` module writes from status reads; Better Auth and the plugins never read either.
- Data backfills are scripts in `scripts/`, not migrations; they connect like `migrator.helper.ts` (`DATABASE_URL`) and default to a dry run. The one exception: a small, idempotent backfill that a schema change needs at deploy lives as a custom migration right after it (`bun run db:generate --custom --name <name>`), such as `linear_pin_connection`.
