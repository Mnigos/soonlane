import type { TaskId } from '@soonlane/domain'
import { pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { task } from './tasks.schema'

/**
 * A Linear issue pinned to a task: Linear's id, with the identifier, title and URL as they were at pinning, so it reads and opens without a connection.
 * `linearAccountId` is the `account_id` of the connection it was pinned through (the user's id in that Linear workspace), kept when the connection goes so a reconnect of the same workspace reads it again; `null` for a pin no connection held when pins got one.
 */
export const linearPin = pgTable(
	'linear_pin',
	{
		taskId: uuid('task_id')
			.notNull()
			.$type<TaskId>()
			.references(() => task.id, { onDelete: 'cascade' }),
		issueId: text('issue_id').notNull(),
		identifier: text('identifier').notNull(),
		title: text('title').notNull(),
		url: text('url').notNull(),
		linearAccountId: text('linear_account_id'),
		pinnedAt: timestamp('pinned_at', { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	table => [primaryKey({ columns: [table.taskId, table.issueId] })]
)
