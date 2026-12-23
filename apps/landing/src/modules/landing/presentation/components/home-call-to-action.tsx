import type { LandingCtaLocation } from '@soonlane/analytics'
import { cn } from '@soonlane/ui/cn'
import { buttonVariants } from '@soonlane/ui/components/button'
import { APP_ORIGIN } from '../landing-environment.constants'
import { GetStartedButton } from './get-started-button'

interface HomeCallToActionProps {
	location: LandingCtaLocation
}

export function HomeCallToAction({
	location,
}: Readonly<HomeCallToActionProps>) {
	return (
		<>
			<a
				className={cn(
					buttonVariants({ size: 'lg' }),
					'signed-in:inline-flex hidden'
				)}
				href={`${APP_ORIGIN}/`}
			>
				Open app
			</a>

			<div className="signed-in:hidden contents">
				<GetStartedButton location={location} />
			</div>
		</>
	)
}
