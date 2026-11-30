import type { Task } from '@soonlane/contracts'
import {
	type CalendarDate,
	TASK_DESCRIPTION_MAX_LENGTH,
	TASK_TITLE_MAX_LENGTH,
} from '@soonlane/domain'
import { cn } from '@soonlane/ui/cn'
import { Button } from '@soonlane/ui/components/button'
import { type KeyboardEvent, type SubmitEvent, useState } from 'react'
import { isSaveShortcut } from '../../helpers/composer-key.helper'
import { getTextEdit } from '../../helpers/task-edit.helper'
import { useUpdateTask } from '../../hooks/use-update-task'

/** The field a click in the details opened the editor from. */
export type TaskTextField = 'title' | 'description'

interface TaskTextEditorProps {
	task: Task
	today: CalendarDate
	focusField: TaskTextField
	onClose: () => void
}

const FIELD_CLASS =
	'w-full resize-none bg-transparent outline-none field-sizing-content placeholder:text-faint-foreground'

/** Module-level so the ref stays the same across renders and focuses only once, with the caret after the text. */
function focusAtEnd(field: HTMLTextAreaElement | null) {
	if (!field) return

	field.focus()
	field.setSelectionRange(field.value.length, field.value.length)
}

/**
 * A task's title and description edited in place in its details, as in Todoist after a click on either.
 * Enter in the title and Cmd+Enter or Ctrl+Enter anywhere save; Enter in the description starts a new line;
 * Escape cancels the edit and keeps the details open.
 */
export function TaskTextEditor({
	task,
	today,
	focusField,
	onClose,
}: Readonly<TaskTextEditorProps>) {
	// oxlint-disable-next-line react/hook-use-state -- the task as the editor opened on, never set, so a refetch while it is open is not an edit
	const [openedTask] = useState(task)
	const [title, setTitle] = useState(task.title)
	const [description, setDescription] = useState(task.description ?? '')
	const { updateTask } = useUpdateTask(today)
	const canSave = title.trim() !== ''

	function save(event: SubmitEvent<HTMLFormElement>) {
		event.preventDefault()
		if (!canSave) return

		const edit = getTextEdit(openedTask, today, { title, description })

		if (edit) updateTask(edit)
		onClose()
	}

	/** Every field and button has it, so Escape from any of them cancels the edit and not the details. */
	function handleFieldKeys(event: KeyboardEvent<HTMLElement>) {
		if (event.nativeEvent.isComposing) return
		if (isSaveShortcut(event)) {
			event.preventDefault()
			event.currentTarget.closest('form')?.requestSubmit()
			return
		}
		if (event.key !== 'Escape') return

		// The dialog closes on an Escape that reaches the document.
		event.preventDefault()
		event.stopPropagation()
		onClose()
	}

	/** Enter saves, as the title holds one line. */
	function handleTitleKeys(event: KeyboardEvent<HTMLTextAreaElement>) {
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
			aria-label="Edit title and description"
			className="flex flex-col gap-2"
			onSubmit={save}
		>
			<div className="flex flex-col gap-1 rounded-lg border border-border-strong px-2.5 py-1.5">
				<textarea
					aria-label="Title"
					className={cn(FIELD_CLASS, 'ph-mask text-lg leading-7 font-semibold')}
					maxLength={TASK_TITLE_MAX_LENGTH}
					onChange={event => setTitle(event.target.value.replaceAll('\n', ' '))}
					onKeyDown={handleTitleKeys}
					placeholder="Task name"
					ref={focusField === 'title' ? focusAtEnd : undefined}
					rows={1}
					value={title}
				/>

				<textarea
					aria-label="Description"
					className={cn(
						FIELD_CLASS,
						'ph-mask max-h-[50dvh] text-sm leading-6 text-secondary-foreground'
					)}
					maxLength={TASK_DESCRIPTION_MAX_LENGTH}
					onChange={event => setDescription(event.target.value)}
					onKeyDown={handleFieldKeys}
					placeholder="Description"
					ref={focusField === 'description' ? focusAtEnd : undefined}
					rows={1}
					value={description}
				/>
			</div>

			<div className="flex justify-end gap-2">
				<Button
					onClick={onClose}
					onKeyDown={handleFieldKeys}
					size="sm"
					variant="outline"
				>
					Cancel
				</Button>

				<Button
					disabled={!canSave}
					onKeyDown={handleFieldKeys}
					size="sm"
					type="submit"
				>
					Save
				</Button>
			</div>
		</form>
	)
}
