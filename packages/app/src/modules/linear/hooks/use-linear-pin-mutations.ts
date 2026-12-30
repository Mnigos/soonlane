import type { LinearPinSource } from '@soonlane/analytics'
import type { ListTasksOutput, Task } from '@soonlane/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getHostPorts } from '../../../host-ports.client'
import { orpcQuery } from '../../../rpc-query.client'
import {
	refreshTaskLists,
	withUpdatedTask,
} from '../../tasks/helpers/task-list.helper'

interface PinOutput {
	task: Task
}

/** Pin and unpin a task's Linear issues; each answer is the task, written into the open lists and its `tasks.get` entry at once, and its pins' live status is read again. */
export function useLinearPinMutations(pinSource: LinearPinSource = 'picker') {
	const queryClient = useQueryClient()
	const { capture } = getHostPorts()
	const onSettled = async () => await refreshTaskLists(queryClient)

	function showPins({ task }: PinOutput) {
		queryClient.setQueriesData<ListTasksOutput>(
			{ queryKey: orpcQuery.tasks.list.key() },
			list => list && withUpdatedTask(list, task)
		)
		queryClient.setQueryData(
			orpcQuery.tasks.get.queryKey({ input: { id: task.id } }),
			{ task }
		)
		void queryClient.invalidateQueries({
			queryKey: orpcQuery.linear.listIssues.queryKey({
				input: { id: task.id },
			}),
		})
	}

	return {
		pin: useMutation(
			orpcQuery.linear.pin.mutationOptions({
				onSuccess: output => {
					capture('linear_issue_pinned', { source: pinSource })
					showPins(output)
				},
				onSettled,
			})
		),
		unpin: useMutation(
			orpcQuery.linear.unpin.mutationOptions({
				onSuccess: output => {
					capture('linear_issue_unpinned', {})
					showPins(output)
				},
				onSettled,
			})
		),
	}
}
