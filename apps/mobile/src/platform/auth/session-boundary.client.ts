import { cancelHandOff } from './android-hand-off.client'

/** The requests a session end sends itself; their replies pass the boundary. */
const SESSION_END_PATHS = ['/sign-out', '/delete-user']

/** Bumped when a sign-out or an account deletion starts and when it ends; a reply to a request from another epoch is dropped. */
let authEpoch = 0
/** While a sign-out or an account deletion runs, no other reply stores a session and no sign-in starts. */
let pendingSessionEnd: Promise<void> | undefined
/** better-fetch hands the same context object to `onRequest` and, as `request`, to `onSuccess`. */
const requestEpochs = new WeakMap<object, number>()

/** The part of better-fetch's success context the boundary reads. */
interface AuthReply {
	request: { url: string | URL }
}

/** The boundary's `onRequest`: marks the request with the epoch it was sent in. */
export function markRequest(context: object) {
	requestEpochs.set(context, authEpoch)
}

/** Throws for a reply, other than a session end's own, that a sign-out or deletion overtook; Better Auth then keeps the cleared session. */
export function dropOvertakenReply({ request }: AuthReply) {
	const { pathname } = new URL(request.url)

	if (SESSION_END_PATHS.some(path => pathname.endsWith(path))) return
	if (requestEpochs.get(request) !== authEpoch || pendingSessionEnd)
		throw new Error('A sign-out or deletion overtook this request.')
}

/** The epoch a sign-in starts in, for `isOvertaken` once its native sheet or browser returns. */
export function currentEpoch() {
	return authEpoch
}

/** Whether a sign-out or deletion started since `epoch`, or still runs; a sign-in that started before it stores nothing. */
export function isOvertaken(epoch: number) {
	return epoch !== authEpoch || pendingSessionEnd !== undefined
}

/** Waits until no sign-out or deletion is pending, also one that starts while an earlier one settles. */
export async function sessionEndsSettled(): Promise<void> {
	if (!pendingSessionEnd) return

	await pendingSessionEnd
	await sessionEndsSettled()
}

/** Runs `end` as one boundary: replies to requests sent before or during it are dropped, and sign-in waits until it settles. */
export async function endSessionWith<T>(end: () => Promise<T>): Promise<T> {
	// Checks and claims in one step after each wait, so two waiters never both start.
	if (pendingSessionEnd) {
		await pendingSessionEnd

		return await endSessionWith(end)
	}

	authEpoch++
	cancelHandOff()

	const ending = end()
	const settled: Promise<void> = ending.then(noop, noop).finally(() => {
		authEpoch++
		if (pendingSessionEnd === settled) pendingSessionEnd = undefined
	})

	pendingSessionEnd = settled
	// The caller resumes only after the epoch bump, so its next request is not taken for an overtaken one.
	await settled

	return await ending
}

function noop() {
	return undefined
}
