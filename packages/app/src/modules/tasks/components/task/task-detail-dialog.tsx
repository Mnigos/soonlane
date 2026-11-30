import type { Task } from '@soonlane/contracts'
import { type CalendarDate, getDueChipLabel } from '@soonlane/domain'
import { Button } from '@soonlane/ui/components/button'
import { Dialog } from '@soonlane/ui/components/dialog'
import { Hash, Inbox, Pencil, X } from 'lucide-react'
import { type MouseEvent, useId, useState } from 'react'
import { ProjectViewContext } from '../../project-view.context'
import { TaskComposer } from '../composer/task-composer'
import { CompleteTaskButton } from './complete-task-button'
import { GoalProgress } from './goal-progress'
import { TaskActionsMenu } from './task-actions-menu'
import { TaskDescription } from './task-description'
import { TaskMeta } from './task-meta'
import { type TaskTextField, TaskTextEditor } from './task-text-editor'

/** The title as Todoist shows it: plain text that turns into the editor on a click. */
const EDITABLE_TEXT_CLASS =
	'w-full cursor-text rounded-xs text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

interface TaskDetailDialogProps {
	task: Task
	today: CalendarDate
	onComplete: (task: Task) => void
	onClose: () => void
}

/**
 * A task opened from its row, as in Todoist: the whole title and description, its date, labels and goal.
 * A click on the title or description edits both in place; Edit swaps in the whole edit card, which takes focus since the Edit button that held it is gone.
 * The row passes its live task, so a save shows at once.
 * The header names the project, so the line under the description leaves it out.
 */
export function TaskDetailDialog({
	task,
	today,
	onComplete,
	onClose,
}: Readonly<TaskDetailDialogProps>) {
	const [isEditing, setIsEditing] = useState(false)
	const [editedText, setEditedText] = useState<TaskTextField>()
	const titleId = useId()
	const due = task.dueDate && getDueChipLabel(task.dueDate, task, today)

	/** A link in the description opens its page instead. */
	function editDescription(event: MouseEvent<HTMLDivElement>) {
		if (event.target instanceof Element && event.target.closest('a')) return

		setEditedText('description')
	}

	return (
		<Dialog
			className="max-w-2xl rounded-xl"
			label="Task details"
			onClose={onClose}
		>
			{isEditing ? (
				<div className="max-h-[85dvh] overflow-y-auto">
					<TaskComposer
						className="my-0 border-0"
						defaultDueDate={task.dueDate}
						defaultLabels={task.labels}
						onCancel={() => setIsEditing(false)}
						onDeleted={onClose}
						onSaved={() => setIsEditing(false)}
						source="task_row"
						task={task}
						today={today}
					/>
				</div>
			) : (
				<div className="flex max-h-[85dvh] flex-col">
					<header className="flex items-center gap-2 border-b py-2 pr-2 pl-4">
						<span className="flex min-w-0 items-center gap-1.5 text-label text-muted-foreground">
							{task.project ? (
								<>
									<Hash aria-hidden className="size-4 shrink-0" />

									<span className="ph-mask truncate">{task.project.name}</span>
								</>
							) : (
								<>
									<Inbox aria-hidden className="size-4 shrink-0" />
									Inbox
								</>
							)}
						</span>

						<div className="ml-auto flex items-center gap-1">
							<Button
								onClick={() => {
									setEditedText(undefined)
									setIsEditing(true)
								}}
								size="sm"
								variant="ghost"
							>
								<Pencil aria-hidden />
								Edit
							</Button>

							<TaskActionsMenu onDeleted={onClose} task={task} today={today} />

							<Button
								aria-label="Close"
								onClick={onClose}
								size="icon"
								variant="ghost"
							>
								<X aria-hidden />
							</Button>
						</div>
					</header>

					<div className="flex gap-3 overflow-y-auto px-4 pt-4 pb-6">
						<CompleteTaskButton
							className="mt-1"
							onClick={() => {
								onComplete(task)
								onClose()
							}}
							task={task}
							titleId={titleId}
						/>

						<div className="flex min-w-0 flex-1 flex-col gap-3">
							{editedText ? (
								<>
									{/* Keeps the complete button's name while the title is a field. */}
									<span hidden id={titleId}>
										{task.title}
									</span>

									<TaskTextEditor
										focusField={editedText}
										onClose={() => setEditedText(undefined)}
										task={task}
										today={today}
									/>
								</>
							) : (
								<>
									<h2 className="ph-mask text-lg leading-7 font-semibold break-words">
										<button
											className={EDITABLE_TEXT_CLASS}
											id={titleId}
											onClick={() => setEditedText('title')}
											type="button"
										>
											{task.title}
										</button>
									</h2>

									{/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the title button opens the same editor from the keyboard; links inside keep their own click */}
									<div className="cursor-text" onClick={editDescription}>
										{task.description ? (
											<TaskDescription description={task.description} />
										) : (
											<p className="text-sm text-faint-foreground">
												Description
											</p>
										)}
									</div>
								</>
							)}

							{task.goal && <GoalProgress goal={task.goal} />}

							<ProjectViewContext value={task.project?.id}>
								<TaskMeta due={due} showsParentAs="link" task={task} />
							</ProjectViewContext>
						</div>
					</div>
				</div>
			)}
		</Dialog>
	)
}
