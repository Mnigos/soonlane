import type { LinearIssueSearch } from '@soonlane/contracts'
import { cn } from '@soonlane/ui/cn'
import { useHostApp } from '../../../hooks/use-host-app'
import { PICKER_NOTE_CLASS } from '../../tasks/helpers/composer-chip.constants'
import { LINEAR_COPY } from '../helpers/linear-copy.constants'
import { toReconnectHref } from '../helpers/linear-reconnect.helper'

interface LinearSearchNotesProps {
	search: Extract<LinearIssueSearch, { state: 'connected' }> | undefined
	isError: boolean
}

/** The notes under the Linear picker's list: why it is empty or partial, and a Reconnect for each lapsed workspace beside the ones that answered. */
export function LinearSearchNotes({
	search,
	isError,
}: Readonly<LinearSearchNotesProps>) {
	const { linearConnectHref } = useHostApp()
	// A partial answer cannot claim there are no matches, so the load error stands alone.
	const isEmpty =
		search?.match !== 'otherLink' &&
		search?.issues.length === 0 &&
		!search.incomplete

	return (
		<>
			{search?.match === 'otherLink' && (
				<p className={PICKER_NOTE_CLASS}>{LINEAR_COPY.notAnIssueLink}</p>
			)}

			{isEmpty && <p className={PICKER_NOTE_CLASS}>{LINEAR_COPY.noResults}</p>}

			{(isError || search?.incomplete) && (
				<p className={PICKER_NOTE_CLASS}>{LINEAR_COPY.loadFailed}</p>
			)}

			{search?.lapsed.map(({ id, workspace }) => (
				<p className={cn(PICKER_NOTE_CLASS, 'gap-1.5')} key={id}>
					<span className="ph-mask truncate">
						{workspace ?? LINEAR_COPY.menuItem}
					</span>

					<a
						className="shrink-0 text-primary-text hover:underline focus-visible:underline"
						href={toReconnectHref(linearConnectHref, id)}
					>
						{LINEAR_COPY.reconnect}
					</a>
				</p>
			))}
		</>
	)
}
