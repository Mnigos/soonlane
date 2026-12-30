import type { CalendarDate } from '@soonlane/domain'
import { cn } from '@soonlane/ui/cn'
import { ArrowUpToLine } from 'lucide-react'
import type { KeyboardEvent } from 'react'
import {
	CHIP_ICON_STROKE,
	COMPOSER_CHIP_CLASS,
} from '../../helpers/composer-chip.constants'

interface DoFirstChipProps {
	/** Without a date the chip does not show. */
	dueDate: CalendarDate | undefined
	value: boolean
	onChange: (doFirst: boolean) => void
	onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void
}

/** Turns Do first on or off with one click; it shows only while the task has a date, which Do first needs. */
export function DoFirstChip({
	dueDate,
	value,
	onChange,
	onKeyDown,
}: Readonly<DoFirstChipProps>) {
	if (!dueDate) return null

	return (
		<button
			aria-pressed={value}
			className={cn(
				COMPOSER_CHIP_CLASS,
				value &&
					'border-primary/40 bg-primary-muted text-primary-text hover:bg-primary-muted'
			)}
			onClick={() => onChange(!value)}
			onKeyDown={onKeyDown}
			type="button"
		>
			<ArrowUpToLine aria-hidden strokeWidth={CHIP_ICON_STROKE} />
			Do first
		</button>
	)
}
