import { rm } from 'node:fs/promises'
import path from 'node:path'
import { readBuildInfo } from '@soonlane/vite-config/build-info'
import { readSourceMapUpload } from '@soonlane/vite-config/source-map-upload'

/**
 * Bundles the API into `dist`, inlining `APP_COMMIT` only from `commit.env`. With `SENTRY_AUTH_TOKEN` it also writes
 * external source maps, injects debug IDs with sentry-cli, uploads the maps to Rethrows and deletes them from `dist`;
 * a failed upload fails the build. Without the token it runs `bun build` alone, as before.
 */
const APP_DIRECTORY = path.resolve(import.meta.dir, '..')
const OUT_DIRECTORY = path.join(APP_DIRECTORY, 'dist')
/** The pinned `@sentry/cli`, run on Bun: Railpack's image has no Node for its wrapper's shebang. */
const SENTRY_CLI = [
	process.execPath,
	path.join(APP_DIRECTORY, 'node_modules/.bin/sentry-cli'),
]
/** Rethrows answers "Too many uploads in progress" while two other uploads run, and sentry-cli does not retry it. */
const UPLOAD_ATTEMPTS = 3
const UPLOAD_RETRY_DELAY_MS = 15_000
const upload = readSourceMapUpload()
/** A commit inherited from the shell would win over `commit.env`. */
const { APP_COMMIT: _inheritedCommit, ...buildEnv } = process.env
/** sentry-cli reads no `.env` file and checks for no update; the URL, organization and project are its arguments. */
const cliEnv = {
	...process.env,
	SENTRY_LOAD_DOTENV: '0',
	SENTRY_DISABLE_UPDATE_CHECK: 'true',
}

type Env = Record<string, string | undefined>

async function run(command: string[], env: Env) {
	const child = Bun.spawn(command, {
		cwd: APP_DIRECTORY,
		env,
		stdio: ['ignore', 'inherit', 'inherit'],
	})

	return (await child.exited) === 0
}

async function runOrExit(command: string[], env: Env) {
	if (!(await run(command, env))) process.exit(1)
}

async function runWithRetries(command: string[], attempt = 1) {
	if (await run(command, cliEnv)) return
	if (attempt === UPLOAD_ATTEMPTS) process.exit(1)

	console.warn(`Upload attempt ${attempt} of ${UPLOAD_ATTEMPTS} failed`)
	await Bun.sleep(UPLOAD_RETRY_DELAY_MS)
	await runWithRetries(command, attempt + 1)
}

await runOrExit(
	[
		process.execPath,
		'build',
		'src/main.ts',
		'--target=bun',
		'--outdir=dist',
		'--env-file=commit.env',
		'--env=APP_COMMIT*',
		...(upload ? ['--sourcemap=external'] : []),
	],
	buildEnv
)

if (upload) {
	const { commit } = readBuildInfo(new URL('..', import.meta.url))
	const cli = [...SENTRY_CLI, '--url', upload.url, 'sourcemaps']

	await runOrExit([...cli, 'inject', OUT_DIRECTORY], cliEnv)
	await runWithRetries([
		...cli,
		'upload',
		'--org',
		upload.org,
		...upload.projects.flatMap(project => ['--project', project]),
		'--release',
		commit,
		OUT_DIRECTORY,
	])

	for await (const map of new Bun.Glob('**/*.map').scan(OUT_DIRECTORY))
		await rm(path.join(OUT_DIRECTORY, map))
}
