import type { DatePickerChoice } from '@soonlane/analytics'
import type { EditTaskInput, Task } from '@soonlane/contracts'
import type { CalendarDate, TaskPriority } from '@soonlane/domain'
import { getHostPorts } from '../../../host-ports.client'
import { getMenuEdit } from '../helpers/task-edit.helper'
import { useUpdateTask } from './use-update-task'

/** The date and priority changes of a task's "…" menu: each saves at once and does nothing when it matches the task. */
export function useTaskMenuEdits(task: Task, today: CalendarDate) {
	const { capture } = getHostPorts()
	const { updateTask, saveTask } = useUpdateTask(today)

	/** Awaits the save itself, since the row, and `mutate`'s callbacks with it, can go once the task moves to another day. */
	async function reschedule(edit: EditTaskInput) {
		try {
			await saveTask(edit)
		} catch {
			return
		}
		capture('tasks_rescheduled', { count: 1, source: 'menu' })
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

		if (!edit) return
		if (task.dueDate && dueDate) void reschedule(edit)
		else updateTask(edit)
	}

	function changePriority(priority: TaskPriority) {
		const edit = getMenuEdit(task, today, { priority })

		if (!edit) return

		capture('priority_set', { priority })
		updateTask(edit)
	}

	return { changeDate, changePriority }
}
