import type { LinearIssue } from '@soonlane/contracts'
import { Effect } from 'effect'
import {
	isInLinearWorkspace,
	type LinearIssueQuery,
} from '../domain/linear-issue-query.helper'
import type { LinearAccount } from '../infrastructure/linear-account.repository'
import type { PinConnection } from '../infrastructure/linear-pin.repository'
import type { LinearApi } from './linear-api.port'

/** A read through one Linear connection: Linear's answer, lapsed when Linear no longer accepts its grant, or failed when Linear could not be read, which a Reconnect would not mend. */
export type ConnectionRead<T> =
	| { state: 'connected'; linked: LinearAccount; answer: T }
	| { state: 'lapsed'; linked: LinearAccount }
	| { state: 'failed'; linked: LinearAccount }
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

/** The issues a picker query names; a pasted issue link matches only in its own workspace, and a link to anything but an issue never reaches Linear. */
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
				.pipe(
					Effect.map(issue =>
						issue && isInLinearWorkspace(issue.url, query.workspace)
							? [issue]
							: []
					)
				)
		default:
			return Effect.succeed([])
	}
}

/** The pins a connection reads: those pinned through it, and every pin kept without a connection, since issue ids are unique across workspaces. */
export function readPinIds(pinned: PinConnection[], linked: LinearAccount) {
	return pinned
		.filter(
			({ linearAccountId }) =>
				linearAccountId === null || linearAccountId === linked.linearAccountId
		)
		.map(({ issueId }) => issueId)
}

/**
 * What a task's pin reads come to: the live issues, with their workspace's name once the owner has several connections; the pins to reconnect
 * (their connection lapsed or is gone, or the owner has none at all, or every connection lapsed, which names the first for pins kept without one); and the pins kept without a connection that Linear found, with the connection
 * that found them. A pin whose connection failed is in none and stays a stored link.
 */
export function toPinStatus(
	pinned: PinConnection[],
	accounts: LinearAccount[],
	reads: ConnectionRead<LinearIssue[]>[]
) {
	const connected = reads.filter(isConnected)
	const named = accounts.length > 1
	const linkedIds = new Set(accounts.map(linked => linked.linearAccountId))
	const unkeyed = new Set(
		pinned
			.filter(({ linearAccountId }) => linearAccountId === null)
			.map(({ issueId }) => issueId)
	)
	const lapsed = reads
		.filter(({ state }) => state === 'lapsed')
		.flatMap(({ linked }) =>
			pinned
				.filter(pin => pin.linearAccountId === linked.linearAccountId)
				.map(({ issueId }) => ({ issueId, connectionId: linked.id }))
		)
	const gone = pinned
		.filter(({ linearAccountId }) =>
			linearAccountId === null
				? accounts.length === 0
				: !linkedIds.has(linearAccountId)
		)
		.map(({ issueId }) => ({ issueId, connectionId: null }))
	const [firstRead] = reads
	const unkeyedLapsed =
		firstRead && reads.every(({ state }) => state === 'lapsed')
			? [...unkeyed].map(issueId => ({
					issueId,
					connectionId: firstRead.linked.id,
				}))
			: []

	return {
		issues: connected.flatMap(({ linked, answer }) =>
			answer.map(issue => ({
				...issue,
				workspace: named ? linked.workspace : null,
			}))
		),
		reconnect: [...lapsed, ...unkeyedLapsed, ...gone],
		found: connected.flatMap(({ linked, answer }) =>
			answer
				.filter(({ issueId }) => unkeyed.has(issueId))
				.map(({ issueId }) => ({
					issueId,
					linearAccountId: linked.linearAccountId,
				}))
		),
	}
}
