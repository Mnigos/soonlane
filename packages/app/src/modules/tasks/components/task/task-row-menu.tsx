import type { DatePickerChoice } from '@soonlane/analytics'
import type { Task } from '@soonlane/contracts'
import type { CalendarDate, TaskPriority } from '@soonlane/domain'
import {
	MenuCheckboxItem,
	MenuItem,
	MenuSeparator,
} from '@soonlane/ui/components/menu'
import { Popover, PopoverContent } from '@soonlane/ui/components/popover'
import { Tooltip } from '@soonlane/ui/components/tooltip'
import { ArrowUpToLine, ListTree, PencilLine } from 'lucide-react'
import { type RefObject, useRef } from 'react'
import {
	getAddSubtaskState,
	SUBTASK_LIMIT_HINT,
} from '../../helpers/subtask.helper'
import { getNoDateHint } from '../../helpers/task-edit.helper'
import type { TaskMenuState } from '../../hooks/use-task-menu'
import { DueDatePicker } from '../composer/due-date-picker'
import { TaskActionsMenu } from './task-actions-menu'
import { TaskMenuDateGroup } from './task-menu-date-group'
import { TaskMenuPriorityGroup } from './task-menu-priority-group'

interface TaskRowMenuProps {
	task: Task
	today: CalendarDate
	className?: string
	autoFocus?: boolean
	/** Whether the date picker is open under the "…" button; the row's "t" opens it too. */
	isPickingDate: boolean
	triggerRef: RefObject<HTMLButtonElement | null>
	/** The menu's open state, which a right-click on the row also sets. */
	menu: TaskMenuState
	onEdit: () => void
	/** Expands the task and opens the composer at the end of its subtasks. */
	onAddSubtask: () => void
	/** `undefined` removes the date with its time and repeat rule. */
	onDateChange: (
		dueDate: CalendarDate | undefined,
		choice: DatePickerChoice
	) => void
	onPickingDateChange: (isPickingDate: boolean) => void
	onPriorityChange: (priority: TaskPriority) => void
	onDoFirstChange: (doFirst: boolean) => void
}

/**
 * A task row's "…" menu, also opened by a right-click on the row: Edit, Add subtask (left out at the deepest level) and, for
 * a task with a date, Do first, then Date and Priority above Delete. Do first, a date, No date or a priority saves at once
 * like the same change in the edit card; "More dates" opens the date picker under the "…" button.
 */
export function TaskRowMenu({
	task,
	today,
	className,
	autoFocus,
	isPickingDate,
	triggerRef,
	menu,
	onEdit,
	onAddSubtask,
	onDateChange,
	onPickingDateChange,
	onPriorityChange,
	onDoFirstChange,
}: Readonly<TaskRowMenuProps>) {
	const inputRef = useRef<HTMLInputElement>(null)
	const noDateHint = getNoDateHint(task.dueTime, task.repeat !== undefined)
	const addSubtaskState = getAddSubtaskState(task)
	const addSubtaskItem = (
		<MenuItem
			className="data-disabled:pointer-events-auto data-disabled:cursor-default"
			disabled={addSubtaskState === 'full'}
			onClick={onAddSubtask}
		>
			<ListTree aria-hidden className="size-4" />
			Add subtask
		</MenuItem>
	)
	const removeDate = task.dueDate
		? () => onDateChange(undefined, 'no_date')
		: undefined

	return (
		<>
			<TaskActionsMenu
				autoFocus={autoFocus}
				className={className}
				menu={menu}
				task={task}
				today={today}
				triggerRef={triggerRef}
			>
				<MenuItem onClick={onEdit}>
					<PencilLine aria-hidden className="size-4" />
					Edit
				</MenuItem>

				{addSubtaskState === 'available' && addSubtaskItem}

				{addSubtaskState === 'full' && (
					<Tooltip label={SUBTASK_LIMIT_HINT} side="left">
						{addSubtaskItem}
					</Tooltip>
				)}

				{task.dueDate && (
					<MenuCheckboxItem
						checked={task.doFirst}
						closeOnClick
						onCheckedChange={onDoFirstChange}
					>
						<ArrowUpToLine aria-hidden className="size-4" />
						Do first
					</MenuCheckboxItem>
				)}

				<MenuSeparator />

				<TaskMenuDateGroup
					noDateHint={noDateHint}
					onDateChange={onDateChange}
					onMoreDates={() => onPickingDateChange(true)}
					onNoDate={removeDate}
					today={today}
				/>

				<TaskMenuPriorityGroup
					onChange={onPriorityChange}
					value={task.priority}
				/>
			</TaskActionsMenu>

			<Popover onOpenChange={onPickingDateChange} open={isPickingDate}>
				<PopoverContent
					align="end"
					anchor={triggerRef}
					aria-label="Due date"
					className="flex w-62 flex-col"
					finalFocus={triggerRef}
					initialFocus={inputRef}
				>
					<DueDatePicker
						dueDate={task.dueDate}
						inputRef={inputRef}
						noDateHint={noDateHint}
						onDateChange={(dueDate, choice) => {
							onDateChange(dueDate, choice)
							onPickingDateChange(false)
						}}
						onNoDate={
							removeDate &&
							(() => {
								removeDate()
								onPickingDateChange(false)
							})
						}
						today={today}
					/>
				</PopoverContent>
			</Popover>
		</>
	)
}
