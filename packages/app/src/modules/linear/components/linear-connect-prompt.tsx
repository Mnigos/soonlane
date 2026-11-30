import { useHostApp } from '../../../hooks/use-host-app'
import { LINEAR_COPY } from '../helpers/linear-copy.constants'
import { toReconnectHref } from '../helpers/linear-reconnect.helper'

interface LinearConnectPromptProps {
	/** The lapsed connection to replace; without it the button connects a workspace. */
	lapsedId?: string
}

/** What the Linear picker shows without a connection Linear accepts: why to connect and a button to the `/linear` page. */
export function LinearConnectPrompt({
	lapsedId,
}: Readonly<LinearConnectPromptProps>) {
	const { linearConnectHref } = useHostApp()

	return (
		<div className="px-4 pt-4.5 pb-4">
			<p className="text-label text-secondary-foreground">
				{LINEAR_COPY.connectPrompt}
			</p>

			<p className="mt-1 text-caption text-faint-foreground">
				{LINEAR_COPY.connectHint}
			</p>

			<a
				className="mt-3.5 inline-flex h-8 items-center rounded-md bg-primary px-3 text-label font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
				href={
					lapsedId
						? toReconnectHref(linearConnectHref, lapsedId)
						: linearConnectHref
				}
			>
				{lapsedId ? LINEAR_COPY.reconnect : LINEAR_COPY.connectButton}
			</a>
		</div>
	)
}
