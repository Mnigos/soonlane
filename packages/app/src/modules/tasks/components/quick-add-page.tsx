import { useNavigate } from '@tanstack/react-router'
import { type RefObject, useCallback, useRef } from 'react'
import { APP_PATHS } from '../../../app-path.constants'
import { getHostPorts } from '../../../host-ports.client'
import { sendToDesktopHost } from '../../shell/helpers/desktop-host.helper'
import { useDockBadgeQuery } from '../hooks/use-dock-badge-query'
import { useToday } from '../hooks/use-today'
import { TaskComposer } from './composer/task-composer'

type PendingClose = RefObject<(() => void) | undefined>

/** The window waits this long at most for typed Linear issues to pin, as closing it would cut them off. */
const PINNING_WAIT_MS = 5000

function growForSuggestions(isOpen: boolean) {
	sendToDesktopHost({ type: 'quick-add-suggestions', isOpen })
}

/** Stops the close a save is waiting on; its pinning may finish in the background. */
function cancelPendingClose(pendingClose: PendingClose) {
	pendingClose.current?.()
	pendingClose.current = undefined
}

/**
 * The desktop app's Quick Add window: the task composer on its own, due today like the global Add task. A save that
 * pins typed Linear issues closes it once they settle; a dismissal, the window coming back (focus or the host's resume
 * signal) or typing the next task cancels that close, so it never hides a later session.
 */
export function QuickAddPage() {
	const today = useToday()
	const navigate = useNavigate()
	const pendingClose: PendingClose = useRef(undefined)
	const followSessions = useCallback((main: HTMLElement | null) => {
		if (!main) return undefined

		const cancel = () => cancelPendingClose(pendingClose)
		const unsubscribeFromResume = getHostPorts().subscribeToResume(cancel)
		window.addEventListener('focus', cancel)

		return () => {
			unsubscribeFromResume()
			window.removeEventListener('focus', cancel)
		}
	}, [])

	useDockBadgeQuery()

	function finish() {
		if (!sendToDesktopHost({ type: 'quick-add-done' }))
			void navigate({ to: APP_PATHS.upcoming })
	}

	function dismiss() {
		cancelPendingClose(pendingClose)
		finish()
	}

	/** Closes once `pinning` settles or the wait runs out, unless a later session cancelled it first. */
	function finishAfter(pinning?: Promise<void>) {
		cancelPendingClose(pendingClose)
		if (!pinning) {
			finish()
			return
		}

		const close = () => {
			if (pendingClose.current !== stop) return

			cancelPendingClose(pendingClose)
			finish()
		}
		const timer = setTimeout(close, PINNING_WAIT_MS)
		const stop = () => clearTimeout(timer)
		pendingClose.current = stop
		void pinning.then(close)
	}

	return (
		<main
			className="min-h-dvh bg-card"
			onInput={() => cancelPendingClose(pendingClose)}
			ref={followSessions}
		>
			{today && (
				<TaskComposer
					className="my-0 rounded-none border-0"
					defaultDueDate={today}
					onCancel={dismiss}
					onCreated={finishAfter}
					onSuggestionsToggle={growForSuggestions}
					source="quick_add"
					today={today}
				/>
			)}
		</main>
	)
}
