/**
 * lib/brandManager.ts
 *
 * AI Brand Manager — brand memory, learning, and consistency engine.
 *
 * Architecture is designed for:
 *   - Multi-brand agency accounts (keyed by userEmail + workspaceId)
 *   - Future migration to server-side storage (Supabase / Postgres)
 *   - Future real-time sync across devices
 *
 * Storage keys:
 *   ads_brand_memory_{email}[_ws_{workspaceId}]  → BrandMemory
 *
 * No hard-coded brand assumptions — all patterns are learned from
 * the user's own design history and preferences.
 *
 * TODO: replace localStorage bodies with server calls when backend is ready.
 */

// ── Types ─────────────────────────────────────────────────────────

import { getPreferences, removeStoredValue, savePreferences } from '@/lib/storage/localStorageAdapter';

export type VoiceToneTag =
  | 'Premium'     | 'Bold'        | 'Warm'       | 'Playful'
  | 'Authoritative' | 'Conversational' | 'Energetic' | 'Minimal'
  | 'Sophisticated' | 'Urgent'    | 'Friendly'   | 'Professional';

export type RecommendationType =
  | 'color'
  | 'typography'
  | 'voice'
  | 'composition'
  | 'strategy'
  | 'audience'
  | 'consistency';

export type RecommendationPriority = 'high' | 'medium' | 'low';

export type ColorUsageRecord = {
  color: string;
  usageCount: number;
  lastUsed: string;
  /** Event types / moods that used this color */
  contexts: string[];
};

export type TypographyRecord = {
  fontStyle: string;
  usageCount: number;
  lastUsed: string;
};

export type BrandVoiceProfile = {
  /** Inferred tone tags from generated copy patterns */
  toneTags: VoiceToneTag[];
  /** Most commonly used keywords across headlines/CTAs */
  dominantKeywords: string[];
  /** Average word count of generated headlines */
  avgHeadlineWords: number;
  /** Average word count of generated CTAs */
  avgCtaWords: number;
  /** Most used event types (top 5) */
  topEventTypes: string[];
  /** Most targeted audiences */
  audiencePatterns: string[];
  /** Voice confidence 0–100 */
  confidenceLevel: number;
  /** Number of designs analysed */
  sampleCount: number;
};

export type ContentRecord = {
  id: string;
  eventType: string;
  mood: string;
  visualStyle: string;
  colorTheme: string;
  headline: string;
  cta: string;
  targetAudience: string;
  designType: string;
  timestamp: string;
  /** How well this design aligned with the brand DNA at time of generation (0–100) */
  alignmentScore: number;
};

export type BrandRecommendation = {
  id: string;
  type: RecommendationType;
  priority: RecommendationPriority;
  title: string;
  detail: string;
  /** Optional quick-action hint for the UI */
  action?: string;
  /** Which metric drove this recommendation */
  metric?: string;
  createdAt: string;
  dismissed: boolean;
};

export type ConfidenceBreakdown = {
  /** How consistent the color palette is across generated designs */
  colorConsistency: number;
  /** How consistent typography choices are */
  typographyConsistency: number;
  /** How clearly a voice/tone pattern emerges from generated copy */
  voiceClarity: number;
  /** How often brand DNA locks are respected */
  brandLockAdherence: number;
  /** Number of designs generated (sample size bonus) */
  experienceBonus: number;
  /** Weighted overall 0–100 */
  overall: number;
};

export type BrandMemory = {
  id: string;
  userEmail: string;
  workspaceId?: string;
  /** Inferred voice profile from content history */
  voice: BrandVoiceProfile;
  /** Color usage across all generated designs */
  colorHistory: ColorUsageRecord[];
  /** Typography usage history */
  typographyHistory: TypographyRecord[];
  /** Last 50 generated designs for pattern analysis */
  contentHistory: ContentRecord[];
  /** Active recommendations from the creative director engine */
  recommendations: BrandRecommendation[];
  /** Full confidence score breakdown */
  confidence: ConfidenceBreakdown;
  /** Total designs ever generated for this brand context */
  totalGenerations: number;
  updatedAt: string;
};

// ── Constants ─────────────────────────────────────────────────────

const STORAGE_PREFIX    = 'ads_brand_memory';
const MAX_CONTENT_HISTORY = 50;
const MAX_RECOMMENDATIONS = 12;

const VOICE_TONE_KEYWORDS: Record<VoiceToneTag, string[]> = {
  Premium:         ['luxury', 'premium', 'exclusive', 'vip', 'elite', 'signature', 'reserve'],
  Bold:            ['bold', 'powerful', 'strong', 'impact', 'unstoppable', 'dominate', 'own it'],
  Warm:            ['welcome', 'community', 'together', 'family', 'love', 'care', 'home'],
  Playful:         ['fun', 'play', 'celebrate', 'party', 'exciting', 'joy', 'vibe'],
  Authoritative:   ['trusted', 'expert', 'proven', 'results', 'award', 'leading', 'certified'],
  Conversational:  ['you', 'your', 'us', 'we', 'let\'s', 'join', 'come'],
  Energetic:       ['energy', 'charge', 'fire', 'power', 'boost', 'hustle', 'go'],
  Minimal:         ['clean', 'simple', 'quiet', 'pure', 'less', 'calm', 'still'],
  Sophisticated:   ['refined', 'curated', 'artisan', 'crafted', 'distinguished', 'measured'],
  Urgent:          ['now', 'today', 'limited', 'last', 'hurry', 'don\'t miss', 'ending soon'],
  Friendly:        ['hey', 'hi', 'hello', 'welcome', 'glad', 'happy', 'excited to'],
  Professional:    ['professional', 'corporate', 'business', 'enterprise', 'team', 'company'],
};

// ── Storage helpers ───────────────────────────────────────────────

function memoryKey(email: string, workspaceId?: string): string {
  const base = `${STORAGE_PREFIX}_${email.toLowerCase().trim()}`;
  return workspaceId ? `${base}_ws_${workspaceId}` : base;
}

export function loadBrandMemory(email: string, workspaceId?: string): BrandMemory | null {
  if (typeof window === 'undefined') return null;
  try {
    return getPreferences<BrandMemory | null>(memoryKey(email, workspaceId), null);
  } catch {
    return null;
  }
}

export function saveBrandMemory(memory: BrandMemory): BrandMemory {
  const next = { ...memory, updatedAt: new Date().toISOString() };
  if (typeof window !== 'undefined') {
    try {
      savePreferences(memoryKey(next.userEmail, next.workspaceId), next);
    } catch { /* storage full */ }
  }
  return next;
}

export function clearBrandMemory(email: string, workspaceId?: string): void {
  if (typeof window !== 'undefined') {
    removeStoredValue(memoryKey(email, workspaceId));
  }
}

// ── Default state ─────────────────────────────────────────────────

function defaultVoice(): BrandVoiceProfile {
  return {
    toneTags:          [],
    dominantKeywords:  [],
    avgHeadlineWords:  3,
    avgCtaWords:       2,
    topEventTypes:     [],
    audiencePatterns:  [],
    confidenceLevel:   0,
    sampleCount:       0,
  };
}

function defaultConfidence(): ConfidenceBreakdown {
  return {
    colorConsistency:      0,
    typographyConsistency: 0,
    voiceClarity:          0,
    brandLockAdherence:    0,
    experienceBonus:       0,
    overall:               0,
  };
}

export function createBrandMemory(email: string, workspaceId?: string): BrandMemory {
  return {
    id:               `bm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    userEmail:        email,
    workspaceId,
    voice:            defaultVoice(),
    colorHistory:     [],
    typographyHistory:[],
    contentHistory:   [],
    recommendations:  [],
    confidence:       defaultConfidence(),
    totalGenerations: 0,
    updatedAt:        new Date().toISOString(),
  };
}

// ── Voice analysis ────────────────────────────────────────────────

function wordsIn(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9\s']/g, ' ').split(/\s+/).filter(Boolean);
}

function inferVoiceTones(records: ContentRecord[]): VoiceToneTag[] {
  const allText = records.map((r) => `${r.headline} ${r.cta} ${r.mood} ${r.eventType}`).join(' ').toLowerCase();
  const scores: Array<{ tag: VoiceToneTag; score: number }> = [];
  for (const [tag, keywords] of Object.entries(VOICE_TONE_KEYWORDS) as Array<[VoiceToneTag, string[]]>) {
    const score = keywords.reduce((sum, kw) => sum + (allText.includes(kw) ? 1 : 0), 0);
    if (score > 0) scores.push({ tag, score });
  }
  return scores.sort((a, b) => b.score - a.score).slice(0, 4).map((s) => s.tag);
}

function topN<T extends string>(items: T[], n: number): T[] {
  const freq: Record<string, number> = {};
  for (const item of items) freq[item] = (freq[item] ?? 0) + 1;
  return (Object.entries(freq) as Array<[T, number]>)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([v]) => v);
}

function buildVoiceProfile(records: ContentRecord[]): BrandVoiceProfile {
  if (!records.length) return defaultVoice();

  const headlineWordCounts  = records.map((r) => wordsIn(r.headline).length).filter((n) => n > 0);
  const ctaWordCounts       = records.map((r) => wordsIn(r.cta).length).filter((n) => n > 0);
  const avgHeadlineWords    = headlineWordCounts.length ? Math.round(headlineWordCounts.reduce((a, b) => a + b, 0) / headlineWordCounts.length) : 3;
  const avgCtaWords         = ctaWordCounts.length ? Math.round(ctaWordCounts.reduce((a, b) => a + b, 0) / ctaWordCounts.length) : 2;

  const allWords = records.flatMap((r) => wordsIn(`${r.headline} ${r.cta}`));
  const stopWords = new Set(['the','a','an','and','or','but','in','on','at','to','for','of','with','by','from','into','through','during','this','that','these','those']);
  const wordFreq: Record<string, number> = {};
  for (const w of allWords) {
    if (w.length > 3 && !stopWords.has(w)) wordFreq[w] = (wordFreq[w] ?? 0) + 1;
  }
  const dominantKeywords = Object.entries(wordFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([w]) => w);

  const sampleCount   = records.length;
  const toneTags      = inferVoiceTones(records);
  const topEventTypes = topN(records.map((r) => r.eventType), 5);
  const audiencePatterns = topN(records.map((r) => r.targetAudience).filter(Boolean), 3);
  const confidenceLevel  = Math.min(100, Math.round(20 + sampleCount * 8 + toneTags.length * 6));

  return { toneTags, dominantKeywords, avgHeadlineWords, avgCtaWords, topEventTypes, audiencePatterns, confidenceLevel, sampleCount };
}

// ── Color consistency analysis ────────────────────────────────────

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16) || 0,
    g: parseInt(clean.slice(2, 4), 16) || 0,
    b: parseInt(clean.slice(4, 6), 16) || 0,
  };
}

function colorDistance(a: string, b: string): number {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return Math.sqrt((ca.r - cb.r) ** 2 + (ca.g - cb.g) ** 2 + (ca.b - cb.b) ** 2);
}

function updateColorHistory(existing: ColorUsageRecord[], colorTheme: string, eventType: string): ColorUsageRecord[] {
  if (!colorTheme) return existing;
  const now      = new Date().toISOString();
  const updated  = [...existing];
  const match    = updated.find((r) => r.color.toLowerCase() === colorTheme.toLowerCase());
  if (match) {
    match.usageCount += 1;
    match.lastUsed    = now;
    if (!match.contexts.includes(eventType)) match.contexts = [...match.contexts.slice(0, 4), eventType];
  } else {
    updated.push({ color: colorTheme, usageCount: 1, lastUsed: now, contexts: [eventType] });
  }
  return updated.sort((a, b) => b.usageCount - a.usageCount).slice(0, 20);
}

function computeColorConsistency(history: ColorUsageRecord[]): number {
  if (!history.length) return 0;
  const total = history.reduce((s, r) => s + r.usageCount, 0);
  if (!total) return 0;
  const topThree = history.slice(0, 3).reduce((s, r) => s + r.usageCount, 0);
  // High if top 3 colors dominate; low if very scattered
  return Math.round(Math.min(100, (topThree / total) * 100));
}

// ── Typography consistency ────────────────────────────────────────

function updateTypographyHistory(existing: TypographyRecord[], fontStyle: string): TypographyRecord[] {
  if (!fontStyle) return existing;
  const now     = new Date().toISOString();
  const updated = [...existing];
  const match   = updated.find((r) => r.fontStyle === fontStyle);
  if (match) {
    match.usageCount += 1;
    match.lastUsed    = now;
  } else {
    updated.push({ fontStyle, usageCount: 1, lastUsed: now });
  }
  return updated.sort((a, b) => b.usageCount - a.usageCount);
}

function computeTypographyConsistency(history: TypographyRecord[]): number {
  if (!history.length) return 0;
  const total   = history.reduce((s, r) => s + r.usageCount, 0);
  const dominant = history[0]?.usageCount ?? 0;
  return Math.round(Math.min(100, (dominant / Math.max(1, total)) * 100));
}

// ── Alignment score for a single generated design ────────────────

export function computeAlignmentScore(
  memory: BrandMemory,
  colorTheme: string,
  fontStyle: string,
): number {
  let score = 50; // baseline

  // Color alignment
  const topColor = memory.colorHistory[0]?.color ?? '';
  if (topColor && colorTheme) {
    const isMatch = topColor.toLowerCase() === colorTheme.toLowerCase();
    score += isMatch ? 20 : -10;
  }

  // Typography alignment
  const topFont = memory.typographyHistory[0]?.fontStyle ?? '';
  if (topFont && fontStyle) {
    score += topFont === fontStyle ? 20 : -10;
  }

  return Math.min(100, Math.max(0, Math.round(score)));
}

// ── Confidence breakdown ──────────────────────────────────────────

function computeConfidence(
  memory: BrandMemory,
  dnaConfidence: number,
): ConfidenceBreakdown {
  const colorConsistency      = computeColorConsistency(memory.colorHistory);
  const typographyConsistency = computeTypographyConsistency(memory.typographyHistory);
  const voiceClarity          = memory.voice.confidenceLevel;
  // Lock adherence: ratio of alignment scores above 60
  const scores     = memory.contentHistory.map((r) => r.alignmentScore);
  const highCount  = scores.filter((s) => s >= 60).length;
  const brandLockAdherence = scores.length ? Math.round((highCount / scores.length) * 100) : 0;
  // Experience bonus grows with total generations (capped at 20)
  const experienceBonus = Math.min(20, Math.round(memory.totalGenerations * 1.4));

  const overall = Math.round(
    colorConsistency      * 0.25 +
    typographyConsistency * 0.20 +
    voiceClarity          * 0.20 +
    brandLockAdherence    * 0.20 +
    dnaConfidence         * 0.10 +
    experienceBonus       * 0.05,
  );

  return {
    colorConsistency,
    typographyConsistency,
    voiceClarity,
    brandLockAdherence,
    experienceBonus,
    overall: Math.min(100, overall),
  };
}

// ── Recommendation engine ─────────────────────────────────────────

function buildRecommendations(memory: BrandMemory): BrandRecommendation[] {
  const recs: Omit<BrandRecommendation, 'id' | 'createdAt' | 'dismissed'>[] = [];
  const now  = new Date().toISOString();
  const conf = memory.confidence;

  // Color consistency
  if (conf.colorConsistency < 50 && memory.colorHistory.length >= 3) {
    recs.push({
      type:     'color',
      priority: 'high',
      title:    'Inconsistent colour palette',
      detail:   `You have ${memory.colorHistory.length} different colour themes in use. Narrowing to 2–3 dominant themes strengthens brand recognition.`,
      action:   `Most used: ${memory.colorHistory.slice(0, 2).map((r) => r.color).join(', ')}`,
      metric:   `${conf.colorConsistency}% colour consistency`,
    });
  }

  // Typography consistency
  if (conf.typographyConsistency < 60 && memory.typographyHistory.length >= 2) {
    recs.push({
      type:     'typography',
      priority: 'medium',
      title:    'Multiple typeface styles detected',
      detail:   `Your designs use ${memory.typographyHistory.length} different type styles. Locking a primary style in your brand kit keeps designs cohesive.`,
      action:   `Dominant style: ${memory.typographyHistory[0]?.fontStyle ?? '—'}`,
      metric:   `${conf.typographyConsistency}% type consistency`,
    });
  }

  // Voice clarity
  if (conf.voiceClarity < 40 && memory.voice.sampleCount >= 3) {
    recs.push({
      type:     'voice',
      priority: 'medium',
      title:    'Brand voice is still forming',
      detail:   'Generate more designs to help the system detect your consistent voice patterns. Focus on 1–2 tone pillars.',
      action:   `Current signals: ${memory.voice.toneTags.slice(0, 2).join(', ') || 'Not yet detected'}`,
      metric:   `${conf.voiceClarity}% voice clarity`,
    });
  }

  // Dominant voice defined
  if (memory.voice.toneTags.length >= 2) {
    recs.push({
      type:     'strategy',
      priority: 'low',
      title:    `Strong ${memory.voice.toneTags[0]} voice detected`,
      detail:   `Your designs consistently express a ${memory.voice.toneTags.slice(0, 2).join(' + ')} tone. Keep using prompts that reinforce this direction.`,
      metric:   `${memory.voice.sampleCount} designs analysed`,
    });
  }

  // Headline length coaching
  if (memory.voice.avgHeadlineWords > 5 && memory.voice.sampleCount >= 3) {
    recs.push({
      type:     'voice',
      priority: 'medium',
      title:    'Headlines trending long',
      detail:   `Your average headline is ${memory.voice.avgHeadlineWords} words. Premium designs typically use 2–4 words for maximum impact.`,
      action:   'Try shorter, bolder headlines in your next design',
      metric:   `Avg ${memory.voice.avgHeadlineWords} words`,
    });
  }

  // Audience consistency
  if (memory.voice.audiencePatterns.length >= 2) {
    const dominant = memory.voice.audiencePatterns[0];
    recs.push({
      type:     'audience',
      priority: 'low',
      title:    `Primary audience: ${dominant}`,
      detail:   `Most of your designs target ${dominant}. Aligning your colour and tone choices specifically for this audience will improve conversion.`,
      metric:   `${memory.voice.audiencePatterns.slice(0, 2).join(', ')}`,
    });
  }

  // Low brand lock adherence
  if (conf.brandLockAdherence < 50 && memory.totalGenerations >= 5) {
    recs.push({
      type:     'consistency',
      priority: 'high',
      title:    'Brand DNA locks not being applied consistently',
      detail:   'Many of your recent designs drift from your brand kit settings. Ensure style locks are enabled and review your Brand DNA.',
      action:   'Check Brand DNA settings',
      metric:   `${conf.brandLockAdherence}% adherence`,
    });
  }

  // Not enough data
  if (memory.totalGenerations < 5) {
    recs.push({
      type:     'strategy',
      priority: 'low',
      title:    'Building brand memory',
      detail:   `Generate ${5 - memory.totalGenerations} more design${memory.totalGenerations === 4 ? '' : 's'} to unlock pattern detection and personalised recommendations.`,
      metric:   `${memory.totalGenerations} / 5 designs`,
    });
  }

  // Creative director: suggest top event types
  if (memory.voice.topEventTypes.length >= 2) {
    recs.push({
      type:     'strategy',
      priority: 'low',
      title:    'Your creative speciality is forming',
      detail:   `You generate the most assets for ${memory.voice.topEventTypes.slice(0, 2).join(' and ')} events. Consider building dedicated brand templates for these.`,
      metric:   `${memory.voice.topEventTypes[0]} is your #1 format`,
    });
  }

  return recs
    .sort((a, b) => {
      const order: Record<RecommendationPriority, number> = { high: 0, medium: 1, low: 2 };
      return order[a.priority] - order[b.priority];
    })
    .slice(0, MAX_RECOMMENDATIONS)
    .map((r, i) => ({
      ...r,
      id:         `rec_${Date.now()}_${i}`,
      createdAt:  now,
      dismissed:  false,
    }));
}

// ── Public learning API ───────────────────────────────────────────

export interface LearnFromGenerationInput {
  userEmail:     string;
  workspaceId?:  string;
  eventType:     string;
  mood:          string;
  visualStyle:   string;
  colorTheme:    string;
  fontStyle:     string;
  headline:      string;
  cta:           string;
  targetAudience: string;
  designType:    string;
  /** DNA confidence from BrandDNAProfile (if available) */
  dnaConfidence?: number;
}

/**
 * Record a generation event and update all brand memory signals.
 * Call this after every successful design generation.
 */
export function learnFromGeneration(input: LearnFromGenerationInput): BrandMemory {
  const existing = loadBrandMemory(input.userEmail, input.workspaceId)
    ?? createBrandMemory(input.userEmail, input.workspaceId);

  // Update colour history
  const colorHistory = updateColorHistory(existing.colorHistory, input.colorTheme, input.eventType);

  // Update typography history
  const typographyHistory = updateTypographyHistory(existing.typographyHistory, input.fontStyle);

  // Build updated content record
  const tempMemory: BrandMemory = { ...existing, colorHistory, typographyHistory };
  const alignmentScore = computeAlignmentScore(tempMemory, input.colorTheme, input.fontStyle);

  const record: ContentRecord = {
    id:             `cr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    eventType:      input.eventType,
    mood:           input.mood,
    visualStyle:    input.visualStyle,
    colorTheme:     input.colorTheme,
    headline:       input.headline,
    cta:            input.cta,
    targetAudience: input.targetAudience,
    designType:     input.designType,
    timestamp:      new Date().toISOString(),
    alignmentScore,
  };

  const contentHistory = [record, ...existing.contentHistory].slice(0, MAX_CONTENT_HISTORY);
  const totalGenerations = existing.totalGenerations + 1;

  // Rebuild voice profile
  const voice = buildVoiceProfile(contentHistory);

  // Compute confidence
  const dnaConfidence = input.dnaConfidence ?? 50;
  const protoMemory: BrandMemory = {
    ...existing,
    colorHistory,
    typographyHistory,
    contentHistory,
    voice,
    totalGenerations,
  };
  const confidence = computeConfidence(protoMemory, dnaConfidence);

  // Rebuild recommendations
  const recommendations = buildRecommendations({ ...protoMemory, confidence });

  const next: BrandMemory = {
    ...protoMemory,
    confidence,
    recommendations,
  };

  return saveBrandMemory(next);
}

/**
 * Dismiss a recommendation by id.
 */
export function dismissRecommendation(email: string, recId: string, workspaceId?: string): BrandMemory | null {
  const memory = loadBrandMemory(email, workspaceId);
  if (!memory) return null;
  const next: BrandMemory = {
    ...memory,
    recommendations: memory.recommendations.map((r) => r.id === recId ? { ...r, dismissed: true } : r),
  };
  return saveBrandMemory(next);
}

/**
 * Force-rebuild recommendations (e.g. after brand kit changes).
 */
export function refreshRecommendations(email: string, workspaceId?: string): BrandMemory | null {
  const memory = loadBrandMemory(email, workspaceId);
  if (!memory) return null;
  const next: BrandMemory = {
    ...memory,
    recommendations: buildRecommendations(memory),
  };
  return saveBrandMemory(next);
}

// ── Utility exports for UI ────────────────────────────────────────

/** Label for a confidence score */
export function confidenceLabel(score: number): string {
  if (score >= 80) return 'Strong';
  if (score >= 60) return 'Building';
  if (score >= 40) return 'Forming';
  if (score >= 20) return 'Early';
  return 'New';
}

/** Colour for a confidence score */
export function confidenceColor(score: number): string {
  if (score >= 80) return '#34d399';
  if (score >= 60) return '#38bdf8';
  if (score >= 40) return '#fbbf24';
  return '#94a3b8';
}

export const RECOMMENDATION_ICONS: Record<RecommendationType, string> = {
  color:       '🎨',
  typography:  'Aa',
  voice:       '💬',
  composition: '⬛',
  strategy:    '✦',
  audience:    '👥',
  consistency: '🔒',
};

export const RECOMMENDATION_PRIORITY_LABELS: Record<RecommendationPriority, string> = {
  high:   'High priority',
  medium: 'Suggested',
  low:    'Insight',
};
