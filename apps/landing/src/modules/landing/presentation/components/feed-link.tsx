import { Rss } from 'lucide-react'

interface FeedLinkProps {
	href: string
}

/** A quiet "RSS feed" link beside a page's heading; a plain `<a>`, since the router would treat the feed as a page. */
export function FeedLink({ href }: Readonly<FeedLinkProps>) {
	return (
		<a
			className="inline-flex shrink-0 items-center gap-1.5 rounded-sm text-label text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
			href={href}
			type="application/rss+xml"
		>
			<Rss aria-hidden className="size-4" />
			RSS feed
		</a>
	)
}
