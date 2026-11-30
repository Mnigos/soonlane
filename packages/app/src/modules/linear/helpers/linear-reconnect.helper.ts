/** The `/linear` page that replaces one lapsed connection; the page reads `reconnect` and leaves a healthy connection alone. */
export function toReconnectHref(connectHref: string, connectionId: string) {
	return `${connectHref}?reconnect=${encodeURIComponent(connectionId)}`
}
