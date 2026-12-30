import type { DatePickerChoice } from '@soonlane/analytics'
import type { Task } from '@soonlane/contracts'
import type { CalendarDate, TaskPriority } from '@soonlane/domain'
import { getHostPorts } from '../../../host-ports.client'
import { getMenuEdit } from '../helpers/task-edit.helper'
import { getSubmittedDoFirst, useUpdateTask } from './use-update-task'

/**
 * The date, priority and Do first changes of a task's "…" menu and row shortcuts: each saves at once and does nothing when
 * it matches the task. An optimistic change reaches `task` a render late, so Do first compares with the value any unsettled
 * save submitted, the edit card's included; two quick toggles then end where they started.
 */
export function useTaskMenuEdits(task: Task, today: CalendarDate) {
	const { capture } = getHostPorts()
	const { updateTask } = useUpdateTask(today)

	function getCurrentDoFirst() {
		return getSubmittedDoFirst(task.id) ?? task.doFirst
	}

	/** `undefined` removes the date with its time and repeat rule. */
	function changeDate(
		dueDate: CalendarDate | undefined,
		choice: DatePickerChoice
	) {
		capture('date_picker_used', {
			choice,
			hasTime: task.dueTime !== undefined,
		})
		const edit = getMenuEdit(task, today, { dueDate })

		if (edit) updateTask(edit)
	}

	function changePriority(priority: TaskPriority) {
		const edit = getMenuEdit(task, today, { priority })

		if (!edit) return

		capture('priority_set', { priority })
		updateTask(edit)
	}

	function changeDoFirst(doFirst: boolean) {
		const current = { ...task, doFirst: getCurrentDoFirst() }
		const edit = getMenuEdit(current, today, { doFirst })

		if (edit) updateTask(edit)
	}

	function toggleDoFirst() {
		changeDoFirst(!getCurrentDoFirst())
	}

	return { changeDate, changePriority, changeDoFirst, toggleDoFirst }
}
