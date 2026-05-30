/**
 * lib/commandCenter.ts
 *
 * Creative Intelligence Command Center — aggregation layer.
 *
 * Pulls from every existing data source and produces a unified
 * snapshot for the dashboard. All reads are synchronous localStorage
 * ops; the layer itself has zero side-effects.
 *
 * TODO: replace with server-side data fetching when backend is ready.
 *
 * Future readiness:
 *   - Each section has its own type, making it trivial to replace
 *     individual sub-sections with real API calls.
 *   - workspaceId param threads through for multi-brand agency use.
 */

import { loadBrandMemory, confidenceLabel, confidenceColor, type BrandMemory } from './brandManager';
import { loadBrandDNA, type BrandDNAProfile } from './brandDNA';
import { loadCreditState, PLANS, type CreditState } from './credits';
import { loadCollaborationSummaries, getCollaborationCounts, getTotalOpenComments, type CollaborationSummary } from './collaboration';
import { loadUsageEvents, type UsageEvent } from './credits';
import type { SavedProject } from '@/components/FlyerEditor';

// ── Types ─────────────────────────────────────────────────────────

export type SignalPriority = 'urgent' | 'recommended' | 'insight' | 'milestone';

export type AssistantSignal = {
  id: string;
  priority: SignalPriority;
  icon: string;
  title: string;
  detail: string;
  action?: string;
  actionLabel?: string;
  target?: 'studio' | 'templates' | 'calendar' | 'overview';
};

export type CampaignHealthItem = {
  id: string;
  name: string;
  status: 'in-review' | 'approved' | 'draft' | 'archived';
  completionPct: number;
  openComments: number;
  collaborators: number;
  missingItems: string[];
  updatedAt: string;
};

export type OpportunityItem = {
  id: string;
  category: 'format' | 'channel' | 'audience' | 'timing' | 'extension';
  icon: string;
  title: string;
  detail: string;
  impact: 'high' | 'medium' | 'low';
};

export type WeeklyReportMetric = {
  label: string;
  value: string | number;
  delta?: string;
  positive?: boolean;
};

export type WeeklyReport = {
  periodLabel: string;
  headline: string;
  summary: string;
  metrics: WeeklyReportMetric[];
  insights: string[];
};

export type ExecutiveSummary = {
  totalProjects:      number;
  projectsDelta:      string;
  brandConfidence:    number;
  brandConfidenceLabel: string;
  brandConfidenceColor: string;
  creditsRemaining:   number;
  creditsPct:         number;
  plan:               string;
  pendingReviews:     number;
  openComments:       number;
  approvedDesigns:    number;
  scheduledContent:   number;
};

export type CommandCenterSnapshot = {
  execSummary:     ExecutiveSummary;
  assistantSignals: AssistantSignal[];
  campaignHealth:  CampaignHealthItem[];
  opportunities:   OpportunityItem[];
  weeklyReport:    WeeklyReport;
  /** Raw sources passed through for sub-components that need them */
  sources: {
    memory:       BrandMemory | null;
    dna:          BrandDNAProfile | null;
    credits:      CreditState | null;
    usageEvents:  UsageEvent[];
    collaboration: CollaborationSummary[];
    projects:     SavedProject[];
  };
  generatedAt: string;
};

// ── Helpers ───────────────────────────────────────────────────────

function daysSince(iso: string): number {
  try {
    return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  } catch { return 999; }
}

function weekStart(): string {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay());
  return d.toISOString();
}

function periodLabel(): string {
  const now  = new Date();
  const from = new Date(); from.setDate(now.getDate() - 7);
  const fmt  = (d: Date) => d.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });
  return `${fmt(from)} – ${fmt(now)}`;
}

// ── Executive Summary ─────────────────────────────────────────────

function buildExecSummary(
  projects:      SavedProject[],
  memory:        BrandMemory | null,
  credits:       CreditState | null,
  collab:        CollaborationSummary[],
): ExecutiveSummary {
  const totalProjects   = projects.length;
  const recentCount     = projects.filter((p) => daysSince(p.updatedAt) <= 7).length;
  const projectsDelta   = recentCount > 0 ? `+${recentCount} this week` : 'No new this week';
  const brandConfidence = memory?.confidence.overall ?? 0;
  const pendingReviews  = collab.filter((s) => s.designStatus === 'in-review').length;
  const openComments    = getTotalOpenComments();
  const approvedDesigns = collab.filter((s) => s.designStatus === 'approved').length;

  // Credits
  const plan            = credits?.plan ?? 'free';
  const monthlyMax      = PLANS[plan]?.monthlyCredits ?? 20;
  const creditsRemaining= credits?.creditsRemaining ?? monthlyMax;
  const creditsPct      = Math.round((creditsRemaining / monthlyMax) * 100);

  return {
    totalProjects,
    projectsDelta,
    brandConfidence,
    brandConfidenceLabel: confidenceLabel(brandConfidence),
    brandConfidenceColor: confidenceColor(brandConfidence),
    creditsRemaining,
    creditsPct,
    plan: plan.charAt(0).toUpperCase() + plan.slice(1),
    pendingReviews,
    openComments,
    approvedDesigns,
    scheduledContent: 0, // TODO: pull from ContentCalendar when API ready
  };
}

// ── Assistant Signals ─────────────────────────────────────────────

function buildAssistantSignals(
  projects:  SavedProject[],
  memory:    BrandMemory | null,
  dna:       BrandDNAProfile | null,
  credits:   CreditState | null,
  collab:    CollaborationSummary[],
): AssistantSignal[] {
  const signals: Omit<AssistantSignal, 'id'>[] = [];
  const now = new Date().toISOString();

  // Urgent: credits running low
  if (credits && credits.creditsRemaining <= 5 && credits.creditsRemaining > 0) {
    signals.push({
      priority: 'urgent',
      icon: '⚡',
      title: `Only ${credits.creditsRemaining} credit${credits.creditsRemaining === 1 ? '' : 's'} remaining`,
      detail: 'You are close to your monthly generation limit. Upgrade to keep creating without interruption.',
      actionLabel: 'View plans',
      target: 'overview',
    });
  }

  // Urgent: pending reviews waiting
  if (collab.filter((s) => s.designStatus === 'in-review').length > 0) {
    const count = collab.filter((s) => s.designStatus === 'in-review').length;
    signals.push({
      priority: 'urgent',
      icon: '👁',
      title: `${count} design${count > 1 ? 's' : ''} waiting for review`,
      detail: 'Clients or collaborators have designs in-review that may need your attention.',
      actionLabel: 'Check reviews',
      target: 'studio',
    });
  }

  // No projects yet
  if (projects.length === 0) {
    signals.push({
      priority: 'recommended',
      icon: '✨',
      title: 'Create your first design',
      detail: 'Start from a template or generate a design from a prompt to begin building your creative library.',
      actionLabel: 'Browse templates',
      target: 'templates',
    });
  }

  // No brand DNA
  if (!dna && projects.length >= 2) {
    signals.push({
      priority: 'recommended',
      icon: '🎨',
      title: 'Scan your brand identity',
      detail: 'Upload 2–3 brand assets so the AI can learn your colour palette, typography, and visual tone.',
      actionLabel: 'Open studio',
      target: 'studio',
    });
  }

  // Brand confidence low
  if (memory && memory.confidence.overall < 40 && memory.totalGenerations >= 3) {
    signals.push({
      priority: 'recommended',
      icon: '📈',
      title: 'Strengthen brand consistency',
      detail: `Your brand confidence is ${memory.confidence.overall}%. Generate more designs with consistent colour and typography to improve it.`,
      actionLabel: 'Generate design',
      target: 'studio',
    });
  }

  // No recent designs
  if (projects.length > 0 && daysSince(projects[0].updatedAt) > 14) {
    signals.push({
      priority: 'recommended',
      icon: '🔄',
      title: 'Creative momentum fading',
      detail: `Last design was ${daysSince(projects[0].updatedAt)} days ago. Consistent output builds stronger brand systems.`,
      actionLabel: 'Start generating',
      target: 'studio',
    });
  }

  // Opportunity: explore templates
  if (projects.length >= 1 && projects.length < 5) {
    signals.push({
      priority: 'insight',
      icon: '◈',
      title: 'Try a curated template',
      detail: 'Templates prefill style, mood, and prompts — letting you produce premium assets faster.',
      actionLabel: 'Browse templates',
      target: 'templates',
    });
  }

  // Voice pattern detected
  if (memory?.voice.toneTags && memory.voice.toneTags.length >= 2) {
    signals.push({
      priority: 'insight',
      icon: '💬',
      title: `${memory.voice.toneTags[0]} brand voice detected`,
      detail: `Your designs consistently express a ${memory.voice.toneTags.slice(0, 2).join(' + ')} tone. This is a strong creative direction — keep it consistent.`,
    });
  }

  // Content calendar upsell
  if (projects.length >= 3) {
    signals.push({
      priority: 'insight',
      icon: '📅',
      title: 'Plan a full campaign',
      detail: 'You have enough creative context to plan a structured campaign calendar. Build a 30-day content plan.',
      actionLabel: 'Open calendar',
      target: 'calendar',
    });
  }

  // Milestone
  if (projects.length === 5 || projects.length === 10 || projects.length === 20) {
    signals.push({
      priority: 'milestone',
      icon: '🎯',
      title: `${projects.length} designs created`,
      detail: 'You have reached a production milestone. Your brand library is growing.',
    });
  }

  return signals.slice(0, 6).map((s, i) => ({ ...s, id: `sig_${i}_${now}` }));
}

// ── Campaign Health ───────────────────────────────────────────────

function buildCampaignHealth(collab: CollaborationSummary[]): CampaignHealthItem[] {
  return collab.slice(0, 6).map((s) => {
    const missingItems: string[] = [];
    if (s.openComments > 0) missingItems.push(`${s.openComments} open comment${s.openComments > 1 ? 's' : ''}`);
    if (s.designStatus === 'draft') missingItems.push('Not sent for review');
    if (!s.lastApprovalStatus) missingItems.push('No approval recorded');
    if (s.collaboratorCount === 0) missingItems.push('No collaborators added');

    const completionPct = Math.round(
      ((s.lastApprovalStatus === 'approved' ? 100 : 0)
       + (s.openComments === 0 ? 25 : 0)
       + (s.designStatus !== 'draft' ? 25 : 0)
       + (s.collaboratorCount > 0 ? 25 : 0)) / 1.75
    );

    return {
      id:            s.id,
      name:          s.designTitle,
      status:        s.designStatus,
      completionPct: Math.min(100, completionPct),
      openComments:  s.openComments,
      collaborators: s.collaboratorCount,
      missingItems,
      updatedAt:     s.updatedAt,
    };
  });
}

// ── Opportunity Radar ─────────────────────────────────────────────

function buildOpportunities(
  projects: SavedProject[],
  memory:   BrandMemory | null,
  collab:   CollaborationSummary[],
): OpportunityItem[] {
  const ops: Omit<OpportunityItem, 'id'>[] = [];

  // Format gaps
  const hasStory   = projects.some((p) => (p.snapshot as { exportFormat?: string }).exportFormat === 'story-reel');
  const hasBanner  = projects.some((p) => (p.snapshot as { exportFormat?: string }).exportFormat === 'a4-poster');
  if (!hasStory && projects.length >= 2) {
    ops.push({
      category: 'format',
      icon: '📱',
      title: 'Story/Reel format missing',
      detail: "You haven't created a vertical story or reel yet. Stories drive 3× more reach on Instagram.",
      impact: 'high',
    });
  }
  if (!hasBanner && projects.length >= 3) {
    ops.push({
      category: 'format',
      icon: '🖼',
      title: 'Print poster missing',
      detail: 'A high-res A4 poster extends your campaign to physical media — ideal for events and venues.',
      impact: 'medium',
    });
  }

  // Channel expansion
  if (memory?.voice.topEventTypes && memory.voice.topEventTypes.length >= 1) {
    const top = memory.voice.topEventTypes[0];
    ops.push({
      category: 'channel',
      icon: '📢',
      title: `Expand your ${top} campaign`,
      detail: `You design a lot of ${top} assets. Create a WhatsApp promo + email header to complete the cross-channel set.`,
      impact: 'high',
    });
  }

  // Audience expansion
  if (memory?.voice.audiencePatterns && memory.voice.audiencePatterns.length === 1) {
    ops.push({
      category: 'audience',
      icon: '👥',
      title: 'Reach a wider audience',
      detail: `All your designs target ${memory.voice.audiencePatterns[0]}. Expanding to a complementary segment could unlock new growth.`,
      impact: 'medium',
    });
  }

  // Timing opportunity
  const now = new Date();
  const month = now.getMonth();
  if (month === 11 || month === 0) {
    ops.push({ category: 'timing', icon: '🎉', title: 'Seasonal campaign window open', detail: 'December/January is peak for promotions. Plan a seasonal campaign now to capture the wave.', impact: 'high' });
  } else if (month === 1) {
    ops.push({ category: 'timing', icon: '💝', title: 'Valentine\'s window approaching', detail: 'Feb 14 is a prime promotion window. Restaurants, fashion, and lifestyle brands perform best.', impact: 'high' });
  } else if (month >= 3 && month <= 5) {
    ops.push({ category: 'timing', icon: '🌱', title: 'Mid-year refresh opportunity', detail: 'Q2 is a great time to refresh your brand visuals and run a mid-year campaign.', impact: 'medium' });
  } else {
    ops.push({ category: 'timing', icon: '📅', title: 'Plan your next campaign cycle', detail: 'Scheduling content 2–4 weeks ahead keeps brand presence consistent and reduces last-minute rushes.', impact: 'low' });
  }

  // Campaign extension
  if (collab.filter((s) => s.designStatus === 'approved').length > 0) {
    ops.push({
      category: 'extension',
      icon: '🚀',
      title: 'Repurpose approved designs',
      detail: 'You have approved designs. Repurpose them into motion exports or campaign variations to extend their reach.',
      impact: 'medium',
    });
  }

  // No collaboration
  if (collab.length === 0 && projects.length >= 2) {
    ops.push({
      category: 'channel',
      icon: '🤝',
      title: 'Unlock client collaboration',
      detail: 'Share a review link for one of your designs to collect structured client feedback and approvals.',
      impact: 'medium',
    });
  }

  return ops.slice(0, 5).map((o, i) => ({ ...o, id: `op_${i}` }));
}

// ── Weekly Creative Report ────────────────────────────────────────

function buildWeeklyReport(
  projects:  SavedProject[],
  events:    UsageEvent[],
  memory:    BrandMemory | null,
  collab:    CollaborationSummary[],
): WeeklyReport {
  const ws         = weekStart();
  const weekEvents = events.filter((e) => e.timestamp >= ws);
  const weekProjects = projects.filter((p) => p.updatedAt >= ws);
  const designsThisWeek  = weekEvents.filter((e) => e.type === 'design').length;
  const exportsThisWeek  = weekEvents.filter((e) => e.type === 'export').length;
  const creditsUsed      = weekEvents.reduce((s, e) => s + e.credits, 0);
  const approvalsThisWeek = collab.filter((s) => s.lastApprovalStatus === 'approved' && daysSince(s.updatedAt) <= 7).length;

  const headline =
    designsThisWeek > 5 ? 'Productive week — strong creative output' :
    designsThisWeek > 2 ? 'Good momentum — consistent creative pace' :
    designsThisWeek > 0 ? 'Light week — steady progress' :
    'Quiet week — ready to build';

  const summary =
    designsThisWeek > 0
      ? `You generated ${designsThisWeek} design${designsThisWeek > 1 ? 's' : ''} this week${exportsThisWeek > 0 ? `, exported ${exportsThisWeek}` : ''}${approvalsThisWeek > 0 ? `, and got ${approvalsThisWeek} approval${approvalsThisWeek > 1 ? 's' : ''}` : ''}.`
      : 'No designs generated this week. Open the studio to start building.';

  const metrics: WeeklyReportMetric[] = [
    { label: 'Designs generated',  value: designsThisWeek, delta: designsThisWeek > 0 ? `+${designsThisWeek}` : '—', positive: designsThisWeek > 0 },
    { label: 'Credits used',       value: creditsUsed, delta: creditsUsed > 0 ? `−${creditsUsed}` : '0' },
    { label: 'Projects updated',   value: weekProjects.length, delta: weekProjects.length > 0 ? `+${weekProjects.length}` : '—', positive: weekProjects.length > 0 },
    { label: 'Approvals received', value: approvalsThisWeek, delta: approvalsThisWeek > 0 ? `+${approvalsThisWeek}` : '—', positive: approvalsThisWeek > 0 },
    { label: 'Brand confidence',   value: `${memory?.confidence.overall ?? 0}%`, delta: memory && memory.confidence.overall > 50 ? 'Building' : 'Early stage', positive: (memory?.confidence.overall ?? 0) > 40 },
    { label: 'Exports',            value: exportsThisWeek, delta: exportsThisWeek > 0 ? `+${exportsThisWeek}` : '—', positive: exportsThisWeek > 0 },
  ];

  const insights: string[] = [];
  if (memory?.voice.toneTags.length) {
    insights.push(`Your brand voice is trending ${memory.voice.toneTags[0].toLowerCase()}.`);
  }
  if (memory?.colorHistory[0]) {
    insights.push(`Most used colour theme: ${memory.colorHistory[0].color} (${memory.colorHistory[0].usageCount}×).`);
  }
  if (approvalsThisWeek > 0) {
    insights.push(`${approvalsThisWeek} design${approvalsThisWeek > 1 ? 's' : ''} approved — great client momentum.`);
  }
  if (designsThisWeek === 0) {
    insights.push('Tip: generating 3+ designs per week builds stronger brand memory over time.');
  }

  return {
    periodLabel: periodLabel(),
    headline,
    summary,
    metrics,
    insights,
  };
}

// ── Public API ────────────────────────────────────────────────────

/**
 * Build a full command center snapshot from all available local data.
 * Safe to call during SSR (returns empty defaults when window is undefined).
 */
export function buildCommandCenterSnapshot(
  userEmail:   string,
  workspaceId: string | undefined,
  projects:    SavedProject[],
): CommandCenterSnapshot {
  if (typeof window === 'undefined') {
    return emptySnapshot(projects);
  }

  const memory  = loadBrandMemory(userEmail, workspaceId);
  const dna     = loadBrandDNA(userEmail, workspaceId);
  const credits = loadCreditState(userEmail);
  const events  = loadUsageEvents(userEmail);
  const collab  = loadCollaborationSummaries();

  return {
    execSummary:     buildExecSummary(projects, memory, credits, collab),
    assistantSignals: buildAssistantSignals(projects, memory, dna, credits, collab),
    campaignHealth:  buildCampaignHealth(collab),
    opportunities:   buildOpportunities(projects, memory, collab),
    weeklyReport:    buildWeeklyReport(projects, events, memory, collab),
    sources:         { memory, dna, credits, usageEvents: events, collaboration: collab, projects },
    generatedAt:     new Date().toISOString(),
  };
}

function emptySnapshot(projects: SavedProject[]): CommandCenterSnapshot {
  const empty: ExecutiveSummary = {
    totalProjects: projects.length, projectsDelta: '', brandConfidence: 0,
    brandConfidenceLabel: 'New', brandConfidenceColor: '#94a3b8',
    creditsRemaining: 20, creditsPct: 100, plan: 'Free',
    pendingReviews: 0, openComments: 0, approvedDesigns: 0, scheduledContent: 0,
  };
  return {
    execSummary: empty, assistantSignals: [], campaignHealth: [],
    opportunities: [], weeklyReport: { periodLabel: '', headline: '', summary: '', metrics: [], insights: [] },
    sources: { memory: null, dna: null, credits: null, usageEvents: [], collaboration: [], projects },
    generatedAt: new Date().toISOString(),
  };
}

// ── Utility exports ───────────────────────────────────────────────

export function formatRelativeDate(iso: string): string {
  try {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60_000);
    if (mins < 2) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return days === 1 ? 'Yesterday' : `${days}d ago`;
  } catch { return ''; }
}

export const STATUS_COLORS: Record<string, string> = {
  'in-review': '#fbbf24',
  approved:    '#34d399',
  draft:       '#94a3b8',
  archived:    '#64748b',
};

export const IMPACT_COLORS: Record<string, string> = {
  high:   '#38bdf8',
  medium: '#a78bfa',
  low:    '#94a3b8',
};
