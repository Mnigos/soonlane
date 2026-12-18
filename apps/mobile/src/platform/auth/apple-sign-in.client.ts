import { APPLE_LINK_REFUSED, APPLE_PROVIDER_ID } from '@soonlane/auth'
import {
	type AppleAuthenticationCredential,
	AppleAuthenticationScope,
	isAvailableAsync,
	signInAsync,
} from 'expo-apple-authentication'
import { Platform } from 'react-native'
import { authClient } from './auth.client'
import {
	currentEpoch,
	isOvertaken,
	sessionEndsSettled,
} from './session-boundary.client'
import { SIGN_IN_RETURN_URL } from './sign-in-sheet.client'

/** The code `signInAsync` rejects with when the user closes Apple's sheet. */
const APPLE_SHEET_CANCELED = 'ERR_REQUEST_CANCELED'

/** Whether this phone shows Apple's sign-in sheet: an iPhone, never Android. */
export async function canSignInWithApple() {
	return Platform.OS === 'ios' && (await isAvailableAsync())
}

/** Apple's sheet; `undefined` when the user closed it. Apple shares the name only on the first sign-in, and the email on every one. */
async function requestCredential() {
	try {
		return await signInAsync({
			requestedScopes: [
				AppleAuthenticationScope.FULL_NAME,
				AppleAuthenticationScope.EMAIL,
			],
		})
	} catch (error) {
		if (
			typeof error === 'object' &&
			error !== null &&
			'code' in error &&
			error.code === APPLE_SHEET_CANCELED
		)
			return undefined

		throw error
	}
}

function toName({ fullName }: AppleAuthenticationCredential) {
	const firstName = fullName?.givenName ?? undefined
	const lastName = fullName?.familyName ?? undefined

	return firstName || lastName ? { name: { firstName, lastName } } : undefined
}

/**
 * Signs in with Apple's native sheet once any session end has settled. The API
 * redeems the sheet's authorization code at Apple before it signs anyone in,
 * and the Expo client keeps the reply's cookie, unless a sign-out or deletion
 * started while the sheet was open or overtook the reply. No error when the
 * user closed the sheet; a rejection with `APPLE_LINK_REFUSED` when the
 * address belongs to an account Apple did not create.
 */
export async function signInWithApple() {
	await sessionEndsSettled()

	const epoch = currentEpoch()
	const credential = await requestCredential()

	if (!credential || isOvertaken(epoch)) return { error: null }
	if (!credential.identityToken || !credential.authorizationCode)
		throw new Error('Apple returned no identity token.')

	const { error } = await authClient.signIn.social({
		provider: APPLE_PROVIDER_ID,
		callbackURL: SIGN_IN_RETURN_URL,
		idToken: { token: credential.identityToken, user: toName(credential) },
		additionalData: { authorizationCode: credential.authorizationCode },
	})

	if (error?.code === APPLE_LINK_REFUSED) throw new Error(APPLE_LINK_REFUSED)

	return { error }
}
