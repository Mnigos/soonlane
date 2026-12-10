import type { UserId } from '@soonlane/domain'
import {
	bigint,
	boolean,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from 'drizzle-orm/pg-core'

export const user = pgTable('user', {
	id: uuid('id').primaryKey().defaultRandom().$type<UserId>(),
	name: text('name').notNull(),
	email: text('email').notNull().unique(),
	emailVerified: boolean('email_verified').notNull().default(false),
	image: text('image'),
	/** The Stripe plugin's: set at the user's first checkout, never at sign-up, and kept after a subscription ends. Deleting the account deletes this Stripe customer; an account without one never reaches Stripe. */
	stripeCustomerId: text('stripe_customer_id').unique(),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

export const session = pgTable(
	'session',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		expiresAt: timestamp('expires_at').notNull(),
		token: text('token').notNull().unique(),
		createdAt: timestamp('created_at').notNull().defaultNow(),
		updatedAt: timestamp('updated_at').notNull().defaultNow(),
		ipAddress: text('ip_address'),
		userAgent: text('user_agent'),
		/** When an email code started this session, or the browser session a hand-off came from; account deletion reads it. */
		emailCodeAt: timestamp('email_code_at'),
		userId: uuid('user_id')
			.notNull()
			.$type<UserId>()
			.references(() => user.id, { onDelete: 'cascade' }),
	},
	table => [index('session_user_idx').on(table.userId)]
)

export const account = pgTable(
	'account',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		accountId: text('account_id').notNull(),
		providerId: text('provider_id').notNull(),
		userId: uuid('user_id')
			.notNull()
			.$type<UserId>()
			.references(() => user.id, { onDelete: 'cascade' }),
		accessToken: text('access_token'),
		refreshToken: text('refresh_token'),
		idToken: text('id_token'),
		accessTokenExpiresAt: timestamp('access_token_expires_at'),
		refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
		scope: text('scope'),
		password: text('password'),
		/** Soonlane's own: the Linear workspace's name as the API last read it, so a lapsed connection still has a name; Better Auth never reads it. */
		workspaceName: text('workspace_name'),
		createdAt: timestamp('created_at').notNull().defaultNow(),
		updatedAt: timestamp('updated_at').notNull().defaultNow(),
	},
	table => [
		index('account_user_idx').on(table.userId),
		/** One row per provider account, so two links racing for the same one, by one user or two, cannot both be stored. */
		uniqueIndex('account_provider_account_key').on(
			table.providerId,
			table.accountId
		),
	]
)

export const verification = pgTable('verification', {
	id: uuid('id').primaryKey().defaultRandom(),
	identifier: text('identifier').notNull(),
	value: text('value').notNull(),
	expiresAt: timestamp('expires_at').notNull(),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

export const rateLimit = pgTable('rate_limit', {
	id: uuid('id').primaryKey().defaultRandom(),
	key: text('key').notNull().unique(),
	count: integer('count').notNull(),
	lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
})
