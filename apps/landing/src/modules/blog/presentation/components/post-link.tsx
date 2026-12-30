import type { LandingCtaTarget } from '@soonlane/analytics'
import type { ComponentProps } from 'react'
import { getCtaHandlers } from '@/modules/analytics/presentation/helpers/landing-cta.helper'
import { ProseLink } from '@/modules/landing/presentation/components/prose-link'
import {
	GITHUB_URL,
	MAC_DOWNLOAD_URL,
} from '@/modules/landing/presentation/landing.constants'

/** Exact addresses, so a post's references into the repository, such as an ADR, are not calls to action. */
const CTA_TARGETS = new Map<string | undefined, LandingCtaTarget>([
	[MAC_DOWNLOAD_URL, 'mac_download'],
	[GITHUB_URL, 'github'],
])

/** A link in a post, counted when it downloads the Mac app or opens Soonlane's repository. */
export function PostLink(props: Readonly<ComponentProps<'a'>>) {
	const target = CTA_TARGETS.get(props.href)

	return (
		<ProseLink {...props} {...(target && getCtaHandlers(target, 'blog'))} />
	)
}
