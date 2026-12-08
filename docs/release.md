# Releases

The product version lives in `version.json`; the history in `CHANGELOG.md`. Only a release pull request edits them, prepared by the `release` skill (ADR 0012); feature PRs never touch them.

## Nightly

Runs every day at 04:23 UTC and on **Actions → Release → Run workflow** with channel `nightly` (on `main`).

- If `main` has commits since the last nightly tag (release commits do not count), `scripts/release.ts nightly` tags `main` as `vX.Y.Z-nightly.YYYYMMDD.N`. `X.Y.Z` is the next stable version computed from conventional commits; `N` counts that day's nightlies.
- It publishes a GitHub prerelease, never marked latest, whose notes are git-cliff entries since the previous nightly, filtered to product scopes like the changelog.
- Nightly never commits to `main`.

## Stable

Ask an agent for a stable release; it runs the `release` skill locally (`--out <dir>` on `scripts/release.ts prepare` gives a dry run) and opens a release PR. Igor edits and merges it; agents never merge it.

1. Stable promotes the commit of the latest nightly, not `main` HEAD: verify the nightly, then ship exactly that build. The release PR pins that nightly in `version.json`, so a nightly that runs while the PR is open changes nothing.
2. The version defaults to the one the nightly previewed (`0.2.0-nightly.*` ships as `0.2.0`); the skill's `--version` overrides it and must be newer than the last stable tag.
3. Version rules (before 1.0): `feat` or a breaking change bumps the minor, `fix` or `perf` the patch; other types never trigger a release. The first release used `version.json` as is (0.1.0).
4. The release PR (branch `release-vX.Y.Z`, title and commit `chore(release): vX.Y.Z`) touches only `CHANGELOG.md` and `version.json`. It adds one section at the top of `CHANGELOG.md`: the summary, drafted from the merged PRs and their Linear tickets, then git-cliff's list (`cliff.toml`) for the commits since the last stable tag up to the nightly's commit. The list has one entry per `feat`, `fix` and `perf` commit with a product scope (`AGENTS.md`), grouped by type then scope, linked to its commit and PR. Every earlier section stays byte for byte. `version.json` becomes `{ "version": "X.Y.Z", "nightly": "<nightly tag>" }`.
5. Merging it pushes a change to `version.json` on `main`, which runs the stable job. If the GitHub Release `vX.Y.Z` already exists, the job does nothing. Otherwise it checks that the pinned nightly tag exists and that the version is newer than the last stable tag, then tags the nightly's commit `vX.Y.Z` and publishes a GitHub Release marked latest whose notes are the new `CHANGELOG.md` section, summary included. It never commits to `main`.
6. **Actions → Release → Run workflow** on `main` with channel `stable` runs the same job, to publish again after a failed run. A tag `vX.Y.Z` that already points at the nightly's commit is kept, and the run publishes its release.
7. GitHub refuses the workflow's tag push when a file under `.github/workflows` changed on `main` after the pinned nightly, since the workflow token may not create a ref that changes workflow files. Then push the tag yourself (`git push origin <nightly tag>^{commit}:refs/tags/vX.Y.Z`) and run step 6.

Nightly and stable share a concurrency group, so they never run at the same time. The merge commit goes through CI like any other push, and Railway rebuilds the `landing` service, which watches `CHANGELOG.md`, with the new `/changelog` ([deploy-railway.md](deploy-railway.md#production)).

## Desktop app

After the stable job publishes `vX.Y.Z`, the `desktop` job builds the macOS app from that tag on a macOS runner, signs it with the Developer ID certificate, notarizes it and attaches the `.dmg`, the update archive, the channel's update manifest and the patches to the release. Installed apps check `releases/latest/download` (`release.baseUrl` in `apps/desktop/electrobun.config.ts`) at launch and every 6 hours, download a newer version in the background and offer a restart. The job runs only while the repository variable `DESKTOP_RELEASES` is `true`, and needs these secrets: `APPLE_CERTIFICATE_P12` (the Developer ID Application certificate with its private key, base64), `APPLE_CERTIFICATE_PASSWORD`, `APPLE_DEVELOPER_ID` (the identity, `Developer ID Application: <name> (<team id>)`), `APPLE_TEAM_ID`, `APPLE_ID` and `APPLE_APP_PASSWORD` (an app-specific password for notarization). While desktop releases are on, the stable job publishes the release without marking it latest; the desktop job marks it latest after attaching the app, so installed apps and the build's patch step read the previous release until then. When the desktop job fails, rerun it: the release stays published but not latest. When Apple rejects the notarization, the job prints Apple's log for each rejected submission, which names the file and the reason; after a fix to the workflow on `main`, run the Release workflow on `main` with the `stable` channel instead, since a rerun uses the workflow of the original run. A rerun leaves a release whose app is already attached as it is, and marks a release latest only when it is newer than the current latest one, so rerunning an old release never sends installed apps back. The job builds with the tag's version, since the tag is the nightly's commit from before the release PR bumped `version.json`, and stops when a signing secret is missing. Pull request and local builds stay unsigned and never update themselves. Nightlies ship no desktop build.

On the release PR's merge a failed desktop job leaves the Release run green, so Railway still deploys that push ([deploy-railway.md](deploy-railway.md#production)). After each stable release, open its run under **Actions → Release** and look for an error annotation and a line in the run's summary; after a failure the release may not be latest until a rerun of the job passes.

The home page's download button links to `releases/latest/download/macos-arm64-Soonlane.dmg` (`MAC_DOWNLOAD_URL` in `apps/landing`), the name Electrobun gives the stable build's disk image; check it after an Electrobun update. To attach the app to a stable release published while desktop releases were off, run the Release workflow on `main` with the `stable` channel: the stable job finds the release already published, and the desktop job builds, attaches and marks it latest as above.

## Mobile

Both phone apps ship from **Actions → Mobile → Run workflow** (`.github/workflows/mobile.yml`), on the branch to ship, normally `main`, with **platform** set to `ios` for TestFlight or `android` for Google Play's internal testing track. One run builds and uploads one app, and the workflow never runs on its own. The job runs `eas build` with the `production` profile of `apps/mobile/eas.json` (the production API and cookie prefix, plus the variables of EAS's `production` environment such as the PostHog key) and `--auto-submit`, so EAS uploads the finished build with the `production` submit profile; the job waits for both and fails when either does. A build canceled on expo.dev is the exception: eas-cli 27.7.2 then exits without an error, so the run shows green although nothing was uploaded.

Android test builds run by hand: `bunx eas-cli@27.7.2 build --platform android --profile <development|preview>` makes an APK. The Android app signs in only where the app host's `assetlinks.json` (`app.soonlane.com`, `app.staging.soonlane.com`) lists its signing key ([deploy-railway.md](deploy-railway.md#web-app)).

1. The iOS job needs the `EXPO_TOKEN` and `ASC_API_KEY_P8` repository secrets, the EAS project id in `apps/mobile/app.json` (`extra.eas.projectId`), the App Store Connect app id, Apple team id and API key id and issuer in `submit.production.ios` of `eas.json`, and the distribution certificate and provisioning profile stored on EAS (`eas credentials:configure-build -p ios -e production`). `ASC_API_KEY_P8` holds the `.p8` file of an App Store Connect team key with the Admin role: the job writes it to `apps/mobile/asc-api-key.p8` (ignored by git), where the submit profile reads it, and stops when the secret is missing.
2. The Android job needs `EXPO_TOKEN`, the `PLAY_SERVICE_ACCOUNT_JSON` repository secret, the upload keystore stored on EAS and a Play Console app that already has one release ([Android on Google Play](#android-on-google-play)). `PLAY_SERVICE_ACCOUNT_JSON` holds the JSON key of a Google Cloud service account that may release Soonlane to testing tracks. The job writes it to `apps/mobile/play-service-account.json` (ignored by git), where `submit.production.android` reads it, and stops before the build starts when the secret is missing or is not a service account key. The submit profile sends each build to the `internal` track as a completed release, so testers get it once Play has processed it.
3. The version users see is `version.json`'s, read by `apps/mobile/app.config.ts` and shown in Settings. The iOS build number and the Android version code come from EAS's remote counters, which every production build raises, so nothing is bumped by hand. Builds between two stable releases share the last stable version with higher build numbers.
4. Once Apple releases `X.Y.Z` on the App Store, it takes no more builds of that version; the next upload waits for the next stable release. Google Play has no such rule: only the version code must grow.
5. Release notes follow the `mobile` scope: phone changes a user notices are `feat(mobile)` and `fix(mobile)` commits, so they reach the nightly notes and `CHANGELOG.md` like any product scope. TestFlight's "What to Test" and the App Store's "What's New" repeat the `mobile` entries released since the previous upload. The workflow sends Play no release notes; add them in Play Console when a release needs them.

### Android on Google Play

The first upload goes through Play Console by hand, so Play app signing and the first release are set up where Igor sees them; every later upload goes through the workflow. Expo's [Android submit guide](https://docs.expo.dev/submit/android/) says EAS Submit can create the first internal release too, but nobody has tried that here. The steps marked Igor need his Google, Expo or Railway accounts. The answers Play Console asks for are in [google-play.md](google-play.md).

1. **Create the app (Igor, Play Console).** Home → Create app: name `Soonlane`, default language English (United States), App, Free, then accept the declarations. The first upload in step 4 fixes the package name `com.mnigos.soonlane`, which can never change.
2. **Declarations and listing (Igor, Play Console).** Fill in Policy and programs → App content and Grow users → Store presence → Main store listing from [google-play.md](google-play.md). App access needs the review account set on production first, as the Review account section of [deploy-railway.md](deploy-railway.md) says once https://github.com/Mnigos/soonlane/pull/265 (SOON-249) adds it.
3. **First build (Igor, terminal).** From `apps/mobile`, run `bunx eas-cli@27.7.2 build --platform android --profile production`, without `--auto-submit`. It is a paid build. EAS signs it with the Android keystore it stores for the project, which becomes Play's upload key. Download the `.aab` from the build's page on expo.dev.
4. **First release (Igor, Play Console).** Test and release → Testing → Internal testing. On Testers, create an email list with the testers' Google accounts and save it. Then Create new release: keep the Google-generated app signing key, upload the `.aab`, add release notes, save, and roll the release out to internal testing. Send testers the "Join on the web" link from Testers.
5. **Signing keys for sign-in (Igor, Play Console, EAS and Railway).** Play re-signs every build it delivers, so a phone that installs from Play holds the app signing key, not the EAS key. In Play Console → Test and release → App integrity → Play app signing, copy the SHA-256 of the app signing key certificate and of the upload key certificate. The upload key is the EAS key: `bunx eas-cli@27.7.2 credentials -p android`, profile `production`, prints the same SHA-256. On Railway, set `ANDROID_CERT_FINGERPRINTS` on the `web` service to `<app signing SHA-256>,<EAS SHA-256>` in `production` and to `<EAS SHA-256>` in `staging`, redeploy both, and check them as [deploy-railway.md](deploy-railway.md#web-app) says. Until then a Play install cannot finish signing in, because Android opens the sign-in callback in Chrome instead of the app; a phone that installed before the change needs the app reinstalled.
6. **Service account (Igor, Google Cloud).** In the Google Cloud console, pick or create a project, enable the Google Play Android Developer API, then IAM and admin → Service accounts → Create service account, with no project roles. On the account, Keys → Add key → Create new key → JSON downloads the key file.
7. **Play access for the service account (Igor, Play Console).** Users and permissions → Invite new users with the service account's email address. Under App permissions add Soonlane with "Release apps to testing tracks", then send the invitation. Google can take up to a day to apply new permissions; until then EAS Submit answers with a permission error.
8. **Repository secret (Igor, GitHub).** `gh secret set PLAY_SERVICE_ACCOUNT_JSON --repo Mnigos/soonlane < <key file>`, then delete the downloaded key file.
9. **Later uploads.** Actions → Mobile → Run workflow on `main` with platform `android`. If Play refuses the release with "Only releases with status draft may be created on draft app", the app is still a draft in Play Console: finish the setup tasks on its Dashboard and roll out the release from step 4 there.

A personal developer account reaches production only after a closed test with at least 12 testers who stay opted in for 14 days; that test is SOON-251.

## Version in the app

The build reads `version.json` and the commit: `RAILWAY_GIT_COMMIT_SHA` on Railway's GitHub deploys, `commit.env` on staging deploys, `dev` locally. `system.health` returns `{ version, commit }`, and the sidebar footer shows `vX.Y.Z · <short sha>` with a link to that version's section on `/changelog` (GitHub Releases for prerelease versions).

`/changelog` and its feed `/changelog/rss.xml` are prerendered from `CHANGELOG.md` when `apps/landing` builds; a line outside the format below fails the build. Nightlies are listed only on GitHub Releases.

## Changelog format

```md
## [0.2.0](https://github.com/Mnigos/soonlane/releases/tag/v0.2.0) - 2026-12-01

One or more short paragraphs for users. Each line is a paragraph.

### Tasks

- One change per bullet, in the product's words. [Links](https://example.com) are allowed.

### Features › tasks

- git-cliff's entry ([abc1234](https://github.com/Mnigos/soonlane/commit/…))
```

- The summary is optional: paragraph lines, then `### <feature area>` headings, each with `- ` entries. A paragraph line may not start like another markdown block (such as `#`, `-`, `*`, `>` or `1.`). Inline links must be `https`; other markdown stays literal text.
- A heading with `›` is git-cliff's list. Everything after the first one belongs to the list, so the summary always goes above it, under the release heading.
- `/changelog` shows the summary first and folds the list into a collapsed "All changes". A section without a summary shows the list as it is.
- The summary is written in the release PR, in the product's words (`PRODUCT.md`, `UBIQUITOUS_LANGUAGE.md`), leaving out internal work. GitHub Release notes carry the whole section.
- `--prepend` removes `cliff.toml`'s `header` from the file before it writes the new section, so the header in `CHANGELOG.md` must match it exactly.
