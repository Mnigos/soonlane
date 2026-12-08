import { Effect, Layer } from 'effect'
import { PaymentProvider } from '../application/payment-provider.port'
import { PaymentProviderFailed } from '../domain/billing.errors'

/** No Stripe client on this server: a user with a Stripe customer cannot be deleted, so nobody keeps paying for an account that is gone. */
export const UnconfiguredPaymentProviderLive = Layer.succeed(
	PaymentProvider,
	PaymentProvider.of({
		deleteCustomer: () =>
			Effect.fail(new PaymentProviderFailed({ reason: 'notConfigured' })),
	})
)
