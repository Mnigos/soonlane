import { GOOGLE_LINK_REFUSED } from '@soonlane/auth'
import type { GoogleSignInRedirects } from '@soonlane/auth/client'
import type { SignInMethods } from '@soonlane/contracts'
import { ACCESS_ERROR_MESSAGES } from '@soonlane/domain'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { LANDING_ORIGIN } from '@/modules/hosting/presentation/hosting.constants'
import { EMAIL_CODE_COPY } from '../email-code-copy.constants'
import { ContinueWithGoogle, SIGN_IN_FAILED } from './continue-with-google'
import { EmailCodeSignIn } from './email-code-sign-in'
import { SignInLayout } from './sign-in-layout'

const LOGIN_REDIRECTS = { callbackURL: '/', errorCallbackURL: '/login' }
const BROKEN_MCP_LINK =
	"This link isn't working. Go back to your app and try again."
const PLAIN_LOGIN_LINK = 'Log in to Soonlane'
const LEGAL_LINK_CLASS = 'text-foreground underline underline-offset-2'
const QUIET_LINK_CLASS =
	'self-start text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground'
const MCP_REFUSAL_COPY = {
	heading: "Couldn't connect your agent",
	text: 'Go back to it and start again.',
	appLink: 'Go to your tasks',
}
/** The params Better Auth appends to an error callback; an earlier failure's are dropped so the next one is not doubled, unless the agent signed them. */
const CALLBACK_ERROR_PARAMS = ['error', 'error_description']
/** The param that names the ones the provider signed. */
const SIGNED_NAMES_PARAM = 'ba_param'

const DESCRIPTIONS = {
	both: 'Continue with Google or your email. New to Soonlane? This creates your account.',
	google:
		'Continue with your Google account. New to Soonlane? This creates your account.',
	email:
		'Continue with your email. New to Soonlane? This creates your account.',
}

function toErrorMessage(oauthError: string, isMcpRefusal: boolean) {
	if (isMcpRefusal)
		return `${MCP_REFUSAL_COPY.heading}. ${MCP_REFUSAL_COPY.text}`
	if (oauthError === 'SIGN_UPS_CLOSED')
		return ACCESS_ERROR_MESSAGES.SIGN_UPS_CLOSED

	return oauthError === GOOGLE_LINK_REFUSED
		? EMAIL_CODE_COPY.googleLinkRefused
		: SIGN_IN_FAILED
}

/**
 * Google's redirects for an agent's sign-in: a failure returns to this page with the agent's signed request, read from the address bar
 * as the provider signed it (ADR 0020), so the next try still ends on the Allow page.
 */
function toMcpSignInRedirects(): GoogleSignInRedirects {
	const query = new URLSearchParams(window.location.search)
	const signedNames = query.getAll(SIGNED_NAMES_PARAM)

	for (const param of CALLBACK_ERROR_PARAMS)
		if (!signedNames.includes(param)) query.delete(param)

	return { ...LOGIN_REDIRECTS, errorCallbackURL: `/login?${query}` }
}

/**
 * An agent's authorization sent the browser here with its signed request: after the sign-in, Better Auth's client follows the provider's answer,
 * not `redirects`. `isExpired` is decided on the server with its clock at the first load; afterwards only the provider's refusal expires the page,
 * so a fast device clock cannot. `picksAccount` is the agent's Switch account, which shows Google's account chooser.
 */
export interface McpSignIn {
	isExpired: boolean
	picksAccount: boolean
}

/** The authorization server refused an agent's request without telling the agent, so the page says so; signed in, it is all the page shows. */
export interface McpRefusal {
	isSignedIn: boolean
}

interface SignInScreenProps {
	methods: SignInMethods
	oauthError?: string
	isAccountDeleted?: boolean
	mcpSignIn?: McpSignIn
	mcpRefusal?: McpRefusal
	redirects?: GoogleSignInRedirects
	loginHint?: string
	fresh?: boolean
}

export function SignInScreen({
	methods,
	oauthError,
	isAccountDeleted = false,
	mcpSignIn,
	mcpRefusal,
	redirects = LOGIN_REDIRECTS,
	loginHint,
	fresh = false,
}: Readonly<SignInScreenProps>) {
	const [hasExpired, setHasExpired] = useState(mcpSignIn?.isExpired ?? false)
	const expire = mcpSignIn && (() => setHasExpired(true))

	if (mcpRefusal?.isSignedIn)
		return (
			<SignInLayout
				description={MCP_REFUSAL_COPY.text}
				heading={MCP_REFUSAL_COPY.heading}
			>
				<Link className={QUIET_LINK_CLASS} to="/">
					{MCP_REFUSAL_COPY.appLink}
				</Link>
			</SignInLayout>
		)

	if (hasExpired)
		return (
			<SignInLayout heading="Log in or sign up">
				<p className="text-sm font-medium text-danger" role="alert">
					{BROKEN_MCP_LINK}
				</p>

				<a className={QUIET_LINK_CLASS} href="/login">
					{PLAIN_LOGIN_LINK}
				</a>
			</SignInLayout>
		)

	return (
		<SignInLayout
			description={
				DESCRIPTIONS[
					methods.google && methods.emailCode
						? 'both'
						: methods.google
							? 'google'
							: 'email'
				]
			}
			heading="Log in or sign up"
		>
			{isAccountDeleted && (
				<output className="text-sm font-medium">
					Your account was deleted.
				</output>
			)}

			<div className="flex flex-col gap-3">
				{methods.google && (
					<ContinueWithGoogle
						fresh={fresh}
						loginHint={loginHint}
						onMcpClientRequestRefused={expire}
						redirects={() => (mcpSignIn ? toMcpSignInRedirects() : redirects)}
						selectAccount={mcpSignIn?.picksAccount}
					/>
				)}

				{methods.google && methods.emailCode && (
					<div
						aria-hidden
						className="flex items-center gap-3 text-caption text-faint-foreground"
					>
						<span className="h-px flex-1 bg-border" />

						{EMAIL_CODE_COPY.divider}

						<span className="h-px flex-1 bg-border" />
					</div>
				)}

				{methods.emailCode && (
					<EmailCodeSignIn
						onMcpClientRequestRefused={expire}
						onSignedIn={() => {
							if (!mcpSignIn)
								window.location.assign(
									new URL(redirects.callbackURL, window.location.origin)
								)
						}}
					/>
				)}

				<p className="text-caption text-muted-foreground">
					By continuing you agree to the{' '}
					<a className={LEGAL_LINK_CLASS} href={`${LANDING_ORIGIN}/terms`}>
						Terms
					</a>{' '}
					and the{' '}
					<a className={LEGAL_LINK_CLASS} href={`${LANDING_ORIGIN}/privacy`}>
						Privacy Policy
					</a>
					.
				</p>
			</div>

			{oauthError && (
				<p className="text-sm font-medium text-danger" role="alert">
					{toErrorMessage(oauthError, mcpRefusal !== undefined)}
				</p>
			)}
		</SignInLayout>
	)
}
