import { task } from '@soonlane/db'
import { and, eq, getColumns, isNotNull, isNull, sql } from 'drizzle-orm'
import type { Database } from '@/platform/db/db.layer'
import { ownedBy } from './owned-tasks.query'
import type { ProgressLog } from './task.repository.types'

/**
 * One statement on the row locked as `before`: concurrent logs never lose an increment and `logged` is what this log applied.
 * A repeating task that has left `seenDueDate` takes 0, so a retried or doubled log cannot fill its next occurrence.
 */
export async function updateProgress(
	database: Pick<Database, '$with' | 'select' | 'with'>,
	{ ownerId, id, amount, loggedAt, advance, seenDueDate }: ProgressLog
) {
	const before = database.$with('before').as(
		database
			.select({
				id: task.id,
				progress: task.goalProgress,
				dueDate: task.dueDate,
				doFirst: task.doFirst,
				repeatUnit: task.repeatUnit,
				completedAt: task.completedAt,
			})
			.from(task)
			.where(and(ownedBy(ownerId), eq(task.id, id), isNotNull(task.goalTarget)))
			.for('update')
	)
	// From `before`, not `task`: RETURNING reads `task` after the update, where an advanced due date would turn `logged` into 0.
	const applied =
		seenDueDate === undefined
			? amount
			: sql<number>`case when ${isNotNull(before.repeatUnit)} and ${before.dueDate} is distinct from ${seenDueDate} then 0 else ${amount} end`
	const progress = sql<number>`least(greatest(${before.progress} + ${applied}, 0), ${task.goalTarget})`
	// From `before` for the same reason: SET and RETURNING must agree, also when the next occurrence keeps the due date.
	const advances =
		advance &&
		sql`${progress} >= ${task.goalTarget} and ${before.dueDate} = ${advance.from} and ${isNotNull(before.repeatUnit)} and ${isNull(before.completedAt)}`
	const isClosed = sql<boolean>`${before.completedAt} is null and ${task.completedAt} is not null`
	const [row] = await database
		.with(before)
		.update(task)
		.set({
			goalProgress: advances
				? sql`case when ${advances} then 0 else ${progress} end`
				: progress,
			dueDate:
				advances &&
				sql`case when ${advances} then ${advance.to} else ${task.dueDate} end`,
			doFirst:
				advances &&
				sql`case when ${advances} then false else ${task.doFirst} end`,
			// Reaching the target completes a task that does not repeat; leaving it reopens, which is how Undo works.
			completedAt: sql`case
					when ${isNotNull(task.repeatUnit)} then ${task.completedAt}
					when ${progress} >= ${task.goalTarget} then coalesce(${task.completedAt}, ${loggedAt})
					when ${before.progress} >= ${task.goalTarget} then null
					else ${task.completedAt}
				end`,
		})
		.from(before)
		.where(and(ownedBy(ownerId), eq(task.id, id), eq(task.id, before.id)))
		.returning({
			...getColumns(task),
			logged: sql<number>`${progress} - ${before.progress}`,
			completed: advances
				? sql<boolean>`${advances} or (${isClosed})`
				: isClosed,
			previousDueDate: before.dueDate,
			previousProgress: before.progress,
			previousDoFirst: before.doFirst,
			previousCompletedAt: before.completedAt,
		})

	return row
}
