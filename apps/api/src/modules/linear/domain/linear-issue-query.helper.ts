import { LINEAR_IDENTIFIER_PATTERN } from '@soonlane/domain'

/** An issue's link, with or without the scheme: `linear.app/<workspace>/issue/<identifier>/<slug>`, where `<workspace>` is the workspace's URL key. */
const ISSUE_LINK = new RegExp(
	String.raw`^(?:https?:\/\/)?linear\.app\/([\w-]+)\/issue\/(${LINEAR_IDENTIFIER_PATTERN})(?:[/?#]|$)`,
	'iu'
)
const IDENTIFIER = new RegExp(`^${LINEAR_IDENTIFIER_PATTERN}$`, 'iu')
const OTHER_LINK = /^(?:https?:\/\/|www\.)\S*$/iu

export type LinearIssueQuery =
	| { match: 'assigned' }
	| { match: 'search'; term: string }
	| { match: 'link'; identifier: string; workspace?: string }
	| { match: 'otherLink' }

/** What the picker's field asks for: nothing typed lists the assigned issues, an identifier or an issue's link names one issue, a link also its workspace. */
export function parseLinearIssueQuery(query: string): LinearIssueQuery {
	const link = ISSUE_LINK.exec(query)
	const identifier = link?.[2] ?? IDENTIFIER.exec(query)?.[0]

	if (query === '') return { match: 'assigned' }
	if (identifier)
		return {
			match: 'link',
			identifier: identifier.toUpperCase(),
			workspace: link?.[1]?.toLowerCase(),
		}
	if (OTHER_LINK.test(query)) return { match: 'otherLink' }

	return { match: 'search', term: query }
}

/** Whether an issue's own link sits in the workspace a pasted link named; a bare identifier names none and fits any. */
export function isInLinearWorkspace(issueUrl: string, workspace?: string) {
	return (
		workspace === undefined ||
		ISSUE_LINK.exec(issueUrl)?.[1]?.toLowerCase() === workspace
	)
}
