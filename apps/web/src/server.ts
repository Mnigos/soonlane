import {
	handleTunnelRequestIfMatched,
	init,
	isTunnelRequest,
	serveTunnelIntegration,
} from '@sentry/tanstackstart-react'
import handler, { createServerEntry } from '@tanstack/react-start/server-entry'
import { ERROR_REPORTING_OPTIONS } from './modules/analytics/presentation/error-reporting.constants'

const BROWSER_DSN = import.meta.env.VITE_SENTRY_DSN
/**
 * Headers the SDK's tunnel passes on to Rethrows: the visitor's address, which reports never keep, and the page they were
 * on, whose path and query are not redacted. `Origin` stays for Rethrows' allowed domains check.
 */
const VISITOR_HEADERS = [
	'cf-connecting-ip',
	'x-forwarded-for',
	'x-vercel-forwarded-for',
	'x-real-ip',
	'x-sentry-forwarded-for',
	'forwarded',
	'referer',
]

/** A tunnel request without `VISITOR_HEADERS`; built only for the tunnel, since a copy takes over the request's body. */
function withoutVisitorHeaders(request: Request) {
	const headers = new Headers(request.headers)

	for (const name of VISITOR_HEADERS) headers.delete(name)

	return new Request(request, { headers })
}

// The web server reports to the API's project (`SENTRY_DSN`) and forwards envelopes for `VITE_SENTRY_DSN` and for
// `SENTRY_DSN`, which the SDK always allows and serves on a path of its own; any other DSN gets 403.
// Nitro's Bun preset serves through `Bun.serve`, which the SDK's tunnel interception (`node:http` only) never sees, so
// `fetch` below answers the tunnel ahead of Start's middleware. Without `SENTRY_DSN` the tunnel's path is a plain 404.
if (process.env.SENTRY_DSN)
	init({
		...ERROR_REPORTING_OPTIONS,
		dsn: process.env.SENTRY_DSN,
		// `Dedupe` drops an error that matches the previous one, so a second visitor's failure would go unreported.
		integrations: defaults => [
			...defaults.filter(integration => integration.name !== 'Dedupe'),
			serveTunnelIntegration({
				allowedDsns: BROWSER_DSN ? [BROWSER_DSN] : [],
				intercept: false,
			}),
		],
	})

/** TanStack Start's handler, behind the browser's Sentry tunnel. */
export default createServerEntry({
	fetch: async (request, options) =>
		(isTunnelRequest(request)
			? await handleTunnelRequestIfMatched(withoutVisitorHeaders(request))
			: undefined) ?? (await handler.fetch(request, options)),
})
