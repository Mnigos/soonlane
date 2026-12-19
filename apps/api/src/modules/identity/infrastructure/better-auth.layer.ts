import { hasAnalyticsConsent } from '@soonlane/analytics'
import {
	MOBILE_APP,
	MOBILE_APP_HEADER,
	ProNotCancelledError,
} from '@soonlane/auth'
import {
	type AuthLogLevel,
	createAuth,
	readStoredOAuthToken,
	serveMcpRequest,
	refreshStoredOAuthToken,
} from '@soonlane/auth/server'
import { findDriverErrorCode } from '@soonlane/db'
import { userIdSchema } from '@soonlane/domain'
import { Effect, Layer, Redacted } from 'effect'
import {
	Analytics,
	AnalyticsConsent,
} from '@/modules/analytics/application/analytics.port'
import { AnalyticsService } from '@/modules/analytics/application/analytics.service'
import { toErrorName } from '@/modules/analytics/domain/error-name.helper'
import { BillingService } from '@/modules/billing/application/billing.service'
import { Email } from '@/modules/email/application/email.port'
import { AppConfig } from '@/platform/config/app.config'
import { Db } from '@/platform/db/db.layer'
import { Auth } from '../application/auth.port'

const LOG_BY_LEVEL = {
	debug: Effect.logDebug,
	info: Effect.logInfo,
	warn: Effect.logWarning,
	error: Effect.logError,
} as const satisfies Record<
	AuthLogLevel,
	(...message: readonly unknown[]) => Effect.Effect<void>
>
function withRequestConsent(cookiePrefix: string, headers?: Headers) {
	return Effect.provideService(
		AnalyticsConsent,
		headers ? hasAnalyticsConsent(headers, cookiePrefix) : false
	)
}

export const BetterAuthLive = Layer.effect(
	Auth,
	Effect.gen(function* () {
		const config = yield* AppConfig
		const db = yield* Db
		const analytics = yield* Analytics
		const analyticsService = yield* AnalyticsService
		const billing = yield* BillingService
		const email = yield* Email
		const context = yield* Effect.context()
		const auth = createAuth({
			database: db.database,
			baseUrl: config.baseUrl,
			appUrl: config.appUrl,
			trustedOrigins: config.trustedOrigins,
			trustExpoGo: config.environment === 'development',
			cookiePrefix: config.cookiePrefix,
			cookieDomain: config.cookieDomain,
			secret: Redacted.value(config.authSecret),
			allowedEmails: config.allowedEmails,
			google: config.google && {
				clientId: config.google.clientId,
				clientSecret: Redacted.value(config.google.clientSecret),
			},
			apple: config.apple && {
				teamId: config.apple.teamId,
				keyId: Redacted.value(config.apple.keyId),
				privateKey: Redacted.value(config.apple.privateKey),
			},
			emailCode: config.email && {
				send: async mail => {
					Effect.runForkWith(context)(email.sendSignInCode(mail))
				},
				review: config.storeReview && {
					email: config.storeReview.email,
					code: Redacted.value(config.storeReview.code),
				},
			},
			todoist: config.todoist && {
				clientId: config.todoist.clientId,
				clientSecret: Redacted.value(config.todoist.clientSecret),
			},
			linear: config.linear && {
				clientId: config.linear.clientId,
				clientSecret: Redacted.value(config.linear.clientSecret),
			},
			dynamicMcpRegistration: config.dynamicMcpRegistration,
			log: (level, ...message) =>
				Effect.runSyncWith(context)(LOG_BY_LEVEL[level](...message)),
			captureError: error =>
				Effect.runSyncWith(context)(analytics.captureException(error)),
			events: {
				userCreated: async ({ id, createdAt }, headers) =>
					await Effect.runPromiseWith(context)(
						analytics
							.capture(userIdSchema.parse(id), 'user_signed_up', {
								$set_once: {
									createdAt: createdAt.toISOString(),
									signupDate: createdAt.toISOString().slice(0, 10),
								},
							})
							.pipe(withRequestConsent(config.cookiePrefix, headers))
					),
				sessionCreated: async (userId, method, headers) =>
					await Effect.runPromiseWith(context)(
						analytics
							.capture(userIdSchema.parse(userId), 'user_signed_in', { method })
							.pipe(withRequestConsent(config.cookiePrefix, headers))
					),
				// Stripe last: a refusal there keeps the account, and the sweep drops the person deletion of an account that stayed.
				userDeleting: async userId =>
					await Effect.runPromiseWith(context)(
						Effect.gen(function* () {
							const ownerId = userIdSchema.parse(userId)

							yield* analyticsService.schedulePersonDeletion(ownerId)
							yield* billing.deleteCustomer(ownerId)
						}).pipe(
							Effect.tapError(error =>
								error._tag === 'PaymentProviderFailed'
									? Effect.logWarning(
											'Account deletion refused: the Stripe customer was not deleted',
											error.reason
										)
									: Effect.void
							),
							// Only the name: driver errors embed SQL parameters, and Better Auth logs what a hook throws.
							Effect.mapError(error =>
								error._tag === 'PaymentProviderFailed'
									? new ProNotCancelledError()
									: new Error(error._tag)
							)
						)
					),
			},
		})

		return Auth.of({
			handle: async request => {
				try {
					const response = await auth.handler(request)

					// With `onAPIError.throw`, Better Auth no longer logs the 500 answers it makes itself.
					if (response.status >= 500)
						Effect.runSyncWith(context)(
							Effect.logError('Auth request answered', response.status)
						)

					return response
				} catch (error) {
					const code = findDriverErrorCode(error)

					await Effect.runPromiseWith(context)(
						Effect.logError(
							'Auth request failed',
							toErrorName(error),
							...(code ? [code] : [])
						).pipe(Effect.andThen(analytics.captureException(error)))
					)

					return new Response(null, { status: 500 })
				}
			},
			readStoredToken: async stored => await readStoredOAuthToken(auth, stored),
			serveMcpRequest: async (request, serve) =>
				await serveMcpRequest(auth, {
					baseUrl: config.baseUrl,
					request,
					serve: async ({ userId, ...token }) => {
						const ownerId = userIdSchema.safeParse(userId)

						return ownerId.success
							? await serve({ ...token, ownerId: ownerId.data })
							: undefined
					},
				}),
			refreshStoredToken: async (userId, accountId) =>
				await refreshStoredOAuthToken(auth, userId, accountId),
			signInMethods: {
				google: Boolean(config.google),
				emailCode: Boolean(config.email),
				apple: Boolean(config.apple),
			},
			getSession: async headers => {
				const { headers: responseHeaders, response: result } =
					await auth.api.getSession({
						headers,
						// The phone keeps refreshed cookies only from the auth client's own calls, so the app's API calls never refresh the session.
						query: {
							disableRefresh: headers.get(MOBILE_APP_HEADER) === MOBILE_APP,
						},
						returnHeaders: true,
					})
				const setCookies = responseHeaders.getSetCookie()

				if (!result) return { session: null, setCookies }

				return {
					session: {
						user: {
							id: userIdSchema.parse(result.user.id),
							email: result.user.email,
							name: result.user.name,
							emailVerified: result.user.emailVerified,
							image: result.user.image ?? undefined,
						},
					},
					setCookies,
				}
			},
		})
	})
)
