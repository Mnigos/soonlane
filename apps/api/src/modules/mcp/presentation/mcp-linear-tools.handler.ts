import type { McpServer } from '@modelcontextprotocol/server'
import {
	linearIssueSearchInputSchema,
	linearPinInputSchema,
	pinLinearIssueToolInputSchema,
	searchLinearIssuesToolInputSchema,
	taskIdInputSchema,
	taskIdToolInputSchema,
	unpinLinearIssueToolInputSchema,
} from '@soonlane/contracts'
import { LINEAR_PINS_PER_TASK_MAX } from '@soonlane/domain'
import { Effect } from 'effect'
import { LinearService } from '@/modules/linear/application/linear.service'
import { TasksService } from '@/modules/tasks/application/tasks.service'
import { type CreateMcpServerOptions, parseInput } from './mcp-tool.helper'

/** Reads Linear, which answers differently as issues change; nothing here writes to Linear. */
const READS_LINEAR = {
	readOnlyHint: true,
	idempotentHint: true,
	openWorldHint: true,
}
/** A search without a usable Linear setup answers a state rather than an error, so the agent can tell the user what to do. */
const UNCONNECTED =
	'`state` is `notConfigured` when this server has no Linear app and `notConnected` when the user connected no Linear workspace; they connect one from the user menu in the app.'

/** The Linear tools `tasks:read` registers, each doing what its `linear.*` procedure does with the grant's owner. */
export function registerLinearReadTools(
	server: McpServer,
	{ grant, run }: CreateMcpServerOptions
) {
	const { ownerId } = grant

	server.registerTool(
		'search_linear_issues',
		{
			title: 'Search Linear issues',
			description: `Searches every Linear workspace the user connected: an empty query lists their open issues assigned to them, an issue's identifier (ENG-123) or Linear link finds that issue, and other text is Linear's search. With \`state\` \`connected\`, \`match\` says how the query was read (\`otherLink\` is a link to anything but an issue, never sent to Linear), \`issues\` holds each issue with its \`issueId\`, identifier, title, link, status and workspace name (null while the user has one workspace), \`lapsed\` lists workspaces to reconnect in the app and \`incomplete\` is true when one could not be read. \`state\` \`lapsed\` means every workspace needs reconnecting. ${UNCONNECTED} Pin an issue to a task with pin_linear_issue.`,
			inputSchema: searchLinearIssuesToolInputSchema,
			annotations: READS_LINEAR,
		},
		async args =>
			await run(
				'search_linear_issues',
				Effect.gen(function* () {
					const { query } = yield* parseInput(
						linearIssueSearchInputSchema,
						args
					)
					const linearService = yield* LinearService

					return yield* linearService.searchIssues(ownerId, query)
				})
			)
	)

	server.registerTool(
		'list_linear_issues',
		{
			title: "List a task's Linear issues",
			description:
				"The Linear issues pinned to one of the user's tasks, with their current title and status read from Linear now; a task's `linearPins` hold them as they read when pinned. Leaves out an issue Linear no longer shows the user or could not read. `reconnect` names the pins whose workspace needs reconnecting in the app (`connectionId` null while the user has no Linear connection). A task without pins answers empty lists. Answers not found for an id that is not one of the user's tasks.",
			inputSchema: taskIdToolInputSchema,
			annotations: READS_LINEAR,
		},
		async args =>
			await run(
				'list_linear_issues',
				Effect.gen(function* () {
					const { id } = yield* parseInput(taskIdInputSchema, args)
					const tasksService = yield* TasksService
					const linearService = yield* LinearService

					// `linear.listIssues` answers an unknown task with no pins; an agent needs to tell a wrong id from an empty task.
					yield* tasksService.get(ownerId, id)

					return yield* linearService.listIssues(ownerId, id)
				})
			)
	)
}

/** The Linear tools `tasks:write` adds. They change only the task's pins: Soonlane never writes to Linear. */
export function registerLinearWriteTools(
	server: McpServer,
	{ grant, run }: CreateMcpServerOptions
) {
	const { ownerId } = grant

	server.registerTool(
		'pin_linear_issue',
		{
			title: 'Pin a Linear issue to a task',
			description: `Pins a Linear issue, by its identifier (ENG-123) or Linear id, to one of the user's tasks and returns the task; the first connected workspace that has the issue wins. The pin keeps the issue's identifier, title and link as Linear reads them now, and pinning it again refreshes them. A task holds at most ${LINEAR_PINS_PER_TASK_MAX} pins (conflict past that). Answers not found for an id that is not one of the user's tasks or an issue no connected workspace shows the user, and that Linear is not connected when the user has no usable connection. Use search_linear_issues to find an issue.`,
			inputSchema: pinLinearIssueToolInputSchema,
			annotations: {
				readOnlyHint: false,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: true,
			},
		},
		async args =>
			await run(
				'pin_linear_issue',
				Effect.gen(function* () {
					const { id, issueId } = yield* parseInput(linearPinInputSchema, args)
					const linearService = yield* LinearService

					return { task: yield* linearService.pin(ownerId, id, issueId) }
				})
			)
	)

	server.registerTool(
		'unpin_linear_issue',
		{
			title: 'Unpin a Linear issue from a task',
			description:
				"Removes a pinned Linear issue from one of the user's tasks and returns the task; the issue itself stays in Linear. Takes the pin's `issueId` from the task's `linearPins` and needs no Linear connection; an issue the task has not pinned changes nothing. Answers not found for an id that is not one of the user's tasks.",
			inputSchema: unpinLinearIssueToolInputSchema,
			annotations: {
				readOnlyHint: false,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: false,
			},
		},
		async args =>
			await run(
				'unpin_linear_issue',
				Effect.gen(function* () {
					const { id, issueId } = yield* parseInput(linearPinInputSchema, args)
					const linearService = yield* LinearService

					return { task: yield* linearService.unpin(ownerId, id, issueId) }
				})
			)
	)
}
