import { isDefinedError } from '@orpc/client'
import {
	type GoalInput,
	type ListTasksOutput,
	type Task,
	editTaskInputSchema,
} from '@soonlane/contracts'
import { type CalendarDate, getEditedSchedule } from '@soonlane/domain'
import {
	notifyManager,
	useMutation,
	useQueryClient,
} from '@tanstack/react-query'
import type { z } from 'zod'
import { getHostPorts } from '../../../host-ports.client'
import { orpcQuery } from '../../../rpc-query.client'
import {
	announceCompletion,
	dismissCompletionToast,
	getUndoCallbacks,
} from '../helpers/task-completion.helper'
import { getListInput } from '../helpers/task-list-key.helper'
import {
	findTaskPlacement,
	placeTask,
	refreshTaskLists,
	withMovedTask,
} from '../helpers/task-list.helper'

type SaveTaskInput = z.input<typeof editTaskInputSchema>

/** A save's Do first value; the object itself tells one save from a later one with the same value. */
interface SubmittedDoFirst {
	value: boolean
}

/** The Do first value of each task's latest unsettled save, whichever card, menu or row made it. */
const submittedDoFirst = new Map<string, SubmittedDoFirst>()

/** The Do first value a task is being saved with, undefined once that save settles; an optimistic change reaches `task` a render late. */
export function getSubmittedDoFirst(id: string) {
	return submittedDoFirst.get(id)?.value
}

/**
 * Runs a save with its Do first value recorded until it settles, unless a later save has replaced the value.
 * The value is recorded before the save starts, since `onMutate` changes the lists only after an await.
 */
async function trackDoFirst<T>(edit: SaveTaskInput, save: () => Promise<T>) {
	// Removing the date also removes Do first.
	const value = edit.dueDate === null ? false : edit.doFirst

	if (value === undefined) return await save()

	const submitted = { value }
	submittedDoFirst.set(edit.id, submitted)

	try {
		return await save()
	} finally {
		if (submittedDoFirst.get(edit.id) === submitted)
			submittedDoFirst.delete(edit.id)
	}
}

/** Like the server: absent keeps the goal, null removes it, a new target clamps the progress. */
function getEditedGoal(
	current: Task['goal'],
	goal: GoalInput | null | undefined
): Task['goal'] {
	if (goal === undefined) return current
	if (goal === null) return undefined

	return {
		...goal,
		progress: Math.min(current?.progress ?? 0, goal.target),
	}
}

/**
 * Saves an edited task at once (optimistically), moving it to wherever its new date, labels and project belong.
 * A NOT_FOUND (the task or its new project was deleted) puts the task back and toasts the server's message.
 * A goal the progress already reaches completes the task with the "Task completed" toast and Undo, like a log.
 * Saves reach the server one at a time, in the order they were made, so the last of two quick changes wins; each still shows at once.
 * `saveTask` is the same save as a promise, for work that must follow it once the card has closed.
 */
export function useUpdateTask(today: CalendarDate) {
	const queryClient = useQueryClient()
	const { showToast } = getHostPorts()
	const listKey = orpcQuery.tasks.list.key()
	const uncomplete = useMutation(
		orpcQuery.tasks.uncomplete.mutationOptions(
			getUndoCallbacks(queryClient, today)
		)
	)

	const update = useMutation(
		orpcQuery.tasks.edit.mutationOptions({
			scope: { id: 'task-edit' },
			onMutate: async variables => {
				const edit = editTaskInputSchema.parse(variables)
				const { id, labelIds, projectId, goal, description } = edit

				// An Undo from an earlier completion would overwrite this edit's date.
				dismissCompletionToast(id)
				await queryClient.cancelQueries({ queryKey: listKey })
				const lists = queryClient.getQueriesData<ListTasksOutput>({
					queryKey: listKey,
				})
				const previous = lists.map(([key, list]) => ({
					key,
					placement: list && findTaskPlacement(list, id),
				}))
				const current = previous.find(item => item.placement)?.placement?.task

				if (!current) return { previous }

				const editedGoal = getEditedGoal(current.goal, goal)
				const isCompleted =
					editedGoal !== undefined && editedGoal.progress >= editedGoal.target
				const knownLabels =
					queryClient.getQueryData(orpcQuery.labels.list.queryKey())?.labels ??
					current.labels
				const knownProjects =
					queryClient.getQueryData(orpcQuery.projects.list.queryKey())
						?.projects ?? []
				const task = {
					...current,
					title: edit.title ?? current.title,
					description:
						description === undefined
							? current.description
							: description || undefined,
					priority: edit.priority ?? current.priority,
					...getEditedSchedule(current, edit),
					doFirst:
						edit.dueDate === null ? false : (edit.doFirst ?? current.doFirst),
					labels: labelIds
						? knownLabels.filter(label => labelIds.includes(label.id))
						: current.labels,
					project:
						projectId === undefined
							? current.project
							: knownProjects.find(project => project.id === projectId),
					goal: editedGoal,
				}

				// One render for every list (here and in the rollback), so a moved task never shows twice and its row can take focus there.
				notifyManager.batch(() => {
					for (const [key] of lists) {
						const input = getListInput(key)

						if (!input) continue

						queryClient.setQueryData<ListTasksOutput>(
							key,
							list =>
								list &&
								withMovedTask(
									list,
									id,
									isCompleted ? undefined : placeTask(task, input)
								)
						)
					}
				})

				return { previous }
			},
			// Restores only this task, so concurrent changes to the lists survive.
			onError: (error, { id }, context) => {
				notifyManager.batch(() => {
					for (const { key, placement } of context?.previous ?? [])
						queryClient.setQueryData<ListTasksOutput>(
							key,
							list => list && withMovedTask(list, id, placement)
						)
				})
				showToast(
					isDefinedError(error) && error.code === 'NOT_FOUND'
						? error.message
						: 'Could not save the task. Try again.'
				)
			},
			onSuccess: ({ task, completed }) => {
				if (!completed) return

				const { dueDate, progress, goal, doFirst } = completed

				announceCompletion({ ...task, dueDate }, today, 'goal', () =>
					uncomplete.mutate({
						id: task.id,
						dueDate: task.repeat ? dueDate : undefined,
						progress,
						goal,
						doFirst: task.repeat ? doFirst : undefined,
					})
				)
			},
			// A refetch landing while another save is in flight would undo its optimistic change; the timeout runs once this save has left pending.
			onSettled: () => {
				setTimeout(() => {
					if (
						!queryClient.isMutating({
							mutationKey: orpcQuery.tasks.edit.mutationKey(),
						})
					)
						void refreshTaskLists(queryClient)
				}, 0)
			},
		})
	)

	async function saveTask(edit: SaveTaskInput) {
		return await trackDoFirst(edit, async () => await update.mutateAsync(edit))
	}

	async function updateTask(edit: SaveTaskInput) {
		try {
			await saveTask(edit)
		} catch {
			// onError has already rolled back and shown the toast.
		}
	}

	return {
		updateTask: (edit: SaveTaskInput) => void updateTask(edit),
		saveTask,
	}
}
