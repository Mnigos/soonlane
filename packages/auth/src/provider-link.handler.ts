import type {
	Account,
	AuthContext,
	GenericEndpointContext,
	HookEndpointContext,
} from 'better-auth'
import {
	APIError,
	createAuthMiddleware,
	getOAuthState,
	getSessionFromCtx,
} from 'better-auth/api'
import { decryptOAuthToken, type OAuth2Tokens } from 'better-auth/oauth2'
import { isBearerRequest } from './account-deletion.handler'
import type { OAuthTokenKind } from './oauth-client.types'
import { LINK_ERRORS } from './provider-link.constants'

export interface LinkingUser {
	email: string
}

/**
 * How often a user may link a link-only provider: once, refused by `/link-social` with `stillConnected` while the user has a row of it (Todoist);
 * or once per account of the provider (one per Linear workspace), which only the callback can tell apart.
 */
export type LinkLimit = { stillConnected: string } | { perAccount: true }

/** The configured providers a signed-in user can only link, never sign in with, each with its limit. */
export type LinkOnlyProviders = Readonly<Record<string, LinkLimit>>

/** The OAuth states, one per callback, whose reconnect wrote its pair into the stored row; that pair stays unrevoked even after a later reconnect replaced it in turn. */
const acceptedReconnects = new WeakSet<object>()

/** What the web app sends; anything more could widen the scope or the authorize URL. */
const LINK_BODY_KEYS = new Set(['provider', 'callbackURL', 'errorCallbackURL'])

export function refuseProvider(message: string) {
	return new APIError('FORBIDDEN', { code: 'PROVIDER_NOT_ALLOWED', message })
}

export function isLinkOnly(
	provider: unknown,
	providers: LinkOnlyProviders
): provider is string {
	return typeof provider === 'string' && Object.hasOwn(providers, provider)
}

export async function refuseUnsafeLink(
	ctx: GenericEndpointContext,
	provider: unknown,
	providers: LinkOnlyProviders
) {
	const body: unknown = ctx.body

	if (isBearerRequest(ctx))
		throw refuseProvider('Accounts can only be linked from the browser.')
	if (!isLinkOnly(provider, providers))
		throw refuseProvider('This provider cannot be linked.')
	if (
		typeof body === 'object' &&
		body !== null &&
		Object.keys(body).some(key => !LINK_BODY_KEYS.has(key))
	)
		throw refuseProvider('A link takes no other parameters.')

	const limit = providers[provider]

	// Which Linear workspace the user picks shows only in the callback, which refuses one already linked.
	if (limit === undefined || 'perAccount' in limit) return

	const { internalAdapter } = ctx.context
	const signedIn = await getSessionFromCtx(ctx)
	const linked = signedIn
		? await internalAdapter.findAccounts(signedIn.user.id)
		: []

	// A new link must not overwrite a row whose tokens are not revoked yet; the API closes the earlier connection first.
	if (linked.some(({ providerId }) => providerId === provider))
		throw new APIError('CONFLICT', {
			code: limit.stillConnected,
			message: 'The earlier connection is still open.',
		})
}

/** Whether `account` is the one `created` would link again: any row of a provider linked once, or the same account of one linked per account. */
function isLinked(
	account: Account,
	created: Account,
	providers: LinkOnlyProviders
) {
	const limit = providers[created.providerId]

	if (limit === undefined || account.providerId !== created.providerId)
		return false

	return 'stillConnected' in limit || account.accountId === created.accountId
}

/** A link callback writing a row of a link-only provider. */
function isLinkOnlyCallback(
	context: GenericEndpointContext | null,
	providerId: unknown,
	providers: LinkOnlyProviders
): context is GenericEndpointContext {
	return context?.path === '/callback/:id' && isLinkOnly(providerId, providers)
}

/** A link callback of a provider linked once per account, whose update of the owner's row is a reconnect; `undefined` for any other callback. */
async function readReconnect(
	providerId: unknown,
	providers: LinkOnlyProviders
) {
	const state = await getOAuthState()
	const limit = isLinkOnly(providerId, providers)
		? providers[providerId]
		: undefined

	return state?.link && limit !== undefined && 'perAccount' in limit
		? state
		: undefined
}

/**
 * Backs `/link-social`'s check against two links racing, from one session or two: a callback adds no row the owner already has (per its `LinkLimit`), so the later link's tokens stay unstored and its after hook revokes them.
 * Better Auth updates a row only for its own owner. For a provider linked once per account, that update is a reconnect: the new pair replaces the stored one in the same row, and neither is revoked once the write is confirmed; a write that hit no row leaves the new pair to the after hook's revoke.
 * For a provider linked once, it ends at the return address with `LINK_ERRORS.alreadyLinked`, since Better Auth would report the refused update as linked. The API's Linear refreshes still update the row.
 */
export function linkOnlyAccountHooks(providers: LinkOnlyProviders) {
	return {
		create: {
			before: async (
				created: Account,
				context: GenericEndpointContext | null
			) => {
				if (!isLinkOnlyCallback(context, created.providerId, providers))
					return true

				const { internalAdapter } = context.context

				// Fails closed: a refused create ends the callback with an error, and its after hook revokes the tokens.
				try {
					const accounts = await internalAdapter.findAccounts(created.userId)

					return !accounts.some(account =>
						isLinked(account, created, providers)
					)
				} catch {
					return false
				}
			},
		},
		update: {
			before: async (
				{ providerId }: Partial<Account>,
				context: GenericEndpointContext | null
			) => {
				if (!isLinkOnlyCallback(context, providerId, providers)) return true
				// Better Auth 1.7.27 puts `providerId` in a link's update data (`link-account.mjs`); recheck that on an upgrade.
				if (await readReconnect(providerId, providers)) return true

				const state = await getOAuthState()
				const back = URL.parse(state?.errorURL ?? '')

				if (!back) return false

				back.searchParams.set('error', LINK_ERRORS.alreadyLinked)
				throw context.redirect(back.href)
			},
			after: async (
				updated: Account | null,
				context: GenericEndpointContext | null
			) => {
				if (!updated) return
				if (!isLinkOnlyCallback(context, updated.providerId, providers)) return

				const reconnect = await readReconnect(updated.providerId, providers)

				if (reconnect) acceptedReconnects.add(reconnect)
			},
		},
	}
}

/**
 * Unknown counts as not stored, so a failed lookup of the owner's rows revokes rather than leaves a live grant behind. Each row is decrypted on
 * its own: another row's token this server cannot read must not hide the row that holds the callback's pair.
 */
async function isStored(
	context: AuthContext,
	providerId: string,
	userId: string,
	accessToken: string
) {
	try {
		const accounts = await context.internalAdapter.findAccounts(userId)
		const stored = await Promise.all(
			accounts
				.filter(account => account.providerId === providerId)
				.map(async ({ accessToken: encrypted }) => {
					if (!encrypted) return undefined

					try {
						return await decryptOAuthToken(encrypted, context)
					} catch {
						return undefined
					}
				})
		)

		return stored.includes(accessToken)
	} catch {
		return false
	}
}

/**
 * What every link-only provider shares (ADR 0016): `takeLink` keeps a callback's tokens and returns its link, `undefined` outside a signed-in user's link, where user info must be `null`;
 * `revokeUnstoredTokens`, the callback's after hook, revokes at once the tokens no row ended up holding, since nothing durable is left to retry from. `revoke` answers `undefined` once no grant is left.
 */
export function linkOnlyProvider(
	providerId: string,
	revoke: (token: string, kind: OAuthTokenKind) => Promise<string | undefined>
) {
	const issuedTokens = new WeakMap<object, OAuth2Tokens>()

	return {
		takeLink: async (tokens: OAuth2Tokens) => {
			const state = await getOAuthState()

			if (state) issuedTokens.set(state, tokens)

			return state?.link
		},
		revokeUnstoredTokens: {
			matcher: (ctx: HookEndpointContext) => ctx.path === '/callback/:id',
			handler: createAuthMiddleware(async ({ context }) => {
				const state = await getOAuthState()
				const issued = state ? issuedTokens.get(state) : undefined

				if (!state || !issued?.accessToken) return

				issuedTokens.delete(state)

				if (acceptedReconnects.has(state)) return

				const stored = state.link
					? await isStored(
							context,
							providerId,
							state.link.userId,
							issued.accessToken
						)
					: false

				if (stored) return

				const failures = await Promise.all([
					revoke(issued.accessToken, 'access_token'),
					...(issued.refreshToken
						? [revoke(issued.refreshToken, 'refresh_token')]
						: []),
				])
				const reasons = failures.filter(reason => reason !== undefined)

				if (reasons.length > 0)
					context.logger.warn(
						`Revoking ${providerId} tokens of an unfinished link failed`,
						...reasons
					)
			}),
		},
	}
}
