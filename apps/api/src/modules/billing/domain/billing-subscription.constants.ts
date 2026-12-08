/** The Stripe statuses that make an account Pro; Stripe keeps a subscription cancelled at period end `active` until that end. */
export const PRO_SUBSCRIPTION_STATUSES = ['active', 'trialing'] as const
