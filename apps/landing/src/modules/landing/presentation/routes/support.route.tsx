import { createFileRoute } from '@tanstack/react-router'
import SupportContent from '../../content/support.mdx'
import { LegalPage } from '../components/legal-page'
import { getLegalDocument } from '../helpers/legal-document.helper'
import { buildPageHead } from '../helpers/seo.helper'
import { SITE_NAME } from '../landing.constants'

const legal = getLegalDocument('support')

export const Route = createFileRoute('/support')({
	head: () =>
		buildPageHead({
			title: `${legal.title} · ${SITE_NAME}`,
			description: legal.description,
			path: '/support',
		}),
	component: () => <LegalPage content={SupportContent} legal={legal} />,
})
