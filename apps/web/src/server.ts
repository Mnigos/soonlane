import {
	handleTunnelRequestIfMatched,
	init,
	serveTunnelIntegration,
} from '@sentry/tanstackstart-react'
import handler, { createServerEntry } from '@tanstack/react-start/server-entry'
import { ERROR_REPORTING_OPTIONS } from './modules/analytics/presentation/error-reporting.constants'

const BROWSER_DSN = import.meta.env.VITE_SENTRY_DSN

// The web server reports to the API's project (`SENTRY_DSN`) and forwards envelopes for `VITE_SENTRY_DSN` and for
// `SENTRY_DSN`, which the SDK always allows and serves on a path of its own; any other DSN gets 403.
// Nitro's Bun preset serves through `Bun.serve`, which the SDK's tunnel interception (`node:http` only) never sees, so
// `fetch` below answers the tunnel ahead of Start's middleware. Without `SENTRY_DSN` the tunnel's path is a plain 404.
if (process.env.SENTRY_DSN)
	init({
		...ERROR_REPORTING_OPTIONS,
		dsn: process.env.SENTRY_DSN,
		integrations: [
			serveTunnelIntegration({
				allowedDsns: BROWSER_DSN ? [BROWSER_DSN] : [],
				intercept: false,
			}),
		],
	})

/** TanStack Start's handler, behind the browser's Sentry tunnel. */
export default createServerEntry({
	fetch: async (request, options) =>
		(await handleTunnelRequestIfMatched(request)) ??
		(await handler.fetch(request, options)),
})
