/** The `/linear` page that replaces one lapsed connection; the page reads `reconnect` and leaves a healthy connection alone. `connectHref` may already carry a query. */
export function toReconnectHref(connectHref: string, connectionId: string) {
	const [path, query] = connectHref.split('?', 2)
	const search = new URLSearchParams(query)

	search.set('reconnect', connectionId)

	return `${path}?${search}`
}
