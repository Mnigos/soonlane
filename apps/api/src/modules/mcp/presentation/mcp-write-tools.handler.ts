import type {
	CallToolRequest,
	CallToolResult,
	McpServer,
	ServerContext,
} from '@modelcontextprotocol/server'
import {
	completeTaskInputSchema,
	completeTaskToolInputSchema,
	createLabelInputSchema,
	createLabelToolInputSchema,
	createProjectInputSchema,
	createProjectToolInputSchema,
	createTaskInputSchema,
	createTaskToolInputSchema,
	editTaskInputSchema,
	logProgressInputSchema,
	logProgressToolInputSchema,
	rescheduleTasksInputSchema,
	rescheduleTasksToolInputSchema,
	taskLabelInputSchema,
	taskLabelToolInputSchema,
	uncompleteTaskInputSchema,
	uncompleteTaskToolInputSchema,
	updateLabelInputSchema,
	updateLabelToolInputSchema,
	updateProjectInputSchema,
	updateProjectToolInputSchema,
	updateTaskToolInputSchema,
} from '@soonlane/contracts'
import { Effect } from 'effect'
import { LabelsService } from '@/modules/labels/application/labels.service'
import { ProjectsService } from '@/modules/projects/application/projects.service'
import { TasksService } from '@/modules/tasks/application/tasks.service'
import {
	McpToolInputInvalid,
	McpToolNeedsWriteScope,
} from '../domain/mcp-tool.errors'
import {
	type CreateMcpServerOptions,
	type McpToolRunner,
	parseInput,
	WRITE_TOOL_NAMES,
} from './mcp-tool.helper'

/**
 * The SDK's stored `tools/call` handler, which `Protocol._getRequestHandler` gives and the SDK's types mark protected. Read only by
 * `refuseWriteTools`; checked at runtime, so an SDK that drops it leaves the SDK's own unknown tool error.
 */
interface StoredToolCallHandler {
	_getRequestHandler?: (
		method: 'tools/call'
	) =>
		| ((
				request: CallToolRequest,
				ctx: ServerContext
		  ) => Promise<CallToolResult>)
		| undefined
}

/** Nothing here deletes or reaches outside Soonlane; `idempotentHint` and `destructiveHint` are set per tool. */
const WRITES = { readOnlyHint: false, openWorldHint: false }
/**
 * Why `update_task` refuses a goal without `today`, which `tasks.edit` accepts from older clients: a goal that completes a repeating task
 * would move it one step from its old due date, which can still be in the past. The apps always send `today` with an edit.
 */
const GOAL_WITHOUT_TODAY =
	"Send `today`, the user's local date, with `goal`: a new goal can complete a repeating task and place its next occurrence."
const NOT_FOUND =
	"Answers not found for an id that is not one of the user's tasks."

/** The write tools `tasks:write` registers. Each does what its oRPC procedure does: the same input schema, service method and output. */
export function registerWriteTools(
	server: McpServer,
	{ grant, run }: CreateMcpServerOptions
) {
	const { ownerId } = grant

	server.registerTool(
		'create_task',
		{
			title: 'Add a task',
			description:
				"Adds a task to the user's list and returns it. Without `projectId` or `parentId` it goes to the Inbox; with `parentId` it becomes a subtask in its parent's project. A `projectId` or `parentId` that is not the user's answers not found; a completed parent, one 4 levels down or one with 50 subtasks refuses the subtask. Use list_projects and list_labels for existing ids, or create_project and create_label to add new ones.",
			inputSchema: createTaskToolInputSchema,
			annotations: { ...WRITES, destructiveHint: false, idempotentHint: false },
		},
		async args =>
			await run(
				'create_task',
				Effect.gen(function* () {
					const input = yield* parseInput(createTaskInputSchema, args)
					const tasksService = yield* TasksService

					return { task: yield* tasksService.create(ownerId, input) }
				})
			)
	)

	server.registerTool(
		'update_task',
		{
			title: 'Edit a task',
			description: `Changes the fields given on one of the user's tasks and keeps every field left out, so send only what should change, with two exceptions: a new \`dueTime\` or \`repeat\` needs \`dueDate\` too (the task's current one to keep it), and a new \`goal\` needs \`today\`. null clears a field; \`labelIds\` replaces the whole label set. \`doFirst\` true is refused for a task without a due date, and clearing \`dueDate\` clears it. Returns the task, and \`completed\` when a new goal at or below the progress completed it (a repeating task moves to its next occurrence instead). Does not complete, reopen or delete a task: use complete_task and uncomplete_task. ${NOT_FOUND}`,
			inputSchema: updateTaskToolInputSchema,
			annotations: { ...WRITES, destructiveHint: true, idempotentHint: false },
		},
		async args =>
			await run(
				'update_task',
				Effect.gen(function* () {
					const input = yield* parseInput(editTaskInputSchema, args)

					if (input.goal && !input.today)
						return yield* new McpToolInputInvalid({ issue: GOAL_WITHOUT_TODAY })

					const tasksService = yield* TasksService

					return yield* tasksService.edit(ownerId, input.id, input)
				})
			)
	)

	server.registerTool(
		'complete_task',
		{
			title: 'Complete a task',
			description: `Completes one of the user's tasks with its open subtasks and returns it; its parent stays open. A goal task completes whatever its progress (log_progress adds to the progress instead). A repeating task is never closed: it moves to its next occurrence (the first after its due date that is not before \`today\`, or one step after \`today\` for a rule that repeats from completion) with its goal progress at 0 and \`doFirst\` off, and its subtasks reopen and move along. \`changed\` is false when the task was already completed or had already moved on from \`dueDate\`, so a retry with the same \`dueDate\` is safe. ${NOT_FOUND}`,
			inputSchema: completeTaskToolInputSchema,
			annotations: { ...WRITES, destructiveHint: false, idempotentHint: false },
		},
		async args =>
			await run(
				'complete_task',
				Effect.gen(function* () {
					const input = yield* parseInput(completeTaskInputSchema, args)
					const tasksService = yield* TasksService

					return yield* tasksService.complete(ownerId, input.id, input)
				})
			)
	)

	server.registerTool(
		'uncomplete_task',
		{
			title: 'Reopen a task',
			description: `Reopens one of the user's completed tasks with the subtasks completed with it, and its completed parents, and returns it. A repeating task was moved on rather than completed: to undo that, pass the \`dueDate\` it had before, and \`doFirst\` true if it was marked to do first. ${NOT_FOUND}`,
			inputSchema: uncompleteTaskToolInputSchema,
			annotations: { ...WRITES, destructiveHint: false, idempotentHint: true },
		},
		async args =>
			await run(
				'uncomplete_task',
				Effect.gen(function* () {
					const { id, dueDate, progress, goal, doFirst } = yield* parseInput(
						uncompleteTaskInputSchema,
						args
					)
					const tasksService = yield* TasksService

					return {
						task: yield* tasksService.uncomplete(ownerId, id, {
							dueDate,
							progress,
							goal,
							doFirst,
						}),
					}
				})
			)
	)

	server.registerTool(
		'reschedule_tasks',
		{
			title: 'Reschedule tasks',
			description:
				"Moves the user's open tasks among `ids` to `dueDate`, keeping their due time, repeat rule, `doFirst` and subtasks as they are, and returns the tasks it moved. Ids of completed tasks, or that are not the user's tasks, are skipped rather than refused, so compare the result with `ids`.",
			inputSchema: rescheduleTasksToolInputSchema,
			annotations: { ...WRITES, destructiveHint: true, idempotentHint: true },
		},
		async args =>
			await run(
				'reschedule_tasks',
				Effect.gen(function* () {
					const input = yield* parseInput(rescheduleTasksInputSchema, args)
					const tasksService = yield* TasksService

					return { tasks: yield* tasksService.reschedule(ownerId, input) }
				})
			)
	)

	server.registerTool(
		'assign_label',
		{
			title: 'Add a label to a task',
			description:
				"Adds one of the user's labels to one of their tasks and returns the task; a label it already has stays once. A label or task id that is not the user's answers not found. Use list_labels for existing ids, or create_label to add a new one.",
			inputSchema: taskLabelToolInputSchema,
			annotations: { ...WRITES, destructiveHint: false, idempotentHint: true },
		},
		async args =>
			await run(
				'assign_label',
				Effect.gen(function* () {
					const { id, labelId } = yield* parseInput(taskLabelInputSchema, args)
					const tasksService = yield* TasksService

					return {
						task: yield* tasksService.assignLabel(ownerId, id, labelId),
					}
				})
			)
	)

	server.registerTool(
		'unassign_label',
		{
			title: 'Take a label off a task',
			description:
				"Takes one of the user's labels off one of their tasks and returns the task; a label it does not have changes nothing. The label itself stays. A label or task id that is not the user's answers not found.",
			inputSchema: taskLabelToolInputSchema,
			annotations: { ...WRITES, destructiveHint: false, idempotentHint: true },
		},
		async args =>
			await run(
				'unassign_label',
				Effect.gen(function* () {
					const { id, labelId } = yield* parseInput(taskLabelInputSchema, args)
					const tasksService = yield* TasksService

					return {
						task: yield* tasksService.unassignLabel(ownerId, id, labelId),
					}
				})
			)
	)

	server.registerTool(
		'log_progress',
		{
			title: 'Log progress on a goal',
			description:
				"Adds `amount` to the goal progress of one of the user's tasks, kept between 0 and the goal's target, and returns the task with `logged`, the amount applied. Reaching the target completes the task and `completed` says so; a repeating task instead moves to its next occurrence (the first after its due date that is not before `today`, or one step after `today` for a rule that repeats from completion) with progress 0 and `doFirst` off. Taking progress back below the target reopens a task it completed. A repeating task that is no longer due on `dueDate` takes nothing and answers as it is with `logged` 0, so a repeated call with the same `dueDate` cannot add to its next occurrence. Otherwise every call adds, also a repeated one on an occurrence it did not complete: when unsure whether a call went through, read the task with get_task before calling again. A task without a goal, or an id that is not one of the user's tasks, answers not found.",
			inputSchema: logProgressToolInputSchema,
			annotations: { ...WRITES, destructiveHint: false, idempotentHint: false },
		},
		async args =>
			await run(
				'log_progress',
				Effect.gen(function* () {
					const input = yield* parseInput(logProgressInputSchema, args)
					const tasksService = yield* TasksService

					return yield* tasksService.logProgress(
						ownerId,
						input.id,
						input.amount,
						input
					)
				})
			)
	)

	server.registerTool(
		'create_project',
		{
			title: 'Add a project',
			description:
				"Creates a named project in the user's sidebar and returns it. Answers conflict if a project with that name already exists.",
			inputSchema: createProjectToolInputSchema,
			annotations: { ...WRITES, destructiveHint: false, idempotentHint: false },
		},
		async args =>
			await run(
				'create_project',
				Effect.gen(function* () {
					const input = yield* parseInput(createProjectInputSchema, args)
					const projectsService = yield* ProjectsService

					return { project: yield* projectsService.create(ownerId, input) }
				})
			)
	)

	server.registerTool(
		'update_project',
		{
			title: 'Rename a project',
			description:
				"Renames one of the user's projects and returns it. Answers not found for an id that is not one of the user's projects, or conflict if the new name is already taken.",
			inputSchema: updateProjectToolInputSchema,
			annotations: { ...WRITES, destructiveHint: false, idempotentHint: true },
		},
		async args =>
			await run(
				'update_project',
				Effect.gen(function* () {
					const { id, ...changes } = yield* parseInput(
						updateProjectInputSchema,
						args
					)
					const projectsService = yield* ProjectsService

					return {
						project: yield* projectsService.update(ownerId, id, changes),
					}
				})
			)
	)

	server.registerTool(
		'create_label',
		{
			title: 'Add a label',
			description:
				"Creates a label in the user's sidebar with an optional palette color and returns it. Answers conflict if a label with that name already exists.",
			inputSchema: createLabelToolInputSchema,
			annotations: { ...WRITES, destructiveHint: false, idempotentHint: false },
		},
		async args =>
			await run(
				'create_label',
				Effect.gen(function* () {
					const input = yield* parseInput(createLabelInputSchema, args)
					const labelsService = yield* LabelsService

					return { label: yield* labelsService.create(ownerId, input) }
				})
			)
	)

	server.registerTool(
		'update_label',
		{
			title: 'Edit a label',
			description:
				"Renames one of the user's labels, changes or clears its color, or both, and returns it. Answers not found for an id that is not one of the user's labels, or conflict if the new name is already taken.",
			inputSchema: updateLabelToolInputSchema,
			annotations: { ...WRITES, destructiveHint: false, idempotentHint: true },
		},
		async args =>
			await run(
				'update_label',
				Effect.gen(function* () {
					const { id, ...changes } = yield* parseInput(
						updateLabelInputSchema,
						args
					)
					const labelsService = yield* LabelsService

					return { label: yield* labelsService.update(ownerId, id, changes) }
				})
			)
	)
}

/**
 * On a read-only grant, answers a `tools/call` naming a write tool with the reconnect message as a tool error, and passes every other call to
 * the SDK's handler, so `tools/list` still lists only the read tools and any other unknown name stays the SDK's error. The SDK has no public
 * way to reach its own handler, and registering the write tools would list them.
 */
export function refuseWriteTools(server: McpServer, run: McpToolRunner) {
	// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the protected accessor, see StoredToolCallHandler
	const stored = server.server as unknown as StoredToolCallHandler
	const sdkCallTool =
		typeof stored._getRequestHandler === 'function'
			? stored._getRequestHandler.call(server.server, 'tools/call')
			: undefined

	if (!sdkCallTool) return

	server.server.setRequestHandler('tools/call', async (request, ctx) => {
		const tool = WRITE_TOOL_NAMES.find(name => name === request.params.name)

		return tool
			? await run(tool, Effect.fail(new McpToolNeedsWriteScope()))
			: await sdkCallTool(request, ctx)
	})
}
