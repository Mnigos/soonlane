/** `$name` or `{$name}.ext` in a route path. */
const ROUTE_PARAM = /^\{?\$(\w+)/u

/** A private route's path split into segments. */
export type RouteSegments = string[]

function paramName(segment: string) {
	return ROUTE_PARAM.exec(segment)?.[1]
}

/** Compares a path segment as the router sees it; a malformed escape compares as written. */
function toRouteSegment(segment: string) {
	try {
		return decodeURIComponent(segment).toLowerCase()
	} catch {
		return segment.toLowerCase()
	}
}

/**
 * Replaces a private route's params in `pathname` with `:name`. The router decodes paths and matches them
 * case-insensitively, so `/%4Cabels/Work` is the label route too.
 */
export function withoutPrivateParams(
	privateRoutes: readonly RouteSegments[],
	pathname: string
) {
	const segments = pathname.split('/')
	const route = privateRoutes.find(
		routeSegments =>
			routeSegments.length <= segments.length &&
			routeSegments.every(
				(segment, index) =>
					paramName(segment) !== undefined ||
					segment === toRouteSegment(segments[index] ?? '')
			)
	)

	if (!route) return pathname

	return [
		...route.map(segment => {
			const name = paramName(segment)

			return name === undefined ? segment : `:${name}`
		}),
		...segments.slice(route.length),
	].join('/')
}
