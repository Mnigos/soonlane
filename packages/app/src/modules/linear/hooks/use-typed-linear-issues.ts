import { ORPCError } from '@orpc/client'
import type { Task } from '@soonlane/contracts'
import { findTypedLinearIssues, type TypedLinearIssue } from '@soonlane/domain'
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
 * `pinTypedIssues` pins them after the save, one at a time: an identifier that is no issue of the user's pins nothing
 * and uses no room, the first issue past the pin limit stops it with the limit toast (the server reads the issue before
 * the limit), and a lost connection stays silent.
 */
export function useTypedLinearIssues() {
	const { data } = useQuery(orpcQuery.linear.status.queryOptions())
	const { pin } = useLinearPinMutations('typed')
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

		for (const issueId of typed) {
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
	}

	return { readIssues, pinTypedIssues }
}
