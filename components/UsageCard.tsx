'use client';

import {
  PLANS,
  EVENT_TYPE_ICONS,
  creditsUsedPercent,
  daysUntilReset,
  formatEventTime,
  type CreditState,
  type UsageEvent,
  type PlanTier,
} from '@/lib/credits';

interface Props {
  creditState: CreditState;
  usageEvents: UsageEvent[];
  onUpgrade: () => void;
  compact?: boolean;
}

// ── Colour helpers ────────────────────────────────────────────────

function planBadgeClass(plan: PlanTier): string {
  const map: Record<PlanTier, string> = {
    free:     'usage-badge-free',
    creator:  'usage-badge-creator',
    business: 'usage-badge-business',
    agency:   'usage-badge-agency',
  };
  return map[plan];
}

function meterColor(pct: number): string {
  if (pct >= 90) return '#ef4444';
  if (pct >= 70) return '#f59e0b';
  return '#38bdf8';
}

// ── Credit meter ──────────────────────────────────────────────────

function CreditMeter({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="usage-meter-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div
        className="usage-meter-fill"
        style={{ width: `${pct}%`, backgroundColor: color, transition: 'width 600ms cubic-bezier(0.22,1,0.36,1)' }}
      />
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────

export default function UsageCard({ creditState, usageEvents, onUpgrade, compact = false }: Props) {
  const plan      = PLANS[creditState.plan];
  const pct       = creditsUsedPercent(creditState);
  const days      = daysUntilReset(creditState);
  const color     = meterColor(pct);
  const isFree    = creditState.plan === 'free';
  const lowAlert  = creditState.creditsRemaining <= 5 && creditState.creditsRemaining > 0;
  const zeroAlert = creditState.creditsRemaining === 0;

  // ── Compact sidebar variant ───────────────────────────────────

  if (compact) {
    return (
      <div className="usage-card-compact">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`usage-plan-badge ${planBadgeClass(creditState.plan)}`}>
              {plan.name}
            </span>
            {(lowAlert || zeroAlert) && (
              <span className="usage-alert-dot" aria-label="Low credits" />
            )}
          </div>
          <span className="text-[0.68rem] font-semibold" style={{ color }}>
            {creditState.creditsRemaining} left
          </span>
        </div>
        <CreditMeter pct={pct} color={color} />
        {isFree && (
          <button
            type="button"
            onClick={onUpgrade}
            className="usage-upgrade-cta-sm"
          >
            Upgrade plan
          </button>
        )}
      </div>
    );
  }

  // ── Full card variant ─────────────────────────────────────────

  return (
    <div className="usage-card">
      {/* Header */}
      <div className="usage-card-header">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="usage-icon-ring">
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
            </svg>
          </div>
          <div>
            <p className="usage-card-title">Credits</p>
            <div className="flex items-center gap-1.5">
              <span className={`usage-plan-badge ${planBadgeClass(creditState.plan)}`}>
                {plan.name}
              </span>
              <span className="text-[0.65rem] text-slate-500">plan</span>
            </div>
          </div>
        </div>
        {isFree && (
          <button
            type="button"
            onClick={onUpgrade}
            className="usage-upgrade-btn"
          >
            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5L12 3m0 0l7.5 7.5M12 3v18" />
            </svg>
            Upgrade
          </button>
        )}
      </div>

      {/* Credit balance */}
      <div className="usage-balance-row">
        <div>
          <span
            className="usage-balance-number"
            style={{ color: zeroAlert ? '#ef4444' : lowAlert ? '#f59e0b' : undefined }}
          >
            {creditState.creditsRemaining}
          </span>
          <span className="usage-balance-of">
            / {plan.monthlyCredits} credits
          </span>
        </div>
        <span className="usage-reset-label">
          Resets in {days} day{days !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Meter */}
      <CreditMeter pct={pct} color={color} />

      {/* Alert */}
      {zeroAlert && (
        <div className="usage-alert usage-alert-danger">
          <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <p>No credits remaining. <button type="button" onClick={onUpgrade} className="underline underline-offset-2">Upgrade to keep creating.</button></p>
        </div>
      )}
      {lowAlert && (
        <div className="usage-alert usage-alert-warning">
          <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <p>Only {creditState.creditsRemaining} credit{creditState.creditsRemaining !== 1 ? 's' : ''} left. <button type="button" onClick={onUpgrade} className="underline underline-offset-2">Top up with an upgrade.</button></p>
        </div>
      )}

      {/* Credit cost reference */}
      <div className="usage-cost-grid">
        {([
          { label: 'Generate design',  cost: 1 },
          { label: 'Generate image',   cost: 2 },
          { label: 'Campaign set',     cost: 5 },
          { label: 'Motion export',    cost: 3 },
        ] as const).map(({ label, cost }) => (
          <div key={label} className="usage-cost-row">
            <span className="usage-cost-label">{label}</span>
            <span className="usage-cost-value">{cost} cr</span>
          </div>
        ))}
      </div>

      {/* Recent activity */}
      {usageEvents.length > 0 && (
        <div className="usage-events">
          <p className="usage-events-heading">Recent activity</p>
          <div className="usage-events-list">
            {usageEvents.slice(0, 5).map((evt) => (
              <div key={evt.id} className="usage-event-row">
                <span className="usage-event-icon" aria-hidden="true">
                  {EVENT_TYPE_ICONS[evt.type]}
                </span>
                <span className="usage-event-desc">{evt.description}</span>
                <span className="usage-event-time">{formatEventTime(evt.timestamp)}</span>
                {evt.credits > 0 && (
                  <span className="usage-event-cost">−{evt.credits}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Upgrade CTA */}
      {isFree && (
        <button
          type="button"
          onClick={onUpgrade}
          className="usage-upgrade-cta"
        >
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5L12 3m0 0l7.5 7.5M12 3v18" />
          </svg>
          View upgrade options
        </button>
      )}
    </div>
  );
}
