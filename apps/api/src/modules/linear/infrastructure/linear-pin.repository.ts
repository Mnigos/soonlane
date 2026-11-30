import type { Task } from '@soonlane/contracts'
import type { TaskId, UserId } from '@soonlane/domain'
import { Context, Effect, Layer } from 'effect'
import {
	type ConnectedLinearPin,
	ownedTasks,
} from '@/modules/tasks/infrastructure/owned-tasks.query'
import type { DbError } from '@/platform/db/db.errors'
import { Db } from '@/platform/db/db.layer'

export interface PinnedIssue {
	ownerId: UserId
	id: TaskId
	pin: ConnectedLinearPin
}

/** A pin's issue and the `account_id` of the connection it was pinned through, `null` for one that predates connections per pin. */
export interface PinConnection {
	issueId: string
	linearAccountId: string | null
}

/** Pins kept without a connection, each with the connection Linear found it through. */
export interface FoundPins {
	ownerId: UserId
	id: TaskId
	found: Pick<ConnectedLinearPin, 'issueId' | 'linearAccountId'>[]
}

export interface UnpinnedIssue {
	ownerId: UserId
	id: TaskId
	issueId: string
}

/** Pins live on the owner's tasks, so both writes go through `ownedTasks` and return the task, `undefined` when the owner has no such task. */
export class LinearPinRepository extends Context.Service<
	LinearPinRepository,
	{
		/** The returned task lacks the pin when the task was already at the limit. */
		readonly pin: (
			pinned: PinnedIssue
		) => Effect.Effect<Task | undefined, DbError>
		readonly unpin: (
			unpinned: UnpinnedIssue
		) => Effect.Effect<Task | undefined, DbError>
		readonly list: (
			pinned: Pick<PinnedIssue, 'ownerId' | 'id'>
		) => Effect.Effect<PinConnection[], DbError>
		/** The pins it gave a connection; none for a task the owner lacks. */
		readonly connect: (
			found: FoundPins
		) => Effect.Effect<Pick<PinConnection, 'issueId'>[], DbError>
	}
>()('soonlane/LinearPinRepository') {}

export const LinearPinRepositoryLive = Layer.effect(
	LinearPinRepository,
	Effect.gen(function* () {
		const db = yield* Db

		return LinearPinRepository.of({
			pin: ({ ownerId, id, pin }) =>
				db.transaction('LinearPinRepository.pin', async transaction => {
					const tasks = ownedTasks(transaction, ownerId)

					await tasks.pinLinearIssue(id, pin)

					return await tasks.find(id)
				}),
			unpin: ({ ownerId, id, issueId }) =>
				db.run('LinearPinRepository.unpin', async database => {
					const tasks = ownedTasks(database, ownerId)

					await tasks.unpinLinearIssue(id, issueId)

					return await tasks.find(id)
				}),
			connect: ({ ownerId, id, found }) =>
				db.run(
					'LinearPinRepository.connect',
					async database =>
						await ownedTasks(database, ownerId).connectLinearPins(id, found)
				),
			list: ({ ownerId, id }) =>
				db.run(
					'LinearPinRepository.list',
					async database =>
						await ownedTasks(database, ownerId).listLinearPins(id)
				),
		})
	})
)
