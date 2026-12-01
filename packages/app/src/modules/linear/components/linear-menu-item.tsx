import type { LinearConnection } from '@soonlane/contracts'
import { cn } from '@soonlane/ui/cn'
import {
	Menu,
	MenuContent,
	MenuGroup,
	MenuGroupLabel,
	MenuItem,
	MenuLinkItem,
	MenuSeparator,
	MenuTrigger,
} from '@soonlane/ui/components/menu'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Link2 } from 'lucide-react'
import { Fragment } from 'react'
import { useHostApp } from '../../../hooks/use-host-app'
import { orpcQuery } from '../../../rpc-query.client'
import { LINEAR_COPY } from '../helpers/linear-copy.constants'
import { toReconnectHref } from '../helpers/linear-reconnect.helper'
import { useDisconnectLinearMutation } from '../hooks/use-disconnect-linear-mutation'

const LINEAR_URL = 'https://linear.app'
const STATUS_CLASS =
	'ml-auto shrink-0 whitespace-nowrap text-caption text-muted-foreground'
/** Base UI's default for real submenus such as a label's Color, which a root menu lacks: beside the item, or below it when neither side fits, as in a phone's drawer. */
const SUBMENU_COLLISION_AVOIDANCE = { fallbackAxisSide: 'end' } as const

interface LinearMenuItemProps {
	className: string
}

/** "Reconnect" while any connection lapsed, then the number of workspaces once there are several. */
function readStatus(connections: readonly LinearConnection[]) {
	if (connections.some(({ state }) => state === 'lapsed'))
		return LINEAR_COPY.lapsedStatus
	if (connections.length > 1)
		return LINEAR_COPY.menuStatusCount.replace(
			'{count}',
			String(connections.length)
		)

	return LINEAR_COPY.menuStatusConnected
}

/**
 * The user menu's Linear row, hidden while the status loads or fails and on a server without a Linear app. Connected, it opens a submenu beside it
 * listing each workspace with its own Reconnect, when lapsed, and Disconnect, then Open Linear and Connect another workspace.
 */
export function LinearMenuItem({ className }: Readonly<LinearMenuItemProps>) {
	const { linearConnectHref } = useHostApp()
	const { data } = useQuery(orpcQuery.linear.status.queryOptions())
	const disconnect = useDisconnectLinearMutation()
	const icon = <Link2 aria-hidden className="size-4 text-muted-foreground" />

	if (!data || data.state === 'notConfigured') return null

	if (data.state === 'notConnected')
		return (
			<a className={className} href={linearConnectHref}>
				{icon}
				{LINEAR_COPY.menuConnect}
			</a>
		)

	const [only] = data.connections
	const captioned = data.connections.length === 1 && only?.state === 'connected'

	return (
		<Menu>
			<MenuTrigger className={cn(className, 'w-full data-popup-open:bg-hover')}>
				{icon}

				{LINEAR_COPY.menuItem}

				<span className={STATUS_CLASS}>{readStatus(data.connections)}</span>

				<ChevronRight aria-hidden className="size-4 text-muted-foreground" />
			</MenuTrigger>

			<MenuContent
				align="start"
				className="w-55 py-1"
				collisionAvoidance={SUBMENU_COLLISION_AVOIDANCE}
				side="right"
			>
				{data.connections.map(connection => {
					const workspace = connection.workspace ?? LINEAR_COPY.menuItem

					return (
						<Fragment key={connection.id}>
							<MenuGroup>
								{captioned ? (
									<p className="ph-mask truncate px-2 pt-1 pb-1.5 text-caption text-muted-foreground">
										{LINEAR_COPY.submenuCaption.replace(
											'{workspace}',
											workspace
										)}
									</p>
								) : (
									<MenuGroupLabel className="ph-mask truncate">
										{workspace}
									</MenuGroupLabel>
								)}

								{connection.state === 'lapsed' && (
									<MenuLinkItem
										href={toReconnectHref(linearConnectHref, connection.id)}
									>
										{LINEAR_COPY.reconnect}
									</MenuLinkItem>
								)}

								<MenuItem
									className="text-danger"
									disabled={disconnect.isPending}
									onClick={() => disconnect.mutate({ id: connection.id })}
								>
									<span className="ph-mask truncate">
										{connection.workspace
											? LINEAR_COPY.workspaceDisconnect.replace(
													'{workspace}',
													connection.workspace
												)
											: LINEAR_COPY.submenuDisconnect}
									</span>
								</MenuItem>
							</MenuGroup>

							<MenuSeparator />
						</Fragment>
					)
				})}

				<MenuLinkItem href={LINEAR_URL} rel="noreferrer" target="_blank">
					{LINEAR_COPY.submenuOpen}
				</MenuLinkItem>

				<MenuLinkItem href={linearConnectHref}>
					{LINEAR_COPY.connectAnother}
				</MenuLinkItem>
			</MenuContent>
		</Menu>
	)
}
