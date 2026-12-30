import { StyleSheet } from 'react-native'
import { COLORS, RADIUS } from '@/tokens.gen'

/** Lets the 18px circle take a 44px touch. */
export const CIRCLE_HIT_SLOP = 13
/** How far a Do first row reaches into the list's left 16px gutter. */
const DO_FIRST_OUTSET = 8

/**
 * The row and its 18px circle, shared by open and completed tasks as on the web. `doFirstRow` goes on top of `row`: its
 * left margin equals its left padding, so the circle and title stay in line with other rows, and its right edge ends with
 * the column. It casts the shadow, which clipping would cut off, so `doFirstSurface`, its first child, clips
 * `doFirstRail` to the corners.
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
		marginVertical: 4,
		marginLeft: -DO_FIRST_OUTSET,
		marginRight: 0,
		paddingLeft: DO_FIRST_OUTSET,
		paddingRight: 0,
		borderBottomWidth: 0,
		borderRadius: RADIUS.md,
		backgroundColor: COLORS.background,
		shadowOffset: { width: 0, height: 2 },
		shadowOpacity: 0.25,
		shadowRadius: 3,
		elevation: 1,
	},
	doFirstSurface: {
		...StyleSheet.absoluteFill,
		overflow: 'hidden',
		borderRadius: RADIUS.md,
	},
	doFirstRail: {
		position: 'absolute',
		top: 0,
		bottom: 0,
		left: 0,
		width: 3,
		backgroundColor: COLORS.primary,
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
