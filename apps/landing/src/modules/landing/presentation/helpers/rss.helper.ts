import { toLandingUrl } from './seo.helper'
import { escapeXml } from './xml.helper'

/** One entry of a feed; `date` is `YYYY-MM-DD` and `description` is HTML, which feed readers render. */
export interface RssItem {
	title: string
	path: string
	date: string
	description: string
}

interface RssChannel {
	title: string
	path: string
	feedPath: string
	description: string
	items: readonly RssItem[]
}

function toItemElement({ title, path, date, description }: RssItem) {
	const link = escapeXml(toLandingUrl(path))

	return [
		'    <item>',
		`      <title>${escapeXml(title)}</title>`,
		`      <link>${link}</link>`,
		`      <guid isPermaLink="true">${link}</guid>`,
		`      <pubDate>${new Date(date).toUTCString()}</pubDate>`,
		`      <description>${escapeXml(description)}</description>`,
		'    </item>',
	].join('\n')
}

/** An RSS 2.0 document whose links are absolute URLs on `LANDING_URL`. */
export function buildRss({
	title,
	path,
	feedPath,
	description,
	items,
}: Readonly<RssChannel>) {
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
		'  <channel>',
		`    <title>${escapeXml(title)}</title>`,
		`    <link>${escapeXml(toLandingUrl(path))}</link>`,
		`    <description>${escapeXml(description)}</description>`,
		'    <language>en</language>',
		`    <atom:link href="${escapeXml(toLandingUrl(feedPath))}" rel="self" type="application/rss+xml" />`,
		...items.map(toItemElement),
		'  </channel>',
		'</rss>',
		'',
	].join('\n')
}
