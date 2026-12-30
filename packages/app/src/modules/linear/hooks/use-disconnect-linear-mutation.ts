import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getHostPorts } from '../../../host-ports.client'
import { orpcQuery } from '../../../rpc-query.client'
import { LINEAR_COPY } from '../helpers/linear-copy.constants'

/** Disconnects one workspace; its toast names the workspace as the cached status read it, since the menu that asked has closed by then, and the pins' live status is read again. */
export function useDisconnectLinearMutation() {
	const queryClient = useQueryClient()
	const { capture, showToast } = getHostPorts()

	return useMutation(
		orpcQuery.linear.disconnect.mutationOptions({
			onSuccess: (_output, { id }) => {
				const status = queryClient.getQueryData(
					orpcQuery.linear.status.queryKey()
				)
				const connections =
					status?.state === 'connected' ? status.connections : []
				const workspace = connections.find(
					connection => connection.id === id
				)?.workspace

				capture('linear_disconnected', {
					workspaceCount: connections.filter(connection => connection.id !== id)
						.length,
				})
				showToast(
					workspace
						? LINEAR_COPY.toastWorkspaceDisconnected.replace(
								'{workspace}',
								workspace
							)
						: LINEAR_COPY.toastDisconnected
				)
			},
			onError: () => showToast(LINEAR_COPY.errorDisconnect),
			onSettled: async () =>
				await Promise.all([
					queryClient.invalidateQueries({
						queryKey: orpcQuery.linear.status.key(),
					}),
					queryClient.invalidateQueries({
						queryKey: orpcQuery.linear.listIssues.key(),
					}),
				]),
		})
	)
}
