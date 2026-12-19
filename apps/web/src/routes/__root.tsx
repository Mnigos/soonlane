import { ConsentProvider } from '@soonlane/analytics/components/consent-provider'
import {
	createRootRouteWithContext,
	type ErrorComponentProps,
	HeadContent,
	Outlet,
	Scripts,
} from '@tanstack/react-router'
import type { PropsWithChildren } from 'react'
import { LayoutError } from '@/components/route-error'
import { IS_ANALYTICS_ENABLED } from '@/modules/analytics/domain/analytics.constants'
import { LANDING_ORIGIN } from '@/modules/hosting/presentation/hosting.constants'
import { AUTH_COOKIE_PREFIX } from '@/modules/identity/presentation/auth-cookie.constants'
import type { RouterContext } from '../router'
import appCss from '../styles.css?url'

export const Route = createRootRouteWithContext<RouterContext>()({
	head: () => ({
		meta: [
			{ charSet: 'utf-8' },
			{ name: 'viewport', content: 'width=device-width, initial-scale=1' },
			{ title: 'Soonlane' },
			{ name: 'theme-color', content: '#1e1e1e' },
		],
		links: [
			{ rel: 'stylesheet', href: appCss },
			{ rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
			{
				rel: 'icon',
				href: '/favicon.png',
				sizes: '192x192',
				type: 'image/png',
			},
			{ rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
		],
	}),
	component: RootComponent,
	errorComponent: RootError,
})

function RootComponent() {
	return (
		<RootDocument>
			<ConsentProvider
				cookiePrefix={AUTH_COOKIE_PREFIX}
				isAnalyticsEnabled={IS_ANALYTICS_ENABLED}
				privacyPolicyUrl={`${LANDING_ORIGIN}/privacy`}
			>
				<Outlet />
			</ConsentProvider>
		</RootDocument>
	)
}

function RootError(props: Readonly<ErrorComponentProps>) {
	return (
		<RootDocument>
			<LayoutError {...props} />
		</RootDocument>
	)
}

function RootDocument({ children }: Readonly<PropsWithChildren>) {
	return (
		// The desktop shell sets a data attribute on <html> before hydration.
		<html lang="en" suppressHydrationWarning>
			<head>
				<HeadContent />
			</head>

			<body className="min-h-dvh bg-background font-sans text-foreground antialiased">
				{children}

				<Scripts />
			</body>
		</html>
	)
}
