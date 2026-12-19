/** Where a build uploads its source maps: Rethrows' URL, organization and projects, and the upload token. */
export interface SourceMapUpload {
	url: string
	org: string
	/** From the comma-separated `SENTRY_PROJECT`: the web uploads to the browser's project and the web server's. */
	projects: string[]
	authToken: string
}

/** `URL` normalizes `127.1` and other IPv4 spellings to `127.x.x.x`, and keeps IPv6 hosts in brackets. */
const LOOPBACK_HOST = /^(localhost|127(\.\d{1,3}){3}|\[::1\])$/u

function isEncryptedOrLoopback(url: string) {
	const parsed = URL.parse(url)

	if (parsed?.protocol === 'https:') return true

	return parsed?.protocol === 'http:' && LOOPBACK_HOST.test(parsed.hostname)
}

/** Sentry's org token, which Rethrows mints: `sntrys_`, the base64 claims, `_`, the secret. */
const ORG_TOKEN_PREFIX = 'sntrys_'
const UNREADABLE_TOKEN_MESSAGE =
	'SENTRY_AUTH_TOKEN starts with sntrys_ but its claims have no readable URL, so the build cannot check where the upload clients would send it (docs/error-reporting.md)'

/** The claims are what lies between the prefix and the last `_`: base64url uses `_` too, the secret never does. */
function decodeClaims(authToken: string): unknown {
	const body = authToken.slice(ORG_TOKEN_PREFIX.length)
	const separator = body.lastIndexOf('_')

	if (separator <= 0) return undefined

	try {
		return JSON.parse(
			new TextDecoder('utf-8', { fatal: true }).decode(
				Buffer.from(body.slice(0, separator), 'base64')
			)
		)
	} catch {
		return undefined
	}
}

/**
 * The origin in an org token's claims, which are not secret. sentry-cli sends the token there even when `--url` names
 * another host, and the Vite plugin refuses such a host, so the build checks that `SENTRY_URL` is that origin. The
 * claims decode as the upload clients decode them, base64 in either alphabet to UTF-8. Claims without a URL throw, with
 * a message that contains no part of the token.
 */
function readTokenOrigin(authToken: string) {
	const claims = decodeClaims(authToken)
	const url =
		typeof claims === 'object' && claims !== null && 'url' in claims
			? claims.url
			: undefined
	const origin = typeof url === 'string' ? URL.parse(url)?.origin : undefined

	if (!origin || origin === 'null') throw new Error(UNREADABLE_TOKEN_MESSAGE)

	return origin
}

/**
 * The upload settings when `SENTRY_AUTH_TOKEN` is set, and `undefined` without it, so a build without the token emits
 * no source maps and uploads nothing. Fails the build when `SOURCEMAPS_REQUIRED=1` has no token, and when the token
 * has no URL, organization or project (or an empty one in the list), so it never goes to sentry.io, the upload clients'
 * default, when it is not an org token, when the URL is plain `http:` to another host, when it is not the URL the token
 * was minted for, and when the token's claims hold no readable URL (docs/error-reporting.md, "Source maps"). The errors
 * name variables, never the token.
 */
export function readSourceMapUpload(): SourceMapUpload | undefined {
	const { SENTRY_AUTH_TOKEN: authToken, SENTRY_PROJECT: project } = process.env
	const url = process.env.SENTRY_URL?.trim()
	const org = process.env.SENTRY_ORG?.trim()

	if (!authToken) {
		if (process.env.SOURCEMAPS_REQUIRED === '1')
			throw new Error(
				'SOURCEMAPS_REQUIRED=1 and SENTRY_AUTH_TOKEN is empty: this build must upload its source maps (docs/error-reporting.md)'
			)

		return undefined
	}

	const projects = project?.split(',').map(name => name.trim()) ?? []

	if (!(url && org) || projects.length === 0 || projects.some(name => !name))
		throw new Error(
			'SENTRY_AUTH_TOKEN is set without SENTRY_URL, SENTRY_ORG or SENTRY_PROJECT, or with an empty project in SENTRY_PROJECT (docs/error-reporting.md)'
		)

	// Any other token (a user token, `sntryu_`, or one pasted with a space) carries no URL to check, and the clients send it to theirs.
	if (!authToken.startsWith(ORG_TOKEN_PREFIX) || authToken !== authToken.trim())
		throw new Error(
			'SENTRY_AUTH_TOKEN must be a Rethrows organization token (sntrys_), without surrounding whitespace, so the build can check where it goes (docs/error-reporting.md)'
		)

	if (!isEncryptedOrLoopback(url))
		throw new Error(
			'SENTRY_URL must be an https: URL, or http: to a loopback address, so the upload token is never sent in plain text (docs/error-reporting.md)'
		)

	const tokenOrigin = readTokenOrigin(authToken)

	if (tokenOrigin !== URL.parse(url)?.origin)
		throw new Error(
			'SENTRY_URL is not the URL SENTRY_AUTH_TOKEN was minted for, where the upload clients would send it (docs/error-reporting.md)'
		)

	return {
		url,
		org,
		projects,
		authToken,
	}
}
