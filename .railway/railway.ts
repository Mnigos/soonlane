import {
	defineRailway,
	github,
	postgres,
	preserve,
	project,
	service,
} from 'railway/iac'

/** Owns only what this file declares, so applying it never touches resources made elsewhere, such as production's Postgres. */
export const partial = 'soonlane'

const HOSTS = {
	production: {
		api: 'api.soonlane.com',
		landing: 'soonlane.com',
		app: 'app.soonlane.com',
		cookiePrefix: 'soonlane',
		cookieDomain: 'soonlane.com',
	},
	staging: {
		api: 'api.staging.soonlane.com',
		landing: 'staging.soonlane.com',
		app: 'app.staging.soonlane.com',
		cookiePrefix: 'soonlane-staging',
		cookieDomain: 'staging.soonlane.com',
	},
} as const
const PORT = 8080
const REGION = 'europe-west4-drams3a'
/** What the web build reads besides its own app; a change elsewhere, such as `apps/api` or `packages/db`, leaves the app alone. */
const WEB_WATCH_PATTERNS = [
	'/apps/web/**',
	'/packages/analytics/**',
	'/packages/app/**',
	'/packages/auth/**',
	'/packages/contracts/**',
	'/packages/domain/**',
	'/packages/ui/**',
	'/tooling/tailwind-config/**',
	'/tooling/typescript-config/**',
	'/tooling/vite-config/**',
	'/version.json',
	'/package.json',
	'/bun.lock',
	'/bunfig.toml',
]
/** What the landing's image build reads; a release PR's `CHANGELOG.md` rebuilds `/changelog`. */
const LANDING_WATCH_PATTERNS = [
	'/apps/landing/**',
	'/packages/analytics/**',
	'/packages/auth/**',
	'/packages/domain/**',
	'/packages/ui/**',
	'/tooling/tailwind-config/**',
	'/tooling/typescript-config/**',
	'/tooling/vite-config/**',
	'/version.json',
	'/CHANGELOG.md',
	'/.dockerignore',
	'/package.json',
	'/bun.lock',
	'/bunfig.toml',
]
/**
 * Read at build time, entered by hand per service: Rethrows' URL, organization and project, the upload token (sealed),
 * and `SOURCEMAPS_REQUIRED=1` in production only, which fails a build without the token (docs/error-reporting.md).
 */
const SOURCE_MAP_UPLOAD_VARIABLES = {
	SENTRY_URL: preserve(),
	SENTRY_ORG: preserve(),
	SENTRY_PROJECT: preserve(),
	SENTRY_AUTH_TOKEN: preserve(),
	SOURCEMAPS_REQUIRED: preserve(),
}
/** The GitHub source of production; staging has none, so only `railway up` from the deploy workflow deploys it. */
const PRODUCTION_SOURCE = github('Mnigos/soonlane', {
	branch: 'main',
	checkSuites: true,
})

function isKnownEnvironment(name: string): name is keyof typeof HOSTS {
	return Object.hasOwn(HOSTS, name)
}

export default defineRailway(ctx => {
	const environment = ctx.environment ?? ''

	if (!isKnownEnvironment(environment))
		throw new Error(`No Railway config for environment "${environment}"`)

	const hosts = HOSTS[environment]
	const isProduction = environment === 'production'
	// Production's Postgres was set up by hand (docs/railway-postgres.md), so only staging declares one here.
	const database = isProduction
		? undefined
		: postgres('Postgres', { region: REGION })

	const api = service('api', {
		source: isProduction ? PRODUCTION_SOURCE : undefined,
		build: {
			builder: 'RAILPACK',
			buildCommand: 'bun run --cwd apps/api build',
			// Railway skips `railway up` uploads that change no watched path too, so staging watches everything.
			watchPatterns: isProduction
				? [
						'/apps/api/**',
						'/tooling/vite-config/**',
						'/packages/analytics/**',
						'/packages/auth/**',
						'/packages/contracts/**',
						'/packages/db/**',
						'/packages/domain/**',
						'/version.json',
						'/tooling/typescript-config/**',
						'/package.json',
						'/bun.lock',
						'/bunfig.toml',
					]
				: null,
		},
		// Runs where the private network is reachable; a failure keeps the previous deployment live.
		preDeploy: 'env -u SENTRY_AUTH_TOKEN bun packages/db/scripts/migrate.ts',
		// The source map upload token is a build variable; Railway also gives it to the running service.
		start: 'env -u SENTRY_AUTH_TOKEN bun apps/api/dist/main.js',
		healthcheck: '/health',
		// Covers the server's 15 s drain plus the final flush of PostHog and Sentry, run together (`posthog-analytics.layer.ts`), before SIGKILL.
		deploy: { drainingSeconds: 30 },
		regions: { [REGION]: 1 },
		domains: [{ domain: hosts.api, port: PORT }],
		env: {
			PORT: String(PORT),
			APP_ENV: environment,
			API_URL: `https://${hosts.api}`,
			APP_URL: `https://${hosts.app}`,
			LANDING_URL: `https://${hosts.landing}`,
			TRUSTED_ORIGINS: `https://${hosts.app}`,
			AUTH_COOKIE_PREFIX: hosts.cookiePrefix,
			AUTH_COOKIE_DOMAIN: hosts.cookieDomain,
			MCP_DYNAMIC_REGISTRATION: 'true',
			// Production holds `${{Postgres.DATABASE_URL}}`, entered by hand.
			DATABASE_URL: database ? database.env.DATABASE_URL : preserve(),
			// Secrets, entered by hand per environment.
			AUTH_SECRET: preserve(),
			GOOGLE_CLIENT_ID: preserve(),
			GOOGLE_CLIENT_SECRET: preserve(),
			APPLE_TEAM_ID: preserve(),
			APPLE_KEY_ID: preserve(),
			APPLE_PRIVATE_KEY: preserve(),
			EMAIL_FROM: preserve(),
			RESEND_API_KEY: preserve(),
			API_PROXY_SECRET: preserve(),
			ALLOWED_EMAILS: preserve(),
			POSTHOG_KEY: preserve(),
			POSTHOG_PERSONAL_API_KEY: preserve(),
			// Rethrows' server DSN, entered by hand (docs/error-reporting.md).
			SENTRY_DSN: preserve(),
			...SOURCE_MAP_UPLOAD_VARIABLES,
			DESKTOP_MINIMUM_VERSION: preserve(),
			MOBILE_MINIMUM_VERSION: preserve(),
			TODOIST_CLIENT_ID: preserve(),
			TODOIST_CLIENT_SECRET: preserve(),
			LINEAR_CLIENT_ID: preserve(),
			LINEAR_CLIENT_SECRET: preserve(),
			STORE_REVIEW_EMAIL: preserve(),
			STORE_REVIEW_CODE: preserve(),
			STRIPE_SECRET_KEY: preserve(),
			STRIPE_WEBHOOK_SECRET: preserve(),
		},
	})

	const web = service('web', {
		source: isProduction ? PRODUCTION_SOURCE : undefined,
		build: {
			builder: 'RAILPACK',
			// Ends by starting the built server and checking it (`apps/web/scripts/check-server.ts`).
			buildCommand: 'bun run --cwd apps/web build',
			watchPatterns: isProduction ? WEB_WATCH_PATTERNS : null,
		},
		// Railpack sets CI=true at run time, which turns off the server's graceful shutdown. The source map upload token is a build variable; Railway also gives it to the running service.
		start:
			'env -u CI -u SENTRY_AUTH_TOKEN bun apps/web/.output/server/index.mjs',
		healthcheck: '/health',
		// Covers the server's 15 s graceful close (SERVER_SHUTDOWN_TIMEOUT) and its 5 s forced close before SIGKILL.
		deploy: { drainingSeconds: 30 },
		regions: { [REGION]: 1 },
		domains: [{ domain: hosts.app, port: PORT }],
		env: {
			PORT: String(PORT),
			SERVER_SHUTDOWN_TIMEOUT: '15',
			// Read at build time: the analytics environment, the browser's API and the landing the app links to.
			APP_ENV: environment,
			VITE_API_URL: `https://${hosts.api}`,
			VITE_LANDING_URL: `https://${hosts.landing}`,
			VITE_AUTH_COOKIE_PREFIX: hosts.cookiePrefix,
			// Server rendering reaches the API inside the environment, over plain http.
			API_INTERNAL_URL: `http://api.railway.internal:${PORT}`,
			API_PROXY_SECRET: api.env.API_PROXY_SECRET,
			VITE_POSTHOG_KEY: preserve(),
			// Rethrows' DSNs, entered by hand: the browser's at build time, the server's at start (docs/error-reporting.md).
			VITE_SENTRY_DSN: preserve(),
			SENTRY_DSN: preserve(),
			...SOURCE_MAP_UPLOAD_VARIABLES,
			// Read per request: the SHA-256 of the Android signing certificates `assetlinks.json` lists, entered by hand.
			ANDROID_CERT_FINGERPRINTS: preserve(),
		},
	})

	// Static files from `apps/landing/Dockerfile`; the build reads only these two variables (`landing-environment.constants.ts`).
	const landing = service('landing', {
		source: isProduction ? PRODUCTION_SOURCE : undefined,
		build: {
			builder: 'DOCKERFILE',
			dockerfilePath: 'apps/landing/Dockerfile',
			watchPatterns: isProduction ? LANDING_WATCH_PATTERNS : null,
		},
		healthcheck: '/health',
		regions: { [REGION]: 1 },
		domains: [{ domain: hosts.landing, port: PORT }],
		env: {
			PORT: String(PORT),
			APP_ENV: environment,
			VITE_POSTHOG_KEY: preserve(),
		},
	})

	return project('Soonlane', {
		resources: database ? [database, api, web, landing] : [api, web, landing],
	})
})
