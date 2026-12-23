import { captureOnRender } from '@soonlane/analytics/client'
import { LINEAR_COPY } from '@soonlane/app/linear/helpers/linear-copy.constants'
import { orpcQuery } from '@soonlane/app/rpc-query'
import {
	LINEAR_CONNECT_PATH,
	LINEAR_PROVIDER_ID,
	LINK_ERRORS,
} from '@soonlane/auth'
import { linkAccount } from '@soonlane/auth/client'
import type { LinearStatus } from '@soonlane/contracts'
import type { QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

/**
 * What `/linear` reads from its URL: `returned` once Linear sent the browser back, with Better Auth's `error` when nothing was linked and `known`, the
 * comma-separated ids of the connections the link started with; `reconnect` names a connection to replace.
 */
export interface LinearLinkSearch {
	error?: string
	returned?: boolean
	known?: string
	reconnect?: string
}

const LINK_ERROR_COPY: Record<string, string> = {
	[LINK_ERRORS.denied]: LINEAR_COPY.errorCancelled,
	[LINK_ERRORS.alreadyUsed]: LINEAR_COPY.errorTaken,
}

async function readStatus(queryClient: QueryClient) {
	try {
		return await queryClient.query({
			...orpcQuery.linear.status.queryOptions(),
			staleTime: 0,
		})
	} catch {
		return undefined
	}
}

/**
 * Tracks a finished link and returns its toast, which names the workspace the link added; a re-link of a connected workspace adds none, so it
 * reads "Linear connected" and is not tracked. The page leaves its `returned` URL before the event goes out, so a reload cannot send it again.
 */
function finishLink(status: LinearStatus | undefined, known = '') {
	if (status?.state !== 'connected') return LINEAR_COPY.errorConnect

	const knownIds = new Set(known.split(','))
	const added = status.connections.find(({ id }) => !knownIds.has(id))

	if (added)
		captureOnRender('linear_connected', {
			workspaceCount: status.connections.length,
		})

	return added?.workspace
		? LINEAR_COPY.toastWorkspaceConnected.replace(
				'{workspace}',
				added.workspace
			)
		: LINEAR_COPY.toastConnected
}

/** A lapsed connection is closed first, so the new link replaces it; `true` once the browser is on its way to Linear's consent screen. */
async function startLink(status: LinearStatus, lapsedId: string | undefined) {
	const known =
		status.state === 'connected'
			? status.connections.map(({ id }) => id).filter(id => id !== lapsedId)
			: []

	try {
		if (lapsedId) await orpcQuery.linear.disconnect.call({ id: lapsedId })

		const { error } = await linkAccount(
			LINEAR_PROVIDER_ID,
			`${LINEAR_CONNECT_PATH}?returned=true&known=${known.join(',')}`
		)

		return !error
	} catch {
		return false
	}
}

/**
 * The `/linear` page's whole job, run once in the browser: back from Linear it toasts how the link ended, and otherwise it links another workspace,
 * or with `reconnect` replaces that connection only when it lapsed, leaving a healthy one alone and refusing one Linear could not read. `true` once the browser is leaving for Linear; otherwise the page goes on to
 * Upcoming, whose toaster shows what was toasted here.
 */
export async function runLinearLink(
	queryClient: QueryClient,
	{ error, returned, known, reconnect }: Readonly<LinearLinkSearch>
) {
	const status = await readStatus(queryClient)

	if (returned) {
		toast(
			error
				? (LINK_ERROR_COPY[error] ?? LINEAR_COPY.errorConnect)
				: finishLink(status, known)
		)

		return false
	}
	if (status?.state === 'notConfigured') return false

	const replaced =
		status?.state === 'connected'
			? status.connections.find(({ id }) => id === reconnect)
			: undefined

	// Only a lapsed connection is closed first: a failed read says nothing about the grant, which a disconnect would revoke.
	const canLink = status !== undefined && replaced?.state !== 'failed'

	if (replaced?.state === 'connected') return false
	if (canLink && (await startLink(status, replaced?.id))) return true

	toast(LINEAR_COPY.errorConnect)

	return false
}
