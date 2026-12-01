import { LINEAR_PROVIDER_ID } from '@soonlane/auth'
import { account } from '@soonlane/db'
import {
	type LinearConnectionId,
	linearConnectionIdSchema,
	type UserId,
} from '@soonlane/domain'
import { and, asc, eq } from 'drizzle-orm'
import { Context, Effect, Layer } from 'effect'
import type { DbError } from '@/platform/db/db.errors'
import { Db } from '@/platform/db/db.layer'

/**
 * A Linear connection, one per workspace: the row Better Auth wrote and refreshes, its tokens encrypted by Better Auth. `linearAccountId` is
 * Linear's id for the user in that workspace, which pins keep; `workspace` the name the API last read.
 */
export interface LinearAccount {
	id: LinearConnectionId
	ownerId: UserId
	linearAccountId: string
	workspace: string | null
	accessToken: string | null
	refreshToken: string | null
	accessTokenExpiresAt: Date | null
}

const columns = {
	id: account.id,
	ownerId: account.userId,
	linearAccountId: account.accountId,
	workspace: account.workspaceName,
	accessToken: account.accessToken,
	refreshToken: account.refreshToken,
	accessTokenExpiresAt: account.accessTokenExpiresAt,
}
const isLinear = eq(account.providerId, LINEAR_PROVIDER_ID)

/** A selected `linear` row, before its id is branded. */
type LinearAccountRow = Omit<LinearAccount, 'id'> &
	Pick<typeof account.$inferSelect, 'id'>

/** Better Auth's `account` holds every provider's rows, so its id is branded here, where a row is known to be a Linear connection. */
function toLinearAccount({ id, ...row }: LinearAccountRow): LinearAccount {
	return { ...row, id: linearConnectionIdSchema.parse(id) }
}

export class LinearAccountRepository extends Context.Service<
	LinearAccountRepository,
	{
		/** The owner's Linear connections in the order they were linked. */
		readonly list: (ownerId: UserId) => Effect.Effect<LinearAccount[], DbError>
		readonly find: (
			linked: Pick<LinearAccount, 'id' | 'ownerId'>
		) => Effect.Effect<LinearAccount | undefined, DbError>
		readonly rename: (
			renamed: Pick<LinearAccount, 'id' | 'ownerId' | 'workspace'>
		) => Effect.Effect<{ id: string } | undefined, DbError>
		readonly delete: (
			linked: Pick<LinearAccount, 'id' | 'ownerId'>
		) => Effect.Effect<{ id: string } | undefined, DbError>
	}
>()('soonlane/LinearAccountRepository') {}

export const LinearAccountRepositoryLive = Layer.effect(
	LinearAccountRepository,
	Effect.gen(function* () {
		const db = yield* Db

		return LinearAccountRepository.of({
			list: ownerId =>
				db.run('LinearAccountRepository.list', async database => {
					const rows = await database
						.select(columns)
						.from(account)
						.where(and(isLinear, eq(account.userId, ownerId)))
						.orderBy(asc(account.createdAt), asc(account.id))

					return rows.map(toLinearAccount)
				}),
			find: ({ id, ownerId }) =>
				db.run('LinearAccountRepository.find', async database => {
					const [row] = await database
						.select(columns)
						.from(account)
						.where(
							and(isLinear, eq(account.id, id), eq(account.userId, ownerId))
						)

					return row && toLinearAccount(row)
				}),
			rename: ({ id, ownerId, workspace }) =>
				db.run('LinearAccountRepository.rename', async database => {
					const [row] = await database
						.update(account)
						.set({ workspaceName: workspace })
						.where(
							and(isLinear, eq(account.id, id), eq(account.userId, ownerId))
						)
						.returning({ id: account.id })

					return row
				}),
			delete: ({ id, ownerId }) =>
				db.run('LinearAccountRepository.delete', async database => {
					const [row] = await database
						.delete(account)
						.where(
							and(isLinear, eq(account.id, id), eq(account.userId, ownerId))
						)
						.returning({ id: account.id })

					return row
				}),
		})
	})
)
