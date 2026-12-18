/** How a session started: a Google or Apple sign-in, an email code, a code exchange from the desktop app or the Android app, or anything else (`other`). */
export type SignInMethod =
	| 'google'
	| 'apple'
	| 'email'
	| 'desktop'
	| 'mobile'
	| 'other'
