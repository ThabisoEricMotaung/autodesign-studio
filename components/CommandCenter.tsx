'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  buildCommandCenterSnapshot,
  STATUS_COLORS,
  IMPACT_COLORS,
  type AssistantSignal,
  type CampaignHealthItem,
  type CommandCenterSnapshot,
  type ExecutiveSummary,
  type OpportunityItem,
  type SignalPriority,
  type WeeklyReport,
} from '@/lib/commandCenter';
import { confidenceColor } from '@/lib/brandManager';
import type { SavedProject } from '@/components/FlyerEditor';

// ── Props ─────────────────────────────────────────────────────────

interface Props {
  userEmail:       string;
  workspaceId?:    string;
  projects:        SavedProject[];
  activeBrandKit?: { businessName?: string } | null;
  workspaceName?:  string;
  onNavigate:      (tab: 'studio' | 'templates' | 'calendar' | 'overview') => void;
  onUpgrade:       () => void;
}

// ── Section label — matches dashboard style exactly ───────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="section-dash text-[11px] font-semibold uppercase tracking-[0.13em] text-[#94a3b8]">
      {children}
    </p>
  );
}

// ── Priority metadata ─────────────────────────────────────────────

const PRIORITY_COLORS: Record<SignalPriority, string> = {
  urgent:      '#ef4444',
  recommended: '#38bdf8',
  insight:     '#a78bfa',
  milestone:   '#34d399',
};

const PRIORITY_LABELS: Record<SignalPriority, string> = {
  urgent:      'Action needed',
  recommended: 'Recommended',
  insight:     'Insight',
  milestone:   'Milestone',
};

// ── Executive summary stat cards ──────────────────────────────────

function ExecStatCard({
  label, value, sub, colorValue, accent = false, onClick,
}: {
  label: string;
  value: string | number;
  sub?: string;
  colorValue?: string;
  accent?: boolean;
  onClick?: () => void;
}) {
  const El = onClick ? 'button' : 'div';
  return (
    <El
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`depth-card flex min-w-0 flex-col gap-2.5 rounded-xl border px-4 py-4 transition-all duration-200 sm:px-5 ${
        accent
          ? 'stat-card-hero'
          : 'border-white/[0.07] bg-[#111318] stat-card-base hover:border-white/[0.12]'
      } ${onClick ? 'cursor-pointer' : ''}`}
    >
      <span className="text-[11px] font-semibold uppercase tracking-[0.13em] text-[#94a3b8]">{label}</span>
      <p
        className="text-[clamp(1.15rem,5vw,1.4rem)] font-bold tracking-tight"
        style={{ color: colorValue ?? (accent ? '#818cf8' : '#f8fafc') }}
      >
        {value}
      </p>
      {sub && <p className="text-[11px] text-[#94a3b8]">{sub}</p>}
    </El>
  );
}

// ── Signal card — matches signal_card CSS pattern ─────────────────

function SignalCard({
  signal, onNavigate, onUpgrade,
}: {
  signal: AssistantSignal;
  onNavigate: Props['onNavigate'];
  onUpgrade: () => void;
}) {
  const color = PRIORITY_COLORS[signal.priority];
  const handleAction = () => {
    if (signal.target === 'overview') onUpgrade();
    else if (signal.target) onNavigate(signal.target);
  };

  return (
    <div
      className="signal-card rounded-xl p-3"
      style={{ borderLeft: `2px solid ${color}` }}
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 text-base leading-none" aria-hidden="true">{signal.icon}</span>
        <div className="min-w-0 flex-1">
          <span
            className="text-[0.62rem] font-bold uppercase tracking-[0.14em]"
            style={{ color }}
          >
            {PRIORITY_LABELS[signal.priority]}
          </span>
          <p className="mt-0.5 text-sm font-semibold text-white">{signal.title}</p>
          <p className="mt-1 text-xs leading-5 text-[#8c98ab]">{signal.detail}</p>
          {signal.actionLabel && signal.target && (
            <button
              type="button"
              onClick={handleAction}
              className="mt-2 inline-flex items-center gap-1 rounded-full border border-white/[0.12] bg-white/[0.06] px-2.5 py-1 text-[0.7rem] font-semibold text-[#94a3b8] transition hover:border-white/[0.20] hover:bg-white/[0.10] hover:text-white"
            >
              {signal.actionLabel} →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Campaign health row ───────────────────────────────────────────

function CampaignHealthRow({ item }: { item: CampaignHealthItem }) {
  const statusColor = STATUS_COLORS[item.status] ?? '#94a3b8';
  const barColor    =
    item.completionPct >= 80 ? '#34d399' :
    item.completionPct >= 50 ? '#38bdf8' : '#fbbf24';

  return (
    <div className="depth-card flex items-center gap-4 rounded-xl border border-white/[0.07] bg-[#111318] px-4 py-3.5 transition-all stat-card-base">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{item.name}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span
            className="text-[0.65rem] font-bold uppercase tracking-[0.12em]"
            style={{ color: statusColor }}
          >
            {item.status.replace('-', ' ')}
          </span>
          {item.openComments > 0 && (
            <span className="text-[0.65rem] text-[#94a3b8]">💬 {item.openComments}</span>
          )}
          {item.collaborators > 0 && (
            <span className="text-[0.65rem] text-[#94a3b8]">👤 {item.collaborators}</span>
          )}
        </div>
      </div>
      <div className="flex flex-shrink-0 items-center gap-2">
        <div className="h-[0.3rem] w-20 overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${item.completionPct}%`, backgroundColor: barColor }}
          />
        </div>
        <span className="w-8 text-right text-[0.65rem] font-bold text-[#94a3b8]">{item.completionPct}%</span>
      </div>
    </div>
  );
}

// ── Opportunity card ──────────────────────────────────────────────

function OpportunityCard({ op, onNavigate }: {
  op: OpportunityItem;
  onNavigate: Props['onNavigate'];
}) {
  const impactColor = IMPACT_COLORS[op.impact] ?? '#94a3b8';
  return (
    <div className="depth-card flex flex-col gap-3 rounded-xl border border-white/[0.07] bg-[#111318] p-4 stat-card-base transition-all hover:border-white/[0.12]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xl leading-none" aria-hidden="true">{op.icon}</span>
        <span
          className="rounded-full border px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.12em]"
          style={{
            color:       impactColor,
            borderColor: `${impactColor}40`,
            background:  `${impactColor}12`,
          }}
        >
          {op.impact} impact
        </span>
      </div>
      <div>
        <p className="text-sm font-semibold text-white">{op.title}</p>
        <p className="mt-1 text-xs leading-5 text-[#94a3b8]">{op.detail}</p>
      </div>
      {(op.category === 'format' || op.category === 'channel') && (
        <button
          type="button"
          onClick={() => onNavigate('studio')}
          className="mt-auto inline-flex items-center gap-1 self-start rounded-full border border-cyan-400/[0.22] bg-cyan-400/[0.09] px-3 py-1.5 text-[0.72rem] font-semibold text-cyan-300 transition hover:bg-cyan-400/[0.16]"
        >
          Create now
        </button>
      )}
    </div>
  );
}

// ── Weekly report card ────────────────────────────────────────────

function WeeklyReportCard({ report }: { report: WeeklyReport }) {
  return (
    <div className="depth-card overflow-hidden rounded-xl border border-white/[0.07] bg-[#111318] stat-card-base">
      {/* Header */}
      <div className="border-b border-white/[0.06] px-5 py-4">
        <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-[#66748b]">{report.periodLabel}</p>
        <h3 className="mt-1 text-sm font-semibold text-white">{report.headline}</h3>
        <p className="mt-1 text-xs leading-5 text-[#8c98ab]">{report.summary}</p>
      </div>

      {/* Metrics grid */}
      <div className="grid grid-cols-3 divide-x divide-white/[0.05]">
        {report.metrics.slice(0, 6).map((m) => (
          <div key={m.label} className="flex flex-col items-center gap-0.5 px-2 py-3.5 text-center">
            <span className="text-[clamp(1rem,4vw,1.25rem)] font-bold tracking-tight text-white">{m.value}</span>
            {m.delta && (
              <span
                className="text-[0.6rem] font-bold"
                style={{ color: m.positive ? '#34d399' : m.delta === '0' ? '#94a3b8' : '#f87171' }}
              >
                {m.delta}
              </span>
            )}
            <span className="text-[0.62rem] leading-tight text-[#66748b]">{m.label}</span>
          </div>
        ))}
      </div>

      {/* Insights */}
      {report.insights.length > 0 && (
        <div className="border-t border-white/[0.05] px-5 py-3 space-y-1.5">
          {report.insights.map((ins, i) => (
            <p key={i} className="flex items-start gap-2 text-xs leading-5 text-[#8c98ab]">
              <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-indigo-500/50" />
              {ins}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────

export default function CommandCenter({
  userEmail,
  workspaceId,
  projects,
  activeBrandKit,
  workspaceName = 'Workspace',
  onNavigate,
  onUpgrade,
}: Props) {
  const [snap, setSnap] = useState<CommandCenterSnapshot | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setSnap(buildCommandCenterSnapshot(userEmail, workspaceId, projects));
    });
    return () => window.cancelAnimationFrame(id);
  }, [userEmail, workspaceId, projects]);

  useEffect(() => {
    if (!snap) return;
    setSnap(buildCommandCenterSnapshot(userEmail, workspaceId, projects));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects.length]);

  const urgentCount = useMemo(
    () => snap?.assistantSignals.filter((s) => s.priority === 'urgent').length ?? 0,
    [snap],
  );

  if (!snap) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-[13px] text-[#94a3b8]" data-tour="overview-dashboard">
        <div className="relative flex h-9 w-9 items-center justify-center">
          <div className="absolute h-9 w-9 animate-spin rounded-full border-2 border-indigo-500/20 border-t-indigo-500" />
          <div className="h-2 w-2 rounded-full bg-indigo-500/50" />
        </div>
        Building creative intelligence…
      </div>
    );
  }

  const { execSummary: exec, assistantSignals, campaignHealth, opportunities, weeklyReport } = snap;

  return (
    <div className="space-y-6 sm:space-y-8" data-tour="overview-dashboard">

      {/* ── Hero + Signal rail ────────────────────────────────── */}
      <div className="dashboard-hero-grid grid grid-cols-1 gap-3 lg:grid-cols-3">

        {/* Main command card */}
        <section className="hero-command-card relative overflow-hidden rounded-2xl border p-5 sm:p-6 lg:col-span-2">
          <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl min-w-0">
              <div className="ai-status-pill mb-4 inline-flex items-center gap-2 rounded-full px-3 py-1">
                <span className="ai-pulse-dot" />
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-200/90">
                  Creative engine online
                </span>
              </div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#66748b]">
                {workspaceName}
              </p>
              <h1 className="mt-2 max-w-2xl text-[clamp(1.55rem,7vw,2rem)] font-semibold leading-tight tracking-tight text-white sm:text-3xl">
                Creative intelligence command center
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#8c98ab]">
                {activeBrandKit?.businessName
                  ? `${activeBrandKit.businessName} · ${exec.totalProjects} project${exec.totalProjects !== 1 ? 's' : ''} · ${exec.plan} plan`
                  : 'Generate campaigns, protect brand systems, and move from prompt to polished asset.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="btn-command-glow inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold text-white"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                </svg>
                Open studio
              </button>
              <button
                type="button"
                onClick={() => onNavigate('templates')}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/[0.10] bg-white/[0.04] px-4 py-2.5 text-[13px] font-semibold text-[#94a3b8] transition hover:border-white/[0.16] hover:bg-white/[0.08] hover:text-white"
              >
                Browse templates
              </button>
            </div>
          </div>

          {/* Executive summary mini-signals */}
          <div className="relative z-10 mt-5 grid grid-cols-2 gap-2 min-[480px]:grid-cols-3 sm:grid-cols-6">
            {[
              {
                label: 'Projects',
                value: exec.totalProjects,
                sub: exec.projectsDelta,
                color: undefined,
                onClick: () => onNavigate('studio'),
              },
              {
                label: 'Brand confidence',
                value: `${exec.brandConfidence}%`,
                sub: exec.brandConfidenceLabel,
                color: exec.brandConfidenceColor,
                onClick: () => onNavigate('studio'),
              },
              {
                label: 'Credits left',
                value: exec.creditsRemaining,
                sub: `${exec.plan} plan`,
                color: exec.creditsPct <= 25 ? '#ef4444' : exec.creditsPct <= 50 ? '#fbbf24' : undefined,
                onClick: exec.creditsPct <= 25 ? onUpgrade : undefined,
              },
              {
                label: 'In review',
                value: exec.pendingReviews,
                sub: exec.pendingReviews > 0 ? 'Awaiting feedback' : 'None pending',
                color: exec.pendingReviews > 0 ? '#fbbf24' : undefined,
                onClick: () => onNavigate('studio'),
              },
              {
                label: 'Open comments',
                value: exec.openComments,
                sub: exec.openComments > 0 ? 'Needs response' : 'All resolved',
                color: exec.openComments > 0 ? '#f87171' : undefined,
              },
              {
                label: 'Approved',
                value: exec.approvedDesigns,
                sub: exec.approvedDesigns > 0 ? 'Client sign-off' : 'None yet',
                color: exec.approvedDesigns > 0 ? '#34d399' : undefined,
              },
            ].map(({ label, value, sub, color, onClick }) => (
              <button
                key={label}
                type="button"
                onClick={onClick}
                disabled={!onClick}
                className="mini-signal rounded-xl px-3 py-2.5 text-left disabled:cursor-default"
              >
                <span>{label}</span>
                <strong style={color ? { color } : undefined}>{value}</strong>
                {sub && <span className="mt-0.5 block text-[0.58rem] text-[#66748b]">{sub}</span>}
              </button>
            ))}
          </div>
        </section>

        {/* Assistant signal rail */}
        <aside className="intelligence-rail relative overflow-hidden rounded-2xl border p-5">
          <div className="relative z-10">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#66748b]">Assistant signal</p>
                <h2 className="mt-1 flex items-center gap-2 text-base font-semibold text-white">
                  Next best action
                  {urgentCount > 0 && (
                    <span className="flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-red-500 px-1 text-[0.6rem] font-black text-white">
                      {urgentCount}
                    </span>
                  )}
                </h2>
              </div>
              <div className="ai-core-ring flex h-10 w-10 items-center justify-center rounded-xl">
                <svg className="h-4 w-4 text-cyan-200" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                </svg>
              </div>
            </div>
            <div className="space-y-2">
              {assistantSignals.slice(0, 3).map((sig) => (
                <SignalCard key={sig.id} signal={sig} onNavigate={onNavigate} onUpgrade={onUpgrade} />
              ))}
              {assistantSignals.length === 0 && (
                <div className="signal-card rounded-xl p-3">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-200/70">All clear</span>
                  <p className="mt-1 text-sm font-medium text-white">Signals nominal — keep creating.</p>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* ── Campaign health ────────────────────────────────────── */}
      {campaignHealth.length > 0 && (
        <div>
          <div className="flex items-center justify-between">
            <SectionLabel>Campaign health</SectionLabel>
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="flex min-h-11 items-center gap-1 text-[11px] font-medium text-[#94a3b8] transition-colors hover:text-indigo-300 sm:min-h-0"
            >
              Open reviews →
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {campaignHealth.map((item) => (
              <CampaignHealthRow key={item.id} item={item} />
            ))}
          </div>
        </div>
      )}

      {/* ── Opportunity radar + Weekly report ─────────────────── */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        {/* Opportunity radar */}
        <div>
          <SectionLabel>Opportunity radar</SectionLabel>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {opportunities.map((op) => (
              <OpportunityCard key={op.id} op={op} onNavigate={onNavigate} />
            ))}
            {opportunities.length === 0 && (
              <div className="depth-card col-span-full flex flex-col items-center gap-3 rounded-xl border border-white/[0.07] bg-[#111318] px-5 py-10 text-center stat-card-base">
                <span className="text-2xl">✦</span>
                <p className="text-sm text-[#94a3b8]">Generate more designs to surface creative opportunities.</p>
              </div>
            )}
          </div>
        </div>

        {/* Weekly creative report */}
        <div>
          <SectionLabel>Weekly creative report</SectionLabel>
          <div className="mt-3">
            <WeeklyReportCard report={weeklyReport} />
          </div>
        </div>
      </div>

      {/* ── More insights ──────────────────────────────────────── */}
      {assistantSignals.length > 3 && (
        <div>
          <SectionLabel>More insights</SectionLabel>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {assistantSignals.slice(3).map((sig) => (
              <SignalCard key={sig.id} signal={sig} onNavigate={onNavigate} onUpgrade={onUpgrade} />
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
