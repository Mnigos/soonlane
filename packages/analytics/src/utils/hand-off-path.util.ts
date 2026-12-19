/** The desktop and Android sign-in URLs carry one-time codes and challenges, so neither PostHog nor Sentry reports from a page there. */
const HAND_OFF_PREFIXES = ['/desktop/', '/android/']
const REPEATED_SLASHES = /\/{2,}/gu

/** The router decodes a path, collapses doubled slashes and matches case-insensitively, so `/%61ndroid/callback` is a hand-off page too. */
export function isHandOffPath(pathname: string) {
	const path = toRoutePath(pathname)

	return HAND_OFF_PREFIXES.some(prefix => path.startsWith(prefix))
}

function toRoutePath(pathname: string) {
	return decodePath(pathname).replace(REPEATED_SLASHES, '/').toLowerCase()
}

/** A malformed escape stays as written, as the router leaves it. */
function decodePath(pathname: string) {
	try {
		return decodeURIComponent(pathname)
	} catch {
		return pathname
	}
}
