import type { CalendarDate } from '@soonlane/domain'
import { StyleSheet, Text } from 'react-native'
import { COLORS, TEXT } from '@/tokens.gen'
import { DetailRow } from './detail-row'

interface DoFirstFieldProps {
	/** Without a date the row does not show. */
	dueDate: CalendarDate | undefined
	value: boolean
	onChange: (doFirst: boolean) => void
}

/** The web's Do first chip as a details row: a tap turns it on or off, only while the task has a date, which Do first needs. */
export function DoFirstField({
	dueDate,
	value,
	onChange,
}: Readonly<DoFirstFieldProps>) {
	if (!dueDate) return null

	return (
		<DetailRow
			isChecked={value}
			label="Do first"
			onPress={() => onChange(!value)}
		>
			{value && <Text style={styles.on}>On</Text>}
		</DetailRow>
	)
}

const styles = StyleSheet.create({
	on: { ...TEXT.sm, color: COLORS.primaryText },
})
