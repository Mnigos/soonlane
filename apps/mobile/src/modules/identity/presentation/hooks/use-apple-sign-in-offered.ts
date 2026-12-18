import { useQuery } from '@tanstack/react-query'
import { canSignInWithApple } from '@/platform/auth/apple-sign-in.client'

/** Whether the sign-in screen shows Apple: the server offers it and the phone is an iPhone that has Apple's sheet. */
export function useAppleSignInOffered(isOfferedByServer: boolean) {
	const available = useQuery({
		queryKey: ['apple-sign-in-available'],
		queryFn: canSignInWithApple,
		staleTime: Number.POSITIVE_INFINITY,
		enabled: isOfferedByServer,
	})

	return isOfferedByServer && available.data === true
}
