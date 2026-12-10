import { billingSubscription, user } from '@soonlane/db'
import type { UserId } from '@soonlane/domain'
import { and, eq, gt, inArray, isNull, or } from 'drizzle-orm'
import { Context, Effect, Layer } from 'effect'
import type { DbError } from '@/platform/db/db.errors'
import { Db } from '@/platform/db/db.layer'
import { PRO_SUBSCRIPTION_STATUSES } from '../domain/billing-subscription.constants'

/** Reads only: the Stripe plugin writes `billing_subscription` and `user.stripe_customer_id` from Stripe's webhooks. */
export class BillingSubscriptionRepository extends Context.Service<
	BillingSubscriptionRepository,
	{
		/** One of the owner's subscriptions that makes them Pro at `now`: a Pro status, no `cancel_at` reached and no cancellation at a period end that has passed; the dates end Pro on time even when `customer.subscription.deleted` is missed. */
		readonly findPro: (
			ownerId: UserId,
			now: Date
		) => Effect.Effect<{ id: string } | undefined, DbError>
		/** The owner's Stripe customer, `null` until their first checkout. */
		readonly findCustomer: (
			ownerId: UserId
		) => Effect.Effect<{ stripeCustomerId: string | null } | undefined, DbError>
	}
>()('soonlane/BillingSubscriptionRepository') {}

export const BillingSubscriptionRepositoryLive = Layer.effect(
	BillingSubscriptionRepository,
	Effect.gen(function* () {
		const db = yield* Db

		return BillingSubscriptionRepository.of({
			findPro: (ownerId, now) =>
				db.run('BillingSubscriptionRepository.findPro', async database => {
					const [row] = await database
						.select({ id: billingSubscription.id })
						.from(billingSubscription)
						.where(
							and(
								eq(billingSubscription.referenceId, ownerId),
								inArray(billingSubscription.status, PRO_SUBSCRIPTION_STATUSES),
								or(
									isNull(billingSubscription.cancelAt),
									gt(billingSubscription.cancelAt, now)
								),
								or(
									isNull(billingSubscription.cancelAtPeriodEnd),
									eq(billingSubscription.cancelAtPeriodEnd, false),
									isNull(billingSubscription.periodEnd),
									gt(billingSubscription.periodEnd, now)
								)
							)
						)
						.limit(1)

					return row
				}),
			findCustomer: ownerId =>
				db.run('BillingSubscriptionRepository.findCustomer', async database => {
					const [row] = await database
						.select({ stripeCustomerId: user.stripeCustomerId })
						.from(user)
						.where(eq(user.id, ownerId))

					return row
				}),
		})
	})
)
