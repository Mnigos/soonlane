import { init } from '@sentry/tanstackstart-react'
import { isHandOffPath } from '@soonlane/analytics'
import { StartClient } from '@tanstack/react-start/client'
import { StrictMode, startTransition } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { ERROR_REPORTING_OPTIONS } from './modules/analytics/presentation/error-reporting.constants'

// Sentry starts here, in the entry chunk and before hydration, so before `trackRouter` can load PostHog: started
// after PostHog wrapped `window.onerror` and before PostHog's remote config, it loses uncaught errors and rejections.
// Like PostHog it never starts on a sign-in hand-off page, whose URL carries one-time codes; it would send a session there.
if (import.meta.env.VITE_SENTRY_DSN && !isHandOffPath(location.pathname)) {
	// Sentry's global handlers raise the limit to 50 frames; PostHog groups the app's errors by their frames, so it keeps the browser's own depth.
	const { stackTraceLimit } = Error

	init({
		...ERROR_REPORTING_OPTIONS,
		dsn: import.meta.env.VITE_SENTRY_DSN,
		// The web server forwards envelopes from a path derived from the DSN, which blocklists cannot match (`server.ts`).
		tunnel: true,
		// It wraps timer and listener callbacks, which puts its own frame in the app's stacks; the global handlers still see their errors.
		integrations: defaults =>
			defaults.filter(integration => integration.name !== 'BrowserApiErrors'),
	})
	Error.stackTraceLimit = stackTraceLimit
}

startTransition(() => {
	hydrateRoot(
		document,
		<StrictMode>
			<StartClient />
		</StrictMode>
	)
})
