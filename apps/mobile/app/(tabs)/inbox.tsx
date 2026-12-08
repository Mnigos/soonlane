import { useToday } from '@soonlane/app/tasks/hooks/use-today'
import { InboxScreen } from '@/modules/tasks/presentation/components/inbox-screen'

export default function InboxRoute() {
	const today = useToday()

	return today && <InboxScreen today={today} />
}
