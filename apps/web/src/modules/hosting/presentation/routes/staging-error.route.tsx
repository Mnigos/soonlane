import { Button } from '@soonlane/ui/components/button'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { z } from 'zod'

/** The runbook's ids look like `rth14-<run>-<case>`. */
const FAILURE_ID = /^[\w-]{1,64}$/u
const IS_STAGING = import.meta.env.APP_ENVIRONMENT === 'staging'

const stagingErrorSearchSchema = z.object({
	id: z.string().regex(FAILURE_ID).optional().catch(undefined),
})

/**
 * Staging only, a 404 elsewhere: the error reporting runbook (`docs/error-reporting.md`) throws here. The button, or a
 * load with `?id=`, throws in the browser under the route boundary (`defaultOnCatch`); a `POST` with `?id=` throws on
 * the web server.
 */
export const Route = createFileRoute('/staging/error')({
	// The server runs `beforeLoad`, so other environments answer 404; the page itself renders only in the browser.
	ssr: 'data-only',
	validateSearch: stagingErrorSearchSchema,
	beforeLoad: () => {
		if (!IS_STAGING) throw notFound()
	},
	head: () => ({ meta: [{ name: 'robots', content: 'noindex, nofollow' }] }),
	server: {
		handlers: {
			POST: ({ request }) => {
				const id = new URL(request.url).searchParams.get('id') ?? ''

				if (!(IS_STAGING && FAILURE_ID.test(id)))
					return new Response(null, { status: 404 })

				throw new Error(id)
			},
		},
	},
	component: StagingErrorRoute,
})

function StagingErrorRoute() {
	const { id } = Route.useSearch()
	const navigate = Route.useNavigate()

	if (id) throw new Error(id)

	return (
		<Button
			onClick={() => void navigate({ search: { id: `rth14-${Date.now()}-c` } })}
		>
			Throw
		</Button>
	)
}
