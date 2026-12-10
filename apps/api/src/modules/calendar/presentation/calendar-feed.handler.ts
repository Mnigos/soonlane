import { Cause, type Context, Effect } from 'effect'
import { Analytics } from '@/modules/analytics/application/analytics.port'
import type { AppServices } from '@/platform/app.runtime'
import {
	STAGING_FAILURE_HEADER,
	toStagingFailure,
} from '@/platform/staging/staging-failure.errors'
import { CalendarService } from '../application/calendar.service'
import { PRIVATE_HEADERS } from './calendar-feed.constants'

const FEED_PATH = /^\/calendar\/([^/]+)\.ics$/u

/** A `failure` (staging only) takes the feed's place, so the runbook sees the real failure path. */
const buildFeed = Effect.fn('CalendarFeed.serve')(function* (
	token: string,
	failure: Error | undefined
) {
	const calendarService = yield* CalendarService
	const analytics = yield* Analytics
	const feed = failure ? Effect.die(failure) : calendarService.buildFeed(token)

	return yield* feed.pipe(
		Effect.tapCause(cause => analytics.captureException(Cause.squash(cause)))
	)
})

function notFound() {
	return new Response(null, { status: 404, headers: PRIVATE_HEADERS })
}

/**
 * Serves `GET /calendar/<token>.ics`; every other method and path under
 * `/calendar/` gets the same empty 404, since it may hold a mistyped link.
 * Never logs or reports the request URL or the token. On staging, `STAGING_FAILURE_HEADER` fails the feed on purpose.
 */
export function createCalendarFeedHandler(
	services: Context.Context<AppServices>,
	isStaging = false
) {
	return async (request: Request) => {
		const token = FEED_PATH.exec(new URL(request.url).pathname)?.[1]

		if (!(token && (request.method === 'GET' || request.method === 'HEAD')))
			return notFound()

		try {
			const failure = isStaging
				? toStagingFailure(request.headers.get(STAGING_FAILURE_HEADER))
				: undefined
			const feed = await Effect.runPromiseWith(services)(
				buildFeed(token, failure)
			)

			if (feed === undefined) return notFound()

			return new Response(feed, {
				headers: {
					...PRIVATE_HEADERS,
					'Content-Type': 'text/calendar; charset=utf-8',
				},
			})
		} catch (error) {
			Effect.runSyncWith(services)(
				Effect.logError(
					'Calendar feed failed',
					error instanceof Error ? error.name : typeof error
				)
			)

			return new Response(null, { status: 503, headers: PRIVATE_HEADERS })
		}
	}
}
