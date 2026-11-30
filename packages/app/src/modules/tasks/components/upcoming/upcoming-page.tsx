import type { RangeLoadTrigger, UpcomingNavigation } from '@soonlane/analytics'
import {
	type CalendarDate,
	addDays,
	getDaysBetween,
	isBefore,
	UPCOMING_WEEK_COUNT,
	UPCOMING_WEEKS_PER_LOAD,
	getActiveDayLabel,
	getUpcomingLastDay,
	getUpcomingRanges,
	getWeekStrip,
} from '@soonlane/domain'
import { useCallback, useState } from 'react'
import { flushSync } from 'react-dom'
import { getHostPorts } from '../../../../host-ports.client'
import { isEmptyTaskList } from '../../helpers/task-list.helper'
import { useActiveDay } from '../../hooks/use-active-day'
import { useCompleteTask } from '../../hooks/use-complete-task'
import { useCompletedTasksQuery } from '../../hooks/use-completed-tasks-query'
import { useTasksQuery } from '../../hooks/use-tasks-query'
import { useTodoistOffer } from '../../hooks/use-todoist-offer'
import { OverdueSection } from '../list/overdue-section'
import { TaskListError } from '../list/task-list-error'
import { TaskSectionsSkeleton } from '../list/task-list.skeleton'
import { UndatedSection } from '../list/undated-section'
import { OpenEditorProvider } from '../open-editor-provider'
import { TodoistOffer } from './todoist-offer'
import { UpcomingRange } from './upcoming-range'
import { WeekControls } from './week-controls'
import { WeekStrip } from './week-strip'

interface UpcomingPageProps {
	today: CalendarDate
}

export function UpcomingPage({ today }: Readonly<UpcomingPageProps>) {
	const { capture } = getHostPorts()
	const [weekCount, setWeekCount] = useState(UPCOMING_WEEK_COUNT)
	const ranges = getUpcomingRanges(today, weekCount)
	const lastDay = getUpcomingLastDay(today, weekCount)
	const { activeDay, headerRef, sectionRef, scrollToDay } = useActiveDay(today)
	const strip = getWeekStrip(today, activeDay)
	const previousDay = isBefore(today, activeDay)
		? addDays(activeDay, -1)
		: undefined
	const nextDay = addDays(activeDay, 1)
	// The first range's query, shared with its section list, also brings the undated and overdue tasks.
	const { data, isPending, isError, isSuccess, refetch } = useTasksQuery({
		from: today,
		to: getUpcomingLastDay(today, UPCOMING_WEEK_COUNT),
		today,
	})
	const offer = useTodoistOffer({
		today,
		isListPending: isPending,
		isListEmpty: isSuccess && isEmptyTaskList(data),
	})
	const { completeTask } = useCompleteTask(today)
	const completed = useCompletedTasksQuery(today).data?.tasks
	const loadMore = useCallback(
		(trigger: RangeLoadTrigger) => {
			capture('upcoming_range_loaded', {
				weeksLoaded: weekCount + UPCOMING_WEEKS_PER_LOAD,
				trigger,
			})
			setWeekCount(count => count + UPCOMING_WEEKS_PER_LOAD)
		},
		[weekCount, capture]
	)
	const loadMoreOnScroll = useCallback(() => loadMore('scroll'), [loadMore])

	function goTo(day: CalendarDate, direction: UpcomingNavigation) {
		capture('upcoming_day_navigated', {
			direction,
			distanceDays: Math.abs(getDaysBetween(activeDay, day)),
		})
		scrollToDay(day)
	}

	function goToNextDay() {
		// Past the last rendered day, append the next weeks first, so the day exists to scroll to.
		if (isBefore(lastDay, nextDay)) flushSync(() => loadMore('navigation'))
		goTo(nextDay, 'next')
	}

	// Room below the last day so it can scroll up under the sticky header (at least 6rem tall) while the next weeks load.
	// The header's background reaches into the side padding, so the section chevrons hanging in the left gutter scroll under it.
	return (
		<OpenEditorProvider>
			<main className="mx-auto w-full max-w-3xl px-6 pb-[calc(100dvh-6rem)] md:px-10">
				<header
					className="sticky top-0 z-10 flex flex-col gap-3 border-b bg-background pt-1 before:absolute before:-inset-x-6 before:inset-y-0 before:-z-10 before:bg-background md:pt-4 md:before:-inset-x-10"
					ref={headerRef}
				>
					<div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-3">
						<span aria-hidden className="hidden sm:block" />

						<div className="flex flex-col items-start sm:items-center sm:text-center">
							<h1 className="text-xl font-bold">Upcoming</h1>

							<p className="text-label text-muted-foreground">
								{strip.monthLabel}
							</p>
						</div>

						<div className="flex justify-end">
							<WeekControls
								activeDayLabel={getActiveDayLabel(activeDay, today)}
								onNext={goToNextDay}
								onPrevious={
									previousDay && (() => goTo(previousDay, 'previous'))
								}
								onToday={() => goTo(today, 'today')}
							/>
						</div>
					</div>

					<WeekStrip days={strip.days} onSelect={day => goTo(day, 'strip')} />
				</header>

				{isError && <TaskListError onRetry={() => void refetch()} />}

				{offer.isListHeld ? (
					<TaskSectionsSkeleton />
				) : (
					<>
						{offer.importLink && (
							<TodoistOffer
								onDismiss={offer.dismiss}
								renderImportLink={offer.importLink}
							/>
						)}

						<UndatedSection
							heading="Inbox"
							onComplete={completeTask}
							tasks={data?.undated ?? []}
							today={today}
						/>

						<OverdueSection
							isLoading={isPending}
							onComplete={completeTask}
							tasks={data?.overdue ?? []}
							today={today}
						/>

						{ranges.map(({ from, to }, index) => (
							<UpcomingRange
								completed={index === 0 ? completed : undefined}
								from={from}
								key={from}
								onComplete={completeTask}
								onLoadMore={
									index === ranges.length - 1 ? loadMoreOnScroll : undefined
								}
								sectionRef={sectionRef}
								showsError={index > 0}
								to={to}
								today={today}
							/>
						))}
					</>
				)}
			</main>
		</OpenEditorProvider>
	)
}
