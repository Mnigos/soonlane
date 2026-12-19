import { existsSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { constants } from 'node:os'
import path from 'node:path'
import { SentryCli } from '@sentry/cli'
import { readBuildInfo } from '@soonlane/vite-config/build-info'
import {
	readSourceMapUpload,
	type SourceMapUpload,
} from '@soonlane/vite-config/source-map-upload'

/**
 * Bundles the API into `dist`, inlining `APP_COMMIT` only from `commit.env`. With `SENTRY_AUTH_TOKEN` it also writes
 * external source maps, injects debug IDs with sentry-cli, checks that every bundle registers its ID, and uploads the
 * maps to Rethrows; a failed step fails the build. Without the token it never looks for sentry-cli. Every exit deletes
 * the `.map` files from `dist`, so a failed upload leaves none behind; a SIGINT or SIGTERM stops the running step first.
 */
const APP_DIRECTORY = path.resolve(import.meta.dir, '..')
const OUT_DIRECTORY = path.join(APP_DIRECTORY, 'dist')
/** Rethrows answers "Too many uploads in progress" while two other uploads run, and sentry-cli does not retry it. */
const UPLOAD_ATTEMPTS = 3
const UPLOAD_RETRY_DELAY_MS = 15_000
/**
 * Bun ends a bundle built with `--sourcemap=external` with its own debug ID line and writes the ID into the map.
 * sentry-cli then counts the file as injected and adds no registration snippet, so the SDK never learns the ID at run
 * time. Without the line, sentry-cli injects the snippet and keeps the ID already in the map.
 */
const BUN_DEBUG_ID_LINE = /\n\/\/# debugId=[\dA-Fa-f-]+\n?$/u
/** sentry-cli's snippet that registers a bundle's debug ID with the SDK at run time. */
const DEBUG_ID_REGISTRATION = '_sentryDebugIds[n]="'
/** A commit inherited from the shell would win over `commit.env`. */
const { APP_COMMIT: _inheritedCommit, ...buildEnv } = process.env
/**
 * sentry-cli reads no `.env` file, checks for no update, and never ends a failed command with 0, which an inherited
 * `SENTRY_ALLOW_FAILURE` makes it do. The URL, organization and project are its arguments. `SENTRY_BINARY_PATH` goes
 * too: `uploadMaps` always runs the pinned native binary.
 */
const {
	SENTRY_ALLOW_FAILURE: _allowFailure,
	SENTRY_BINARY_PATH: _binaryPath,
	...inheritedCliEnv
} = process.env
const cliEnv = {
	...inheritedCliEnv,
	SENTRY_LOAD_DOTENV: '0',
	SENTRY_DISABLE_UPDATE_CHECK: 'true',
}

type Env = Record<string, string | undefined>
type Signal = 'SIGINT' | 'SIGTERM'

/** The step running now, which a signal stops and waits for before the maps are deleted. */
let runningChild: ReturnType<typeof Bun.spawn> | undefined
/** Set by a signal, so no further step or upload attempt starts. */
let stopping = false

/** Whether the command exited with 0; Bun resolves a child ended by a signal to 128 plus the signal's number. */
async function run(command: string[], env: Env) {
	if (stopping) return false

	const child = Bun.spawn(command, {
		cwd: APP_DIRECTORY,
		env,
		stdio: ['ignore', 'inherit', 'inherit'],
	})

	runningChild = child
	const exitCode = await child.exited
	runningChild = undefined

	return exitCode === 0
}

async function runWithRetries(command: string[], attempt = 1) {
	if (await run(command, cliEnv)) return true
	if (stopping || attempt === UPLOAD_ATTEMPTS) return false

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

/** The debug ID Bun wrote into a map and sentry-cli keeps there. */
async function readDebugId(mapPath: string) {
	const map: unknown = await Bun.file(mapPath).json()

	if (typeof map !== 'object' || map === null || !('debugId' in map))
		return undefined

	return typeof map.debugId === 'string' ? map.debugId : undefined
}

/**
 * Whether every `.js` with a `.map` beside it registers the map's debug ID through sentry-cli's snippet, and at least
 * one does. Bun's debug ID line in another form survives `dropBunDebugIds`, sentry-cli then skips the file, and only
 * this check notices.
 */
async function registersDebugIds() {
	const scripts = await Array.fromAsync(
		new Bun.Glob('**/*.js').scan(OUT_DIRECTORY)
	)
	const mapped = scripts.filter(file =>
		existsSync(path.join(OUT_DIRECTORY, `${file}.map`))
	)
	const registered = await Promise.all(
		mapped.map(async file => {
			const filePath = path.join(OUT_DIRECTORY, file)
			const debugId = await readDebugId(`${filePath}.map`)
			const code = await Bun.file(filePath).text()

			return (
				debugId !== undefined &&
				code.includes(`${DEBUG_ID_REGISTRATION}${debugId}"`)
			)
		})
	)

	if (mapped.length > 0 && registered.every(Boolean)) return true

	console.error(
		"Expected every .js in dist with a .map to register its debug ID through sentry-cli's snippet after sourcemaps inject; Bun's debug ID line may have taken another form"
	)

	return false
}

/**
 * Runs the pinned `@sentry/cli`'s native binary, resolved here so a build without the token never looks for it. Its
 * Node wrapper exits 0 when the binary dies from a signal, and Railpack's image has no Node for the wrapper's shebang.
 */
async function uploadMaps({ url, org, projects }: SourceMapUpload) {
	const { commit } = readBuildInfo(new URL('..', import.meta.url))
	// `getPath` prefers an inherited `SENTRY_BINARY_PATH`, which could name the Node wrapper that exits 0 on a signal.
	delete process.env.SENTRY_BINARY_PATH
	const cli = [SentryCli.getPath(), '--url', url, 'sourcemaps']

	await dropBunDebugIds()

	if (!(await run([...cli, 'inject', OUT_DIRECTORY], cliEnv))) return false
	if (!(await registersDebugIds())) return false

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

/**
 * Reads the upload settings first, so settings that fail their check (a required token missing, a foreign URL) fail
 * the build inside the `try` whose `finally` deletes the maps an interrupted earlier build left in `dist`.
 */
async function build() {
	const upload = readSourceMapUpload()

	// A reused workspace could hold an earlier build's bundles, which `inject` and the upload would pick up with these.
	await rm(OUT_DIRECTORY, { recursive: true, force: true })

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
		await rm(path.join(OUT_DIRECTORY, map), { force: true })
}

/**
 * A signal ends the process without the `finally` below, for example between upload attempts, so it stops the
 * running step, waits for it, deletes the maps and exits with the signal's code.
 */
async function stopOnSignal(signal: Signal) {
	stopping = true
	runningChild?.kill(signal)
	await runningChild?.exited
	await deleteMaps()
	process.exit(128 + constants.signals[signal])
}

for (const signal of ['SIGINT', 'SIGTERM'] as const)
	process.once(signal, () => void stopOnSignal(signal))

try {
	if (!(await build())) process.exitCode = 1
} finally {
	await deleteMaps()
}
