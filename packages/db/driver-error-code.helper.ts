/** A SQLSTATE or Node code; any other `code` (free text from a third-party error) never reaches a log. */
const ERROR_CODE_PATTERN = /^[0-9A-Z_]{2,40}$/u

/** The first `code` down the cause chain: a Postgres SQLSTATE such as `42P01` or a Node code such as `ECONNREFUSED`. Drizzle wraps the driver error, so it can sit several causes deep. */
export function findDriverErrorCode(cause: unknown): string | undefined {
	if (typeof cause !== 'object' || cause === null) return undefined
	if (
		'code' in cause &&
		typeof cause.code === 'string' &&
		ERROR_CODE_PATTERN.test(cause.code)
	)
		return cause.code

	return 'cause' in cause ? findDriverErrorCode(cause.cause) : undefined
}
