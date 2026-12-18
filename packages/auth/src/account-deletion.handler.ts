import type { AuthContext, GenericEndpointContext } from 'better-auth'
import { APIError, getSessionFromCtx } from 'better-auth/api'
import type { bearer } from 'better-auth/plugins'
import { z } from 'zod'
import { GOOGLE_LOGIN_NOT_RENEWED } from './account-deletion.constants'
import { ProNotCancelledError } from './account-deletion.errors'
import { APPLE_PROVIDER_ID } from './apple-sign-in.constants'
import type { AuthEvents, AuthLogger, AuthLogLevel } from './create-auth.types'
import type { ReauthMethod } from './email-code.constants'
import { isFreshEmailCode } from './email-code.handler'
import { parseJson } from './utils/json.util'

/** Asks Google for `auth_time` in the ID token; Google adds it only while "Session age claims" is on for the OAuth client's project. */
export const GOOGLE_AUTH_TIME_CLAIMS = JSON.stringify({
	id_token: { auth_time: { essential: true } },
})

const FRESH_LOGIN_S = 5 * 60
/** How far Google's or Apple's clock and the API's may disagree. */
const CLOCK_SKEW_S = 60
const loginTimeSchema = z.number().int().nonnegative()
const idTokenPayloadSchema = z.object({
	auth_time: loginTimeSchema.optional(),
	iat: loginTimeSchema.optional(),
})

/** A provider whose ID tokens on the user's account rows date the user's last login with it. */
type LoginProvider = 'google' | typeof APPLE_PROVIDER_ID

/** An ID token stored on one of the user's account rows, with its provider. */
interface StoredIdToken {
	provider: LoginProvider
	idToken: string | null | undefined
}

/** Why a deletion was refused, for the log (never the token), and the `reason` the `SESSION_EXPIRED` answer carries, if any. */
interface DeletionRefusal {
	level: AuthLogLevel
	message: string
	reason?: typeof GOOGLE_LOGIN_NOT_RENEWED
}

/** Every before hook sees the request's own headers, so a session lookup in one misses a bearer session. */
export function isBearerRequest(ctx: GenericEndpointContext) {
	return (
		ctx.request?.headers.has('authorization') === true ||
		ctx.headers?.has('authorization') === true
	)
}

/** The `bearer` plugin's before hooks, which turn a signed desktop token into the session cookie. */
export type BearerHooks = ReturnType<typeof bearer>['hooks']['before']

/**
 * The hook's context with the headers the endpoint will get. Better Auth runs
 * every before hook on the request's own headers and applies what they return
 * only afterwards, so the endpoint sees a bearer session and no hook does. This
 * runs the bearer hooks `createAuth` registers, unchanged, so the check and the
 * endpoint read one session: a token whose signature fails reaches neither.
 */
async function withEndpointHeaders(
	ctx: GenericEndpointContext,
	bearerHooks: BearerHooks
) {
	const bearerHook = bearerHooks.find(hook => hook.matcher(ctx))

	if (!bearerHook) return ctx

	const converted = await bearerHook.handler({ ...ctx, returnHeaders: false })

	return converted ? { ...ctx, headers: converted.context.headers } : ctx
}

/**
 * The latest login among the ID tokens: Google's `auth_time`, and Apple's
 * `auth_time` or else `iat`. No signature check: Better Auth stores Google's ID
 * tokens only from Google's token endpoint (Google ID-token sign-in is off),
 * and Apple's only as Apple's token endpoint answered the code of a native
 * sign-in, after verifying it. Apple mints those only after the user confirms
 * on the device, so `iat` dates that login; the API never refreshes an Apple
 * token, whose new `iat` would not.
 */
function readNewestLogin(idTokens: readonly StoredIdToken[]) {
	const logins = idTokens.flatMap(({ provider, idToken }) => {
		const payload = idToken?.split('.')[1]
		const claims = idTokenPayloadSchema.safeParse(
			payload
				? parseJson(Buffer.from(payload, 'base64url').toString())
				: undefined
		)
		const time =
			claims.success &&
			(claims.data.auth_time ??
				(provider === APPLE_PROVIDER_ID ? claims.data.iat : undefined))

		return time === undefined || time === false ? [] : [{ provider, time }]
	})

	return logins.reduce<(typeof logins)[number] | undefined>(
		(newest, login) => (newest && newest.time >= login.time ? newest : login),
		undefined
	)
}

/**
 * Why a session may not delete its account, or undefined when it may: the
 * user's last Google or Apple login (`readNewestLogin` over the ID tokens
 * Better Auth stored on the user's Google and Apple rows) is at most five
 * minutes old and the session started after it. A hand-off session keeps its
 * browser session's start, so it passes only when that browser signed in after
 * the login. An old Google login whose session started later came through a
 * Google sign-in that kept that login: reason `GOOGLE_LOGIN_NOT_RENEWED`.
 */
function findDeletionRefusal(
	idTokens: readonly StoredIdToken[],
	sessionCreatedAt: Date
): DeletionRefusal | undefined {
	const login = readNewestLogin(idTokens)

	if (login === undefined)
		return { level: 'warn', message: 'no ID token dates the last login' }

	const authTime = login.time

	const ageS = Math.round(Date.now() / 1000 - authTime)
	const sessionLeadS = Math.round(authTime - sessionCreatedAt.getTime() / 1000)

	if (ageS < -CLOCK_SKEW_S)
		return { level: 'warn', message: `auth_time is ${-ageS} s in the future` }
	if (
		ageS > FRESH_LOGIN_S &&
		sessionLeadS < -CLOCK_SKEW_S &&
		login.provider === 'google'
	)
		return {
			level: 'info',
			message: `the Google login is ${ageS} s old and the session started ${-sessionLeadS} s after it`,
			reason: GOOGLE_LOGIN_NOT_RENEWED,
		}
	if (ageS > FRESH_LOGIN_S)
		return {
			level: 'info',
			message: `the ${login.provider} login is ${ageS} s old`,
		}
	if (sessionLeadS > CLOCK_SKEW_S)
		return {
			level: 'info',
			message: `the session started ${sessionLeadS} s before the ${login.provider} login, ${ageS} s ago`,
		}

	return undefined
}

/** The sign-in methods this server offers, which decide how a user proves themselves again before deleting the account. */
export interface DeletionMethods {
	google: boolean
	emailCode: boolean
	apple: boolean
}

/** Keyed by `reauth` in the order the check lists it: email, Google, Apple. */
const REAUTH_MESSAGES: Record<string, string> = {
	'email,google,apple':
		'Sign in again with an email code, Google or Apple to delete your account.',
	'email,google':
		'Sign in again with an email code or Google to delete your account.',
	'email,apple':
		'Sign in again with an email code or Apple to delete your account.',
	'google,apple': 'Sign in again with Google or Apple to delete your account.',
	email: 'Sign in again with an email code to delete your account.',
	google: 'Sign in again with Google to delete your account.',
	apple: 'Sign in again with Apple to delete your account.',
	'': "This account can't be deleted because no sign-in method is configured.",
}

/** The `SESSION_EXPIRED` answer that asks the user to prove themselves with one of `reauth`. */
function refuseWithReauth(
	reauth: readonly ReauthMethod[],
	reason?: typeof GOOGLE_LOGIN_NOT_RENEWED
) {
	return new APIError('BAD_REQUEST', {
		code: 'SESSION_EXPIRED',
		message: REAUTH_MESSAGES[reauth.join(',')],
		reason,
		reauth,
	})
}

/**
 * The before hook's check on `/delete-user`: lets it through for a session
 * that an email code started at most five minutes ago (or a hand-off from
 * one), or that started with a Google or Apple login at most five minutes
 * old, and otherwise answers `SESSION_EXPIRED` with `reauth`, the methods this
 * user can prove themselves with: an email code for everyone while email
 * sign-in is on, Google or Apple for a user with an account of it while that
 * sign-in is on. With reason `GOOGLE_LOGIN_NOT_RENEWED`, a client offering
 * Google first asks the user to sign out of Google. The desktop app's bearer
 * session passes the same checks: its hand-off copies the browser session's
 * start and email code. Resolves with the id of the user the endpoint deletes.
 */
async function refuseStaleDeletion(
	ctx: GenericEndpointContext,
	bearerHooks: BearerHooks,
	methods: DeletionMethods,
	log: AuthLogger
) {
	const signedIn = await getSessionFromCtx(
		await withEndpointHeaders(ctx, bearerHooks),
		{ disableCookieCache: true }
	)

	if (!signedIn) throw new APIError('UNAUTHORIZED')
	if (methods.emailCode && isFreshEmailCode(signedIn.session))
		return signedIn.user.id

	const accounts = await ctx.context.internalAdapter.findAccounts(
		signedIn.user.id
	)
	const offersGoogle =
		methods.google && accounts.some(({ providerId }) => providerId === 'google')
	const offersApple =
		methods.apple &&
		accounts.some(({ providerId }) => providerId === APPLE_PROVIDER_ID)
	const idTokens = accounts.flatMap(
		({ providerId, idToken }): StoredIdToken[] => {
			if (providerId === 'google' && offersGoogle)
				return [{ provider: 'google', idToken }]
			if (providerId === APPLE_PROVIDER_ID && offersApple)
				return [{ provider: APPLE_PROVIDER_ID, idToken }]

			return []
		}
	)
	const refusal =
		idTokens.length > 0
			? findDeletionRefusal(idTokens, new Date(signedIn.session.createdAt))
			: { level: 'info' as const, message: 'no fresh email code' }

	if (!refusal) return signedIn.user.id

	const reauth = [
		...(methods.emailCode ? ['email' as const] : []),
		...(offersGoogle ? ['google' as const] : []),
		...(offersApple ? ['apple' as const] : []),
	] satisfies ReauthMethod[]

	log(refusal.level, `[Account deletion] Refused: ${refusal.message}.`)
	throw refuseWithReauth(reauth, refusal.reason)
}

/** The revocation `/delete-user` owes a provider before the deletion runs: the user's Apple sign-in, when the API has the Apple key. */
export interface DeletionRevocation {
	revokeUserTokens: (context: AuthContext, userId: string) => Promise<void>
}

/** What the apps send to `/delete-user`; Better Auth's own `password` and `token` checks run only after this hook, so a body it would refuse never gets this far. */
const deletionBodySchema = z.strictObject({
	callbackURL: z.string().optional(),
})

/**
 * `/delete-user`'s before hook: `refuseStaleDeletion`, then the revocation of
 * the user's Apple sign-in, only for a deletion the endpoint will run (a body
 * of at most `callbackURL`: no password and no emailed confirmation, which
 * this server never uses) and
 * before Stripe, which a refusal here leaves intact. Without the Apple key
 * nothing can be revoked, so the deletion goes on and logs it.
 */
export async function checkDeletion(
	ctx: GenericEndpointContext,
	bearerHooks: BearerHooks,
	methods: Omit<DeletionMethods, 'apple'>,
	log: AuthLogger,
	apple?: DeletionRevocation
) {
	if (!deletionBodySchema.safeParse(ctx.body).success)
		throw new APIError('BAD_REQUEST', {
			message: 'Account deletion takes no password or token.',
		})

	const userId = await refuseStaleDeletion(
		ctx,
		bearerHooks,
		{ ...methods, apple: Boolean(apple) },
		log
	)

	if (apple) return await apple.revokeUserTokens(ctx.context, userId)

	const accounts = await ctx.context.internalAdapter.findAccounts(userId)

	if (accounts.some(({ providerId }) => providerId === APPLE_PROVIDER_ID))
		log(
			'warn',
			'[Account deletion] An Apple account is deleted without its Apple sign-in revoked: the API has no Apple key.'
		)

	return undefined
}

/** `beforeDelete`: runs the app's deletion step and answers its `ProNotCancelledError` as a 503 with its code and message, so the dialog can show it. */
export async function prepareUserDeletion(events: AuthEvents, userId: string) {
	try {
		await events.userDeleting(userId)
	} catch (error) {
		if (error instanceof ProNotCancelledError)
			throw new APIError('SERVICE_UNAVAILABLE', {
				code: error.code,
				message: error.message,
			})

		throw error
	}
}
