import type { CalendarDate } from '../dates/calendar-date.schema'
import {
	TASK_DAY_ORDER,
	TASK_OVERDUE_ORDER,
	type TaskDayOrderKey,
} from './task-order.constants'
import type { TaskPriority } from './task.constants'

/** The fields open task lists sort by. */
interface OrderedTask {
	dueDate?: CalendarDate
	doFirst: boolean
	dueTime?: string
	priority: TaskPriority
	createdAt: Date
}

/** Sorts after every HH:MM due time, so untimed tasks come last like in the API's SQL. */
const UNTIMED = '24:00'
/** Sorts after every date, so tasks without one come last like the SQL's `asc` (nulls last). */
const UNDATED = '9999-12-31'

const DAY_ORDER_COMPARATORS: Record<
	TaskDayOrderKey,
	(a: OrderedTask, b: OrderedTask) => number
> = {
	dueDate: (a, b) => (a.dueDate ?? UNDATED).localeCompare(b.dueDate ?? UNDATED),
	doFirst: (a, b) => Number(b.doFirst) - Number(a.doFirst),
	dueTime: (a, b) => (a.dueTime ?? UNTIMED).localeCompare(b.dueTime ?? UNTIMED),
	priority: (a, b) => a.priority - b.priority,
	createdAt: (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
}

function compareBy(
	order: readonly TaskDayOrderKey[],
	a: OrderedTask,
	b: OrderedTask
) {
	return order.reduce(
		(result, key) => result || DAY_ORDER_COMPARATORS[key](a, b),
		0
	)
}

/** Sorts tasks in `TASK_DAY_ORDER`. */
export function compareInDayOrder(a: OrderedTask, b: OrderedTask) {
	return compareBy(TASK_DAY_ORDER, a, b)
}

/** Sorts tasks in `TASK_OVERDUE_ORDER`. */
export function compareInOverdueOrder(a: OrderedTask, b: OrderedTask) {
	return compareBy(TASK_OVERDUE_ORDER, a, b)
}
