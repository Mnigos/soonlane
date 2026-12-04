import type { Task } from '@soonlane/contracts'
import type { CalendarDate } from '@soonlane/domain'
import { useState } from 'react'
import { getHostPorts } from '../../../../host-ports.client'
import { useNoDateSection } from '../../hooks/use-no-date-section'
import { useOpenEditor } from '../../hooks/use-open-editor'
import { TaskComposer } from '../composer/task-composer'
import { AddTaskRow } from './add-task-row'
import { CollapsibleTaskSection } from './collapsible-task-section'
import { TaskList } from './task-list'

interface UndatedSectionProps {
	/** Inbox on Upcoming and Today, which ends with an Add task row; No date in a label's view, which has one Add task row at its bottom. */
	heading: 'Inbox' | 'No date'
	tasks: Task[]
	today: CalendarDate
	onComplete: (task: Task) => void
}

const COMPOSER_ID = 'undated'

/** Open tasks without a due date, in day order; hidden while there are none. */
export function UndatedSection({
	heading,
	tasks,
	today,
	onComplete,
}: Readonly<UndatedSectionProps>) {
	const { capture } = getHostPorts()
	const { isOpen, toggle } = useNoDateSection()
	const { openEditorId, setOpenEditorId } = useOpenEditor()
	const isAdding = openEditorId === COMPOSER_ID
	const [shouldFocusAddTask, setShouldFocusAddTask] = useState(false)

	if (tasks.length === 0) return null

	function openComposer() {
		setOpenEditorId(COMPOSER_ID)
		setShouldFocusAddTask(false)
		capture('composer_opened', { source: 'inbox_section' })
	}

	function closeComposer() {
		setOpenEditorId(undefined)
		setShouldFocusAddTask(true)
	}

	function cancelComposer() {
		capture('composer_cancelled', { source: 'inbox_section' })
		closeComposer()
	}

	function toggleSection() {
		// A hidden composer would reopen when the section opens again.
		if (isAdding) setOpenEditorId(undefined)
		toggle()
	}

	return (
		<CollapsibleTaskSection
			heading={
				<>
					{heading}

					<span className="font-normal text-muted-foreground">
						{tasks.length}
					</span>
				</>
			}
			id="undated"
			isOpen={isOpen}
			onToggle={toggleSection}
			tasks={tasks}
		>
			<TaskList
				isLoading={false}
				onComplete={onComplete}
				tasks={tasks}
				today={today}
			/>

			{heading === 'Inbox' &&
				(isAdding ? (
					<TaskComposer
						defaultDueDate={undefined}
						onCancel={cancelComposer}
						onCreated={closeComposer}
						source="inbox_section"
						today={today}
					/>
				) : (
					<AddTaskRow autoFocus={shouldFocusAddTask} onClick={openComposer} />
				))}
		</CollapsibleTaskSection>
	)
}
