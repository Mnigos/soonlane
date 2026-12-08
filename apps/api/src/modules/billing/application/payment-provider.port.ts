import { Context, type Effect } from 'effect'
import type { PaymentProviderFailed } from '../domain/billing.errors'

/** Stripe, which sells Pro as merchant of record (ADR 0022); without Stripe keys every call fails with reason `notConfigured`. */
export class PaymentProvider extends Context.Service<
	PaymentProvider,
	{
		/** Deletes the Stripe customer, which cancels its subscriptions at once; succeeds for a customer Stripe no longer has. */
		readonly deleteCustomer: (
			customerId: string
		) => Effect.Effect<void, PaymentProviderFailed>
	}
>()('soonlane/PaymentProvider') {}
