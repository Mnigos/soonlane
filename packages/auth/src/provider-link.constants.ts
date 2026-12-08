/** The error message `refreshStoredOAuthToken` rejects with when the provider refused the refresh token itself, as after a revoked grant; any other refresh failure keeps Better Auth's code. */
export const OAUTH_REFRESH_REFUSED = 'REFRESH_TOKEN_REFUSED'

/** `?error=` values Better Auth sends a link back with that the app names on their own. */
export const LINK_ERRORS = {
	denied: 'access_denied',
	alreadyUsed: 'account_already_linked_to_different_user',
	/** Soonlane's own: the signed-in user has already linked this account, such as the same Linear workspace again. */
	alreadyLinked: 'account_already_linked',
} as const
/**
 * The search parameter on `/linear` and `/todoist` that carries the id of the account the desktop app is signed in to; the page links only when
 * the browser's session is that account. It keeps a link off the wrong account and is no security boundary, since the link binds to the browser session.
 */
export const LINK_USER_PARAM = 'user'
