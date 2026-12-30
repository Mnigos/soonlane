import type { DatePickerChoice } from '@soonlane/analytics'
import type { Task } from '@soonlane/contracts'
import type { CalendarDate, TaskPriority } from '@soonlane/domain'
import { useRef } from 'react'
import { getHostPorts } from '../../../host-ports.client'
import { getMenuEdit } from '../helpers/task-edit.helper'
import { useUpdateTask } from './use-update-task'

type TaskEditInput = Parameters<ReturnType<typeof useUpdateTask>['saveTask']>[0]

/** A save's Do first value; the object itself tells one save from a later one with the same value. */
interface SubmittedDoFirst {
	value: boolean
}

/**
 * The date, priority and Do first changes of a task's "…" menu and row shortcuts: each saves at once and does nothing when
 * it matches the task. An optimistic change reaches `task` a render late, so Do first compares with the last value
 * submitted until that save settles; two quick toggles then end where they started.
 */
export function useTaskMenuEdits(task: Task, today: CalendarDate) {
	const { capture } = getHostPorts()
	const { updateTask, saveTask } = useUpdateTask(today)
	const submittedDoFirstRef = useRef<SubmittedDoFirst>(undefined)

	function getCurrentDoFirst() {
		return submittedDoFirstRef.current?.value ?? task.doFirst
	}

	/** Awaits the save itself: `mutate`'s own callbacks run only for the latest edit, so another edit would leave the value behind. */
	async function saveDoFirst(edit: TaskEditInput, value: boolean) {
		const submitted = { value }
		submittedDoFirstRef.current = submitted

		try {
			await saveTask(edit)
		} catch {
			// useUpdateTask has already rolled back and shown the toast.
		}

		if (submittedDoFirstRef.current === submitted)
			submittedDoFirstRef.current = undefined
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

		// Removing the date also removes Do first.
		if (dueDate === undefined) void saveDoFirst(edit, false)
		else updateTask(edit)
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

		if (edit) void saveDoFirst(edit, doFirst)
	}

	function toggleDoFirst() {
		changeDoFirst(!getCurrentDoFirst())
	}

	return { changeDate, changePriority, changeDoFirst, toggleDoFirst }
}
