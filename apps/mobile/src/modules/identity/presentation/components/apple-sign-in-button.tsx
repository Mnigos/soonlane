import {
	AppleAuthenticationButton,
	AppleAuthenticationButtonStyle,
	AppleAuthenticationButtonType,
} from 'expo-apple-authentication'
import { StyleSheet, View } from 'react-native'
import { RADIUS } from '@/tokens.gen'

interface AppleSignInButtonProps {
	onPress: () => void
	disabled?: boolean
}

/** Apple's own "Continue with Apple" button, white on the dark screen and as tall as the other sign-in buttons, as Apple's guidelines ask; it has no disabled state of its own, so a busy screen dims it and drops its taps. */
export function AppleSignInButton({
	onPress,
	disabled = false,
}: Readonly<AppleSignInButtonProps>) {
	return (
		<View
			accessibilityState={{ disabled }}
			pointerEvents={disabled ? 'none' : 'auto'}
			style={disabled && styles.disabled}
		>
			<AppleAuthenticationButton
				buttonStyle={AppleAuthenticationButtonStyle.WHITE}
				buttonType={AppleAuthenticationButtonType.CONTINUE}
				cornerRadius={RADIUS.md}
				onPress={onPress}
				style={styles.button}
			/>
		</View>
	)
}

const styles = StyleSheet.create({
	button: { width: '100%', height: 44 },
	disabled: { opacity: 0.5 },
})
