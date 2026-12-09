import { CODE_CHALLENGE_PATTERN, LOGIN_HINT_PARAM } from '@soonlane/auth'
import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { HandOffSignInScreen } from '../components/hand-off-sign-in-screen'
import { HAND_OFF_PAGE_HEADERS } from '../hand-off.constants'

const desktopSignInSearchSchema = z.object({
	challenge: z
		.string()
		.regex(CODE_CHALLENGE_PATTERN)
		.optional()
		.catch(undefined),
	error: z.string().optional().catch(undefined),
	fresh: z.boolean().optional().catch(undefined),
	[LOGIN_HINT_PARAM]: z.email().optional().catch(undefined),
	// Unprivileged ports only: a crafted link cannot aim the hand-off at a system service.
	port: z.number().int().min(1024).max(65_535).optional().catch(undefined),
})

export const Route = createFileRoute('/_session/desktop/sign-in')({
	validateSearch: desktopSignInSearchSchema,
	headers: () => HAND_OFF_PAGE_HEADERS,
	loaderDeps: ({ search }) => ({ fresh: search.fresh }),
	// Only the sign-in screen needs the methods: a signed-in hand-off never waits on them. A failure falls to the session layout's error screen, which offers a retry; never a screen without a way in.
	loader: async ({ context, deps }) =>
		context.me.user && !deps.fresh
			? undefined
			: await context.queryClient.query(
					context.orpc.identity.signInMethods.queryOptions()
				),
	head: () => ({ meta: [{ title: 'Desktop sign-in · Soonlane' }] }),
	component: DesktopSignInRoute,
})

function DesktopSignInRoute() {
	const { me } = Route.useRouteContext()
	const methods = Route.useLoaderData()
	const search = Route.useSearch()

	return (
		<HandOffSignInScreen
			app="desktop"
			challenge={search.challenge}
			fresh={search.fresh}
			freshLoginHint={search[LOGIN_HINT_PARAM]}
			methods={methods}
			oauthError={search.error}
			port={search.port}
			user={me.user}
		/>
	)
}
