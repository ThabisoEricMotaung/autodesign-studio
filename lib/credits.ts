/**
 * lib/credits.ts
 *
 * Usage tracking and subscription readiness layer.
 * All data is stored locally for now.
 *
 * TODO: migrate to backend (Supabase / Postgres) + Stripe for billing.
 *
 * Storage keys:
 *   ads_credits_{email}   → CreditState (balance, plan, monthly reset)
 *   ads_usage_{email}     → UsageEvent[] (recent activity log)
 */

// ── Plan types ────────────────────────────────────────────────────

export type PlanTier = 'free' | 'creator' | 'business' | 'agency';

export type UsageEventType =
  | 'design'
  | 'image'
  | 'campaign'
  | 'export'
  | 'template'
  | 'motion';

export interface UsageEvent {
  id: string;
  type: UsageEventType;
  credits: number;
  description: string;
  timestamp: string;
}

export interface CreditState {
  plan: PlanTier;
  creditsRemaining: number;
  creditsUsedThisMonth: number;
  monthlyResetDate: string; // ISO date string for next reset
  totalEventsThisMonth: number;
}

// ── Plan definitions ──────────────────────────────────────────────

export interface PlanDefinition {
  id: PlanTier;
  name: string;
  tagline: string;
  monthlyCredits: number;
  priceMonthly: number | null; // null = contact
  priceAnnual: number | null;
  brandKits: number;
  maxExportsPerMonth: number | null; // null = unlimited
  collaboration: boolean;
  premiumTemplates: boolean;
  motionExports: boolean;
  printReady: boolean;
  prioritySupport: boolean;
  accentColor: string;
  highlight?: boolean;
}

export const PLANS: Record<PlanTier, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Free',
    tagline: 'Try AutoDesign Studio',
    monthlyCredits: 20,
    priceMonthly: 0,
    priceAnnual: 0,
    brandKits: 1,
    maxExportsPerMonth: 5,
    collaboration: false,
    premiumTemplates: false,
    motionExports: false,
    printReady: false,
    prioritySupport: false,
    accentColor: '#94a3b8',
  },
  creator: {
    id: 'creator',
    name: 'Creator',
    tagline: 'For solo creatives',
    monthlyCredits: 100,
    priceMonthly: 12,
    priceAnnual: 9,
    brandKits: 3,
    maxExportsPerMonth: 50,
    collaboration: false,
    premiumTemplates: true,
    motionExports: false,
    printReady: false,
    prioritySupport: false,
    accentColor: '#38bdf8',
  },
  business: {
    id: 'business',
    name: 'Business',
    tagline: 'For growing brands',
    monthlyCredits: 500,
    priceMonthly: 39,
    priceAnnual: 29,
    brandKits: 10,
    maxExportsPerMonth: 200,
    collaboration: true,
    premiumTemplates: true,
    motionExports: true,
    printReady: true,
    prioritySupport: false,
    accentColor: '#a78bfa',
    highlight: true,
  },
  agency: {
    id: 'agency',
    name: 'Agency',
    tagline: 'For agencies & teams',
    monthlyCredits: 2000,
    priceMonthly: null,
    priceAnnual: null,
    brandKits: 50,
    maxExportsPerMonth: null,
    collaboration: true,
    premiumTemplates: true,
    motionExports: true,
    printReady: true,
    prioritySupport: true,
    accentColor: '#f59e0b',
  },
};

// ── Credit costs per action ───────────────────────────────────────

export const CREDIT_COSTS: Record<UsageEventType, number> = {
  design:   1,
  image:    2,
  campaign: 5,
  export:   0,
  template: 0,
  motion:   3,
};

export const CREDIT_LABELS: Record<UsageEventType, string> = {
  design:   'Design generated',
  image:    'Image generated',
  campaign: 'Campaign set created',
  export:   'Design exported',
  template: 'Template used',
  motion:   'Motion export',
};

// ── Storage helpers ───────────────────────────────────────────────

const CREDITS_KEY_PREFIX = 'ads_credits_';
const USAGE_KEY_PREFIX   = 'ads_usage_';
const MAX_USAGE_EVENTS   = 50;

function creditsKey(email: string): string {
  return `${CREDITS_KEY_PREFIX}${email.toLowerCase().trim()}`;
}

function usageKey(email: string): string {
  return `${USAGE_KEY_PREFIX}${email.toLowerCase().trim()}`;
}

function nextMonthlyReset(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

function isResetDue(state: CreditState): boolean {
  return new Date() >= new Date(state.monthlyResetDate);
}

// ── Public API ────────────────────────────────────────────────────

/** Load (or initialise) the credit state for a user. */
export function loadCreditState(email: string): CreditState {
  if (typeof window === 'undefined') return defaultCreditState();
  try {
    const raw = localStorage.getItem(creditsKey(email));
    if (!raw) {
      const initial = defaultCreditState();
      saveCreditState(email, initial);
      return initial;
    }
    let state: CreditState = JSON.parse(raw);
    // Auto-reset if monthly period has passed
    if (isResetDue(state)) {
      state = {
        ...state,
        creditsRemaining: PLANS[state.plan].monthlyCredits,
        creditsUsedThisMonth: 0,
        totalEventsThisMonth: 0,
        monthlyResetDate: nextMonthlyReset(),
      };
      saveCreditState(email, state);
    }
    return state;
  } catch {
    return defaultCreditState();
  }
}

function defaultCreditState(): CreditState {
  return {
    plan: 'free',
    creditsRemaining: PLANS.free.monthlyCredits,
    creditsUsedThisMonth: 0,
    monthlyResetDate: nextMonthlyReset(),
    totalEventsThisMonth: 0,
  };
}

export function saveCreditState(email: string, state: CreditState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(creditsKey(email), JSON.stringify(state));
  } catch { /* storage full — fail silently */ }
}

/** Load recent usage events for a user. */
export function loadUsageEvents(email: string): UsageEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(usageKey(email));
    return raw ? (JSON.parse(raw) as UsageEvent[]) : [];
  } catch {
    return [];
  }
}

function saveUsageEvents(email: string, events: UsageEvent[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(usageKey(email), JSON.stringify(events.slice(0, MAX_USAGE_EVENTS)));
  } catch { /* storage full */ }
}

/**
 * Check whether the user has enough credits for an action.
 * Returns { allowed: true } or { allowed: false, reason }.
 */
export function checkCredits(
  state: CreditState,
  type: UsageEventType,
): { allowed: boolean; reason?: string; cost: number } {
  const cost = CREDIT_COSTS[type];
  if (cost === 0) return { allowed: true, cost };
  if (state.creditsRemaining < cost) {
    return {
      allowed: false,
      cost,
      reason:
        state.creditsRemaining === 0
          ? `You've used all your credits this month. Upgrade to keep creating.`
          : `This action costs ${cost} credit${cost > 1 ? 's' : ''} but you only have ${state.creditsRemaining} remaining.`,
    };
  }
  return { allowed: true, cost };
}

/**
 * Consume credits for an action, record the event, and return
 * the updated state + events.
 */
export function consumeCredits(
  email: string,
  state: CreditState,
  type: UsageEventType,
  description?: string,
): { state: CreditState; event: UsageEvent } {
  const cost = CREDIT_COSTS[type];
  const event: UsageEvent = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    credits: cost,
    description: description ?? CREDIT_LABELS[type],
    timestamp: new Date().toISOString(),
  };

  const nextState: CreditState = {
    ...state,
    creditsRemaining: Math.max(0, state.creditsRemaining - cost),
    creditsUsedThisMonth: state.creditsUsedThisMonth + cost,
    totalEventsThisMonth: state.totalEventsThisMonth + 1,
  };

  saveCreditState(email, nextState);

  const events = [event, ...loadUsageEvents(email)];
  saveUsageEvents(email, events);

  return { state: nextState, event };
}

/** Calculate the percentage of credits used (0–100). */
export function creditsUsedPercent(state: CreditState): number {
  const total = PLANS[state.plan].monthlyCredits;
  if (total === 0) return 0;
  return Math.min(100, Math.round((state.creditsUsedThisMonth / total) * 100));
}

/** Friendly label for the days until reset. */
export function daysUntilReset(state: CreditState): number {
  const diff = new Date(state.monthlyResetDate).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

/** Format a relative timestamp for usage events. */
export function formatEventTime(iso: string): string {
  try {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60_000);
    if (mins < 1)  return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24)  return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return days === 1 ? 'Yesterday' : `${days}d ago`;
  } catch {
    return '';
  }
}

export const EVENT_TYPE_ICONS: Record<UsageEventType, string> = {
  design:   '✦',
  image:    '🖼',
  campaign: '📦',
  export:   '⬇',
  template: '◈',
  motion:   '▶',
};

export const PLAN_FEATURE_ROWS: Array<{
  label: string;
  key: keyof PlanDefinition;
  format?: (v: unknown) => string;
}> = [
  {
    label: 'Monthly credits',
    key: 'monthlyCredits',
    format: (v) => `${v as number} credits`,
  },
  {
    label: 'Brand kits',
    key: 'brandKits',
    format: (v) => `${v as number} kit${(v as number) === 1 ? '' : 's'}`,
  },
  {
    label: 'Exports / month',
    key: 'maxExportsPerMonth',
    format: (v) => (v === null ? 'Unlimited' : `${v as number}`),
  },
  { label: 'Premium templates', key: 'premiumTemplates' },
  { label: 'Motion exports',    key: 'motionExports'    },
  { label: 'Print-ready PDF',   key: 'printReady'       },
  { label: 'Collaboration',     key: 'collaboration'    },
  { label: 'Priority support',  key: 'prioritySupport'  },
];
