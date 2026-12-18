# Error reporting

The web app and the API send their errors to Rethrows, Soonlane's own error tracker, through the official Sentry SDKs (`@sentry/tanstackstart-react` and `@sentry/bun`, pinned at 11.18.0). PostHog keeps receiving the same errors ([analytics](analytics.md)) until Igor turns its error tracking off. Desktop, mobile and the landing send nothing to Rethrows. Without the DSN variables below nothing starts and nothing is sent: the apps build, start and behave as before.

## What sends what

- **Browser** (`apps/web/src/client.tsx`): Sentry starts in the entry chunk before hydration, so before `trackRouter` can load PostHog. Started later, between PostHog wrapping `window.onerror` and PostHog's remote config, it loses uncaught errors and rejections. It reports uncaught errors and unhandled rejections itself, and `defaultOnCatch` in `router.tsx` reports what a route boundary catches, next to PostHog's call. Envelopes go to the web host's tunnel, a short path of letters and digits derived from the DSN, which ad-blocker lists cannot match. The SDK leaves the app's own errors as PostHog saw them before: it does not add the host to a failed `fetch`'s message (`enhanceFetchErrorMessages: 'report-only'`, so only Rethrows gets the host), `Error.stackTraceLimit` is set back after `init` (the SDK raises it to 50), and `BrowserApiErrors`, which wraps timer and listener callbacks and adds its own frame to their stacks, is left out; errors in those callbacks still reach the global handlers.
- **Web server** (`apps/web/src/server.ts`): Sentry's request middleware (first in `start.ts`) reports what a request throws. The server entry forwards envelopes from the tunnel to Rethrows for `VITE_SENTRY_DSN` and for its own `SENTRY_DSN`, which the SDK always allows and serves on a second path derived from that DSN; an envelope for any other DSN gets 403. Nitro serves through `Bun.serve`, which the SDK's own tunnel interception does not cover, so the entry answers the tunnel before TanStack Start's middleware. It removes the visitor's address headers (`X-Forwarded-For` and the like) and `Referer` first, which the SDK would pass on to Rethrows; `Origin` stays.
- **API** (`apps/api/src/platform/config/sentry.config.ts`, the first import of `main.ts`): `Analytics.captureException` reports to both tools with the same safe error (name and stack frames only), user id and details, also without a PostHog key. Sentry's `Bun.serve` instrumentation reports an error thrown in a route outside Effect, which PostHog never sees. An uncaught exception or an unhandled rejection goes to Rethrows as the SDK captures it, not through `toSafeError`, but every API event loses its exceptions' messages in `beforeSend` (each keeps its type), since a driver's message carries the query's parameters, and with them any frame the SDK parsed out of a message line holding `at `, in the error and every error it links (cause, an aggregate's errors, a suppressed error's two); the process then exits with code 1, as it does without the SDK. On shutdown Sentry's queue and PostHog's flush together, under the one 10 s bound. Sentry's default ignore list skips a rejection whose error is named `AbortError` or `AI_NoOutputGeneratedError`: that one is neither sent nor fatal, while without the SDK it ends the process. The SDK's `Dedupe` is off here and on the web server, so two users hitting the same failure in a row are both reported; the browser keeps it.
- **Kept out**: cookies, headers, bodies, query strings, stack frame variables and the client address (`dataCollection`, and `beforeSend` keeps only a request's method and URL). URLs, in requests, breadcrumbs, stack frames and exception messages (a path in a message too, up to the next whitespace), lose their userinfo, query string and fragment, a calendar feed's token becomes `:token`, label and project names become `:name`, matched as the router matches them (any case, percent-encoded, a doubled slash). Anything shaped like an email address becomes `[email]` in the event's message, exception messages, a request's URL, and breadcrumb messages and top-level data strings; other user text in a message, such as a name, stays as written, and stack frame paths keep their `@`. The browser SDK does not start on the desktop and Android sign-in pages, where PostHog never starts either, and drops an event from them after a client-side navigation; the path is read as the router reads it (decoded, any case, a doubled slash). No console or `sentry.event` breadcrumbs (the first keep whatever was logged, the second repeat an earlier error's message), and no `extra`, where the SDK serializes a rejected object's fields. PostHog's own requests leave no breadcrumb. No spans (`tracesSampleRate` stays unset) and no trace headers on any request (`tracePropagationTargets: []`).
- **Sessions**: since a release is set, the browser sends a session per page load, the API a request session for each `Bun.serve` request and the web server a process session. Rethrows answers them with its rate-limit header.

The release is the 7-character commit (`readBuildInfo` on the web, `RAILWAY_GIT_COMMIT_SHA` or the bundled `APP_COMMIT` on the API), the value the source map upload uses. The environment is `APP_ENV`.

## Variables

| Service | Variable          | Read at | Production                        | Staging                               |
| ------- | ----------------- | ------- | --------------------------------- | ------------------------------------- |
| `api`   | `SENTRY_DSN`      | start   | `soonlane-api`'s DSN              | `soonlane-staging`'s DSN              |
| `web`   | `VITE_SENTRY_DSN` | build   | `soonlane-web`'s DSN              | `soonlane-staging`'s DSN              |
| `web`   | `SENTRY_DSN`      | start   | `soonlane-api`'s DSN              | `soonlane-staging`'s DSN              |

The three projects live in Rethrows production. The browser's DSN is public by nature, so it has a project of its own: a flood on it cannot silence the server's errors. The web server needs `SENTRY_DSN` for the tunnel: with only `VITE_SENTRY_DSN`, the browser's envelopes get 404 and are lost. Since 11.14 an SDK keeps the longest rate limit it saw, so a wrong DSN silences a process or a page for up to an hour after it is fixed. `.railway/railway.ts` marks the three `preserve()`, so an apply keeps the values entered by hand.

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

Not run yet: Rethrows is not deployed. The person who runs it reads the counts in Soonlane's PostHog project and in the `soonlane-staging` project of Rethrows production.

### Set up

1. Igor creates `soonlane-web`, `soonlane-api` and `soonlane-staging` in Rethrows production and copies their DSNs. Staging uses one DSN, `soonlane-staging`'s, for all three variables.
2. Set staging's variables without a deploy, the DSN value from step 1. The PostHog column of the counts needs `POSTHOG_KEY` on `api` and `VITE_POSTHOG_KEY` on `web` in staging too; check both are set (`railway variable list --service <service> --environment staging`).

   ```sh
   railway variable set SENTRY_DSN=<staging DSN> --service api --environment staging --skip-deploys
   railway variable set SENTRY_DSN=<staging DSN> VITE_SENTRY_DSN=<staging DSN> --service web --environment staging --skip-deploys
   ```

3. Run **Deploy staging** with this branch (or `main` once merged). Check: `curl -s https://app.staging.soonlane.com/health` shows the deployed commit.
4. Pick a run id and keep it for every case: `RUN=rth14-$(date +%m%d%H%M)`. Give each error its own id (`$RUN-a` to `$RUN-e`), at most 9 of one type, so neither PostHog's burst limit nor Sentry's dedupe hides one.

### Staging first: the server halves and what a payload keeps

1. Web server: `curl -s -o /dev/null -w '%{http_code}\n' -X POST "https://app.staging.soonlane.com/staging/error?id=$RUN-w"` prints `500`. Expect one event `$RUN-w` in `soonlane-staging`, SDK `sentry.javascript.tanstackstart-react`, mechanism `auto.middleware.tanstackstart.request`. Sentry documents this SDK on Node only; this is the check that it reports on Bun.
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

   Pass: every row has `leaks = false`.

### The five cases

Open `https://app.staging.soonlane.com` in a fresh browser profile with no extensions, one tab, sign in and grant analytics consent. Open the Network tab and wait until the request to `/ingest/array/<key>/config.js` has finished: the order bug shows from that moment. Then, in the page's console, define the run id (`const RUN = 'rth14-…'`, the value from Set up step 4) and fire each case once, in this order (C loads a new page, which clears `RUN`, so it comes after the cases that use it):

- **A and B, the order guard.** Paste:

  ```js
  queueMicrotask(() => { throw new Error(`${RUN}-a`) })
  Promise.reject(new Error(`${RUN}-b`))
  ```

  In the Network tab, filter by the tunnel path (the short path the page POSTs to on its own host). Expect three new requests, each answered 200: a session update that the first error causes, and one event for each of `$RUN-a` and `$RUN-b`. Open the payloads and find each id in an event's exception value (`exception.values[].value`). Neither event has a `sentry.event` or `console` breadcrumb. Stop and report it if:

  - there are no new requests: Sentry lost both handlers to PostHog;
  - one id is missing (two requests, a session update and one event): it lost that handler, `onerror` for `-a`, `onunhandledrejection` for `-b`;
  - an id is the exception value of two event requests: the error was captured twice.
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

PostHog, per id (SQL in Soonlane's project):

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

The result holds for posthog-js 1.447.3. After a posthog-js update, run the order guard (cases A and B) again.

## Before production

Two open points for Igor, as the code stands:

- The browser reports errors to Rethrows before the visitor answers the consent question and after a refusal, and server reports carry the account id. Rethrows keeps an event for 30 days and does not delete it when the account is deleted.
- The privacy policy describes PostHog only. `docs/analytics.md` describes both once the variables are set.

## Production

Set `SENTRY_DSN` (`soonlane-api`) on `api` and `web` and `VITE_SENTRY_DSN` (`soonlane-web`) on `web` the same way, then deploy. Check: `/health` shows the commit, and the next production error appears in `soonlane-api` or `soonlane-web`.
