import type { Task } from '@soonlane/contracts'
import { type DueLabel, formatRepeatRule } from '@soonlane/domain'
import { cn } from '@soonlane/ui/cn'
import { ArrowUpToLine, Calendar, Hash, ListTree, Tag } from 'lucide-react'
import { use } from 'react'
import { LABEL_COLOR_CLASSES } from '../../../labels/helpers/label-color.constants'
import { LinearPinsBadge } from '../../../linear/components/linear-pins-badge'
import { DUE_TONE_CLASSES } from '../../helpers/due-tone.constants'
import { ProjectViewContext } from '../../project-view.context'
import { RepeatIcon } from '../composer/date-picker-icons'
import { ParentTaskLink } from './parent-task-link'

interface TaskMetaProps {
	task: Task
	due: DueLabel | undefined
	/** A subtask's parent as a link to its edit card, or as plain text inside a palette option; absent under the parent itself. */
	showsParentAs?: 'link' | 'name'
}

interface DueMetaProps {
	due: DueLabel | undefined
	repeatText: string | undefined
}

/** The due date in its tone, then the repeat icon; nothing for a task with neither. */
function DueMeta({ due, repeatText }: Readonly<DueMetaProps>) {
	if (!due && !repeatText) return null

	return (
		<span
			className={cn(
				'flex items-center gap-1',
				due ? DUE_TONE_CLASSES[due.tone] : 'text-muted-foreground'
			)}
		>
			{due && (
				<>
					<Calendar aria-hidden className="size-3" />

					{due.spokenText ? (
						<>
							<span aria-hidden>{due.text}</span>

							<span className="sr-only">{due.spokenText}</span>
						</>
					) : (
						due.text
					)}
				</>
			)}

			{repeatText && (
				<>
					<RepeatIcon className="size-3" />

					<span className="sr-only">Repeats: {repeatText}</span>
				</>
			)}
		</span>
	)
}

/**
 * The line under a task's title: Do first while the task is open, its due date, whether it repeats, its subtask progress,
 * its labels, its first pinned Linear issue with "+N" for the rest, its project (left out in that project's view) and a
 * subtask's parent.
 */
export function TaskMeta({
	task,
	due,
	showsParentAs,
}: Readonly<TaskMetaProps>) {
	const repeatText = task.repeat && formatRepeatRule(task.repeat, 'long')
	const viewProjectId = use(ProjectViewContext)
	const project = task.project?.id === viewProjectId ? undefined : task.project
	const parent = showsParentAs && task.parent
	const isDoFirst = task.doFirst && !task.completedAt

	if (
		!isDoFirst &&
		!due &&
		!repeatText &&
		!task.subtasks &&
		task.labels.length + task.linearPins.length === 0 &&
		!project &&
		!parent
	)
		return null

	return (
		<p className="flex flex-wrap items-center gap-x-2 text-caption">
			{isDoFirst && (
				<span className="flex items-center gap-1 text-primary-text">
					<ArrowUpToLine aria-hidden className="size-3" />
					Do first
				</span>
			)}

			<DueMeta due={due} repeatText={repeatText} />

			{task.subtasks && (
				<span className="flex items-center gap-0.5 text-muted-foreground">
					<ListTree aria-hidden className="size-3" />
					<span aria-hidden>
						{task.subtasks.done}/{task.subtasks.total}
					</span>
					<span className="sr-only">
						{task.subtasks.done} of {task.subtasks.total} subtasks completed
					</span>
				</span>
			)}

			{task.labels.map(label => (
				<span
					className={cn(
						'flex items-center gap-0.5',
						LABEL_COLOR_CLASSES[label.color ?? 'charcoal']
					)}
					key={label.id}
				>
					<Tag aria-hidden className="size-3" />
					<span className="ph-mask">{label.name}</span>
				</span>
			))}

			<LinearPinsBadge pins={task.linearPins} />

			{project && (
				<span className="flex items-center gap-0.5 text-muted-foreground">
					<Hash aria-hidden className="size-3" />
					<span className="ph-mask">{project.name}</span>
				</span>
			)}

			{parent && (
				<ParentTaskLink
					isPlainText={showsParentAs === 'name'}
					parent={parent}
				/>
			)}
		</p>
	)
}
