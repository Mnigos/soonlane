import { oc } from '@orpc/contract'
import {
	LINEAR_PINS_PER_TASK_MAX,
	linearConnectionIdSchema,
	taskIdSchema,
} from '@soonlane/domain'
import { z } from 'zod'
import { authErrors } from './auth.errors'
import { linearIssueSchema } from './linear-issue.schemas'
import { taskSchema } from './task.schemas'
import { taskErrors } from './tasks.contract'

/** The answers a Linear read gives without a connection; `notConfigured`: this server has no Linear app. */
const unconnectedSchemas = [
	z.object({ state: z.literal('notConfigured') }),
	z.object({ state: z.literal('notConnected') }),
] as const

/**
 * One Linear workspace the user connected; `id` names the connection to Disconnect or Reconnect. `workspace` is its name as last read, `null` before
 * the first read; `lapsed`: Linear no longer accepts the stored grant, such as a refresh token unused for 30 days; `failed`: Linear could not be read
 * this time, which a Reconnect would not mend.
 */
export const linearConnectionSchema = z.object({
	id: linearConnectionIdSchema,
	workspace: z.string().nullable(),
	state: z.enum(['connected', 'lapsed', 'failed']),
})
export type LinearConnection = z.infer<typeof linearConnectionSchema>

/** `connected` lists every connection in the order they were linked, lapsed and failed ones too. */
export const linearStatusSchema = z.discriminatedUnion('state', [
	...unconnectedSchemas,
	z.object({
		state: z.literal('connected'),
		connections: z.array(linearConnectionSchema).min(1),
	}),
])
export type LinearStatus = z.infer<typeof linearStatusSchema>

/** An issue with its workspace's name, for the picker and pinned chips; `null` while the user has one connection or before its name was read. */
export const linearFoundIssueSchema = linearIssueSchema.extend({
	workspace: z.string().nullable(),
})
export type LinearFoundIssue = z.infer<typeof linearFoundIssueSchema>

/**
 * Results from every connection Linear answered, in link order, with the lapsed ones to reconnect and `incomplete` when one could not be read; `lapsed`
 * once every connection lapsed, with the first one's `connectionId`. It fails only when every connection could not be read.
 * `match` says what the query was: empty (`assigned`), text (`search`), an issue's identifier or link (`link`), or a link to anything else (`otherLink`, never sent to Linear).
 */
export const linearIssueSearchSchema = z.discriminatedUnion('state', [
	...unconnectedSchemas,
	z.object({
		state: z.literal('lapsed'),
		connectionId: linearConnectionIdSchema,
	}),
	z.object({
		state: z.literal('connected'),
		match: z.enum(['assigned', 'search', 'link', 'otherLink']),
		issues: z.array(linearFoundIssueSchema),
		lapsed: z.array(linearConnectionSchema.pick({ id: true, workspace: true })),
		incomplete: z.boolean(),
	}),
])
export type LinearIssueSearch = z.infer<typeof linearIssueSearchSchema>

/**
 * A task's pins as Linear reads them now, each through the connection it was pinned through, and one kept without a connection through every
 * connection; leaves out an issue Linear no longer shows the user or could not read. `reconnect` names the pins whose connection lapsed (its
 * `connectionId`) or is gone, or all of them while the user has no connection (`null`).
 */
export const linearIssuesSchema = z.object({
	issues: z.array(linearFoundIssueSchema),
	reconnect: z.array(
		z.object({
			issueId: z.string(),
			connectionId: linearConnectionIdSchema.nullable(),
		})
	),
})
export type LinearIssues = z.infer<typeof linearIssuesSchema>

export const linearConnectionInputSchema = z.object({
	id: linearConnectionIdSchema,
})
export type LinearConnectionInput = z.infer<typeof linearConnectionInputSchema>

/** Empty lists the user's open assigned issues; an identifier or an issue's link names one issue; anything else is Linear's search. */
export const linearIssueSearchInputSchema = z.object({
	query: z.string().trim().max(500),
})

export const linearPinInputSchema = z.object({
	id: taskIdSchema,
	issueId: z.string().min(1),
})
export type LinearPinInput = z.infer<typeof linearPinInputSchema>

const linearReadErrors = {
	...authErrors,
	BAD_GATEWAY: { message: 'Linear could not be read.' },
}

export const linearContract = {
	/** Reads each connection's workspace name from Linear, refreshing an access token first when it is about to expire. */
	status: oc.errors(linearReadErrors).output(linearStatusSchema),
	/** Revokes one connection's grant at Linear and removes it, leaving the others; without it it does nothing. Fails, keeping the connection, while Linear has not confirmed the revocation. */
	disconnect: oc
		.errors({
			...authErrors,
			NOT_IMPLEMENTED: { message: 'Linear is not set up.' },
			SERVICE_UNAVAILABLE: {
				message: 'The Linear connection could not be closed.',
			},
		})
		.input(linearConnectionInputSchema)
		.output(z.void()),
	/** The picker's list, from every connected workspace: the user's open issues assigned to them for an empty query, the issue an identifier or link names, or Linear's search. */
	searchIssues: oc
		.errors(linearReadErrors)
		.input(linearIssueSearchInputSchema)
		.output(linearIssueSearchSchema),
	/** The current title and status of a task's pins, in one Linear request per connection that holds some; a task the user lacks has none. */
	listIssues: oc
		.errors(linearReadErrors)
		.input(z.object({ id: taskIdSchema }))
		.output(linearIssuesSchema),
	/** Reads the issue, by id or identifier, in the first connected workspace that has it and pins it as it reads now; pinning it again refreshes the stored title. `NOT_FOUND` is the task's, or an issue no connected workspace shows the user; `BAD_GATEWAY` when none had it and one could not be read. */
	pin: oc
		.errors({
			...taskErrors,
			...linearReadErrors,
			PRECONDITION_FAILED: { message: 'Linear is not connected.' },
			CONFLICT: {
				message: `A task can pin up to ${LINEAR_PINS_PER_TASK_MAX} Linear issues.`,
			},
		})
		.input(linearPinInputSchema)
		.output(z.object({ task: taskSchema })),
	/** Needs no connection; an issue the task has not pinned changes nothing. */
	unpin: oc
		.errors(taskErrors)
		.input(linearPinInputSchema)
		.output(z.object({ task: taskSchema })),
}
