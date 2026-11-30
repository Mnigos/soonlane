import { cn } from '@soonlane/ui/cn'
import {
	type ComponentProps,
	type KeyboardEvent,
	type MouseEvent,
	type RefObject,
	type SyntheticEvent,
	useCallback,
	useRef,
} from 'react'
import { splitByRanges, type TextRange } from '../../helpers/text-range.helper'

interface DismissibleRange extends TextRange {
	onDismiss: () => void
}

interface HighlightLayerProps {
	value: string
	highlights: TextRange[]
	dismissible: TextRange[]
	className: string | undefined
	isMultiline: boolean
	layerRef: RefObject<HTMLSpanElement | null>
}

interface HighlightedInputProps extends ComponentProps<'input'> {
	value: string
	/** Non-overlapping character ranges of `value` to tint, e.g. the typed priority word. */
	highlights: TextRange[]
	/** Some of `highlights` that Backspace right after one or a click on it turns off. */
	dismissible: DismissibleRange[]
}

interface HighlightedTextareaProps extends ComponentProps<'textarea'> {
	value: string
	/** Non-overlapping character ranges of `value` to tint. */
	highlights: TextRange[]
}

/**
 * The tint behind a field's words: a copy of the text in transparent ink under the field, so caret, selection and IME
 * stay the field's own. It takes the field's classes, so font, line height and wrapping match.
 */
function HighlightLayer({
	value,
	highlights,
	dismissible,
	className,
	isMultiline,
	layerRef,
}: Readonly<HighlightLayerProps>) {
	return (
		<div
			aria-hidden
			className={cn(
				className,
				'ph-mask pointer-events-none absolute -inset-x-1 inset-y-0 overflow-hidden px-1 text-transparent select-none',
				!isMultiline && 'flex items-center'
			)}
		>
			<span
				className={
					isMultiline
						? 'block wrap-break-word whitespace-pre-wrap'
						: 'whitespace-pre'
				}
				ref={layerRef}
			>
				{splitByRanges(value, highlights).map(({ start, text, isRange }) =>
					isRange ? (
						<span
							className="-mx-0.5 rounded-sm bg-primary/40 px-0.5 py-0.5"
							data-dismissible={
								dismissible.some(range => range.start === start)
									? start
									: undefined
							}
							key={start}
						>
							{text}
						</span>
					) : (
						text
					)
				)}
			</span>
		</div>
	)
}

/** Keeps the tint under the text as the field scrolls; a caret move can scroll it without a scroll event. */
function followScroll(
	layer: HTMLSpanElement | null,
	event: SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>
) {
	const { scrollLeft, scrollTop } = event.currentTarget

	layer?.style.setProperty(
		'transform',
		`translate(${-scrollLeft}px, ${-scrollTop}px)`
	)
}

/** A native text input with a tint behind some of its words, like Todoist's task name. */
export function HighlightedInput({
	value,
	highlights,
	dismissible,
	className,
	onSelect,
	onKeyDown,
	onClick,
	...props
}: Readonly<HighlightedInputProps>) {
	const layerRef = useRef<HTMLSpanElement>(null)

	function dismissOnBackspace(event: KeyboardEvent<HTMLInputElement>) {
		const { selectionStart, selectionEnd } = event.currentTarget
		const range =
			event.key === 'Backspace' &&
			!(event.altKey || event.ctrlKey || event.metaKey) &&
			!event.nativeEvent.isComposing &&
			selectionStart === selectionEnd
				? dismissible.find(({ end }) => end === selectionEnd)
				: undefined
		if (!range) {
			onKeyDown?.(event)
			return
		}

		event.preventDefault()
		range.onDismiss()
	}

	function dismissOnClick(event: MouseEvent<HTMLInputElement>) {
		onClick?.(event)
		const { selectionStart, selectionEnd } = event.currentTarget
		if (selectionStart !== selectionEnd) return

		const clicked = [
			...(layerRef.current?.querySelectorAll<HTMLElement>(
				'[data-dismissible]'
			) ?? []),
		].find(element => {
			const box = element.getBoundingClientRect()

			return event.clientX >= box.left && event.clientX <= box.right
		})
		dismissible
			.find(({ start }) => String(start) === clicked?.dataset.dismissible)
			?.onDismiss()
	}

	return (
		<div className="relative flex flex-col">
			<HighlightLayer
				className={className}
				dismissible={dismissible}
				highlights={highlights}
				isMultiline={false}
				layerRef={layerRef}
				value={value}
			/>

			<input
				{...props}
				className={cn('relative', className)}
				onClick={dismissOnClick}
				onKeyDown={dismissOnBackspace}
				onScroll={event => followScroll(layerRef.current, event)}
				onSelect={event => {
					followScroll(layerRef.current, event)
					onSelect?.(event)
				}}
				value={value}
			/>
		</div>
	)
}

/** A native textarea with the same tint, wrapping its lines as the textarea does. */
export function HighlightedTextarea({
	value,
	highlights,
	className,
	onSelect,
	...props
}: Readonly<HighlightedTextareaProps>) {
	const layerRef = useRef<HTMLSpanElement>(null)
	// A scrollbar that takes space narrows the text, so the tint wraps at the textarea's client width, not its own.
	const followWidth = useCallback((textarea: HTMLTextAreaElement | null) => {
		if (!textarea) return undefined

		const observer = new ResizeObserver(() =>
			layerRef.current?.style.setProperty('width', `${textarea.clientWidth}px`)
		)
		observer.observe(textarea)

		return () => observer.disconnect()
	}, [])

	return (
		<div className="relative flex flex-col">
			<HighlightLayer
				className={className}
				dismissible={[]}
				highlights={highlights}
				isMultiline
				layerRef={layerRef}
				value={value}
			/>

			<textarea
				{...props}
				className={cn('relative', className)}
				onScroll={event => followScroll(layerRef.current, event)}
				onSelect={event => {
					followScroll(layerRef.current, event)
					onSelect?.(event)
				}}
				ref={followWidth}
				value={value}
			/>
		</div>
	)
}
