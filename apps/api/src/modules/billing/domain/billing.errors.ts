import { PRO_REQUIRED_MESSAGE } from '@soonlane/domain'
import { Data } from 'effect'

/** The account is on the free plan; the gate on an integration's procedures fails with it. */
export class ProRequired extends Data.TaggedError('ProRequired') {
	readonly code = 'PRO_REQUIRED'

	override get message() {
		return PRO_REQUIRED_MESSAGE
	}
}

/** Stripe did not do what was asked; `reason` is `notConfigured`, an HTTP status or an error name, never a Stripe id or message. */
export class PaymentProviderFailed extends Data.TaggedError(
	'PaymentProviderFailed'
)<{ readonly reason: string }> {}
