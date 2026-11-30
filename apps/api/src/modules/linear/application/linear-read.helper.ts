import { Effect } from 'effect'
import type { LinearIssueQuery } from '../domain/linear-issue-query.helper'
import type { LinearAccount } from '../infrastructure/linear-account.repository'
import type { LinearApi } from './linear-api.port'

/** A read through one Linear connection: Linear's answer, or lapsed when Linear no longer accepts its grant. */
export type ConnectionRead<T> =
	| { state: 'connected'; linked: LinearAccount; answer: T }
	| { state: 'lapsed'; linked: LinearAccount }
export type ConnectedRead<T> = Extract<
	ConnectionRead<T>,
	{ state: 'connected' }
>

/** Every connection's read, or why there was none to read with. */
export type ConnectionReads<T> =
	| { state: 'notConfigured' }
	| { state: 'notConnected' }
	| { state: 'read'; reads: ConnectionRead<T>[] }

export function isConnected<T>(
	read: ConnectionRead<T>
): read is ConnectedRead<T> {
	return read.state === 'connected'
}

/** The issues a picker query names; a link to anything but an issue never reaches Linear. */
export function findMatching(
	linearApi: LinearApi['Service'],
	accessToken: string,
	query: LinearIssueQuery
) {
	switch (query.match) {
		case 'assigned':
			return linearApi.listAssignedIssues(accessToken)
		case 'search':
			return linearApi.searchIssues(accessToken, query.term)
		case 'link':
			return linearApi
				.findIssue(accessToken, query.identifier)
				.pipe(Effect.map(issue => (issue ? [issue] : [])))
		default:
			return Effect.succeed([])
	}
}
