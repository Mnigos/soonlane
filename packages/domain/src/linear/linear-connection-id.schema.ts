import { z } from 'zod'

/** A Linear connection: the id of its row in Better Auth's `account`, one per Linear workspace the user linked. */
export const linearConnectionIdSchema = z.uuid().brand<'LinearConnectionId'>()
export type LinearConnectionId = z.infer<typeof linearConnectionIdSchema>
