import { toSnakeCaseKeys } from '@soonlane/analytics'
import type { UserId } from '@soonlane/domain'
import { Effect, Layer, Redacted, Schema } from 'effect'
import { PostHog } from 'posthog-node'
import { AppConfig } from '@/platform/config/app.config'
import { Analytics, AnalyticsConsent } from '../application/analytics.port'
import type { ServerEvents } from '../domain/analytics-event.types'
import { toErrorName } from '../domain/error-name.helper'
import { PersonDeletionFailed } from '../domain/person-deletion.errors'

const POSTHOG_HOST = 'https://eu.i.posthog.com'
/** Takes distinct ids, so no lookup of the person's uuid is needed; PostHog queues the deletion and answers 202. */
const PERSONS_DELETE_URL =
	'https://eu.posthog.com/api/projects/337571/persons/bulk_delete/'
const FLUSH_AT = 20
const FLUSH_INTERVAL_MS = 5000
const REQUEST_TIMEOUT_MS = 3000
const FETCH_RETRY_COUNT = 1
/** The request runs in the deletion sweep, so no user waits for it. */
const DELETE_TIMEOUT_MS = 10_000
/** Bounds the final flush; with the server's drain it has to fit in Railway's `drainingSeconds`. */
const SHUTDOWN_TIMEOUT_MS = 10_000
const decodeDeletionAnswer = Schema.decodeUnknownEffect(
	Schema.Struct({
		deletion_errors: Schema.optionalKey(Schema.Array(Schema.Unknown)),
	})
)

const disabledAnalytics = Analytics.of({
	capture: () => Effect.void,
	captureException: () => Effect.void,
	deletePerson: () => Effect.void,
})

/** The stack's frames, read after the message the stack starts with, since a message line can also begin with `at `; none when the message is not found. */
function toStackFrames(error: Error) {
	const stack = error.stack ?? ''
	const messageStart = stack.indexOf(error.message)

	if (messageStart === -1) return []

	return stack
		.slice(messageStart + error.message.length)
		.split('\n')
		.filter(line => line.trimStart().startsWith('at '))
}

/** Name and stack frames only: driver errors embed SQL parameters such as session tokens. */
function toSafeError(error: unknown) {
	const name = toErrorName(error)
	const safe = new Error(name)
	const frames = error instanceof Error ? toStackFrames(error) : []

	safe.name = name
	safe.stack = [name, ...frames].join('\n')

	return safe
}

function failWith(reason: string | number) {
	return new PersonDeletionFailed({ reason: String(reason) })
}

/** Fails with the HTTP status or a reason naming no detail: a fetch error's message can hold the Authorization header. */
function requestPersonDeletion(apiKey: Redacted.Redacted, userId: UserId) {
	return Effect.gen(function* () {
		const response = yield* Effect.tryPromise({
			try: async () => {
				const answer = await fetch(PERSONS_DELETE_URL, {
					method: 'POST',
					headers: {
						Authorization: `Bearer ${Redacted.value(apiKey)}`,
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({
						distinct_ids: [userId],
						delete_events: true,
						delete_recordings: true,
					}),
					signal: AbortSignal.timeout(DELETE_TIMEOUT_MS),
				})

				if (!answer.ok) await answer.body?.cancel()

				return answer
			},
			catch: error => failWith(toErrorName(error)),
		})

		if (!response.ok) return yield* Effect.fail(failWith(response.status))

		const json = yield* Effect.tryPromise({
			try: async () => await response.json(),
			catch: error => failWith(toErrorName(error)),
		})
		return yield* decodeDeletionAnswer(json).pipe(
			Effect.mapError(() => failWith('UnexpectedAnswer')),
			Effect.filterOrFail(
				answer => (answer.deletion_errors ?? []).length === 0,
				() => failWith('deletion_errors')
			),
			Effect.asVoid
		)
	})
}

/**
 * Queues events and sends them in batches every few seconds, so no request waits for them; a no-op without a key.
 * Releasing the layer (`runtime.dispose()` on SIGTERM) flushes the queue before the process exits. Exceptions need no consent.
 * Deleting a person also needs the personal API key; without it `deletePerson` fails, so the deletion stays queued.
 */
export const PostHogAnalyticsLive = Layer.effect(
	Analytics,
	Effect.gen(function* () {
		const { posthogKey, posthogPersonalApiKey, version, commit, environment } =
			yield* AppConfig

		if (!posthogKey) return disabledAnalytics

		const context = yield* Effect.context()
		const buildProperties = toSnakeCaseKeys({
			appVersion: version,
			commit,
			environment,
		})
		const client = yield* Effect.acquireRelease(
			Effect.sync(() => {
				const created = new PostHog(posthogKey, {
					host: POSTHOG_HOST,
					flushAt: FLUSH_AT,
					flushInterval: FLUSH_INTERVAL_MS,
					requestTimeout: REQUEST_TIMEOUT_MS,
					fetchRetryCount: FETCH_RETRY_COUNT,
				})

				// A failed batch surfaces only here; capture itself never throws.
				created.on('error', error =>
					Effect.runSyncWith(context)(
						Effect.logWarning('PostHog batch failed', toErrorName(error))
					)
				)

				return created
			}),
			created =>
				Effect.promise(
					async () => await created.shutdown(SHUTDOWN_TIMEOUT_MS)
				).pipe(Effect.andThen(Effect.logInfo('PostHog queue flushed')))
		)

		const capture = Effect.fn('Analytics.capture')(function* (
			userId: UserId,
			event: keyof ServerEvents,
			properties: ServerEvents[keyof ServerEvents]
		) {
			if (!(yield* AnalyticsConsent)) return

			client.capture({
				distinctId: userId,
				event,
				properties: { ...buildProperties, ...toSnakeCaseKeys(properties) },
			})
		})

		const captureException = Effect.fn('Analytics.captureException')(
			(error: unknown, userId?: UserId, details?: Record<string, string>) =>
				Effect.sync(() =>
					client.captureException(toSafeError(error), userId, {
						...buildProperties,
						...details,
					})
				)
		)

		const deletePerson = Effect.fn('Analytics.deletePerson')(function* (
			userId: UserId
		) {
			// PostHog holds the account's data, so the deletion stays owed until the key is set.
			if (!posthogPersonalApiKey)
				return yield* Effect.fail(failWith('MissingPersonalApiKey'))

			return yield* requestPersonDeletion(posthogPersonalApiKey, userId)
		})

		return Analytics.of({ capture, captureException, deletePerson })
	})
)
