import { formatDayMonthYear } from '@soonlane/domain'
import { createFileRoute } from '@tanstack/react-router'
import { buildPageHead } from '@/modules/landing/presentation/helpers/seo.helper'
import { SITE_NAME } from '@/modules/landing/presentation/landing.constants'
import {
	CHANGELOG_DESCRIPTION,
	CHANGELOG_FEED_TITLE,
	CHANGELOG_RSS_PATH,
} from '../changelog.constants'
import { ChangelogPage } from '../components/changelog-page'

export const Route = createFileRoute('/changelog')({
	loader: async () => {
		// A static import would put the whole changelog in the main bundle.
		const { RELEASES } = await import('../../infrastructure/releases.constants')

		return RELEASES
	},
	head: ({ loaderData }) => {
		const latest = loaderData?.[0]
		const { meta, links } = buildPageHead({
			title: `Changelog · ${SITE_NAME}`,
			description: latest
				? `${CHANGELOG_DESCRIPTION} The latest is ${latest.version}, released ${formatDayMonthYear(latest.date)}.`
				: CHANGELOG_DESCRIPTION,
			path: '/changelog',
		})

		return {
			meta,
			links: [
				...links,
				{
					rel: 'alternate',
					type: 'application/rss+xml',
					title: CHANGELOG_FEED_TITLE,
					href: CHANGELOG_RSS_PATH,
				},
			],
		}
	},
	component: ChangelogRoute,
})

function ChangelogRoute() {
	const releases = Route.useLoaderData()

	return <ChangelogPage releases={releases} />
}
