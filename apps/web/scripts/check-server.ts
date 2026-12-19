import { cp, mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

/**
 * Starts the built server from a copy outside the repo, as Railway runs it, so
 * a module Nitro did not bundle cannot resolve from the workspace
 * node_modules, and checks what the hosting depends on: no source map in the
 * output, which the server would serve (a map it finds is deleted before the
 * check fails, so a failed build leaves none), robots blocking every
 * crawler on every host, the app at root paths, no public page, compression, the asset
 * cache headers, the health route, Android's asset links and the hand-off
 * pages' headers in any letter case.
 */
const OUTPUT_DIR = path.resolve(import.meta.dirname, '../.output')
const IMMUTABLE = 'immutable'
const BLOCKING_ROBOTS = 'User-agent: *\nDisallow: /\n'
/** The session layout's robots tag, which only the app's routes render. */
const APP_ROUTE_MARKER = 'noindex, nofollow'
/** A made-up certificate hash the copy's server lists in `assetlinks.json`; malformed entries next to it are dropped. */
const FINGERPRINT = Array.from({ length: 32 }, () => 'AB').join(':')
const START_TIMEOUT_MS = 10_000
const POLL_INTERVAL_MS = 100

interface Case {
	name: string
	path: string
	headers?: Record<string, string>
	check: (response: Response, body: string) => boolean
}

async function findFreePort() {
	const probe = Bun.serve({ port: 0, fetch: () => new Response() })
	const { port } = probe

	await probe.stop(true)

	return port
}

async function waitForHealth(origin: string, deadline: number) {
	while (Date.now() < deadline) {
		try {
			const response = await fetch(`${origin}/health`)

			if (response.ok) return
		} catch {
			// Not listening yet.
		}
		await Bun.sleep(POLL_INTERVAL_MS)
	}

	throw new Error(
		`The server did not answer /health within ${START_TIMEOUT_MS} ms`
	)
}

const outputFiles = await readdir(OUTPUT_DIR, { recursive: true })
const maps = outputFiles.filter(name => name.endsWith('.map'))

if (maps.length > 0) {
	await Promise.all(maps.map(async map => await rm(path.join(OUTPUT_DIR, map))))
	throw new Error(
		`The build left source maps in .output, deleted now: ${maps.join(', ')}`
	)
}

const assets = await readdir(path.join(OUTPUT_DIR, 'public/assets'))
const asset = assets.find(
	name => name.endsWith('.js') && assets.includes(`${name}.br`)
)

if (!asset)
	throw new Error('The build wrote no precompressed script to public/assets')

const CASES: Case[] = [
	...['app.soonlane.com', 'soonlane.com', 'app.staging.soonlane.com'].map(
		host => ({
			name: `robots blocking every crawler on ${host}`,
			path: '/robots.txt',
			headers: { host },
			check: (response: Response, body: string) =>
				response.ok &&
				body === BLOCKING_ROBOTS &&
				response.headers.get('cache-control') === 'no-cache',
		})
	),
	...['/', '/today', '/login'].map(appPath => ({
		name: `the app at ${appPath}, gzipped`,
		path: appPath,
		headers: { 'accept-encoding': 'gzip' },
		// No API runs here, so the session lookup fails; the session layout's robots tag shows an app route matched.
		check: (response: Response, body: string) =>
			response.headers.get('content-encoding') === 'gzip' &&
			body.includes(APP_ROUTE_MARKER),
	})),
	{
		name: 'no public page',
		path: '/privacy',
		check: response => response.status === 404,
	},
	{
		name: 'an existing asset, precompressed and cached for good',
		path: `/assets/${asset}`,
		headers: { 'accept-encoding': 'br' },
		check: response =>
			response.ok &&
			response.headers.get('content-encoding') === 'br' &&
			(response.headers.get('cache-control') ?? '').includes(IMMUTABLE),
	},
	{
		name: 'a missing asset, a 404 nobody keeps',
		path: '/assets/missing-chunk.js',
		check: response =>
			response.status === 404 &&
			response.headers.get('cache-control') === 'no-store',
	},
	{
		name: 'the health route',
		path: '/health',
		check: (response, body) => response.ok && body.includes('"ok":true'),
	},
	{
		name: "Android's asset links, as JSON without a redirect",
		path: '/.well-known/assetlinks.json',
		check: (response, body) =>
			response.status === 200 &&
			response.headers.get('content-type') ===
				'application/json;charset=utf-8' &&
			body ===
				`[{"relation":["delegate_permission/common.handle_all_urls"],"target":{"namespace":"android_app","package_name":"com.mnigos.soonlane","sha256_cert_fingerprints":["${FINGERPRINT}"]}}]`,
	},
	{
		name: "Android's callback page, kept out of caches and referrers",
		path: '/android/callback?code=x',
		check: response =>
			response.ok &&
			response.headers.get('cache-control') === 'no-store' &&
			response.headers.get('referrer-policy') === 'no-referrer',
	},
	{
		name: "Another letter case of Android's callback page, refused and kept out of caches",
		path: '/Android/callback?code=x',
		check: response =>
			response.status === 404 &&
			response.headers.get('cache-control') === 'no-store',
	},
]

/**
 * The source map upload token is for the build only; the started server, like Railway's, runs without it. Nor does it
 * get the DSN Railway also gives the build, so the check sends Rethrows no session and no error.
 */
const {
	SENTRY_AUTH_TOKEN: _uploadToken,
	SENTRY_DSN: _dsn,
	...serverEnv
} = process.env
const copyDir = await mkdtemp(path.join(tmpdir(), 'soonlane-web-server-'))
const port = await findFreePort()
const origin = `http://127.0.0.1:${port}`

await cp(OUTPUT_DIR, path.join(copyDir, '.output'), { recursive: true })

const server = Bun.spawn(['bun', '.output/server/index.mjs'], {
	cwd: copyDir,
	env: {
		...serverEnv,
		PORT: String(port),
		ANDROID_CERT_FINGERPRINTS: ` ${FINGERPRINT.toLowerCase()}, not-a-hash`,
	},
	stdout: 'ignore',
	stderr: 'inherit',
})

try {
	await waitForHealth(origin, Date.now() + START_TIMEOUT_MS)

	const failures: string[] = []

	for (const { name, path: casePath, headers, check } of CASES) {
		const response = await fetch(`${origin}${casePath}`, { headers })
		const body = await response.text()

		if (!check(response, body))
			failures.push(
				`${name} (${casePath}): ${response.status} ${JSON.stringify(Object.fromEntries(response.headers))}`
			)
	}

	if (failures.length > 0) {
		console.error(`The built server fails:\n\n${failures.join('\n')}`)
		process.exitCode = 1
	} else console.log(`The built server passes ${CASES.length} checks.`)
} finally {
	server.kill()
	await server.exited
	await rm(copyDir, { recursive: true, force: true })
}
