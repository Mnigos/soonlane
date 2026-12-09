import { createFileRoute } from '@tanstack/react-router'
import { buildChangelogRss } from '../helpers/changelog-rss.helper'

export const Route = createFileRoute('/changelog/rss.xml')({
	server: {
		handlers: {
			GET: () =>
				new Response(buildChangelogRss(), {
					headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
				}),
		},
	},
})
