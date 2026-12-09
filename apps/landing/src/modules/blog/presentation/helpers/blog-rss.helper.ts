import { buildRss } from '@/modules/landing/presentation/helpers/rss.helper'
import { BLOG_DESCRIPTION, BLOG_TITLE, RSS_PATH } from '../blog.constants'
import { getPostPath } from './post.helper'
import { sortedPosts } from './sorted-posts.helper'

export function buildBlogRss() {
	return buildRss({
		title: BLOG_TITLE,
		path: '/blog',
		feedPath: RSS_PATH,
		description: BLOG_DESCRIPTION,
		items: sortedPosts.map(({ slug, title, date, description }) => ({
			title,
			path: getPostPath(slug),
			date,
			description,
		})),
	})
}
