import { StyleSheet } from 'react-native'
import { COLORS } from '@/tokens.gen'

/** Lets the 18px circle take a 44px touch. */
export const CIRCLE_HIT_SLOP = 13
/** How far a Do first row reaches into the list's 16px gutter on each side. */
const DO_FIRST_OUTSET = 8
const DO_FIRST_RULE_WIDTH = 2

/**
 * The row and its 18px circle, shared by open and completed tasks as on the web. `doFirstRow` goes on top of `row`: its
 * margins equal its rule and padding, so the circle, title and "…" stay in line with other rows.
 */
export const TASK_ROW_STYLES = StyleSheet.create({
	row: {
		flexDirection: 'row',
		gap: 10,
		paddingVertical: 10,
		borderBottomWidth: StyleSheet.hairlineWidth,
		borderBottomColor: COLORS.border,
	},
	doFirstRow: {
		marginHorizontal: -DO_FIRST_OUTSET,
		paddingLeft: DO_FIRST_OUTSET - DO_FIRST_RULE_WIDTH,
		paddingRight: DO_FIRST_OUTSET,
		borderLeftWidth: DO_FIRST_RULE_WIDTH,
		borderLeftColor: COLORS.primary,
		backgroundColor: COLORS.card,
	},
	circle: {
		width: 18,
		height: 18,
		marginTop: 1,
		alignItems: 'center',
		justifyContent: 'center',
		borderWidth: 2,
		borderRadius: 9,
	},
})
