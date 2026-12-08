interface OtherAccountNoticeProps {
	heading: string
	/** The address of the account this browser is signed in to. */
	signedInAs: string
}

/** A link page opened from the desktop app while this browser is signed in to another account; nothing links, and no other account is offered. */
export function OtherAccountNotice({
	heading,
	signedInAs,
}: Readonly<OtherAccountNoticeProps>) {
	return (
		<main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-6 pt-1 pb-24 md:px-10 md:pt-4">
			<h1 className="text-xl font-bold">{heading}</h1>

			<p className="text-sm text-secondary-foreground" role="alert">
				This browser is signed in as{' '}
				<span className="ph-mask">{signedInAs}</span>, not the account in the
				Soonlane desktop app, so nothing was connected. Sign out here, sign in
				with the account you use in the desktop app, and start again from there.
			</p>
		</main>
	)
}
