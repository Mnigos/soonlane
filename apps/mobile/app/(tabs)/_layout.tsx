import { NativeTabs } from 'expo-router/native-tabs'
import { COLORS } from '@/tokens.gen'

const TABS = [
	{ name: 'index', label: 'Upcoming', icon: 'calendar.day.timeline.left' },
	{ name: 'today', label: 'Today', icon: 'calendar' },
	{ name: 'inbox', label: 'Inbox', icon: 'tray' },
	{ name: 'browse', label: 'Browse', icon: 'square.grid.2x2' },
] as const

export default function TabsLayout() {
	return (
		<NativeTabs tintColor={COLORS.primaryText}>
			{TABS.map(tab => (
				<NativeTabs.Trigger key={tab.name} name={tab.name}>
					<NativeTabs.Trigger.Icon sf={tab.icon} />

					<NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
				</NativeTabs.Trigger>
			))}
		</NativeTabs>
	)
}
