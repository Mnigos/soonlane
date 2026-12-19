# Deploy on Railway

Soonlane runs as three services in the Railway project `Soonlane`, each with one replica in Amsterdam (`europe-west4-drams3a`), in two environments ([ADR 0013](decisions/0013-three-hosts-on-railway.md)). `api` (`apps/api`) serves Better Auth (`/api/auth/*`), the oRPC API (`/api/rpc/*`) and the calendar feed (`/calendar/*`) at https://api.soonlane.com and https://api.staging.soonlane.com. `api` also proxies PostHog at `/ingest/*`. `web` (`apps/web`) is the Bun server for the app at https://app.soonlane.com and https://app.staging.soonlane.com; its pages call the API from the browser with credentials and from server rendering over the private network with the proxy secret ([Web app](#web-app)). `landing` (`apps/landing`) serves the home page, the blog, the changelog and the legal pages at https://soonlane.com and https://staging.soonlane.com as static files from Caddy ([Landing](#landing)). Each environment has its own Railway Postgres (the `Postgres` service, same region), reached at `postgres.railway.internal`: `.railway/railway.ts` declares staging's (volume `postgres-volume`), and production's is set up by hand ([railway-postgres.md](railway-postgres.md)).

## Configuration

`.railway/railway.ts` defines the three services for both environments. For `api`, Railpack builds from the repository root (`bun install --frozen-lockfile`, Bun 1.4.2 from `packageManager`), runs `bun run --cwd apps/api build` (which also uploads the source maps when the token is set, [error reporting](error-reporting.md#source-maps)), runs the migrator as the pre-deploy command (below) and starts `env -u SENTRY_AUTH_TOKEN bun apps/api/dist/main.js`, so neither sees the upload token. Railway calls `GET /health` until it answers 2xx before it switches traffic, and gives the old deployment 30 seconds after SIGTERM: the API stops accepting requests, waits up to 15 seconds for those in flight, flushes queued analytics events and closes the database pool (`apps/api/src/main.ts`). The API listens on `::`, so the private network reaches it over IPv6 as well as IPv4.

For `web`, Railpack runs `bun run --cwd apps/web build`, which ends by checking the built server, and starts `bun apps/web/.output/server/index.mjs` with `CI` and `SENTRY_AUTH_TOKEN` unset: Railpack sets `CI=true` at run time and the server then skips its graceful shutdown, and the upload token is for the build only ([error reporting](error-reporting.md#source-maps)). Railway calls its `GET /health`, which needs neither the API nor the database. On SIGTERM the server stops accepting connections and waits up to 15 seconds (`SERVER_SHUTDOWN_TIMEOUT`) for requests in flight, then closes them within 5 more; the 30 seconds of draining cover both.

For `landing`, Railway builds `apps/landing/Dockerfile` with the repository root as its context (`.dockerignore` keeps `node_modules`, build output and `.env` files out): Bun 1.4.2 installs with the frozen lockfile and runs `bun run --cwd apps/landing build`, and a Caddy 2.10 image serves `apps/landing/dist/client` with `apps/landing/Caddyfile` on `PORT`. Both images are pinned by digest. Railway passes only the build arguments the Dockerfile declares: `APP_ENV`, `VITE_POSTHOG_KEY` and `RAILWAY_GIT_COMMIT_SHA`. Railway calls its `GET /health`, which Caddy answers with an empty 200.

Railway reads the file only when someone applies it, never during a deploy. After changing it, from a directory linked to the project, with the CLI installed as `railway` (`bun add -g @railway/cli@5.71.0`):

```sh
railway config plan --file <repo>/.railway/railway.ts --environment staging
railway config apply --file <repo>/.railway/railway.ts --environment staging
```

and the same for `production`. Run the binary itself, not `bunx @railway/cli`: `railway/iac` checks the CLI version by running `$_ --version`, which under `bunx` is Bun, and refuses the file. The file exports `partial = 'soonlane'`, so an apply touches only what the file declares: staging's Postgres, not production's, and nothing created by hand. Every variable of the service is managed by the file: a variable the file does not declare is deleted on apply, unless the file marks it `preserve()`. Custom domains must exist in Railway before the file can declare them (`railway domain <host> --service <service> --environment <environment> --port 8080`), and a service must exist before its domain; both services exist in both environments now.

## Variables

The `api` service:

| Variable          | Production                 | Staging                            |
| ----------------- | -------------------------- | ---------------------------------- |
| `PORT`            | `8080`                     | `8080`                             |
| `APP_ENV`         | `production`               | `staging`                          |
| `API_URL`         | `https://api.soonlane.com` | `https://api.staging.soonlane.com` |
| `APP_URL`              | `https://app.soonlane.com` | `https://app.staging.soonlane.com` |
| `LANDING_URL`             | `https://soonlane.com`     | `https://staging.soonlane.com`     |
| `TRUSTED_ORIGINS` | `https://app.soonlane.com` | `https://app.staging.soonlane.com` |
| `AUTH_COOKIE_PREFIX` | `soonlane`              | `soonlane-staging`                 |
| `AUTH_COOKIE_DOMAIN` | `soonlane.com`          | `staging.soonlane.com`             |
| `DATABASE_URL`    | `${{Postgres.DATABASE_URL}}`, entered by hand | `${{Postgres.DATABASE_URL}}` |
| `AUTH_SECRET`          | secret, at least 32 characters | its own secret                 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional, both or neither: the OAuth client | the same client |
| `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` | optional, all three or none: Sign in with Apple on the iPhone app; the team id, the key's id and the whole `.p8` file (secret). See Sign in with Apple | the same key |
| `EMAIL_FROM`           | the sender of sign-in codes, `Soonlane <code@mail.soonlane.com>` | `Soonlane Staging <code@mail.staging.soonlane.com>` |
| `RESEND_API_KEY`       | secret, a Resend API key with sending access to `mail.soonlane.com` | its own key, for the staging domain |
| `SMTP_URL`             | unset (Railway's Hobby plan blocks outbound SMTP) | unset |
| `API_PROXY_SECRET`     | secret, the web server's too | its own secret, the web server's too |
| `ALLOWED_EMAILS`       | optional                   | optional                           |
| `POSTHOG_KEY`          | optional, the PostHog project key | optional                    |
| `POSTHOG_PERSONAL_API_KEY` | a PostHog personal API key with `person:write`, for deleting an account's PostHog person; required whenever `POSTHOG_KEY` is set, or deleted accounts' persons wait in `person_deletion` | the same key, whenever `POSTHOG_KEY` is set |
| `SENTRY_DSN`           | optional, the `soonlane-api` project's DSN in Rethrows; unset, no error goes to Rethrows ([error reporting](error-reporting.md)) | optional, the `soonlane-staging` project's DSN, the one DSN staging uses for all three Sentry variables |
| `DESKTOP_MINIMUM_VERSION` | optional, the oldest desktop app version the API serves (`0.3.0`); unset, every version | optional |
| `MOBILE_MINIMUM_VERSION` | optional, the oldest iPhone and Android app version the API serves (`0.3.0`); unset, every version | optional |
| `TODOIST_CLIENT_ID`, `TODOIST_CLIENT_SECRET` | optional, both or neither: the Todoist app for Import from Todoist | the same app |
| `LINEAR_CLIENT_ID`, `LINEAR_CLIENT_SECRET` | optional, both or neither: the public Linear app for Connect Linear in the user menu | the same app |
| `STORE_REVIEW_EMAIL`, `STORE_REVIEW_CODE` | optional, both or neither: the review account's address and its fixed six-digit code (secret); needs email codes. See Review account | unset |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | optional, both or neither: the live mode secret key and the webhook endpoint's signing secret ([Stripe](#stripe)); unset, billing is not configured and every account is Pro | a sandbox's key and its own endpoint's secret |
| `MCP_DYNAMIC_REGISTRATION` | `true` — opens `/api/auth/oauth2/register` behind `registrationGuard` so MCP clients without a Client ID Metadata Document can connect; unset or `false` leaves it closed | `true` |
| `SENTRY_URL`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN`, `SOURCEMAPS_REQUIRED` | read at build: the source map upload to `soonlane-api`, the token sealed; `SOURCEMAPS_REQUIRED=1` ([error reporting](error-reporting.md#source-maps)) | optional, the upload to `soonlane-staging` |

`.railway/railway.ts` sets the plain values and marks the secrets `preserve()`, so an apply keeps what was entered by hand. `TRUSTED_ORIGINS` is a comma-separated list of exact origins that may call `/api/auth` and `/api/rpc` from the browser (CORS with credentials) and that sign-in may return to; any other `Origin` gets 403. `API_URL` is the API's public origin: Better Auth's base URL (Google returns to `<API_URL>/api/auth/callback/google`) and the host of calendar links. `APP_URL` is the app's origin: Better Auth sends its errors to `<APP_URL>/login`, and the feed's events link to `<APP_URL>/`. Only the app's origin is trusted; the landing sends nothing to the API but PostHog's requests to `/ingest`, which answers CORS without credentials for `APP_URL` and `LANDING_URL` only. `AUTH_COOKIE_PREFIX` names every cookie and must equal the web build's `VITE_AUTH_COOKIE_PREFIX`; `AUTH_COOKIE_DOMAIN` is the domain the cookies cover, so the web app's host receives them. Production's cookies cover `soonlane.com`, so the browser sends them to the staging hosts too: the staging API receives a production session token on every browser call from someone signed in to production. Staging's Better Auth ignores them, because its prefix and its `AUTH_SECRET` differ, and its web server forwards only `soonlane-staging.*` cookies, but only during server rendering; nothing filters the browser's direct calls. Code deployed to staging could copy that token, so staging runs only trusted refs, and the API never logs the cookie header. The commit comes from `RAILWAY_GIT_COMMIT_SHA` on GitHub deploys. `railway up` uploads no git metadata, so the staging workflow writes `APP_COMMIT=<sha>` to `apps/api/commit.env` (gitignored, kept in the upload by `.railwayignore`) and the build inlines it into the bundle, ignoring any `APP_COMMIT` variable, so the commit always belongs to the uploaded code. The API refuses to start when a variable is missing or malformed and names it in the log.

Locally the API reads `apps/api/.env.local` (Bun loads it from the working directory): the same names, with `PORT=4000`, `APP_ENV=development`, `API_URL=http://localhost:4000`, `APP_URL` and `TRUSTED_ORIGINS` `http://localhost:3000`, `LANDING_URL=http://localhost:3001`, `AUTH_COOKIE_PREFIX=soonlane-dev` and no `AUTH_COOKIE_DOMAIN` (localhost cookies reach every port), any `APP_COMMIT`, and an `API_PROXY_SECRET` equal to the web app's.

The mobile app's sign-in returns to `soonlane://` in every environment; only `APP_ENV=development` also accepts Expo Go's `exp://`. A local API takes requests without `X-Real-IP` as coming from `127.0.0.1`, so a development build on the Simulator can sign in against it; a physical iPhone cannot reach the Mac's localhost, so a build on the phone signs in against staging's API.

## Web app

`apps/web` builds the Bun server for the app, at its paths on any host (Upcoming at `/`, `/today`, `/labels/<name>`, `/login`); `/robots.txt`, a static file, blocks every crawler, and the public pages answer 404. `bun run --cwd apps/web build` writes it to `apps/web/.output` with Nitro's `bun` preset: `server/index.mjs` and `public/` (Vite's assets and the files of `apps/web/public`). `bun run --cwd apps/web start` runs `bun .output/server/index.mjs`, which listens on `PORT` (3000 without it). It needs Bun 1.4; Bun 1.3 cannot parse the bundled router. The build ends with `apps/web/scripts/check-server.ts`: it starts the built server from a copy outside the repo, so nothing resolves from the workspace's `node_modules`, and fails the build if a `.map` file is left in the output, deleting it first, or unless robots block every crawler with `no-cache` on any host, `/`, `/today` and `/login` render the app gzipped, `/privacy` is a 404, an existing asset comes as its brotli copy and immutable, a missing one is a 404 with `no-store`, and `/health` answers.

What the server sends:

- `/assets/*`: `cache-control: public, max-age=31536000, immutable` when the file exists; a missing file answers 404 with `no-store`, so neither a client holding an old chunk name nor Cloudflare keeps the miss.
- Every other success: `cache-control: no-cache`. Every error response: `no-store`.
- Compression: the files Nitro lists at build time are stored gzip and brotli next to the originals; the server gzips the server-rendered pages for clients that accept gzip.
- `/health`: `{"ok":true,"environment":"<APP_ENV>","commit":"<short sha>"}`, without calling the API or the database.
- `/desktop/*` and `/android/*`, the sign-in hand-off pages on the app host: `no-store` and `Referrer-Policy: no-referrer`; another letter case of those paths gets a 404.
- `/.well-known/assetlinks.json`, on the app host only (the `site` service has no such file and answers 404, as for the hand-off pages): status 200, `application/json;charset=utf-8`, no redirect. It lists the Android app `com.mnigos.soonlane` with every SHA-256 in `ANDROID_CERT_FINGERPRINTS` (comma-separated, `AB:CD:…` as Play Console and `keytool` print them), and is `[]` without them, so Android verifies no app on that host. Production lists the Play app signing key (Play Console, Test and release, App integrity) and the key EAS signs internal builds with (`eas credentials -p android`); staging lists the EAS key. Google's verifier sends no credentials, so the path must never sit behind Cloudflare Access or another login: `app.staging.soonlane.com` is DNS only, which Access cannot cover, and a future Access application on either host needs a Bypass policy for `/.well-known/assetlinks.json`. Check a host with `curl -si https://app.soonlane.com/.well-known/assetlinks.json` and Google's `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://app.soonlane.com&relation=delegate_permission/common.handle_all_urls`.

| Variable                  | Read at | Production                 | Staging                            | Local                   |
| ------------------------- | ------- | -------------------------- | ---------------------------------- | ----------------------- |
| `APP_ENV`                 | build   | `production`               | `staging`                          | unset (`development`)   |
| `VITE_API_URL`            | build   | `https://api.soonlane.com` | `https://api.staging.soonlane.com` | `http://localhost:4000` |
| `VITE_AUTH_COOKIE_PREFIX` | build   | `soonlane`                 | `soonlane-staging`                 | `soonlane-dev`          |
| `VITE_LANDING_URL`           | build   | `https://soonlane.com`     | `https://staging.soonlane.com`     | unset (`http://localhost:3001`) |
| `VITE_POSTHOG_KEY`        | build   | optional, `phc_…`          | optional                           | optional                |
| `API_INTERNAL_URL`        | run     | `http://api.railway.internal:8080` | `http://api.railway.internal:8080` | `http://localhost:4000` |
| `API_PROXY_SECRET`        | run     | the `api` service's value  | the `api` service's value          | the local API's value   |
| `PORT`                    | run     | set by the service         | set by the service                 | 3000                    |
| `ANDROID_CERT_FINGERPRINTS` | run   | Play app signing key and EAS key, by hand | EAS key, by hand    | unset                   |
| `VITE_SENTRY_DSN`         | build   | optional, the `soonlane-web` project's DSN | optional, `soonlane-staging`'s DSN | unset |
| `SENTRY_DSN`              | run     | optional, the `soonlane-api` project's DSN | optional, `soonlane-staging`'s DSN | unset |
| `SENTRY_URL`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN`, `SOURCEMAPS_REQUIRED` | build | the source map upload to `soonlane-web,soonlane-api`, the token sealed; `SOURCEMAPS_REQUIRED=1` ([error reporting](error-reporting.md#source-maps)) | optional, the upload to `soonlane-staging` | unset |

`APP_ENV` names the analytics `environment`. A `production` or `staging` build fails when `VITE_API_URL`, `VITE_AUTH_COOKIE_PREFIX` or `VITE_LANDING_URL` is missing, naming it: without the first two the pages call no API and look signed out, without the landing's origin the links to the legal pages and the changelog go nowhere. Development falls back to `soonlane-dev` and the landing on `http://localhost:3001`. Events go to `<VITE_API_URL>/ingest`. The `VITE_*` values are public and baked into the bundle, so a change needs a new build. The commit comes from `RAILWAY_GIT_COMMIT_SHA` on GitHub deploys, else from `APP_COMMIT` in `apps/web/commit.env`, which the staging workflow writes like the API's, else `dev`.

`.railway/railway.ts` sets these too. `API_PROXY_SECRET` is a reference to the `api` service's variable, so each environment's secret is entered once, on `api`; `VITE_POSTHOG_KEY` is `preserve()`, entered by hand.

`API_INTERNAL_URL` is where server rendering reaches the API, read per request, so the prerender needs neither it nor the secret; a missing one fails the first request that calls the API. It must be https, except on Railway's private network (a host ending in `.railway.internal`, plain http inside one environment) and in development. With `API_PROXY_SECRET` the API trusts the visitor IP the web server sends in `x-soonlane-visitor-ip`: Railway's `X-Real-IP`, or `CF-Connecting-IP` when that address is a Cloudflare edge (`resolveEdgeIp`, the rule the API applies to its own requests, see [Client IP](#client-ip)). The API's `/ingest` proxy sends PostHog the address the same rule gives for the browser's own request.

### Local environment

```sh
cp apps/api/.env.example apps/api/.env.local   # then fill in the secrets
cp apps/web/.env.example apps/web/.env.local
bun run db:up
bun run db:migrate
bun run dev
```

`bun run dev` starts the web app on port 3000, the landing on 3001 and the API, which reads `apps/api/.env.local` ([Variables](#variables)); `API_PROXY_SECRET` must match in both files. `bun run db:up` starts Postgres 18 from `compose.yaml` in Docker, on `localhost:5433` with its data in the `postgres-data` volume; `docker compose down` stops it and keeps the data, `docker compose down -v` deletes it. Its URL belongs in `apps/api/.env.local` only (`DATABASE_URL`, already in the example), read by the API and by `bun run db:migrate` and `db:generate`. The web app needs no database variable. The files are git-ignored; never print them. Local sign-in uses the localhost redirect URI. With the Todoist pair set, Todoist returns to `http://localhost:4000/api/auth/callback/todoist`, which the Todoist app lists next to the production and staging callbacks.

### Linear OAuth

One public Linear OAuth app (Settings, API, OAuth applications, with Public on so accounts outside our workspace can connect) serves production, staging and localhost. Its callback URLs are `https://api.soonlane.com/api/auth/callback/linear`, `https://api.staging.soonlane.com/api/auth/callback/linear` and `http://localhost:4000/api/auth/callback/linear`; webhooks and client credentials stay off. Its client ID and secret go to `LINEAR_CLIENT_ID` and `LINEAR_CLIENT_SECRET` on `api` in each environment (both `preserve()`), and locally to `apps/api/.env.local`. Without them the user menu shows no Linear item.

Signed-in screenshots without Google: `bun run --cwd apps/api dev:session` upserts "Sample User" (`sample@soonlane.test`) with a session in the development database and prints the session cookie; send that cookie to the dev server. `dev:session --delete` removes the user with its sessions and tasks; the script refuses `APP_ENV=production` and `NODE_ENV=production`, and it refuses any database that is not on `localhost`, `127.0.0.1` or `::1`.

### Stripe

Stripe sells Pro through Managed Payments ([ADR 0022](decisions/0022-pro-plan-sold-through-stripe-managed-payments.md)). Production uses the live account, staging and localhost a sandbox of it. Without `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` on `api` billing is not configured: every account is Pro and no upgrade UI shows, and that is the state until the steps below are done. The API refuses to start with only one of the two. A self-hosted copy never sets them (`self-host/compose.yaml` has neither).

The webhook endpoint and the checkout are not wired yet (SOON-94, second PR). Leave both variables unset until that PR is deployed: with keys and no webhook, every account reads as free.

Once it is, in each Stripe account (the sandbox for staging, live mode for production):

1. Settings, Managed Payments: turn it on, and keep the support address in Business details monitored.
2. Product catalog: one product, Soonlane Pro, tax code `txcd_10103000`, with two prices in USD and tax behavior exclusive: $5 a month with lookup key `pro_monthly`, and $48 a year with lookup key `pro_yearly`.
3. Developers, Webhooks: an endpoint at `https://api.soonlane.com/api/auth/stripe/webhook` (staging: `https://api.staging.soonlane.com/api/auth/stripe/webhook`) on API version `2025-03-31.basil` or later, sending `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted`. Its signing secret goes to `STRIPE_WEBHOOK_SECRET`.
4. Developers, API keys: the secret key goes to `STRIPE_SECRET_KEY` on `api` (both variables are `preserve()`), then redeploy `api`.
5. Signed in to the app, check that `identity.me` now returns `"plan":"free"` for an account that never bought Pro.

Locally, put a sandbox's pair in `apps/api/.env.local` and forward webhooks with `stripe listen --forward-to localhost:4000/api/auth/stripe/webhook`, whose printed secret is the local `STRIPE_WEBHOOK_SECRET`.

### Google OAuth

Better Auth runs on the API with the API's origin as its base URL, so Google returns to the API host, which sets the session cookie on the environment's domain and redirects to the app. The OAuth client (type **Web application**) needs the redirect URIs `https://api.soonlane.com/api/auth/callback/google`, `https://api.staging.soonlane.com/api/auth/callback/google` and `http://localhost:4000/api/auth/callback/google`. The app sends absolute callback and error URLs on the page's own origin, which must be in the API's `TRUSTED_ORIGINS`; the API refuses relative ones, other hosts and its own.

Account deletion needs Google's `auth_time` claim (SOON-51). Without it, `/delete-user` refuses everyone. Before deploying it, turn on **Session age claims** in Google Auth Platform, Settings, Advanced settings, for the project of the Web client above. The one client serves production, staging and localhost. Under Audience the app must show In production, and Verification Center must show it verified. Google sends the claim only to sign-ins that ask for it, and the API asks on every Google sign-in, so turning the setting on changes nothing else.

To check that Google returns a fresh `auth_time`, deploy to staging and use a browser already signed in to Google:

1. Sign in to `https://app.staging.soonlane.com`, wait more than 5 minutes, open the user menu, choose Delete account and press Delete account. Expect one of two answers:
   - The dialog asks you to sign in again, and the API log shows `[Account deletion] Refused: the Google login is N s old.` Go on to step 2.
   - When your Google login is more than a minute older than the Soonlane sign-in, the dialog already asks you to sign out of Google in this browser, and the log shows `Refused: the Google login is N s old and the session started M s after it.` (`reason: GOOGLE_LOGIN_NOT_RENEWED`). Go straight to step 4.
2. Press Continue with Google. If Google checks you (password or passkey), complete it. Back in the dialog, press Delete account within 5 minutes.
3. The account is deleted when Google checked you. `Refused: the Google ID token has no auth_time.` means the setting is off or the app is not verified. On 2026-11-17, Chrome already signed in to Google showed only the account chooser and kept the earlier login. The log then shows the line with both ages, and the dialog asks you to sign out of Google in this browser.
4. Sign out of Google in that browser, press Continue with Google, complete Google's check, and press Delete account within 5 minutes. The account is deleted. This step verifies the recovery the web dialog promises.
5. Repeat on the iPhone app and on the Android app (Settings, Delete account) against staging. Read the API log the same way. Only Android shows the sign-out message; check that signing out of Google in the phone's browser is possible and that Google then checks you. The iPhone's sheet keeps no Google session.

`/delete-user` allows 5 calls an hour per IP, and refusals count, so test the platforms from different networks or an hour apart. A 429 is that limit, not the check.

## Landing

`apps/landing` has no server at run time. `bun run --cwd apps/landing build` prerenders every page into `apps/landing/dist/client`, with `robots.txt`, `sitemap.xml`, `blog/rss.xml`, `changelog/rss.xml` and `404.html`, and ends with `scripts/check-static.ts`, which fails the build unless every sitemap URL has a page, robots fits `APP_ENV`, both RSS feeds exist and the not-found page exists. `dist/server` exists only for the prerender and never ships.

| Variable           | Read at | Production   | Staging   | Local                 |
| ------------------ | ------- | ------------ | --------- | --------------------- |
| `APP_ENV`          | build   | `production` | `staging` | unset (`development`) |
| `VITE_POSTHOG_KEY` | build   | optional     | optional  | optional              |
| `PORT`             | run     | `8080`       | `8080`    | 3001 (Vite)           |

`APP_ENV` picks the app's and the API's origins and the cookie prefix from `LANDING_ENVIRONMENTS` (`apps/landing/src/modules/landing/presentation/landing-environment.constants.ts`), which must match what this file gives `web` and `api`. It also decides robots (a production build allows crawling, every other build blocks it) and the blog's drafts (a production build leaves drafts and future posts out, [blog.md](blog.md)). Canonical links and the sitemap always use `https://soonlane.com`. The commit for analytics comes from `RAILWAY_GIT_COMMIT_SHA`, else `APP_COMMIT` in `apps/landing/commit.env`, which the staging workflow writes, else `dev`. A new value for any of them needs a new build.

What Caddy sends:

- `/assets/*`: `cache-control: public, max-age=31536000, immutable`. Everything else: `no-cache`.
- An unknown path, a missing asset included: `404.html` with status 404 and `no-store`.
- `sitemap.xml` as `application/xml`, `blog/rss.xml` and `changelog/rss.xml` as `application/rss+xml`, `robots.txt` as `text/plain`, all `charset=utf-8`; zstd or gzip for clients that accept them.
- On every response: `Strict-Transport-Security: max-age=31536000`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` and a CSP that allows the landing's own files, inline scripts (the signed-in hint and the router's data) and the two API hosts for PostHog's proxy and its scripts.
- `/health`: an empty 200.

To check the image locally, from the repository root:

```sh
docker build -f apps/landing/Dockerfile --build-arg APP_ENV=staging -t soonlane-landing .
docker run --rm -p 127.0.0.1:8080:8080 soonlane-landing
```

## Migrations

The pre-deploy command `bun packages/db/scripts/migrate.ts` applies the Drizzle migrations from `packages/db/migrations` to `DATABASE_URL`. It runs in the built image after the build and before the new deployment takes traffic, where the private network is reachable. When it fails, the deployment fails and the previous one keeps serving; the pending migrations run in one transaction, so a failure leaves none of them applied. A change under `packages/db` deploys production, so a merged migration reaches it.

Staging's web server calls the staging API, so it uses staging's Postgres. Nothing migrates the local database; run `bun run db:migrate` after a new migration ([Local environment](#local-environment)).

## Client IP

Better Auth's rate limits count per client IP, which the API's entry settles (`ARCHITECTURE.md`, Client IP): the visitor IP the web server sends with the proxy secret, otherwise `X-Real-IP` from Railway's edge, or `CF-Connecting-IP` when `X-Real-IP` is a Cloudflare edge address (production's host is proxied by Cloudflare, staging's is DNS only). Checks on staging, with `curl -4`:

```sh
# a wrong secret is refused
curl -s -o /dev/null -w '%{http_code}\n' -H 'x-soonlane-proxy-secret: wrong' https://api.staging.soonlane.com/api/auth/get-session
# 403
# forged headers do not change the rate-limit key, which holds the caller's real IP (curl -4 ifconfig.me)
curl -s -H 'X-Real-IP: 203.0.113.9' -H 'X-Forwarded-For: 203.0.113.9' -H 'CF-Connecting-IP: 203.0.113.9' https://api.staging.soonlane.com/api/auth/get-session
```

## CORS and return addresses

The browser calls `/api/auth` and `/api/rpc` directly. Checks on staging:

```sh
# a trusted origin's preflight: 204 with that exact origin, credentials, GET, POST, content-type, max-age 7200, Vary: Origin
curl -si -X OPTIONS -H 'Origin: https://app.staging.soonlane.com' -H 'Access-Control-Request-Method: POST' https://api.staging.soonlane.com/api/rpc/identity/me
# another subdomain, the landing, production's origin or the API's own: 403 for the preflight and the request
curl -s -o /dev/null -w '%{http_code}\n' -X POST -H 'Origin: https://evil.staging.soonlane.com' -H 'content-type: application/json' -d '{"json":null}' https://api.staging.soonlane.com/api/rpc/identity/me
# return addresses: a foreign host, a relative path, the API host or no body callbackURL is 400
curl -s -X POST -H 'Origin: https://app.staging.soonlane.com' -H 'content-type: application/json' -d '{"provider":"google","callbackURL":"/"}' https://api.staging.soonlane.com/api/auth/sign-in/social
```

A deploy replaces the API before the web app, so for a few minutes a page loaded from the previous web build may call the new API: harmless while the cookie names and origins stay the same, but a change to either signs those tabs out until they reload. A cached preflight (2 hours in Chrome, up to a day in Firefox) can hide a CORS change; test in a fresh profile.

## Staging

Staging has no repository connected, so a push deploys nothing. To deploy a branch, tag or commit, run the **Deploy staging** workflow (Actions, or `gh workflow run deploy-staging.yml -f ref=<ref>`). It checks out the ref, writes its commit into `apps/api/commit.env`, `apps/web/commit.env` and `apps/landing/commit.env`, and runs `railway up` with the `RAILWAY_TOKEN_STAGING` secret for `api`, then `web`, then `landing`, waiting each time until the deployment passes its health check, so neither the app nor the landing calls an API older than itself. Then:

```sh
curl https://api.staging.soonlane.com/health
# {"ok":true,"environment":"staging","commit":"<sha>"}
curl https://app.staging.soonlane.com/health
# {"ok":true,"environment":"staging","commit":"<short sha>"}
curl -s -o /dev/null -w '%{http_code}\n' https://staging.soonlane.com/health
# 200 from Caddy
curl https://staging.soonlane.com/robots.txt
# User-agent: * and Disallow: /
curl -s -o /dev/null -w '%{http_code}\n' https://staging.soonlane.com/today
# 404: the app is on app.staging.soonlane.com
curl -s -o /dev/null -D - https://staging.soonlane.com/blog | grep -i -E '^HTTP|^cache-control|^content-security-policy'
# 200, no-cache and the CSP
curl -si -H 'Origin: https://staging.soonlane.com' https://api.staging.soonlane.com/ingest/static/array.js | grep -i -E '^HTTP|^access-control'
# 200 with that exact origin and no allow-credentials; 404 without POSTHOG_KEY on api
```

## Production

Production builds `main` through Railway's GitHub connection with **Wait for CI**: Railway holds each push to `main` until every workflow run on that commit has finished, skips the deploy if any of them failed, and deploys a service only when one of its watched paths changed. `api` watches `apps/api`, the `analytics`, `auth`, `contracts`, `db` and `domain` packages, `version.json`, `tooling/typescript-config`, `tooling/vite-config` (its build script reads the commit and the source map upload settings there), the root `package.json`, `bun.lock` and `bunfig.toml`. `web` watches `apps/web`, the `analytics`, `app`, `auth`, `contracts`, `domain` and `ui` packages, `tooling/tailwind-config`, `tooling/typescript-config`, `tooling/vite-config`, `version.json`, the root `package.json`, `bun.lock` and `bunfig.toml`. `landing` watches `apps/landing`, the `analytics`, `auth`, `domain` and `ui` packages, the same three tooling folders, `version.json`, `CHANGELOG.md`, `.dockerignore`, the root `package.json`, `bun.lock` and `bunfig.toml`, so a release PR rebuilds `/changelog`. A change to one app alone deploys only that service; a shared package deploys every service that reads it, each on its own, so for a few minutes one may be newer than another. Nothing else deploys production; never run `railway up` against it, except the one fallback in [The site service](#the-site-service).

Railway judges each push on its own: it waits for that commit's workflow runs, skips the commit when one of them failed or when CI was cancelled and no other workflow on it passed, and matches the watched paths against that commit's changes, not against the commit the service runs. Three workflows run on a push to `main`: CI, Images, and Release when the push changes `version.json`, as a merged release PR does. A failed Images job or Release `desktop` job does not block the deploy: on a push both set `continue-on-error`, so the run stays green and the failure shows as an error annotation and a line in the run's summary; rerun that job from the run's page. A manual run of either still fails, and a failed CI run or Release `stable` job still blocks the deploy. A push skipped for its CI is therefore never deployed by a later push that touches none of the service's paths. CI on `main` runs each push in its own concurrency group, so a later merge never cancels an earlier one's run; pull request runs still cancel their older runs.

To see whether a service is behind `main`, compare the commit `/health` reports (for `landing`, whose `/health` is empty, the commit of its latest successful deployment in the list below) with the commits since then that touch its watched paths, and read the skip reason of each push:

```sh
git fetch origin main
curl -s https://app.soonlane.com/health      # web: "commit":"<short sha>"
curl -s https://api.soonlane.com/health      # api: "commit":"<sha>"
git log --oneline <commit from /health>..origin/main -- <watched paths of the service>
railway deployment list --service web --environment production --json \
  | jq -r '.[] | [.createdAt, .status, .meta.commitHash[0:7], (.meta.skippedReason // "")] | @tsv'
```

A service is behind when that `git log` lists a commit. "No changes to watched files" is expected; "CI check suite failed" on a commit that touched the service's paths means that push was not deployed, and its change is missing as long as the `git log` lists it. Deploy the commit at the tip of `main` by hand, then check `/health` again:

```sh
railway redeploy --service web --environment production --commit <sha> --yes
```

`--commit` builds that commit of the connected repository once without pinning it, and the next push to `main` deploys as usual; `--from-source` deploys the latest commit of the connected branch. Without either flag, `redeploy` reruns the current build.

## DNS

Records in Cloudflare (`soonlane.com` zone), with SSL mode Full (strict) for the zone, which Railway's certificates satisfy. The production hosts are proxied: Cloudflare flattens the apex CNAME, and its edge compresses and terminates TLS in front of Railway. The staging hosts stay DNS only, like `api.staging.soonlane.com`, which Cloudflare's universal certificate does not cover because it sits two levels deep. `www.soonlane.com` is not a Railway domain: a proxied record for `www` and a Cloudflare redirect rule send it to the apex, so no code handles it. Nothing depends on Railway's generated `*.up.railway.app` host: the deploy health check runs inside Railway and the staging workflow reads the deployment status.

| Host                       | Type  | Name                          | Value                                                                  | Proxy     |
| -------------------------- | ----- | ----------------------------- | ---------------------------------------------------------------------- | --------- |
| `api.soonlane.com`         | CNAME | `api`                         | `dw86xh7f.up.railway.app`                                              | Proxied   |
| `api.soonlane.com`         | TXT   | `_railway-verify.api`         | `railway-verify=…` (`railway domain status api.soonlane.com`)          | DNS only  |
| `api.staging.soonlane.com` | CNAME | `api.staging`                 | `8jedkcb7.up.railway.app`                                              | DNS only  |
| `api.staging.soonlane.com` | TXT   | `_railway-verify.api.staging` | `railway-verify=…` (`railway domain status api.staging.soonlane.com`)  | DNS only  |
| `soonlane.com`             | CNAME | `@`                           | the target `railway domain soonlane.com` prints                        | Proxied   |
| `soonlane.com`             | TXT   | `_railway-verify`             | `railway-verify=…` (`railway domain status soonlane.com`)              | DNS only  |
| `www.soonlane.com`         | CNAME | `www`                         | `soonlane.com`                                                         | Proxied   |
| `staging.soonlane.com`     | CNAME | `staging`                     | the target `railway domain staging.soonlane.com` prints                | DNS only  |
| `staging.soonlane.com`     | TXT   | `_railway-verify.staging`     | `railway-verify=…` (`railway domain status staging.soonlane.com`)      | DNS only  |
| `app.soonlane.com`         | CNAME | `app`                         | the target `railway domain app.soonlane.com` prints                    | Proxied   |
| `app.soonlane.com`         | TXT   | `_railway-verify.app`         | `railway-verify=…` (`railway domain status app.soonlane.com`)          | DNS only  |
| `app.staging.soonlane.com` | CNAME | `app.staging`                 | the target `railway domain app.staging.soonlane.com` prints            | DNS only  |
| `app.staging.soonlane.com` | TXT   | `_railway-verify.app.staging` | `railway-verify=…` (`railway domain status app.staging.soonlane.com`)  | DNS only  |

The `www` redirect rule (Rules, Redirect Rules): when the hostname equals `www.soonlane.com`, redirect to the dynamic URL `concat("https://soonlane.com", http.request.uri.path)` with status 301, preserving the query string.

## Cutover

Igor's steps, in order. Each one says how to check it. Variable and record values never go into the repository, a ticket or a chat.

1. **Staging secrets** on the `api` service in `staging`: `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `API_PROXY_SECRET`; optional `ALLOWED_EMAILS`, `POSTHOG_KEY`, `POSTHOG_PERSONAL_API_KEY`, and `VITE_POSTHOG_KEY` on `web`. Check: `railway variables --service api --environment staging --json | jq 'keys'` lists the names.
2. **Staging DNS**: the `staging` and `api.staging` CNAMEs and their `_railway-verify` TXT records from the table. Check: `railway domain status staging.soonlane.com` and `railway domain status api.staging.soonlane.com` report the domain verified and the certificate issued.
3. **Staging deploy**: run **Deploy staging** with the ref to test. Check: the curl commands under [Staging](#staging), then sign in on https://app.staging.soonlane.com.
4. **Production secrets** on the `api` service in `production`: `DATABASE_URL` (`${{Postgres.DATABASE_URL}}`), `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `API_PROXY_SECRET`; optional `ALLOWED_EMAILS`, `POSTHOG_KEY`, `POSTHOG_PERSONAL_API_KEY`, and `VITE_POSTHOG_KEY` on `web`. Check: the same `jq 'keys'` listing for `production`.
5. **The `web` service and the site's domain**: `web` does not exist in production before this step, and a domain needs its service. Apply a copy of `.railway/railway.ts` without the production `web` custom domain (`railway config apply --file <copy> --environment production`), which creates `web` with its variables, health check and GitHub source, and Railway deploys `main` to it. Then `railway domain soonlane.com --service web --environment production --port 8080`, which prints the CNAME target and the TXT value.
6. **The final apply**: `railway config apply --file .railway/railway.ts --environment production` with the unmodified file from `main`, after the PRs are on `main`; the domain exists by now, so it changes nothing. Check: `railway config plan --file .railway/railway.ts --environment production` reports nothing to change, and `railway deployment list --service web --environment production` and the same for `api` show a successful deployment.
7. **Railway's GitHub app** must have access to `Mnigos/soonlane`, or step 5 creates a source that never deploys. Check: the deployments in step 6.
8. **Production DNS**: the apex CNAME and its TXT, the `api` CNAME and its TXT from the table, the proxied `www` record and the redirect rule, SSL mode Full (strict). Until Railway has verified a custom domain, its edge answers "Application not found" for that host, so these checks pass only once DNS points at Railway. Check:

```sh
curl https://soonlane.com/health
# {"ok":true,"environment":"production","commit":"<short sha>"}
curl -sI https://soonlane.com/ | grep -i -E '^HTTP|^server'
# 200, server: cloudflare
curl -sI https://www.soonlane.com/blog | grep -i -E '^HTTP|^location'
# 301 to https://soonlane.com/blog
curl https://soonlane.com/robots.txt
# Allow: / and Sitemap: https://soonlane.com/sitemap.xml
curl https://api.soonlane.com/health
# {"ok":true,"environment":"production","commit":"<sha>"}
```

Then sign in on https://app.soonlane.com, add and complete a task, and check that the Mac app still loads.

## The app host

The app moved from `soonlane.com/app` to `app.soonlane.com` ([ADR 0013](decisions/0013-three-hosts-on-railway.md), update of 2026-11-13). The `web` service has two custom domains per environment, the most Railway's Hobby plan allows. Igor's steps, in order:

1. **Staging domain**: `railway domain app.staging.soonlane.com --service web --environment staging --port 8080`, then its CNAME and TXT records from the [DNS](#dns) table. Check: `railway domain status app.staging.soonlane.com` reports it verified with a certificate.
2. **Staging config and deploy**: `railway config apply --file .railway/railway.ts --environment staging` from the branch, then **Deploy staging** with the branch. Check: the curl commands under [Staging](#staging), sign in on https://app.staging.soonlane.com, and "Open app" on https://staging.soonlane.com leads there.
3. **Production domain**: `railway domain app.soonlane.com --service web --environment production --port 8080`, then its proxied CNAME and its TXT. Check: `railway domain status app.soonlane.com`. Until the merge it serves the current build.
4. **The Mac app**: the release that loads `https://app.soonlane.com` ([SOON-125](https://linear.app/rigtch/issue/SOON-125)) ships with the switch; installed builds for `https://soonlane.com` show a 404 from then on.
5. **Before the merge, by hand**: give production's `web` the new origins without a deploy (the running build ignores them), let `api` trust both origins, today's and the new one, and point `api`'s `APP_URL` (Better Auth's error page and the calendar events' link) at the app host, whose domain already serves the current build. Check: once `api` has redeployed, the preflight under [CORS](#cors-and-return-addresses), pointed at `api.soonlane.com`, answers 204 for both `https://soonlane.com` and `https://app.soonlane.com`, and the app at `soonlane.com/app` still works.

   ```sh
   railway variable set VITE_APP_URL=https://app.soonlane.com VITE_SITE_URL=https://soonlane.com --service web --environment production --skip-deploys
   railway variable set TRUSTED_ORIGINS=https://soonlane.com,https://app.soonlane.com APP_URL=https://app.soonlane.com --service api --environment production
   ```

6. **Merge**: Railway builds `web` from `main` with its variables in place, and `api` too. The old `web` serves until the new one is live, and both origins are trusted all along. Check: signing in on https://app.soonlane.com works without signing in again, and:

   ```sh
   curl -s -o /dev/null -w '%{http_code}\n' https://soonlane.com/app
   # 404
   curl -sI https://app.soonlane.com/ | grep -i -E '^HTTP|^location'
   # 307 to /login when signed out
   curl https://app.soonlane.com/robots.txt
   # User-agent: * and Disallow: /
   ```

7. **Apply**: once the new `web` deployment is live, run `railway config apply --file .railway/railway.ts --environment production` from `main`. It drops `soonlane.com` from `TRUSTED_ORIGINS`; `web` and `APP_URL` already have their values. Check: `railway config plan --file .railway/railway.ts --environment production` reports nothing to change, the preflight answers 204 for `https://app.soonlane.com` and 403 for `https://soonlane.com`, and sign-in on the app still works.
8. **PostHog**: add `https://app.soonlane.com` and `https://app.staging.soonlane.com` to the project's authorized URLs. Google's and Todoist's redirect URIs are on the API host and do not change.

No step leaves the app without a trusted origin: the old app's origin stays trusted until the new app is live. Staging takes the shorter order of steps 1 and 2: between the apply and the end of **Deploy staging**, the old staging build cannot call the API, which only affects testers.

## The site service

The service and `apps/site` were renamed to `landing` later ([The landing rename](#the-landing-rename)); the steps below keep the names of the time.

The public pages moved from `web` to the static `site` service ([ADR 0013](decisions/0013-three-hosts-on-railway.md), update for SOON-128). A custom domain belongs to one service at a time, and the file can declare a domain only once it exists, so the domains move by hand before the file is applied. Igor's steps, in order; variable values never go into the repository, a ticket or a chat.

1. **Staging service**: create an empty service named `site` in `staging` (dashboard: **New → Empty Service**). Delete `staging.soonlane.com` from `web` (its **Settings → Networking**), then `railway domain staging.soonlane.com --service site --environment staging --port 8080` and update the `staging` CNAME and its `_railway-verify.staging` TXT to what it prints. Staging shows no public pages until step 3 ends. Check: `railway domain status staging.soonlane.com` reports it verified with a certificate.
2. **Staging config**: `railway config apply --file .railway/railway.ts --environment staging` from the branch. It gives `site` its Dockerfile build, health check and variables, `api` its `SITE_URL`, and drops `VITE_APP_URL` from `web`. Then `railway variable set VITE_POSTHOG_KEY=<web's value> --service site --environment staging --skip-deploys` if staging has analytics. Check: `railway config plan --file .railway/railway.ts --environment staging` reports nothing to change.
3. **Staging deploy**: run **Deploy staging** with the branch. Check: the curl commands under [Staging](#staging); "Open app" and "Log in" on https://staging.soonlane.com lead to https://app.staging.soonlane.com; Accept in the consent banner sends `/ingest` requests to `api.staging.soonlane.com` that answer 200 (the browser's network panel).
4. **Production, before the merge**: give `api` the site's origin without a deploy (the running build ignores it, and the head's API refuses to start without it). `/ingest` on the API host answers only with `api`'s own `POSTHOG_KEY`, not the browser apps' `VITE_POSTHOG_KEY`, so check that it is there; without it both apps' events get 404 once they send to the API.

   ```sh
   railway variable set SITE_URL=https://soonlane.com --service api --environment production --skip-deploys
   railway variables --service api --environment production --json | jq 'has("POSTHOG_KEY")'
   # true
   ```

5. **Production service**: first make sure the head carries everything production's `api` runs, or steps 5 and 6 take features away from the running `web`: rebase the stack on `main` and push it, then check `git merge-base --is-ancestor <commit api runs> <head sha>` (the commit from `railway deployment list --service api --environment production`). Use that head for steps 5 and 6, and run the check again before step 6 if `main` moved since. Then apply a copy of the branch's `.railway/railway.ts` in which `site` has no `domains` and `web` stays as in `main`'s file, with both domains and `VITE_APP_URL` (`railway config apply --file <copy> --environment production`). It creates `site` with its GitHub source, Dockerfile build, watch patterns and variables, and leaves `web` alone. Railway may try to build `main` for `site` and fail, since `main` has no `apps/site` yet; nothing serves it. Set `VITE_POSTHOG_KEY` on `site` to `web`'s value (`--skip-deploys`), then build the branch's head once: `railway redeploy --service site --environment production --commit <head sha> --yes`. Check: `railway deployment list --service site --environment production` shows that commit as `SUCCESS`, which means `/health` answered.
6. **API ahead of the merge**: with step 5's head and its check still true, `railway redeploy --service api --environment production --commit <head sha> --yes`. The head's API answers auth and RPC as before and adds `/ingest`, while the running `web` keeps its own `/ingest` for the app. Until the merge, merge nothing else that touches `api`'s watched paths: it would deploy `main`'s API without `/ingest`. Check: `curl -s https://api.soonlane.com/health` reports the head's commit, and:

   ```sh
   curl -si -H 'Origin: https://soonlane.com' https://api.soonlane.com/ingest/static/array.js | grep -i -E '^HTTP|^access-control|^cache-control'
   # 200, Access-Control-Allow-Origin: https://soonlane.com, no allow-credentials, Cache-Control: private, max-age=…
   ```

7. **Domain swap**: delete `soonlane.com` from `web`, then `railway domain soonlane.com --service site --environment production --port 8080`, and point the apex CNAME and the `_railway-verify` TXT at what it prints (Cloudflare, proxied). Only between the delete and Railway's certificate for the new target are the public pages unavailable; that is also the only time the site sends no events, since `/ingest` on the API host is already live. Check:

   ```sh
   curl -sI https://soonlane.com/ | grep -i -E '^HTTP|^content-security-policy|^cache-control'
   # 200, the CSP and no-cache: Caddy, not the Bun server
   curl https://soonlane.com/robots.txt
   # Allow: / and Sitemap: https://soonlane.com/sitemap.xml
   curl -s -o /dev/null -w '%{http_code}\n' https://soonlane.com/missing
   # 404
   curl -sI https://www.soonlane.com/blog | grep -i -E '^HTTP|^location'
   # 301 to https://soonlane.com/blog
   ```

8. **Merge**: Railway builds `api`, `web` and `site` from `main`. Check: `curl https://app.soonlane.com/robots.txt` blocks everything, `curl -s -o /dev/null -w '%{http_code}\n' https://app.soonlane.com/privacy` is 404, sign-in on https://app.soonlane.com still works, and the `/ingest` preflight from the site's origin answers 204:

   ```sh
   curl -si -X OPTIONS -H 'Origin: https://soonlane.com' -H 'Access-Control-Request-Method: POST' https://api.soonlane.com/ingest/e/ | grep -i -E '^HTTP|^access-control'
   # 204, Access-Control-Allow-Origin: https://soonlane.com, no allow-credentials
   ```

   App tabs still open on the old build keep posting to `app.soonlane.com/ingest`, which the new `web` no longer proxies; their events are lost until the tab reloads.

9. **Apply**: `railway config apply --file .railway/railway.ts --environment production` from `main`. The domains are in place by now, so it only drops `VITE_APP_URL` from `web`, which the merged build no longer reads. Check: `railway config plan --file .railway/railway.ts --environment production` reports nothing to change.

**Going back** before the merge: delete `soonlane.com` from `site`, add it to `web` again (`railway domain soonlane.com --service web --environment production --port 8080`) and point the CNAME and TXT at what it prints; `web`'s running build still serves the public pages, and the head's API can stay. After the merge `web` no longer has them, so the way back is reverting the merge.

If step 5 or 6 refuses a commit that is not on `main`, visitors have seen no change yet. Do not merge first: until the swap, `soonlane.com` would show the app's sign-in, and the site's events would be lost from the swap until the merged `api` is live. Instead, after step 5's check that the head carries the commit production's `api` runs, deploy `api`, then `site`, from a clean checkout of the head the way **Deploy staging** does (write each `commit.env`, then `railway up --service <name> --environment production`), the one time production takes an upload, and go on with step 7.

## The landing rename

`apps/site` became `apps/landing`, the Railway service `site` became `landing`, the API's `SITE_URL` became `LANDING_URL` and the web build's `VITE_SITE_URL` became `VITE_LANDING_URL`. `.railway/railway.ts` finds a service by its name, so the service is renamed by hand before the file is applied; a rename keeps its domains, variables, GitHub source and deployments. Igor's steps, in order:

1. **Before the merge**: rename the service `site` to `landing` (its **Settings → Service Name**; one service serves both environments, so this renames it in both). Then give the new names their values without a deploy; the running builds ignore them, and the merged ones refuse to start or build without them:

   ```sh
   railway variable set LANDING_URL=https://soonlane.com --service api --environment production --skip-deploys
   railway variable set VITE_LANDING_URL=https://soonlane.com --service web --environment production --skip-deploys
   railway variable set LANDING_URL=https://staging.soonlane.com --service api --environment staging --skip-deploys
   railway variable set VITE_LANDING_URL=https://staging.soonlane.com --service web --environment staging --skip-deploys
   ```

   Check: `railway config plan --file .railway/railway.ts --environment production` from the branch lists only `landing`'s Dockerfile path and watch patterns and the removal of `SITE_URL` and `VITE_SITE_URL`.
2. **Merge**: Railway builds `api` and `web` from `main` with the new variables. `landing` still points at `apps/site/Dockerfile`, so its build fails and the previous deployment keeps serving `soonlane.com`.
3. **Apply**: `railway config apply --file .railway/railway.ts --environment production` from `main`. It sets `landing`'s Dockerfile path and watch patterns and removes `SITE_URL` and `VITE_SITE_URL`. Then build `main` once: `railway redeploy --service landing --environment production --commit <merge sha> --yes`. Check: `railway deployment list --service landing --environment production` shows that commit as `SUCCESS`, `curl -sI https://soonlane.com/` answers 200, `railway config plan` reports nothing to change.
4. **Staging**: staging services have no GitHub source, so an apply that deletes `SITE_URL` would redeploy the old `api`, which needs it. First run **Deploy staging** with `main`: `api` and `web` go live with the new variables from step 1, and `landing` fails like production's in step 2. Then run the same apply with `--environment staging`, and **Deploy staging** with `main` once more.

Locally, rename `SITE_URL` to `LANDING_URL` in `apps/api/.env.local` (and `VITE_SITE_URL` in `apps/web/.env.local`, if set), or the local API refuses to start.

## Email codes

Sign-in codes go out through Resend's HTTP API, since Railway's Hobby plan blocks outbound SMTP ([ADR 0009](decisions/0009-open-sign-in.md), SOON-201 update). Igor's steps, in order:

1. **Sending domains**: in Resend, add `mail.soonlane.com` and `mail.staging.soonlane.com` in the region `eu-west-1` (Ireland), which the privacy policy names, and create their SPF, DKIM and DMARC records in Cloudflare as Resend lists them, DNS only. Check: Resend shows both domains as Verified.
2. **Staging**: on the `api` service in `staging`, set `EMAIL_FROM` (`Soonlane Staging <code@mail.staging.soonlane.com>`) and `RESEND_API_KEY` (a sending key for that domain), and redeploy. Check: `curl -s -X POST https://api.staging.soonlane.com/api/rpc/identity/signInMethods -H 'content-type: application/json' -d '{}'` answers `{"json":{"google":true,"emailCode":true}}`; `curl -s -X POST https://api.staging.soonlane.com/api/auth/email-otp/send-verification-otp -H 'origin: https://app.staging.soonlane.com' -H 'content-type: application/json' -d '{"email":"<your address>","type":"sign-in"}'` answers `{"success":true}` and the code arrives within a minute; the API log has no `[Email] A sign-in code was not sent`.
3. **Production**: set the same two variables on `production` (`Soonlane <code@mail.soonlane.com>` and a key for that domain) only once the web app's email sign-in and deletion are deployed there. Before that, anyone could create an email-code account with curl that no app could delete. Phone builds from before SOON-201's mobile PR offer only Google when deleting, so an email-only account deletes on the web until the tester has a newer build. Check: as in step 2, on `api.soonlane.com`.

## Review account

Apple's App Review and Google Play's App access sign in to the phone app with one account: `STORE_REVIEW_EMAIL` takes the fixed code `STORE_REVIEW_CODE` and gets no mail ([ADR 0009](decisions/0009-open-sign-in.md), SOON-249 update). The account is an ordinary user. Anyone who knows the address and the code can sign in as it, so the account holds only demo data and the address goes only into the stores' review notes. The address is the main protection: someone who knows it gets 15 guesses an hour at the code, and can use up the address's 5 codes an hour so the reviewer cannot sign in until the hour ends. If a user already has that address, the code signs into that user's account. It needs email codes on (Email codes above); without them the API refuses to start with the pair set. With `ALLOWED_EMAILS` set, list the address there too, or the first sign-in is refused.

1. **Set**: pick an address on a domain you own that no user has, with a random part nobody would guess (`echo "review-$(LC_ALL=C tr -dc a-z0-9 < /dev/urandom | head -c 16)@soonlane.com"`), and a random six-digit code (`LC_ALL=C tr -dc 0-9 < /dev/urandom | head -c 6; echo`). On the `api` service in `production`, set both variables and redeploy. `.railway/railway.ts` marks them `preserve()`, so an apply keeps them. Check: send a code to the address as in Email codes step 2; it answers `{"success":true}`, no mail arrives, and the app signs in with the address and the code. The first sign-in creates the account.
2. **Hand over**: enter the address and the code in App Store Connect (App Review Information, Sign-in required) and in Play Console (App content, App access). Say that the code goes in the "Email me a code" screen.
3. **Rotate**: set a new code and redeploy, then update both stores. The next code request for the address replaces the old code; until then the old one works for at most 10 minutes after its last send. If a wrong guess was in flight at that moment, it can put the old code back; when the new code is refused, request a code once more. Rotate when the code may have leaked, and at least whenever someone outside Apple and Google has seen it.
4. **Remove**: delete both variables and redeploy; the address then gets a mailed random code like any other. A code sent before the change stays valid, and is mailed to the address, while sends keep coming less than 10 minutes apart. Wait 10 minutes without sends, or delete it at once in the production database with `delete from verification where identifier = 'sign-in-otp-<address, lowercased>';` and check that it deleted 1 row. Google Play's App access expects the login to keep working while the declaration names it, so while the app is listed on Google Play the pair stays set in practice; remove it only after changing that declaration.

## Sign in with Apple

The iPhone app offers Sign in with Apple when the API has the team's Sign in with Apple key ([ADR 0009](decisions/0009-open-sign-in.md), SOON-255 update). The API signs a short-lived client secret with the key for every call to Apple: it redeems the app's authorization code at sign-in and revokes the user's Apple sign-in when the account is deleted. The web app does not offer Apple, so there is no Services ID and no return URL. Igor's steps, in order, in the Apple Developer account of team `UC8ZVHA9UD`:

1. **App ID**: Certificates, Identifiers & Profiles, Identifiers, `com.mnigos.soonlane`: tick **Sign In with Apple**, keep "Enable as a primary App ID", and save. EAS turns the capability on by itself on the next iOS build too; doing it here first keeps the key step below working.
2. **Key**: Keys, the plus button, a name such as `Soonlane Sign in with Apple`, tick **Sign in with Apple**, Configure, primary App ID `com.mnigos.soonlane`, Save, Continue, Register. Note the 10-character **Key ID** and download the `.p8` file; Apple offers the download once.
3. **Railway**: on the `api` service in `staging`, set `APPLE_TEAM_ID` (`UC8ZVHA9UD`), `APPLE_KEY_ID` (the Key ID) and `APPLE_PRIVATE_KEY` (the whole `.p8` file, from `-----BEGIN PRIVATE KEY-----` to the end line, as a multi-line value), and redeploy. Check: `curl -s -X POST https://api.staging.soonlane.com/api/rpc/identity/signInMethods -H 'content-type: application/json' -d '{}'` answers `"apple":true`. Then set the same three on `production` and check `https://api.soonlane.com` the same way. Both environments use the one key, since both serve the same bundle id. Delete the downloaded `.p8` once both are set.
4. **Build**: the capability is a new entitlement, so the iPhone app needs a new build: run the Mobile workflow with `platform=ios` (`docs/release.md`, Mobile). Builds made before it show no Apple button even when the API offers Apple.
5. **Test on TestFlight**: sign in with Apple and choose Hide My Email; sign out; sign in with Apple again and land in the same account; then Settings, Delete account (it asks for a fresh Apple sign-in after 5 minutes). Afterwards iOS Settings, your name, Sign in with Apple no longer lists Soonlane, which shows the revocation reached Apple. An Apple sign-in that shares its address ("Share My Email") with an account made with Google or an email code ends with "This email already has a Soonlane account" and changes nothing.
6. **Mail to relay addresses**: Apple forwards mail to `@privaterelay.appleid.com` only from registered senders. Once email codes are on (Email codes above), open Certificates, Identifiers & Profiles, Services, **Sign in with Apple for Email Communication**, Configure, and register the domains `mail.soonlane.com` and `mail.staging.soonlane.com` and the senders `code@mail.soonlane.com` and `code@mail.staging.soonlane.com`. Apple checks SPF for each domain, which the Resend records already provide. Without this, users who hid their address never get a code.

**Rotate** the key when it may have leaked: create a second Sign in with Apple key as in step 2, set `APPLE_KEY_ID` and `APPLE_PRIVATE_KEY` to the new one in both environments, redeploy, check that an Apple sign-in still works on staging, and only then revoke the old key in Keys. Stored Apple refresh tokens belong to the app, not to a key, so revocations keep working with the new key. While the old key is revoked and the new one not yet deployed, Apple sign-ins fail and account deletions of Apple users answer "Your Apple sign-in could not be disconnected" (`invalid_client` in the API log).

**Remove** only while no Apple accounts exist, or keep the key: without it the API cannot revoke an Apple user's sign-in when they delete the account, so the deletion goes on with `An Apple account is deleted without its Apple sign-in revoked` in the log, and the user has to remove Soonlane in iOS Settings. To remove, delete the three variables and redeploy. The app hides the Apple button; Apple users sign in with Google or an email code to the same address, which reaches only an account whose address they can receive mail at.
