import { z } from 'zod'
import { normalizeEmail } from './auth-policy.helper'

/** RFC 5321's limit on an address's length. */
const MAX_EMAIL_LENGTH = 254

/** An address as email sign-in reads it: trimmed and lowercased, then checked. */
export const emailAddressSchema = z
	.string()
	.transform(normalizeEmail)
	.pipe(z.email().max(MAX_EMAIL_LENGTH))
