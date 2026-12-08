import { LINK_USER_PARAM } from '@soonlane/auth'
import type { UserId } from '@soonlane/domain'

/** A web page that links a provider in the system browser, where the OAuth state cookie and the web session live; the page links only when the browser is signed in to `userId`. */
export function toLinkPageHref(path: string, userId: UserId) {
	const url = new URL(path, import.meta.env.APP_URL)

	url.searchParams.set(LINK_USER_PARAM, userId)

	return url.href
}
