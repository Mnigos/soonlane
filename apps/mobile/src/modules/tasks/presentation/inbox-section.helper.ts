import type { Task } from '@soonlane/contracts'
import type { TaskSection } from './components/task-section-list'

/** The web's Inbox section at the top of Today and Upcoming: undated tasks without a project, left out while there are none. */
export function getInboxSections(undated: Task[] = []): TaskSection[] {
	if (undated.length === 0) return []

	return [
		{
			key: 'inbox',
			heading: 'Inbox',
			count: undated.length,
			addTask: { source: 'inbox_section' },
			data: undated,
		},
	]
}
