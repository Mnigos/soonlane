import { ORPCError } from '@orpc/client'
import type { Task } from '@soonlane/contracts'
import {
	findTypedLinearIssues,
	LINEAR_PINS_PER_TASK_MAX,
	type TypedLinearIssue,
} from '@soonlane/domain'
import { useQuery } from '@tanstack/react-query'
import { getHostPorts } from '../../../host-ports.client'
import { orpcQuery } from '../../../rpc-query.client'
import { LINEAR_COPY } from '../helpers/linear-copy.constants'
import { useLinearPinMutations } from './use-linear-pin-mutations'

interface SavedTask {
	task: Task
}

const TOAST_ID = 'linear-typed-pins'

/**
 * Linear issue identifiers typed in a task's title or description, read only while Linear is connected and only in a
 * field changed since the card opened, so an issue unpinned by hand stays unpinned until its field is edited.
 * `pinTypedIssues` pins them after the save, one at a time: an identifier that is no issue of the user's pins nothing,
 * past the pin limit the rest are skipped, and a lost connection stays silent.
 */
export function useTypedLinearIssues() {
	const { data } = useQuery(orpcQuery.linear.status.queryOptions())
	const { pin } = useLinearPinMutations()
	const { showToast } = getHostPorts()

	function readIssues(text: string, openedText = '') {
		return data?.state === 'connected' && text !== openedText
			? findTypedLinearIssues(text)
			: []
	}

	/** Waits for `saved`, the task's save, whose own error handling covers a failed one. */
	async function pinTypedIssues(
		saved: Promise<SavedTask>,
		issues: TypedLinearIssue[]
	) {
		const task = await saved.then(
			output => output.task,
			() => undefined
		)

		if (!task) return

		const pinned = new Set(
			task.linearPins.map(({ identifier }) => identifier.toUpperCase())
		)
		const typed = [
			...new Set(issues.map(({ identifier }) => identifier)),
		].filter(identifier => !pinned.has(identifier))
		const room = Math.max(LINEAR_PINS_PER_TASK_MAX - pinned.size, 0)

		for (const issueId of typed.slice(0, room)) {
			try {
				await pin.mutateAsync({ id: task.id, issueId })
			} catch (error) {
				const code: unknown =
					error instanceof ORPCError ? error.code : undefined

				if (code === 'NOT_FOUND') continue
				if (code === 'CONFLICT')
					showToast(LINEAR_COPY.limitReached, { id: TOAST_ID })
				else if (code !== 'PRECONDITION_FAILED')
					showToast(LINEAR_COPY.pinFailed, { id: TOAST_ID })
				return
			}
		}
		if (typed.length > room)
			showToast(LINEAR_COPY.limitReached, { id: TOAST_ID })
	}

	return { readIssues, pinTypedIssues }
}
