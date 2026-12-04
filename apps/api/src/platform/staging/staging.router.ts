import { oc } from '@orpc/contract'
import { implement } from '@orpc/server'
import { Effect, Schema } from 'effect'
import { mapDomainErrors } from '../rpc/rpc.base'
import type { RpcContext } from '../rpc/rpc.context'
import { STAGING_FAILURE_ID, toStagingFailure } from './staging-failure.errors'

/** Outside `@soonlane/contracts`, so no client knows it; `createRpcHandler` serves it on staging only. */
const stagingContract = {
	staging: {
		fail: oc.input(
			Schema.toStandardSchemaV1(
				Schema.Struct({
					id: Schema.String.check(Schema.isPattern(STAGING_FAILURE_ID)),
				})
			)
		),
	},
}

const os = implement(stagingContract)
	.$context<RpcContext>()
	.use(mapDomainErrors)

/** `staging.fail` dies with the failure its id names, a defect `mapDomainErrors` reports like any other (`docs/error-reporting.md`). */
export const stagingRouter = {
	staging: {
		fail: os.staging.fail.effect(function* ({ input }) {
			return yield* Effect.die(toStagingFailure(input.id))
		}),
	},
}
