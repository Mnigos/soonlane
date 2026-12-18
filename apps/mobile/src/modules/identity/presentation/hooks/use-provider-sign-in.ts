import { useMutation } from '@tanstack/react-query'
import { signInWithApple } from '@/platform/auth/apple-sign-in.client'
import { signInWithGoogle } from '@/platform/auth/auth.client'

export const SIGN_IN_FAILED = 'Sign-in failed. Try again.'

/** A provider the sign-in screen signs in with through its own sheet or the Android hand-off. */
export type SignInProvider = 'google' | 'apple'

async function signInWith(provider: SignInProvider) {
	const { error } =
		provider === 'apple' ? await signInWithApple() : await signInWithGoogle()

	if (error) throw new Error(SIGN_IN_FAILED, { cause: error })
}

/** The sign-in screen's Google and Apple sign-ins as one mutation, so a new attempt replaces the last one's error and both buttons wait while either runs. */
export function useProviderSignIn() {
	return useMutation({ mutationFn: signInWith })
}
