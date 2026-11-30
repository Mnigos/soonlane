import { useNavigate } from '@tanstack/react-router'
import { APP_PATHS } from '../../../app-path.constants'
import { sendToDesktopHost } from '../../shell/helpers/desktop-host.helper'
import { useDockBadgeQuery } from '../hooks/use-dock-badge-query'
import { useToday } from '../hooks/use-today'
import { TaskComposer } from './composer/task-composer'

/** The window waits this long at most for typed Linear issues to pin, as closing it would cut them off. */
const PINNING_WAIT_MS = 5000

function growForSuggestions(isOpen: boolean) {
	sendToDesktopHost({ type: 'quick-add-suggestions', isOpen })
}

/** The desktop app's Quick Add window: the task composer on its own, due today like the global Add task. */
export function QuickAddPage() {
	const today = useToday()
	const navigate = useNavigate()

	useDockBadgeQuery()

	function finish() {
		if (!sendToDesktopHost({ type: 'quick-add-done' }))
			void navigate({ to: APP_PATHS.upcoming })
	}

	/** Closes once `pinning` settles or the wait runs out, whichever comes first, and only once. */
	function finishAfter(pinning?: Promise<void>) {
		if (!pinning) {
			finish()
			return
		}

		const wait = { isOver: false }
		const finishOnce = () => {
			if (wait.isOver) return

			wait.isOver = true
			finish()
		}
		setTimeout(finishOnce, PINNING_WAIT_MS)
		void pinning.then(finishOnce)
	}

	return (
		<main className="min-h-dvh bg-card">
			{today && (
				<TaskComposer
					className="my-0 rounded-none border-0"
					defaultDueDate={today}
					onCancel={finish}
					onCreated={finishAfter}
					onSuggestionsToggle={growForSuggestions}
					source="quick_add"
					today={today}
				/>
			)}
		</main>
	)
}
