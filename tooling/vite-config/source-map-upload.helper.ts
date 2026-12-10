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
const ORG_TOKEN_CLAIMS = /^sntrys_([\d+/=A-Za-z]+)_/u

function parseClaims(encoded: string): unknown {
	try {
		return JSON.parse(atob(encoded))
	} catch {
		return undefined
	}
}

/**
 * The origin in an org token's claims, which are not secret. sentry-cli sends the token there even when `--url` names
 * another host, and the Vite plugin refuses such a host, so the build checks that `SENTRY_URL` is that origin.
 */
function readTokenOrigin(authToken: string) {
	const encoded = ORG_TOKEN_CLAIMS.exec(authToken)?.[1]
	const claims = encoded ? parseClaims(encoded) : undefined

	if (
		typeof claims !== 'object' ||
		claims === null ||
		!('url' in claims) ||
		typeof claims.url !== 'string'
	)
		return undefined

	return URL.parse(claims.url)?.origin
}

/**
 * The upload settings when `SENTRY_AUTH_TOKEN` is set, and `undefined` without it, so a build without the token emits
 * no source maps and uploads nothing. Fails the build when `SOURCEMAPS_REQUIRED=1` has no token, and when the token
 * has no URL, organization or project, so it never goes to sentry.io, the upload clients' default, when the URL is
 * plain `http:` to another host, and when it is not the URL the token was minted for (docs/error-reporting.md,
 * "Source maps"). The errors name variables, never the token.
 */
export function readSourceMapUpload(): SourceMapUpload | undefined {
	const {
		SENTRY_AUTH_TOKEN: authToken,
		SENTRY_URL: url,
		SENTRY_ORG: org,
		SENTRY_PROJECT: project,
	} = process.env

	if (!authToken) {
		if (process.env.SOURCEMAPS_REQUIRED === '1')
			throw new Error(
				'SOURCEMAPS_REQUIRED=1 and SENTRY_AUTH_TOKEN is empty: this build must upload its source maps (docs/error-reporting.md)'
			)

		return undefined
	}

	if (!url || !org || !project)
		throw new Error(
			'SENTRY_AUTH_TOKEN is set without SENTRY_URL, SENTRY_ORG or SENTRY_PROJECT (docs/error-reporting.md)'
		)

	if (!isEncryptedOrLoopback(url))
		throw new Error(
			'SENTRY_URL must be an https: URL, or http: to a loopback address, so the upload token is never sent in plain text (docs/error-reporting.md)'
		)

	const tokenOrigin = readTokenOrigin(authToken)

	if (tokenOrigin !== undefined && tokenOrigin !== URL.parse(url)?.origin)
		throw new Error(
			'SENTRY_URL is not the URL SENTRY_AUTH_TOKEN was minted for, where the upload clients would send it (docs/error-reporting.md)'
		)

	return {
		url,
		org,
		projects: project.split(',').map(name => name.trim()),
		authToken,
	}
}
