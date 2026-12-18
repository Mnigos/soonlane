/** Better Auth's id of the Apple provider, the `provider` of the iPhone app's `/sign-in/social`. */
export const APPLE_PROVIDER_ID = 'apple'
/** The iPhone app's bundle id: the audience of the ID tokens Apple gives it and the client id of the API's calls to Apple. */
export const IOS_BUNDLE_ID = 'com.mnigos.soonlane'
/** The error an Apple sign-in ends with when its address belongs to an account Apple did not create; the user signs in to that one with Google or an email code. */
export const APPLE_LINK_REFUSED = 'APPLE_LINK_REFUSED'
/** The code of a `/delete-user` refusal when Apple did not confirm the revocation of the user's Apple sign-in; the account stays whole. */
export const APPLE_NOT_REVOKED = 'APPLE_NOT_REVOKED'
export const APPLE_NOT_REVOKED_MESSAGE =
	'Your Apple sign-in could not be disconnected, so your account was kept. Try again later.'
