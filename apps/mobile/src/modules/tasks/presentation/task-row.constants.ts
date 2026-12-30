import { StyleSheet } from 'react-native'
import { COLORS } from '@/tokens.gen'

/** Lets the 18px circle take a 44px touch. */
export const CIRCLE_HIT_SLOP = 13
/** How far a Do first row reaches into the list's 16px gutter on each side. */
const DO_FIRST_OUTSET = 8
const DO_FIRST_RADIUS = 8
/** Half of `popover` over the desk, the web's `bg-popover/50`. */
const DO_FIRST_SURFACE_ALPHA = '80'

/**
 * The row and its 18px circle, shared by open and completed tasks as on the web. `doFirstRow` goes on top of `row`: its
 * margin equals its padding, so the circle, title and "…" stay in line with other rows. It casts the shadow, which
 * clipping would cut off, so `doFirstSurface`, its first child, clips `doFirstBorder` and, over it, `doFirstRail` to the
 * corners. The surface has no border of its own: children start inside a border, which would leave a grey strip left of
 * the rail.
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
		marginHorizontal: -DO_FIRST_OUTSET,
		paddingHorizontal: DO_FIRST_OUTSET,
		borderBottomWidth: 0,
		borderRadius: DO_FIRST_RADIUS,
		backgroundColor: COLORS.background,
		shadowOffset: { width: 0, height: 2 },
		shadowOpacity: 0.35,
		shadowRadius: 4,
		elevation: 2,
	},
	doFirstSurface: {
		...StyleSheet.absoluteFill,
		overflow: 'hidden',
		borderRadius: DO_FIRST_RADIUS,
		backgroundColor: `${COLORS.popover}${DO_FIRST_SURFACE_ALPHA}`,
	},
	doFirstBorder: {
		...StyleSheet.absoluteFill,
		borderWidth: StyleSheet.hairlineWidth,
		borderColor: COLORS.border,
		borderRadius: DO_FIRST_RADIUS,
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
