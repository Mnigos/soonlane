import type { Task } from '@soonlane/contracts'
import {
	type CalendarDate,
	formatDuration,
	getDayHeading,
	sumDurationMinutes,
} from '@soonlane/domain'
import { cn } from '@soonlane/ui/cn'
import { type Ref, useState } from 'react'
import { getHostPorts } from '../../../../host-ports.client'
import { useOpenEditor } from '../../hooks/use-open-editor'
import { TaskComposer } from '../composer/task-composer'
import { AddTaskRow } from './add-task-row'
import { CompletedTaskList } from './completed-task-list'
import { CompletedToggle } from './completed-toggle'
import { TaskList } from './task-list'

interface DaySectionProps {
	date: CalendarDate
	today: CalendarDate
	tasks: Task[]
	isLoading: boolean
	onComplete: (task: Task) => void
	/** The tasks completed today, given only to today's section in Today and Upcoming; collapsed behind a count in the heading on every visit. */
	completed?: Task[]
	/** Off in a label or project view, which has one Add task row at its bottom. */
	hasAddTask?: boolean
	ref?: Ref<HTMLElement>
}

export function DaySection({
	date,
	today,
	tasks,
	isLoading,
	onComplete,
	completed,
	hasAddTask = true,
	ref,
}: Readonly<DaySectionProps>) {
	const { capture } = getHostPorts()
	const { openEditorId, setOpenEditorId } = useOpenEditor()
	const isAdding = openEditorId === date
	const [shouldFocusAddTask, setShouldFocusAddTask] = useState(false)
	const [isCompletedOpen, setIsCompletedOpen] = useState(false)
	const headingId = `day-${date}-heading`
	const completedId = `day-${date}-completed`
	const plannedMinutes = sumDurationMinutes(tasks)

	function openComposer() {
		setOpenEditorId(date)
		setShouldFocusAddTask(false)
		capture('composer_opened', { source: 'day_row' })
	}

	function closeComposer() {
		setOpenEditorId(undefined)
		setShouldFocusAddTask(true)
	}

	function cancelComposer() {
		capture('composer_cancelled', { source: 'day_row' })
		closeComposer()
	}

	return (
		<section
			aria-labelledby={headingId}
			className="pt-6"
			id={`day-${date}`}
			ref={ref}
		>
			<div className="flex items-center justify-between gap-4 border-b pb-2">
				<div className="flex min-w-0 items-baseline gap-2">
					<h2
						className={cn(
							'text-sm font-semibold',
							date === today ? 'text-foreground' : 'text-muted-foreground'
						)}
						id={headingId}
					>
						{getDayHeading(date, today)}
					</h2>

					{plannedMinutes > 0 && (
						<p className="text-caption whitespace-nowrap text-muted-foreground tabular-nums">
							<span className="sr-only">Planned: </span>
							{formatDuration(plannedMinutes)}
						</p>
					)}
				</div>

				{completed && completed.length > 0 && (
					<CompletedToggle
						controls={completedId}
						count={completed.length}
						isOpen={isCompletedOpen}
						onToggle={() => setIsCompletedOpen(open => !open)}
					/>
				)}
			</div>

			<TaskList
				isLoading={isLoading}
				onComplete={onComplete}
				tasks={tasks}
				today={today}
			/>

			{isCompletedOpen && completed && completed.length > 0 && (
				<CompletedTaskList id={completedId} tasks={completed} today={today} />
			)}

			{hasAddTask &&
				(isAdding ? (
					<TaskComposer
						defaultDueDate={date}
						onCancel={cancelComposer}
						onCreated={closeComposer}
						source="day_row"
						today={today}
					/>
				) : (
					<AddTaskRow autoFocus={shouldFocusAddTask} onClick={openComposer} />
				))}
		</section>
	)
}
