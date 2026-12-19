import type {
	Breadcrumb,
	BrowserOptions,
	ErrorEvent,
} from '@sentry/tanstackstart-react'
import {
	isHandOffReport,
	REPORT_DATA_COLLECTION,
	redactReportBreadcrumb,
	redactReportEvent,
} from '@soonlane/analytics'

/** The browser's PostHog requests go through the API's `/ingest` proxy; Sentry would keep each as a breadcrumb. */
function isPostHogRequest({ category, data }: Breadcrumb) {
	return (
		(category === 'fetch' || category === 'xhr') &&
		String(data?.url).includes('/ingest/')
	)
}

/**
 * What the browser and the web server both pass to `Sentry.init`. Errors only: no `tracesSampleRate`, which would
 * turn spans on even at 0, and no trace headers on any request. `beforeSend` drops an event from a sign-in hand-off
 * page, keeps only the request's method and redacted URL, redacts the URLs in messages and stack frames, and replaces email addresses in messages with `[email]`. The SDK leaves the message of the app's own fetch errors as it is,
 * so PostHog and the screens see what they saw without it. The release is the 7-character commit the source map upload uses.
 */
export const ERROR_REPORTING_OPTIONS = {
	release: import.meta.env.APP_COMMIT,
	environment: import.meta.env.APP_ENVIRONMENT,
	tracePropagationTargets: [],
	dataCollection: REPORT_DATA_COLLECTION,
	enhanceFetchErrorMessages: 'report-only',
	beforeSend: (event: ErrorEvent) =>
		isHandOffReport(event) ? null : redactReportEvent(event),
	beforeBreadcrumb: (breadcrumb: Breadcrumb) =>
		isPostHogRequest(breadcrumb) ? null : redactReportBreadcrumb(breadcrumb),
} satisfies BrowserOptions
