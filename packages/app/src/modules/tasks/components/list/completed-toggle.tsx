import { Tooltip } from '@soonlane/ui/components/tooltip'
import { Check } from 'lucide-react'

interface CompletedToggleProps {
	count: number
	isOpen: boolean
	/** The id of the completed list it shows and hides. */
	controls: string
	onToggle: () => void
}

/** The count of tasks completed today at the right of today's heading; it shows and hides them under the day's open tasks. */
export function CompletedToggle({
	count,
	isOpen,
	controls,
	onToggle,
}: Readonly<CompletedToggleProps>) {
	return (
		<Tooltip label={isOpen ? 'Hide completed' : 'Show completed'}>
			<button
				aria-controls={controls}
				aria-expanded={isOpen}
				aria-label={`${count} completed today`}
				className="-mr-1.5 flex cursor-pointer items-center gap-1 rounded-md px-1.5 text-sm text-muted-foreground transition-colors hover:bg-hover hover:text-foreground aria-expanded:text-foreground"
				onClick={onToggle}
				type="button"
			>
				<Check aria-hidden className="size-3.5" strokeWidth={2.5} />
				{count}
			</button>
		</Tooltip>
	)
}
