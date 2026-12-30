# Analytics

Soonlane sends product analytics, session replays and exceptions to PostHog (EU cloud, project 337571). Everything is optional: without `VITE_POSTHOG_KEY` in the web app nothing is loaded and no consent banner appears, without `EXPO_PUBLIC_POSTHOG_KEY` in the iPhone app nothing is asked or sent, and without `POSTHOG_KEY` on the API no server event or exception goes to PostHog. With a key, what is sent depends on each visitor's answer ([Consent](#consent)). Errors also go to Rethrows, Soonlane's own error tracker, whenever its DSN variables are set, with or without a PostHog key and whatever the answer ([error reporting](error-reporting.md)). Soonlane is a public product: anyone can sign in with Google, so nothing here assumes one user.

## Layout

The browser half lives in `packages/analytics` (`@soonlane/analytics`), so the app and a separate landing load the same banner, the same PostHog setup and the same tracking plan:

- `@soonlane/analytics`: the browser event types (`ClientEvents`), the super properties and the consent cookie (`readConsent`, `hasAnalyticsConsent`, `getConsentCookieDomain`). Plain TypeScript, safe on the server.
- `@soonlane/analytics/client`: the posthog-js client (`trackRouter`, `capture`, `captureOnRender`, `captureException`, `applyConsent`, `resetAnalytics`) and the PostHog configuration.
- `@soonlane/analytics/components/*`: `ConsentProvider` (with the banner and the Privacy choices dialog) and `PrivacyChoicesButton`; `@soonlane/analytics/consent-copy` holds their text.

Each app passes what only it knows. `trackRouter(router, options)` takes the PostHog key, the proxy's address (`apiHost`), the build properties, the private routes typed against the app's own route tree, how to find the signed-in user and the `surface` of a route; `ConsentProvider` takes `isAnalyticsEnabled`, the cookie prefix and the privacy policy's URL (`/privacy` on the landing, an absolute URL on the landing's origin in the app). In `apps/web` and `apps/landing` these live in `modules/analytics/presentation/browser-analytics.constants.ts` and `routes/__root.tsx`. The iPhone app (`apps/mobile`) uses `posthog-react-native` instead, in `src/modules/analytics` ([iPhone app](#iphone-app)); it shares the event types, the consent types and `toSnakeCaseKeys` from `@soonlane/analytics`. The server half lives in `apps/api/src/modules/analytics`: the server events (`ServerEvents`), the `Analytics` port, `PostHogAnalyticsLive` and the `/ingest` proxy.

## Naming

Event names and their properties are typed in `packages/analytics/src/analytics-event.types.ts` (browser) and `apps/api/src/modules/analytics/domain/analytics-event.types.ts` (server); a misspelled name or property does not compile. Names are `object_action` in snake_case and the past tense. Properties hold only ids, enums, counts, booleans and durations: never task titles, descriptions, label names, emails or names.

Code writes property keys in camelCase (`dueInDays`), and `capture` on both sides sends them to PostHog in snake_case (`due_in_days`) with `toSnakeCaseKeys` from `@soonlane/analytics`. Keys starting with `$` stay as they are, the keys inside `$set` and `$set_once` are converted too, and values never change. The tables below use the names PostHog receives. `ClientWireKey` and `ServerWireKey` list those names by hand next to the event types, so a renamed or new property fails `bun run typecheck` until its list, this page and any PostHog insight that uses it change too.

## Events

Each event has one source. The server sends what only the database knows; the browser sends the rest, because only the browser knows the local day, the entry point and the UI choice. The iPhone and Android app sends the same client events from its screens, through the `capture` it hands to `provideHostPorts`; `platform: ios` or `platform: android` tells them apart. Events fire from event handlers and mutation callbacks, never from render.

| Event                    | Fires when                                                                                               | Source | Properties                                                                                     |
| ------------------------ | -------------------------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------- |
| `user_signed_up`         | Better Auth creates the user (the first sign-in only)                                                    | server | `$set_once`: `created_at`, `signup_date`                                                       |
| `user_signed_in`         | Better Auth creates a session                                                                            | server | `method`: `google` \| `apple` \| `email` \| `desktop` \| `mobile` \| `other`                               |
| `user_signed_out`        | sign-out succeeds, before `reset()` (on the iPhone when sign-out starts, which always ends the session on the phone) | client | none                                                                                           |
| `first_task_created`     | a user's first task is inserted                                                                          | server | `task_id`                                                                                      |
| `todoist_previewed`      | Soonlane reads a connected Todoist account and shows what an import would bring in                      | server | `tasks`, `projects`, `labels` (counts only)                                                    |
| `todoist_imported`       | an import from Todoist commits                                                                           | server | `tasks`, `changed_tasks`, `new_labels`, `new_projects` (counts only)                            |
| `desktop_shell_opened`   | the web app loads inside the desktop window                                                              | client | none (`app_version` comes with every event)                                                    |
| `task_created`           | the create mutation succeeds                                                                             | client | `task_id`, `source`, `has_description`, `has_time`, `has_duration`, `has_project`, `has_labels`, `has_repeat`, `has_goal`, `is_subtask`, `priority`, `due_in_days`, `is_overdue` |
| `task_completed`         | the complete mutation succeeds (not the optimistic removal), or a log reaches a goal's target            | client | `task_id`, `priority`, `due_in_days`, `was_overdue`, `completed_via`: `circle` \| `goal`       |
| `task_uncompleted`       | Undo in the "Task completed" toast succeeds (the uncomplete mutation, or the log that reverses a goal), or a task is reopened under Completed on Today or in Search | client | `task_id`, `priority`, `due_in_days`, `was_overdue`, `completed_via`: `undo` \| `reopen` |
| `task_deleted`           | the delete mutation succeeds (not the optimistic removal)                                                | client | `task_id`, `priority`, `due_in_days`                                                           |
| `task_completion_failed` | the complete mutation, an Undo or a reopen fails                                                                   | client | `task_id`, `action`: `complete` \| `uncomplete`                                                |
| `composer_opened`        | Add task opens the composer                                                                              | client | `source`                                                                                       |
| `composer_cancelled`     | an open composer is dismissed and no task was created while it was open                                  | client | `source`                                                                                       |
| `date_picker_used`       | a due date or No date is accepted in the composer's date picker or a task's "…" menu                      | client | `choice`, `has_time`                                                                           |
| `priority_set`           | the priority chip or a task's "…" menu changes to another priority                                       | client | `priority`                                                                                     |
| `upcoming_day_navigated` | the Upcoming arrows, the today button or a week strip day is clicked                                     | client | `direction`: `next` \| `previous` \| `today` \| `strip`, `distance_days`                       |
| `upcoming_range_loaded`  | the Upcoming list appends weeks                                                                          | client | `weeks_loaded`, `trigger`: `scroll` \| `navigation`                                            |
| `sidebar_toggled`        | the user expands or collapses the sidebar                                                                | client | `state`: `expanded` \| `collapsed`, `mode`: `docked` \| `overlay`                              |
| `consent_updated`        | an analytics answer is applied (after the switch, so a denial goes out cookieless)                      | client | `analytics`: `granted` \| `denied`, `source`: `banner` \| `prompt` \| `settings` \| `gpc`                |
| `calendar_subscription_created` | Create link or Create new link in the Calendar subscription dialog succeeds                    | client | `replaced`: whether a link existed before (never the link or its token)                        |
| `calendar_subscription_revoked` | Revoke link in the Calendar subscription dialog succeeds                                         | client | none                                                                                           |
| `tasks_searched`         | the first result of a search query arrives (not the refetches after a change)                           | client | `result_count` (never the query, its length or its words)                                      |
| `tasks_rescheduled`      | Reschedule over the Overdue section succeeds, or a new date from a dated task's "…" menu is saved       | client | `count`, `source`: `overdue_bulk` \| `menu`                                                     |
| `goal_progress_logged`   | the log progress mutation succeeds                                                                       | client | `completed`: whether the log completed the task (never the amount, the unit or the title)       |
| `project_created`        | the create project mutation succeeds                                                                     | client | none (never the name)                                                                          |
| `label_created`          | the create label mutation succeeds                                                                       | client | `has_color` (never the name)                                                                   |
| `linear_connected`       | Linear sends the browser back with a new connection                                                      | client | `workspace_count`: connected workspaces, the new one included (never their names)              |
| `linear_disconnected`    | Disconnect for a workspace in the user menu succeeds                                                     | client | `workspace_count`: the workspaces left                                                         |
| `linear_issue_pinned`    | an issue is pinned to a task                                                                             | client | `source`: `picker` \| `typed` (never the identifier, title, address or workspace)              |
| `linear_issue_unpinned`  | an issue is unpinned from a task                                                                         | client | none                                                                                           |
| `mcp_address_copied`     | the Copy button in the Connected agents dialog puts the server address on the clipboard                  | client | none                                                                                           |
| `mcp_agent_connected`    | Allow on `/mcp/allow` succeeds                                                                           | client | `access`: `read` \| `write` (never the agent's name, host or client id)                        |
| `mcp_agent_disconnected` | Disconnect in the Connected agents dialog succeeds                                                       | client | `was_used`, `days_connected` (never the agent's name, host or client id)                       |
| `landing_cta_clicked`    | a call to action on the landing or in a blog post is followed                                            | client | `target`: `sign_in` \| `mac_download` \| `github`, `location`: `header` \| `hero` \| `closing` \| `blog` |
| `$pageview`, `$pageleave`| a route renders at a new path; `$pageleave` for the previous path just before, and when the tab closes   | client | `route` (super property)                                                                       |
| `$exception`             | an unhandled error or rejection in the browser, a route error caught by the router, an unexpected server error | both | name and stack; server errors never carry a message                                       |

Details:

- The five server events are identified, so the server sends them only when that request carries the granted consent cookie; without it they are not sent at all ([Consent](#consent)).
- `user_signed_in` with `method: desktop` is the desktop sign-in completing: the desktop app's main process exchanged its one-time code for a desktop token (`/desktop-sign-in/token`). That request carries no consent cookie, so the API does not send it until the desktop app records consent; the bundled page sends no browser events yet either. `method: mobile` is the Android app's code exchange for a session cookie (`/android-sign-in/exchange`). The system browser's own sign-in before either counts as `method: google` or `method: email`, as does the iPhone app's sign-in. `method: email` is a sign-in with a mailed code (`/sign-in/email-otp`); `method: apple` is the iPhone app's Sign in with Apple (`/sign-in/social` with an Apple ID token); `other` is a session from any path not listed here, which should stay at zero. A sign-up is followed by its `user_signed_in`.
- `todoist_previewed` counts what the read found: the `tasks` an import would create, the `projects` that hold them and the account's `labels`, those that already exist in Soonlane included. It fires on every successful read, so a reload of the preview counts again; compare people, not events, with `todoist_imported`.
- `todoist_imported` counts what the import saved: `tasks` created (tasks imported before are skipped), `changed_tasks` among them that arrived changed, and the labels and projects it created. Never a name, a text or a Todoist id.
- `first_task_created` fires when the user's task count right after the insert is 1. Two first creates that commit at the same moment both count 2, so neither fires; this is accepted, not locked against.
- `source` is `day_row` (Add task under a day in Today or Upcoming), `inbox_section` (Add task under the Inbox section in Today or Upcoming), `inbox_view` (Add task in the Inbox view), `label_view` (Add task in a label's view), `project_view` (Add task in a project's view), `quick_add` (the desktop Quick Add window, opened with ⌥Space or from the File menu), `sidebar_dialog` (Add task in the rail or the sidebar, which opens the dialog), `subtask` (Add subtask under a task's subtasks or in its "…" menu; also on `composer_opened` and `composer_cancelled`) or `task_row` (Edit in a task's "…" menu, which edits it in place; an edit never sends `task_created`).
- `composer_cancelled` fires for the X button, Escape and the dialog's own dismissal (backdrop, Escape). The dialog closing because a task was created is not a cancel, nor is an inline composer closing because another composer or edit card opened on the page. The composer under a day stays open after a create, so its later dismissal counts only if nothing was created since it opened.
- `due_in_days` is the due date minus the browser's local today, in days (negative when overdue); a task without a due date sends no `due_in_days`. `is_overdue` and `was_overdue` are the due date before that today, at the moment of the event, and `false` for a task without one. For a repeating task, `task_completed` describes the occurrence that was completed, not the next one. `completed_via: goal` fires when the server reports that a log completed the task; a log that would have completed it but fails sends nothing.
- `choice` is `quick_today`, `quick_tomorrow`, `quick_this_weekend`, `quick_next_week`, `quick_next_weekend`, `calendar`, `typed` or `no_date` (the date removed). A typed date counts when it is accepted (Enter or a click on the match), never per keystroke and never with the text. `has_time` says whether the task has a due time at that moment.
- `distance_days` is the number of days between the active day before the click and the target day. Passive scrolling is not navigation.
- `weeks_loaded` is the Upcoming list's week count after the append (8 at first, plus 4 per append). `trigger: navigation` is the next arrow stepping past the last rendered day.
- `sidebar_toggled` counts the user's clicks only: the docked sidebar from `xl`, and the overlay below it (open button, collapse button, backdrop). The overlay closing on navigation or on Add task is not counted.
- `has_project`, `has_labels`, `has_repeat`, `has_goal` and `is_subtask` on `task_created` say whether the saved task has each of these, never which one.
- `tasks_rescheduled` counts with `source: overdue_bulk` the tasks the server moved. `source: menu` is always one task that had a due date and got another from its "…" menu, on the iPhone and Android its date sheet; a first date and No date send only `date_picker_used`. A date changed in the edit card sends no `tasks_rescheduled`.
- `goal_progress_logged` also fires for a negative amount, which corrects a mistake, but not for the Undo in the "Task completed" toast. A log that completes the task sends `task_completed` with `completed_via: goal` too.
- `linear_connected` fires once per link: only when the status lists a connection the link did not start with, so linking a connected workspace again sends nothing, and a Reconnect of a lapsed one counts as a new connection. The `/linear` page reads the answer before PostHog has started, so the event goes out with the render of Upcoming (`captureOnRender`), when the address no longer carries `returned`; a reload cannot send it again. Closing the lapsed connection during a Reconnect sends no `linear_disconnected`.
- `linear_issue_pinned` with `source: typed` is an identifier typed into a task's title or description, one event per issue pinned after the save. The picker's untick and the × on a pinned issue both send `linear_issue_unpinned`. Pins an agent makes send nothing.
- The `/mcp` endpoint and its tools send no analytics ([ADR 0020](decisions/0020-mcp-clients-connect-through-oauth.md)); the three `mcp_*` events come from the pages the user clicks in. `access` is `write` when the user allowed editing, with or without seeing. `was_used` says whether the agent ever called the server, and `days_connected` is the number of whole days since Allow, absent when the connection has no stored start. An agent disconnected after 30 idle days, or one another device had already disconnected, sends nothing.
- `landing_cta_clicked` counts a click and a middle click. `sign_in` is Log in or Get started, `mac_download` the `.dmg` and `github` the repository's own page. `location: blog` is a link in a post's text; the header on a blog page is still `header`, and `surface` tells the pages apart. Open app, which only a signed-in visitor sees, and the links in the open source section, the questions and the footer are not counted.
- `consent_updated` with `source: gpc` fires once per page load in a browser that sends Global Privacy Control and has no stored answer; count the opt-in rate from `banner` and `settings` only. A choice made on a `/desktop/*` or `/android/*` screen is applied at the next page outside them and sends no `consent_updated`. The dialog's Save is `settings`, even when the banner opened it. `prompt` is the iPhone app's first question; only its Accept is sent, because a Reject there leaves PostHog unstarted. The iPhone's Settings switch is `settings`, and turning it off sends the denial as the last event before the SDK stops.

## Identity

- With analytics granted, the browser starts anonymous (`person_profiles: 'identified_only'`). When a route renders for a signed-in user whose id differs from PostHog's distinct id, the app calls `identify(user.id, { email, name })`. Email and name are person properties only, never event properties. Earlier anonymous activity in that browser (the sign-in page) merges into the person.
- Sign-out sends `user_signed_out`, then calls `reset()`, opts in again (because `reset()` also clears the SDK's stored consent) and registers the super properties again, so the next account on the same device starts as a new anonymous visitor.
- Deleting the account does the same reset without `user_signed_out`.
- An app page that knows nobody is signed in (`identity.me` answered no user) resets an identified PostHog state the same way before it sends anything, and sends no `$pageleave` for the page the forgotten user left. An account deleted, or signed out, from another tab or browser otherwise keeps sending that browser's events under its user id: the identity sits in the shared cookie for up to a year. The landing knows no user, so it reads the signed-in hint cookie (`<prefix>.signed_in`) instead: without it the browser holds no session, and the landing resets an identified state the same way before it sends anything. With the hint the landing keeps the identity, so a signed-in visitor stays one person on the landing and in the app. The hint is per browser: deleting the account clears it only in the browser that deleted it. In another browser it stays until that browser's session cookie would expire, 7 days after the session's last refresh (Better Auth's `expiresIn`).
- Deleting an account deletes its PostHog person 15 minutes later. Once `/delete-user` has passed its checks and before Better Auth deletes anything (`user.deleteUser.beforeDelete`, which runs before the sessions and linked accounts go), the API stores a row in `person_deletion` (the user id and a due time 15 minutes ahead); if storing it fails, the account stays whole. The API sweeps the table every minute and at start: for each due row whose user row is gone it sends `POST /api/projects/337571/persons/bulk_delete/` with `distinct_ids`, `delete_events` and `delete_recordings`, authorised by `POSTHOG_PERSONAL_API_KEY`, and deletes the row once PostHog answers 202 without `deletion_errors`. A due row whose user row still exists belonged to a deletion that failed; it is dropped and the sweep logs how many it dropped. A failed request (a network error, a non-2xx answer or `deletion_errors`) is logged with the status or error name, reported as an exception without the user id, and tried again 30 minutes later, until PostHog accepts it; a restart or a second instance during a deploy only repeats a request, which is harmless. Without `POSTHOG_KEY` the API sends PostHog nothing, so the row is dropped. With `POSTHOG_KEY` but without `POSTHOG_PERSONAL_API_KEY`, every attempt fails with `MissingPersonalApiKey` and the row waits until the key is set.
- Why the wait: PostHog deletes a person's events only up to the moment of the request, and only once per person. Its person uuid is derived from the distinct id, and the event deletion it queues is unique per uuid, so a second request removes a person that late events created again, but never those events. A request after 15 minutes covers what is still on its way when the account is deleted: the deleting browser's last batches (posthog-js sends every 3 s) and replay, the iPhone's queue (flushed before `/delete-user`, at most 3 s of waiting), the API's own queue (every 5 s), and an exception from an RPC that fails while the account is being deleted. Until then the person, its events and replays stay in PostHog.
- What can still bring the person back: an event that reaches PostHog more than 15 minutes after the deletion under the user id. That is a browser tab of the account left open elsewhere (it keeps recording until it loads a page as signed out), the landing in another browser where the account was signed in, until that browser's hint expires ([SOON-233](https://linear.app/rigtch/issue/SOON-233/check-the-session-on-the-landing-before-it-sends-analytics-under-a)), an iPhone app on another device that has not yet noticed the session is gone, or a posthog-js batch whose retries outlast the wait. Such a person holds only those late events; email and name come from `identify`, which runs only for a signed-in user.
- With analytics denied there is no identity: every browser event carries PostHog's cookieless sentinel id, `$cookieless_mode` and `$process_person_profile: false`, and PostHog derives a daily-rotating hash server-side. `internal_or_test_user_hostname: null` turns off the SDK's default test-user mark on localhost, which would set a person property and turn person processing on; the `environment` super property marks development traffic instead. Sign-out sends `user_signed_out` and resets nothing.
- The landing (`soonlane.com`) and the app (`app.soonlane.com`) share one identity: with analytics granted, posthog-js keeps it in the `ph_<prefix>_posthog` cookie for the shared domain (`cross_subdomain_cookie`) as well as in localStorage, so a visitor going from the landing to the app stays one anonymous id until `identify`. The SDK's own consent record is the `ph_<prefix>_consent` cookie on the same domain (`opt_out_capturing_persistence_type: 'cookie'`): kept in localStorage, which each host has its own of, the app host's first visit would find no record, start opted out and delete the shared identity. Our `<prefix>.consent` cookie stays the answer that counts; the SDK's record only follows it.
- Every PostHog cookie is named after the environment's cookie prefix (`persistence_name`, `consent_persistence_name`), like the consent cookie: posthog-js sets its cookies for `soonlane.com` on staging hosts too, so with one project key the names keep production's and staging's identities apart, and a withdrawal removes only its own environment's cookies. A denial deletes them before the SDK starts, so it cannot read a stale consent record. These names replaced the SDK's default `ph_<key>_posthog` and `__ph_opt_in_out_<key>`, so a visitor who granted analytics before the app moved to its own host gets a new anonymous id once; the old keys stay in their storage until a withdrawal clears them.
- The iPhone app gives PostHog `user.id` and nothing else about the user: `identify(user.id)` without email or name, never the session ([ADR 0017](decisions/0017-expo-mobile-app.md)). It keeps nothing on the phone, so each launch starts a new anonymous id, which `identify` merges into the person. When the session ends or changes user (sign-out, account deletion, an expired session), it calls `reset()` and registers the super properties again; sign-out sends `user_signed_out` first, deletion does not. `reset()` keeps the SDK's queue, so account deletion first flushes it (`flushAnalytics`, waiting at most 3 s) and then calls `/delete-user`.
- Server events use the user id as the distinct id. The system browser and the desktop window have separate anonymous ids that meet at the same person once both identify.

## Super properties

Every event the app captures carries `app_version` (`version.json`), `commit`, `platform` (`web` or `desktop`, from `<html data-shell="desktop">`), `surface` (`blog` on `/blog` and its posts; `landing` on the landing's other pages on `soonlane.com`: `/`, `/changelog`, `/privacy`, `/terms` and the not-found page; `app` in the app on `app.soonlane.com`, `/login` and the desktop screens included), `environment` (`production`, `staging` or `development`, from `APP_ENV` at build time), `timezone` and `route` (the matched route id, such as `/_session/_shell/today` or `/privacy`; `__root__` on the landing's not-found page). `route` and `surface` are registered before `identify` and before each `$pageview`, and again with the rest after `reset()`, opting in or out, so exceptions carry it too. The SDK's own internal events (`$set`, replay `$snapshot` envelopes) do not carry super properties. Server events carry `app_version`, `commit` and `environment`.

The iPhone app's events carry `app_version` (`version.json`, through `apps/mobile/app.config.ts`), `environment` (`EXPO_PUBLIC_APP_ENV`, set per EAS profile: `development`, `staging` for preview, `production`), `platform: ios` or `android`, `surface: app` and `timezone`; no `commit` and no `route`, because it sends no screens.

## Consent

### Categories

- **Essential**, always on, no choice: the Better Auth session cookie, the `soonlane-sidebar` and `soonlane-no-date-section` preference cookies and the `<prefix>.consent` consent cookie itself.
- **Analytics**, optional: product analytics with a persistent PostHog id and a person profile linked to the account, plus masked session replay.
- Error reports are not a choice. They rest on legitimate interest in keeping the service working. PostHog's reports follow the lanes below: identified with analytics granted, anonymous and cookieless otherwise, not sent to PostHog from the browser before an answer. PostHog's server reports carry the error's name and stack only; its browser reports also keep the error's message as thrown, an email address included. With `VITE_SENTRY_DSN` set, the browser also sends its errors to Rethrows from the first page, before an answer and after a refusal, without cookies, storage or a user id; with `SENTRY_DSN` set, the API sends its errors there with the user id when signed in. A browser report in Rethrows carries the error's message, with anything shaped like an email address replaced by `[email]`, and a breadcrumb trail: clicks and key presses with the element's selector, navigations, and fetch and XHR URLs without query or fragment and with label, project and calendar segments replaced, but no request to PostHog's `/ingest/` proxy, no console lines and no earlier report's message. API reports in Rethrows keep each exception's type and frames, never its message; on the web server, what a request throws arrives with its message, email addresses replaced ([error reporting](error-reporting.md)).

### What each state sends

| | No answer yet | Granted | Denied (banner, settings or GPC) |
| --- | --- | --- | --- |
| posthog-js | not downloaded | loaded | loaded |
| Browser events | none | with a persistent id, identified when signed in | anonymous, cookieless |
| `$pageview`, `$pageleave` | none | yes | anonymous, cookieless |
| Session replay | none | masked | none |
| Browser exceptions | none | identified when signed in | anonymous, cookieless |
| Browser errors to Rethrows (`VITE_SENTRY_DSN`) | anonymous, no cookies or storage | same | same |
| Server events (`user_signed_up`, `user_signed_in`, `first_task_created`, `todoist_previewed`, `todoist_imported`) | none | yes | none |
| Server exceptions | always, with the user id when signed in | same | same |
| Server errors to Rethrows (`SENTRY_DSN`) | always, with the user id when signed in | same | same |
| Cookies and storage | the essential cookies only | posthog-js keys in localStorage and sessionStorage (`ph_<prefix>_posthog`, `ph_<prefix>_posthog_window_id`, `ph_<prefix>_posthog_session_registered_properties`, `ph_<prefix>_posthog_primary_window_exists`) and, for the shared domain (`soonlane.com`), the `ph_<prefix>_posthog` identity cookie, its `ph_<prefix>_posthog_cpm` companion and the `ph_<prefix>_consent` record, a year | the essential cookies only; nothing of PostHog's is kept (see Legal reasoning) |

On `/desktop/*` and `/android/*` (the desktop and Android sign-in and callback screens) posthog-js never starts, whatever the answer: it starts at the first page outside them, so their one-time codes never reach it. Going back into one of them after it started (the browser's Back button) stops replay and loads that page as a fresh document, so the SDK is gone there too.

### Legal reasoning

Following LudusPlatform `docs/guides/Privacy.md` (principles 3 and 5, decisions D1 and D3, "Legal basis"):

- Storing or reading anything on the device needs consent unless strictly necessary (ePrivacy Directive Art. 5(3)). The essential cookies are strictly necessary. A persistent analytics id, person profiles and session replay are not, so they wait for a grant.
- The denied lane keeps nothing on the device, so Art. 5(3) consent is not needed. posthog-js 1.447.3 still runs its usual feature checks there: it writes and at once removes a test key (`__mplssupport__`, `__support__`, `test`) and a host-only test cookie (`__ph_cookie_support_<uuid>`, to check that cookies work), and looks up its own keys and cookies (consent, identity, debug, toolbar), which are absent because the app removes them (every `ph_*` and `__ph_*` key, `_postHogToolbarParams` and the environment's `ph_<prefix>_*` cookies) before starting cookieless. No identifier is stored or read back. Removing every one of these checks would take a fork of the SDK. PostHog's cookieless mode hashes the request server-side with a salt that rotates daily, which gives aggregate audience measurement on legitimate interest (GDPR Art. 6(1)(f); [CNIL audience measurement](https://www.cnil.fr/fr/node/677)).
- Error reports with the user id rest on legitimate interest in keeping the service working (Art. 6(1)(f)).
- Reject is as prominent as Accept on the same layer, closing nothing grants anything, and withdrawing is as easy as granting (Art. 7(3)).
- Cookieless events need the PostHog project setting "Cookieless tracking" turned on. Until it is, PostHog drops them, which only loses anonymous counts.

### The cookie

`<prefix>.consent` (`soonlane.consent` in production, `soonlane-staging.consent` on staging, named after the environment's cookie prefix), first-party, `path=/`, `SameSite=Lax`, one answer for every host of an environment: on `soonlane.com` and its subdomains it is set for `soonlane.com`, on `staging.soonlane.com` and its subdomains for `staging.soonlane.com`, and anywhere else (Railway's generated hosts, localhost) it stays host-only, because a browser refuses a domain the host is not under. Staging hosts also receive production's `soonlane.com` cookie, but its name differs, so each environment reads only its own answer. It is written in the browser through the Cookie Store API, or `document.cookie` where that API is missing (older browsers, plain-http origins). The value is the answer and a version, `granted.1` or `denied.1`. A grant lasts 12 months and a denial 6 months, then the banner asks again; raising the version asks everyone again. The browser reads it after hydration (prerendered pages are built without the visitor's cookie), so the banner never ships in server HTML and appears only when no choice is stored. Without `VITE_POSTHOG_KEY` there is no banner and the cookie is never written.

Answers stored before the cookie was shared, in the host-only `soonlane-consent` cookie, are not read: everyone is asked once more, and that answer covers every host. The new name keeps an old host-only cookie and the shared one from ever travelling under one name.

### Global Privacy Control

A browser that sends Global Privacy Control (`navigator.globalPrivacyControl`) and has no stored answer counts as denied: the banner is not shown and nothing is stored. Privacy choices can still grant analytics, and a stored answer wins over the signal.

### Changing the answer

Privacy choices, in the user menu, in the landing's footer and below the sign-in screens (`/login` and the desktop sign-in page's Google step), opens a dialog with Essential (always on) and the Analytics switch. Save applies it without a reload:

- **Grant**: `opt_in_capturing()` leaves the cookieless mode, starts the persistent id and replay, then `identify` when signed in.
- **Withdraw**: `opt_out_capturing()` stops and discards replay, resets the identity to the cookieless sentinel (the SDK's own reset), and then every `ph_*` and `__ph_*` key and `_postHogToolbarParams` in localStorage and sessionStorage is removed (this host's own storage, so keys older builds left go too), as are the environment's `ph_<prefix>_*` cookies (host-only, for the host's domain and for the shared domains above it, `soonlane.com` and `staging.soonlane.com`; the SDK's own opt-out removes its identity cookie too). The other environment's cookies on `soonlane.com` stay. Events continue cookieless.

### iPhone app

The app asks once per phone, after the first sign-in (or at the first launch of this version when already signed in), in an iOS alert with Reject and Accept of equal weight that cannot be dismissed without an answer. The answer is kept in the Keychain (`analytics-consent`: `granted` or `denied`), so it stays across sign-outs and reinstalls and applies to whoever signs in on that phone. Settings has an Analytics switch that changes it.

| | No answer yet | Granted | Denied |
| --- | --- | --- | --- |
| posthog-react-native | not started | running | not started; stopped after a withdrawal |
| Events | none | the client events, identified by `user.id` | none (a withdrawal's own `consent_updated` is the last) |
| Session replay, screens, touches, lifecycle events, exceptions, surveys, flags | none | none | none |
| Server events | none | none, because the API reads the browser's consent cookie, which the app does not send | none |
| Stored on the phone | nothing | the answer only: the SDK runs with `persistence: 'memory'` | the answer only |

After a grant the SDK also fetches its remote config (`/ingest/array/<key>/config`, no user data). It sends to the same `/ingest` proxy on the API host as the browser ([Proxy and opt-out](#proxy-and-opt-out)), at `EXPO_PUBLIC_API_URL` plus `/ingest`. It never reads the launch URL: only its app lifecycle events do, and they are off. Without `EXPO_PUBLIC_POSTHOG_KEY` there is no question and no switch.

### Copy

The text lives in `packages/analytics/src/consent-copy.constants.ts`.

Banner, a labelled region fixed to the bottom of the viewport, bottom right from 640px (not a modal). It overlays the page, so showing or dismissing it never moves the content:

> **Help improve Soonlane**
> Can we link usage analytics and session replays, with your tasks hidden, to your account? If you reject, we still count pages, actions and errors anonymously, without cookies.
> [Reject] [Accept] Privacy choices

Privacy choices dialog:

> **Privacy choices**
> **Essential** · Always on
> Cookies that keep you signed in and remember your layout and these choices. Error reports without your content are always sent, so we can fix problems.
> **Analytics** · switch
> Usage analytics linked to your account and session replays with your tasks, inputs, name and email hidden. When off, we count pages, actions and errors anonymously, without cookies.
> Privacy policy · [Save]

The iPhone app's text lives in `apps/mobile/src/modules/analytics/presentation/analytics-copy.constants.ts`; it reuses the web's title, buttons and switch label.

First launch alert:

> **Help improve Soonlane**
> Can we link usage analytics for actions you take to your account, without your tasks, projects, labels, name, or email? If you reject, we send nothing, and you can change this in Settings.
> [Reject] [Accept]

Settings:

> **Analytics** · switch
> Usage analytics for actions you take, linked to your account without your tasks, projects, labels, name, or email. When off, we send no analytics.

The dialog's Privacy policy link opens `/privacy` and closes the dialog. The banner does not link to it, so Reject and Accept stay its only actions besides Privacy choices.

## Privacy

- No autocapture, no dead-click or heatmap capture: they would record clicked element text, which includes task titles.
- URLs lose their query and hash before an event leaves the browser (`before_send` on every URL-valued property at any depth, and on bare paths under keys ending in `pathname`: exception stack frames, `$set` and `$set_once` included), and in replay page and network URLs. `/desktop/sign-in?challenge=…&port=…`, `/android/sign-in?challenge=…` and `/android/callback?code=…` carry one-time values, and posthog-js never runs there, so its stored initial URL is never one of them. Replay keeps the query of a link's `href` unless it carries `challenge`, `code` or `verifier`, in the query or the fragment; then both go. The SDK reads the campaign tags (`utm_*`) from the query before that and sends them as their own properties ([Launch links](#launch-links)).
- Label and project names are part of their views' paths, so the same rewrite sends `/labels/:name` and `/projects/:name` in their place (`$current_url`, `$pathname`, `$referrer`, the `$initial_*` and `$session_entry_*` properties, replay page and network URLs, and link `href`s recorded in replay). Each app lists its private paths in the options it passes to `trackRouter` (`browser-analytics.constants.ts` in `apps/web`), the web ones typed against its router's paths. `route` already carries the route id (`/_session/_shell/labels/$name`, `/_session/_shell/projects/$name`). A calendar link is a secret, so any path under `/calendar/` is sent as `/calendar/:token` the same way.
- `$pageview` is sent without `title`: the label and project views' document titles are their names.
- RPC calls are `POST /api/rpc/<procedure>` with the input in the body, so label names and task content never appear in a request URL.
- The calendar link carries a secret, so it is in no event, and the browser never opens it: calendar apps fetch `/calendar/<token>.ics` from the API host, and the API logs and reports neither the URL nor the token ([ADR 0011](decisions/0011-private-calendar-subscription-link.md)). `calendar.createSubscription` returns it in a response body, which replay does not record.
- Feature flags are off (`advanced_disable_feature_flags`): the SDK never calls `/flags`, whose body carries the stored initial URL outside `before_send`.
- Replay keeps the DOM attributes of the app's own assets as they are, for example the development stylesheet's `?routes=` query in a `<link href>`. They carry nothing personal.
- Replay records no network headers or bodies and no console logs. JSON-LD capture is off. Surveys, product tours and conversations are off.
- Server exceptions that go through `Analytics.captureException` send the error name and stack frames only, to PostHog and to Rethrows: driver errors embed SQL parameters such as session tokens, the same reason the logs carry names only. An uncaught exception, an unhandled rejection or an error thrown in a `Bun.serve` route reaches Rethrows with its type and frames, also without its message ([error reporting](error-reporting.md)).
- Browser exceptions keep their message. PostHog stores it as thrown, so an email address in it stays; Rethrows stores it with the address replaced by `[email]` (seen on staging on 2026-12-19).

## Session replay masking

Replay runs only with analytics granted. Everything is visible except:

- every input's value (`maskAllInputs`), which covers the composer's title, description and typed date;
- text inside an element with the `ph-mask` class: task titles and descriptions in the list and the search palette, goal text ("20/50 push-ups" in the list, the composer's Goal chip), label names (the sidebar rows, the label view heading, the chips on task rows and in the composer, the label picker's options and its "Create label" row, the search palette's label rows, the "@" suggestions under the composer's title, the tinted copy of the title behind it, the delete-label dialog, and the name field's accessible name), project names (the sidebar rows, the project view heading, the chips on task rows and in the composer, the project picker's options and its "Create project" row, the search palette's task rows, the delete-project dialog and the name field's accessible name), the user's name and email in the user menu, and the email on the desktop hand-off screen;
- the document title (`maskTextSelector: 'title'`), which is a label's name in the label view;
- the label or project name in a link's `href` (`maskAttributeFn`, the same `/labels/:name` and `/projects/:name` rewrite);
- the subtree with the `ph-no-capture` class: the new calendar link in the Calendar subscription dialog (its field and the `webcal:` Subscribe in Calendar link);
- the user's avatar (`ph-no-capture`).

Masking covers text, not attributes, so sensitive text never goes into `aria-label`, `title` or `alt`. Controls named after content take that name from the masked element through `aria-labelledby`: the task's complete button and its goal controls (+1, log amount) from the title, the Goal chip from its masked label, a sidebar label's or project's "More actions" button and a composer chip's "Remove label" button from the label name, and the label and project name fields from a visually hidden masked label.

New UI that shows task content (goal units included), label or project names, or a user's name or email: add `ph-mask` to the element that renders it, keep that text out of attributes, and block (`ph-no-capture`) anything that holds a code or token. A new route with user content in a path param goes into the app's private routes (`browser-analytics.constants.ts`).

## Proxy and opt-out

The browser sends to `/ingest` on the API host, a first-party proxy (`api_host: 'https://api.soonlane.com/ingest'`, `api.staging.soonlane.com` on staging, `ui_host: 'https://eu.posthog.com'`): the app takes the API's origin from `VITE_API_URL`, the static landing from its environment's constants. `/ingest/static/*` and `/ingest/array/*` go to `https://eu-assets.i.posthog.com`, everything else to `https://eu.i.posthog.com`. The hosts are constants; only the path and query after `/ingest` are forwarded, with `GET` and `POST` only, a fixed allowlist of request headers (no cookies, no `Authorization`) and no followed redirects. A body over 20 MB gets a 413 and one still arriving after 30 seconds a 408. An upstream that does not answer within 10 seconds gets a 504, and one that cannot be reached (DNS, refused connection) a 502. Every answer is `Cache-Control: private` (PostHog's `public` is rewritten, its `max-age` kept), so Cloudflare in front of the API never serves one origin's CORS answer to the other. The proxy answers CORS for the app's origin (`APP_URL`) and the site's (`SITE_URL`) only, without credentials (`withIngestCors` in `apps/api/src/platform/http/cors.helper.ts`). A `sendBeacon` page-leave event can still carry the shared cookies; the proxy forwards no cookie or `Authorization` to PostHog. The iPhone and Android app sends to the same proxy (`host` in `apps/mobile/src/modules/analytics/infrastructure/analytics.client.ts`); a native request has no `Origin`, so the CORS check passes it to the proxy, and any cookie the phone keeps for the API host stops there with the rest of the headers outside the allowlist.

Without `VITE_POSTHOG_KEY` in a browser app's build, or `POSTHOG_KEY` on the API:

- the browser never downloads `posthog-js` (it is a separate chunk loaded only with a key), so no request goes to `/ingest`;
- there is no consent banner and no Privacy choices entry;
- the server never constructs the PostHog client and every capture is a no-op;
- `/ingest/*` answers 404.

## Launch links

Every channel of the launch (the Marketing launch project in Linear) posts its own tagged link, so the [launch dashboard](#launch-dashboard) can tell the channels apart. The rules:

- Every link points to the landing, `https://soonlane.com/`, or one of its pages. Never to `app.soonlane.com/`: its `/` redirects a signed-out visitor to `/login` without the query.
- `utm_source` names the place: the site, plus the subreddit or group where one site has several (`reddit_macapps`, `facebook_gtd`). `utm_medium` is `social`, `referral` (directories and lists) or `email`, the values PostHog's channel types know. `utm_campaign` is the Linear milestone the post belongs to: `quiet_start`, `launch_week` or `steady_inflow`. Lowercase, words joined with `_`.
- A channel not listed here gets a row before the post goes out.
- A site that refuses or rewrites tagged links gets the plain URL; its visits then show only under their referrer.
- The warm-up comments ([SOON-207](https://linear.app/rigtch/issue/SOON-207)) carry no links.

### Quiet start (December 2026)

| Channel | Link |
| --- | --- |
| X posts, the link in the reply ([SOON-213](https://linear.app/rigtch/issue/SOON-213)) | `https://soonlane.com/?utm_source=x&utm_medium=social&utm_campaign=quiet_start` |
| Bluesky copies (SOON-213) | `https://soonlane.com/?utm_source=bluesky&utm_medium=social&utm_campaign=quiet_start` |
| Mastodon copies (SOON-213) | `https://soonlane.com/?utm_source=mastodon&utm_medium=social&utm_campaign=quiet_start` |
| Facebook GTD group ([SOON-211](https://linear.app/rigtch/issue/SOON-211)) | `https://soonlane.com/?utm_source=facebook_gtd&utm_medium=social&utm_campaign=quiet_start` |
| Facebook Todoist group (SOON-211) | `https://soonlane.com/?utm_source=facebook_todoist&utm_medium=social&utm_campaign=quiet_start` |
| r/selfhosted weekly megathread (SOON-211) | `https://soonlane.com/?utm_source=reddit_selfhosted&utm_medium=social&utm_campaign=quiet_start` |
| AlternativeTo ([SOON-210](https://linear.app/rigtch/issue/SOON-210)) | `https://soonlane.com/?utm_source=alternativeto&utm_medium=referral&utm_campaign=quiet_start` |
| OpenAlternative (SOON-210) | `https://soonlane.com/?utm_source=openalternative&utm_medium=referral&utm_campaign=quiet_start` |
| LibHunt (SOON-210) | `https://soonlane.com/?utm_source=libhunt&utm_medium=referral&utm_campaign=quiet_start` |
| ossalternatives.org (SOON-210) | `https://soonlane.com/?utm_source=ossalternatives&utm_medium=referral&utm_campaign=quiet_start` |

### Launch week (5 to 9 January 2027)

| Channel | Link |
| --- | --- |
| Show HN ([SOON-212](https://linear.app/rigtch/issue/SOON-212), [SOON-214](https://linear.app/rigtch/issue/SOON-214)) | `https://soonlane.com/?utm_source=hackernews&utm_medium=social&utm_campaign=launch_week` |
| X thread (SOON-214) | `https://soonlane.com/?utm_source=x&utm_medium=social&utm_campaign=launch_week` |
| Bluesky copy of the thread | `https://soonlane.com/?utm_source=bluesky&utm_medium=social&utm_campaign=launch_week` |
| Mastodon copy of the thread | `https://soonlane.com/?utm_source=mastodon&utm_medium=social&utm_campaign=launch_week` |
| r/productivityapps (SOON-214) | `https://soonlane.com/?utm_source=reddit_productivityapps&utm_medium=social&utm_campaign=launch_week` |
| r/macapps (SOON-214) | `https://soonlane.com/?utm_source=reddit_macapps&utm_medium=social&utm_campaign=launch_week` |
| r/opensource (SOON-214) | `https://soonlane.com/?utm_source=reddit_opensource&utm_medium=social&utm_campaign=launch_week` |
| r/selfhosted weekly megathread (SOON-214) | `https://soonlane.com/?utm_source=reddit_selfhosted&utm_medium=social&utm_campaign=launch_week` |
| Product Hunt (SOON-214) | `https://soonlane.com/?utm_source=producthunt&utm_medium=social&utm_campaign=launch_week` |
| Facebook GTD group, the thank-you (SOON-214) | `https://soonlane.com/?utm_source=facebook_gtd&utm_medium=social&utm_campaign=launch_week` |
| Facebook Todoist group, the thank-you (SOON-214) | `https://soonlane.com/?utm_source=facebook_todoist&utm_medium=social&utm_campaign=launch_week` |

### Steady inflow (from February 2027)

| Channel | Link |
| --- | --- |
| r/selfhosted post ([SOON-216](https://linear.app/rigtch/issue/SOON-216)) | `https://soonlane.com/?utm_source=reddit_selfhosted&utm_medium=social&utm_campaign=steady_inflow` |
| awesome-selfhosted ([SOON-217](https://linear.app/rigtch/issue/SOON-217)) | `https://soonlane.com/?utm_source=awesome_selfhosted&utm_medium=referral&utm_campaign=steady_inflow` |
| Tool Finder pitch ([SOON-218](https://linear.app/rigtch/issue/SOON-218)) | `https://soonlane.com/?utm_source=toolfinder&utm_medium=email&utm_campaign=steady_inflow` |

### How the tags reach PostHog

posthog-js reads the tags from the page's address when it captures an event, and it starts only once the visitor answers the consent banner ([Consent](#consent)). A visitor who answers on a later page would lose them, so the landing keeps the tags in its address on its own links (`retainSearchParams` in the root route, `campaign-search.schema.ts`), and Log in and Get started copy them onto the link into the app as it is followed (`carryCampaignParams`). A visitor who answers on `/login` still counts for their channel. PostHog registers the tags for the session and keeps the first page it saw in the identity cookie the landing and the app share, so `identify` gives the person `$initial_utm_source` and `$initial_utm_campaign`.

Visitors who reject analytics still count by channel in the page view tiles (their events are cookieless but carry the tags); their sign-ups are not sent at all. Lost to the channel: visitors who answer only after signing in with Google (the callback's address has no tags), and visitors who, before answering, follow a plain link inside a blog post's text or open a landing link in a new tab right after it loads (both load a page without the tags).

## Launch dashboard

[Launch: sign-ups by channel](https://eu.posthog.com/project/337571/dashboard/1126578), production events only:

- Activation by channel: sign-ups, first task, how many sign-ups are 7 days old, and how many of those created a task on day 7 (the 7th calendar day after sign-up, in the project's time zone). A SQL insight; the channel is `$initial_utm_source · $initial_utm_campaign`, or `untagged ·` and the first referring domain.
- Weekly retention after sign-up: `user_signed_up` (first time) and then `task_created`, by week.
- Sign-ups by channel: `user_signed_up` per day, by the same channel.
- Page views by campaign tag: `$pageview` by the session's `$entry_utm_source` and `$entry_utm_campaign` and by `surface` (landing, blog, app).
- Page views by referrer: `$pageview` by the session's `$entry_referring_domain` and by `surface`.

Sign-ups, retention and activation cover only visitors who granted analytics; the page view tiles include the cookieless ones.

## Insights

- Activation funnel: `user_signed_up` → `first_task_created` → `task_created` on the next day (D1) and in the next week (D7) retention; by channel on the [launch dashboard](#launch-dashboard).
- Tasks per active day: `task_created` per person per day, and `task_completed` beside it.
- Composer source mix: `task_created` and `composer_opened` by `source`, and `composer_cancelled` per `composer_opened`.
- Date picker choice mix: `date_picker_used` by `choice`, and `task_created` by `due_in_days`.
- Todoist funnel: `todoist_previewed` → `todoist_imported`, by person.
- Pro candidates: people with `linear_connected`, `linear_issue_pinned` or `mcp_agent_connected`, and `mcp_agent_disconnected` by `was_used`.
- Landing calls to action: `landing_cta_clicked` by `target` and `location`.
- Desktop adoption: `user_signed_in` by `method`, events by `platform`.
- Errors by `route` and `app_version`.
- Consent: `consent_updated` by `analytics` and `source` (`prompt` counts the iPhone's grants only). Identified insights (funnels, retention, server events) cover only visitors who granted analytics; cookieless events give the anonymous totals.
