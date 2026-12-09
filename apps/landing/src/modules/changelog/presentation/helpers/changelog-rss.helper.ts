import { getReleaseAnchor } from '@soonlane/domain'
import { buildRss } from '@/modules/landing/presentation/helpers/rss.helper'
import { escapeXml } from '@/modules/landing/presentation/helpers/xml.helper'
import type { Release, ReleaseText } from '../../domain/release.types'
import { RELEASES } from '../../infrastructure/releases.constants'
import {
	CHANGELOG_DESCRIPTION,
	CHANGELOG_FEED_TITLE,
	CHANGELOG_RSS_PATH,
} from '../changelog.constants'

function toHtml(text: ReleaseText) {
	return text
		.map(({ text: segment, href }) =>
			href
				? `<a href="${escapeXml(href)}">${escapeXml(segment)}</a>`
				: escapeXml(segment)
		)
		.join('')
}

/** The summary written for users, or git-cliff's entries for a release without one, as the changelog page shows them. */
function toDescription({ summary, groups }: Release) {
	if (summary)
		return [
			...summary.paragraphs.map(paragraph => `<p>${toHtml(paragraph)}</p>`),
			...summary.areas.map(
				({ title, entries }) =>
					`<h3>${escapeXml(title)}</h3><ul>${entries.map(entry => `<li>${toHtml(entry)}</li>`).join('')}</ul>`
			),
		].join('')

	const entries = groups.flatMap(group => group.entries)

	return entries.length > 0
		? `<ul>${entries.map(({ text }) => `<li>${escapeXml(text)}</li>`).join('')}</ul>`
		: '<p>Improvements under the hood.</p>'
}

export function buildChangelogRss() {
	return buildRss({
		title: CHANGELOG_FEED_TITLE,
		path: '/changelog',
		feedPath: CHANGELOG_RSS_PATH,
		description: CHANGELOG_DESCRIPTION,
		items: RELEASES.map(release => ({
			title: `Soonlane ${release.version}`,
			path: `/changelog#${getReleaseAnchor(release.version)}`,
			date: release.date,
			description: toDescription(release),
		})),
	})
}
