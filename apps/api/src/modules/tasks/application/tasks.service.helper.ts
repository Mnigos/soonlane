import type {
	GoalInput,
	Label,
	ListTasksInput,
	ListTasksOutput,
	EditTaskInput,
	Project,
	Task,
} from '@soonlane/contracts'
import {
	TASK_DO_FIRST_DUE_DATE_CHECK,
	TASK_DURATION_DUE_TIME_CHECK,
	TASK_PARENT_FOREIGN_KEY,
	TASK_PROJECT_FOREIGN_KEY,
} from '@soonlane/db'
import {
	type CalendarDate,
	compareInOverdueOrder,
	getEditedSchedule,
	getNextDueDate,
} from '@soonlane/domain'
import { Effect } from 'effect'
import { LabelNotFound } from '@/modules/labels/domain/label.errors'
import { ProjectNotFound } from '@/modules/projects/domain/project.errors'
import {
	type DbError,
	isCheckViolation,
	isForeignKeyViolation,
} from '@/platform/db/db.errors'
import {
	SubtaskProjectLocked,
	TaskDoFirstWithoutDate,
	TaskDurationWithoutTime,
	TaskNotFound,
} from '../domain/task.errors'

/** The client's today and the due date it showed; both absent from older clients. */
export interface CompletionDates {
	today?: CalendarDate
	dueDate?: CalendarDate
}

export interface RestoredOccurrence {
	dueDate?: CalendarDate
	progress?: number
	goal?: GoalInput
	doFirst?: boolean
}

/** From the date the client saw, so a stale list cannot advance the task twice; `undefined` for a task that does not repeat. */
export function getAdvance(
	{ dueDate: storedDueDate, repeat }: Task,
	{ today, dueDate }: CompletionDates
) {
	if (!repeat || storedDueDate === undefined) return undefined

	const from = dueDate ?? storedDueDate

	return { from, to: getNextDueDate(from, repeat, today) }
}

/**
 * The schedule columns an edit writes: none when it carries neither a due date nor a rule; `nextDueDate` from the date and rule it leaves.
 * Clearing the time clears the duration and clearing the date clears Do first in the same write; a duration on a task the edit leaves
 * without a time fails, and so does Do first on one it leaves without a date.
 */
export function getScheduleUpdate(
	current: Task,
	edit: EditTaskInput,
	today: CalendarDate | undefined
) {
	const { dueDate, dueTime, repeat } = getEditedSchedule(current, edit)

	if (edit.durationMinutes && dueTime === undefined)
		return Effect.fail(new TaskDurationWithoutTime())
	if (edit.doFirst && dueDate === undefined)
		return Effect.fail(new TaskDoFirstWithoutDate())

	const isRuleWritten = edit.dueDate !== undefined || edit.repeat !== undefined
	const dueTimeColumn = edit.dueDate === null ? null : edit.dueTime

	return Effect.succeed({
		dueDate: edit.dueDate === undefined ? undefined : (dueDate ?? null),
		dueTime: dueTimeColumn,
		durationMinutes: dueTimeColumn === null ? null : edit.durationMinutes,
		doFirst: edit.dueDate === null ? false : edit.doFirst,
		repeat: isRuleWritten ? (repeat ?? null) : undefined,
		nextDueDate: repeat && dueDate && getNextDueDate(dueDate, repeat, today),
	})
}

export function requireTask<T>(task: T | undefined) {
	return task ? Effect.succeed(task) : Effect.fail(new TaskNotFound())
}

export function requireLabel(label: Label | undefined) {
	return label ? Effect.succeed(label) : Effect.fail(new LabelNotFound())
}

export function requireProject(project: Project | undefined) {
	return project ? Effect.succeed(project) : Effect.fail(new ProjectNotFound())
}

/** A subtask keeps its parent's project, so an edit may only send the one it has. */
export function requireSubtaskProject(
	{ parent, project }: Task,
	{ projectId }: Pick<EditTaskInput, 'projectId'>
) {
	return parent &&
		projectId !== undefined &&
		projectId !== (project?.id ?? null)
		? Effect.fail(new SubtaskProjectLocked())
		: Effect.void
}

/** The project or the parent passed its check but was deleted before the write. */
export function failDeletedReference(error: DbError) {
	return Effect.fail(
		isForeignKeyViolation(error, TASK_PROJECT_FOREIGN_KEY)
			? new ProjectNotFound()
			: isForeignKeyViolation(error, TASK_PARENT_FOREIGN_KEY)
				? new TaskNotFound()
				: error
	)
}

/** The write left a duration without the due time it needs or Do first without a due date: another request cleared it after an edit's check, or an uncomplete sent Do first for a task without a date. */
export function failInvalidSchedule(error: DbError) {
	return Effect.fail(
		isCheckViolation(error, TASK_DURATION_DUE_TIME_CHECK)
			? new TaskDurationWithoutTime()
			: isCheckViolation(error, TASK_DO_FIRST_DUE_DATE_CHECK)
				? new TaskDoFirstWithoutDate()
				: error
	)
}

/** A view's open tasks: those without a due date (only those without a project, the Inbox, for an unfiltered view), then the rest split at the client's today, with Do first tasks leading all of Overdue. */
export function splitAtToday(
	tasks: Task[],
	{ today, labelId, projectId }: ListTasksInput
): ListTasksOutput {
	const isFiltered = labelId !== undefined || projectId !== undefined

	return {
		undated: tasks.filter(
			({ dueDate, project }) =>
				dueDate === undefined && (isFiltered || project === undefined)
		),
		overdue: tasks
			.filter(({ dueDate }) => dueDate !== undefined && dueDate < today)
			.toSorted(compareInOverdueOrder),
		scheduled: tasks.filter(
			({ dueDate }) => dueDate !== undefined && dueDate >= today
		),
	}
}
