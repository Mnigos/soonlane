import type { PropsWithChildren } from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'
import { COLORS, RADIUS, TEXT } from '@/tokens.gen'

interface ComposerChipProps extends PropsWithChildren {
	accessibilityLabel: string
	onPress: () => void
	/** Stands in for the web chip's colored icon, e.g. the due tone or the priority's flag. */
	color?: string
	isOpen?: boolean
	/** Makes the chip an on/off toggle, on Teal Wash with Lane Mint text while on; left out for a chip that opens a picker. */
	isSelected?: boolean
}

/** 40% in hex alpha, the web's `border-primary/40`. */
const SELECTED_BORDER_ALPHA = '66'
/** Half the composer's 4px chip gap on each side, so neighbouring touch areas meet without overlapping. */
const CHIP_HIT_SLOP = { top: 8, bottom: 8, left: 2, right: 2 }

/** DESIGN.md's 28px outlined composer chip (date, priority, Do first, labels), in chalk unless it carries a color. */
export function ComposerChip({
	accessibilityLabel,
	onPress,
	color = COLORS.secondaryForeground,
	isOpen = false,
	isSelected,
	children,
}: Readonly<ComposerChipProps>) {
	return (
		<Pressable
			accessibilityLabel={accessibilityLabel}
			accessibilityRole="button"
			accessibilityState={
				isSelected === undefined
					? { expanded: isOpen }
					: { selected: isSelected }
			}
			hitSlop={CHIP_HIT_SLOP}
			onPress={onPress}
			style={({ pressed }) => [
				styles.chip,
				(pressed || isOpen) && styles.pressed,
				isSelected && styles.selected,
			]}
		>
			<Text
				numberOfLines={1}
				style={[styles.label, { color }, isSelected && styles.selectedLabel]}
			>
				{children}
			</Text>
		</Pressable>
	)
}

const styles = StyleSheet.create({
	chip: {
		height: 28,
		maxWidth: 160,
		justifyContent: 'center',
		paddingHorizontal: 6,
		borderWidth: StyleSheet.hairlineWidth,
		borderColor: COLORS.border,
		borderRadius: RADIUS.md,
	},
	pressed: { backgroundColor: COLORS.hover },
	selected: {
		borderColor: `${COLORS.primary}${SELECTED_BORDER_ALPHA}`,
		backgroundColor: COLORS.primaryMuted,
	},
	label: { ...TEXT.label },
	selectedLabel: { color: COLORS.primaryText },
})
