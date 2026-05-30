'use client';

import { useState } from 'react';
import {
  PLANS,
  PLAN_FEATURE_ROWS,
  type PlanTier,
  type PlanDefinition,
} from '@/lib/credits';

interface Props {
  open: boolean;
  currentPlan: PlanTier;
  onClose: () => void;
}

// ── Check / Cross icons ───────────────────────────────────────────

function Check() {
  return (
    <svg className="upgrade-feature-check" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="7.5" stroke="currentColor" strokeOpacity="0.2" />
      <path d="M5 8l2.5 2.5L11 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Cross() {
  return (
    <svg className="upgrade-feature-cross" viewBox="0 0 16 16" fill="none">
      <path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

// ── Feature row value formatter ───────────────────────────────────

function FeatureValue({ plan, rowKey, format }: {
  plan: PlanDefinition;
  rowKey: keyof PlanDefinition;
  format?: (v: unknown) => string;
}) {
  const val = plan[rowKey];
  if (typeof val === 'boolean') {
    return val ? <Check /> : <Cross />;
  }
  if (format) return <span className="upgrade-feature-text">{format(val)}</span>;
  return <span className="upgrade-feature-text">{String(val)}</span>;
}

// ── Plan card ─────────────────────────────────────────────────────

function PlanCard({
  plan,
  isCurrent,
  billing,
}: {
  plan: PlanDefinition;
  isCurrent: boolean;
  billing: 'monthly' | 'annual';
}) {
  const price = billing === 'annual' ? plan.priceAnnual : plan.priceMonthly;
  const isContact = price === null;
  const isFree    = price === 0;

  return (
    <div
      className={`upgrade-plan-card ${plan.highlight ? 'is-highlighted' : ''} ${isCurrent ? 'is-current' : ''}`}
      style={{ '--plan-accent': plan.accentColor } as React.CSSProperties}
    >
      {plan.highlight && (
        <div className="upgrade-popular-badge">Most popular</div>
      )}
      {isCurrent && !plan.highlight && (
        <div className="upgrade-current-badge">Current plan</div>
      )}

      {/* Plan name + price */}
      <div className="upgrade-plan-header">
        <h3 className="upgrade-plan-name">{plan.name}</h3>
        <p className="upgrade-plan-tagline">{plan.tagline}</p>
        <div className="upgrade-plan-price-row">
          {isContact ? (
            <span className="upgrade-plan-price-contact">Contact us</span>
          ) : isFree ? (
            <span className="upgrade-plan-price">
              Free
            </span>
          ) : (
            <>
              <span className="upgrade-plan-price">
                R{price}
              </span>
              <span className="upgrade-plan-billing">/ mo</span>
              {billing === 'annual' && (
                <span className="upgrade-plan-saving">billed annually</span>
              )}
            </>
          )}
        </div>
      </div>

      {/* Credit highlight */}
      <div className="upgrade-credit-pill">
        <svg className="h-3 w-3 opacity-70" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
        </svg>
        <span>{plan.monthlyCredits} credits / month</span>
      </div>

      {/* Feature rows */}
      <ul className="upgrade-feature-list">
        {PLAN_FEATURE_ROWS.map((row) => (
          <li key={String(row.key)} className="upgrade-feature-row">
            <FeatureValue plan={plan} rowKey={row.key} format={row.format} />
            <span className="upgrade-feature-label">{row.label}</span>
          </li>
        ))}
      </ul>

      {/* CTA */}
      <button
        type="button"
        disabled
        className={`upgrade-plan-cta ${plan.highlight ? 'is-primary' : ''}`}
      >
        {isCurrent ? 'Current plan' : isContact ? 'Contact us' : isFree ? 'Get started free' : 'Payments coming soon'}
      </button>
      {!isCurrent && !isFree && !isContact && (
        <p className="upgrade-coming-note">We&apos;ll notify you when billing goes live.</p>
      )}
    </div>
  );
}

// ── Main modal ────────────────────────────────────────────────────

const PLAN_ORDER: PlanTier[] = ['free', 'creator', 'business', 'agency'];

export default function UpgradeModal({ open, currentPlan, onClose }: Props) {
  const [billing, setBilling] = useState<'monthly' | 'annual'>('annual');

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="upgrade-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal shell */}
      <div
        className="upgrade-shell"
        role="dialog"
        aria-modal="true"
        aria-label="Upgrade plan"
      >
        <div className="upgrade-panel">
          {/* Header */}
          <div className="upgrade-header">
            <div>
              <div className="upgrade-kicker">
                <svg className="h-3.5 w-3.5 opacity-80" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5L12 3m0 0l7.5 7.5M12 3v18" />
                </svg>
                Upgrade AutoDesign Studio
              </div>
              <h2 className="upgrade-title">Choose the right plan</h2>
              <p className="upgrade-subtitle">
                More credits, premium templates, motion exports, and team tools.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="upgrade-close-btn"
              aria-label="Close upgrade modal"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>

          {/* Billing toggle */}
          <div className="upgrade-billing-toggle">
            <button
              type="button"
              onClick={() => setBilling('monthly')}
              className={`upgrade-billing-btn ${billing === 'monthly' ? 'is-active' : ''}`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBilling('annual')}
              className={`upgrade-billing-btn ${billing === 'annual' ? 'is-active' : ''}`}
            >
              Annual
              <span className="upgrade-billing-saving">Save ~25%</span>
            </button>
          </div>

          {/* Plan cards */}
          <div className="upgrade-plans-grid">
            {PLAN_ORDER.map((id) => (
              <PlanCard
                key={id}
                plan={PLANS[id]}
                isCurrent={id === currentPlan}
                billing={billing}
              />
            ))}
          </div>

          {/* Footer note */}
          <p className="upgrade-footer-note">
            AutoDesign Studio is currently in early access. Pricing is illustrative — payments will be enabled in a future release.
            All current users retain full access until billing goes live.
          </p>
        </div>
      </div>
    </>
  );
}
