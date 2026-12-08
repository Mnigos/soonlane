import Constants from 'expo-constants'
import {
	KeyboardAvoidingView,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { IS_ANALYTICS_ENABLED } from '@/modules/analytics/infrastructure/analytics.client'
import { AnalyticsSwitch } from '@/modules/analytics/presentation/components/analytics-switch'
import { authClient } from '@/platform/auth/auth.client'
import { COLORS, TEXT } from '@/tokens.gen'
import { AccountActions } from './account-actions'
import { PolicyLinks } from './policy-links'

const APP_VERSION = Constants.expoConfig?.version

/** Settings: who is signed in, the analytics answer, sign-out, account deletion (App Store guideline 5.1.1(v)), the policy links and the app's version. */
export function AccountScreen() {
	const { data: session } = authClient.useSession()

	// The stack keeps this screen mounted while it animates out after the session ends.
	if (!session) return null

	const { user } = session

	return (
		<SafeAreaView edges={['top']} style={styles.screen}>
			{/* The deletion's code form sits below the buttons; the view shrinks above the keyboard and keeps it above the keyboard. */}
			<KeyboardAvoidingView behavior="padding" style={styles.keyboard}>
				<ScrollView
					contentContainerStyle={styles.content}
					keyboardDismissMode="interactive"
					keyboardShouldPersistTaps="handled"
				>
					<Text accessibilityRole="header" style={styles.title}>
						Settings
					</Text>

					<View style={styles.account}>
						{/* An email-code account starts without a name; the address below names it. */}
						{user.name !== '' && <Text style={styles.name}>{user.name}</Text>}

						<Text style={styles.email}>{user.email}</Text>
					</View>

					{IS_ANALYTICS_ENABLED && <AnalyticsSwitch />}

					<AccountActions account={user} />

					<PolicyLinks />

					{APP_VERSION && (
						<Text style={styles.version}>Version {APP_VERSION}</Text>
					)}
				</ScrollView>
			</KeyboardAvoidingView>
		</SafeAreaView>
	)
}

const styles = StyleSheet.create({
	screen: { flex: 1, backgroundColor: COLORS.background },
	keyboard: { flex: 1 },
	content: { gap: 12, padding: 16 },
	title: { ...TEXT.xl, fontWeight: '700', color: COLORS.foreground },
	account: { gap: 2, marginBottom: 8 },
	name: { ...TEXT.base, fontWeight: '600', color: COLORS.foreground },
	email: { ...TEXT.sm, color: COLORS.mutedForeground },
	version: { ...TEXT.caption, marginTop: 8, color: COLORS.faintForeground },
})
