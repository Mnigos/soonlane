import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getHostPorts } from '../../../host-ports.client'
import { orpcQuery } from '../../../rpc-query.client'

export function useCreateProjectMutation() {
	const queryClient = useQueryClient()
	const { capture } = getHostPorts()

	return useMutation(
		orpcQuery.projects.create.mutationOptions({
			onSuccess: async () => {
				capture('project_created', {})
				await queryClient.invalidateQueries({
					queryKey: orpcQuery.projects.list.key(),
				})
			},
		})
	)
}
