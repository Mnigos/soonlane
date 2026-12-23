import type { ComponentProps } from 'react'

/** A link in the text of an MDX page. */
export function ProseLink({
	children,
	...props
}: Readonly<ComponentProps<'a'>>) {
	return (
		<a
			className="rounded-sm text-foreground underline underline-offset-4"
			{...props}
		>
			{children}
		</a>
	)
}
