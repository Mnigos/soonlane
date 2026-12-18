import { oc } from '@orpc/contract'
import { PLANS, userIdSchema } from '@soonlane/domain'
import { z } from 'zod'

export const sessionUserSchema = z.object({
	id: userIdSchema,
	email: z.email(),
	/** The name to show: Google's, or the address for an account without one. */
	name: z.string(),
	image: z.string().optional(),
	/** Read only by the web and desktop apps, never by the phone apps (ADR 0022); `pro` for everyone while this server has no Stripe keys. */
	plan: z.enum(PLANS),
})
export type SessionUser = z.infer<typeof sessionUserSchema>

/** Which ways in this server offers; a self-hosted copy may run without Google or without mail. Only the iPhone app offers Apple. */
export const signInMethodsSchema = z.object({
	google: z.boolean(),
	emailCode: z.boolean(),
	apple: z.boolean(),
})
export type SignInMethods = z.infer<typeof signInMethodsSchema>

export const identityContract = {
	me: oc.output(z.object({ user: sessionUserSchema.nullable() })),
	/** Public: the sign-in screens ask it before anyone is signed in. */
	signInMethods: oc.output(signInMethodsSchema),
}
