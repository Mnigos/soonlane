/** The desktop and Android sign-in URLs carry one-time codes and challenges, so neither PostHog nor Sentry reports from a page there. */
const HAND_OFF_PREFIXES = ['/desktop/', '/android/']

/** The router matches paths case-insensitively, so `/Android/callback` is a hand-off page too. */
export function isHandOffPath(pathname: string) {
	return HAND_OFF_PREFIXES.some(prefix =>
		pathname.toLowerCase().startsWith(prefix)
	)
}
