/** How open task lists sort, first key first: the API's SQL and the app's cached lists both walk it. */
export const TASK_DAY_ORDER = [
	'dueDate',
	'doFirst',
	'dueTime',
	'priority',
	'createdAt',
] as const

export type TaskDayOrderKey = (typeof TASK_DAY_ORDER)[number]

/** How Overdue sorts, first key first: Do first tasks lead the whole list, not only their own day. */
export const TASK_OVERDUE_ORDER = [
	'doFirst',
	'dueDate',
	'dueTime',
	'priority',
	'createdAt',
] as const satisfies readonly TaskDayOrderKey[]

/** How Completed lists sort, first key first. */
export const TASK_COMPLETED_ORDER = ['completedAt', 'createdAt'] as const

export type TaskCompletedOrderKey = (typeof TASK_COMPLETED_ORDER)[number]
