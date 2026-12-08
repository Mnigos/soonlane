import {
	PRO_NOT_CANCELLED,
	PRO_NOT_CANCELLED_MESSAGE,
} from './account-deletion.constants'

/** Rejects `AuthEvents.userDeleting` with an answer the deletion dialog can show; any other rejection answers 500. */
export class ProNotCancelledError extends Error {
	readonly code = PRO_NOT_CANCELLED

	constructor() {
		super(PRO_NOT_CANCELLED_MESSAGE)
		this.name = 'ProNotCancelledError'
	}
}
