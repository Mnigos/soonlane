import { APP_PATHS } from '@soonlane/app/app-paths'
import { LINEAR_COPY } from '@soonlane/app/linear/helpers/linear-copy.constants'
import { LINK_USER_PARAM } from '@soonlane/auth'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'
import { OtherAccountNotice } from '@/modules/identity/presentation/components/other-account-notice'
import { isOtherLinkAccount } from '@/modules/identity/presentation/helpers/link-account.helper'
import { runLinearLink } from '../helpers/linear-link.helper'

const linearSearchSchema = z.object({
	error: z.string().optional().catch(undefined),
	returned: z.boolean().optional().catch(undefined),
	known: z.string().optional().catch(undefined),
	reconnect: z.string().optional().catch(undefined),
	[LINK_USER_PARAM]: z.string().optional().catch(undefined),
})

/**
 * Where the user menu, also the desktop app's through the system browser, links a Linear workspace or reconnects one and where Linear returns;
 * browser-only, since the link needs the page's cookies. It shows something only when the desktop app opened it for another account.
 */
export const Route = createFileRoute('/_session/_shell/linear')({
	ssr: false,
	validateSearch: linearSearchSchema,
	loaderDeps: ({ search }) => search,
	loader: async ({ context, deps }) => {
		if (isOtherLinkAccount(deps[LINK_USER_PARAM], context.user.id))
			return { isOtherAccount: true }
		if (!(await runLinearLink(context.queryClient, deps)))
			throw redirect({ to: APP_PATHS.upcoming, replace: true })

		return { isOtherAccount: false }
	},
	head: () => ({ meta: [{ title: 'Linear · Soonlane' }] }),
	component: LinearRoute,
})

function LinearRoute() {
	const { isOtherAccount } = Route.useLoaderData()
	const { user } = Route.useRouteContext()

	return isOtherAccount ? (
		<OtherAccountNotice
			heading={LINEAR_COPY.menuConnect}
			signedInAs={user.email}
		/>
	) : null
}
