import type { Plan, UserId } from '@soonlane/domain'
import { Clock, Context, Effect, Layer } from 'effect'
import { AppConfig } from '@/platform/config/app.config'
import type { DbError } from '@/platform/db/db.errors'
import type { PaymentProviderFailed } from '../domain/billing.errors'
import { BillingSubscriptionRepository } from '../infrastructure/billing-subscription.repository'
import { PaymentProvider } from './payment-provider.port'

export class BillingService extends Context.Service<
	BillingService,
	{
		/** From the local copy only, never from Stripe; `pro` for everyone while billing is not configured (no Stripe keys). */
		readonly getPlan: (ownerId: UserId) => Effect.Effect<Plan, DbError>
		/** Deletes the owner's Stripe customer, cancelling their subscription at once, before their account is deleted; nothing for an owner who never checked out. */
		readonly deleteCustomer: (
			ownerId: UserId
		) => Effect.Effect<void, DbError | PaymentProviderFailed>
	}
>()('soonlane/BillingService') {}

export const BillingServiceLive = Layer.effect(
	BillingService,
	Effect.gen(function* () {
		const repository = yield* BillingSubscriptionRepository
		const paymentProvider = yield* PaymentProvider
		const { stripe } = yield* AppConfig

		const getPlan = Effect.fn('BillingService.getPlan')(function* (
			ownerId: UserId
		) {
			if (!stripe) return 'pro' as const

			const now = new Date(yield* Clock.currentTimeMillis)
			const subscription = yield* repository.findPro(ownerId, now)

			return subscription ? ('pro' as const) : ('free' as const)
		})

		const deleteCustomer = Effect.fn('BillingService.deleteCustomer')(
			function* (ownerId: UserId) {
				const customer = yield* repository.findCustomer(ownerId)

				if (!customer?.stripeCustomerId) return

				yield* paymentProvider.deleteCustomer(customer.stripeCustomerId)
			}
		)

		return BillingService.of({ getPlan, deleteCustomer })
	})
)
