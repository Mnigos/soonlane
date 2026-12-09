import { createFileRoute } from '@tanstack/react-router'
import { buildBlogRss } from '../helpers/blog-rss.helper'

export const Route = createFileRoute('/blog/rss.xml')({
	server: {
		handlers: {
			GET: () =>
				new Response(buildBlogRss(), {
					headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
				}),
		},
	},
})
