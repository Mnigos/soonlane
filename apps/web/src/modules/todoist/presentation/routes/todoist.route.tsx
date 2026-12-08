import { LINK_USER_PARAM } from '@soonlane/auth'
import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { OtherAccountNotice } from '@/modules/identity/presentation/components/other-account-notice'
import { isOtherLinkAccount } from '@/modules/identity/presentation/helpers/link-account.helper'
import { TodoistImportPage } from '../components/todoist-import-page'
import { TODOIST_COPY } from '../helpers/todoist-copy.constants'

const todoistSearchSchema = z.object({
	error: z.string().optional().catch(undefined),
	[LINK_USER_PARAM]: z.string().optional().catch(undefined),
})

export const Route = createFileRoute('/_session/_shell/todoist')({
	validateSearch: todoistSearchSchema,
	head: () => ({ meta: [{ title: `${TODOIST_COPY.introTitle} · Soonlane` }] }),
	component: TodoistRoute,
})

function TodoistRoute() {
	const search = Route.useSearch()
	const { user } = Route.useRouteContext()

	if (isOtherLinkAccount(search[LINK_USER_PARAM], user.id))
		return (
			<OtherAccountNotice
				heading={TODOIST_COPY.introTitle}
				signedInAs={user.email}
			/>
		)

	return <TodoistImportPage linkError={search.error} />
}
