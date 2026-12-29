import { completeTaskInputSchema, type Task } from '@soonlane/contracts'
import type { CalendarDate } from '@soonlane/domain'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getHostPorts } from '../../../host-ports.client'
import { orpcQuery } from '../../../rpc-query.client'
import {
	addToCompleted,
	announceCompletion,
	getUndoCallbacks,
	removeFromCompleted,
} from '../helpers/task-completion.helper'
import {
	refreshTaskLists,
	removeCachedTask,
	restoreCachedTask,
} from '../helpers/task-list.helper'

/** The goal progress each task showed when completed, for Undo; a search result is in no cached list to read it from. */
const seenProgress = new Map<string, number | undefined>()

/** Completes a task at once (optimistically) and offers Undo in a toast. */
export function useCompleteTask(today: CalendarDate) {
	const queryClient = useQueryClient()
	const { capture, showToast } = getHostPorts()

	async function refreshLists() {
		await refreshTaskLists(queryClient)
	}

	const uncomplete = useMutation(
		orpcQuery.tasks.uncomplete.mutationOptions(
			getUndoCallbacks(queryClient, today)
		)
	)

	const complete = useMutation(
		orpcQuery.tasks.complete.mutationOptions({
			onMutate: async ({ id }) => {
				await queryClient.cancelQueries({
					queryKey: orpcQuery.tasks.listCompleted.key(),
				})
				const removed = await removeCachedTask(queryClient, id)
				const completed = removed[0]?.placement.task

				if (completed && !completed.repeat)
					addToCompleted(queryClient, completed)

				return { removed }
			},
			onError: (_error, { id }, context) => {
				removeFromCompleted(queryClient, id)
				restoreCachedTask(queryClient, context?.removed)
				capture('task_completion_failed', { taskId: id, action: 'complete' })
				showToast('Could not complete the task. Try again.')
			},
			// An unchanged task (completed or moved on elsewhere) has nothing to undo, and Undo would reopen what completed it.
			onSuccess: ({ task, changed, previousDoFirst }, input) => {
				if (!changed) return

				const { dueDate: seenDueDate } = completeTaskInputSchema.parse(input)
				// A repeating task moved on; Undo puts back the due date, goal progress and Do first it had before.
				const restored = task.repeat && {
					dueDate: seenDueDate,
					progress: seenProgress.get(task.id),
					doFirst: previousDoFirst,
				}

				announceCompletion(
					{ ...task, dueDate: seenDueDate ?? task.dueDate },
					today,
					'circle',
					() => uncomplete.mutate({ id: task.id, ...restored })
				)
			},
			onSettled: refreshLists,
		})
	)

	return {
		completeTask: (task: Task) => {
			seenProgress.set(task.id, task.goal?.progress)
			complete.mutate({
				id: task.id,
				today,
				dueDate: task.repeat ? task.dueDate : undefined,
			})
		},
	}
}
