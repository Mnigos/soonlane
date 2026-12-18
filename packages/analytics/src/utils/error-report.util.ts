import { isHandOffPath } from './hand-off-path.util'
import { withoutPrivateParams } from './private-route.util'

/** A calendar feed's token is the feed's only key; label and project names are user content (`privateRoutes` in the web app's PostHog options). */
const PRIVATE_ROUTES = [
	'/labels/$name',
	'/projects/$name',
	'/calendar/{$token}.ics',
].map(path => path.split('/'))
/** An absolute URL's scheme and host; the rest is the path. */
const ORIGIN = /^[a-z][\d+.a-z-]*:\/\/[^/]*/iu
/** A scheme-relative URL's host (`//api.example`); the string also reads as a path with a doubled slash. */
const SCHEME_RELATIVE_ORIGIN = /^\/\/[^/]*/u
/**
 * An origin's userinfo (`user:password@`), up to the authority's last `@`. It needs one character before the `@`, so a
 * frame path like `webpack://@scope/pkg/file.js` keeps its npm scope.
 */
const USERINFO = /^(?<scheme>[^/]*\/\/)[^/]+@/u
/** The router matches `//labels/Work` as the label route. */
const REPEATED_SLASHES = /\/{2,}/gu
/** Breadcrumb data that holds a URL: `fetch` and `xhr` crumbs' `url`, navigation crumbs' `from` and `to`. */
const URL_KEYS = new Set(['url', 'from', 'to'])
/**
 * A URL or a path inside a message, up to the next whitespace: a quote or a bracket may be part of a path
 * (`/projects/O'Reilly`), so a closing one is taken along and lost with the query rather than cut the path short. A path
 * starts the message or follows whitespace or an opening quote or bracket, so a URL's own path is not matched again.
 */
const EMBEDDED_URL =
	/[a-z][\d+.a-z-]*:\/\/\S+|(?<=^|[\s"'(<[{`])\/{1,2}[^\s/]\S*/giu
/** Resolves a request's path when it is not absolute; never part of a sent URL. */
const PATH_ORIGIN = 'http://path.invalid'
/** Query and fragment attributes some SDK versions add to a breadcrumb next to its URL. */
const QUERY_KEY = /(?:^|\.)(?:query|fragment)$/u
/**
 * Anything shaped like an email address, over-matching rather than missing one; a top-level domain of letters keeps a
 * package path's `pkg@1.2.3` out. Every part has a length bound, so a long input costs a fixed number of steps per
 * position.
 */
const EMAIL =
	/[\p{L}\p{N}._%+-]{1,64}@[\p{L}\p{N}-]{1,63}(?:\.[\p{L}\p{N}-]{1,63}){0,7}\.\p{L}{2,63}/gu
/** What an email address in report text becomes. */
const EMAIL_PLACEHOLDER = '[email]'
/** Console crumbs carry whatever was logged, arguments included; `sentry.event` crumbs repeat an earlier error's message. */
const DROPPED_BREADCRUMB_CATEGORIES = new Set(['console', 'sentry.event'])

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

/** The parts of a Sentry breadcrumb a report keeps or drops it by, and the part that can hold URLs. */
export interface ReportBreadcrumb {
	category?: string
	message?: string
	data?: Record<string, unknown>
}

/** An exception's message, and its frames' URL fields. */
export interface ReportException {
	value?: string
	stacktrace?: { frames?: ReportFrame[] }
}

/** A stack frame's URL fields; a frame from an inline script or a bare `onerror` carries the page's URL. */
export interface ReportFrame {
	filename?: string
	abs_path?: string
}

/** The parts of a Sentry event that can hold URLs outside breadcrumbs, and `extra`, where the SDK serializes a thrown non-error. */
export interface ReportEvent {
	message?: string
	request?: ReportRequest
	exception?: {
		values?: ReportException[]
	}
	extra?: Record<string, unknown>
}

/** Report text with every email address replaced by `[email]`; an address in a message can be a visitor's. */
function withoutEmails(text: string) {
	return text.replace(EMAIL, EMAIL_PLACEHOLDER)
}

/** A path with a private route's param replaced; a path no private route matches stays as written. */
function redactPath(path: string) {
	const collapsed = path.replace(REPEATED_SLASHES, '/')
	const redacted = withoutPrivateParams(PRIVATE_ROUTES, collapsed)

	return redacted === collapsed ? path : redacted
}

/**
 * A URL as error reports keep it: without its userinfo, query string and fragment, and with a private route's param
 * replaced by its name (`/labels/:name`, `/calendar/:token`), matched the way the router and PostHog's sanitizer match.
 * A string starting with `//` is redacted in both readings: as a scheme-relative URL (`//api.example/labels/Work`) and
 * as a path the router matches (`//labels/Work`). The host reading runs first: its param sits one segment after the
 * path reading's, so the path reading still matches afterwards, while the reverse order would replace the literal the
 * host reading matches. This holds because every private route is one literal and one param.
 */
export function redactReportUrl(url: string) {
	const [withoutQuery = ''] = url.split(/[?#]/u, 1)
	const origin =
		(ORIGIN.exec(withoutQuery) ??
			SCHEME_RELATIVE_ORIGIN.exec(withoutQuery))?.[0] ?? ''
	const host = origin.replace(USERINFO, '$<scheme>')
	const redacted = `${host}${redactPath(withoutQuery.slice(origin.length))}`

	return origin.startsWith('//') ? redactPath(redacted) : redacted
}

/**
 * Only the method and the redacted URL without email addresses: cookies, headers, the body, the query string and the
 * client address never leave the process.
 */
export function redactReportRequest(request: ReportRequest | undefined) {
	if (!request) return undefined

	const redacted: ReportRequest = { method: request.method }

	if (request.url !== undefined)
		redacted.url = withoutEmails(redactReportUrl(request.url))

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

/** Whether an event comes from a sign-in hand-off page, where PostHog never starts either; its URL carries one-time codes. */
export function isHandOffReport(event: ReportEvent) {
	const url = event.request?.url

	return (
		url !== undefined &&
		isHandOffPath(URL.parse(url, PATH_ORIGIN)?.pathname ?? '')
	)
}

/**
 * `beforeSend` for every Soonlane process: the request as `redactReportRequest` keeps it, every URL in an exception's
 * message and frames redacted, no email address in the event's or an exception's message, and no `extra`, where the SDK
 * puts a rejected object's fields (a response's body or headers). Soonlane sets no extra of its own. Frame paths keep
 * their `@`: a package path is no address.
 */
export function redactReportEvent<TEvent extends ReportEvent>(
	event: TEvent
): TEvent {
	return {
		...event,
		extra: undefined,
		...(event.message !== undefined && {
			message: withoutEmails(event.message),
		}),
		request: redactReportRequest(event.request),
		...(event.exception && {
			exception: {
				...event.exception,
				values: event.exception.values?.map(value => ({
					...value,
					...(value.value !== undefined && {
						value: withoutEmails(
							value.value.replace(EMBEDDED_URL, url => redactReportUrl(url))
						),
					}),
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

/**
 * `beforeBreadcrumb` for every Soonlane process: console and `sentry.event` crumbs are dropped, the URLs the rest hold
 * are redacted without their query and fragment attributes, and no email address stays in a crumb's message or its
 * data's top-level strings.
 */
export function redactReportBreadcrumb<TBreadcrumb extends ReportBreadcrumb>(
	breadcrumb: TBreadcrumb
): TBreadcrumb | null {
	if (
		breadcrumb.category !== undefined &&
		DROPPED_BREADCRUMB_CATEGORIES.has(breadcrumb.category)
	)
		return null

	const withMessage =
		breadcrumb.message === undefined
			? breadcrumb
			: { ...breadcrumb, message: withoutEmails(breadcrumb.message) }

	if (!breadcrumb.data) return withMessage

	const data = Object.entries(breadcrumb.data)
		.filter(([key]) => !QUERY_KEY.test(key))
		.map(([key, value]): [string, unknown] => [
			key,
			typeof value === 'string'
				? withoutEmails(URL_KEYS.has(key) ? redactReportUrl(value) : value)
				: value,
		])

	return { ...withMessage, data: Object.fromEntries(data) }
}
