import type { ErrorMap } from '@orpc/contract'
import { PRO_REQUIRED_MESSAGE } from '@soonlane/domain'

/** For procedures only a Pro account may call; the server's check decides, the plan on `identity.me` only shapes the UI. */
export const billingErrors = {
	PRO_REQUIRED: { message: PRO_REQUIRED_MESSAGE },
} as const satisfies ErrorMap
