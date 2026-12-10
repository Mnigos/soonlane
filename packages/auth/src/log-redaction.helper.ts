import { findDriverErrorCode } from '@soonlane/db'
import { DrizzleQueryError } from 'drizzle-orm'
import type { AuthLogger, AuthLogLevel } from './create-auth.types'

/** RFC 6749 and RFC 7009 error codes; any other text in a provider's response stays out of the logs. */
const OAUTH_ERROR_CODES = new Set<unknown>([
	'invalid_request',
	'invalid_client',
	'invalid_grant',
	'unauthorized_client',
	'unsupported_grant_type',
	'invalid_scope',
	'unsupported_token_type',
	'access_denied',
	'server_error',
	'temporarily_unavailable',
])

/** Drizzle query errors embed SQL parameters, which include session tokens, and a provider's failed response arrives as a plain object holding its body: an error becomes its name and the SQLSTATE or Node code down its causes, any other object a known OAuth error code and its numeric status at most. */
function redactLogArgument(argument: unknown) {
	if (argument instanceof Error)
		return [argument.name, findDriverErrorCode(argument)]
			.filter(Boolean)
			.join(' ')
	if (typeof argument !== 'object' || argument === null) return argument

	const code =
		'error' in argument && OAUTH_ERROR_CODES.has(argument.error)
			? String(argument.error)
			: '[object]'

	return 'status' in argument && typeof argument.status === 'number'
		? `${code} ${argument.status}`
		: code
}

/** A failed query (a read timeout or a dropped connection has no code) or any error with a SQLSTATE or Node code down its causes; an expired OAuth state or a reused authorization code is neither. */
function isDatabaseError(argument: unknown): argument is Error {
	return (
		argument instanceof DrizzleQueryError ||
		(argument instanceof Error && findDriverErrorCode(argument) !== undefined)
	)
}

/** Better Auth's logger: every argument redacted, and each database error it logs at level `error` handed whole to `captureError`, since an endpoint that answers 500 itself never lets it reach the caller. Other errors are only logged. */
export function createRedactingLogger(
	log: AuthLogger,
	captureError: (error: Error) => void
) {
	return {
		log: (level: AuthLogLevel, message: unknown, ...args: unknown[]) => {
			log(
				level,
				`[Better Auth] ${String(redactLogArgument(message))}`,
				...args.map(redactLogArgument)
			)

			if (level === 'error')
				for (const argument of [message, ...args])
					if (isDatabaseError(argument)) captureError(argument)
		},
	}
}
