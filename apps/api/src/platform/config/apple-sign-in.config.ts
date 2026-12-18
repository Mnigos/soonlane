import { Config, Option, type Redacted, Schema } from 'effect'

/** The Sign in with Apple key of the Apple Developer team that owns the iPhone app; the API signs its client secrets with it. */
export interface AppleSignInConfig {
	readonly teamId: string
	/** Not a secret, but the name reads as one, so it is handled like one. */
	readonly keyId: Redacted.Redacted
	/** The `.p8` file's PEM text. */
	readonly privateKey: Redacted.Redacted
}

const PEM_HEADER = '-----BEGIN PRIVATE KEY-----'

const applePrivateKeySchema = Schema.String.check(
	Schema.makeFilter(
		value =>
			value.trim().startsWith(PEM_HEADER) ||
			`APPLE_PRIVATE_KEY must be the whole .p8 file, starting with ${PEM_HEADER}`
	)
)

/** All three variables or none, as with an OAuth client: with one set, the others are read as required, so the start fails naming them. */
export const appleSignInConfig = Config.all({
	teamId: Config.option(Config.NonEmptyString('APPLE_TEAM_ID')),
	keyId: Config.option(Config.Redacted('APPLE_KEY_ID')),
	privateKey: Config.option(Config.Redacted('APPLE_PRIVATE_KEY')),
}).pipe(
	Config.flatMap(({ teamId, keyId, privateKey }) =>
		Option.isNone(teamId) && Option.isNone(keyId) && Option.isNone(privateKey)
			? Config.succeed(undefined)
			: Config.all({
					teamId: Config.NonEmptyString('APPLE_TEAM_ID'),
					keyId: Config.Redacted('APPLE_KEY_ID'),
					privateKey: Config.schema(
						Schema.Redacted(applePrivateKeySchema),
						'APPLE_PRIVATE_KEY'
					),
				})
	)
)
