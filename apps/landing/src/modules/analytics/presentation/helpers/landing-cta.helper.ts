import type { LandingCtaLocation, LandingCtaTarget } from '@soonlane/analytics'
import { capture } from '@soonlane/analytics/client'
import type { MouseEvent } from 'react'
import { carryCampaignParams } from './campaign-link.helper'

/** `MouseEvent.button` of the wheel; a right click also fires `auxclick`, but follows nothing. */
const MIDDLE_BUTTON = 1

/** The link handlers that count a call to action as it is followed, in this tab or, with a middle click, in a new one. */
export function getCtaHandlers(
	target: LandingCtaTarget,
	location: LandingCtaLocation
) {
	const track = () => capture('landing_cta_clicked', { target, location })

	return {
		onClick: track,
		onAuxClick: ({ button }: MouseEvent<HTMLAnchorElement>) => {
			if (button === MIDDLE_BUTTON) track()
		},
	}
}

/** `getCtaHandlers` for a link to the app's sign-in, which also takes the page's campaign tags along. */
export function getSignInHandlers(location: LandingCtaLocation) {
	const { onClick, onAuxClick } = getCtaHandlers('sign_in', location)

	return {
		onClick: (event: MouseEvent<HTMLAnchorElement>) => {
			carryCampaignParams(event)
			onClick()
		},
		onAuxClick: (event: MouseEvent<HTMLAnchorElement>) => {
			carryCampaignParams(event)
			onAuxClick(event)
		},
	}
}
