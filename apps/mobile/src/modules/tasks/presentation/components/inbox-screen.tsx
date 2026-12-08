import { getTodayListInput } from '@soonlane/app/tasks/helpers/task-list-key.helper'
import { useTasksQuery } from '@soonlane/app/tasks/hooks/use-tasks-query'
import type { CalendarDate } from '@soonlane/domain'
import { TaskSectionList } from './task-section-list'

interface InboxScreenProps {
	today: CalendarDate
}

/** The web's Inbox: undated tasks without a project, read from Today's list so both share one cache entry, then an "+ Add task" row whose task starts without a date. */
export function InboxScreen({ today }: Readonly<InboxScreenProps>) {
	const { data, isPending, isError } = useTasksQuery(getTodayListInput(today))
	const tasks = data?.undated ?? []

	return (
		<TaskSectionList
			footer={{
				isLoading: isPending,
				note: data && tasks.length === 0 ? 'Nothing in the Inbox.' : undefined,
				addTask: { source: 'inbox_view' },
			}}
			isError={isError}
			sections={[{ key: 'inbox', data: tasks }]}
			title="Inbox"
			today={today}
		/>
	)
}
