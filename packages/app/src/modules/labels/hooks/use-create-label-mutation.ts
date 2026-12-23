import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getHostPorts } from '../../../host-ports.client'
import { orpcQuery } from '../../../rpc-query.client'

export function useCreateLabelMutation() {
	const queryClient = useQueryClient()
	const { capture } = getHostPorts()

	return useMutation(
		orpcQuery.labels.create.mutationOptions({
			onSuccess: async ({ label }) => {
				capture('label_created', { hasColor: label.color !== undefined })
				await queryClient.invalidateQueries({
					queryKey: orpcQuery.labels.list.key(),
				})
			},
		})
	)
}
