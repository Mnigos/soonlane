/** The `reason` a `SESSION_EXPIRED` refusal of `/delete-user` carries when the session came from a Google sign-in that kept an older Google login: another sign-in in the same browser would not renew it until the user signs out of Google. The code stays `SESSION_EXPIRED`, so builds that predate `reason` still offer a sign-in. */
export const GOOGLE_LOGIN_NOT_RENEWED = 'GOOGLE_LOGIN_NOT_RENEWED'

/** The code of a `/delete-user` refusal when the Pro plan could not be cancelled at Stripe; the account stays whole. */
export const PRO_NOT_CANCELLED = 'PRO_NOT_CANCELLED'
export const PRO_NOT_CANCELLED_MESSAGE =
	'Your Pro plan could not be cancelled, so your account was kept. Try again later.'
