/** An account's plan: `free` keeps the task list, `pro` adds the integrations (the calendar link, AI agents over MCP, Linear). */
export const PLANS = ['free', 'pro'] as const
export type Plan = (typeof PLANS)[number]

export const PRO_REQUIRED_MESSAGE = 'This needs Soonlane Pro.'
