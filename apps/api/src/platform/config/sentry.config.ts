import {
	type Breadcrumb,
	type ErrorEvent,
	type EventHint,
	init,
	onUnhandledRejectionIntegration,
	type StackFrame,
} from '@sentry/bun'
import {
	REPORT_DATA_COLLECTION,
	redactReportBreadcrumb,
	redactReportEvent,
} from '@soonlane/analytics'

/** The release is the 7-character commit, the value the source map upload uses. */
const RELEASE_LENGTH = 7
/** posthog-node's batches, the person deletion and the `/ingest` proxy; Sentry would keep each as a breadcrumb. */
const POSTHOG_HOST = /(?:^|\.)posthog\.com$/u
/** Read as `AppConfig` reads them, an empty value meaning unset; `bun build` inlines the bundled `APP_COMMIT` (`app.config.ts`). */
const dsn = process.env.SENTRY_DSN
const environment = process.env.APP_ENV
const commit = process.env.RAILWAY_GIT_COMMIT_SHA || process.env.APP_COMMIT

/** The messages of an error and of each cause it links, which the SDK reports as exceptions of their own. */
function toChainMessages(
	error: unknown,
	seen: ReadonlySet<unknown> = new Set()
): string[] {
	if (!(error instanceof Error) || seen.has(error)) return []

	return [
		error.message,
		...toChainMessages(error.cause, new Set([...seen, error])),
	]
}

/**
 * A frame the SDK parsed out of a message: it reads every line of `error.stack` that holds `at ` as a frame, and a
 * driver's multi-line message (`params: Lunch at …`) has such lines, whose text becomes the frame's file name.
 */
function isFromMessage(frame: StackFrame, messages: readonly string[]) {
	return [frame.filename, frame.abs_path].some(
		path => path && messages.some(message => message.includes(path))
	)
}

/**
 * An API event's exceptions keep their type and frames but not their message, as `toSafeError` keeps them for
 * `Analytics.captureException`: what the SDK captures itself (an uncaught exception, a throw in a `Bun.serve` route)
 * can be a database driver's error, whose message carries the query's parameters (session tokens, sign-in codes),
 * and the frames it parsed out of such a message go too.
 */
function withoutMessages(event: ErrorEvent, hint: EventHint): ErrorEvent {
	const messages = toChainMessages(hint.originalException)

	return {
		...event,
		message: undefined,
		...(event.exception && {
			exception: {
				...event.exception,
				values: event.exception.values?.map(value => ({
					...value,
					value: value.type,
					...(value.stacktrace && {
						stacktrace: {
							...value.stacktrace,
							frames: value.stacktrace.frames?.filter(
								frame => !isFromMessage(frame, messages)
							),
						},
					}),
				})),
			},
		}),
	}
}

function isPostHogRequest({ category, data }: Breadcrumb) {
	const host =
		typeof data?.url === 'string' ? URL.parse(data.url)?.hostname : undefined

	return (
		(category === 'fetch' || category === 'http') &&
		host !== undefined &&
		POSTHOG_HOST.test(host)
	)
}

/**
 * Starts Sentry with `SENTRY_DSN` when `main.ts` imports this module first, before `Bun.serve` exists: the SDK
 * instruments `Bun.serve` when it starts, and the runtime builds the server inside a layer. Without the DSN, `APP_ENV`
 * or a commit the SDK stays off and sends nothing. Errors only: no `tracesSampleRate`, which would turn spans on even
 * at 0, and no trace headers on any outgoing request. An unhandled rejection still ends the process with code 1, as
 * without the SDK, once its event is sent; the SDK's default only logs it. The SDK's fixed ignore list skips a
 * rejection named `AbortError` or `AI_NoOutputGeneratedError`: that one is neither sent nor fatal.
 */
if (dsn && environment && commit)
	init({
		dsn,
		environment,
		release: commit.slice(0, RELEASE_LENGTH),
		tracePropagationTargets: [],
		dataCollection: REPORT_DATA_COLLECTION,
		integrations: defaults =>
			defaults
				// It drops an event whose message and frames match the previous one, so a second user's failure would go unreported.
				.filter(integration => integration.name !== 'Dedupe')
				.map(integration =>
					integration.name === 'OnUnhandledRejection'
						? onUnhandledRejectionIntegration({ mode: 'strict' })
						: integration
				),
		beforeSend: (event: ErrorEvent, hint: EventHint) =>
			redactReportEvent(withoutMessages(event, hint)),
		beforeBreadcrumb: (breadcrumb: Breadcrumb) =>
			isPostHogRequest(breadcrumb) ? null : redactReportBreadcrumb(breadcrumb),
	})
