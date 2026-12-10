import { existsSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import path from 'node:path'
import { SentryCli } from '@sentry/cli'
import { readBuildInfo } from '@soonlane/vite-config/build-info'
import {
	readSourceMapUpload,
	type SourceMapUpload,
} from '@soonlane/vite-config/source-map-upload'

/**
 * Bundles the API into `dist`, inlining `APP_COMMIT` only from `commit.env`. With `SENTRY_AUTH_TOKEN` it also writes
 * external source maps, injects debug IDs with sentry-cli, uploads the maps to Rethrows; a failed step fails the
 * build. Every exit deletes the `.map` files from `dist`, so a failed upload leaves none behind.
 */
const APP_DIRECTORY = path.resolve(import.meta.dir, '..')
const OUT_DIRECTORY = path.join(APP_DIRECTORY, 'dist')
/**
 * The pinned `@sentry/cli`'s native binary. Its Node wrapper exits 0 when the binary dies from a signal, and
 * Railpack's image has no Node for the wrapper's shebang.
 */
const SENTRY_CLI = SentryCli.getPath()
/** Rethrows answers "Too many uploads in progress" while two other uploads run, and sentry-cli does not retry it. */
const UPLOAD_ATTEMPTS = 3
const UPLOAD_RETRY_DELAY_MS = 15_000
/**
 * Bun ends a bundle built with `--sourcemap=external` with its own debug ID line and writes the ID into the map.
 * sentry-cli then counts the file as injected and adds no registration snippet, so the SDK never learns the ID at run
 * time. Without the line, sentry-cli injects the snippet and keeps the ID already in the map.
 */
const BUN_DEBUG_ID_LINE = /\n\/\/# debugId=[\dA-Fa-f-]+\n?$/u
const upload = readSourceMapUpload()
/** A commit inherited from the shell would win over `commit.env`. */
const { APP_COMMIT: _inheritedCommit, ...buildEnv } = process.env
/**
 * sentry-cli reads no `.env` file, checks for no update, and never ends a failed command with 0, which an inherited
 * `SENTRY_ALLOW_FAILURE` makes it do. The URL, organization and project are its arguments.
 */
const { SENTRY_ALLOW_FAILURE: _allowFailure, ...inheritedCliEnv } = process.env
const cliEnv = {
	...inheritedCliEnv,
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

async function runWithRetries(command: string[], attempt = 1) {
	if (await run(command, cliEnv)) return true
	if (attempt === UPLOAD_ATTEMPTS) return false

	console.warn(`Upload attempt ${attempt} of ${UPLOAD_ATTEMPTS} failed`)
	await Bun.sleep(UPLOAD_RETRY_DELAY_MS)

	return await runWithRetries(command, attempt + 1)
}

async function dropBunDebugIds() {
	for await (const file of new Bun.Glob('**/*.js').scan(OUT_DIRECTORY)) {
		const filePath = path.join(OUT_DIRECTORY, file)
		const code = await Bun.file(filePath).text()

		await Bun.write(filePath, code.replace(BUN_DEBUG_ID_LINE, '\n'))
	}
}

async function uploadMaps({ url, org, projects }: SourceMapUpload) {
	const { commit } = readBuildInfo(new URL('..', import.meta.url))
	const cli = [SENTRY_CLI, '--url', url, 'sourcemaps']

	await dropBunDebugIds()

	if (!(await run([...cli, 'inject', OUT_DIRECTORY], cliEnv))) return false

	return await runWithRetries([
		...cli,
		'upload',
		'--org',
		org,
		...projects.flatMap(project => ['--project', project]),
		'--release',
		commit,
		OUT_DIRECTORY,
	])
}

async function build() {
	const built = await run(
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

	if (!built || !upload) return built

	return await uploadMaps(upload)
}

/** A `bun build` that failed early leaves no `dist`, and scanning a missing folder throws. */
async function deleteMaps() {
	if (!existsSync(OUT_DIRECTORY)) return

	for await (const map of new Bun.Glob('**/*.map').scan(OUT_DIRECTORY))
		await rm(path.join(OUT_DIRECTORY, map))
}

try {
	if (!(await build())) process.exitCode = 1
} finally {
	await deleteMaps()
}
