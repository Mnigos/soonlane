/** A Linear issue's identifier, its team key and number such as `SOON-236`; match it ignoring case. */
export const LINEAR_IDENTIFIER_PATTERN = String.raw`[a-z][a-z0-9]*-\d+`
/** Typographic quotes count too, since macOS may swap them in as one types. */
const TYPED_IDENTIFIER = new RegExp(
	String.raw`(?<=^|[\s(\["'“‘])${LINEAR_IDENTIFIER_PATTERN}(?=[)\]"'”’!,.:;?]*(?:\s|$))`,
	'giu'
)

/** Every issue identifier typed as a word in a task's text, upper-cased, with where it sits; brackets, quotes and punctuation may wrap it. */
export function findTypedLinearIssues(text: string) {
	return [...text.matchAll(TYPED_IDENTIFIER)].map(match => ({
		identifier: match[0].toUpperCase(),
		start: match.index,
		end: match.index + match[0].length,
	}))
}

export type TypedLinearIssue = ReturnType<typeof findTypedLinearIssues>[number]
