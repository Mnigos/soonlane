# Google Play declarations

The answers Play Console's App content pages ask for about the Android app `com.mnigos.soonlane`, derived from the code and the public policies. Update this file in the PR that changes what they describe: a new SDK, a new kind of data the app sends, a new way to delete data, a new sign-in method. Play Console must then get the same change. Answers marked **Igor decides** could not be derived from code; each carries a recommendation.

Sources: `apps/mobile/app.json` (the iOS privacy manifest, which declares the same data), `apps/mobile/src/modules/analytics/infrastructure/analytics.client.ts`, [analytics.md](analytics.md), the privacy policy and support page in `apps/landing/src/modules/landing/content/` (`privacy.mdx`, `support.mdx`), and `apps/mobile/package.json` for the SDKs the app bundles.

## Data safety

### What the app sends

The app talks only to the API (`EXPO_PUBLIC_API_URL`, `https://api.soonlane.com` in the `production` profile). Sign-in runs on the web app's host (`app.soonlane.com`) in a Custom Tab. The only SDK that sends data is posthog-react-native, and it starts only after the user accepts analytics in the one-time alert or the Settings switch. It keeps nothing on the phone, sends only the events the app captures, through the API's `/ingest` proxy, and has session replay, screen and lifecycle events, error capture, surveys and feature flags off ([analytics.md](analytics.md#iphone-app)). No other analytics, crash reporting or advertising SDK is in `apps/mobile/package.json`.

### Data types

Play Console's question "Does your app collect or share any of the required user data types?" is Yes. Every type below is collected, none is shared, and none is processed only ephemerally. PostHog, Railway, Resend and Cloudflare process data on Soonlane's behalf as service providers, which Play does not count as sharing.

| Play data type | Required or optional | Purposes | Why |
| --- | --- | --- | --- |
| Personal info → Name | Optional | App functionality, Account management | Google sign-in gives the name; an account made with an email code has none. |
| Personal info → Email address | Required | App functionality, Account management | Every account has one: Google's, or the address the code went to. |
| Personal info → User IDs | Required | App functionality, Account management, Analytics | The account id identifies every request; with analytics accepted, PostHog gets it through `identify(user.id)` and nothing else about the user. |
| App activity → App interactions | Optional | Analytics | The client events in [analytics.md](analytics.md#events), only after the user accepts analytics. Their properties are ids, enums, counts and booleans, never task content. |
| App activity → Other user-generated content | Required | App functionality | Tasks, subtasks, goal progress, projects and labels the user creates. |
| Device or other IDs | Optional | Analytics | With analytics accepted, PostHog gives each app launch a random anonymous id and a session id, kept in memory only, and sends both with the events; `identify` then links the anonymous id to the account id. PostHog keeps them. |
| Location → Approximate location | Optional | Analytics | The `/ingest` proxy forwards the phone's IP address to PostHog, which looks up the city and country for each event. The iOS manifest declares coarse location for the same reason. |

Not collected: precise location, phone number, address, other personal info, financial info (the phone apps show no plan, price or purchase), health and fitness, messages, photos and videos, audio, files and docs, calendar, contacts, in-app search history, installed apps, other actions, web browsing, and app info and performance (no crash logs or diagnostics: error capture is off).

**Igor decides:**

1. The API stores each session with the IP address and user agent, for security and abuse checks (privacy policy, "Sessions and security"). Play has no IP address data type, and the IP is not used to derive a location. Recommendation: declare nothing more. If you prefer to declare it, add Fraud prevention, security and compliance as a purpose of Approximate location and make that type Required.
2. The API reports its own errors to PostHog with the account id, whatever the user's analytics answer. They are generated on the server, not sent by the app. Recommendation: no Crash logs or Diagnostics entry.

### Security practices

- Data is encrypted in transit: Yes. Every API and web URL in `apps/mobile/eas.json` is `https`, and the analytics proxy is on the same API host.
- Users can request that their data be deleted: Yes. In the app (Browse → Settings → Delete account) and on the web, as described at the link in [Account deletion](#account-deletion).
- Independent security review: No.

## Account deletion

- Does the app let users create an account: Yes, with Google sign-in or a code sent by email.
- Account creation methods: OAuth (Google) and username with another authentication method (the email code). **Igor decides** the exact boxes, because Play's list names its options differently from these two.
- Delete account URL: `https://soonlane.com/support#delete-your-account`. The anchor is the `id` of the deletion section in `apps/landing/src/modules/landing/content/support.mdx`, whose comment says Play links to it, and the live page served it on 9 December 2026. The page names Soonlane and its developer, gives the steps on the web without installing an app, lists what deletion removes, and says that copies stay in scheduled backups for up to 89 days.
- Deletion of some data without deleting the account (optional in Play Console). **Igor decides.** The app deletes single tasks, projects and labels, and withdrawing analytics stops new events without deleting old ones. Recommendation: answer No for now; any other data request goes to `hello@soonlane.com`, which the support page names.

The support page gives steps for the web, the Mac app and the iPhone app, not yet for the Android app. Play accepts the web steps, since they need no app. The Android steps belong on that page once SOON-221 has confirmed deletion on an Android phone.

## App access

- All or some functionality is restricted: Yes. Everything after the sign-in screen needs an account.
- Instructions: one entry named "Review account". Username: the value of `STORE_REVIEW_EMAIL` on the production `api` service. Password: the value of `STORE_REVIEW_CODE`. Other information: "On the sign-in screen, type the username under Email address and tap Continue with email. Type the password as the 6-digit code and tap Continue. The account holds demo data only." Neither value goes into this repository; both live only in Railway and in Play Console. The Review account section of [deploy-railway.md](deploy-railway.md), which https://github.com/Mnigos/soonlane/pull/265 (SOON-249) adds, says how to set and rotate them.
- This needs three things on production first: the fixed code from https://github.com/Mnigos/soonlane/pull/265 (SOON-249) merged and deployed, email codes switched on (Resend; on 9 December 2026 `identity.signInMethods` answered `emailCode: false` on production and staging), and both variables set. Until then the sign-in screen offers only Google, which challenges a reviewer's sign-in from a new place.
- Google expects this login to keep working while the declaration names it, so rotating the code means updating this entry the same day.

## Ads

- Does the app contain ads: No. No advertising SDK is in `apps/mobile/package.json`.
- Advertising ID (Policy and programs → App content → Advertising ID): the app does not use an advertising ID. Nobody has checked the release AAB's merged manifest for the `com.google.android.gms.permission.AD_ID` permission, which a dependency could add. Check it on the first AAB (`bundletool dump manifest --bundle <file>.aab | grep AD_ID`): no output confirms the answer.

## Content rating

The IARC questionnaire, answered for a personal task list. **Igor decides** the final submission, since Play asks him to confirm the answers are true.

- Category: the one for utility and productivity apps (not a game, not social, not entertainment).
- Violence, fear, sexual content, nudity, crude humor, bad language, controlled substances, alcohol, tobacco, gambling and simulated gambling: No.
- Users interact or exchange content with each other: No. Tasks are private to their account, and the app has no chat, comments or sharing.
- Shares the user's location with other users: No.
- Lets users buy digital goods: No. The phone apps show no plan, price or purchase link.
- Unrestricted internet access or a web browser: No. The Custom Tab opens only Soonlane's sign-in pages.
- Expected result: Everyone, PEGI 3, USK 0 (all ages).

## Target audience and content

- Target age groups: 16 to 17, and 18 and over. The privacy policy ("Age") and the terms say Soonlane is for people aged 16 or older.
- Appeals to children: No, so the Families policy does not apply.
- News app: No. Government app: No. Financial features: none. Health features: none; goal progress such as "20/50 push-ups" is a count on a task, not health data. **Igor decides** the health answer if Play's list includes fitness tracking of any kind.
- Privacy policy URL: `https://soonlane.com/privacy`.

## Store settings

- App category: Productivity. **Igor decides** the tags.
- Contact email: `hello@soonlane.com`. Website: `https://soonlane.com`. Phone: none.
- Free app. Once published, a free app can never become a paid one; Pro stays outside the phone apps.
