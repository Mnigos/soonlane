import { OAUTH_REFRESH_REFUSED } from '@soonlane/auth'
import type {
	LinearIssues,
	LinearIssueSearch,
	LinearStatus,
	Task,
} from '@soonlane/contracts'
import type { LinearConnectionId, TaskId, UserId } from '@soonlane/domain'
import { Clock, Context, Effect, Fiber, Layer, Semaphore } from 'effect'
import { Auth } from '@/modules/identity/application/auth.port'
import { requireTask } from '@/modules/tasks/application/tasks.service.helper'
import type { TaskNotFound } from '@/modules/tasks/domain/task.errors'
import { AppConfig } from '@/platform/config/app.config'
import type { DbError } from '@/platform/db/db.errors'
import { parseLinearIssueQuery } from '../domain/linear-issue-query.helper'
import {
	LinearConnectionLapsed,
	LinearIssueNotFound,
	LinearNotConfigured,
	LinearNotConnected,
	LinearPinLimitReached,
	LinearReadFailed,
	LinearStillConnected,
} from '../domain/linear.errors'
import {
	type LinearAccount,
	LinearAccountRepository,
} from '../infrastructure/linear-account.repository'
import { LinearPinRepository } from '../infrastructure/linear-pin.repository'
import { LinearApi, type LinearRead } from './linear-api.port'
import {
	type ConnectionRead,
	type ConnectionReads,
	findMatching,
	isConnected,
	readPinIds,
	toPinStatus,
} from './linear-read.helper'

export class LinearService extends Context.Service<
	LinearService,
	{
		/** Refreshes an access token first when it is about to expire; a grant Linear refuses reads as lapsed. */
		readonly status: (
			ownerId: UserId
		) => Effect.Effect<LinearStatus, LinearReadFailed | DbError>
		readonly searchIssues: (
			ownerId: UserId,
			query: string
		) => Effect.Effect<LinearIssueSearch, LinearReadFailed | DbError>
		readonly listIssues: (
			ownerId: UserId,
			id: TaskId
		) => Effect.Effect<LinearIssues, LinearReadFailed | DbError>
		/** Stores the issue as Linear reads it now, so the pin keeps reading and opening without a connection. */
		readonly pin: (
			ownerId: UserId,
			id: TaskId,
			issueId: string
		) => Effect.Effect<
			Task,
			| TaskNotFound
			| LinearNotConnected
			| LinearIssueNotFound
			| LinearPinLimitReached
			| LinearReadFailed
			| DbError
		>
		readonly unpin: (
			ownerId: UserId,
			id: TaskId,
			issueId: string
		) => Effect.Effect<Task, TaskNotFound | DbError>
		/** Fails, keeping the connection, when Linear did not confirm a revocation. */
		readonly disconnect: (
			ownerId: UserId,
			connectionId: LinearConnectionId
		) => Effect.Effect<
			void,
			LinearNotConfigured | LinearStillConnected | DbError
		>
	}
>()('soonlane/LinearService') {}

/** Linear's access tokens live 24 hours; refreshing this early leaves room for the request that needs one. */
const REFRESH_MARGIN_MS = 5 * 60 * 1000
const REFRESH_TIMEOUT = '15 seconds'

export const LinearServiceLive = Layer.effect(
	LinearService,
	Effect.gen(function* () {
		const { linear } = yield* AppConfig
		const repository = yield* LinearAccountRepository
		const linearApi = yield* LinearApi
		const auth = yield* Auth
		const pins = yield* LinearPinRepository
		// Linear rotates the refresh token on every use, so a refresh racing another, or a Disconnect revoking the pair mid-refresh, would lose the connection or leave a grant behind; one permit per process covers both at a refresh per connection a day.
		const linearPermit = yield* Semaphore.make(1)

		const readToken = (stored: string) =>
			Effect.tryPromise({
				try: async () => await auth.readStoredToken(stored),
				catch: () => new LinearConnectionLapsed(),
			})

		/** The row's stored access token while it has more than the margin left. */
		const freshToken = Effect.fn('LinearService.freshToken')(function* (
			linked: LinearAccount
		) {
			const now = yield* Clock.currentTimeMillis
			const expiresAt = linked.accessTokenExpiresAt?.getTime() ?? 0

			return expiresAt - now > REFRESH_MARGIN_MS
				? (linked.accessToken ?? undefined)
				: undefined
		})

		/** Lapsed only when Linear refused the refresh token or this server cannot decrypt it, which Better Auth would report like an outage; any other failure reads failed. Under the permit, held until Better Auth's refresh settles, so the next refresh or Disconnect reads the pair it wrote; the row is read again first, since one queued ahead may have refreshed or removed it. */
		const refresh = Effect.fn('LinearService.refresh')(function* (
			stale: LinearAccount
		) {
			const linked = yield* repository.find(stale)

			if (!linked) return yield* new LinearConnectionLapsed()

			const stored = yield* freshToken(linked)

			if (stored) return yield* readToken(stored)
			if (linked.refreshToken === null)
				return yield* new LinearConnectionLapsed()

			yield* readToken(linked.refreshToken)

			return yield* Effect.tryPromise({
				try: async () =>
					await auth.refreshStoredToken(linked.ownerId, linked.id),
				catch: error => (error instanceof Error ? error.message : typeof error),
			}).pipe(
				Effect.tapError(code =>
					Effect.logWarning('Linear refresh failed', code)
				),
				Effect.mapError(code =>
					code === OAUTH_REFRESH_REFUSED
						? new LinearConnectionLapsed()
						: new LinearReadFailed()
				)
			)
		}, Semaphore.withPermit(linearPermit))

		/** A live access token for the connection; a fresh token needs no permit, and a caller waits for a refresh at most the timeout, reading failed until a later call. */
		const readAccessToken = Effect.fn('LinearService.readAccessToken')(
			function* (linked: LinearAccount) {
				const stored = yield* freshToken(linked)

				if (stored) return yield* readToken(stored)

				const refreshing = yield* Effect.forkDetach(refresh(linked))

				return yield* Fiber.join(refreshing).pipe(
					Effect.timeoutOrElse({
						duration: REFRESH_TIMEOUT,
						orElse: () =>
							Effect.logWarning('Linear refresh still running').pipe(
								Effect.andThen(Effect.fail(new LinearReadFailed()))
							),
					})
				)
			}
		)

		/** A read failure is this connection's alone: Linear logged its reason, and the other connections still answer. */
		const readThrough = <T>(
			linked: LinearAccount,
			read: (accessToken: string) => LinearRead<T>
		): Effect.Effect<ConnectionRead<T>, DbError> =>
			readAccessToken(linked).pipe(
				Effect.flatMap(read),
				Effect.map(answer => ({ state: 'connected' as const, linked, answer })),
				Effect.catchTags({
					LinearConnectionLapsed: () =>
						Effect.succeed({ state: 'lapsed' as const, linked }),
					LinearReadFailed: () =>
						Effect.succeed({ state: 'failed' as const, linked }),
				})
			)

		/** Runs a read through each of the owner's connections at once. */
		const readEach = <T>(
			ownerId: UserId,
			read: (accessToken: string) => LinearRead<T>
		): Effect.Effect<ConnectionReads<T>, DbError> =>
			Effect.gen(function* () {
				if (!linear) return { state: 'notConfigured' } as const

				const accounts = yield* repository.list(ownerId)

				if (accounts.length === 0) return { state: 'notConnected' } as const

				const reads = yield* Effect.forEach(
					accounts,
					linked => readThrough(linked, read),
					{ concurrency: 'unbounded' }
				)

				return { state: 'read' as const, reads }
			})

		/** Keeps each name it reads, so a connection that lapses or fails later still shows one; lists every connection however its read went. */
		const status = Effect.fn('LinearService.status')(function* (
			ownerId: UserId
		) {
			const read = yield* readEach(ownerId, linearApi.readWorkspaceName)

			if (read.state !== 'read') return read

			yield* Effect.forEach(
				read.reads
					.filter(isConnected)
					.filter(({ linked, answer }) => linked.workspace !== answer),
				({ linked, answer }) =>
					repository.rename({ ...linked, workspace: answer }),
				{ discard: true }
			)

			return {
				state: 'connected' as const,
				connections: read.reads.map(connection => ({
					id: connection.linked.id,
					workspace: isConnected(connection)
						? connection.answer
						: connection.linked.workspace,
					state: connection.state,
				})),
			}
		})

		/** Fails only when every connection failed; with every one lapsed, it names the first to reconnect, and otherwise lists the lapsed ones beside what the rest answered. */
		const searchIssues = Effect.fn('LinearService.searchIssues')(function* (
			ownerId: UserId,
			query: string
		) {
			const parsed = parseLinearIssueQuery(query)
			const read = yield* readEach(ownerId, accessToken =>
				findMatching(linearApi, accessToken, parsed)
			)

			if (read.state !== 'read') return read

			const connected = read.reads.filter(isConnected)
			const lapsed = read.reads.filter(({ state }) => state === 'lapsed')
			const failed = read.reads.filter(({ state }) => state === 'failed')
			const [firstLapsed] = lapsed
			const named = read.reads.length > 1

			if (connected.length === 0 && lapsed.length === 0)
				return yield* new LinearReadFailed()
			if (connected.length === 0 && failed.length === 0 && firstLapsed)
				return {
					state: 'lapsed' as const,
					connectionId: firstLapsed.linked.id,
				}

			return {
				state: 'connected' as const,
				match: parsed.match,
				issues: connected.flatMap(({ linked, answer }) =>
					answer.map(issue => ({
						...issue,
						workspace: named ? linked.workspace : null,
					}))
				),
				lapsed: lapsed.map(({ linked }) => ({
					id: linked.id,
					workspace: linked.workspace,
				})),
				incomplete: failed.length > 0,
			}
		})

		/** Reads each connection's pins on the task in one request, and pins kept without a connection through every one; `toPinStatus` sorts the answers. */
		const listIssues = Effect.fn('LinearService.listIssues')(function* (
			ownerId: UserId,
			id: TaskId
		) {
			const pinned = yield* pins.list({ ownerId, id })

			if (!linear || pinned.length === 0) return { issues: [], reconnect: [] }

			const accounts = yield* repository.list(ownerId)
			const reads = yield* Effect.forEach(
				accounts.filter(linked => readPinIds(pinned, linked).length > 0),
				linked =>
					readThrough(linked, accessToken =>
						linearApi.listIssues(accessToken, readPinIds(pinned, linked))
					),
				{ concurrency: 'unbounded' }
			)
			const { found, ...pinStatus } = toPinStatus(pinned, accounts, reads)

			if (found.length > 0) yield* pins.connect({ ownerId, id, found })

			return pinStatus
		})

		/** An identifier may name issues in several workspaces; the first connection in link order that has it wins. */
		const pin = Effect.fn('LinearService.pin')(function* (
			ownerId: UserId,
			id: TaskId,
			issueId: string
		) {
			const read = yield* readEach(ownerId, accessToken =>
				linearApi.findIssue(accessToken, issueId)
			)
			const reads = read.state === 'read' ? read.reads : []
			const connected = reads.filter(isConnected)
			const found = connected.find(({ answer }) => answer !== undefined)

			if (!found?.answer) {
				if (reads.some(({ state }) => state === 'failed'))
					return yield* new LinearReadFailed()
				if (connected.length === 0) return yield* new LinearNotConnected()

				return yield* new LinearIssueNotFound()
			}

			const { state: _state, ...pinned } = found.answer
			const task = yield* requireTask(
				yield* pins.pin({
					ownerId,
					id,
					pin: { ...pinned, linearAccountId: found.linked.linearAccountId },
				})
			)

			if (
				!task.linearPins.some(
					({ issueId: pinnedId }) => pinnedId === pinned.issueId
				)
			)
				return yield* new LinearPinLimitReached()

			return task
		})

		const unpin = Effect.fn('LinearService.unpin')(function* (
			ownerId: UserId,
			id: TaskId,
			issueId: string
		) {
			return yield* requireTask(yield* pins.unpin({ ownerId, id, issueId }))
		})

		/** Uninterruptible once it holds the permit, so a dropped request cannot free it while revocations still run and a refresh writes a new pair behind them. */
		const disconnect = Effect.fn('LinearService.disconnect')(
			function* (ownerId: UserId, connectionId: LinearConnectionId) {
				if (!linear) return yield* new LinearNotConfigured()

				const linked = yield* repository.find({ id: connectionId, ownerId })

				if (!linked) return yield* Effect.void

				const revoked = yield* Effect.forEach(
					[
						[linked.accessToken, 'access_token'],
						[linked.refreshToken, 'refresh_token'],
					] as const,
					([stored, kind]) =>
						stored === null
							? Effect.succeed(true)
							: readToken(stored).pipe(
									Effect.flatMap(token => linearApi.revoke(token, kind)),
									// Nobody can revoke a token this server can no longer decrypt, so it must not keep the row.
									Effect.catchTag('LinearConnectionLapsed', () =>
										Effect.succeed(true)
									)
								),
					{ concurrency: 'unbounded' }
				)

				if (!revoked.every(Boolean)) return yield* new LinearStillConnected()

				return yield* repository.delete(linked).pipe(Effect.asVoid)
			},
			Effect.uninterruptible,
			Semaphore.withPermit(linearPermit)
		)

		return LinearService.of({
			status,
			searchIssues,
			listIssues,
			pin,
			unpin,
			disconnect,
		})
	})
)
