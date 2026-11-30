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

/** What `/linear` reads from its URL: `returned` once Linear sent the browser back, with Better Auth's `error` when nothing was linked; `reconnect` names a connection to replace. */
export interface LinearLinkSearch {
	error?: string
	returned?: boolean
	reconnect?: string
}

const LINK_ERROR_COPY: Record<string, string> = {
	[LINK_ERRORS.denied]: LINEAR_COPY.errorCancelled,
	[LINK_ERRORS.alreadyUsed]: LINEAR_COPY.errorTaken,
	[LINK_ERRORS.alreadyLinked]: LINEAR_COPY.errorWorkspaceTaken,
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

/** The newest connection's workspace, the one a link that just came back added. */
function toConnectedToast(status: LinearStatus | undefined) {
	if (status?.state !== 'connected') return LINEAR_COPY.errorConnect

	const workspace = status.connections.at(-1)?.workspace

	return workspace
		? LINEAR_COPY.toastWorkspaceConnected.replace('{workspace}', workspace)
		: LINEAR_COPY.toastConnected
}

/** A lapsed connection is closed first, so the new link replaces it; `true` once the browser is on its way to Linear's consent screen. */
async function startLink(lapsedId: string | undefined) {
	try {
		if (lapsedId) await orpcQuery.linear.disconnect.call({ id: lapsedId })

		const { error } = await linkAccount(
			LINEAR_PROVIDER_ID,
			`${LINEAR_CONNECT_PATH}?returned=true`
		)

		return !error
	} catch {
		return false
	}
}

/**
 * The `/linear` page's whole job, run once in the browser: back from Linear it toasts how the link ended, and otherwise it links another workspace,
 * or with `reconnect` replaces that connection unless it is healthy. `true` once the browser is leaving for Linear; otherwise the page goes on to
 * Upcoming, whose toaster shows what was toasted here.
 */
export async function runLinearLink(
	queryClient: QueryClient,
	{ error, returned, reconnect }: Readonly<LinearLinkSearch>
) {
	const status = await readStatus(queryClient)

	if (returned) {
		toast(
			error
				? (LINK_ERROR_COPY[error] ?? LINEAR_COPY.errorConnect)
				: toConnectedToast(status)
		)

		return false
	}
	if (status?.state === 'notConfigured') return false

	const replaced =
		status?.state === 'connected'
			? status.connections.find(({ id }) => id === reconnect)
			: undefined

	if (replaced?.state === 'connected') return false
	if (status && (await startLink(replaced?.id))) return true

	toast(LINEAR_COPY.errorConnect)

	return false
}
