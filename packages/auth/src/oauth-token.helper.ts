import { AsyncLocalStorage } from 'node:async_hooks'
import { isAPIError } from 'better-auth/api'
import type { Auth } from './better-auth.config'
import { OAUTH_REFRESH_REFUSED } from './provider-link.constants'

/** What a provider's own refresh learned inside Better Auth's `refreshToken`, which reports every failure with one code. */
interface RefreshOutcome {
	refused: boolean
}

const refreshOutcome = new AsyncLocalStorage<RefreshOutcome>()

/** Called by a provider's own refresh when the provider refused the refresh token, so `refreshStoredOAuthToken` can tell a lapsed grant from an outage. */
export function markRefreshRefused() {
	const outcome = refreshOutcome.getStore()

	if (outcome) outcome.refused = true
}

/**
 * Refreshes a linked account's tokens through its provider and stores the new pair encrypted; rejects with an error whose message is
 * `OAUTH_REFRESH_REFUSED` when the provider refused the refresh token, and Better Auth's code otherwise, never the provider's answer.
 */
export async function refreshStoredOAuthToken(
	auth: Auth,
	userId: string,
	accountId: string
) {
	const outcome = { refused: false }

	try {
		const { accessToken } = await refreshOutcome.run(
			outcome,
			async () => await auth.api.refreshToken({ body: { accountId, userId } })
		)

		if (accessToken) return accessToken
	} catch (error) {
		const code = isAPIError(error) ? String(error.body?.code) : 'REFRESH_FAILED'

		throw new Error(outcome.refused ? OAUTH_REFRESH_REFUSED : code, {
			cause: error,
		})
	}

	throw new Error('NO_ACCESS_TOKEN')
}
