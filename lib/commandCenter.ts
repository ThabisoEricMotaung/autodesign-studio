import type { SavedProject } from '@/components/FlyerEditor';
import { loadBrandDNA } from './brandDNA';
import { getCampaigns } from './storage/localStorageAdapter';
import { loadShares, type SharedDesign } from './shareStorage';

export type WorkspaceTarget = 'studio' | 'templates' | 'calendar' | 'overview';

export type RadarRecommendation = {
  id: string;
  title: string;
  explanation: string;
  actionLabel: string;
  target: WorkspaceTarget;
};

export type HealthCategory = {
  id: 'brand' | 'formats' | 'content' | 'share' | 'schedule';
  label: string;
  score: number;
  maxScore: number;
};

export type CompletionItem = {
  id: 'design' | 'caption' | 'brand' | 'formats' | 'scheduled' | 'shared';
  label: string;
  complete: boolean;
};

export type ImprovementSuggestion = {
  id: string;
  title: string;
  gain: number;
  target: WorkspaceTarget;
};

export type CampaignHealth = {
  score: number;
  categories: HealthCategory[];
  completion: number;
  completionItems: CompletionItem[];
  improvements: ImprovementSuggestion[];
};

export type CommandCenterSnapshot = {
  recommendations: RadarRecommendation[];
  health: CampaignHealth;
  summary: {
    totalProjects: number;
    formatCount: number;
    scheduledCount: number;
    sharedCount: number;
  };
};

type PersistedCalendarState = {
  calendarData?: {
    items?: Array<{ status?: string }>;
  } | null;
};

const FORMAT_TARGET = 3;

function calendarStorageKey(userEmail: string): string {
  return `autodesign-content-calendar:${userEmail || 'demo'}`;
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function hasText(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function countScheduledItems(userEmail: string): number {
  const calendar = getCampaigns<PersistedCalendarState | null>(calendarStorageKey(userEmail), null);
  return calendar?.calendarData?.items?.length ?? 0;
}

function getProjectShares(projects: SavedProject[], shares: Record<string, SharedDesign>): SharedDesign[] {
  const projectIds = new Set(projects.map((project) => project.id));
  return Object.values(shares).filter((share) => projectIds.has(share.id) || share.sourceType === 'campaign');
}

function buildRecommendations(
  health: CampaignHealth,
  hasDesign: boolean,
  hasBrandDNA: boolean,
  formatCount: number,
  scheduledCount: number,
  sharedCount: number,
): RadarRecommendation[] {
  const recommendations: RadarRecommendation[] = [];

  if (!hasDesign) {
    recommendations.push({
      id: 'create-design',
      title: 'Create your first design',
      explanation: 'Start with a campaign asset so the workspace can track your next steps.',
      actionLabel: 'Open studio',
      target: 'studio',
    });
  }

  if (!hasBrandDNA) {
    recommendations.push({
      id: 'apply-brand-dna',
      title: 'Apply Brand DNA',
      explanation: 'Add your palette, type style, and visual direction to keep campaign assets consistent.',
      actionLabel: 'Set up Brand DNA',
      target: 'studio',
    });
  }

  if (hasDesign && formatCount < FORMAT_TARGET) {
    recommendations.push({
      id: 'generate-formats',
      title: 'Generate missing formats',
      explanation: `Your campaign has ${formatCount} of ${FORMAT_TARGET} recommended formats. Add social, story, or banner versions.`,
      actionLabel: 'Build campaign set',
      target: 'studio',
    });
  }

  if (hasDesign && scheduledCount === 0) {
    recommendations.push({
      id: 'schedule-content',
      title: 'Schedule content',
      explanation: 'Place campaign content on the calendar to turn finished assets into a publishing plan.',
      actionLabel: 'Open calendar',
      target: 'calendar',
    });
  }

  if (hasDesign && sharedCount === 0) {
    recommendations.push({
      id: 'share-campaign',
      title: 'Share campaign',
      explanation: 'Prepare a share link so the campaign is ready for review or handoff.',
      actionLabel: 'Open projects',
      target: 'studio',
    });
  }

  if (recommendations.length === 0 && health.score < 100) {
    recommendations.push({
      id: 'upgrade-campaign-set',
      title: 'Upgrade campaign set',
      explanation: 'Add another format or refine campaign content to move the score closer to complete.',
      actionLabel: 'Open studio',
      target: 'studio',
    });
  }

  if (recommendations.length === 0) {
    recommendations.push({
      id: 'campaign-ready',
      title: 'Campaign ready',
      explanation: 'Your core campaign steps are complete. Review the workspace before publishing.',
      actionLabel: 'Review projects',
      target: 'studio',
    });
  }

  return recommendations.slice(0, 3);
}

export function buildCommandCenterSnapshot(
  userEmail: string,
  workspaceId: string | undefined,
  projects: SavedProject[],
): CommandCenterSnapshot {
  if (typeof window === 'undefined') {
    return buildEmptySnapshot();
  }

  const brandDNA = loadBrandDNA(userEmail, workspaceId);
  const projectShares = getProjectShares(projects, loadShares());
  const scheduledCount = countScheduledItems(userEmail);
  const formatCount = new Set(projects.map((project) => project.snapshot.exportFormat).filter(Boolean)).size;
  const hasDesign = projects.length > 0;
  const hasCaption = projects.some((project) => (
    hasText(project.snapshot?.data?.headline)
    && hasText(project.snapshot?.data?.details)
    && hasText(project.snapshot?.data?.cta)
  ));
  const hasBrandDNA = Boolean(brandDNA);
  const hasFormats = formatCount >= FORMAT_TARGET;
  const isScheduled = scheduledCount > 0;
  const isShared = projectShares.length > 0;
  const hasPublicShare = projectShares.some((share) => share.visibility === 'public');

  const categories: HealthCategory[] = [
    { id: 'brand', label: 'Brand consistency', score: hasBrandDNA ? 20 : 0, maxScore: 20 },
    { id: 'formats', label: 'Format coverage', score: Math.round(Math.min(formatCount / FORMAT_TARGET, 1) * 20), maxScore: 20 },
    { id: 'content', label: 'Content readiness', score: hasCaption ? 20 : hasDesign ? 8 : 0, maxScore: 20 },
    { id: 'share', label: 'Share readiness', score: hasPublicShare ? 20 : isShared ? 14 : hasDesign ? 4 : 0, maxScore: 20 },
    { id: 'schedule', label: 'Scheduling', score: isScheduled ? 20 : 0, maxScore: 20 },
  ];

  const completionItems: CompletionItem[] = [
    { id: 'design', label: 'Design created', complete: hasDesign },
    { id: 'caption', label: 'Caption created', complete: hasCaption },
    { id: 'brand', label: 'Brand DNA applied', complete: hasBrandDNA },
    { id: 'formats', label: 'Formats generated', complete: hasFormats },
    { id: 'scheduled', label: 'Scheduled', complete: isScheduled },
    { id: 'shared', label: 'Shared', complete: isShared },
  ];

  const improvements: ImprovementSuggestion[] = [];
  if (!hasBrandDNA) improvements.push({ id: 'apply-brand-dna', title: 'Apply Brand DNA', gain: 20, target: 'studio' });
  if (!isScheduled) improvements.push({ id: 'schedule-campaign', title: 'Schedule campaign', gain: 20, target: 'calendar' });
  if (formatCount < FORMAT_TARGET) improvements.push({ id: 'generate-formats', title: 'Generate missing formats', gain: 20 - categories[1].score, target: 'studio' });
  if (!hasCaption) improvements.push({ id: 'finish-caption', title: 'Complete campaign caption', gain: 20 - categories[2].score, target: 'studio' });
  if (!isShared) improvements.push({ id: 'share-campaign', title: 'Share campaign', gain: 16, target: 'studio' });
  else if (!hasPublicShare) improvements.push({ id: 'enable-public-share', title: 'Enable public share link', gain: 6, target: 'studio' });

  const health: CampaignHealth = {
    score: clampScore(categories.reduce((total, category) => total + category.score, 0)),
    categories,
    completion: Math.round((completionItems.filter((item) => item.complete).length / completionItems.length) * 100),
    completionItems,
    improvements: improvements.sort((left, right) => right.gain - left.gain).slice(0, 4),
  };

  return {
    health,
    recommendations: buildRecommendations(health, hasDesign, hasBrandDNA, formatCount, scheduledCount, projectShares.length),
    summary: {
      totalProjects: projects.length,
      formatCount,
      scheduledCount,
      sharedCount: projectShares.length,
    },
  };
}

function buildEmptySnapshot(): CommandCenterSnapshot {
  const completionItems: CompletionItem[] = [
    { id: 'design', label: 'Design created', complete: false },
    { id: 'caption', label: 'Caption created', complete: false },
    { id: 'brand', label: 'Brand DNA applied', complete: false },
    { id: 'formats', label: 'Formats generated', complete: false },
    { id: 'scheduled', label: 'Scheduled', complete: false },
    { id: 'shared', label: 'Shared', complete: false },
  ];
  const health: CampaignHealth = {
    score: 0,
    categories: [
      { id: 'brand', label: 'Brand consistency', score: 0, maxScore: 20 },
      { id: 'formats', label: 'Format coverage', score: 0, maxScore: 20 },
      { id: 'content', label: 'Content readiness', score: 0, maxScore: 20 },
      { id: 'share', label: 'Share readiness', score: 0, maxScore: 20 },
      { id: 'schedule', label: 'Scheduling', score: 0, maxScore: 20 },
    ],
    completion: 0,
    completionItems,
    improvements: [],
  };
  return {
    health,
    recommendations: buildRecommendations(health, false, false, 0, 0, 0),
    summary: { totalProjects: 0, formatCount: 0, scheduledCount: 0, sharedCount: 0 },
  };
}
