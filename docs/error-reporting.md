# Error reporting

The web app and the API send their errors to Rethrows, Soonlane's own error tracker, through the official Sentry SDKs (`@sentry/tanstackstart-react` and `@sentry/bun`, pinned at 11.18.0). PostHog keeps receiving the same errors ([analytics](analytics.md)) until Igor turns its error tracking off. Desktop, mobile and the landing send nothing to Rethrows. Without the DSN variables below nothing starts and nothing is sent: the apps build, start and behave as before.

## What sends what

- **Browser** (`apps/web/src/client.tsx`): Sentry starts in the entry chunk before hydration, so before `trackRouter` can load PostHog. Started later, between PostHog wrapping `window.onerror` and PostHog's remote config, it loses uncaught errors and rejections. It reports uncaught errors and unhandled rejections itself, and `defaultOnCatch` in `router.tsx` reports what a route boundary catches, next to PostHog's call. Envelopes go to the web host's tunnel, a short path of letters and digits derived from the DSN, which ad-blocker lists cannot match. The SDK leaves the app's own errors as PostHog saw them before: it does not add the host to a failed `fetch`'s message (`enhanceFetchErrorMessages: 'report-only'`, so only Rethrows gets the host), `Error.stackTraceLimit` is set back after `init` (the SDK raises it to 50), and `BrowserApiErrors`, which wraps timer and listener callbacks and adds its own frame to their stacks, is left out; errors in those callbacks still reach the global handlers.
- **Web server** (`apps/web/src/server.ts`): Sentry's request middleware (first in `start.ts`) reports what a request throws. The server entry forwards envelopes from the tunnel to Rethrows for `VITE_SENTRY_DSN` and for its own `SENTRY_DSN`, which the SDK always allows and serves on a second path derived from that DSN; an envelope for any other DSN gets 403. Nitro serves through `Bun.serve`, which the SDK's own tunnel interception does not cover, so the entry answers the tunnel before TanStack Start's middleware. It removes the visitor's address headers (`X-Forwarded-For` and the like) and `Referer` first, which the SDK would pass on to Rethrows; `Origin` stays.
- **API** (`apps/api/src/platform/config/sentry.config.ts`, the first import of `main.ts`): `Analytics.captureException` reports to both tools with the same safe error (name and stack frames only), user id and details, also without a PostHog key. Sentry's `Bun.serve` instrumentation reports an error thrown in a route outside Effect, which PostHog never sees. An uncaught exception or an unhandled rejection goes to Rethrows as the SDK captures it, not through `toSafeError`, but every API event loses its exceptions' messages in `beforeSend` (each keeps its type), since a driver's message carries the query's parameters, and with them any frame the SDK parsed out of a message line holding `at `, in the error and every error it links (cause, an aggregate's errors, a suppressed error's two); the process then exits with code 1, as it does without the SDK. On shutdown Sentry's queue and PostHog's flush together, under the one 10 s bound. Sentry's default ignore list skips a rejection whose error is named `AbortError` or `AI_NoOutputGeneratedError`: that one is neither sent nor fatal, while without the SDK it ends the process. The SDK's `Dedupe` is off here and on the web server, so two users hitting the same failure in a row are both reported; the browser keeps it.
- **Kept out**: cookies, headers, bodies, query strings, stack frame variables and the client address (`dataCollection`, and `beforeSend` keeps only a request's method and URL). URLs, in requests, breadcrumbs, stack frames and exception messages (a path in a message too, up to the next whitespace), lose their userinfo, query string and fragment, a calendar feed's token becomes `:token`, label and project names become `:name`, matched as the router matches them (any case, percent-encoded, a doubled slash). Anything shaped like an email address becomes `[email]` in the event's message, exception messages, a request's URL, and breadcrumb messages and top-level data strings; other user text in a message, such as a name, stays as written, and stack frame paths keep their `@`. PostHog's copy of a browser exception gets none of this: it keeps the message as thrown, an email address included. The browser SDK does not start on the desktop and Android sign-in pages, where PostHog never starts either, and drops an event from them after a client-side navigation; the path is read as the router reads it (decoded, any case, a doubled slash). No console or `sentry.event` breadcrumbs (the first keep whatever was logged, the second repeat an earlier error's message), and no `extra`, where the SDK serializes a rejected object's fields. PostHog's own requests leave no breadcrumb. No spans (`tracesSampleRate` stays unset) and no trace headers on any request (`tracePropagationTargets: []`).
- **Sessions**: since a release is set, the browser sends a session per page load, the API a request session for each `Bun.serve` request and the web server a process session. Rethrows stores none of them and answers every envelope with a rate-limit header that tells the SDK to skip sessions for an hour, so after a page's first envelope the SDK drops session updates without sending them.

The release is the 7-character commit (`readBuildInfo` on the web, `RAILWAY_GIT_COMMIT_SHA` or the bundled `APP_COMMIT` on the API), the value the source map upload uses. The environment is `APP_ENV`.

## Variables

| Service | Variable          | Read at | Production                        | Staging                               |
| ------- | ----------------- | ------- | --------------------------------- | ------------------------------------- |
| `api`   | `SENTRY_DSN`      | start   | `soonlane-api`'s DSN              | `soonlane-staging`'s DSN              |
| `web`   | `VITE_SENTRY_DSN` | build   | `soonlane-web`'s DSN              | `soonlane-staging`'s DSN              |
| `web`   | `SENTRY_DSN`      | start   | `soonlane-api`'s DSN              | `soonlane-staging`'s DSN              |

The three projects live in Rethrows production. The browser's DSN is public by nature, so it has a project of its own: a flood on it cannot silence the server's errors. The web server needs `SENTRY_DSN` for the tunnel: with only `VITE_SENTRY_DSN`, the browser's envelopes get 404 and are lost. Since 11.14 an SDK keeps the longest rate limit it saw, so a wrong DSN silences a process or a page for up to an hour after it is fixed. `.railway/railway.ts` marks the three `preserve()`, so an apply keeps the values entered by hand.

## Source maps

With `SENTRY_AUTH_TOKEN` set at build time, both builds upload their source maps to Rethrows, so an error shows its original TypeScript frames. Without the token nothing changes: no map is written, nothing is uploaded, and the output is the same file for file as a build without this step.

- **Web** (`apps/web/vite.config.ts`): `sentryTanstackStart` from `@sentry/tanstackstart-react/vite`, last among the Vite plugins, writes hidden maps for the browser and for Nitro's server build, uploads both and deletes every `.map`. The release calls are off (Rethrows has no release endpoints), telemetry is off, and a failed upload fails the build. The plugin's middleware wrapping, build-time instrumentation and release injection are off too, so the bundles differ by their debug IDs and, in the server bundle, by the plugin's tunnel call (`setTunnelRoute(undefined, "")` and the three helpers behind it). That call only applies the tunnel settings `serveTunnelIntegration` already has, so it changes nothing at run time. Every browser chunk and every server file starts with the plugin's snippet that registers its debug ID for the SDK; Nitro's `_runtime.mjs`, a few bundler helpers with no source of ours, is the one file whose map is not uploaded. Its option for the host is `sentryUrl`, not `url`. Under `NODE_ENV=development` the plugin skips the upload without an error, so a token build with it fails at once. A failed upload leaves the plugin's copy of the code and maps in the builder's temporary folder, never in `.output`. A SIGINT or SIGTERM deletes the maps already in `.output` and fails the build; the plugin's temporary copy stays, as after a failed upload.
- **API** (`apps/api/scripts/build.ts`): `bun build --sourcemap=external`, then the pinned `@sentry/cli` 3.8.2 runs `sourcemaps inject` and `sourcemaps upload`. Bun ends the bundle with its own `//# debugId=` line, and sentry-cli skips a file that has one, so the running API would never learn its debug ID; the script removes that line first, and sentry-cli then adds its snippet that registers the ID Bun already wrote into the map. Before the upload the script checks that every `.js` with a map carries that snippet with the map's ID, and fails the build if one does not, so a debug ID line Bun writes in another form cannot slip through. The script runs the native binary, not the Node wrapper, and looks for it only when the token is set, so a build without the token never needs it; the wrapper exits 0 when the binary dies from a signal. It drops an inherited `SENTRY_ALLOW_FAILURE`, which makes sentry-cli exit 0 after a failed command, and ignores an inherited `SENTRY_BINARY_PATH`, which could name that wrapper. A failed step fails the build, and every exit deletes the maps from `dist`; a SIGINT or SIGTERM first stops the running step and starts no other.
- The release in both is the 7-character commit from `readBuildInfo`, the value the SDKs send. Rethrows matches frames by debug ID.
- A green build means Rethrows accepted the upload, not that it finished assembling the bundle: neither client waits for that yet. Step 3 of the [rollout](#rollout) checks that the frames resolve.
- A token without `SENTRY_URL`, `SENTRY_ORG` or `SENTRY_PROJECT`, or with an empty name in the project list, fails the build, so it never goes to sentry.io, the clients' default host. So does a `SENTRY_URL` that is plain `http:` to anything but a loopback address, and one that is not the URL the token was minted for: Rethrows' token carries that URL, sentry-cli sends the token there whatever `--url` says, and the plugin refuses any other host. So does a token that is not an organization token (`sntrys_`), which carries no URL to compare, one with whitespace around it, which the clients trim and the check would not, and one whose claims hold no readable URL. `SOURCEMAPS_REQUIRED=1` without a token fails the build too; only Railway production sets it, so the self-host images still build without a token.
- Railway also gives build variables to the running service, so both start commands and the API's pre-deploy run under `env -u SENTRY_AUTH_TOKEN`. The web build ends by failing if a `.map` file is left in `.output` (`scripts/check-server.ts`), and deletes the file first.

| Service | Variable              | Read at | Production                                  | Staging                                 |
| ------- | --------------------- | ------- | ------------------------------------------- | --------------------------------------- |
| both    | `SENTRY_URL`          | build   | Rethrows' API URL                           | the same                                |
| both    | `SENTRY_ORG`          | build   | the organization's slug in Rethrows         | the same                                |
| `api`   | `SENTRY_PROJECT`      | build   | `soonlane-api`                              | `soonlane-staging`                      |
| `web`   | `SENTRY_PROJECT`      | build   | `soonlane-web,soonlane-api`                 | `soonlane-staging`                      |
| `api`   | `SENTRY_AUTH_TOKEN`   | build   | sealed, restricted to `soonlane-api`        | sealed, restricted to `soonlane-staging` |
| `web`   | `SENTRY_AUTH_TOKEN`   | build   | sealed, not restricted to one project       | sealed, restricted to `soonlane-staging` |
| both    | `SOURCEMAPS_REQUIRED` | build   | `1`                                         | unset                                   |

`.railway/railway.ts` marks all five `preserve()` on both services.

Rethrows looks for maps only in the event's project, and the web server reports to `soonlane-api` (`SENTRY_DSN` above), so production's web build uploads to both projects: the browser's maps for `soonlane-web` and Nitro's for the web server's events in `soonlane-api`. The plugin sends every bundle to each listed project with the one token, so that token cannot be restricted to a single project; it can still only upload maps, not read events. Staging sends everything to `soonlane-staging`.

**Two uploads at once.** A push that changes both apps builds `web` and `api` at the same time. Rethrows serves 2 uploads at a time and answers a third "Too many uploads in progress". The Vite plugin sends its two bundles one after the other and retries a busy answer; sentry-cli does not, so the API's script tries 3 times, 15 s apart. If the API build still fails on it, for example while another app uploads to the same Rethrows, redeploy `api`.

### Rollout

Steps 1 to 3 ran on 2026-12-19 against Rethrows production, with staging on commit `df3da550`. Step 4, production, ran the same day on commit `43d1ecfd`. Two things stay open: sealing the production tokens, a staged change waiting for **Deploy**, and the first production error with original frames.

Proved locally on 2026-12-09 against Rethrows' `main` (`0f4f573`): both builds uploaded, Rethrows' API saw only `GET` the organization, `GET` and `POST chunk-upload/` and `POST artifactbundle/assemble/`, with no `releases/`, `repos/` or `users/me/` request; the bundles reached `ok`, the web's in both projects; no `.map` was left; a stopped API failed both builds.

Debug IDs at run time, on Bun (Rethrows' open question T6), proved locally on 2026-12-10: the API built with the token and started with a DSN pointing at a loopback collector reported `/staging/throw/<id>` with `debug_meta.images` holding `dist/main.js` and the same debug ID as the uploaded bundle's two files, and its top frames map back to `staging-failure.errors.ts:14` and `http-server.layer.ts:121`. The web build's snippets carry the IDs of the uploaded files too. A killed uploader, an inherited `SENTRY_ALLOW_FAILURE=1` with Rethrows stopped, a plain `http:` URL to another host and `NODE_ENV=development` each failed the build. Rethrows itself resolving a frame on Bun was proved on staging in step 3. What needs Rethrows production and Railway:

1. Igor mints one token per project with Rethrows' script, in its `apps/api`: `bun run upload-token create --org <organization slug> --email <email> --project <project>` for `soonlane-api` and `soonlane-staging`, and for the production web the same without `--project`. Done on 2026-12-19 for `soonlane-staging` only: one token, restricted to that project, used by both services.
2. Staging: apply the config, which changes the start commands (`railway config apply --file .railway/railway.ts --environment staging`). Plan it first (`railway config plan`), only from a branch that contains `main`, and stop on any destroy: a branch behind `main` makes the plan propose deleting the variables `main` declares. Then set the variables without a deploy and enter the token, never on a command line: in each service's Variables tab as a sealed variable, or with `railway variable set SENTRY_AUTH_TOKEN --stdin --service <service> --environment staging --skip-deploys` and sealed in the dashboard afterwards. Without `--skip-deploys` the CLI starts a deployment before the token is sealed:

   ```sh
   railway variable set SENTRY_URL=<Rethrows API URL> SENTRY_ORG=<organization slug> SENTRY_PROJECT=soonlane-staging --service api --environment staging --skip-deploys
   railway variable set SENTRY_URL=<Rethrows API URL> SENTRY_ORG=<organization slug> SENTRY_PROJECT=soonlane-staging --service web --environment staging --skip-deploys
   ```

   On 2026-12-19 the staging plan showed 0 adds, 2 changes and 0 destroys: the start and pre-deploy commands that drop the token. The token went in through `--stdin` with `--skip-deploys` and was sealed in the dashboard on both services.

3. Run **Deploy staging**. Check: both build logs show the upload; Rethrows' access log for those minutes has no `releases/` or `repos/` request; `curl -s -o /dev/null -w '%{http_code}\n' https://app.staging.soonlane.com/assets/<any chunk>.js.map` prints `404`; the web server's `$RUN-w` ([staging first](#staging-first-the-server-halves-and-what-a-payload-keeps)) and cases C and E of the [staging run](#the-five-cases) show TypeScript file names in Rethrows.

   On 2026-12-19 both build logs showed the upload, and Rethrows stored three `ok` bundles for release `df3da55` (2, 126 and 96 files). Rethrows' API log for those minutes held 15 requests, all 200: one organization lookup, eight `chunk-upload/` and six `artifactbundle/assemble/`, none to `releases/` or `repos/`. A deployed chunk answered 200 and its `.js.map` 404. The three server events showed TypeScript frames with source context (`staging-error.route.tsx:34`, `calendar-feed.handler.ts:48`, `http-server.layer.ts:121`, `staging-failure.errors.ts:14`).
4. Production, from `main`: first apply the config, which changes the start commands (`railway config apply --file .railway/railway.ts --environment production`), so no deployment starts with the token; plan it first, as in step 2. Then set the variables as in step 2 with `--environment production`, `SENTRY_PROJECT=soonlane-web,soonlane-api` on `web`, `soonlane-api` on `api` and `SOURCEMAPS_REQUIRED=1` on both, and enter each token as in step 2. Sealing in production is a staged change, so it is a step of its own: open the staged changes, read everything the batch holds, press **Deploy** to apply it, and confirm that `SENTRY_AUTH_TOKEN` shows as sealed on `api` and on `web`. If the batch holds a change that is not yours to apply, leave it staged and list the sealing as open, as the record below does. The variables go in with `--skip-deploys`, so nothing builds yet: once the config, the variables and the sealed tokens are all set, deploy `api` and `web` again (`railway redeploy --service <service> --environment production --from-source --yes`). Check: both build logs show the upload; then the next browser, web server and API errors in `soonlane-web` and `soonlane-api` show original frames, and a `.map` URL answers 404.

   Merging the pull request and applying the config each start a deployment of `main` before the variables are set. On 2026-12-19 that made two deployments per service within a minute; they built without a token and without maps, as designed, and the deploy with the upload came after.

   On 2026-12-19, commit `43d1ecfd`:

   - The plan showed 0 to add, 3 to change and 0 to destroy: the API's watch patterns (adding `/tooling/vite-config/**`), the API's pre-deploy and start commands, and the web's start command, each now with `env -u SENTRY_AUTH_TOKEN`. After the apply the plan was clean.
   - Two tokens were minted in Rethrows: `4c35cb7a-5a17-4063-a7fc-2eab48fef260`, restricted to `soonlane-api`, for `api`, and `0c801a22-9a11-456a-9d19-f5ac7233aeb8`, without a project restriction, for `web`, which uploads to both projects. A revoke names them by these ids, which are not secret.
   - The variables went in with `--skip-deploys`, `SENTRY_URL=https://api.rethrows.com`, and each token through `railway variable set SENTRY_AUTH_TOKEN --stdin … --skip-deploys`.
   - Both tokens were sealed as a staged change. That batch also held an unrelated earlier change to the API's `POSTHOG_PERSONAL_API_KEY`, so it waits for Igor's **Deploy**; until then the tokens are set but not sealed. On staging, sealing was deployed at once.
   - Both services were redeployed from source and went live in under two minutes. The API's build log showed sentry-cli's upload report (`~/main.js` with its map), and the web's showed "Successfully uploaded source maps to Sentry" twice, for the browser and the server.
   - Rethrows holds `ok` bundles for `soonlane-api` (3) and `soonlane-web` (2). A deployed chunk answered 200 and its `.map` 404. Neither service's deploy log holds a token string.
   - Still open: no production error had happened yet, so the first one showing original frames is still to be seen.

## Staging-only failures

The checks below need errors that happen on purpose. These exist only when `APP_ENV` is `staging`; every other environment answers 404:

| Where | Request | What fails |
| ----- | ------- | ---------- |
| web | `POST /staging/error?id=<id>` | a throw in a web server route (request middleware) |
| web | `/staging/error`, then **Throw** | a component that throws under the route boundary (`defaultOnCatch`); the id is in the address bar |
| API | `POST /api/rpc/staging/fail` with `{"json":{"id":"<id>"}}` | a defect in an RPC procedure (`rpc.base.ts`); not in `@soonlane/contracts` |
| API | `GET /calendar/<anything>.ics` with `x-soonlane-staging-failure: <id>` | the calendar feed |
| API | `GET /staging/throw/<id>` | a throw in a `Bun.serve` route outside Effect |

An id is 1 to 64 letters, digits, `_` or `-`. The API names the error after the id, because its reports keep only an error's name and frames.

## Staging run

Run on 2026-12-19 against Rethrows production, with staging on commit `df3da550`, in two parts: run `rth14-12191450` for the server halves and run `rth14-12191620` for the browser cases. Every count matched the table; each step below notes what that run showed. Run it again after a posthog-js or Sentry SDK update. The person who runs it reads the counts in Soonlane's PostHog project and in the `soonlane-staging` project of Rethrows production.

### Set up

1. Igor creates `soonlane-web`, `soonlane-api` and `soonlane-staging` in Rethrows production and copies their DSNs. Staging uses one DSN, `soonlane-staging`'s, for all three variables.
2. Set staging's variables without a deploy, the DSN value from step 1. The PostHog column of the counts needs `POSTHOG_KEY` on `api` and `VITE_POSTHOG_KEY` on `web` in staging too; check both are set (`railway variable list --service <service> --environment staging`). On 2026-12-19 staging's `web` had no `VITE_POSTHOG_KEY`; it was set to the project's public key for the run.

   ```sh
   railway variable set SENTRY_DSN=<staging DSN> --service api --environment staging --skip-deploys
   railway variable set SENTRY_DSN=<staging DSN> VITE_SENTRY_DSN=<staging DSN> --service web --environment staging --skip-deploys
   ```

3. Run **Deploy staging** with this branch (or `main` once merged). Check: `curl -s https://app.staging.soonlane.com/health` shows the deployed commit.
4. Pick a run id and keep it for every case: `RUN=rth14-$(date +%m%d%H%M)`. Give each error its own id (`$RUN-a` to `$RUN-e`), at most 9 of one type, so neither PostHog's burst limit nor Sentry's dedupe hides one.

### Staging first: the server halves and what a payload keeps

1. Web server: `curl -s -o /dev/null -w '%{http_code}\n' -X POST "https://app.staging.soonlane.com/staging/error?id=$RUN-w"` prints `500`. Expect one event `$RUN-w` in `soonlane-staging`, SDK `sentry.javascript.tanstackstart-react`, mechanism `auto.middleware.tanstackstart.request`. Sentry documents this SDK on Node only; this is the check that it reports on Bun. On 2026-12-19 it did, as expected; the stored event had no request method or URL.
2. Calendar with credentials:

   ```sh
   curl -s -o /dev/null -w '%{http_code}\n' "https://api.staging.soonlane.com/calendar/rth14faketoken0123.ics?q=rth14query" \
     -H "x-soonlane-staging-failure: $RUN-cal" -H 'authorization: Bearer rth14bearer' -H 'cookie: soonlane-staging.session_token=rth14cookie'
   ```

   prints `503`. Expect one event `$RUN-cal` with the request URL `http://api.staging.soonlane.com/calendar/:token`: Railway's edge ends TLS, so the API sees `http://`.
3. Read what Rethrows stored for the run, in its production database (`project` and `event_raw`, the stored event as sent), with `psql` after `\set run <the run id>`:

   ```sql
   SELECT r.event_id, r.sdk_name,
          convert_from(r.payload, 'UTF8') ~ 'rth14faketoken|rth14query|rth14bearer|rth14cookie|authorization|cookie' AS leaks
   FROM event_raw r JOIN project p ON p.id = r.project_id
   WHERE p.slug = 'soonlane-staging' AND r.received_day >= current_date - 1
     AND convert_from(r.payload, 'UTF8') LIKE '%' || :'run' || '%';
   ```

   Pass: every row has `leaks = false`. On 2026-12-19 every row did, and the calendar event's URL was `http://api.staging.soonlane.com/calendar/:token`. For that request the cookie, `Authorization`, query and path-token markers had 0 hits in the raw payload and also in the issue's title, culprit and releases.

### The five cases

Open `https://app.staging.soonlane.com` in a fresh browser profile with no extensions, one tab, sign in and grant analytics consent. The 2026-12-19 run used Helium with its built-in uBlock Origin on: it blocked PostHog's two recorder script requests (`blocked:other`), while the event POSTs to `/ingest/` and the tunnel POSTs completed. Open the Network tab and wait until the request to `/ingest/array/<key>/config.js` has finished: the order bug shows from that moment. Then, in the page's console, define the run id (`const RUN = 'rth14-…'`, the value from Set up step 4) and fire each case once, in this order (C loads a new page, which clears `RUN`, so it comes after the cases that use it):

- **A and B, the order guard.** Paste:

  ```js
  queueMicrotask(() => { throw new Error(`${RUN}-a`) })
  Promise.reject(new Error(`${RUN}-b`))
  ```

  In the Network tab, filter by the tunnel path (the short path the page POSTs to on its own host). Expect two new event requests, each answered 200, one for each of `$RUN-a` and `$RUN-b`. The first error marks the page's session as errored, but the SDK usually drops that update unsent, since Rethrows answered the page load's session with its rate-limit header ([Sessions](#what-sends-what)); a third request holding only a session is no failure. Open the payloads and find each id in an event's exception value (`exception.values[].value`). Neither event has a `sentry.event` or `console` breadcrumb. Pass: two event requests with one id each. Stop and report it if:

  - there are no new event requests: Sentry lost both handlers to PostHog;
  - one id is missing (one event request): it lost that handler, `onerror` for `-a`, `onunhandledrejection` for `-b`;
  - an id is the exception value of two event requests: the error was captured twice.

  On 2026-12-19 the tunnel path was `/zaefsl`: two POSTs, both 200, one id each, and no session update. The browser events held only `fetch`, `ui.click` and `navigation` breadcrumbs.
- **An email address in a message.** Paste:

  ```js
  setTimeout(() => { throw new Error(`${RUN}-mail contact rth14@example.com now`) })
  ```

  Rethrows stores the message as `$RUN-mail contact [email] now`, and the address appears nowhere in Rethrows; PostHog keeps it as typed. That is what the 2026-12-19 run showed.
- **D, the RPC defect.** Paste:

  ```js
  await fetch('https://api.staging.soonlane.com/api/rpc/staging/fail', {
    method: 'POST', credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ json: { id: `${RUN}-d` } }),
  }).then(response => response.status) // 500
  ```

- **D, the calendar feed**: Staging first, step 2, if not run yet.
- **C.** Type `https://app.staging.soonlane.com/staging/error` into the address bar, wait in the Network tab for the new page's first `POST` under `/ingest/` on the API host (an event batch to `/ingest/e/` or a replay batch to `/ingest/s/`; `config.js` is a `GET` and does not count) to finish, then press **Throw**; the error id is the `id` in the address bar. The page shows the route's error screen.
- **E.** `curl -s -o /dev/null -w '%{http_code}\n' https://api.staging.soonlane.com/staging/throw/$RUN-e` prints `500`.

### Counts

Rethrows, per id (`soonlane-staging`), with `psql` after `\set id <the id>`. It matches the exception's value only, which on API events is the error's type: each staging failure is named after its id.

```sql
SELECT count(*) FROM event_raw r JOIN project p ON p.id = r.project_id
WHERE p.slug = 'soonlane-staging' AND r.received_day >= current_date - 1
  AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(convert_from(r.payload, 'UTF8')::jsonb #> '{exception,values}') AS v
    WHERE v ->> 'value' LIKE '%' || :'id' || '%'
  );
```

PostHog, per id (SQL in Soonlane's project). PostHog ingests with a lag: on 2026-12-19 the calendar exception was missing two minutes after it was sent and there later. Wait a few minutes before reading PostHog, and read again before calling a zero a failure.

```sql
SELECT count() FROM events WHERE event = '$exception' AND toString(properties.$exception_values) LIKE '%<id>%'
```

| Id | Rethrows | PostHog | Mechanism in Rethrows |
| -- | -------- | ------- | --------------------- |
| `$RUN-a` | 1 | 1 | `auto.browser.global_handlers.onerror` |
| `$RUN-b` | 1 | 1 | `auto.browser.global_handlers.onunhandledrejection` |
| C's id | 1 | 1 | `generic`, handled |
| `$RUN-d` | 1 | 1 | `generic`, handled |
| `$RUN-cal` | 1 | 1 | `generic`, handled |
| `$RUN-e` | 1 | 0 | `auto.http.bun.serve` |
| `$RUN-w` | 1 | 0 | `auto.middleware.tanstackstart.request` |

Pass: every count as in the table. Then open C's event in Rethrows, a browser event sent after PostHog's requests: it has no `fetch` or `xhr` breadcrumb to `/ingest/`. Open D's event: it has no breadcrumb to a `posthog.com` host.

On 2026-12-19 every count was as in the table, for `rth14-12191620-a`, `-b` and `-d`, C's `rth14-1797688863107-c`, and `rth14-12191450-cal`, `-e` and `-w`. D's event came from SDK `sentry.javascript.bun`. No browser event held a breadcrumb to `/ingest/` or a `posthog.com` host.

The result holds for posthog-js 1.447.3. After a posthog-js update, run the order guard (cases A and B) again.

## Before production

Two points, both settled on 2026-12-19:

- The browser reports errors to Rethrows before the visitor answers the consent question and after a refusal, and server reports carry the account id. Rethrows keeps an event for 30 days and does not delete it when the account is deleted. Igor accepted this on 2026-12-19, and the privacy policy states it.
- The privacy policy describes these reports since 2026-12-19 ("Error reports", [SOON-269](https://linear.app/rigtch/issue/SOON-269)); change it with any change to what a report holds or how long Rethrows keeps it.

## Production

Set `SENTRY_DSN` (`soonlane-api`) on `api` and `web` and `VITE_SENTRY_DSN` (`soonlane-web`) on `web` the same way, then deploy. Check: `/health` shows the commit, and the next production error appears in `soonlane-api` or `soonlane-web`.

Live since 2026-12-19 on commit `43d1ecfd`, deployed with the source map upload ([Rollout](#rollout) step 4). `https://api.soonlane.com/health` and `https://app.soonlane.com/health` showed `43d1ecfd`, the deployed browser bundle carries `soonlane-web`'s DSN, and Rethrows' ingest log accepted envelopes for `soonlane-api` (HTTP 200) minutes after the deploy. Still open: no production error had happened yet, so the first one in `soonlane-api` or `soonlane-web` is still to be seen.
