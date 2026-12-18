import type {
	Account,
	AuthContext,
	BetterAuthPlugin,
	GenericEndpointContext,
	HookEndpointContext,
} from 'better-auth'
import { APIError, createAuthMiddleware, isAPIError } from 'better-auth/api'
import { decryptOAuthToken, setTokenUtil } from 'better-auth/oauth2'
import { decodeJwt, importPKCS8, SignJWT } from 'jose'
import { z } from 'zod'
import {
	APPLE_LINK_REFUSED,
	APPLE_NOT_REVOKED,
	APPLE_NOT_REVOKED_MESSAGE,
	APPLE_PROVIDER_ID,
	IOS_BUNDLE_ID,
} from './apple-sign-in.constants'

/** The Sign in with Apple key (`.p8`) of the Apple Developer team that owns the iPhone app. */
export interface AppleSignInOptions {
	teamId: string
	keyId: string
	/** The `.p8` file's PEM text. */
	privateKey: string
}

const APPLE_ORIGIN = 'https://appleid.apple.com'
/** Applied as a signal, as for Linear: `betterFetch`'s `timeout` stops once the headers arrive. Under the desktop app's 6-second wait for `/delete-user`. */
const APPLE_TIMEOUT_MS = 4000
/** Each call to Apple signs its own client secret; Apple accepts up to six months, the API needs minutes. */
const CLIENT_SECRET_TTL = '5m'
const SIGN_IN_PATH = '/sign-in/social'

/** Exactly what the iPhone app sends: Apple's ID token, the name Apple shares only on the first sign-in, and the authorization code. A nonce, client-held tokens or any OAuth parameter is refused. */
const signInBodySchema = z.strictObject({
	provider: z.literal(APPLE_PROVIDER_ID),
	callbackURL: z.string(),
	idToken: z.strictObject({
		token: z.string().min(1),
		user: z
			.strictObject({
				name: z
					.strictObject({
						firstName: z.string().optional(),
						lastName: z.string().optional(),
					})
					.optional(),
			})
			.optional(),
	}),
	additionalData: z.strictObject({ authorizationCode: z.string().min(1) }),
})

const tokenResponseSchema = z.looseObject({
	id_token: z.string().min(1),
	refresh_token: z.string().min(1),
})

function readSubject(idToken: string) {
	try {
		const { sub } = decodeJwt(idToken)

		return typeof sub === 'string' && sub !== '' ? sub : undefined
	} catch {
		return undefined
	}
}

function refuseSignIn(message: string) {
	return new APIError('UNAUTHORIZED', { code: 'APPLE_SIGN_IN_FAILED', message })
}

/** Apple's answer when the client secret does not verify: a broken or revoked key, which fails every Apple sign-in and deletion until it is replaced. */
const INVALID_CLIENT = 'invalid_client'
/** The OAuth error codes Apple documents; anything else in its `error` is logged as the status alone. */
const OAUTH_ERRORS = new Set([
	'invalid_request',
	INVALID_CLIENT,
	'invalid_grant',
	'unauthorized_client',
	'unsupported_grant_type',
	'invalid_scope',
])
/** Refusals of a sign-in that come before any Apple row exists for the redeemed grant, so revoking it touches no account's sign-in. */
const REFUSALS_WITHOUT_ROW = new Set([APPLE_LINK_REFUSED, 'SIGN_UPS_CLOSED'])
const appleErrorSchema = z.looseObject({ error: z.string() })

/** Why Apple refused, for the log (never a code or token): a documented OAuth error, or else the status. */
async function readRefusal(response: Response) {
	const body = appleErrorSchema.safeParse(
		await response.json().catch(() => undefined)
	)

	return body.success && OAUTH_ERRORS.has(body.data.error)
		? body.data.error
		: String(response.status)
}

function toErrorName(error: unknown) {
	return error instanceof Error ? error.name : typeof error
}

/** The code of an `APIError` the endpoint answered with, if any. */
function readErrorCode(returned: unknown) {
	return isAPIError(returned) ? returned.body?.code : undefined
}

/**
 * Sign in with Apple from the iPhone app only, through Better Auth's `apple`
 * provider and its ID-token sign-in. Before Better Auth signs anyone in, the
 * API redeems the app's authorization code at Apple, which answers a code only
 * once and for about five minutes; Better Auth then verifies and stores the ID
 * token Apple returned for that code, never one the client holds, and the
 * account row keeps Apple's refresh token, encrypted, for the revocation an
 * account deletion owes Apple. A redirect sign-in is refused: Apple has no
 * Services ID for the web.
 */
export function appleSignIn(options: AppleSignInOptions) {
	/** Apple's refresh token for the sign-in request that redeemed its code, until that request's after hook. */
	const refreshTokens = new WeakMap<Request, string>()

	/** Imports the key on every call, which costs a millisecond and leaves a malformed key to fail that call rather than the start. */
	async function signClientSecret() {
		return await new SignJWT({})
			.setProtectedHeader({ alg: 'ES256', kid: options.keyId })
			.setIssuer(options.teamId)
			.setSubject(IOS_BUNDLE_ID)
			.setAudience(APPLE_ORIGIN)
			.setIssuedAt()
			.setExpirationTime(CLIENT_SECRET_TTL)
			.sign(await importPKCS8(options.privateKey.trim(), 'ES256'))
	}

	async function postToApple(path: string, form: Record<string, string>) {
		return await fetch(`${APPLE_ORIGIN}${path}`, {
			method: 'POST',
			body: new URLSearchParams({
				...form,
				client_id: IOS_BUNDLE_ID,
				client_secret: await signClientSecret(),
			}),
			signal: AbortSignal.timeout(APPLE_TIMEOUT_MS),
			redirect: 'error',
		})
	}

	/** Apple's ID and refresh tokens for `code`, or `undefined` when Apple refused it or did not answer; a broken key is logged as an error, since it fails every Apple sign-in. */
	async function redeemCode(code: string, logger: AuthContext['logger']) {
		try {
			const response = await postToApple('/auth/token', {
				code,
				grant_type: 'authorization_code',
			})
			const tokens =
				response.status === 200
					? tokenResponseSchema.safeParse(await response.json())
					: undefined

			if (tokens?.success) return tokens.data

			const failure = tokens ? 'no tokens' : await readRefusal(response)

			logger[failure === INVALID_CLIENT ? 'error' : 'warn'](
				'[Apple sign-in] Apple did not redeem the code',
				failure
			)

			return undefined
		} catch (error) {
			logger.error(
				'[Apple sign-in] The call to Apple failed',
				toErrorName(error)
			)

			return undefined
		}
	}

	/** `undefined` once Apple answered exactly 200, its answer for a token it revoked or no longer knows; otherwise why the grant may still stand. */
	async function revoke(token: string) {
		try {
			const response = await postToApple('/auth/revoke', {
				token,
				token_type_hint: 'refresh_token',
			})

			return response.status === 200 ? undefined : await readRefusal(response)
		} catch (error) {
			return toErrorName(error)
		}
	}

	const redeemBeforeSignIn = createAuthMiddleware(async ctx => {
		const body = signInBodySchema.safeParse(ctx.body)

		if (!body.success)
			throw refuseSignIn('Apple signs in only from the iPhone app.')
		if (!ctx.request) throw refuseSignIn('Apple signs in only over HTTP.')

		const { idToken, additionalData } = body.data
		const tokens = await redeemCode(
			additionalData.authorizationCode,
			ctx.context.logger
		)
		const subject = tokens && readSubject(tokens.id_token)

		if (!tokens || !subject || subject !== readSubject(idToken.token))
			throw refuseSignIn('Apple did not confirm this sign-in.')

		refreshTokens.set(ctx.request, tokens.refresh_token)

		return { context: { body: { idToken: { token: tokens.id_token } } } }
	})

	/** The redeemed code's refresh token joins the Apple row in the same write that creates or refreshes it; a sign-in without one writes no Apple row. */
	async function withRefreshToken<T extends Partial<Account>>(
		data: T,
		context: GenericEndpointContext | null
	) {
		if (data.providerId !== APPLE_PROVIDER_ID) return { data }

		const refreshToken =
			context?.path === SIGN_IN_PATH && context.request
				? refreshTokens.get(context.request)
				: undefined

		if (!context || !refreshToken)
			throw refuseSignIn('Apple did not confirm this sign-in.')

		return {
			data: {
				...data,
				refreshToken: await setTokenUtil(refreshToken, context.context),
			},
		}
	}

	return {
		/** Better Auth's `apple` provider for native ID tokens only: the bundle id is their audience, and the empty secret keeps the redirect flow, which the before hook refuses too, from starting. */
		provider: {
			clientId: IOS_BUNDLE_ID,
			clientSecret: '',
			appBundleIdentifier: IOS_BUNDLE_ID,
		},
		plugin: {
			id: 'apple-sign-in',
			hooks: {
				before: [
					{
						matcher: (ctx: HookEndpointContext) =>
							ctx.path === SIGN_IN_PATH &&
							readProvider(ctx.body) === APPLE_PROVIDER_ID,
						handler: redeemBeforeSignIn,
					},
				],
				after: [
					{
						matcher: (ctx: HookEndpointContext) =>
							ctx.path === SIGN_IN_PATH &&
							readProvider(ctx.body) === APPLE_PROVIDER_ID,
						handler: createAuthMiddleware(async ctx => {
							ctx.setHeader('cache-control', 'no-store')

							const { returned } = ctx.context
							const redeemed = ctx.request && refreshTokens.get(ctx.request)

							if (ctx.request) refreshTokens.delete(ctx.request)

							// Only these refusals guarantee no Apple row for the grant; revoking after any other failure could end a returning user's Apple sign-in.
							if (
								redeemed &&
								REFUSALS_WITHOUT_ROW.has(String(readErrorCode(returned)))
							) {
								const failure = await revoke(redeemed)

								if (failure)
									ctx.context.logger.warn(
										'[Apple sign-in] Revoking the grant of a refused sign-in failed',
										failure
									)
							}

							// Without the session token Better Auth adds to the body; the cookie holds it.
							return typeof returned === 'object' &&
								returned !== null &&
								!isAPIError(returned) &&
								'user' in returned
								? { redirect: false, user: returned.user }
								: returned
						}),
					},
				],
			},
			init: () => ({
				options: {
					databaseHooks: {
						account: {
							create: { before: withRefreshToken },
							update: { before: withRefreshToken },
						},
					},
				},
			}),
		} satisfies BetterAuthPlugin,
		/**
		 * Revokes the user's Apple sign-in before `/delete-user` deletes anything,
		 * as Apple requires of an app that deletes accounts. Only Apple's 200, its
		 * answer for a token it revoked or no longer knows, counts; any other
		 * answer, an outage or a timeout keeps the account with `APPLE_NOT_REVOKED`.
		 * A row without a token this server can read has nothing to revoke: the
		 * deletion goes on and logs it, so the account can always be deleted.
		 */
		revokeUserTokens: async (context: AuthContext, userId: string) => {
			const accounts = await context.internalAdapter.findAccounts(userId)
			const tokens = await Promise.all(
				accounts
					.filter(({ providerId }) => providerId === APPLE_PROVIDER_ID)
					.map(
						async ({ refreshToken }) =>
							await readRefreshToken(refreshToken, context)
					)
			)

			if (tokens.includes(undefined))
				context.logger.warn(
					'[Account deletion] An Apple account has no refresh token this server can read; its Apple sign-in stays until the user removes it in iOS Settings.'
				)

			const reasons = await Promise.all(
				tokens
					.filter(token => token !== undefined)
					.map(async token => await revoke(token))
			)
			const failures = reasons.filter(reason => reason !== undefined)

			if (failures.length === 0) return

			context.logger[failures.includes(INVALID_CLIENT) ? 'error' : 'warn'](
				'[Account deletion] Refused: Apple did not revoke the sign-in',
				...failures
			)
			throw new APIError('SERVICE_UNAVAILABLE', {
				code: APPLE_NOT_REVOKED,
				message: APPLE_NOT_REVOKED_MESSAGE,
			})
		},
	}
}

/** The stored refresh token in plain text, or `undefined` when the row has none or this server cannot decrypt it. */
async function readRefreshToken(
	stored: string | null | undefined,
	context: AuthContext
) {
	if (!stored) return undefined

	try {
		return await decryptOAuthToken(stored, context)
	} catch {
		return undefined
	}
}

function readProvider(body: unknown) {
	return typeof body === 'object' && body !== null && 'provider' in body
		? body.provider
		: undefined
}
