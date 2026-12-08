import { openBrowserAsync } from 'expo-web-browser'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { showToast } from '@/modules/shell/presentation/toast.client'
import { COLORS, RADIUS, TEXT } from '@/tokens.gen'

/** The site's pages App Review asks an app to link to, opened in the in-app browser. */
const POLICY_LINKS = [
	{ label: 'Privacy policy', url: 'https://soonlane.com/privacy' },
	{ label: 'Terms of service', url: 'https://soonlane.com/terms' },
	{ label: 'Support', url: 'https://soonlane.com/support' },
] as const

/** Settings rows for the privacy policy, the terms and support. */
export function PolicyLinks() {
	return (
		<View style={styles.list}>
			{POLICY_LINKS.map(({ label, url }) => (
				<Pressable
					accessibilityRole="link"
					key={url}
					onPress={() =>
						void openBrowserAsync(url).catch(() =>
							showToast("Couldn't open the page.")
						)
					}
					style={({ pressed }) => [styles.row, pressed && styles.pressed]}
				>
					<Text style={styles.label}>{label}</Text>

					<Text style={styles.arrow}>↗</Text>
				</Pressable>
			))}
		</View>
	)
}

const styles = StyleSheet.create({
	list: { marginTop: 12 },
	row: {
		height: 44,
		flexDirection: 'row',
		alignItems: 'center',
		paddingHorizontal: 8,
		borderRadius: RADIUS.md,
	},
	pressed: { backgroundColor: COLORS.hover },
	label: { ...TEXT.sm, flex: 1, color: COLORS.foreground },
	arrow: { ...TEXT.sm, color: COLORS.faintForeground },
})
