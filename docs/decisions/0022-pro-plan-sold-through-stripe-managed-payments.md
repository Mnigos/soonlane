# ADR 0022: Pro plan sold through Stripe Managed Payments, read from a local copy

**Status:** Proposed
**Date:** 2026-12-09

## Context

Soonlane charges for integrations from launch (Igor, 2026-11-11): one Pro plan at $5 a month or $48 a year, tax added on top. The task list, labels, projects, the Mac app and the Todoist import stay free. The calendar link, AI agents over MCP and Linear need Pro, and all three switch at the same moment, once buying works (Igor, 2026-12-08). The design lives in the Linear project "Soonlane Pro" (SOON-94 to SOON-99).

Selling to consumers in many countries means collecting and filing VAT and sales tax in each one. Soonlane is run by one person in Poland and the code is AGPL, so other people run their own copies.

## Decision

**Stripe sells Pro as merchant of record.** Stripe Managed Payments switches on per Checkout Session (`managed_payments[enabled]=true`, API version `2025-03-31.basil` or later). The buyer sees "Sold through Link", and Stripe collects and files tax and handles disputes. Subscriptions start only through Checkout; the Stripe billing portal and link.com let the buyer cancel or change card. A sandbox key is needed before any code path that calls Stripe ships, so that path waits for a spike against a sandbox (see Consequences).

**The plan comes from a local copy, never from Stripe on a request.** The Better Auth Stripe plugin (`@better-auth/stripe`) keeps its `subscription` model current from Stripe's webhooks. Soonlane names that table `billing_subscription`, because "subscription" already means the calendar subscription ([glossary](../../UBIQUITOUS_LANGUAGE.md#billing)), and the plugin adds `user.stripe_customer_id`, set at the first checkout, never at sign-up. `BillingService.getPlan` in the API's `billing` module returns `pro` when one of the user's rows has status `active` or `trialing`, no `cancel_at` that has passed, and no `cancel_at_period_end` whose `period_end` has passed. Stripe keeps a subscription cancelled at period end `active` until that end, so the account stays Pro until the paid period ends, and the two date checks end it on time even when the `customer.subscription.deleted` webhook is missed. `past_due` (a renewal Stripe is still retrying) reads as free. `identity.me` returns the plan on the user; the UI reads it only to decide what to show, and the server's own check decides. That check fails with `PRO_REQUIRED` (`billingErrors` in `packages/contracts`, `ProRequired` in the API), which each gated procedure lists on its contract.

**Without Stripe keys billing is not configured, and everyone is Pro.** With neither `STRIPE_SECRET_KEY` nor `STRIPE_WEBHOOK_SECRET` set, `getPlan` returns `pro` without a query and no upgrade UI shows. This holds in every environment, production included, until Igor sets the keys, so the code merges before Stripe approves the account. A self-hosted copy has every feature: `self-host/compose.yaml` gets no Stripe variables. The API refuses to start with only one of the two.

**The phone apps never read the plan.** The iPhone and Android apps show no price, no purchase link and no "Pro" state, and Linear issues pinned to a task stay visible to every account, Pro or not (Igor, 2026-12-08). This keeps the phone apps out of the App Store's and Google Play's rules on selling digital goods; the web and desktop apps sell Pro.

**Deleting an account deletes the Stripe customer first.** Better Auth's `beforeDelete` runs `BillingService.deleteCustomer` after scheduling the PostHog person deletion. Deleting a Stripe customer cancels its subscriptions at once. Stripe is reached through the `PaymentProvider` port; without a Stripe client it refuses every user who has a customer. When Stripe fails, `/delete-user` answers 503 with code `PRO_NOT_CANCELLED` and a message the dialog can show, and the account stays whole: a paying customer with no account is worse than a deletion to retry. The person deletion scheduled before it is dropped by its sweep, because the account still exists.

**Webhooks arrive at `/api/auth/stripe/webhook`.** The plugin verifies Stripe's signature with `STRIPE_WEBHOOK_SECRET`. That path gets `customRules: { '/stripe/webhook': false }`: Stripe sends from a few shared IPs, a 429 only delays the plan change until Stripe retries, and a request without a valid signature is refused before it writes anything.

**Purchase and cancellation events are anonymous counts.** `pro_purchased` and `pro_cancelled` come from webhooks, which carry no consent cookie, so they cannot follow the consented server events in [docs/analytics.md](../analytics.md). They go to PostHog without a person (a random distinct id, `$process_person_profile: false`), with the billing interval only, never a user id or a Stripe id.

## Options considered

- **Polar or Paddle as merchant of record.** Both sell as merchant of record too. Igor chose Stripe on 2026-11-11, and Better Auth has a maintained Stripe plugin; Polar or Paddle comes back only if Stripe rejects the account.
- **Handling tax ourselves on plain Stripe Billing.** Rejected: registering and filing in every country a buyer lives in is not work one person can carry.
- **Asking Stripe for the plan on each request.** Rejected: the calendar feed and MCP requests have no time for a network call each, and an outage at Stripe would lock everyone out.
- **The Stripe SDK directly instead of the plugin.** Kept as the fallback if the spike shows the plugin cannot open a Managed Payments checkout: the plugin always sends `customer_update { name, address: 'auto' }`, which Managed Payments rejects, unless the caller's params replace it.

## Consequences

- Before the plugin is wired (SOON-94, second PR), a sandbox spike answers: does a sandbox accept Managed Payments before Stripe's review, does our own `customer_update` or a direct SDK call get a Managed Payments checkout through, does the portal switch monthly to yearly, and which subscription events arrive.
- The plugin answers Stripe with success even when its own database write fails, so Stripe never retries that event. Before the plugin is wired, a reconcile that re-reads one customer's subscriptions from Stripe must therefore also run when the user opens the billing portal and on a schedule for every user with a Stripe customer, whatever their rows say, not only at the return from checkout: a failed write can leave a paid subscription `incomplete` as easily as a cancelled one `active`.
- The second PR picks the `PaymentProvider` adapter from `AppConfig.stripe`; the unconfigured adapter stays only for servers without keys. If Stripe deleted the customer and the account deletion then failed, the adapter clears `user.stripe_customer_id`, because the plugin reuses that id at checkout. A direct SDK checkout, if the spike forces it, sets `client_reference_id` and the `subscriptionId` metadata the plugin's webhook handlers read.
- The plugin logs Stripe ids in its warnings. Its logs go through `redactLogArgument` in `packages/auth`, which must remove `cus_`, `sub_` and `in_` ids before the plugin ships.
- A buyer's data deletion request to Stripe, or a cancellation at once from the dashboard, ends the subscription with no action in Soonlane; the `customer.subscription.deleted` webhook moves the row to `canceled`. If that webhook is missed, the row stays `active` with no end date until the reconcile above reads it again.
- The return from checkout needs a reconcile that re-reads the customer's subscriptions from Stripe, for a webhook that has not arrived yet (SOON-96).
- Keys may be set only together with the webhook endpoint: with keys and no webhook, every account reads as free.

## Related

- `ARCHITECTURE.md`: Plan
- `docs/deploy-railway.md`: Stripe
- ADR 0011: the calendar link, which becomes Pro (SOON-97)
- ADR 0017: the phone apps
- ADR 0021: Linear, which becomes Pro
