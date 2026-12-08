import type { UserId } from '@soonlane/domain'

/** Whether a link page was opened for another account than the browser's session; without a requested id, as from the web app's own menu, the page links as before. */
export function isOtherLinkAccount(
	requestedUserId: string | undefined,
	sessionUserId: UserId
) {
	return requestedUserId !== undefined && requestedUserId !== sessionUserId
}
