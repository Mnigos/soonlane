/** What a staging failure is called: the runbook's ids look like `rth14-<run>-<case>`. */
export const STAGING_FAILURE_ID = /^[\w-]{1,64}$/u
/** Staging only: the calendar feed fails with the failure this header's value names. */
export const STAGING_FAILURE_HEADER = 'x-soonlane-staging-failure'

/**
 * A failure the error reporting runbook (`docs/error-reporting.md`) sets off on staging, and nowhere else, or nothing
 * for a missing or malformed id. Its name is the id: the API reports only an error's name and stack frames, so the id
 * is what both tools show.
 */
export function toStagingFailure(id: string | null | undefined) {
	if (!(id && STAGING_FAILURE_ID.test(id))) return undefined

	const failure = new Error(id)

	failure.name = id

	return failure
}
