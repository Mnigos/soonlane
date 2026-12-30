import type { TaskPriority } from '@soonlane/domain'
import type { ConsentChoice, ConsentSource } from './consent.types'
import type { Checked, MatchesWireKeys } from './utils/snake-case-keys.util'

export type ComposerSource =
	| 'day_row'
	| 'inbox_section'
	| 'inbox_view'
	| 'label_view'
	| 'project_view'
	| 'quick_add'
	| 'sidebar_dialog'
	| 'subtask'
	| 'task_row'

export type DatePickerChoice =
	| 'quick_today'
	| 'quick_tomorrow'
	| 'quick_this_weekend'
	| 'quick_next_week'
	| 'quick_next_weekend'
	| 'calendar'
	| 'typed'
	| 'no_date'

export type UpcomingNavigation = 'next' | 'previous' | 'today' | 'strip'

export type RangeLoadTrigger = 'scroll' | 'navigation'

/** Reschedule over the Overdue section, or a date chosen in one task's "…" menu. */
export type RescheduleSource = 'overdue_bulk' | 'menu'

/** Ticked in the Linear picker, or an identifier typed into the task's text. */
export type LinearPinSource = 'picker' | 'typed'

export type LandingCtaTarget = 'sign_in' | 'mac_download' | 'github'

export type LandingCtaLocation = 'header' | 'hero' | 'closing' | 'blog'

export interface TaskEventProperties {
	taskId: string
	priority: TaskPriority
	/** Absent for a task without a due date. */
	dueInDays?: number
}

/** The browser's events with their properties in camelCase; `capture` sends the keys in snake_case (`ClientWireKey`). */
export interface ClientEvents {
	user_signed_out: Record<string, never>
	desktop_shell_opened: Record<string, never>
	task_created: TaskEventProperties & {
		source: ComposerSource
		hasDescription: boolean
		hasTime: boolean
		hasDuration: boolean
		hasProject: boolean
		hasLabels: boolean
		hasRepeat: boolean
		hasGoal: boolean
		isSubtask: boolean
		isOverdue: boolean
	}
	task_completed: TaskEventProperties & {
		wasOverdue: boolean
		completedVia: 'circle' | 'goal'
	}
	task_uncompleted: TaskEventProperties & {
		wasOverdue: boolean
		completedVia: 'undo' | 'reopen'
	}
	task_deleted: TaskEventProperties
	task_completion_failed: {
		taskId: string
		action: 'complete' | 'uncomplete'
	}
	composer_opened: { source: ComposerSource }
	composer_cancelled: { source: ComposerSource }
	date_picker_used: { choice: DatePickerChoice; hasTime: boolean }
	priority_set: { priority: TaskPriority }
	upcoming_day_navigated: {
		direction: UpcomingNavigation
		distanceDays: number
	}
	upcoming_range_loaded: { weeksLoaded: number; trigger: RangeLoadTrigger }
	sidebar_toggled: {
		state: 'expanded' | 'collapsed'
		mode: 'docked' | 'overlay'
	}
	consent_updated: { analytics: ConsentChoice; source: ConsentSource }
	calendar_subscription_created: { replaced: boolean }
	calendar_subscription_revoked: Record<string, never>
	tasks_searched: { resultCount: number }
	tasks_rescheduled: { count: number; source: RescheduleSource }
	goal_progress_logged: { completed: boolean }
	project_created: Record<string, never>
	label_created: { hasColor: boolean }
	linear_connected: { workspaceCount: number }
	linear_disconnected: { workspaceCount: number }
	linear_issue_pinned: { source: LinearPinSource }
	linear_issue_unpinned: Record<string, never>
	mcp_address_copied: Record<string, never>
	mcp_agent_connected: { access: 'read' | 'write' }
	mcp_agent_disconnected: {
		wasUsed: boolean
		/** Absent for a connection without a stored start. */
		daysConnected?: number
	}
	landing_cta_clicked: {
		target: LandingCtaTarget
		location: LandingCtaLocation
	}
}

export interface SuperProperties {
	appVersion: string
	commit: string
	environment: AppEnvironment
	platform: 'web' | 'desktop' | 'ios' | 'android'
	surface: 'app' | 'landing' | 'blog'
	timezone: string
	route?: string
}

export type AppEnvironment = 'production' | 'staging' | 'development'

type ListedClientWireKey =
	| 'task_id'
	| 'priority'
	| 'due_in_days'
	| 'source'
	| 'has_description'
	| 'has_time'
	| 'has_duration'
	| 'has_project'
	| 'has_labels'
	| 'has_repeat'
	| 'has_goal'
	| 'is_subtask'
	| 'is_overdue'
	| 'was_overdue'
	| 'completed_via'
	| 'action'
	| 'choice'
	| 'direction'
	| 'distance_days'
	| 'weeks_loaded'
	| 'trigger'
	| 'state'
	| 'mode'
	| 'analytics'
	| 'replaced'
	| 'result_count'
	| 'count'
	| 'completed'
	| 'has_color'
	| 'workspace_count'
	| 'access'
	| 'was_used'
	| 'days_connected'
	| 'target'
	| 'location'
	| 'app_version'
	| 'commit'
	| 'environment'
	| 'platform'
	| 'surface'
	| 'timezone'
	| 'route'

/** Every property key PostHog receives from the browser, listed by hand; the PostHog insights and docs/analytics.md use these names. */
export type ClientWireKey = Checked<
	MatchesWireKeys<
		ClientEvents[keyof ClientEvents] | SuperProperties,
		ListedClientWireKey
	>,
	ListedClientWireKey
>
