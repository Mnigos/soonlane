import { findDriverErrorCode } from '@soonlane/db'
import { Data } from 'effect'

export class DbError extends Data.TaggedError('DbError')<{
	readonly operation: string
	readonly cause: unknown
}> {}

const UNIQUE_VIOLATION_CODE = '23505'
const FOREIGN_KEY_VIOLATION_CODE = '23503'
const CHECK_VIOLATION_CODE = '23514'
const TRANSACTION_ABORT_CODES = new Set(['40001', '40P01'])

function hasViolation(
	cause: unknown,
	code: string,
	constraint: string
): boolean {
	if (typeof cause !== 'object' || cause === null) return false
	if (
		'code' in cause &&
		cause.code === code &&
		'constraint' in cause &&
		cause.constraint === constraint
	)
		return true

	return 'cause' in cause && hasViolation(cause.cause, code, constraint)
}

/** Drizzle wraps the driver error, so the violated constraint can sit several causes deep. */
export function isUniqueViolation(error: DbError, constraint: string) {
	return hasViolation(error.cause, UNIQUE_VIOLATION_CODE, constraint)
}

/** A write that references a row another transaction deleted in the meantime. */
export function isForeignKeyViolation(error: DbError, constraint: string) {
	return hasViolation(error.cause, FOREIGN_KEY_VIOLATION_CODE, constraint)
}

/** A write another request made invalid in the meantime, e.g. by clearing a field the check needs. */
export function isCheckViolation(error: DbError, constraint: string) {
	return hasViolation(error.cause, CHECK_VIOLATION_CODE, constraint)
}

/** A transaction Postgres rolled back as a serialization failure (`40001`) or to break a deadlock (`40P01`); run again, it can succeed. */
export function isTransactionAbort(error: DbError) {
	const code = findDriverErrorCode(error.cause)

	return code !== undefined && TRANSACTION_ABORT_CODES.has(code)
}
