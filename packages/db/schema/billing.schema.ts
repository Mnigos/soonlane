import type { UserId } from '@soonlane/domain'
import {
	boolean,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from 'drizzle-orm/pg-core'
import { user } from './auth.schema'

/**
 * The local copy of a user's Stripe subscriptions, the Better Auth Stripe plugin's `subscription` model under a name that keeps it apart from
 * the calendar subscription. Stripe's webhooks write it through the plugin; the plan is read from it, never from Stripe. `status` is Stripe's.
 */
export const billingSubscription = pgTable(
	'billing_subscription',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		plan: text('plan').notNull(),
		referenceId: uuid('reference_id')
			.notNull()
			.$type<UserId>()
			.references(() => user.id, { onDelete: 'cascade' }),
		stripeCustomerId: text('stripe_customer_id'),
		stripeSubscriptionId: text('stripe_subscription_id'),
		status: text('status').notNull().default('incomplete'),
		periodStart: timestamp('period_start', { withTimezone: true }),
		periodEnd: timestamp('period_end', { withTimezone: true }),
		trialStart: timestamp('trial_start', { withTimezone: true }),
		trialEnd: timestamp('trial_end', { withTimezone: true }),
		cancelAtPeriodEnd: boolean('cancel_at_period_end').default(false),
		cancelAt: timestamp('cancel_at', { withTimezone: true }),
		canceledAt: timestamp('canceled_at', { withTimezone: true }),
		endedAt: timestamp('ended_at', { withTimezone: true }),
		seats: integer('seats'),
		billingInterval: text('billing_interval'),
		stripeScheduleId: text('stripe_schedule_id'),
	},
	table => [
		index('billing_subscription_reference_idx').on(table.referenceId),
		uniqueIndex('billing_subscription_stripe_subscription_key').on(
			table.stripeSubscriptionId
		),
	]
)
