import { requireUser } from '@/modules/identity/presentation/require-user.middleware'
import { os } from '@/platform/rpc/rpc.base'
import { TasksService } from '../application/tasks.service'

export const tasksRouter = {
	list: os.tasks.list.use(requireUser).effect(function* ({ context, input }) {
		const tasksService = yield* TasksService

		return yield* tasksService.list(context.user.id, input)
	}),
	listCompleted: os.tasks.listCompleted.use(requireUser).effect(function* ({
		context,
		input,
	}) {
		const tasksService = yield* TasksService

		return yield* tasksService.listCompleted(context.user.id, input)
	}),
	search: os.tasks.search.use(requireUser).effect(function* ({
		context,
		input,
	}) {
		const tasksService = yield* TasksService

		return yield* tasksService.search(context.user.id, input)
	}),
	get: os.tasks.get.use(requireUser).effect(function* ({ context, input }) {
		const tasksService = yield* TasksService

		return { task: yield* tasksService.get(context.user.id, input.id) }
	}),
	listSubtasks: os.tasks.listSubtasks.use(requireUser).effect(function* ({
		context,
		input,
	}) {
		const tasksService = yield* TasksService

		return {
			tasks: yield* tasksService.listSubtasks(context.user.id, input.id),
		}
	}),
	create: os.tasks.create.use(requireUser).effect(function* ({
		context,
		input,
	}) {
		const tasksService = yield* TasksService

		return { task: yield* tasksService.create(context.user.id, input) }
	}),
	update: os.tasks.update.use(requireUser).effect(function* ({
		context,
		input,
	}) {
		const tasksService = yield* TasksService

		return yield* tasksService.edit(context.user.id, input.id, {
			...input,
			description: input.description ?? null,
			dueDate: input.dueDate ?? null,
			dueTime: input.dueTime ?? null,
		})
	}),
	edit: os.tasks.edit.use(requireUser).effect(function* ({ context, input }) {
		const tasksService = yield* TasksService

		return yield* tasksService.edit(context.user.id, input.id, input)
	}),
	delete: os.tasks.delete.use(requireUser).effect(function* ({
		context,
		input,
	}) {
		const tasksService = yield* TasksService

		yield* tasksService.delete(context.user.id, input.id)
	}),
	complete: os.tasks.complete.use(requireUser).effect(function* ({
		context,
		input,
	}) {
		const tasksService = yield* TasksService

		return yield* tasksService.complete(context.user.id, input.id, input)
	}),
	uncomplete: os.tasks.uncomplete.use(requireUser).effect(function* ({
		context,
		input,
	}) {
		const tasksService = yield* TasksService

		return {
			task: yield* tasksService.uncomplete(context.user.id, input.id, {
				dueDate: input.dueDate,
				progress: input.progress,
				goal: input.goal,
				doFirst: input.doFirst,
			}),
		}
	}),
	reschedule: os.tasks.reschedule.use(requireUser).effect(function* ({
		context,
		input,
	}) {
		const tasksService = yield* TasksService

		return { tasks: yield* tasksService.reschedule(context.user.id, input) }
	}),
	assignLabel: os.tasks.assignLabel.use(requireUser).effect(function* ({
		context,
		input,
	}) {
		const tasksService = yield* TasksService

		return {
			task: yield* tasksService.assignLabel(
				context.user.id,
				input.id,
				input.labelId
			),
		}
	}),
	unassignLabel: os.tasks.unassignLabel.use(requireUser).effect(function* ({
		context,
		input,
	}) {
		const tasksService = yield* TasksService

		return {
			task: yield* tasksService.unassignLabel(
				context.user.id,
				input.id,
				input.labelId
			),
		}
	}),
	logProgress: os.tasks.logProgress.use(requireUser).effect(function* ({
		context,
		input,
	}) {
		const tasksService = yield* TasksService

		return yield* tasksService.logProgress(
			context.user.id,
			input.id,
			input.amount,
			input
		)
	}),
}
