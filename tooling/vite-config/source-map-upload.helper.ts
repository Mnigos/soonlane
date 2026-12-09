/** Where a build uploads its source maps: Rethrows' URL, organization and projects, and the upload token. */
export interface SourceMapUpload {
	url: string
	org: string
	/** From the comma-separated `SENTRY_PROJECT`: the web uploads to the browser's project and the web server's. */
	projects: string[]
	authToken: string
}

/**
 * The upload settings when `SENTRY_AUTH_TOKEN` is set, and `undefined` without it, so a build without the token emits
 * no source maps and uploads nothing. Fails the build when `SOURCEMAPS_REQUIRED=1` has no token, and when the token
 * has no URL, organization or project, so it never goes to sentry.io, the upload clients' default
 * (docs/error-reporting.md, "Source maps").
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

	return {
		url,
		org,
		projects: project.split(',').map(name => name.trim()),
		authToken,
	}
}
