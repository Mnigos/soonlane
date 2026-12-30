import type { LandingCtaLocation } from '@soonlane/analytics'
import { buttonVariants } from '@soonlane/ui/components/button'
import { getSignInHandlers } from '@/modules/analytics/presentation/helpers/landing-cta.helper'
import { APP_ORIGIN } from '../landing-environment.constants'
import { TermsAgreement } from './terms-agreement'

interface GetStartedButtonProps {
	location: LandingCtaLocation
	compact?: boolean
}

export function GetStartedButton({
	location,
	compact = false,
}: Readonly<GetStartedButtonProps>) {
	const button = (
		<a
			className={buttonVariants({ size: compact ? 'sm' : 'lg' })}
			href={`${APP_ORIGIN}/login`}
			{...getSignInHandlers(location)}
		>
			Get started
		</a>
	)

	if (compact) return button

	return (
		<div className="flex flex-col items-start gap-3">
			{button}

			<TermsAgreement />
		</div>
	)
}
