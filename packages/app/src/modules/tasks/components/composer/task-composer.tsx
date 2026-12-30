import { isDefinedError } from '@orpc/client'
import type { ComposerSource } from '@soonlane/analytics'
import type { GoalInput, Label, Project, Task } from '@soonlane/contracts'
import type { CalendarDate, TaskId } from '@soonlane/domain'
import { cn } from '@soonlane/ui/cn'
import { ArrowUp, Check, Plus, X } from 'lucide-react'
import { type KeyboardEvent, type SubmitEvent, useRef, useState } from 'react'
import { LinearChip } from '../../../linear/components/linear-chip'
import { LinearPins } from '../../../linear/components/linear-pins'
import { useTypedLinearIssues } from '../../../linear/hooks/use-typed-linear-issues'
import { isSaveShortcut } from '../../helpers/composer-key.helper'
import {
	getSavedRule,
	getScheduledDate,
	getTaskEdit,
} from '../../helpers/task-edit.helper'
import { useCreateTaskMutation } from '../../hooks/use-create-task-mutation'
import { useTypedTitle } from '../../hooks/use-typed-title'
import { useUpdateTask } from '../../hooks/use-update-task'
import { TaskActionsMenu } from '../task/task-actions-menu'
import { ComingSoonButton } from './coming-soon-button'
import { DoFirstChip } from './do-first-chip'
import { DueDateChip } from './due-date-chip'
import { GoalChip } from './goal-chip'
import { HighlightedTextarea } from './highlighted-input'
import { LabelsChip } from './labels-chip'
import { PriorityChip } from './priority-chip'
import { ProjectChip } from './project-chip'
import { TitleField } from './title-field'

interface TaskComposerProps {
	defaultDueDate: CalendarDate | undefined
	/** Picked from the start, like the label of an open label view. */
	defaultLabels?: Label[]
	/** Picked from the start, like the project of an open project view. */
	defaultProject?: Project
	today: CalendarDate
	source: ComposerSource
	onCancel: () => void
	/** `pinning` settles once the Linear issues typed in the new task are pinned; absent when none were typed. */
	onCreated?: (pinning?: Promise<void>) => void
	/** Edits this task in place instead of adding a new one. */
	task?: Task
	/** Adds a subtask of this task, which takes the parent's project, so the card has no Project chip. */
	parentId?: TaskId
	onSaved?: () => void
	/** Closes an edit card in a dialog, which the deleted task's row cannot unmount. */
	onDeleted?: () => void
	/** Off in a dialog, which focuses the title itself and remembers its opener. */
	autoFocus?: boolean
	onSuggestionsToggle?: (isOpen: boolean) => void
	className?: string
}

const FIELD_CLASS =
	'bg-transparent text-foreground outline-none placeholder:text-faint-foreground'

/**
 * The card's name, its send button's, and whether it has the Project chip, which a subtask's card leaves out: a subtask keeps
 * its parent's project.
 */
function getCardKind(task: Task | undefined, parentId: TaskId | undefined) {
	if (task)
		return { name: 'Edit task', submit: 'Save task', hasProject: !task.parent }

	return parentId
		? { name: 'Add subtask', submit: 'Add subtask', hasProject: false }
		: { name: 'Add task', submit: 'Add task', hasProject: true }
}

/**
 * Todoist's task card: title, description and a row of chips. Enter submits
 * from the text fields, Cmd+Enter or Ctrl+Enter from anywhere in the card,
 * Escape cancels. The parent closes the card through onCreated or onSaved.
 */
export function TaskComposer({
	defaultDueDate,
	defaultLabels,
	defaultProject,
	today,
	source,
	onCancel,
	onCreated,
	task,
	parentId,
	onSaved,
	onDeleted,
	autoFocus = true,
	onSuggestionsToggle,
	className,
}: Readonly<TaskComposerProps>) {
	const {
		title,
		savedTitle,
		priority,
		repeat,
		typedDueDate,
		pickedLabels,
		highlights,
		dismissible,
		changeTitle,
		pickPriority,
		pickDueDate,
		pickRepeat,
		pickLabels,
		reset,
	} = useTypedTitle(task, today, defaultLabels)
	// oxlint-disable-next-line react/hook-use-state -- the task as the card opened on, never set, so a refetch while it is open is not an edit
	const [openedTask] = useState(task)
	const [description, setDescription] = useState(task?.description ?? '')
	const [dueDate, setDueDate] = useState<CalendarDate | undefined>(
		defaultDueDate
	)
	const [dueTime, setDueTime] = useState(task?.dueTime)
	const [project, setProject] = useState(task?.project ?? defaultProject)
	const [durationMinutes, setDurationMinutes] = useState(
		() => task?.durationMinutes
	)
	const [doFirst, setDoFirst] = useState(Boolean(task?.doFirst))
	const scheduledDate = getScheduledDate(
		openedTask,
		typedDueDate ?? dueDate,
		repeat,
		today
	)
	// The labels name the anchor the save keeps, e.g. the 31st of a monthly task now due Feb 28.
	const savedRule = getSavedRule(openedTask, scheduledDate, repeat)
	const [goal, setGoal] = useState<GoalInput | undefined>(
		task?.goal && { target: task.goal.target, unit: task.goal.unit }
	)
	const titleRef = useRef<HTMLInputElement>(null)
	// isPending lags a render, so a quick second Enter would send the task twice.
	const isSubmittingRef = useRef(false)
	const { mutateAsync, isPending, error } = useCreateTaskMutation(source, today)
	const { saveTask } = useUpdateTask(today)
	const { readIssues, pinTypedIssues } = useTypedLinearIssues()
	// An identifier inside a word the title reads, such as a date, leaves the saved title.
	const titleIssues = readIssues(title, openedTask?.title).filter(
		issue =>
			!highlights.some(
				({ start, end }) => issue.start < end && start < issue.end
			)
	)
	const descriptionIssues = readIssues(description, openedTask?.description)
	const typedIssues = [...titleIssues, ...descriptionIssues]
	const canSubmit = savedTitle.trim() !== '' && !isPending
	const card = getCardKind(task, parentId)

	function submit(event: SubmitEvent<HTMLFormElement>) {
		event.preventDefault()
		// The send button stays red like Todoist's; with no title it points back to the field.
		if (savedTitle.trim() === '') titleRef.current?.focus()
		if (!canSubmit || isSubmittingRef.current) return

		if (openedTask) {
			const edit = getTaskEdit(openedTask, {
				title: savedTitle,
				description,
				dueDate: scheduledDate,
				dueTime,
				durationMinutes,
				doFirst: scheduledDate ? doFirst : false,
				priority,
				repeat,
				labels: pickedLabels,
				goal,
				project,
			})

			if (edit)
				void pinTypedIssues(
					saveTask({ ...edit, id: openedTask.id, today }),
					typedIssues
				)
			onSaved?.()
			return
		}

		isSubmittingRef.current = true
		const created = mutateAsync(
			{
				title: savedTitle,
				description: description.trim() || undefined,
				dueDate: scheduledDate,
				dueTime,
				durationMinutes,
				doFirst: scheduledDate ? doFirst : undefined,
				priority,
				repeat,
				labelIds: pickedLabels.map(({ id }) => id),
				projectId: project?.id,
				parentId,
				goal,
			},
			{
				onSuccess: () => {
					reset()
					setDescription('')
					setDueTime(undefined)
					setDurationMinutes(undefined)
					setDoFirst(false)
					setGoal(undefined)
					setProject(defaultProject)
					titleRef.current?.focus()
					onCreated?.(typedIssues.length > 0 ? pinning : undefined)
				},
				onSettled: () => {
					isSubmittingRef.current = false
				},
			}
		)
		// onSuccess reads it, and runs only once the request answers, after this line.
		const pinning = pinTypedIssues(created, typedIssues)
	}

	/** Every field and chip has it; a popover's own fields do not, so their Enter keeps applying the popover. */
	function handleFieldKeys(event: KeyboardEvent<HTMLElement>) {
		if (isSaveShortcut(event) && !event.nativeEvent.isComposing) {
			event.preventDefault()
			event.currentTarget.closest('form')?.requestSubmit()
			return
		}
		if (event.key !== 'Escape') return

		event.preventDefault()
		onCancel()
	}

	/** Enter saves, as in the title; Shift+Enter starts a new line. */
	function handleDescriptionKeys(event: KeyboardEvent<HTMLTextAreaElement>) {
		if (
			event.key === 'Enter' &&
			!event.shiftKey &&
			!event.nativeEvent.isComposing
		) {
			event.preventDefault()
			event.currentTarget.form?.requestSubmit()
			return
		}

		handleFieldKeys(event)
	}

	return (
		<form
			aria-label={card.name}
			className={cn(
				'my-2 flex flex-col rounded-xl border bg-card p-3 transition-colors focus-within:border-border-strong',
				className
			)}
			onSubmit={submit}
		>
			<TitleField
				autoFocus={autoFocus}
				className={cn(FIELD_CLASS, 'text-base leading-6')}
				dismissible={dismissible}
				highlights={[...highlights, ...titleIssues]}
				inputRef={titleRef}
				onChange={changeTitle}
				onKeyDown={handleFieldKeys}
				onSuggestionsToggle={onSuggestionsToggle}
				value={title}
			/>

			<HighlightedTextarea
				aria-label="Description"
				className={cn(
					FIELD_CLASS,
					'field-sizing-content max-h-60 resize-none text-label leading-5'
				)}
				highlights={descriptionIssues}
				onChange={event => setDescription(event.target.value)}
				onKeyDown={handleDescriptionKeys}
				placeholder="Description"
				rows={1}
				value={description}
			/>

			{task && <LinearPins task={task} />}

			<div className="mt-1.75 flex flex-wrap items-center gap-1">
				<ComingSoonButton
					className="inline-flex size-7 items-center justify-center rounded-md bg-control"
					label="More actions"
					onKeyDown={handleFieldKeys}
				>
					<Plus aria-hidden className="size-5" strokeWidth={1.25} />
				</ComingSoonButton>

				<DueDateChip
					dueDate={scheduledDate}
					dueTime={dueTime}
					durationMinutes={durationMinutes}
					onDateChange={date => {
						setDueDate(date)
						pickDueDate()
					}}
					onKeyDown={handleFieldKeys}
					onNoDate={() => {
						setDueDate(undefined)
						pickDueDate()
						setDueTime(undefined)
						setDurationMinutes(undefined)
						setDoFirst(false)
						pickRepeat(undefined)
					}}
					onDurationChange={setDurationMinutes}
					onRepeatChange={rule => {
						// Keeps the date on the chip, which the old rule may have moved off the picked day.
						setDueDate(scheduledDate)
						pickRepeat(rule)
					}}
					onTimeChange={time => {
						setDueTime(time)
						if (!time) setDurationMinutes(undefined)
					}}
					repeat={savedRule}
					today={today}
				/>

				<PriorityChip
					onChange={pickPriority}
					onKeyDown={handleFieldKeys}
					value={priority}
				/>

				<DoFirstChip
					dueDate={scheduledDate}
					onChange={setDoFirst}
					onKeyDown={handleFieldKeys}
					value={doFirst}
				/>

				<GoalChip onChange={setGoal} onKeyDown={handleFieldKeys} value={goal} />

				<LabelsChip
					onChange={pickLabels}
					onKeyDown={handleFieldKeys}
					value={pickedLabels}
				/>

				{card.hasProject && (
					<ProjectChip
						onChange={setProject}
						onKeyDown={handleFieldKeys}
						value={project}
					/>
				)}

				{task && <LinearChip onKeyDown={handleFieldKeys} task={task} />}

				<div className="ml-auto flex items-center gap-2">
					<TaskActionsMenu
						onDeleted={onDeleted}
						onKeyDown={handleFieldKeys}
						task={task}
						today={today}
					/>

					<button
						aria-label="Cancel"
						className="flex size-8 cursor-pointer items-center justify-center rounded-md text-secondary-foreground transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-primary"
						onClick={onCancel}
						onKeyDown={handleFieldKeys}
						type="button"
					>
						<X aria-hidden className="size-7" strokeWidth={0.9} />
					</button>

					<button
						aria-disabled={!canSubmit}
						aria-label={card.submit}
						className="flex size-8 cursor-pointer items-center justify-center rounded-md bg-primary text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						onKeyDown={handleFieldKeys}
						type="submit"
					>
						{task ? (
							<Check aria-hidden className="size-5" strokeWidth={2.25} />
						) : (
							<ArrowUp aria-hidden className="size-5" strokeWidth={2.25} />
						)}
					</button>
				</div>
			</div>

			{error && !isDefinedError(error) && (
				<p className="pt-2 text-caption text-danger" role="alert">
					Could not add the task. Try again.
				</p>
			)}
		</form>
	)
}
