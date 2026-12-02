import { withoutPrivateParams } from './private-route.util'

/** A calendar feed's token is the feed's only key; label and project names are user content (`privateRoutes` in the web app's PostHog options). */
const PRIVATE_ROUTES = [
	'/labels/$name',
	'/projects/$name',
	'/calendar/{$token}.ics',
].map(path => path.split('/'))
/** An absolute URL's scheme and host; the rest is the path. */
const ORIGIN = /^[a-z][\d+.a-z-]*:\/\/[^/]*/iu
/** The router matches `//labels/Work` as the label route. */
const REPEATED_SLASHES = /\/{2,}/gu
/** Breadcrumb data that holds a URL: `fetch` and `xhr` crumbs' `url`, navigation crumbs' `from` and `to`. */
const URL_KEYS = new Set(['url', 'from', 'to'])
/** Query and fragment attributes some SDK versions add to a breadcrumb next to its URL. */
const QUERY_KEY = /(?:^|\.)(?:query|fragment)$/u

/**
 * Sentry's `dataCollection` for every Soonlane process. Sentry 11 has no `sendDefaultPii`, and its defaults send
 * cookies, headers, bodies, query strings, stack frame variables and database query data, so each is turned off.
 */
export const REPORT_DATA_COLLECTION = {
	userInfo: false,
	cookies: false,
	httpHeaders: false,
	httpBodies: [],
	urlQueryParams: false,
	stackFrameVariables: false,
	databaseQueryData: false,
}

/** The parts of a Sentry event's request an error report keeps. */
export interface ReportRequest {
	method?: string
	url?: string
}

/** The part of a Sentry breadcrumb that can hold URLs. */
export interface ReportBreadcrumb {
	data?: Record<string, unknown>
}

/** A stack frame's URL fields; a frame from an inline script or a bare `onerror` carries the page's URL. */
export interface ReportFrame {
	filename?: string
	abs_path?: string
}

/** The parts of a Sentry event that can hold URLs outside breadcrumbs. */
export interface ReportEvent {
	request?: ReportRequest
	exception?: {
		values?: { stacktrace?: { frames?: ReportFrame[] } }[]
	}
}

/**
 * A URL as error reports keep it: without its query string and fragment, and with a private route's param
 * replaced by its name (`/labels/:name`, `/calendar/:token`), matched the way the router and PostHog's sanitizer match.
 */
export function redactReportUrl(url: string) {
	const [withoutQuery = ''] = url.split(/[?#]/u, 1)
	const origin = ORIGIN.exec(withoutQuery)?.[0] ?? ''
	const path = withoutQuery.slice(origin.length)
	const collapsed = path.replace(REPEATED_SLASHES, '/')
	const redacted = withoutPrivateParams(PRIVATE_ROUTES, collapsed)

	return `${origin}${redacted === collapsed ? path : redacted}`
}

/** Only the method and the redacted URL: cookies, headers, the body, the query string and the client address never leave the process. */
export function redactReportRequest(request: ReportRequest | undefined) {
	if (!request) return undefined

	const redacted: ReportRequest = { method: request.method }

	if (request.url !== undefined) redacted.url = redactReportUrl(request.url)

	return redacted
}

function redactReportFrame<TFrame extends ReportFrame>(frame: TFrame): TFrame {
	return {
		...frame,
		...(frame.filename !== undefined && {
			filename: redactReportUrl(frame.filename),
		}),
		...(frame.abs_path !== undefined && {
			abs_path: redactReportUrl(frame.abs_path),
		}),
	}
}

/** `beforeSend` for every Soonlane process: the request as `redactReportRequest` keeps it and every stack frame's URL redacted. */
export function redactReportEvent<TEvent extends ReportEvent>(
	event: TEvent
): TEvent {
	return {
		...event,
		request: redactReportRequest(event.request),
		...(event.exception && {
			exception: {
				...event.exception,
				values: event.exception.values?.map(value => ({
					...value,
					...(value.stacktrace && {
						stacktrace: {
							...value.stacktrace,
							frames: value.stacktrace.frames?.map(redactReportFrame),
						},
					}),
				})),
			},
		}),
	}
}

/** Redacts the URLs a breadcrumb's data holds and drops its query and fragment attributes. */
export function redactBreadcrumbUrls<TBreadcrumb extends ReportBreadcrumb>(
	breadcrumb: TBreadcrumb
): TBreadcrumb {
	if (!breadcrumb.data) return breadcrumb

	const data = Object.entries(breadcrumb.data)
		.filter(([key]) => !QUERY_KEY.test(key))
		.map(([key, value]): [string, unknown] => [
			key,
			URL_KEYS.has(key) && typeof value === 'string'
				? redactReportUrl(value)
				: value,
		])

	return { ...breadcrumb, data: Object.fromEntries(data) }
}
