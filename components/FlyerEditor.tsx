'use client';

import { createContext, useCallback, useContext, useState, useRef, useEffect, type CSSProperties, type ElementType, type RefObject } from 'react';
import dynamic from 'next/dynamic';
import { toPng } from 'html-to-image';
import jsPDF from 'jspdf';
import {
  Copy, Download, Link2, Share2, X,
} from 'lucide-react';
import DarkDropdown from './DarkDropdown';
import CanvasToolbar, { type CanvasTextStyle, type CanvasStyleMap, type CanvasElementType } from './CanvasToolbar';
import { type GeneratorContext, MAX_PROJECTS } from '@/lib/projects';
import { getShare, setShareVisibility, shareUrl, upsertShare } from '@/lib/shareStorage';
import { SOCIAL_PLATFORMS } from '@/components/SocialPlatformIcons';
import SharePanelPortal from '@/components/SharePanelPortal';
import { assetsRepository } from '@/lib/repositories/assetsRepository';
import { projectsRepository } from '@/lib/repositories/projectsRepository';

const EditorFeatureSkeleton = () => (
  <div className="lazy-feature-skeleton min-h-32 animate-pulse rounded-2xl border border-white/10 bg-white/[0.025]" role="status" aria-label="Loading editor feature" />
);

const CampaignGenerator = dynamic(() => import('./CampaignGenerator'), { loading: EditorFeatureSkeleton });
const MotionStudio = dynamic(() => import('./MotionStudio'), { loading: EditorFeatureSkeleton });
const CollaborationWorkspace = dynamic(() => import('./CollaborationWorkspace'), { loading: EditorFeatureSkeleton });

function ExportPreviewThumbnail({
  sourceRef,
  refreshKey,
}: {
  sourceRef: RefObject<HTMLDivElement | null>;
  refreshKey: string;
}) {
  const [thumbnail, setThumbnail] = useState('');
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    let secondFrame = 0;
    const firstFrame = window.requestAnimationFrame(() => {
      setStatus('loading');
      secondFrame = window.requestAnimationFrame(() => {
        const source = sourceRef.current;
        if (!source) {
          setStatus('error');
          return;
        }

        void toPng(source, {
          cacheBust: true,
          pixelRatio: 0.6,
          backgroundColor: '#ffffff',
          filter: (node) => !(node instanceof HTMLImageElement && !node.getAttribute('src')),
        }).then((dataUrl) => {
          if (!cancelled) setThumbnail(dataUrl);
        }).catch((error) => {
          console.warn('Export preview thumbnail capture failed', error);
          if (!cancelled) setStatus('error');
        });
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
    };
  }, [refreshKey, sourceRef]);

  return (
    <div className="export-preview-thumbnail" data-export-preview-state={status}>
      {status !== 'error' && thumbnail && (
        <img
          src={thumbnail}
          alt="Export preview thumbnail"
          onLoad={() => setStatus('ready')}
          onError={() => setStatus('error')}
        />
      )}
      {status === 'loading' && <div className="export-preview-skeleton" aria-label="Loading export preview" role="status" />}
      {status === 'error' && <p>Preview unavailable</p>}
    </div>
  );
}

interface FlyerData {
  header: string;
  headline: string;
  details: string;
  cta: string;
  imagePrompt?: string;
  sourcePrompt?: string;
  imageUrl?: string;
  generatedImage?: string;
  finalImageSrc?: string;
  importedImageUrl?: string;
  supportImageUrl?: string;
  importImageFit?: ImageFitMode;
}

export interface BrandKit {
  id?: string;
  workspaceId?: string;
  businessName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontStyle: string;
  logoUrl?: string;
  tagline?: string;
  tone?: string;
  visualStyle?: string;
  industry?: string;
}

export type ProfessionalProfiles = {
  linkedIn?: string;
  instagram?: string;
  tiktok?: string;
  facebook?: string;
  x?: string;
  pinterest?: string;
  substack?: string;
  website?: string;
  whatsapp?: string;
};

type LayoutTarget = 'logo' | 'headline' | 'details' | 'cta' | 'image' | 'supportImage';
type LayerTarget = LayoutTarget | 'shape';
type RegenerationTarget = 'headline' | 'details' | 'cta' | 'image' | 'all';

type LayoutItem = {
  x: number;
  y: number;
  size?: number;
  width?: number;
  height?: number;
};

type LayoutState = Record<LayoutTarget, LayoutItem>;
type LayerState = Record<LayerTarget, { locked: boolean; visible: boolean; aboveText?: boolean; zIndex: number }>;

export type FlyerTemplate = 'default' | 'luxury' | 'nightclub' | 'restaurant' | 'corporate' | 'street';

export type ExportFormat = 'instagram-portrait' | 'instagram-square' | 'story-reel' | 'a4-poster';

interface ExportFormatConfig {
  name: string;
  width: number;
  height: number;
  previewWidth: number;
  previewHeight: number;
}

type FlyerTypographyVars = CSSProperties & {
  '--flyer-header-size': string;
  '--flyer-headline-size': string;
  '--flyer-detail-size': string;
  '--flyer-cta-size': string;
  '--flyer-cta-leading': string;
  '--flyer-cta-max-width': string;
  '--flyer-content-x': string;
  '--flyer-content-top': string;
  '--flyer-content-bottom': string;
  '--flyer-stack-gap': string;
  '--flyer-cta-gap': string;
  '--flyer-cta-x': string;
  '--flyer-cta-y': string;
  '--flyer-cta-safe-width': string;
  '--flyer-headline-leading': string;
  '--flyer-detail-leading': string;
  '--flyer-headline-lines': string;
  '--flyer-detail-lines': string;
  '--flyer-radius': string;
};

type FlyerTextFitContent = Pick<FlyerData, 'headline' | 'details' | 'cta'>;

type FlyerTypographyScale = {
  header: number;
  headline: number;
  detail: number;
  cta: number;
  contentX: number;
  contentTop: number;
  contentBottom: number;
  stackGap: number;
  ctaGap: number;
  ctaX: number;
  ctaY: number;
  headlineLeading: string;
  detailLeading: string;
};

type EditorPreferences = {
  headlineScale: number;
  detailScale: number;
  ctaScale: number;
  ctaWidthPercent: number;
  contentPaddingScale: number;
  stackGapScale: number;
  ctaGapScale: number;
  cornerRadius: number;
  imageHeightScale: number;
  canvasStyles?: CanvasStyleMap;
};

type EditorSnapshot = {
  data: FlyerData;
  brandKit: BrandKit;
  layout: LayoutState;
  layers: LayerState;
  template: FlyerTemplate;
  exportFormat: ExportFormat;
  preferences: EditorPreferences;
};

type HistoryState = {
  past: EditorSnapshot[];
  present: EditorSnapshot;
  future: EditorSnapshot[];
};

type LayoutSetter = (updater: (previousLayout: LayoutState) => LayoutState) => void;

export type SavedProject = {
  id: string;
  name: string;
  userEmail: string;
  snapshot: EditorSnapshot;
  generatorContext?: GeneratorContext;
  source?: 'AI-generated' | 'manual' | 'edited';
  createdAt: string;
  updatedAt: string;
};

type ImageFitMode = 'cover' | 'contain' | 'stretch';
type EnhancementAction = 'improve-text' | 'headline' | 'cta' | 'background' | 'variations';
type EditorWorkspaceTab = 'design' | 'motion' | 'collaboration';

type EnhancementSuggestion = {
  id: string;
  action: EnhancementAction;
  title: string;
  headline?: string;
  details?: string;
  cta?: string;
  imagePrompt?: string;
  imageUrl?: string;
  variations?: Array<Pick<FlyerData, 'headline' | 'details' | 'cta'>>;
};

type ApiErrorResponse = {
  error?: string;
  code?: string;
  serverConfigurationIssue?: boolean;
};

const GENERATION_TEMPORARILY_UNAVAILABLE = 'Generation is temporarily unavailable. Please try again shortly.';
const SERVER_CONFIG_TOAST = GENERATION_TEMPORARILY_UNAVAILABLE;

const EXPORT_FORMATS: Record<ExportFormat, ExportFormatConfig> = {
  'instagram-portrait': {
    name: 'Instagram Portrait',
    width: 1080,
    height: 1350,
    previewWidth: 360,
    previewHeight: 450,
  },
  'instagram-square': {
    name: 'Instagram Square',
    width: 1080,
    height: 1080,
    previewWidth: 360,
    previewHeight: 360,
  },
  'story-reel': {
    name: 'Story/Reel',
    width: 1080,
    height: 1920,
    previewWidth: 240,
    previewHeight: 427,
  },
  'a4-poster': {
    name: 'A4 Poster',
    width: 595, // A4 width in pixels at 72 DPI
    height: 842, // A4 height in pixels at 72 DPI
    previewWidth: 248,
    previewHeight: 351,
  },
};

const EXPORT_SAFE_BACKGROUND = '#f8fafc';

const FONT_STYLES: Record<string, string> = {
  modern: 'var(--font-geist-sans), Inter, Arial, Helvetica, sans-serif',
  classic: 'Georgia, "Times New Roman", serif',
  bold: 'Impact, Haettenschweiler, "Arial Black", sans-serif',
  elegant: '"Playfair Display", Georgia, serif',
  playful: '"Trebuchet MS", "Comic Sans MS", cursive',
};

const DEFAULT_BRAND_KIT: BrandKit = {
  businessName: '',
  primaryColor: '#0ea5e9',
  secondaryColor: '#6366f1',
  accentColor: '#8b5cf6',
  fontStyle: 'modern',
  logoUrl: undefined,
};

const SNAP_GRID = 8;
const MIN_LOGO_SIZE = 36;
const MAX_LOGO_SIZE = 128;
const MIN_IMAGE_LAYER_SIZE = 80;
const MAX_IMAGE_LAYER_SIZE = 2200;
const DRAG_SAFE_PADDING = 16;
const SECTION_SAFE_GAP = 16;
const ORDERED_TEXT_TARGETS: LayoutTarget[] = ['headline', 'details', 'cta'];
const MAX_HISTORY = 60;
const PROJECTS_STORAGE_KEY = 'autodesign-studio-projects'; // legacy key — kept for migration
const MAX_LOGO_FILE_SIZE = 2 * 1024 * 1024;
const MAX_DESIGN_IMAGE_FILE_SIZE = 8 * 1024 * 1024;

// Content Safety Constraints
const CONTENT_LIMITS = {
  header: { maxChars: 80, recommendedChars: 60, label: 'Header' },
  headline: { maxChars: 150, recommendedChars: 80, maxWords: 5, recommendedWords: 3, label: 'Headline' },
  details: { maxChars: 500, recommendedChars: 240, maxLines: 2, label: 'Details' },
  cta: { maxChars: 60, recommendedChars: 35, maxWords: 3, recommendedWords: 2, label: 'CTA' },
};

type ContentWarning = {
  field: keyof typeof CONTENT_LIMITS;
  level: 'warning' | 'critical';
  message: string;
};

const getContentWarnings = (data: FlyerData): ContentWarning[] => {
  const warnings: ContentWarning[] = [];

  // Headline warnings
  const headlineLength = data.headline.length;
  const headlineWords = data.headline.trim().split(/\s+/).filter(Boolean).length;
  if (headlineLength > CONTENT_LIMITS.headline.maxChars) {
    warnings.push({
      field: 'headline',
      level: 'critical',
      message: `Headline exceeds max ${CONTENT_LIMITS.headline.maxChars} characters (${headlineLength})`,
    });
  } else if (headlineLength > CONTENT_LIMITS.headline.recommendedChars) {
    warnings.push({
      field: 'headline',
      level: 'warning',
      message: `Headline is ${headlineLength} chars (ideal: ${CONTENT_LIMITS.headline.recommendedChars})`,
    });
  }
  if (headlineWords > CONTENT_LIMITS.headline.maxWords) {
    warnings.push({
      field: 'headline',
      level: 'critical',
      message: `Headline has ${headlineWords} words (max: ${CONTENT_LIMITS.headline.maxWords})`,
    });
  } else if (headlineWords > CONTENT_LIMITS.headline.recommendedWords) {
    warnings.push({
      field: 'headline',
      level: 'warning',
      message: `Headline has ${headlineWords} words (ideal: ${CONTENT_LIMITS.headline.recommendedWords}–${CONTENT_LIMITS.headline.maxWords})`,
    });
  }

  // CTA warnings
  const ctaLength = data.cta.length;
  const ctaWords = data.cta.trim().split(/\s+/).filter(Boolean).length;
  if (ctaLength > CONTENT_LIMITS.cta.maxChars) {
    warnings.push({
      field: 'cta',
      level: 'critical',
      message: `CTA exceeds max ${CONTENT_LIMITS.cta.maxChars} characters (${ctaLength})`,
    });
  } else if (ctaLength > CONTENT_LIMITS.cta.recommendedChars) {
    warnings.push({
      field: 'cta',
      level: 'warning',
      message: `CTA is ${ctaLength} chars (ideal: ${CONTENT_LIMITS.cta.recommendedChars})`,
    });
  }
  if (ctaWords > CONTENT_LIMITS.cta.maxWords) {
    warnings.push({
      field: 'cta',
      level: 'critical',
      message: `CTA has ${ctaWords} words (max: ${CONTENT_LIMITS.cta.maxWords})`,
    });
  } else if (ctaWords > CONTENT_LIMITS.cta.recommendedWords) {
    warnings.push({
      field: 'cta',
      level: 'warning',
      message: `CTA has ${ctaWords} words (ideal: ${CONTENT_LIMITS.cta.recommendedWords}–${CONTENT_LIMITS.cta.maxWords})`,
    });
  }

  // Details warnings
  const detailsLength = data.details.length;
  if (detailsLength > CONTENT_LIMITS.details.maxChars) {
    warnings.push({
      field: 'details',
      level: 'critical',
      message: `Details exceed max ${CONTENT_LIMITS.details.maxChars} characters (${detailsLength})`,
    });
  } else if (detailsLength > CONTENT_LIMITS.details.recommendedChars) {
    warnings.push({
      field: 'details',
      level: 'warning',
      message: `Details are ${detailsLength} chars (aim for ≤${CONTENT_LIMITS.details.recommendedChars})`,
    });
  }

  // Header warnings
  const headerLength = data.header.length;
  if (headerLength > CONTENT_LIMITS.header.maxChars) {
    warnings.push({
      field: 'header',
      level: 'critical',
      message: `Header exceeds max ${CONTENT_LIMITS.header.maxChars} characters (${headerLength})`,
    });
  }

  return warnings;
};
const SAFE_LOGO_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const SAFE_DESIGN_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const FONT_STYLE_OPTIONS = [
  { value: 'modern', label: 'Modern' },
  { value: 'classic', label: 'Classic' },
  { value: 'bold', label: 'Bold' },
  { value: 'elegant', label: 'Elegant' },
  { value: 'playful', label: 'Playful' },
];
const IMAGE_FIT_OPTIONS: Array<{ value: ImageFitMode; label: string }> = [
  { value: 'cover', label: 'Cover' },
  { value: 'contain', label: 'Contain' },
  { value: 'stretch', label: 'Stretch' },
];
const FIELD_PLACEHOLDERS = {
  header: 'Company name or header',
  headline: 'Main headline',
  details: 'Detailed description',
  cta: 'Button text',
} as const;
const LEGACY_HELPER_VALUES = new Set([
  'Your Company',
  'Amazing Headline Here',
  'Add your detailed description here. This is where you can explain your offer, event, or product in more detail.',
  'Call to action',
  'Add a headline',
  'Add details, offers, dates, or context here.',
  'Add CTA',
]);
const EXPORT_FORMAT_OPTIONS = Object.entries(EXPORT_FORMATS).map(([value, format]) => ({
  value,
  label: `${format.name} (${format.width}x${format.height})`,
}));
const LAYER_CONTROLS: Array<{ layer: LayerTarget; label: string }> = [
  { layer: 'image', label: 'Imported Image' },
  { layer: 'supportImage', label: 'Added Picture' },
  { layer: 'logo', label: 'Logo' },
  { layer: 'shape', label: 'Shapes' },
  { layer: 'headline', label: 'Headline' },
  { layer: 'details', label: 'Details' },
  { layer: 'cta', label: 'CTA' },
];
const REGENERATION_CONTROLS: Array<{ section: RegenerationTarget; label: string }> = [
  { section: 'headline', label: 'Rewrite Headline' },
  { section: 'details', label: 'Improve Details' },
  { section: 'cta', label: 'Refresh CTA' },
  { section: 'image', label: 'Remake Image' },
];
const ENHANCEMENT_CONTROLS: Array<{ action: EnhancementAction; label: string }> = [
  { action: 'improve-text', label: 'Improve Text' },
  { action: 'headline', label: 'Suggest Better Headline' },
  { action: 'cta', label: 'Suggest CTA' },
  { action: 'background', label: 'Generate Matching Background' },
  { action: 'variations', label: 'Create Design Variations' },
];

const DEFAULT_LAYOUT: LayoutState = {
  logo: { x: 0, y: 0, size: 56 },
  headline: { x: 0, y: 0 },
  details: { x: 0, y: 0 },
  cta: { x: 0, y: 0 },
  image: { x: 0, y: 0, width: 100, height: 100 },
  supportImage: { x: 24, y: 24, size: 180 },
};

const DEFAULT_EDITOR_PREFERENCES: EditorPreferences = {
  headlineScale: 1,
  detailScale: 1,
  ctaScale: 1,
  ctaWidthPercent: 100,
  contentPaddingScale: 1,
  stackGapScale: 1,
  ctaGapScale: 1,
  cornerRadius: 24,
  imageHeightScale: 1,
};

const TYPOGRAPHY_VAR_NAMES = [
  '--flyer-header-size',
  '--flyer-headline-size',
  '--flyer-detail-size',
  '--flyer-cta-size',
  '--flyer-content-x',
  '--flyer-content-top',
  '--flyer-content-bottom',
  '--flyer-stack-gap',
  '--flyer-cta-gap',
  '--flyer-cta-x',
  '--flyer-cta-y',
  '--flyer-cta-safe-width',
  '--flyer-cta-leading',
  '--flyer-cta-max-width',
  '--flyer-headline-leading',
  '--flyer-detail-leading',
  '--flyer-headline-lines',
  '--flyer-detail-lines',
  '--flyer-radius',
] as const;

const TYPOGRAPHY_SCALE_BY_FORMAT: Record<ExportFormat, FlyerTypographyScale> = {
  'instagram-portrait': {
    header: 0.031,
    headline: 0.099,
    detail: 0.052,
    cta: 0.064,
    contentX: 0.072,
    contentTop: 0.074,
    contentBottom: 0.058,
    stackGap: 0.047,
    ctaGap: 0.055,
    ctaX: 0.06,
    ctaY: 0.034,
    headlineLeading: '0.92',
    detailLeading: '1.58',
  },
  'instagram-square': {
    header: 0.029,
    headline: 0.089,
    detail: 0.052,
    cta: 0.064,
    contentX: 0.064,
    contentTop: 0.06,
    contentBottom: 0.052,
    stackGap: 0.041,
    ctaGap: 0.047,
    ctaX: 0.056,
    ctaY: 0.031,
    headlineLeading: '0.93',
    detailLeading: '1.55',
  },
  'story-reel': {
    header: 0.032,
    headline: 0.102,
    detail: 0.055,
    cta: 0.068,
    contentX: 0.07,
    contentTop: 0.086,
    contentBottom: 0.072,
    stackGap: 0.056,
    ctaGap: 0.064,
    ctaX: 0.062,
    ctaY: 0.038,
    headlineLeading: '0.9',
    detailLeading: '1.62',
  },
  'a4-poster': {
    header: 0.033,
    headline: 0.104,
    detail: 0.058,
    cta: 0.07,
    contentX: 0.074,
    contentTop: 0.078,
    contentBottom: 0.062,
    stackGap: 0.048,
    ctaGap: 0.056,
    ctaX: 0.064,
    ctaY: 0.036,
    headlineLeading: '0.92',
    detailLeading: '1.58',
  },
};

const IMAGE_HERO_RATIO_BY_FORMAT: Record<ExportFormat, number> = {
  'instagram-portrait': 0.38,
  'instagram-square': 0.36,
  'story-reel': 0.4,
  'a4-poster': 0.34,
};

const IMAGE_PLACEHOLDER_RATIO_BY_FORMAT: Record<ExportFormat, number> = {
  'instagram-portrait': 0.3,
  'instagram-square': 0.28,
  'story-reel': 0.3,
  'a4-poster': 0.28,
};

const TEXT_FIT_CLASS = 'min-w-0 max-w-full whitespace-normal break-normal [overflow-wrap:normal] hyphens-manual';

const useFlyerTextSafety = (rootRef: RefObject<HTMLDivElement | null>, refreshKey: string) => {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const headline = root.querySelector<HTMLElement>('[data-drag-id="headline"] :is(h2, input)');
    const details = root.querySelector<HTMLElement>('[data-drag-id="details"] :is(p, textarea)');
    const cta = root.querySelector<HTMLElement>('[data-drag-id="cta"] :is(button, input)');
    const stack = root.querySelector<HTMLElement>('.flyer-text-stack');
    if (!headline || !details || !cta || !stack) return;

    const lineCount = (node: HTMLElement) => {
      const computed = window.getComputedStyle(node);
      const lineHeight = Number.parseFloat(computed.lineHeight) || Number.parseFloat(computed.fontSize);
      return Math.ceil(node.scrollHeight / Math.max(lineHeight, 1));
    };
    const fits = () => (
      lineCount(headline) <= 2
      && lineCount(details) <= 3
      && cta.scrollWidth <= cta.clientWidth + 1
      && stack.scrollHeight <= stack.clientHeight + 1
      && root.scrollHeight <= root.clientHeight + 1
    );

    let scale = 1;
    root.style.setProperty('--flyer-runtime-text-scale', '1');
    while (!fits() && scale > 0.12) {
      scale = Math.max(0.12, scale - 0.03);
      root.style.setProperty('--flyer-runtime-text-scale', scale.toFixed(2));
    }
    root.dataset.textSafe = fits() ? 'true' : 'minimum';
  }, [refreshKey, rootRef]);
};

const toPx = (value: number) => `${Math.round(value)}px`;

const scaleDimension = (width: number, ratio: number, previewMin: number, exportMin: number, max: number) => {
  const minimum = width >= 500 ? exportMin : previewMin;
  return clamp(width * ratio, minimum, max);
};

const getTextFitMetrics = (content?: Partial<FlyerTextFitContent>) => {
  const headline = normalizeEditableText(content?.headline).replace(/\s+/g, ' ');
  const details = normalizeEditableText(content?.details).replace(/\s+/g, ' ');
  const cta = normalizeEditableText(content?.cta).replace(/\s+/g, ' ');
  const longestHeadlineWord = headline.split(/\s+/).reduce((longest, word) => Math.max(longest, word.length), 0);
  const headlinePressure = Math.max(
    clamp((headline.length - 38) / 78, 0, 1),
    clamp((longestHeadlineWord - 14) / 16, 0, 1),
  );
  const detailPressure = clamp((details.length - 145) / 300, 0, 1);
  const totalPressure = clamp((headline.length + details.length + cta.length - 220) / 360, 0, 1);
  const ctaPressure = clamp((cta.length - 18) / 28, 0, 1);
  const fitPressure = Math.max(headlinePressure, detailPressure, totalPressure);
  const ctaLeading = clamp(1.05 + ctaPressure * 0.2 + totalPressure * 0.05, 1.05, 1.3);
  const ctaMaxWidthFactor = clamp(0.48 - ctaPressure * 0.08 - totalPressure * 0.04, 0.32, 0.58);

  return {
    headlineFactor: clamp(1 - headlinePressure * 0.28 - totalPressure * 0.08, 0.64, 1),
    detailFactor: clamp(1 - detailPressure * 0.18 - totalPressure * 0.06, 0.76, 1),
    ctaFactor: clamp(1 - ctaPressure * 0.15 - totalPressure * 0.05, 0.7, 1),
    paddingFactor: clamp(1 - fitPressure * 0.22, 0.74, 1),
    gapFactor: clamp(1 - fitPressure * 0.34, 0.6, 1),
    headlineLeadingBoost: headlinePressure * 0.08,
    detailLeadingReduction: detailPressure * 0.18 + totalPressure * 0.04,
    ctaLeading,
    ctaMaxWidthFactor,
    contentPressure: fitPressure,
  };
};

const getImageSectionHeight = (
  formatKey: ExportFormat,
  hasImageSource: boolean,
  isExport = false,
  content?: Partial<FlyerTextFitContent>,
  preferences: EditorPreferences = DEFAULT_EDITOR_PREFERENCES,
) => {
  const format = EXPORT_FORMATS[formatKey];
  const fit = getTextFitMetrics(content);
  const baseRatio = hasImageSource ? IMAGE_HERO_RATIO_BY_FORMAT[formatKey] : IMAGE_PLACEHOLDER_RATIO_BY_FORMAT[formatKey];
  const adaptiveRatio = hasImageSource
    ? clamp(baseRatio - fit.contentPressure * 0.08, 0.28, 0.4)
    : clamp(baseRatio - fit.contentPressure * 0.04, 0.24, 0.32);
  const height = (isExport ? format.height : format.previewHeight) * adaptiveRatio * preferences.imageHeightScale;
  return toPx(height);
};

const getFlyerTypographyVars = (
  format: ExportFormat,
  width: number,
  isExport = false,
  content?: Partial<FlyerTextFitContent>,
  preferences: EditorPreferences = DEFAULT_EDITOR_PREFERENCES,
): FlyerTypographyVars => {
  const scale = TYPOGRAPHY_SCALE_BY_FORMAT[format];
  const fit = getTextFitMetrics(content);
  const ctaText = normalizeEditableText(content?.cta).replace(/\s+/g, ' ').trim();
  const ctaLength = Math.max(ctaText.length, 1);
  const detailExportMin = format === 'a4-poster' ? 34 : 42;
  const ctaExportMin = format === 'a4-poster' ? 42 : 52;
  const headlineExportMin = format === 'a4-poster' ? 58 : 68;
  const headlineVisualScale = 0.88;
  const headlineBase = scaleDimension(width, scale.headline, 34, headlineExportMin, 132) * headlineVisualScale * preferences.headlineScale;
  const detailBase = scaleDimension(width, scale.detail, 20, detailExportMin, 62) * preferences.detailScale;
  const ctaBase = scaleDimension(width, scale.cta, 24, ctaExportMin, 72) * preferences.ctaScale;
  const headlineMin = width >= 500 ? headlineExportMin * 0.68 : 22;
  const detailMin = width >= 500 ? detailExportMin * 0.78 : 16;
  const ctaMin = width >= 500 ? ctaExportMin * 0.62 : 13;
  const contentX = scaleDimension(width, scale.contentX * fit.paddingFactor, 16, 34, 96) * preferences.contentPaddingScale;
  const ctaAvailableWidth = Math.max(120, width - contentX * 2);
  const ctaBasePaddingX = scaleDimension(width, scale.ctaX, 18, 36, 82);
  const ctaPressure = clamp((ctaLength - 18) / 28, 0, 1);
  const ctaPaddingX = clamp(ctaBasePaddingX * (1 - ctaPressure * 0.42), width >= 500 ? 28 : 14, ctaBasePaddingX);
  const ctaPreferredSize = clamp(ctaBase * fit.ctaFactor, ctaMin, 72);
  const ctaMaxSizeForSingleLine = (ctaAvailableWidth - ctaPaddingX * 2) / (ctaLength * 0.62);
  const ctaSize = clamp(Math.min(ctaPreferredSize, ctaMaxSizeForSingleLine), ctaMin, 72);
  const ctaSafeWidth = clamp(ctaAvailableWidth * (preferences.ctaWidthPercent / 100), 120, width);
  const headlineLeading = clamp(Number.parseFloat(scale.headlineLeading) - 0.03 + fit.headlineLeadingBoost * 0.75, 0.86, 0.99);
  const detailLeading = clamp(Number.parseFloat(scale.detailLeading) - fit.detailLeadingReduction, 1.32, Number.parseFloat(scale.detailLeading));
  const controlRadius = clamp(preferences.cornerRadius, 8, 64);

  return {
    '--flyer-header-size': toPx(scaleDimension(width, scale.header, 12, 20, 48)),
    '--flyer-headline-size': toPx(clamp(headlineBase * fit.headlineFactor, headlineMin, 132)),
    '--flyer-detail-size': toPx(clamp(detailBase * fit.detailFactor, detailMin, 62)),
    '--flyer-cta-size': toPx(ctaSize),
    '--flyer-cta-leading': fit.ctaLeading.toFixed(2),
    '--flyer-cta-max-width': toPx(ctaSafeWidth),
    '--flyer-content-x': toPx(contentX),
    '--flyer-content-top': toPx(scaleDimension(width, scale.contentTop * fit.paddingFactor, 16, 34, 112) * preferences.contentPaddingScale),
    '--flyer-content-bottom': toPx(scaleDimension(width, scale.contentBottom * fit.paddingFactor, 14, 30, 88) * preferences.contentPaddingScale),
    '--flyer-stack-gap': toPx(scaleDimension(width, scale.stackGap * fit.gapFactor, 10, 20, 72) * preferences.stackGapScale),
    '--flyer-cta-gap': toPx(scaleDimension(width, scale.ctaGap * fit.gapFactor, 12, 22, 82) * preferences.ctaGapScale),
    '--flyer-cta-x': toPx(ctaPaddingX),
    '--flyer-cta-y': toPx(scaleDimension(width, scale.ctaY * fit.paddingFactor * 0.72, 10, isExport ? 18 : 12, 42)),
    '--flyer-cta-safe-width': toPx(ctaSafeWidth),
    '--flyer-headline-leading': headlineLeading.toFixed(2),
    '--flyer-detail-leading': detailLeading.toFixed(2),
    '--flyer-headline-lines': '2',
    '--flyer-detail-lines': '3',
    '--flyer-radius': toPx(controlRadius),
  };
};

const applyFlyerTypographyVars = (element: HTMLElement, vars: FlyerTypographyVars) => {
  TYPOGRAPHY_VAR_NAMES.forEach((name) => {
    element.style.setProperty(name, String(vars[name]));
  });
};

const captureFlyerTypographyVars = (element: HTMLElement) => (
  TYPOGRAPHY_VAR_NAMES.reduce<Record<string, string>>((values, name) => {
    values[name] = element.style.getPropertyValue(name);
    return values;
  }, {})
);
const restoreFlyerTypographyVars = (element: HTMLElement, values: Record<string, string>) => {
  TYPOGRAPHY_VAR_NAMES.forEach((name) => {
    if (values[name]) {
      element.style.setProperty(name, values[name]);
    } else {
      element.style.removeProperty(name);
    }
  });
};

const normalizeEditableText = (value?: string) => {
  if (!value) return '';
  return LEGACY_HELPER_VALUES.has(value) ? '' : value;
};
const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';
const getGeneratedImageSource = (data: Partial<FlyerData>) => {
  const source = data.finalImageSrc || data.imageUrl || data.generatedImage || '';
  return source.startsWith(PNG_DATA_URL_PREFIX) ? '' : source;
};

const hashString = (value: string) => {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = Math.imul(31, hash) + value.charCodeAt(index) | 0;
  }
  return hash.toString(36);
};

const getImageSourceKey = (value?: string) => {
  if (!value) return '';
  return `${typeof value}:${value.length}:${value.startsWith(PNG_DATA_URL_PREFIX) ? 'png-data-url' : 'other'}:${hashString(value)}`;
};

const DEFAULT_LAYERS: LayerState = {
  image: { locked: false, visible: true, aboveText: false, zIndex: 10 },
  supportImage: { locked: false, visible: true, aboveText: true, zIndex: 20 },
  shape: { locked: false, visible: true, zIndex: 25 },
  headline: { locked: false, visible: true, zIndex: 30 },
  details: { locked: false, visible: true, zIndex: 31 },
  cta: { locked: false, visible: true, zIndex: 32 },
  logo: { locked: false, visible: true, zIndex: 40 },
};

const LayerSettingsContext = createContext<LayerState>(DEFAULT_LAYERS);

const getInitialDataKey = (initialData?: Partial<FlyerData>) => {
  if (!initialData) return 'manual';
  return JSON.stringify({
    header: initialData.header ?? '',
    headline: initialData.headline ?? '',
    details: initialData.details ?? '',
    cta: initialData.cta ?? '',
    imagePrompt: initialData.imagePrompt ?? '',
    sourcePrompt: initialData.sourcePrompt ?? '',
    finalImageSrc: getImageSourceKey(initialData.finalImageSrc),
    imageUrl: getImageSourceKey(initialData.imageUrl),
    generatedImage: getImageSourceKey(initialData.generatedImage),
    importedImageUrl: initialData.importedImageUrl ?? '',
    supportImageUrl: initialData.supportImageUrl ?? '',
    importImageFit: initialData.importImageFit ?? 'cover',
  });
};

const cloneSnapshot = (snapshot: EditorSnapshot): EditorSnapshot => ({
  data: { ...snapshot.data },
  brandKit: { ...snapshot.brandKit },
  layout: {
    logo: { ...snapshot.layout.logo },
    headline: { ...snapshot.layout.headline },
    details: { ...snapshot.layout.details },
    cta: { ...snapshot.layout.cta },
    image: { ...snapshot.layout.image },
    supportImage: { ...snapshot.layout.supportImage },
  },
  layers: {
    logo: { ...snapshot.layers.logo },
    headline: { ...snapshot.layers.headline },
    details: { ...snapshot.layers.details },
    cta: { ...snapshot.layers.cta },
    image: { ...snapshot.layers.image },
    supportImage: { ...snapshot.layers.supportImage },
    shape: { ...snapshot.layers.shape },
  },
  template: snapshot.template,
  exportFormat: snapshot.exportFormat,
  preferences: { ...snapshot.preferences },
});

const normalizeSnapshot = (snapshot: EditorSnapshot): EditorSnapshot => ({
  data: {
    header: normalizeEditableText(snapshot.data?.header),
    headline: normalizeEditableText(snapshot.data?.headline),
    details: normalizeEditableText(snapshot.data?.details),
    cta: normalizeEditableText(snapshot.data?.cta),
    imagePrompt: snapshot.data?.imagePrompt,
    sourcePrompt: snapshot.data?.sourcePrompt,
    finalImageSrc: snapshot.data?.finalImageSrc || snapshot.data?.imageUrl || snapshot.data?.generatedImage,
    imageUrl: snapshot.data?.finalImageSrc || snapshot.data?.imageUrl || snapshot.data?.generatedImage,
    generatedImage: snapshot.data?.finalImageSrc || snapshot.data?.generatedImage || snapshot.data?.imageUrl,
    importedImageUrl: snapshot.data?.importedImageUrl,
    supportImageUrl: snapshot.data?.supportImageUrl,
    importImageFit: snapshot.data?.importImageFit || 'cover',
  },
  brandKit: { ...DEFAULT_BRAND_KIT, ...(snapshot.brandKit || {}) },
  layout: {
    logo: { ...DEFAULT_LAYOUT.logo, ...(snapshot.layout?.logo || {}) },
    headline: { ...DEFAULT_LAYOUT.headline, ...(snapshot.layout?.headline || {}) },
    details: { ...DEFAULT_LAYOUT.details, ...(snapshot.layout?.details || {}) },
    cta: { ...DEFAULT_LAYOUT.cta, ...(snapshot.layout?.cta || {}) },
    image: { ...DEFAULT_LAYOUT.image, ...(snapshot.layout?.image || {}) },
    supportImage: { ...DEFAULT_LAYOUT.supportImage, ...(snapshot.layout?.supportImage || {}) },
  },
  layers: {
    logo: { ...DEFAULT_LAYERS.logo, ...(snapshot.layers?.logo || {}) },
    headline: { ...DEFAULT_LAYERS.headline, ...(snapshot.layers?.headline || {}) },
    details: { ...DEFAULT_LAYERS.details, ...(snapshot.layers?.details || {}) },
    cta: { ...DEFAULT_LAYERS.cta, ...(snapshot.layers?.cta || {}) },
    image: { ...DEFAULT_LAYERS.image, ...(snapshot.layers?.image || {}) },
    supportImage: { ...DEFAULT_LAYERS.supportImage, ...(snapshot.layers?.supportImage || {}) },
    shape: { ...DEFAULT_LAYERS.shape, ...(snapshot.layers?.shape || {}) },
  },
  template: snapshot.template || 'default',
  exportFormat: snapshot.exportFormat || 'instagram-portrait',
  preferences: { ...DEFAULT_EDITOR_PREFERENCES, ...(snapshot.preferences || {}) },
});

const createProjectId = () => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `project-${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

const snapToGrid = (value: number) => Math.round(value / SNAP_GRID) * SNAP_GRID;
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const isTextTarget = (id: LayoutTarget) => ORDERED_TEXT_TARGETS.includes(id);
const focusWithoutScroll = (element: HTMLInputElement | HTMLTextAreaElement | null) => {
  element?.focus({ preventScroll: true });
};
const isServerConfigurationIssue = (data: unknown) => Boolean(
  data
  && typeof data === 'object'
  && (
    (data as ApiErrorResponse).serverConfigurationIssue
    || (data as ApiErrorResponse).code === 'OPENAI_API_KEY_MISSING'
    || (data as ApiErrorResponse).code === 'OPENAI_INVALID_API_KEY'
  ),
);
const getProjectSource = (snapshot: EditorSnapshot, explicitSource?: SavedProject['source']) => {
  if (explicitSource) return explicitSource;
  if (snapshot.data.importedImageUrl) return 'edited';
  return snapshot.data.sourcePrompt ? 'AI-generated' : 'manual';
};

const formatSavedProjectDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return '';
  }
};

function DraggableControl({
  id,
  layout,
  setLayout,
  onLayoutCommit,
  flyerRef,
  children,
  className = '',
  resizable = false,
}: {
  id: LayoutTarget;
  layout: LayoutState;
  setLayout: LayoutSetter;
  onLayoutCommit: (previousLayout: LayoutState, nextLayout: LayoutState) => void;
  flyerRef: RefObject<HTMLDivElement | null>;
  children: React.ReactNode;
  className?: string;
  resizable?: boolean;
}) {
  const itemRef = useRef<HTMLDivElement>(null);
  const layerSettings = useContext(LayerSettingsContext);
  const layer = layerSettings[id];
  const itemLayout = layout[id];

  if (!layer.visible) return null;

  const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (layer.locked) return;
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, select, [data-resize-handle], [data-layer-action]')) return;

    event.preventDefault();
    const item = itemRef.current;
    const flyer = flyerRef.current;
    if (!item || !flyer) return;

    const itemRect = item.getBoundingClientRect();
    const boundary = item.closest<HTMLElement>('[data-drag-boundary]') ?? flyer;
    const boundaryRect = boundary.getBoundingClientRect();
    const startX = itemLayout.x;
    const startY = itemLayout.y;
    const previousLayout = layout;
    let nextLayout = layout;
    const pointerX = event.clientX;
    const pointerY = event.clientY;
    const minX = startX - (itemRect.left - boundaryRect.left) + DRAG_SAFE_PADDING;
    const maxX = startX + (boundaryRect.right - itemRect.right) - DRAG_SAFE_PADDING;
    let minY = startY - (itemRect.top - boundaryRect.top) + DRAG_SAFE_PADDING;
    let maxY = startY + (boundaryRect.bottom - itemRect.bottom) - DRAG_SAFE_PADDING;

    if (isTextTarget(id)) {
      const index = ORDERED_TEXT_TARGETS.indexOf(id);
      const previousId = ORDERED_TEXT_TARGETS[index - 1];
      const nextId = ORDERED_TEXT_TARGETS[index + 1];
      const previous = previousId ? boundary.querySelector<HTMLElement>(`[data-drag-id="${previousId}"]`) : null;
      const next = nextId ? boundary.querySelector<HTMLElement>(`[data-drag-id="${nextId}"]`) : null;

      if (previous) {
        const previousRect = previous.getBoundingClientRect();
        minY = Math.max(minY, startY + previousRect.bottom + SECTION_SAFE_GAP - itemRect.top);
      }

      if (next) {
        const nextRect = next.getBoundingClientRect();
        maxY = Math.min(maxY, startY + nextRect.top - SECTION_SAFE_GAP - itemRect.bottom);
      }
    }

    const handleMove = (moveEvent: PointerEvent) => {
      const nextX = clamp(snapToGrid(startX + moveEvent.clientX - pointerX), Math.min(minX, maxX), Math.max(minX, maxX));
      const nextY = clamp(snapToGrid(startY + moveEvent.clientY - pointerY), Math.min(minY, maxY), Math.max(minY, maxY));
      setLayout((prev) => {
        nextLayout = { ...prev, [id]: { ...prev[id], x: nextX, y: nextY } };
        return nextLayout;
      });
    };

    const stopDrag = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', stopDrag);
      onLayoutCommit(previousLayout, nextLayout);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', stopDrag, { once: true });
  };

  const startResize = (event: React.PointerEvent<HTMLButtonElement>, corner: 'se' | 'sw' | 'ne' | 'nw' = 'se') => {
    if (layer.locked) return;
    event.preventDefault();
    event.stopPropagation();
    const isImageLayer = id === 'image' || id === 'supportImage';
    const isImportedImageLayer = id === 'image';
    const startSize = itemLayout.size ?? DEFAULT_LAYOUT[id].size ?? 56;
    const pointerX = event.clientX;
    const pointerY = event.clientY;
    const previousLayout = layout;
    let nextLayout = layout;
    const item = itemRef.current;
    const boundary = item?.closest<HTMLElement>('[data-drag-boundary]');
    const boundaryRect = boundary?.getBoundingClientRect();
    const itemRect = item?.getBoundingClientRect();

    if (isImportedImageLayer && boundaryRect && itemRect) {
      const startWidthPx = itemRect.width;
      const startHeightPx = itemRect.height;
      const aspectRatio = startWidthPx / Math.max(startHeightPx, 1);
      const startLeftOffset = itemRect.left - boundaryRect.left;
      const startTopOffset = itemRect.top - boundaryRect.top;
      const minWidthPx = Math.min(MIN_IMAGE_LAYER_SIZE, boundaryRect.width);
      const minHeightPx = Math.min(MIN_IMAGE_LAYER_SIZE, boundaryRect.height);
      const maxWidthPx = corner.includes('w')
        ? Math.max(minWidthPx, startLeftOffset + startWidthPx - DRAG_SAFE_PADDING)
        : Math.max(minWidthPx, boundaryRect.width - startLeftOffset - DRAG_SAFE_PADDING);
      const maxHeightPx = corner.includes('n')
        ? Math.max(minHeightPx, startTopOffset + startHeightPx - DRAG_SAFE_PADDING)
        : Math.max(minHeightPx, boundaryRect.height - startTopOffset - DRAG_SAFE_PADDING);

      const handleMove = (moveEvent: PointerEvent) => {
        const deltaX = moveEvent.clientX - pointerX;
        const deltaY = moveEvent.clientY - pointerY;
        const horizontalDelta = corner.includes('w') ? -deltaX : deltaX;
        const verticalDelta = corner.includes('n') ? -deltaY : deltaY;
        let nextWidthPx = clamp(snapToGrid(startWidthPx + horizontalDelta), minWidthPx, maxWidthPx);
        let nextHeightPx = clamp(snapToGrid(startHeightPx + verticalDelta), minHeightPx, maxHeightPx);

        if (!moveEvent.shiftKey) {
          const dominantDelta = Math.abs(horizontalDelta) >= Math.abs(verticalDelta) ? horizontalDelta : verticalDelta * aspectRatio;
          nextWidthPx = clamp(snapToGrid(startWidthPx + dominantDelta), minWidthPx, maxWidthPx);
          nextHeightPx = clamp(snapToGrid(nextWidthPx / aspectRatio), minHeightPx, maxHeightPx);
          nextWidthPx = clamp(snapToGrid(nextHeightPx * aspectRatio), minWidthPx, maxWidthPx);
        }

        setLayout((prev) => {
          nextLayout = {
            ...prev,
            [id]: {
              ...prev[id],
              width: Number(((nextWidthPx / boundaryRect.width) * 100).toFixed(2)),
              height: Number(((nextHeightPx / boundaryRect.height) * 100).toFixed(2)),
            },
          };
          return nextLayout;
        });
      };

      const stopResize = () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', stopResize);
        onLayoutCommit(previousLayout, nextLayout);
      };

      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', stopResize, { once: true });
      return;
    }

    const maxAllowedSize = isImageLayer ? MAX_IMAGE_LAYER_SIZE : MAX_LOGO_SIZE;
    const minAllowedSize = isImageLayer ? MIN_IMAGE_LAYER_SIZE : MIN_LOGO_SIZE;
    const maxSize = boundaryRect && item
      ? Math.min(maxAllowedSize, boundaryRect.right - item.getBoundingClientRect().left, boundaryRect.bottom - item.getBoundingClientRect().top)
      : maxAllowedSize;

    const handleMove = (moveEvent: PointerEvent) => {
      const nextSize = clamp(snapToGrid(startSize + moveEvent.clientX - pointerX), minAllowedSize, maxSize);
      setLayout((prev) => {
        nextLayout = { ...prev, [id]: { ...prev[id], size: nextSize } };
        return nextLayout;
      });
    };

    const stopResize = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', stopResize);
      onLayoutCommit(previousLayout, nextLayout);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', stopResize, { once: true });
  };

  const itemStyle: CSSProperties = {
    transform: `translate3d(${itemLayout.x}px, ${itemLayout.y}px, 0)`,
    zIndex: layer.zIndex,
    ...(id === 'image' ? {
      width: `${itemLayout.width ?? DEFAULT_LAYOUT.image.width ?? 100}%`,
      height: `${itemLayout.height ?? DEFAULT_LAYOUT.image.height ?? 100}%`,
      maxWidth: '100%',
      maxHeight: '100%',
    } : {}),
  };

  return (
    <div
      ref={itemRef}
      data-drag-id={id}
      className={`group relative touch-none select-none ${layer.locked ? 'cursor-not-allowed' : ''} ${className}`}
      style={itemStyle}
      onPointerDown={startDrag}
    >
      {children}
      <span className={`pointer-events-none absolute inset-0 rounded-[inherit] ring-0 transition ${layer.locked ? 'group-hover:ring-2 group-hover:ring-amber-300/60' : 'group-hover:ring-2 group-hover:ring-white/45'}`} />
      {resizable && !layer.locked && (
        <>
          {id === 'image' && (
            <>
              <button type="button" aria-label="Resize imported image from top left" data-resize-handle onPointerDown={(event) => startResize(event, 'nw')} className="absolute -left-2 -top-2 hidden h-5 w-5 rounded-full border border-white/50 bg-slate-950/80 shadow-lg group-hover:block" />
              <button type="button" aria-label="Resize imported image from top right" data-resize-handle onPointerDown={(event) => startResize(event, 'ne')} className="absolute -right-2 -top-2 hidden h-5 w-5 rounded-full border border-white/50 bg-slate-950/80 shadow-lg group-hover:block" />
              <button type="button" aria-label="Resize imported image from bottom left" data-resize-handle onPointerDown={(event) => startResize(event, 'sw')} className="absolute -bottom-2 -left-2 hidden h-5 w-5 rounded-full border border-white/50 bg-slate-950/80 shadow-lg group-hover:block" />
            </>
          )}
          <button
            type="button"
            aria-label={`Resize ${id}`}
            data-resize-handle
            onPointerDown={(event) => startResize(event, 'se')}
            className="absolute -bottom-2 -right-2 hidden h-5 w-5 rounded-full border border-white/50 bg-slate-950/80 shadow-lg group-hover:block"
          />
        </>
      )}
    </div>
  );
}


function ShareModal({
  open,
  onClose,
  shareLink,
  caption,
  publicShareEnabled,
  onTogglePublic,
  onCopy,
  onDownload,
  copyStatus,
  onLoadFailure,
}: {
  open: boolean;
  onClose: () => void;
  shareLink: string;
  caption: string;
  publicShareEnabled: boolean;
  onTogglePublic: (enabled: boolean) => void;
  onCopy: (value: string, label: string) => void;
  onDownload: () => void;
  copyStatus: string;
  onLoadFailure: (message: string) => void;
}) {
  const [nativeShareAvailable, setNativeShareAvailable] = useState(false);

  useEffect(() => {
    setNativeShareAvailable(Boolean(typeof navigator !== 'undefined' && navigator.share));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleNativeShare = async () => {
    try {
      await navigator.share({ title: 'Check out my design', text: caption, url: shareLink });
    } catch { /* dismissed */ }
  };

  if (!open) return null;

  const directPlatforms = SOCIAL_PLATFORMS.filter((p) => p.kind === 'direct');
  const workflowPlatforms = SOCIAL_PLATFORMS.filter((p) => p.kind === 'workflow');

  return (
    <SharePanelPortal
      open={open}
      panelId="editor-share-panel"
      labelledBy="share-modal-title"
      onClose={onClose}
      onLoadFailure={onLoadFailure}
    >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="share-modal-badge">Share</span>
            <h2 id="share-modal-title" className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">Share your design</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Publish a public link, share to platforms, or export for apps.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="share-modal-close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <section className="share-modal-section">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-950">
                  {publicShareEnabled ? 'Public link enabled' : 'Private'}
                </p>
                <p className="mt-1 min-w-0 truncate text-xs text-slate-500">
                  {publicShareEnabled ? shareLink : 'Enable to generate a shareable URL'}
                </p>
              </div>
              <label className="share-toggle-label">
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={publicShareEnabled}
                  onChange={(e) => onTogglePublic(e.currentTarget.checked)}
                />
                <span className="share-toggle-track" data-checked={publicShareEnabled ? '' : undefined}>
                  <span className="share-toggle-thumb" />
                </span>
              </label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onCopy(shareLink, 'Link')}
                disabled={!publicShareEnabled}
                className="share-action-chip disabled:cursor-not-allowed"
              >
                <Link2 className="h-3.5 w-3.5" />
                Copy link
              </button>
              <button type="button" onClick={() => onCopy(caption, 'Caption')} className="share-action-chip">
                <Copy className="h-3.5 w-3.5" />
                Copy caption
              </button>
              <button type="button" onClick={onDownload} className="share-action-chip">
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
              {nativeShareAvailable && (
                <button
                  type="button"
                  onClick={() => { void handleNativeShare(); }}
                  disabled={!publicShareEnabled}
                  className="share-action-chip share-action-chip--accent disabled:cursor-not-allowed"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share via device
                </button>
              )}
            </div>
          </section>

          <section className="share-modal-section">
            <p className="text-sm font-semibold text-slate-950">Caption preview</p>
            <p className="mt-2 line-clamp-5 whitespace-pre-line rounded-xl border border-slate-200/60 bg-white/50 p-3 text-xs leading-5 text-slate-600">{caption}</p>
          </section>
        </div>

        <section className="share-modal-section mt-3">
          <p className="mb-3 text-sm font-semibold text-slate-950">Share directly</p>
          <div className="share-platform-grid">
            {directPlatforms.map((platform) => {
              const Icon = platform.Icon;
              return (
                <button
                  key={platform.id}
                  type="button"
                  disabled={!publicShareEnabled}
                  onClick={() => window.open(platform.makeUrl!(shareLink, caption), '_blank', 'noopener,noreferrer')}
                  className="share-platform-card disabled:cursor-not-allowed"
                  style={{ '--platform-color': platform.color } as CSSProperties}
                  title={publicShareEnabled ? `Share to ${platform.name}` : 'Enable the public link first'}
                >
                  <span className="share-platform-card-icon"><Icon className="h-5 w-5" /></span>
                  <span className="share-platform-card-name">{platform.name}</span>
                  <span className="share-platform-card-action">{platform.actionLabel}</span>
                </button>
              );
            })}
          </div>
          {!publicShareEnabled && (
            <p className="mt-2 text-xs text-slate-400">Enable the public link above to unlock social sharing.</p>
          )}
        </section>

        <section className="share-modal-section mt-3">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-950">App-based workflow</p>
            <span className="rounded-full border border-amber-200/60 bg-amber-50/70 px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-amber-700">Manual step</span>
          </div>
          <p className="mb-3 text-xs leading-5 text-slate-500">Download the design, copy the caption, then open the app to post.</p>
          <div className="share-platform-grid">
            {workflowPlatforms.map((platform) => {
              const Icon = platform.Icon;
              return (
                <button
                  key={platform.id}
                  type="button"
                  onClick={() => {
                    onCopy(caption, `${platform.name} caption`);
                    if (platform.openUrl) window.open(platform.openUrl, '_blank', 'noopener,noreferrer');
                  }}
                  className="share-platform-card"
                  style={{ '--platform-color': platform.color } as CSSProperties}
                  title={`Copy caption and open ${platform.name}`}
                >
                  <span className="share-platform-card-icon"><Icon className="h-5 w-5" /></span>
                  <span className="share-platform-card-name">{platform.name}</span>
                  <span className="share-platform-card-action">{platform.actionLabel}</span>
                </button>
              );
            })}
          </div>
        </section>

        {copyStatus && (
          <div className="share-copy-toast" role="status" aria-live="polite">{copyStatus}</div>
        )}
    </SharePanelPortal>
  );
}


export default function FlyerEditor({ initialData, loading, template = 'default', brandKit, onBrandKitChange, onTemplateChange, userEmail, generatorContext, projectToOpen, onSaveProject, workspaceId, professionalProfiles }: {
  initialData?: Partial<FlyerData>;
  loading?: boolean;
  template?: FlyerTemplate;
  brandKit: BrandKit;
  onBrandKitChange: (brandKit: BrandKit) => void;
  onTemplateChange: (template: FlyerTemplate) => void;
  userEmail?: string;
  generatorContext?: GeneratorContext;
  projectToOpen?: SavedProject | null;
  onSaveProject?: (project: SavedProject) => void;
  workspaceId?: string;
  professionalProfiles?: ProfessionalProfiles;
}) {
  const initialSnapshot: EditorSnapshot = {
  data: {
    header: normalizeEditableText(initialData?.header),
    headline: normalizeEditableText(initialData?.headline),
    details: normalizeEditableText(initialData?.details),
    cta: normalizeEditableText(initialData?.cta),
    imagePrompt: initialData?.imagePrompt,
    sourcePrompt: initialData?.sourcePrompt,
    finalImageSrc: initialData?.finalImageSrc || initialData?.imageUrl || initialData?.generatedImage,
    imageUrl: initialData?.finalImageSrc || initialData?.imageUrl || initialData?.generatedImage,
    generatedImage: initialData?.finalImageSrc || initialData?.generatedImage || initialData?.imageUrl,
    importedImageUrl: initialData?.importedImageUrl,
    supportImageUrl: initialData?.supportImageUrl,
    importImageFit: initialData?.importImageFit ?? 'cover',
    },
    brandKit: brandKit ?? DEFAULT_BRAND_KIT,
    layout: DEFAULT_LAYOUT,
    layers: DEFAULT_LAYERS,
    template,
    exportFormat: 'instagram-portrait',
    preferences: DEFAULT_EDITOR_PREFERENCES,
  };

  const [imageLoaded, setImageLoaded] = useState(false);
  const [canvasMode, setCanvasMode] = useState(false);
  const [canvasSelectedEl, setCanvasSelectedEl] = useState<CanvasElementType>(null);
  const [editingField, setEditingField] = useState<keyof FlyerData | null>(null);
  const [contentWarnings, setContentWarnings] = useState<ContentWarning[]>([]);
  const [regeneratingTarget, setRegeneratingTarget] = useState<RegenerationTarget | null>(null);
  const [exportFormatMenuOpen, setExportFormatMenuOpen] = useState(false);
  const [enhancingAction, setEnhancingAction] = useState<EnhancementAction | null>(null);
  const [enhancementSuggestions, setEnhancementSuggestions] = useState<EnhancementSuggestion[]>([]);
  const [toastMessage, setToastMessage] = useState('');
  const [projectName, setProjectName] = useState('');
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>([]);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [publicShareEnabled, setPublicShareEnabled] = useState(false);
  const [shareCopyStatus, setShareCopyStatus] = useState('');
  const [workspaceTab, setWorkspaceTab] = useState<EditorWorkspaceTab>('design');
  const [renamingProjectId, setRenamingProjectId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [savedProjectMenuOpenId, setSavedProjectMenuOpenId] = useState<string | null>(null);
  const [previewCaptureSize, setPreviewCaptureSize] = useState(() => ({
    width: EXPORT_FORMATS[initialSnapshot.exportFormat].previewWidth,
    height: EXPORT_FORMATS[initialSnapshot.exportFormat].previewHeight,
  }));
  const [history, setHistory] = useState<HistoryState>({
    past: [],
    present: initialSnapshot,
    future: [],
  });

  const flyerRef = useRef<HTMLDivElement>(null);
  const exportFlyerRef = useRef<HTMLDivElement>(null);
  const exportPanelRef = useRef<HTMLDivElement>(null);
  const imageUploadRef = useRef<HTMLInputElement>(null);
  const supportImageUploadRef = useRef<HTMLInputElement>(null);
  const shareProjectIdRef = useRef(projectToOpen?.id ?? createProjectId());
  const editStartSnapshotRef = useRef<EditorSnapshot | null>(null);
  const initialDataKeyRef = useRef(getInitialDataKey(initialData));
  const presentRef = useRef(history.present);
  const { present } = history;
  const { data, brandKit: activeBrandKit, layout, layers, template: activeTemplate, exportFormat, preferences } = present;
  const shareProjectId = projectToOpen?.id ?? shareProjectIdRef.current;
  const shareLink = shareUrl(shareProjectId);
  const shareBusinessName = activeBrandKit.businessName || data.header || 'AutoDesign Studio';
  const shareCaptionBase = [
    data.headline || data.header || 'New creative campaign',
    data.details,
    data.cta ? `${data.cta}.` : '',
  ].filter(Boolean).join(' ');
  const shareHashtags = [
    shareBusinessName,
    activeBrandKit.industry,
    'AutoDesignStudio',
    'CreativeCampaign',
  ]
    .filter(Boolean)
    .map((value) => `#${String(value).replace(/[^a-zA-Z0-9]/g, '')}`)
    .slice(0, 4)
    .join(' ');
  const shareCaption = `${shareCaptionBase}\n\n${shareHashtags}${professionalProfiles?.website ? `\n${professionalProfiles.website}` : ''}`.trim();

  const openExportTools = () => {
    setWorkspaceTab('design');
    window.requestAnimationFrame(() => {
      exportPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const restoreCollaborationVersion = (snapshot: unknown) => {
    const nextSnapshot = normalizeSnapshot(snapshot as EditorSnapshot);
    commitHistory(createSnapshot(), nextSnapshot);
  };

  const syncShareRecord = useCallback((visibility: 'private' | 'public' = publicShareEnabled ? 'public' : 'private') => {
    return upsertShare({
      id: shareProjectId,
      visibility,
      title: projectName.trim() || data.headline || data.header || 'Shared design',
      caption: shareCaption,
      cta: data.cta,
      businessName: shareBusinessName,
      imageUrl: getGeneratedImageSource(data) || data.imageUrl || data.generatedImage || data.importedImageUrl,
      accentColor: activeBrandKit.accentColor,
      sourceType: 'project',
    });
  }, [activeBrandKit.accentColor, data, projectName, publicShareEnabled, shareBusinessName, shareCaption, shareProjectId]);

  useEffect(() => {
    if (!toastMessage) return;
    const timeout = window.setTimeout(() => setToastMessage(''), 6000);
    return () => window.clearTimeout(timeout);
  }, [toastMessage]);

  useEffect(() => {
    if (!savedProjectMenuOpenId) return;
    const close = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('[data-editor-project-menu]')) return;
      setSavedProjectMenuOpenId(null);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [savedProjectMenuOpenId]);

  const showInlineError = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  const copyToClipboard = useCallback(async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setShareCopyStatus(`${label} copied`);
    } catch {
      setShareCopyStatus(`Copy failed. Select and copy the ${label.toLowerCase()} manually.`);
    }
  }, []);

  useEffect(() => {
    if (!shareCopyStatus) return;
    const timeout = window.setTimeout(() => setShareCopyStatus(''), 2400);
    return () => window.clearTimeout(timeout);
  }, [shareCopyStatus]);

  useEffect(() => {
    const existing = getShare(shareProjectId);
    setPublicShareEnabled(existing?.visibility === 'public');
  }, [shareProjectId]);

  const handlePublicShareToggle = useCallback((enabled: boolean) => {
    setPublicShareEnabled(enabled);
    const existing = getShare(shareProjectId);
    if (existing) {
      setShareVisibility(shareProjectId, enabled ? 'public' : 'private');
    } else {
      syncShareRecord(enabled ? 'public' : 'private');
    }
  }, [shareProjectId, syncShareRecord]);

  useEffect(() => {
    if (publicShareEnabled) syncShareRecord('public');
  }, [publicShareEnabled, syncShareRecord]);

  useEffect(() => {
    if (!canvasMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCanvasSelectedEl(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [canvasMode]);

  const createSnapshot = useCallback((overrides?: Partial<EditorSnapshot>): EditorSnapshot => ({
    data: { ...presentRef.current.data },
    brandKit: { ...presentRef.current.brandKit },
    layout: {
      logo: { ...presentRef.current.layout.logo },
      headline: { ...presentRef.current.layout.headline },
      details: { ...presentRef.current.layout.details },
      cta: { ...presentRef.current.layout.cta },
      image: { ...presentRef.current.layout.image },
      supportImage: { ...presentRef.current.layout.supportImage },
    },
    layers: {
      logo: { ...presentRef.current.layers.logo },
      headline: { ...presentRef.current.layers.headline },
      details: { ...presentRef.current.layers.details },
      cta: { ...presentRef.current.layers.cta },
      image: { ...presentRef.current.layers.image },
      supportImage: { ...presentRef.current.layers.supportImage },
      shape: { ...presentRef.current.layers.shape },
    },
    template: presentRef.current.template,
    exportFormat: presentRef.current.exportFormat,
    preferences: { ...presentRef.current.preferences },
    ...overrides,
  }), []);

  const getSnapshotComparisonKey = (snapshot: EditorSnapshot) => JSON.stringify({
    ...snapshot,
    data: {
      ...snapshot.data,
      finalImageSrc: getImageSourceKey(snapshot.data.finalImageSrc),
      imageUrl: getImageSourceKey(snapshot.data.imageUrl),
      generatedImage: getImageSourceKey(snapshot.data.generatedImage),
      importedImageUrl: getImageSourceKey(snapshot.data.importedImageUrl),
      supportImageUrl: getImageSourceKey(snapshot.data.supportImageUrl),
    },
  });

  const snapshotsMatch = (a: EditorSnapshot, b: EditorSnapshot) => getSnapshotComparisonKey(a) === getSnapshotComparisonKey(b);

  useEffect(() => {
    presentRef.current = history.present;
    setContentWarnings(getContentWarnings(history.present.data));
  }, [history.present]);

  useEffect(() => {
    onBrandKitChange(present.brandKit);
  }, [onBrandKitChange, present.brandKit]);

  useEffect(() => {
    onTemplateChange(present.template);
  }, [onTemplateChange, present.template]);

  useEffect(() => {
    const previewNode = flyerRef.current;
    if (!previewNode) {
      const format = EXPORT_FORMATS[exportFormat];
      setPreviewCaptureSize({ width: format.previewWidth, height: format.previewHeight });
      return;
    }

    const updatePreviewCaptureSize = () => {
      const rect = previewNode.getBoundingClientRect();
      const format = EXPORT_FORMATS[exportFormat];
      const width = Math.max(1, Math.round(rect.width || format.previewWidth));
      const height = Math.max(1, Math.round(rect.height || width * (format.height / format.width)));
      setPreviewCaptureSize((previous) => (
        previous.width === width && previous.height === height ? previous : { width, height }
      ));
    };

    updatePreviewCaptureSize();
    const observer = new ResizeObserver(updatePreviewCaptureSize);
    observer.observe(previewNode);
    window.addEventListener('resize', updatePreviewCaptureSize);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updatePreviewCaptureSize);
    };
  }, [exportFormat]);

  const commitHistory = useCallback((pastSnapshot: EditorSnapshot, nextSnapshot: EditorSnapshot) => {
    if (snapshotsMatch(pastSnapshot, nextSnapshot)) return;
    presentRef.current = nextSnapshot;
    setHistory((previous) => ({
      past: [...previous.past.slice(-(MAX_HISTORY - 1)), pastSnapshot],
      present: nextSnapshot,
      future: [],
    }));
  }, []);

  const persistProjects = useCallback((projects: SavedProject[]) => {
    const bounded = projects.slice(0, MAX_PROJECTS);
    setSavedProjects(bounded);
    if (workspaceId) {
      void Promise.all(bounded.map((project) => projectsRepository.save(workspaceId, {
        id: project.id, name: project.name, designType: 'flyer',
        template: project.snapshot.template || 'default', status: 'draft',
        snapshotVersion: 1, snapshot: project.snapshot as unknown as Record<string, unknown>,
        generatorContext: project.generatorContext as unknown as Record<string, unknown> || {},
      }))).catch((error) => showInlineError(error instanceof Error ? error.message : 'Project save failed.'));
    }
  }, [workspaceId]);

  const applyProjectSnapshot = useCallback((snapshot: EditorSnapshot) => {
    const nextPresent = normalizeSnapshot(snapshot);
    presentRef.current = nextPresent;
    editStartSnapshotRef.current = null;
    setEditingField(null);
    setHistory({
      past: [],
      present: nextPresent,
      future: [],
    });
    initialDataKeyRef.current = getInitialDataKey(nextPresent.data);
  }, []);

  const saveProject = useCallback(() => {
    const trimmedName = projectName.trim();
    const now = new Date().toISOString();
    const snapshot = cloneSnapshot(presentRef.current);
    const fallbackName = snapshot.data.header || snapshot.data.headline || `Project ${savedProjects.length + 1}`;
    const nextProject: SavedProject = {
      id: createProjectId(),
      name: trimmedName || fallbackName,
      userEmail: userEmail ?? '',
      snapshot,
      generatorContext,
      source: getProjectSource(snapshot),
      createdAt: now,
      updatedAt: now,
    };
    persistProjects([nextProject, ...savedProjects]);
    setProjectName(nextProject.name);
    onSaveProject?.(nextProject);
  }, [persistProjects, projectName, savedProjects, userEmail, generatorContext, onSaveProject]);

  const renameProject = useCallback((projectId: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const updated = savedProjects.map((p) =>
      p.id === projectId ? { ...p, name: trimmed, updatedAt: new Date().toISOString() } : p,
    );
    persistProjects(updated);
    setRenamingProjectId(null);
  }, [persistProjects, savedProjects]);

  const reopenProject = useCallback((project: SavedProject) => {
    applyProjectSnapshot(project.snapshot);
    setProjectName(project.name);
  }, [applyProjectSnapshot]);

  const duplicateProject = useCallback((project: SavedProject) => {
    const now = new Date().toISOString();
    const duplicate: SavedProject = {
      ...project,
      id: createProjectId(),
      name: `${project.name} Copy`,
      snapshot: cloneSnapshot(project.snapshot),
      createdAt: now,
      updatedAt: now,
    };
    persistProjects([duplicate, ...savedProjects]);
  }, [persistProjects, savedProjects]);

  const deleteProject = useCallback((projectId: string) => {
    persistProjects(savedProjects.filter((project) => project.id !== projectId));
  }, [persistProjects, savedProjects]);

  const shareSavedProject = useCallback((project: SavedProject) => {
    const snapshot = project.snapshot;
    upsertShare({
      id: project.id,
      visibility: getShare(project.id)?.visibility ?? 'private',
      title: project.name || snapshot.data.headline || snapshot.data.header || 'Shared design',
      caption: [snapshot.data.headline || snapshot.data.header, snapshot.data.details, snapshot.data.cta].filter(Boolean).join('\n\n'),
      cta: snapshot.data.cta,
      businessName: snapshot.brandKit.businessName || snapshot.data.header,
      imageUrl: getGeneratedImageSource(snapshot.data) || snapshot.data.imageUrl || snapshot.data.generatedImage || snapshot.data.importedImageUrl,
      accentColor: snapshot.brandKit.accentColor,
      sourceType: 'project',
    });
    window.open(shareUrl(project.id), '_blank', 'noopener,noreferrer');
  }, []);

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    void projectsRepository.list(workspaceId).then((loaded) => {
      if (cancelled) return;
      setSavedProjects(loaded.map((project) => ({
        id: project.id, name: project.name, userEmail: userEmail || '',
        snapshot: normalizeSnapshot(project.snapshot as unknown as EditorSnapshot),
        generatorContext: project.generatorContext as GeneratorContext,
        createdAt: project.createdAt, updatedAt: project.updatedAt,
      })));
    }).catch((error) => showInlineError(error instanceof Error ? error.message : 'Project load failed.'));
    return () => { cancelled = true; };
  }, [userEmail, workspaceId]);

  useEffect(() => {
    if (!projectToOpen) return;
    applyProjectSnapshot(projectToOpen.snapshot);
    setProjectName(projectToOpen.name);
  }, [projectToOpen, applyProjectSnapshot]);

  const undo = useCallback(() => {
    setHistory((previous) => {
      const nextPresent = previous.past.at(-1);
      if (!nextPresent) return previous;
      presentRef.current = nextPresent;
      return {
        past: previous.past.slice(0, -1),
        present: nextPresent,
        future: [previous.present, ...previous.future].slice(0, MAX_HISTORY),
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((previous) => {
      const nextPresent = previous.future[0];
      if (!nextPresent) return previous;
      presentRef.current = nextPresent;
      return {
        past: [...previous.past.slice(-(MAX_HISTORY - 1)), previous.present],
        present: nextPresent,
        future: previous.future.slice(1),
      };
    });
  }, []);

  const rememberEditStart = () => {
    if (!editStartSnapshotRef.current) {
      editStartSnapshotRef.current = createSnapshot();
    }
  };

  const commitEdit = (nextSnapshot?: EditorSnapshot) => {
    if (!editStartSnapshotRef.current) return;
    commitHistory(editStartSnapshotRef.current, nextSnapshot ?? createSnapshot());
    editStartSnapshotRef.current = null;
  };

  const updatePresent = useCallback((updater: (snapshot: EditorSnapshot) => EditorSnapshot) => {
    setHistory((previous) => ({
      past: previous.past,
      present: (() => {
        const nextPresent = updater(previous.present);
        presentRef.current = nextPresent;
        return nextPresent;
      })(),
      future: [],
    }));
  }, []);

  const placeholderSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="540" viewBox="0 0 720 540"><rect width="720" height="540" rx="24" fill="#e2e8f0"/><path d="M128 392h464a32 32 0 0032-32V216a32 32 0 00-32-32H128a32 32 0 00-32 32v144a32 32 0 0032 32zm0 0" fill="#cbd5e1"/><path d="M178 286l78 86 70-82 116 142H178V286z" fill="#94a3b8"/><circle cx="256" cy="250" r="28" fill="#e2e8f0"/></svg>`;
  const imagePlaceholder = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(placeholderSvg)}`;

  const isExternalImage = (url?: string) => {
    if (!url) return false;
    if (url.startsWith('data:')) return false;
    try {
      const parsedUrl = new URL(url, window.location.href);
      return parsedUrl.origin !== window.location.origin;
    } catch {
      return true;
    }
  };

  const isBlobImage = (url?: string) => Boolean(url?.startsWith('blob:'));

  const loadImageAsDataUrl = async (url: string) => {
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) {
      throw new Error(`Image fetch failed: ${response.status} ${response.statusText}`);
    }
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read image blob.'));
      reader.readAsDataURL(blob);
    });
  };

  const waitForImageReady = async (img: HTMLImageElement, label: string) => {
    if (!img.complete || img.naturalWidth === 0) {
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          reject(new Error(`${label} image timed out before export.`));
        }, 7000);
        img.onload = () => {
          window.clearTimeout(timer);
          resolve();
        };
        img.onerror = () => {
          window.clearTimeout(timer);
          reject(new Error(`${label} image failed to load before export.`));
        };
      });
    }

    if (typeof img.decode === 'function') {
      try {
        await img.decode();
      } catch (error) {
        console.error(`${label} image decode failed before export.`, {
          srcPrefix: img.currentSrc.slice(0, 80),
          reason: error instanceof Error ? error.message : String(error),
          error,
        });
        throw error;
      }
    }

    console.log(`${label} image loaded`, {
      srcPrefix: img.currentSrc.slice(0, 60),
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
    });
  };

  const prepareImagesForExport = async (root: HTMLElement, label: string) => {
    const images = Array.from(root.querySelectorAll<HTMLImageElement>('img'));
    const replacedImages: Array<{ img: HTMLImageElement; src: string; crossOrigin: string | null }> = [];

    console.log(`${label} export preparation started`, {
      imageCount: images.length,
    });

    try {
      for (const [index, img] of images.entries()) {
        const originalCrossOrigin = img.getAttribute('crossorigin');
        console.log(`${label} export image preparation started`, {
          index,
          srcPrefix: img.src.slice(0, 80),
          isBlob: isBlobImage(img.src),
          isExternal: isExternalImage(img.src),
          complete: img.complete,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
        });

        img.crossOrigin = 'anonymous';

        if (isBlobImage(img.src) || isExternalImage(img.src)) {
          replacedImages.push({
            img,
            src: img.src,
            crossOrigin: originalCrossOrigin,
          });
          try {
            img.src = await loadImageAsDataUrl(img.src);
          } catch (error) {
            console.error(`${label} export failed to inline image. Using placeholder fallback.`, {
              src: img.src,
              reason: error instanceof Error ? error.message : String(error),
              error,
            });
            img.src = imagePlaceholder;
          }
        }

        await waitForImageReady(img, label);
        console.log(`${label} export image preparation completed`, { index });
      }
    } catch (error) {
      console.error(`${label} export preparation failed`, {
        reason: error instanceof Error ? error.message : String(error),
        error,
        replacedImageCount: replacedImages.length,
      });
      throw error;
    }

    console.log(`${label} export preparation completed`, {
      replacedImageCount: replacedImages.length,
    });

    return replacedImages;
  };

  const waitForRenderedFrame = async () => {
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
  };

  const waitForExportRenderSettle = async (root: HTMLElement, label: string) => {
    if ('fonts' in document) {
      try {
        await Promise.race([
          document.fonts.ready,
          new Promise<void>((resolve) => window.setTimeout(resolve, 3000)),
        ]);
      } catch (error) {
        console.error(`${label} font readiness check failed before export.`, {
          reason: error instanceof Error ? error.message : String(error),
          error,
        });
      }
    }

    await waitForRenderedFrame();
    await waitForExportImages(root);
    await new Promise<void>((resolve) => window.setTimeout(resolve, 90));
    await waitForRenderedFrame();
  };

  const measureRenderedExportSize = (root: HTMLElement) => {
    const rootRect = root.getBoundingClientRect();
    const width = Math.ceil(rootRect.width);
    const height = Math.ceil(rootRect.height);

    return {
      width,
      height,
      renderedWidth: rootRect.width,
      renderedHeight: rootRect.height,
    };
  };

  const getExportCaptureOptions = (size: { width: number; height: number }, pixelRatio: number) => ({
    cacheBust: true,
    backgroundColor: EXPORT_SAFE_BACKGROUND,
    width: size.width,
    height: size.height,
    canvasWidth: size.width,
    canvasHeight: size.height,
    pixelRatio,
    style: {
      width: `${size.width}px`,
      height: `${size.height}px`,
      minWidth: `${size.width}px`,
      maxWidth: `${size.width}px`,
      minHeight: `${size.height}px`,
      maxHeight: `${size.height}px`,
      boxSizing: 'border-box',
      overflow: 'hidden',
      transform: 'none',
    } satisfies Partial<CSSStyleDeclaration>,
  });

  const waitForExportImages = async (root: HTMLElement) => {
    const images = Array.from(root.querySelectorAll<HTMLImageElement>('img'));
    await Promise.all(images.map((img) => {
      img.crossOrigin = 'anonymous';
      if (img.complete && img.naturalWidth > 0) {
        return typeof img.decode === 'function'
          ? img.decode().then(() => {
            console.log('export image loaded', {
              srcPrefix: img.currentSrc.slice(0, 60),
              naturalWidth: img.naturalWidth,
              naturalHeight: img.naturalHeight,
            });
          }).catch((error) => {
            console.error('Generated image decode failed before export.', {
              src: img.src,
              reason: error instanceof Error ? error.message : String(error),
              error,
            });
          })
          : Promise.resolve();
      }
      if (img.complete && img.naturalWidth === 0) {
        console.error('Generated image failed to load before export.', { src: img.src });
        img.closest('.flyer-image-area')?.setAttribute('data-image-error', 'true');
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => {
          console.error('Generated image timed out before export.', { src: img.src });
          img.closest('.flyer-image-area')?.setAttribute('data-image-error', 'true');
          resolve();
        }, 5000);
        const done = () => {
          window.clearTimeout(timer);
          resolve();
        };
        img.onload = () => done();
        img.onerror = () => {
          console.error('Generated image failed to load before export.', { src: img.src });
          img.closest('.flyer-image-area')?.setAttribute('data-image-error', 'true');
          done();
        };
      });
    }));
  };

  const updateField = (field: keyof FlyerData, value: string) => {
    updatePresent((snapshot) => {
      const updatedData = { ...snapshot.data, [field]: value };
      const warnings = getContentWarnings(updatedData);
      setContentWarnings(warnings);
      return {
        ...snapshot,
        data: updatedData,
      };
    });
  };

  const startEditing = (field: keyof FlyerData) => {
    rememberEditStart();
    setEditingField(field);
    if (canvasMode && (field === 'headline' || field === 'details' || field === 'cta')) {
      setCanvasSelectedEl(field as CanvasElementType);
    }
  };

  const stopEditing = () => {
    commitEdit();
    setEditingField(null);
  };

  const handleFieldChange = (field: keyof FlyerData, value: string) => {
    updateField(field, value);
  };

  const handleKeyDown = (e: React.KeyboardEvent, field: keyof FlyerData) => {
    if (e.key === 'Enter' && field !== 'details') {
      stopEditing();
    } else if (e.key === 'Escape') {
      stopEditing();
    }
  };

  const getFieldWarning = (field: keyof FlyerData): ContentWarning | undefined => {
    return contentWarnings.find((w) => w.field === field);
  };

  const getFieldStats = (field: keyof FlyerData) => {
    const value = data[field] as string;
    if (!value) return { chars: 0, words: 0 };
    const chars = value.length;
    const words = value.trim().split(/\s+/).filter(Boolean).length;
    return { chars, words };
  };

  const updateBrandKit = (field: keyof BrandKit, value: string) => {
    updatePresent((snapshot) => ({
      ...snapshot,
      brandKit: { ...snapshot.brandKit, [field]: value },
      data: field === 'businessName' && value.trim() && !snapshot.data.header
        ? { ...snapshot.data, header: value }
        : snapshot.data,
    }));
  };

  const updatePreferences = <K extends keyof EditorPreferences>(field: K, value: EditorPreferences[K]) => {
    const previousSnapshot = createSnapshot();
    const nextPreferences = { ...presentRef.current.preferences, [field]: value };
    commitHistory(previousSnapshot, createSnapshot({ preferences: nextPreferences }));
  };


  const updateCanvasStyle = (element: 'headline' | 'details' | 'cta', key: keyof CanvasTextStyle, value: string | number) => {
    const prevSnap = createSnapshot();
    const prev = presentRef.current.preferences.canvasStyles ?? {};
    const prevEl: CanvasTextStyle = prev[element] ?? {};
    const nextEl: CanvasTextStyle = { ...prevEl };
    const k = key as string;
    if (value === '' || (key === 'sizeScale' && value === 1)) {
      delete (nextEl as Record<string, unknown>)[k];
    } else {
      (nextEl as Record<string, unknown>)[k] = value;
    }
    const nextStyles = { ...prev, [element]: Object.keys(nextEl).length > 0 ? nextEl : undefined };
    commitHistory(prevSnap, createSnapshot({ preferences: { ...presentRef.current.preferences, canvasStyles: nextStyles } }));
  };

  const updateFontStyle = (value: string) => {
    const previousSnapshot = editStartSnapshotRef.current ?? createSnapshot();
    const nextBrandKit = { ...presentRef.current.brandKit, fontStyle: value };
    commitHistory(previousSnapshot, createSnapshot({ brandKit: nextBrandKit }));
    editStartSnapshotRef.current = null;
  };

  const updateImportImageFit = (value: string) => {
    const previousSnapshot = createSnapshot();
    commitHistory(previousSnapshot, createSnapshot({
      data: {
        ...presentRef.current.data,
        importImageFit: value as ImageFitMode,
      },
    }));
  };

  const centerImportedImage = () => {
    const flyer = flyerRef.current;
    const imageLayer = flyer?.querySelector<HTMLElement>('[data-drag-id="image"]');
    const boundary = imageLayer?.closest<HTMLElement>('[data-drag-boundary]');
    if (!imageLayer || !boundary) return;

    const imageRect = imageLayer.getBoundingClientRect();
    const boundaryRect = boundary.getBoundingClientRect();
    const previousLayout = createSnapshot().layout;
    const nextLayout = {
      ...presentRef.current.layout,
      image: {
        ...presentRef.current.layout.image,
        x: snapToGrid((boundaryRect.width - imageRect.width) / 2),
        y: snapToGrid((boundaryRect.height - imageRect.height) / 2),
      },
    };
    commitHistory(createSnapshot({ layout: previousLayout }), createSnapshot({ layout: nextLayout }));
  };

  const snapImportedImageToCanvas = () => {
    const previousLayout = createSnapshot().layout;
    const nextLayout = {
      ...presentRef.current.layout,
      image: {
        ...presentRef.current.layout.image,
        x: 0,
        y: 0,
        width: 100,
        height: 100,
      },
    };
    commitHistory(createSnapshot({ layout: previousLayout }), createSnapshot({ layout: nextLayout }));
  };

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!SAFE_LOGO_TYPES.has(file.type)) {
      showInlineError('Please upload a PNG, JPEG, WEBP, or GIF logo.');
        event.target.value = '';
        return;
      }

      if (file.size > MAX_LOGO_FILE_SIZE) {
      showInlineError('Logo file is too large. Please upload an image under 2 MB.');
        event.target.value = '';
        return;
      }

      if (!workspaceId) { showInlineError('Select a workspace before uploading a logo.'); return; }
      try {
        const asset = await assetsRepository.upload({ workspaceId, file, bucket: 'brand-assets', kind: 'logo' });
        const previousSnapshot = createSnapshot();
        const nextBrandKit = { ...presentRef.current.brandKit, logoUrl: asset.signedUrl };
        commitHistory(previousSnapshot, createSnapshot({ brandKit: nextBrandKit }));
      } catch {
        showInlineError('Logo upload failed. Please try another image.');
      }
    }
  };

  const handleDesignImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!SAFE_DESIGN_IMAGE_TYPES.has(file.type)) {
      showInlineError('Please upload a PNG, JPG, JPEG, or WebP image.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_DESIGN_IMAGE_FILE_SIZE) {
      showInlineError('Image file is too large. Please upload an image under 8 MB.');
      event.target.value = '';
      return;
    }

    if (!workspaceId) { showInlineError('Select a workspace before uploading an image.'); return; }
    try {
      const asset = await assetsRepository.upload({ workspaceId, file, bucket: 'project-assets', kind: 'source_upload' });
      const previousSnapshot = createSnapshot();
      commitHistory(previousSnapshot, createSnapshot({
        data: {
          ...presentRef.current.data,
          ...(presentRef.current.data.importedImageUrl ? { importedImageUrl: asset.signedUrl } : { imageUrl: asset.signedUrl }),
        },
      }));
    } catch {
      showInlineError('Image upload failed. Please try again.');
    } finally { event.target.value = ''; }
  };

  const openImageUpload = () => {
    if (loading) return;
    imageUploadRef.current?.click();
  };

  const handleSupportImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!SAFE_DESIGN_IMAGE_TYPES.has(file.type)) {
      showInlineError('Please upload a PNG, JPEG, WEBP, or JPG image.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_DESIGN_IMAGE_FILE_SIZE) {
      showInlineError('Image file is too large. Please upload an image under 8 MB.');
      event.target.value = '';
      return;
    }

    if (!workspaceId) { showInlineError('Select a workspace before uploading an image.'); return; }
    try {
      const asset = await assetsRepository.upload({ workspaceId, file, bucket: 'project-assets', kind: 'supporting_image' });
      const previousSnapshot = createSnapshot();
      commitHistory(previousSnapshot, createSnapshot({
        data: {
          ...presentRef.current.data,
          supportImageUrl: asset.signedUrl,
        },
      }));
    } catch {
      showInlineError('Image upload failed. Please try again.');
    } finally { event.target.value = ''; }
  };

  const openSupportImageUpload = () => {
    if (loading) return;
    supportImageUploadRef.current?.click();
  };

  const handleLayoutCommit = useCallback((previousLayout: LayoutState, nextLayout: LayoutState) => {
    commitHistory(createSnapshot({ layout: previousLayout }), createSnapshot({ layout: nextLayout }));
  }, [commitHistory, createSnapshot]);

  const updateLayer = useCallback((layer: LayerTarget, key: 'locked' | 'visible') => {
    const previousSnapshot = createSnapshot();
    const currentLayers = presentRef.current.layers;
    const nextLayers: LayerState = {
      logo: { ...currentLayers.logo },
      shape: { ...currentLayers.shape },
      headline: { ...currentLayers.headline },
      details: { ...currentLayers.details },
      cta: { ...currentLayers.cta },
      image: { ...currentLayers.image },
      supportImage: { ...currentLayers.supportImage },
    };
    nextLayers[layer] = {
      ...nextLayers[layer],
      [key]: !nextLayers[layer][key],
    };
    commitHistory(previousSnapshot, createSnapshot({ layers: nextLayers }));
  }, [commitHistory, createSnapshot]);

  const toggleImageLayerOrder = useCallback((layer: Extract<LayerTarget, 'image' | 'supportImage'>) => {
    const previousSnapshot = createSnapshot();
    const currentLayers = presentRef.current.layers;
    const nextLayers: LayerState = {
      logo: { ...currentLayers.logo },
      shape: { ...currentLayers.shape },
      headline: { ...currentLayers.headline },
      details: { ...currentLayers.details },
      cta: { ...currentLayers.cta },
      image: { ...currentLayers.image },
      supportImage: { ...currentLayers.supportImage },
    };
    nextLayers[layer] = {
      ...nextLayers[layer],
      aboveText: !nextLayers[layer].aboveText,
    };
    commitHistory(previousSnapshot, createSnapshot({ layers: nextLayers }));
  }, [commitHistory, createSnapshot]);

  const reorderLayer = useCallback((layer: LayerTarget, action: 'forward' | 'backward' | 'front' | 'back') => {
    const previousSnapshot = createSnapshot();
    const currentLayers = presentRef.current.layers;
    const orderedLayers = LAYER_CONTROLS
      .map(({ layer: target }) => target)
      .filter((target) => target in currentLayers);
    const zValues = orderedLayers.map((target) => currentLayers[target].zIndex).sort((a, b) => a - b);
    const currentZ = currentLayers[layer].zIndex;
    const nextLayers: LayerState = {
      logo: { ...currentLayers.logo },
      shape: { ...currentLayers.shape },
      headline: { ...currentLayers.headline },
      details: { ...currentLayers.details },
      cta: { ...currentLayers.cta },
      image: { ...currentLayers.image },
      supportImage: { ...currentLayers.supportImage },
    };

    if (action === 'front') {
      nextLayers[layer].zIndex = Math.max(...zValues) + 1;
    } else if (action === 'back') {
      nextLayers[layer].zIndex = Math.min(...zValues) - 1;
    } else {
      const sortedTargets = orderedLayers
        .filter((target) => target !== layer)
        .sort((a, b) => currentLayers[a].zIndex - currentLayers[b].zIndex);
      const swapTarget = action === 'forward'
        ? sortedTargets.find((target) => currentLayers[target].zIndex > currentZ)
        : [...sortedTargets].reverse().find((target) => currentLayers[target].zIndex < currentZ);

      if (!swapTarget) return;
      nextLayers[layer].zIndex = currentLayers[swapTarget].zIndex;
      nextLayers[swapTarget].zIndex = currentZ;
    }

    commitHistory(previousSnapshot, createSnapshot({ layers: nextLayers }));
  }, [commitHistory, createSnapshot]);

  const requestEnhancement = useCallback(async (action: EnhancementAction) => {
    commitEdit();
    setEditingField(null);
    const currentSnapshot = cloneSnapshot(presentRef.current);
    setEnhancingAction(action);

    try {
      const response = await fetch('/api/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          currentDesign: {
            headline: currentSnapshot.data.headline,
            details: currentSnapshot.data.details,
            cta: currentSnapshot.data.cta,
            sourcePrompt: currentSnapshot.data.sourcePrompt,
            hasImportedImage: Boolean(currentSnapshot.data.importedImageUrl),
          },
          brandKit: {
            id: currentSnapshot.brandKit.id,
            workspaceId: currentSnapshot.brandKit.workspaceId,
            businessName: currentSnapshot.brandKit.businessName,
            primaryColor: currentSnapshot.brandKit.primaryColor,
            secondaryColor: currentSnapshot.brandKit.secondaryColor,
            accentColor: currentSnapshot.brandKit.accentColor,
            fontStyle: currentSnapshot.brandKit.fontStyle,
          },
        }),
      });

      const suggestionData = await response.json();
      if (!response.ok || suggestionData.error) {
        const isConfigIssue = isServerConfigurationIssue(suggestionData);
        if (isConfigIssue) {
          setToastMessage(SERVER_CONFIG_TOAST);
        }
        showInlineError(isConfigIssue ? GENERATION_TEMPORARILY_UNAVAILABLE : suggestionData?.error || 'Failed to create enhancement suggestion.');
        return;
      }

      const control = ENHANCEMENT_CONTROLS.find((item) => item.action === action);
      const suggestion: EnhancementSuggestion = {
        id: createProjectId(),
        action,
        title: control?.label ?? 'Enhancement Suggestion',
        headline: suggestionData.headline,
        details: suggestionData.details,
        cta: suggestionData.cta,
        imagePrompt: suggestionData.imagePrompt,
        imageUrl: suggestionData.imageUrl,
        variations: suggestionData.variations,
      };
      setEnhancementSuggestions((current) => [suggestion, ...current].slice(0, 5));
    } catch (error) {
      console.error('Enhancement request failed:', error);
      showInlineError('Failed to create enhancement suggestion. Please try again.');
    } finally {
      setEnhancingAction(null);
    }
  }, [showInlineError]);

  const dismissEnhancementSuggestion = useCallback((suggestionId: string) => {
    setEnhancementSuggestions((current) => current.filter((suggestion) => suggestion.id !== suggestionId));
  }, []);

  const applyEnhancementSuggestion = useCallback((suggestion: EnhancementSuggestion, variationIndex?: number) => {
    const previousSnapshot = createSnapshot();
    const currentSnapshot = presentRef.current;
    const selectedVariation = typeof variationIndex === 'number' ? suggestion.variations?.[variationIndex] : undefined;
    const nextData: FlyerData = { ...currentSnapshot.data };
    let nextLayers = currentSnapshot.layers;

    if (selectedVariation) {
      nextData.headline = selectedVariation.headline || nextData.headline;
      nextData.details = selectedVariation.details || nextData.details;
      nextData.cta = selectedVariation.cta || nextData.cta;
    } else {
      if (suggestion.headline) nextData.headline = suggestion.headline;
      if (suggestion.details) nextData.details = suggestion.details;
      if (suggestion.cta) nextData.cta = suggestion.cta;
    if (suggestion.imageUrl) {
      nextData.supportImageUrl = suggestion.imageUrl;
      nextData.imagePrompt = suggestion.imagePrompt || nextData.imagePrompt;
      nextLayers = {
        ...currentSnapshot.layers,
        supportImage: {
          ...currentSnapshot.layers.supportImage,
          visible: true,
          aboveText: false,
          zIndex: Math.min(currentSnapshot.layers.image.zIndex + 1, currentSnapshot.layers.supportImage.zIndex),
        },
      };
    }
    }

    commitHistory(previousSnapshot, createSnapshot({ data: nextData, layers: nextLayers }));
  }, [commitHistory, createSnapshot]);

  const regenerateSection = useCallback(async (section: RegenerationTarget) => {
    commitEdit();
    setEditingField(null);

    const previousSnapshot = createSnapshot();
    const currentSnapshot = cloneSnapshot(presentRef.current);
    const sourcePrompt = currentSnapshot.data.sourcePrompt?.trim()
      || [
        currentSnapshot.brandKit.businessName && `Brand: ${currentSnapshot.brandKit.businessName}`,
        `Template: ${currentSnapshot.template}`,
        `Headline: ${currentSnapshot.data.headline}`,
        `Details: ${currentSnapshot.data.details}`,
        `CTA: ${currentSnapshot.data.cta}`,
      ].filter(Boolean).join('\n');
    const isFullRegen = section === 'all';
    const regenerationPrompt = isFullRegen
      ? [
          'Refresh all flyer content with fresh creative ideas while maintaining the same theme and context.',
          `Original user prompt: ${sourcePrompt}`,
          `Selected template: ${currentSnapshot.template}`,
        ].filter(Boolean).join('\n')
      : [
          `Refresh only the ${section} for this flyer. Keep all other content unchanged.`,
          `Original user prompt: ${sourcePrompt}`,
          `Selected template: ${currentSnapshot.template}`,
          currentSnapshot.data.imagePrompt ? `Current image prompt: ${currentSnapshot.data.imagePrompt}` : '',
        ].filter(Boolean).join('\n');
    setRegeneratingTarget(section);

    try {
      console.log('Starting section regeneration', {
        section,
        template: currentSnapshot.template,
        hasImagePrompt: Boolean(currentSnapshot.data.imagePrompt),
        hasSourcePrompt: Boolean(currentSnapshot.data.sourcePrompt),
      });

      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: regenerationPrompt,
          type: 'flyer',
          ...(!isFullRegen && { section }),
          template: currentSnapshot.template,
          imagePrompt: currentSnapshot.data.imagePrompt,
          currentDesign: {
            header: currentSnapshot.data.header,
            headline: currentSnapshot.data.headline,
            details: currentSnapshot.data.details,
            cta: currentSnapshot.data.cta,
            imagePrompt: currentSnapshot.data.imagePrompt,
            sourcePrompt: currentSnapshot.data.sourcePrompt,
          },
          brandKit: {
            id: currentSnapshot.brandKit.id,
            workspaceId: currentSnapshot.brandKit.workspaceId,
            businessName: currentSnapshot.brandKit.businessName,
            primaryColor: currentSnapshot.brandKit.primaryColor,
            secondaryColor: currentSnapshot.brandKit.secondaryColor,
            accentColor: currentSnapshot.brandKit.accentColor,
            fontStyle: currentSnapshot.brandKit.fontStyle,
          },
        }),
      });

      const regeneratedData = await response.json();
      if (!response.ok || regeneratedData.error) {
        const message = regeneratedData?.error || 'Section regeneration failed';
        const isConfigIssue = isServerConfigurationIssue(regeneratedData);
        if (isConfigIssue) {
          setToastMessage(SERVER_CONFIG_TOAST);
        }
        console.error('Section regeneration failed', {
          section,
          status: response.status,
          message,
          response: regeneratedData,
        });
        showInlineError(isConfigIssue ? GENERATION_TEMPORARILY_UNAVAILABLE : `Failed to regenerate ${section === 'all' ? 'full design' : section}. Please try again.`);
        return;
      }

      const latestSnapshot = presentRef.current;
      const nextData: FlyerData = { ...latestSnapshot.data };

      if (isFullRegen) {
        if (regeneratedData.headline && typeof regeneratedData.headline === 'string') nextData.headline = regeneratedData.headline;
        if (regeneratedData.details && typeof regeneratedData.details === 'string') nextData.details = regeneratedData.details;
        if (regeneratedData.cta && typeof regeneratedData.cta === 'string') nextData.cta = regeneratedData.cta;
        if (regeneratedData.header && typeof regeneratedData.header === 'string') nextData.header = regeneratedData.header;
        const newImageSrc = regeneratedData.finalImageSrc || regeneratedData.imageUrl || regeneratedData.generatedImage;
        if (newImageSrc && typeof newImageSrc === 'string') {
          nextData.finalImageSrc = newImageSrc;
          nextData.imageUrl = newImageSrc;
          nextData.generatedImage = newImageSrc;
        }
        if (regeneratedData.imagePrompt && typeof regeneratedData.imagePrompt === 'string') nextData.imagePrompt = regeneratedData.imagePrompt;
      } else if (section === 'image') {
        if (!regeneratedData.imageUrl || typeof regeneratedData.imageUrl !== 'string') {
          console.error('Image regeneration returned no usable imageUrl; keeping existing image.', {
            section,
            response: regeneratedData,
            existingImagePreserved: Boolean(nextData.imageUrl),
          });
          showInlineError('Image regeneration finished without an image. Please try again.');
          return;
        }
        nextData.finalImageSrc = regeneratedData.finalImageSrc || regeneratedData.imageUrl;
        nextData.imageUrl = regeneratedData.finalImageSrc || regeneratedData.imageUrl;
        nextData.generatedImage = regeneratedData.finalImageSrc || regeneratedData.generatedImage || regeneratedData.imageUrl;
        if (typeof regeneratedData.imagePrompt === 'string') {
          nextData.imagePrompt = regeneratedData.imagePrompt;
        }
      } else if (regeneratedData[section] && typeof regeneratedData[section] === 'string') {
        nextData[section] = regeneratedData[section];
      } else {
        console.error('Section regeneration returned an empty or invalid field; preserving existing content.', {
          section,
          response: regeneratedData,
        });
        showInlineError(`The regenerated ${section} was empty. Please try again.`);
        return;
      }

      commitHistory(previousSnapshot, createSnapshot({ data: nextData }));
    } catch (error) {
      console.error('Section regeneration exception', {
        section,
        error,
      });
      showInlineError(`Failed to regenerate ${section === 'all' ? 'full design' : section}. Please try again.`);
    } finally {
      setRegeneratingTarget(null);
    }
  }, [commitHistory, createSnapshot, showInlineError]);

  useEffect(() => {
    if (!initialData) return;
    const nextInitialDataKey = getInitialDataKey(initialData);
    if (nextInitialDataKey === initialDataKeyRef.current) return;
    initialDataKeyRef.current = nextInitialDataKey;

    const nextData: FlyerData = {
      header: initialData.header !== undefined ? normalizeEditableText(initialData.header) : presentRef.current.data.header,
      headline: initialData.headline !== undefined ? normalizeEditableText(initialData.headline) : presentRef.current.data.headline,
      details: initialData.details !== undefined ? normalizeEditableText(initialData.details) : presentRef.current.data.details,
      cta: initialData.cta !== undefined ? normalizeEditableText(initialData.cta) : presentRef.current.data.cta,
      imagePrompt: initialData.imagePrompt ?? presentRef.current.data.imagePrompt,
      sourcePrompt: initialData.sourcePrompt ?? presentRef.current.data.sourcePrompt,
      finalImageSrc: initialData.finalImageSrc ?? initialData.imageUrl ?? initialData.generatedImage ?? presentRef.current.data.finalImageSrc,
      imageUrl: initialData.finalImageSrc ?? initialData.imageUrl ?? initialData.generatedImage ?? presentRef.current.data.imageUrl,
      generatedImage: initialData.finalImageSrc ?? initialData.generatedImage ?? initialData.imageUrl ?? presentRef.current.data.generatedImage,
      importedImageUrl: initialData.importedImageUrl ?? presentRef.current.data.importedImageUrl,
      supportImageUrl: initialData.supportImageUrl ?? presentRef.current.data.supportImageUrl,
      importImageFit: initialData.importImageFit ?? presentRef.current.data.importImageFit ?? 'cover',
    };

    commitHistory(createSnapshot(), createSnapshot({ data: nextData }));
  }, [commitHistory, createSnapshot, initialData]);

  useEffect(() => {
    if (template !== presentRef.current.template) {
      commitHistory(createSnapshot(), createSnapshot({ template }));
    }
  }, [commitHistory, createSnapshot, template]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.altKey) return;

      const key = event.key.toLowerCase();
      if (key === 'z' && event.shiftKey) {
        event.preventDefault();
        redo();
      } else if (key === 'z') {
        event.preventDefault();
        undo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [redo, undo]);

  const finalImageSrc = getGeneratedImageSource(data);
  const isImportDesign = Boolean(data.importedImageUrl);
  const hasImage = Boolean(finalImageSrc || data.importedImageUrl);
  const renderImageSrc = finalImageSrc;
  useEffect(() => {
    if (!loading && data.imagePrompt && !isImportDesign && !finalImageSrc) {
      console.error('Generated image missing', data);
    }
  }, [loading, data.imagePrompt, isImportDesign, finalImageSrc, data]);

  useEffect(() => {
    [flyerRef.current, exportFlyerRef.current].forEach((root) => {
      root?.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
        img.crossOrigin = 'anonymous';
      });
    });
  }, [present]);
  const textSafetyKey = `${exportFormat}:${template}:${data.headline}:${data.details}:${data.cta}:${previewCaptureSize.width}`;
  useFlyerTextSafety(flyerRef, textSafetyKey);
  useFlyerTextSafety(exportFlyerRef, `${textSafetyKey}:export`);
  const headlineSize = 'text-[length:calc(var(--flyer-headline-size)*var(--flyer-runtime-text-scale,1))]';
  const detailSize = 'text-[length:calc(var(--flyer-detail-size)*var(--flyer-runtime-text-scale,1))]';
  const ctaTextSize = 'text-[length:calc(var(--flyer-cta-size)*var(--flyer-runtime-text-scale,1))]';
  const contentPadding = 'min-h-0 px-[var(--flyer-content-x)] pb-[var(--flyer-content-bottom)] pt-[var(--flyer-content-top)]';
  const stackSpacing = 'flyer-text-stack min-h-0 flex-1 space-y-[var(--flyer-stack-gap)]';
  const ctaSpacing = 'mt-[var(--flyer-cta-gap)] flex-none';
  const ctaPadding = 'px-[var(--flyer-cta-x)] py-[var(--flyer-cta-y)]';
  const previewImageSectionHeight = getImageSectionHeight(exportFormat, hasImage, false, data, preferences);
  const exportFormatConfig = EXPORT_FORMATS[exportFormat];
  const exportImageSectionHeight = getImageSectionHeight(exportFormat, hasImage, true, data, preferences);
  const typographyVars = getFlyerTypographyVars(exportFormat, previewCaptureSize.width, false, data, preferences);
  const exportTypographyVars = getFlyerTypographyVars(exportFormat, exportFormatConfig.width, true, data, preferences);
  const flyerLayoutStyles = `.flyer-card .flyer-text-stack { overflow: visible; } .flyer-card [data-drag-id="cta"] { display: flex; justify-content: center; align-items: center; max-width: 100%; overflow: visible; } .flyer-card [data-drag-id="headline"] h2, .flyer-card .flyer-headline-copy, .flyer-card [data-drag-id="details"] p, .flyer-card .flyer-detail-copy { display: block; overflow: visible; overflow-wrap: anywhere; } .flyer-card [data-drag-id="cta"] button, .flyer-card [data-drag-id="cta"] input, .flyer-card .flyer-cta-copy { box-sizing: border-box; display: inline-flex !important; align-items: center; justify-content: center; flex: 0 0 auto; white-space: nowrap !important; overflow-wrap: normal !important; word-break: normal !important; hyphens: manual !important; overflow: visible; text-overflow: clip; text-align: center; line-height: var(--flyer-cta-leading); width: fit-content !important; min-width: max-content; max-width: var(--flyer-cta-safe-width); padding-left: max(var(--flyer-cta-x), 0.875rem); padding-right: max(var(--flyer-cta-x), 0.875rem); } .flyer-card [data-drag-id="cta"] button > *, .flyer-card [data-drag-id="cta"] input > *, .flyer-card .flyer-cta-copy > * { white-space: nowrap !important; }`;
  const imageSafeAreaStyles = `.flyer-card .flyer-image-area { box-sizing: border-box; padding-block: clamp(8px, 1.5cqw, 18px) !important; padding-inline: clamp(10px, 2.2cqw, 24px) !important; } .flyer-card .flyer-image-area img { border-radius: clamp(10px, 1.5cqw, 18px); object-position: center 43%; object-fit: contain !important; transform: none !important; }`;


  const activeCanvasStyles = preferences.canvasStyles ?? {};
  const buildCanvasOverrideCSS = () => {
    const defs: Array<{ dragId: string; tags: string; style: CanvasTextStyle | undefined }> = [
      { dragId: 'headline', tags: 'h2, input', style: activeCanvasStyles.headline },
      { dragId: 'details',  tags: 'p, textarea', style: activeCanvasStyles.details },
      { dragId: 'cta',      tags: 'button, input', style: activeCanvasStyles.cta },
    ];
    return defs.map(({ dragId, tags, style }) => {
      if (!style) return '';
      const rules: string[] = [];
      if (style.color)    rules.push(`color:${style.color}!important`);
      if (style.align)    rules.push(`text-align:${style.align}!important`);
      if (style.weight)   rules.push(`font-weight:${style.weight}!important`);
      if (style.tracking) rules.push(`letter-spacing:${style.tracking}!important`);
      if (style.sizeScale !== undefined && style.sizeScale !== 1)
        rules.push(`font-size:calc(var(--flyer-${dragId === 'headline' ? 'headline' : dragId === 'details' ? 'detail' : 'cta'}-size)*var(--flyer-runtime-text-scale,1)*${style.sizeScale})!important`);
      return rules.length
        ? `.flyer-card [data-drag-id="${dragId}"] ${tags}{${rules.join(';')}}`
        : '';
    }).filter(Boolean).join(' ');
  };
  const canvasOverrideCSS = buildCanvasOverrideCSS();
  const canvasSelectionCSS = canvasMode ? `
    .flyer-card[data-canvas-mode] [data-drag-id="headline"],.flyer-card[data-canvas-mode] [data-drag-id="details"],.flyer-card[data-canvas-mode] [data-drag-id="cta"]{cursor:pointer;border-radius:4px;transition:outline 120ms ease,background 120ms ease;outline:2px solid transparent;outline-offset:3px}
    .flyer-card[data-canvas-mode] [data-drag-id="headline"]:hover,.flyer-card[data-canvas-mode] [data-drag-id="details"]:hover,.flyer-card[data-canvas-mode] [data-drag-id="cta"]:hover{outline-color:rgba(34,211,238,0.45);background:rgba(34,211,238,0.04)}
    ${canvasSelectedEl && canvasSelectedEl !== 'image' ? `.flyer-card[data-canvas-mode] [data-drag-id="${canvasSelectedEl}"]{outline-color:rgba(34,211,238,0.85)!important;background:rgba(34,211,238,0.07)!important}` : ''}
    .flyer-card[data-canvas-mode] .flyer-image-area{cursor:pointer;outline:2px solid transparent;outline-offset:3px;transition:outline 120ms ease}
    .flyer-card[data-canvas-mode] .flyer-image-area:hover{outline-color:rgba(34,211,238,0.45)}
    ${canvasSelectedEl === 'image' ? '.flyer-card[data-canvas-mode] .flyer-image-area{outline-color:rgba(34,211,238,0.85)!important}' : ''}
  ` : '';
  const normalizeExportNodeStyles = (root: HTMLElement) => {
    const originalStyles = {
      padding: root.style.padding,
      boxSizing: root.style.boxSizing,
      overflow: root.style.overflow,
      transform: root.style.transform,
    };

    root.style.boxSizing = 'border-box';
    root.style.padding = '0';
    root.style.overflow = 'hidden';
    root.style.transform = 'none';

    return () => {
      root.style.padding = originalStyles.padding;
      root.style.boxSizing = originalStyles.boxSizing;
      root.style.overflow = originalStyles.overflow;
      root.style.transform = originalStyles.transform;
    };
  };

  const exportPNG = async () => {
    console.log('PNG export clicked', { imageUrl: finalImageSrc });
    const exportNode = exportFlyerRef.current ?? flyerRef.current;
    if (!exportNode) {
      console.error('PNG export failed reason', 'Export node is not available');
      showInlineError('Failed to export PNG. Please try again.');
      return;
    }

    const restoreExportStyles = normalizeExportNodeStyles(exportNode);
    console.log('PNG export started', {
      exportFormat,
      imageUrl: finalImageSrc,
    });
    console.log('Exporting live preview flyer node', exportNode);
    let replacedImages: Array<{ img: HTMLImageElement; src: string; crossOrigin: string | null }> = [];

    try {
      replacedImages = await prepareImagesForExport(exportNode, 'PNG');
      await waitForExportRenderSettle(exportNode, 'PNG');
      const exportSize = measureRenderedExportSize(exportNode);
      const format = EXPORT_FORMATS[exportFormat];
      const pixelRatio = Math.max(1, format.width / Math.max(1, exportSize.width));

      console.log('PNG export dynamic size measured', {
        ...exportSize,
        targetWidth: Math.round(exportSize.width * pixelRatio),
        targetHeight: Math.round(exportSize.height * pixelRatio),
        pixelRatio,
      });

      let dataUrl: string;
      try {
        dataUrl = await toPng(exportNode, getExportCaptureOptions(exportSize, pixelRatio));
      } catch (innerError) {
        console.error('PNG export failed on first attempt, trying one recapture after render settle', innerError);
        await waitForExportRenderSettle(exportNode, 'PNG retry');
        const retryExportSize = measureRenderedExportSize(exportNode);
        const retryPixelRatio = Math.max(1, format.width / Math.max(1, retryExportSize.width));
        dataUrl = await toPng(exportNode, getExportCaptureOptions(retryExportSize, retryPixelRatio));
      }

      const link = document.createElement('a');
      link.download = 'flyer.png';
      link.href = dataUrl;
      link.click();
      console.log('PNG export completed', { dataUrlLength: dataUrl.length });
    } catch (error) {
      console.error('PNG export failed reason', {
        reason: error instanceof Error ? error.message : String(error),
        error,
      });
      showInlineError('Failed to export PNG. Please try again.');
    } finally {
      restoreExportStyles();
      replacedImages.forEach(({ img, src, crossOrigin }) => {
        img.src = src;
        if (crossOrigin === null) {
          img.removeAttribute('crossorigin');
        } else {
          img.setAttribute('crossorigin', crossOrigin);
        }
      });
    }
  };

  const exportPDF = async () => {
    console.log('PDF export clicked', { imageUrl: finalImageSrc });
    const exportNode = exportFlyerRef.current ?? flyerRef.current;
    if (!exportNode) {
      console.error('PDF export failed: export node is not available');
      showInlineError('Failed to export PDF. Please try again.');
      return;
    }

    const restoreExportStyles = normalizeExportNodeStyles(exportNode);
    console.log('Exporting live preview flyer node for PDF', exportNode);
    let replacedImages: Array<{ img: HTMLImageElement; src: string; crossOrigin: string | null }> = [];

    try {
      replacedImages = await prepareImagesForExport(exportNode, 'PDF');
      await waitForExportRenderSettle(exportNode, 'PDF');
      const exportSize = measureRenderedExportSize(exportNode);
      const format = EXPORT_FORMATS[exportFormat];
      const pixelRatio = Math.max(1, format.width / Math.max(1, exportSize.width));

      console.log('PDF export dynamic size measured', {
        ...exportSize,
        targetWidth: Math.round(exportSize.width * pixelRatio),
        targetHeight: Math.round(exportSize.height * pixelRatio),
        pixelRatio,
      });

      let dataUrl: string;
      try {
        dataUrl = await toPng(exportNode, getExportCaptureOptions(exportSize, pixelRatio));
      } catch (innerError) {
        console.error('PDF export failed on first PNG capture, trying one recapture after render settle', innerError);
        await waitForExportRenderSettle(exportNode, 'PDF retry');
        const retryExportSize = measureRenderedExportSize(exportNode);
        const retryPixelRatio = Math.max(1, format.width / Math.max(1, retryExportSize.width));
        dataUrl = await toPng(exportNode, getExportCaptureOptions(retryExportSize, retryPixelRatio));
      }

      const pdf = new jsPDF({
        orientation: exportSize.width > exportSize.height ? 'landscape' : 'portrait',
        unit: 'pt',
        format: [exportSize.width, exportSize.height],
      });

      const img = new Image();
      img.src = dataUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load exported image for PDF'));
      });

      pdf.addImage(dataUrl, 'PNG', 0, 0, exportSize.width, exportSize.height);
      pdf.save('flyer.pdf');
    } catch (error) {
      console.error('PDF export failed:', error);
      showInlineError('Failed to export PDF. Please try again.');
    } finally {
      restoreExportStyles();
      replacedImages.forEach(({ img, src, crossOrigin }) => {
        img.src = src;
        if (crossOrigin === null) {
          img.removeAttribute('crossorigin');
        } else {
          img.setAttribute('crossorigin', crossOrigin);
        }
      });
    }
  };

  const renderFlyerContent = (targetRef: RefObject<HTMLDivElement | null> = flyerRef, readOnly = false) => {
    const previewImageSrc = renderImageSrc || data.generatedImage || data.imageUrl;
    const commonProps = {
      editingField: readOnly ? null : editingField,
      data: { ...data, imageUrl: previewImageSrc, generatedImage: previewImageSrc, finalImageSrc: previewImageSrc },
      handleFieldChange,
      stopEditing,
      handleKeyDown,
      startEditing,
      loading,
      initialData,
      imageSectionHeight: readOnly ? exportImageSectionHeight : previewImageSectionHeight,
      hasImage,
      headlineSize,
      detailSize,
      ctaTextSize,
      contentPadding,
      stackSpacing,
      ctaSpacing,
      ctaPadding,
      finalImageSrc: previewImageSrc,
      setImageLoaded,
      openImageUpload,
      openSupportImageUpload,
      brandKit: activeBrandKit,
      layout,
      setLayout: (updater: (previousLayout: LayoutState) => LayoutState) => updatePresent((snapshot) => ({
        ...snapshot,
        layout: updater(snapshot.layout),
      })),
      onLayoutCommit: handleLayoutCommit,
      flyerRef: targetRef,
    };

    if (isImportDesign) {
      return <LayerSettingsContext.Provider value={layers}><ImportEnhanceCanvas {...commonProps} /></LayerSettingsContext.Provider>;
    }

    switch (activeTemplate) {
      case 'luxury':
        return <LayerSettingsContext.Provider value={layers}><LuxuryFlyer {...commonProps} /></LayerSettingsContext.Provider>;
      case 'nightclub':
        return <LayerSettingsContext.Provider value={layers}><NightclubFlyer {...commonProps} /></LayerSettingsContext.Provider>;
      case 'restaurant':
        return <LayerSettingsContext.Provider value={layers}><RestaurantFlyer {...commonProps} /></LayerSettingsContext.Provider>;
      case 'corporate':
        return <LayerSettingsContext.Provider value={layers}><CorporateFlyer {...commonProps} /></LayerSettingsContext.Provider>;
      case 'street':
        return <LayerSettingsContext.Provider value={layers}><StreetFlyer {...commonProps} /></LayerSettingsContext.Provider>;
      default:
        return <LayerSettingsContext.Provider value={layers}><DefaultFlyer {...commonProps} /></LayerSettingsContext.Provider>;
    }
  };

  return (
    <div className="mx-auto max-w-[1600px] p-3 sm:p-4 lg:p-5">
      {toastMessage && (
        <div className="fixed left-1/2 top-4 z-50 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl border border-red-300/30 bg-red-950/95 px-4 py-3 text-sm font-semibold text-red-50 shadow-[0_22px_60px_rgba(127,29,29,0.35)]">
          {toastMessage}
        </div>
      )}
      <div className="grid min-w-0 max-w-full items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(min(100%,340px),440px)] 2xl:grid-cols-[minmax(0,1fr)_minmax(min(100%,380px),480px)]">
        {/* Brand Kit Panel */}
        <div className="grid min-w-0 max-w-full content-start gap-4 xl:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-slate-950/55 p-4 shadow-[0_18px_45px_rgba(15,23,42,0.22)] backdrop-blur-3xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-cyan-300/75">History</p>
                <h3 className="mt-1 text-base font-semibold text-white">Undo and redo</h3>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={undo}
                  disabled={history.past.length === 0}
                  className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed"
                  aria-label="Undo"
                  title="Undo (Ctrl+Z)"
                >
                  Undo
                </button>
                <button
                  type="button"
                  onClick={redo}
                  disabled={history.future.length === 0}
                  className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed"
                  aria-label="Redo"
                  title="Redo (Ctrl+Shift+Z)"
                >
                  Redo
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[linear-gradient(135deg,rgba(15,23,42,0.68),rgba(30,27,75,0.38))] p-4 shadow-[0_18px_45px_rgba(15,23,42,0.22)] backdrop-blur-3xl xl:col-span-2">
            <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-white"><span className="flex h-7 w-7 items-center justify-center rounded-xl bg-cyan-300/10 text-xs text-cyan-100">L</span> Layers</h3>
            <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-3">
              {LAYER_CONTROLS.map(({ layer, label }) => {
                const logoMissing = layer === 'logo' && !activeBrandKit.logoUrl;
                const imageMissing = layer === 'image' && !data.importedImageUrl && !finalImageSrc;
                const supportImageMissing = layer === 'supportImage' && !data.supportImageUrl;
                const shapeMissing = layer === 'shape' && !isImportDesign;
                const layerDisabled = logoMissing || imageMissing || supportImageMissing || shapeMissing;
                const layerStatus = logoMissing
                  ? 'No logo uploaded'
                  : imageMissing
                    ? 'No image uploaded'
                    : supportImageMissing
                      ? 'No added picture'
                      : shapeMissing
                        ? 'No editable shapes in this template'
                        : `${layers[layer].visible ? 'Visible' : 'Hidden'} / ${layers[layer].locked ? 'Locked' : 'Unlocked'} / Order ${layers[layer].zIndex}`;
                return (
                  <div key={layer} className={`flex min-w-0 flex-col gap-3 rounded-2xl border px-3 py-3 ${layerDisabled ? 'border-white/5 bg-white/[0.03]' : 'border-white/10 bg-white/5'}`}>
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-start gap-3">
                        {layer === 'logo' && activeBrandKit.logoUrl && (
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-cyan-300/30 bg-white/10">
                            <img src={activeBrandKit.logoUrl} alt="Logo layer preview" className="h-full w-full object-contain" />
                          </span>
                        )}
                        {layer === 'supportImage' && data.supportImageUrl && (
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-cyan-300/30 bg-white/10">
                            <img src={data.supportImageUrl} alt="Added picture layer preview" className="h-full w-full object-contain" />
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className={`whitespace-normal break-normal text-sm font-semibold leading-5 [overflow-wrap:normal] ${layerDisabled ? 'text-slate-400' : 'text-white'}`}>{label}</p>
                          <p className="mt-0.5 whitespace-normal break-normal text-xs leading-5 text-slate-400 [overflow-wrap:normal]">
                            {layerStatus}
                          </p>
                          {layer === 'logo' && activeBrandKit.logoUrl && (
                            <p className="mt-0.5 text-xs leading-5 text-cyan-200/80">Connected to the logo shown in live preview.</p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex min-w-0 flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => updateLayer(layer, 'visible')}
                        disabled={layerDisabled}
                        className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1.5 text-[0.7rem] font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-35"
                        aria-label={`${layers[layer].visible ? 'Hide' : 'Show'} ${label}`}
                      >
                        {layers[layer].visible ? 'Hide' : 'Show'}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateLayer(layer, 'locked')}
                        disabled={layerDisabled}
                        className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1.5 text-[0.7rem] font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-35"
                        aria-label={`${layers[layer].locked ? 'Unlock' : 'Lock'} ${label}`}
                      >
                        {layers[layer].locked ? 'Unlock' : 'Lock'}
                      </button>
                      {(layer === 'image' || layer === 'supportImage') && !layerDisabled && (
                        <button
                          type="button"
                          onClick={() => toggleImageLayerOrder(layer)}
                          className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1.5 text-[0.7rem] font-semibold text-white transition hover:bg-white/15"
                          aria-label={`${layers[layer].aboveText ? 'Send behind text' : 'Bring above text'} ${label}`}
                        >
                          {layers[layer].aboveText ? 'Behind text' : 'Above text'}
                        </button>
                      )}
                      {!layerDisabled && (
                        <>
                          <button
                            type="button"
                            onClick={() => reorderLayer(layer, 'forward')}
                            className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1.5 text-[0.7rem] font-semibold text-white transition hover:bg-white/15"
                          >
                            Bring forward
                          </button>
                          <button
                            type="button"
                            onClick={() => reorderLayer(layer, 'backward')}
                            className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1.5 text-[0.7rem] font-semibold text-white transition hover:bg-white/15"
                          >
                            Send backward
                          </button>
                          <button
                            type="button"
                            onClick={() => reorderLayer(layer, 'front')}
                            className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1.5 text-[0.7rem] font-semibold text-white transition hover:bg-white/15"
                          >
                            Bring to front
                          </button>
                          <button
                            type="button"
                            onClick={() => reorderLayer(layer, 'back')}
                            className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1.5 text-[0.7rem] font-semibold text-white transition hover:bg-white/15"
                          >
                            Send to back
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-amber-200/10 bg-[radial-gradient(circle_at_top_right,rgba(251,191,36,0.11),transparent_42%),rgba(15,23,42,0.58)] p-4 shadow-[0_18px_45px_rgba(15,23,42,0.22)] backdrop-blur-3xl">
            <h3 className="flex items-center gap-2 text-base font-semibold text-white">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-200/10 text-xs text-amber-100">S</span>
              Saved Projects
            </h3>
            <p className="mb-3 mt-1 text-xs text-slate-400">Save this design as a named project.</p>
            <div className="space-y-3 divide-y divide-white/10">
              <div className="grid gap-2 sm:grid-cols-[1fr_auto] pb-3">
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') saveProject(); }}
                  className="min-w-0 rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-slate-400 outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20"
                  placeholder="Project name"
                />
                <button
                  type="button"
                  onClick={saveProject}
                  className="rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-4 py-2 text-xs font-semibold text-white shadow-[0_14px_35px_rgba(56,189,248,0.18)] transition hover:scale-[1.01]"
                >
                  Save
                </button>
              </div>

              <div className="space-y-2 pt-3">
                {savedProjects.length === 0 ? (
                  <p className="rounded-2xl border border-white/8 bg-white/5 px-3 py-4 text-center text-xs text-slate-400">
                    No projects yet. Generate a design and save it here.
                  </p>
                ) : (
                  savedProjects.map((project) => {
                    const isRenaming = renamingProjectId === project.id;
                    const isMenuOpen = savedProjectMenuOpenId === project.id;
                    const moodStyle = [project.generatorContext?.mood, project.generatorContext?.visualStyle]
                      .filter(Boolean)
                      .join(', ');
                    return (
                      <div key={project.id} className="project-card spc">
                        <div className="spc-strip" aria-hidden>
                          {[project.snapshot.brandKit.primaryColor, project.snapshot.brandKit.secondaryColor, project.snapshot.brandKit.accentColor].map((color, index) => (
                            <div key={index} className="spc-strip-seg" style={{ backgroundColor: color }} />
                          ))}
                        </div>

                        <div className="spc-header">
                          {isRenaming ? (
                            <input
                              autoFocus
                              type="text"
                              value={renameValue}
                              onChange={(e) => setRenameValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') renameProject(project.id, renameValue);
                                if (e.key === 'Escape') setRenamingProjectId(null);
                              }}
                              onBlur={() => renameProject(project.id, renameValue)}
                              className="spc-rename-input input-cinema"
                              aria-label="Rename project"
                            />
                          ) : (
                            <h4 className="spc-title">{project.name}</h4>
                          )}
                          <div className="spc-header-actions">
                            {!isRenaming && <span className="spc-badge spc-badge--ai">Generated</span>}
                            <div className="card-more-wrap" data-editor-project-menu>
                              <button
                                type="button"
                                onClick={() => setSavedProjectMenuOpenId(isMenuOpen ? null : project.id)}
                                aria-label="More actions"
                                aria-expanded={isMenuOpen}
                                aria-haspopup="menu"
                                className="spc-more-btn"
                              >
                                <span aria-hidden>&#8943;</span>
                              </button>
                              {isMenuOpen ? (
                                <div role="menu" className="card-more-menu">
                                  <button type="button" role="menuitem" className="card-more-item" onClick={() => {
                                    setSavedProjectMenuOpenId(null);
                                    setRenamingProjectId(project.id);
                                    setRenameValue(project.name);
                                  }}>
                                    Rename
                                  </button>
                                  <button type="button" role="menuitem" className="card-more-item" onClick={() => {
                                    setSavedProjectMenuOpenId(null);
                                    duplicateProject(project);
                                  }}>
                                    Duplicate
                                  </button>
                                  <div role="separator" className="card-more-divider" />
                                  <button type="button" role="menuitem" className="card-more-item card-more-item--danger" onClick={() => {
                                    setSavedProjectMenuOpenId(null);
                                    deleteProject(project.id);
                                  }}>
                                    Delete
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <div className="spc-body">
                          <p className="spc-mood-line">{moodStyle || 'Saved creative direction'}</p>
                          <p className="spc-meta-format">{EXPORT_FORMATS[project.snapshot.exportFormat]?.name} | {project.snapshot.template}</p>
                          {project.updatedAt ? <p className="spc-meta-date">Updated {formatSavedProjectDate(project.updatedAt)}</p> : null}
                        </div>

                        <div className="spc-footer">
                          <button type="button" onClick={() => reopenProject(project)} className="spc-btn spc-btn--primary">
                            Open
                          </button>
                          <button type="button" onClick={() => shareSavedProject(project)} className="spc-btn spc-btn--ghost">
                            Share
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-violet-200/10 bg-[radial-gradient(circle_at_bottom_left,rgba(168,85,247,0.12),transparent_40%),rgba(15,23,42,0.58)] p-4 shadow-[0_18px_45px_rgba(15,23,42,0.22)] backdrop-blur-3xl">
            <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-white"><span className="flex h-7 w-7 items-center justify-center rounded-xl bg-violet-200/10 text-xs text-violet-100">B</span> Brand Kit</h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Business Name</label>
                <input
                  type="text"
                  value={activeBrandKit.businessName}
                  onFocus={rememberEditStart}
                  onBlur={() => commitEdit()}
                  onChange={(e) => updateBrandKit('businessName', e.target.value)}
                  className="w-full rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-slate-400 outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20"
                  placeholder="Your business or brand name"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Font style</label>
                <DarkDropdown
                  value={activeBrandKit.fontStyle}
                  onFocus={rememberEditStart}
                  onBlur={() => commitEdit()}
                  onChange={updateFontStyle}
                  options={FONT_STYLE_OPTIONS}
                  ariaLabel="Font style"
                />
              </div>

              <div className="brand-color-control-grid sm:col-span-2">
                <label className="brand-color-control">
                  <span>Main colour</span>
                  <small>Sets the header and main brand weight.</small>
                  <input
                    type="color"
                    value={activeBrandKit.primaryColor}
                    onFocus={rememberEditStart}
                    onBlur={() => commitEdit()}
                    onChange={(e) => updateBrandKit('primaryColor', e.target.value)}
                  />
                  <strong>{activeBrandKit.primaryColor}</strong>
                </label>
                <label className="brand-color-control">
                  <span>Supporting colour</span>
                  <small>Balances panels, accents, and secondary elements.</small>
                  <input
                    type="color"
                    value={activeBrandKit.secondaryColor}
                    onFocus={rememberEditStart}
                    onBlur={() => commitEdit()}
                    onChange={(e) => updateBrandKit('secondaryColor', e.target.value)}
                  />
                  <strong>{activeBrandKit.secondaryColor}</strong>
                </label>
                <label className="brand-color-control">
                  <span>Highlight colour</span>
                  <small>Used for CTA buttons and key emphasis.</small>
                  <input
                    type="color"
                    value={activeBrandKit.accentColor}
                    onFocus={rememberEditStart}
                    onBlur={() => commitEdit()}
                    onChange={(e) => updateBrandKit('accentColor', e.target.value)}
                  />
                  <strong>{activeBrandKit.accentColor}</strong>
                </label>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Logo upload</label>
                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="min-w-0 flex-1 text-xs text-slate-300 file:mr-3 file:rounded-xl file:border-0 file:bg-cyan-400/20 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-cyan-300 hover:file:bg-cyan-400/30"
                  />
                  {activeBrandKit.logoUrl && (
                    <div className="h-10 w-10 overflow-hidden rounded-xl border border-white/10 bg-white/5">
                      <img src={activeBrandKit.logoUrl} alt="Logo" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Additional picture layer</label>
                <div className="flex items-center gap-3">
                  <input
                    ref={supportImageUploadRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleSupportImageUpload}
                    className="min-w-0 flex-1 text-xs text-slate-300 file:mr-3 file:rounded-xl file:border-0 file:bg-cyan-400/20 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-cyan-300 hover:file:bg-cyan-400/30"
                  />
                  {data.supportImageUrl && (
                    <div className="h-10 w-10 overflow-hidden rounded-xl border border-white/10 bg-white/5">
                      <img src={data.supportImageUrl} alt="Added picture" className="h-full w-full object-cover" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

        <div className="editor-workflow-tabs xl:col-span-2" aria-label="Editor workflow">
          <button
            type="button"
            aria-pressed={workspaceTab === 'design'}
            className={workspaceTab === 'design' ? 'is-active' : ''}
            onClick={() => setWorkspaceTab('design')}
          >
            Design
          </button>
          <button
            type="button"
            aria-pressed={workspaceTab === 'motion'}
            className={workspaceTab === 'motion' ? 'is-active' : ''}
            onClick={() => setWorkspaceTab('motion')}
          >
            Motion
          </button>
          <button
            type="button"
            aria-pressed={workspaceTab === 'collaboration'}
            className={workspaceTab === 'collaboration' ? 'is-active' : ''}
            onClick={() => setWorkspaceTab('collaboration')}
          >
            Collaborate
          </button>
          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
          >
            Share
          </button>
          <button
            type="button"
            onClick={openExportTools}
          >
            Export
          </button>
        </div>

        {workspaceTab === 'motion' ? (
          <div className="xl:col-span-2">
            <MotionStudio
              sourceRef={flyerRef}
              designTitle={projectName.trim() || data.headline || data.header || 'AutoDesign motion'}
              format={exportFormatConfig}
              fallbackImage={finalImageSrc || data.imageUrl || data.generatedImage || data.importedImageUrl}
            />
          </div>
        ) : workspaceTab === 'collaboration' ? (
          <div className="xl:col-span-2">
            <CollaborationWorkspace
              projectId={shareProjectId}
              designTitle={projectName.trim() || data.headline || data.header || 'Client review'}
              userEmail={userEmail}
              sourceRef={flyerRef}
              currentSnapshot={createSnapshot()}
              onRestoreVersion={restoreCollaborationVersion}
            />
          </div>
        ) : (
        <div className="space-y-4 xl:col-span-2">
          {contentWarnings.length > 0 && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-950/30 p-4 shadow-[0_18px_45px_rgba(120,53,15,0.18)] backdrop-blur-3xl">
              <div className="flex items-start gap-3">
                <div className="pt-1 text-2xl" aria-hidden="true">!</div>
                <div className="flex-1">
                  <h3 className="mb-2 text-base font-semibold text-amber-300">Content Guidelines</h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {contentWarnings.map((warning, idx) => (
                      <div key={idx} className={`text-sm ${warning.level === 'critical' ? 'text-red-300' : 'text-amber-200'}`}>
                        <span className="font-semibold">{warning.message}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-xs text-slate-400">
                    Tip: Keep headlines short (2-5 words), CTA concise (1-3 words), and details to 2 lines for best visual balance.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-cyan-300/15 bg-slate-950/50 p-4 shadow-[0_18px_45px_rgba(15,23,42,0.18)] backdrop-blur-3xl">
            <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-white"><span className="flex h-7 w-7 items-center justify-center rounded-xl bg-orange-200/10 text-xs text-orange-100">E</span> Edit flyer content</h3>

            <div className="grid gap-3 lg:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Header</label>
                <input
                  type="text"
                  value={data.header}
                  onFocus={rememberEditStart}
                  onBlur={() => commitEdit()}
                  onChange={(e) => updateField('header', e.target.value)}
                  className="w-full rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-slate-400 outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20"
                  placeholder={FIELD_PLACEHOLDERS.header}
                />
              </div>

              <div>
                <div className="mb-1.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                  <div className="flex min-w-0 shrink-0 items-center gap-2">
                    <label className="block text-xs font-medium text-slate-200">Headline</label>
                    <button
                      type="button"
                      onClick={() => regenerateSection('headline')}
                      disabled={Boolean(regeneratingTarget) || loading}
                      title="Rewrite headline"
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-cyan-300/25 bg-cyan-300/10 px-2.5 py-1 text-[0.72rem] font-semibold text-cyan-100 transition hover:border-cyan-300/45 hover:bg-cyan-300/16 disabled:cursor-not-allowed"
                    >
                      {regeneratingTarget === 'headline' ? (
                        <svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25"/><path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" className="opacity-75"/></svg>
                      ) : (
                        <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" /></svg>
                      )}
                      Rewrite
                    </button>
                  </div>
                  <div className="ml-auto flex min-w-0 items-center gap-2">
                    {getFieldWarning('headline') && (
                      <span className={`min-w-0 text-xs font-semibold ${getFieldWarning('headline')?.level === 'critical' ? 'text-red-400' : 'text-amber-400'}`}>
                        Check: {getFieldWarning('headline')?.message}
                      </span>
                    )}
                    <span className="shrink-0 text-xs text-slate-400">{getFieldStats('headline').chars}/{CONTENT_LIMITS.headline.maxChars}</span>
                  </div>
                </div>
                <input
                  type="text"
                  value={data.headline}
                  onFocus={rememberEditStart}
                  onBlur={() => commitEdit()}
                  onChange={(e) => updateField('headline', e.target.value)}
                  className={`w-full rounded-2xl px-3 py-2 text-sm text-white placeholder:text-slate-400 outline-none transition ${
                    getFieldWarning('headline')?.level === 'critical'
                      ? 'border-2 border-red-500/50 bg-red-950/20 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                      : getFieldWarning('headline')?.level === 'warning'
                      ? 'border-2 border-amber-500/50 bg-amber-950/20 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20'
                      : 'border border-white/15 bg-white/10 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20'
                  }`}
                  placeholder={FIELD_PLACEHOLDERS.headline}
                />
              </div>

              <div className="lg:col-span-2">
                <div className="mb-1.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                  <div className="flex min-w-0 shrink-0 items-center gap-2">
                    <label className="block text-xs font-medium text-slate-200">Details</label>
                    <button
                      type="button"
                      onClick={() => regenerateSection('details')}
                      disabled={Boolean(regeneratingTarget) || loading}
                      title="Improve details"
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-cyan-300/25 bg-cyan-300/10 px-2.5 py-1 text-[0.72rem] font-semibold text-cyan-100 transition hover:border-cyan-300/45 hover:bg-cyan-300/16 disabled:cursor-not-allowed"
                    >
                      {regeneratingTarget === 'details' ? (
                        <svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25"/><path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" className="opacity-75"/></svg>
                      ) : (
                        <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" /></svg>
                      )}
                      Improve
                    </button>
                  </div>
                  <div className="ml-auto flex min-w-0 items-center gap-2">
                    {getFieldWarning('details') && (
                      <span className={`min-w-0 text-xs font-semibold ${getFieldWarning('details')?.level === 'critical' ? 'text-red-400' : 'text-amber-400'}`}>
                        Check: {getFieldWarning('details')?.message}
                      </span>
                    )}
                    <span className="shrink-0 text-xs text-slate-400">{getFieldStats('details').chars}/{CONTENT_LIMITS.details.maxChars}</span>
                  </div>
                </div>
                <textarea
                  value={data.details}
                  onFocus={rememberEditStart}
                  onBlur={() => commitEdit()}
                  onChange={(e) => updateField('details', e.target.value)}
                  className={`h-20 w-full resize-none rounded-2xl px-3 py-2 text-sm text-white placeholder:text-slate-400 outline-none transition ${
                    getFieldWarning('details')?.level === 'critical'
                      ? 'border-2 border-red-500/50 bg-red-950/20 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                      : getFieldWarning('details')?.level === 'warning'
                      ? 'border-2 border-amber-500/50 bg-amber-950/20 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20'
                      : 'border border-white/15 bg-white/10 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20'
                  }`}
                  placeholder={FIELD_PLACEHOLDERS.details}
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <label className="block text-xs font-medium text-slate-200">Call to action</label>
              <button
                type="button"
                onClick={() => regenerateSection('cta')}
                disabled={Boolean(regeneratingTarget) || loading}
                title="Refresh call to action"
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-cyan-300/25 bg-cyan-300/10 px-2.5 py-1 text-[0.72rem] font-semibold text-cyan-100 transition hover:border-cyan-300/45 hover:bg-cyan-300/16 disabled:cursor-not-allowed"
              >
                {regeneratingTarget === 'cta' ? (
                  <svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25"/><path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" className="opacity-75"/></svg>
                ) : (
                  <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" /></svg>
                )}
                Refresh
              </button>
                  </div>
                  <div className="flex items-center gap-2">
                    {getFieldWarning('cta') && (
                      <span className={`text-xs font-semibold ${getFieldWarning('cta')?.level === 'critical' ? 'text-red-400' : 'text-amber-400'}`}>
                        Check: {getFieldWarning('cta')?.message}
                      </span>
                    )}
                    <span className="text-xs text-slate-400">{getFieldStats('cta').chars}/{CONTENT_LIMITS.cta.maxChars}</span>
                  </div>
                </div>
                <input
                  type="text"
                  value={data.cta}
                  onFocus={rememberEditStart}
                  onBlur={() => commitEdit()}
                  onChange={(e) => updateField('cta', e.target.value)}
                  className={`w-full rounded-2xl px-3 py-2 text-sm text-white placeholder:text-slate-400 outline-none transition ${
                    getFieldWarning('cta')?.level === 'critical'
                      ? 'border-2 border-red-500/50 bg-red-950/20 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                      : getFieldWarning('cta')?.level === 'warning'
                      ? 'border-2 border-amber-500/50 bg-amber-950/20 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20'
                      : 'border border-white/15 bg-white/10 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20'
                  }`}
                  placeholder={FIELD_PLACEHOLDERS.cta}
                />
              </div>

              <div className="lg:col-span-2">
                <label className="mb-2 block text-xs font-medium text-slate-200">Creative refresh</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => regenerateSection('image')}
                    disabled={Boolean(regeneratingTarget) || loading}
                    title="Remake the image"
                    className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-cyan-300/45 hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {regeneratingTarget === 'image' ? (
                      <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25"/><path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" className="opacity-75"/></svg>
                    ) : (
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" /></svg>
                    )}
                    {regeneratingTarget === 'image' ? 'Remaking...' : 'Remake Image'}
                  </button>
                  <button
                    type="button"
                    onClick={() => regenerateSection('all')}
                    disabled={Boolean(regeneratingTarget) || loading}
                    title="Try another version of the full design"
                    className="flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-200 transition hover:border-violet-400/50 hover:bg-violet-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {regeneratingTarget === 'all' ? (
                      <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25"/><path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" className="opacity-75"/></svg>
                    ) : (
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" /></svg>
                    )}
                    {regeneratingTarget === 'all' ? 'Refreshing...' : 'Try another version'}
                  </button>
                </div>
              </div>

              {isImportDesign && (
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3 lg:col-span-2">
                  <div className="mb-3 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-200">Imported image fit</label>
                      <DarkDropdown
                        value={data.importImageFit || 'cover'}
                        onChange={updateImportImageFit}
                        options={IMAGE_FIT_OPTIONS}
                        ariaLabel="Imported image fit"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={centerImportedImage}
                      className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                    >
                      Center Image
                    </button>
                    <button
                      type="button"
                      onClick={snapImportedImageToCanvas}
                      className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                    >
                      Snap to Canvas
                    </button>
                  </div>
                  <label className="mb-2 block text-xs font-medium text-slate-200">Enhancement tools</label>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                    {ENHANCEMENT_CONTROLS.map(({ action, label }) => {
                      const isEnhancing = enhancingAction === action;
                      return (
                        <button
                          key={action}
                          type="button"
                          onClick={() => requestEnhancement(action)}
                          disabled={Boolean(enhancingAction) || loading}
                          className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-cyan-300/45 hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isEnhancing ? 'Working...' : label}
                        </button>
                      );
                    })}
                  </div>

                  {enhancementSuggestions.length > 0 && (
                    <div className="mt-5 space-y-3">
                      {enhancementSuggestions.map((suggestion) => (
                        <div key={suggestion.id} className="rounded-3xl border border-white/10 bg-slate-950/50 p-4">
                          <div className="flex flex-col gap-3">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <h4 className="text-sm font-semibold text-white">{suggestion.title}</h4>
                                <p className="text-xs text-slate-400">Preview only. Apply when you like it.</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => dismissEnhancementSuggestion(suggestion.id)}
                                className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15"
                              >
                                Dismiss
                              </button>
                            </div>

                            {suggestion.imageUrl && (
                              <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/5">
                                <img src={suggestion.imageUrl} alt="Generated matching background suggestion" className="h-36 w-full object-cover" />
                              </div>
                            )}

                            {suggestion.imagePrompt && (
                              <p className="text-xs text-slate-300">{suggestion.imagePrompt}</p>
                            )}

                            {(suggestion.headline || suggestion.details || suggestion.cta) && (
                              <div className="space-y-2 text-sm text-slate-200">
                                {suggestion.headline && <p><span className="font-semibold text-white">Headline:</span> {suggestion.headline}</p>}
                                {suggestion.details && <p><span className="font-semibold text-white">Details:</span> {suggestion.details}</p>}
                                {suggestion.cta && <p><span className="font-semibold text-white">CTA:</span> {suggestion.cta}</p>}
                              </div>
                            )}

                            {suggestion.variations && (
                              <div className="space-y-3">
                                {suggestion.variations.map((variation, index) => (
                                  <div key={`${suggestion.id}-${index}`} className="rounded-2xl border border-white/10 bg-white/5 p-3">
                                    <div className="space-y-1 text-sm text-slate-200">
                                      <p><span className="font-semibold text-white">Headline:</span> {variation.headline}</p>
                                      <p><span className="font-semibold text-white">Details:</span> {variation.details}</p>
                                      <p><span className="font-semibold text-white">CTA:</span> {variation.cta}</p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => applyEnhancementSuggestion(suggestion, index)}
                                      className="mt-3 rounded-full bg-cyan-400/20 px-3 py-2 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-400/30"
                                    >
                                      Apply Variation
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}

                            {!suggestion.variations && (
                              <button
                                type="button"
                                onClick={() => applyEnhancementSuggestion(suggestion)}
                                className="rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-4 py-2 text-sm font-semibold text-white shadow-[0_18px_55px_rgba(56,189,248,0.18)] transition hover:scale-[1.01]"
                              >
                                Apply Suggestion
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="rounded-2xl border border-cyan-300/15 bg-slate-950/45 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] lg:col-span-2">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-white">Live preview controls</h4>
                    <p className="text-xs text-slate-400">Fine-tune layout, type and image balance before exporting.</p>
                  </div>
                  <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2 py-1 text-xs font-semibold text-cyan-100">Updates preview</span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-2 text-slate-200">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                      <span>Headline Size</span>
                      <span>{Math.round(preferences.headlineScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.8}
                      max={1.3}
                      step={0.01}
                      value={preferences.headlineScale}
                      onChange={(e) => updatePreferences('headlineScale', Number(e.target.value))}
                      className="w-full accent-cyan-500"
                    />
                  </label>
                  <label className="space-y-2 text-slate-200">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                      <span>Details Size</span>
                      <span>{Math.round(preferences.detailScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.8}
                      max={1.3}
                      step={0.01}
                      value={preferences.detailScale}
                      onChange={(e) => updatePreferences('detailScale', Number(e.target.value))}
                      className="w-full accent-cyan-500"
                    />
                  </label>
                  <label className="space-y-2 text-slate-200">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                      <span>CTA Size</span>
                      <span>{Math.round(preferences.ctaScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.8}
                      max={1.3}
                      step={0.01}
                      value={preferences.ctaScale}
                      onChange={(e) => updatePreferences('ctaScale', Number(e.target.value))}
                      className="w-full accent-cyan-500"
                    />
                  </label>
                  <label className="space-y-2 text-slate-200">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                      <span>CTA Width</span>
                      <span>{preferences.ctaWidthPercent}%</span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={100}
                      step={1}
                      value={preferences.ctaWidthPercent}
                      onChange={(e) => updatePreferences('ctaWidthPercent', Number(e.target.value))}
                      className="w-full accent-cyan-500"
                    />
                  </label>
                  <label className="space-y-2 text-slate-200">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                      <span>Content Spacing</span>
                      <span>{Math.round(preferences.contentPaddingScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.8}
                      max={1.2}
                      step={0.01}
                      value={preferences.contentPaddingScale}
                      onChange={(e) => updatePreferences('contentPaddingScale', Number(e.target.value))}
                      className="w-full accent-cyan-500"
                    />
                  </label>
                  <label className="space-y-2 text-slate-200">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                      <span>Stack Gap</span>
                      <span>{Math.round(preferences.stackGapScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.75}
                      max={1.3}
                      step={0.01}
                      value={preferences.stackGapScale}
                      onChange={(e) => updatePreferences('stackGapScale', Number(e.target.value))}
                      className="w-full accent-cyan-500"
                    />
                  </label>
                  <label className="space-y-2 text-slate-200">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                      <span>Button Gap</span>
                      <span>{Math.round(preferences.ctaGapScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.8}
                      max={1.4}
                      step={0.01}
                      value={preferences.ctaGapScale}
                      onChange={(e) => updatePreferences('ctaGapScale', Number(e.target.value))}
                      className="w-full accent-cyan-500"
                    />
                  </label>
                  <label className="space-y-2 text-slate-200">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                      <span>Image Height</span>
                      <span>{Math.round(preferences.imageHeightScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.85}
                      max={1.2}
                      step={0.01}
                      value={preferences.imageHeightScale}
                      onChange={(e) => updatePreferences('imageHeightScale', Number(e.target.value))}
                      className="w-full accent-cyan-500"
                    />
                  </label>
                  <label className="space-y-2 text-slate-200">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                      <span>Corner Radius</span>
                      <span>{preferences.cornerRadius}px</span>
                    </div>
                    <input
                      type="range"
                      min={8}
                      max={64}
                      step={1}
                      value={preferences.cornerRadius}
                      onChange={(e) => updatePreferences('cornerRadius', Number(e.target.value))}
                      className="w-full accent-cyan-500"
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>

          <CampaignGenerator
            data={{
              ...data,
              imageUrl: finalImageSrc || data.imageUrl,
              generatedImage: finalImageSrc || data.generatedImage,
              finalImageSrc,
            }}
            brandKit={activeBrandKit}
          />

          {/* Export Panel */}
          <div ref={exportPanelRef} className="relative rounded-2xl border border-cyan-300/15 bg-slate-950/55 p-4 shadow-[0_18px_45px_rgba(15,23,42,0.18)] backdrop-blur-3xl" data-tour="export-tools">
            <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-white"><span className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-200/10 text-xs text-amber-100">X</span> Export options</h3>
            <ExportPreviewThumbnail
              sourceRef={flyerRef}
              refreshKey={`${exportFormat}:${data.finalImageSrc || data.imageUrl || data.generatedImage || ''}:${data.headline}:${data.details}:${data.cta}:${activeBrandKit.accentColor}`}
            />

            {/* Format Selector */}
            <div className="relative z-20 mb-4">
              <label className="mb-2 block text-xs font-medium text-slate-200">Export format</label>
              <DarkDropdown
                value={exportFormat}
                onChange={(value) => {
                  const nextExportFormat = value as ExportFormat;
                  commitHistory(createSnapshot(), createSnapshot({ exportFormat: nextExportFormat }));
                }}
                options={EXPORT_FORMAT_OPTIONS}
                ariaLabel="Export format"
                onOpenChange={setExportFormatMenuOpen}
              />
            </div>

            <div
              className={`grid gap-3 transition duration-200 sm:grid-cols-2 ${
                exportFormatMenuOpen ? 'pointer-events-none translate-y-1 opacity-0' : 'opacity-100'
              }`}
              aria-hidden={exportFormatMenuOpen}
            >
              <button
                onClick={exportPNG}
                disabled={exportFormatMenuOpen}
                className="premium-flat-primary min-h-11 rounded-full px-4 py-2.5 text-sm font-semibold"
              >
                Download PNG
              </button>
              <button
                onClick={exportPDF}
                disabled={exportFormatMenuOpen}
                className="premium-flat-primary min-h-11 rounded-full px-4 py-2.5 text-sm font-semibold"
              >
                Download PDF
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              disabled={exportFormatMenuOpen}
              className={`premium-flat-secondary mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold ${
                exportFormatMenuOpen ? 'pointer-events-none translate-y-1 opacity-0' : 'opacity-100'
              }`}
            >
              <Share2 className="h-4 w-4" />
              Share design
            </button>
          </div>
        </div>
        )}
        </div>

        {/* Preview Panel */}
        <div className="min-w-0 max-w-full xl:sticky xl:top-4" data-tour="manual-editing">
          <div className="rounded-2xl border border-white/10 bg-[linear-gradient(145deg,rgba(15,23,42,0.72),rgba(17,24,39,0.54))] p-4 shadow-[0_18px_45px_rgba(15,23,42,0.22)] backdrop-blur-3xl">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-semibold text-white"><span className="flex h-7 w-7 items-center justify-center rounded-xl bg-cyan-300/10 text-xs text-cyan-100">P</span> Live preview</h3>
              <button
                type="button"
                onClick={() => { setCanvasMode((m) => !m); if (canvasMode) setCanvasSelectedEl(null); }}
                className={`flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold transition sm:min-h-0 sm:py-1 ${
                  canvasMode
                    ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.2)]'
                    : 'border-white/15 bg-white/8 text-slate-300 hover:bg-white/[0.12] hover:text-white'
                }`}
                title={canvasMode ? 'Exit canvas editing mode' : 'Enter canvas editing mode'}
              >
                {canvasMode ? (
                  <>
                    <svg viewBox="0 0 14 14" fill="none" className="h-3 w-3"><path d="M2 7l4 4 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    Done
                  </>
                ) : (
                  <>
                    <svg viewBox="0 0 14 14" fill="none" className="h-3 w-3"><path d="M9.5 2.5l2 2L4 12H2v-2L9.5 2.5zM8 4l2 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    Canvas edit
                  </>
                )}
              </button>
            </div>
            <input
              ref={imageUploadRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleDesignImageUpload}
              className="hidden"
            />
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <div className="relative">
                {canvasMode && canvasSelectedEl && (
                  <CanvasToolbar
                    selectedElement={canvasSelectedEl}
                    canvasStyles={activeCanvasStyles}
                    imageHeightScale={preferences.imageHeightScale}
                    onTextStyleChange={updateCanvasStyle}
                    onImageHeightChange={(s: number) => updatePreferences('imageHeightScale', s)}
                    onRegenerateImage={() => regenerateSection('image')}
                    onReplaceImage={openImageUpload}
                    flyerRef={flyerRef}
                    isRegenerating={regeneratingTarget === 'image'}
                    hasImage={hasImage}
                  />
                )}
              <div
                id="flyerRef"
                ref={flyerRef}
                data-canvas-mode={canvasMode ? '' : undefined}
                data-image-src-missing={!loading && Boolean(data.imagePrompt) && !isImportDesign && !finalImageSrc ? 'true' : undefined}
                className="flyer-card relative mx-auto overflow-hidden rounded-2xl bg-white shadow-[0_22px_65px_rgba(15,23,42,0.32)]"
                onClickCapture={(event) => {
                  const target = event.target as HTMLElement;
                  if (target.closest('input, textarea, button, [data-resize-handle]')) return;
                  if (target.closest('.flyer-image-area')) {
                    if (canvasMode) { event.stopPropagation(); setCanvasSelectedEl('image'); return; }
                    openImageUpload();
                    return;
                  }
                  if (canvasMode) {
                    const dragId = (target.closest('[data-drag-id]') as HTMLElement | null)?.dataset.dragId;
                    if (dragId === 'headline' || dragId === 'details' || dragId === 'cta') {
                      setCanvasSelectedEl(dragId as CanvasElementType);
                    } else if (!target.closest('[data-drag-id]')) {
                      setCanvasSelectedEl(null);
                    }
                  }
                }}
                style={{
                  fontFamily: FONT_STYLES[activeBrandKit.fontStyle] ?? FONT_STYLES.modern,
                  containerType: 'inline-size',
                  boxSizing: 'border-box',
                  width: `min(100%, ${exportFormatConfig.previewWidth}px)`,
                  aspectRatio: `${exportFormatConfig.width} / ${exportFormatConfig.height}`,
                  borderRadius: 'var(--flyer-radius)',
                  ...typographyVars,
                }}
              >
                <style>{`${flyerLayoutStyles} ${imageSafeAreaStyles} ${canvasOverrideCSS} ${canvasSelectionCSS} .flyer-card .flyer-image-area { cursor: pointer; height: ${previewImageSectionHeight}; min-height: ${previewImageSectionHeight}; max-height: ${previewImageSectionHeight}; flex: 0 0 ${previewImageSectionHeight}; } .flyer-card .flyer-image-area img { display: block; width: 100%; height: 100%; max-width: 100%; max-height: none; object-fit: contain; opacity: 1; visibility: visible; position: relative; z-index: 1; } .flyer-card .flyer-image-area[data-image-error="true"] img, .flyer-card[data-image-src-missing="true"] .flyer-image-area > * { display: none !important; } .flyer-card .flyer-image-area[data-image-error="true"]::after, .flyer-card[data-image-src-missing="true"] .flyer-image-area::after { content: "Image could not be loaded. Try regenerating or uploading another image."; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 1rem; background: #e2e8f0; color: #334155; font-size: 0.875rem; font-weight: 700; text-align: center; z-index: 20; } .flyer-card[data-image-src-missing="true"] .flyer-image-area::after { content: "Generate or upload an image to preview it here."; }`}</style>
                {!layers.image.visible && Boolean(data.importedImageUrl) && (
                  <style>{`.flyer-card .flyer-image-area img { display: none !important; }`}</style>
                )}
                {renderFlyerContent()}
              </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="pointer-events-none fixed left-[-10000px] top-0" aria-hidden="true">
        <div
          ref={exportFlyerRef}
          data-image-src-missing={!loading && Boolean(data.imagePrompt) && !isImportDesign && !finalImageSrc ? 'true' : undefined}
          className="flyer-card relative overflow-hidden rounded-none"
          style={{
            fontFamily: FONT_STYLES[activeBrandKit.fontStyle] ?? FONT_STYLES.modern,
            containerType: 'inline-size',
            boxSizing: 'border-box',
            width: `${exportFormatConfig.width}px`,
            height: `${exportFormatConfig.height}px`,
            background: EXPORT_SAFE_BACKGROUND,
            ...exportTypographyVars,
          }}
        >
          <style>{`${flyerLayoutStyles} ${imageSafeAreaStyles} .flyer-card .flyer-image-area { height: ${exportImageSectionHeight}; min-height: ${exportImageSectionHeight}; max-height: ${exportImageSectionHeight}; flex: 0 0 ${exportImageSectionHeight}; } .flyer-card .flyer-image-area img { display: block; width: 100%; height: 100%; max-width: 100%; max-height: none; object-fit: contain; opacity: 1; visibility: visible; position: relative; z-index: 1; } .flyer-card .flyer-image-area[data-image-error="true"] img, .flyer-card[data-image-src-missing="true"] .flyer-image-area > * { display: none !important; } .flyer-card .flyer-image-area[data-image-error="true"]::after, .flyer-card[data-image-src-missing="true"] .flyer-image-area::after { content: "Image could not be loaded. Try regenerating or uploading another image."; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 1rem; background: #e2e8f0; color: #334155; font-size: 0.875rem; font-weight: 700; text-align: center; z-index: 20; } .flyer-card[data-image-src-missing="true"] .flyer-image-area::after { content: "Generate or upload an image to preview it here."; }`}</style>
          {!layers.image.visible && Boolean(data.importedImageUrl) && (
            <style>{`.flyer-card .flyer-image-area img { display: none !important; }`}</style>
          )}
          {renderFlyerContent(exportFlyerRef, true)}
        </div>
      </div>
      <ShareModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        shareLink={shareLink}
        caption={shareCaption}
        publicShareEnabled={publicShareEnabled}
        onTogglePublic={handlePublicShareToggle}
        onCopy={copyToClipboard}
        onDownload={() => { void exportPNG(); }}
        copyStatus={shareCopyStatus}
        onLoadFailure={showInlineError}
      />
    </div>
  );
}

const ImportEnhanceCanvas = ({ editingField, data, handleFieldChange, stopEditing, handleKeyDown, startEditing, openImageUpload, openSupportImageUpload, brandKit, layout, setLayout, onLayoutCommit, flyerRef }: any) => {
  const layerSettings = useContext(LayerSettingsContext);
  const imageLayer = layerSettings.image;
  const supportImageLayer = layerSettings.supportImage;
  const shapeLayer = layerSettings.shape;
  const importedImageUrl = data.importedImageUrl;
  const supportImageUrl = data.supportImageUrl;
  const objectFit = data.importImageFit === 'stretch' ? 'fill' : data.importImageFit || 'cover';

  return (
    <div data-drag-boundary="import-canvas" className="relative h-full w-full overflow-hidden bg-slate-100 text-slate-950">
      {importedImageUrl && imageLayer.visible && (
        <DraggableControl id="image" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} resizable className="flyer-image-area absolute left-0 top-0 rounded-xl">
          <div
            role="button"
            tabIndex={0}
            onClick={openImageUpload}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') openImageUpload();
            }}
            className="block overflow-hidden rounded-xl border border-white/20 bg-white/10 p-0 shadow-[0_18px_55px_rgba(15,23,42,0.22)]"
            style={{
              width: '100%',
              height: '100%',
            }}
            aria-label="Replace imported image"
          >
            <img src={importedImageUrl} alt="Imported design" className="block h-full w-full select-none" style={{ objectFit }} draggable={false} />
          </div>
        </DraggableControl>
      )}

      {supportImageUrl && supportImageLayer.visible && (
        <DraggableControl id="supportImage" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} resizable className="absolute left-6 top-6 rounded-xl">
          <div
            role="button"
            tabIndex={0}
            onClick={openSupportImageUpload}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') openSupportImageUpload();
            }}
            className="block overflow-hidden rounded-xl border border-white/30 bg-white/10 p-0 shadow-[0_18px_55px_rgba(15,23,42,0.25)]"
            style={{ width: `${layout.supportImage.size ?? DEFAULT_LAYOUT.supportImage.size}px` }}
            aria-label="Replace added picture"
          >
            <img src={supportImageUrl} alt="Added picture layer" className="block h-auto w-full select-none object-contain" draggable={false} />
          </div>
        </DraggableControl>
      )}

      {shapeLayer.visible && (
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/35"
          style={{ zIndex: shapeLayer.zIndex }}
        />
      )}

      <DraggableControl id="headline" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className="absolute left-[8%] top-[14%] max-w-[84%] rounded">
        {editingField === 'headline' ? (
          <input
            type="text"
            value={data.headline}
            placeholder={FIELD_PLACEHOLDERS.headline}
            onChange={(e) => handleFieldChange('headline', e.target.value)}
            onBlur={stopEditing}
            onKeyDown={(e) => handleKeyDown(e, 'headline')}
            className={`w-full bg-transparent text-[length:var(--flyer-headline-size)] ${TEXT_FIT_CLASS} font-black leading-[var(--flyer-headline-leading)] text-white outline-none drop-shadow-[0_3px_10px_rgba(0,0,0,0.55)]`}
            ref={focusWithoutScroll}
          />
        ) : (
          <h2
            className={`cursor-pointer rounded px-2 py-1 text-[length:var(--flyer-headline-size)] ${TEXT_FIT_CLASS} font-black leading-[var(--flyer-headline-leading)] text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.55)] transition hover:bg-white/10`}
            onClick={() => startEditing('headline')}
          >
            <span className={data.headline ? '' : 'text-white/60'}>{data.headline || FIELD_PLACEHOLDERS.headline}</span>
          </h2>
        )}
      </DraggableControl>

      <DraggableControl id="details" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className="absolute left-[8%] top-[46%] max-w-[80%] rounded">
        {editingField === 'details' ? (
          <textarea
            value={data.details}
            placeholder={FIELD_PLACEHOLDERS.details}
            onChange={(e) => handleFieldChange('details', e.target.value)}
            onBlur={stopEditing}
            onKeyDown={(e) => handleKeyDown(e, 'details')}
            rows={3}
            className={`w-full resize-none bg-transparent text-[length:var(--flyer-detail-size)] ${TEXT_FIT_CLASS} font-semibold leading-[var(--flyer-detail-leading)] text-white outline-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)]`}
            ref={focusWithoutScroll}
          />
        ) : (
          <p
            className={`cursor-pointer rounded px-2 py-1 text-[length:var(--flyer-detail-size)] ${TEXT_FIT_CLASS} font-semibold leading-[var(--flyer-detail-leading)] text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)] transition hover:bg-white/10`}
            onClick={() => startEditing('details')}
          >
            <span className={data.details ? '' : 'text-white/60'}>{data.details || FIELD_PLACEHOLDERS.details}</span>
          </p>
        )}
      </DraggableControl>

      <DraggableControl id="cta" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className="absolute bottom-[8%] left-[8%] rounded-full">
        {editingField === 'cta' ? (
          <input
            type="text"
            value={data.cta}
            placeholder={FIELD_PLACEHOLDERS.cta}
            onChange={(e) => handleFieldChange('cta', e.target.value)}
            onBlur={stopEditing}
            onKeyDown={(e) => handleKeyDown(e, 'cta')}
            className={`rounded-full border border-white/30 px-[var(--flyer-cta-x)] py-[var(--flyer-cta-y)] max-w-[var(--flyer-cta-max-width)] text-[length:var(--flyer-cta-size)] ${TEXT_FIT_CLASS} font-bold text-white outline-none leading-[var(--flyer-cta-leading)]`}
            style={{ backgroundColor: brandKit.accentColor }}
            ref={focusWithoutScroll}
          />
        ) : (
          <button
            className={`rounded-full border border-white/30 px-[var(--flyer-cta-x)] py-[var(--flyer-cta-y)] max-w-[var(--flyer-cta-max-width)] text-[length:var(--flyer-cta-size)] ${TEXT_FIT_CLASS} inline-flex items-center justify-center text-center font-bold text-white shadow-[0_14px_40px_rgba(15,23,42,0.25)] transition hover:opacity-90 leading-[var(--flyer-cta-leading)]`}
            style={{ backgroundColor: brandKit.accentColor }}
            onClick={() => startEditing('cta')}
          >
            <span className={data.cta ? '' : 'text-white/80'}>{data.cta || FIELD_PLACEHOLDERS.cta}</span>
          </button>
        )}
      </DraggableControl>
    </div>
  );
};

// Template Components
const BrandLogo = ({ brandKit, layout, setLayout, onLayoutCommit, flyerRef }: {
  brandKit: BrandKit;
  layout: LayoutState;
  setLayout: LayoutSetter;
  onLayoutCommit: (previousLayout: LayoutState, nextLayout: LayoutState) => void;
  flyerRef: RefObject<HTMLDivElement | null>;
}) => {
  if (!brandKit.logoUrl) return null;

  return (
    <DraggableControl id="logo" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} resizable className="mx-auto mb-3 w-fit rounded-2xl">
      <div
        className="flex items-center justify-center overflow-hidden rounded-2xl border border-white/20 bg-white/15 p-1 shadow-lg"
        style={{
          width: `${layout.logo.size ?? DEFAULT_LAYOUT.logo.size}px`,
          height: `${layout.logo.size ?? DEFAULT_LAYOUT.logo.size}px`,
        }}
      >
        <img src={brandKit.logoUrl} alt={`${brandKit.businessName || 'Brand'} logo`} className="h-full w-full rounded-xl object-contain" />
      </div>
    </DraggableControl>
  );
};

const DefaultFlyer = ({ editingField, data, handleFieldChange, stopEditing, handleKeyDown, startEditing, loading, initialData, imageSectionHeight, hasImage, headlineSize, detailSize, ctaTextSize, contentPadding, stackSpacing, ctaSpacing, ctaPadding, finalImageSrc, setImageLoaded, brandKit, layout, setLayout, onLayoutCommit, flyerRef }: any) => {
  return (
  <>
    <div className="absolute inset-0 pointer-events-none">
      <div className="absolute top-4 left-4 h-20 w-20 rounded-full bg-cyan-300/15 blur-3xl" />
      <div className="absolute bottom-6 right-6 h-24 w-24 rounded-full bg-violet-400/10 blur-3xl" />
    </div>
    <div className="relative z-10 h-full flex flex-col">
      <div data-drag-boundary="header" className="flyer-header relative z-40 text-white px-5 py-4 text-center" style={{ background: `linear-gradient(to right, ${brandKit.primaryColor}, ${brandKit.secondaryColor})` }}>
        <BrandLogo brandKit={brandKit} layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} />
        {editingField === 'header' ? (
          <input
            type="text"
            value={data.header}
            onChange={(e) => handleFieldChange('header', e.target.value)}
            onBlur={stopEditing}
            onKeyDown={(e) => handleKeyDown(e, 'header')}
            className="bg-transparent border-none outline-none text-[length:var(--flyer-header-size)] font-semibold uppercase tracking-[0.35em] text-white/90 text-center w-full"
            ref={focusWithoutScroll}
          />
        ) : (
          <h1
            className="text-[length:var(--flyer-header-size)] font-semibold uppercase tracking-[0.35em] text-white/90 cursor-pointer hover:bg-white/10 rounded px-2 py-1 transition-colors"
            onClick={() => startEditing('header')}
          >
            {data.header}
          </h1>
        )}
      </div>

      <div
        className="generated-hero-image-block flyer-image-area relative z-10 w-full flex-none overflow-hidden bg-slate-100"
        style={{
          width: '100%',
          height: imageSectionHeight,
          minHeight: imageSectionHeight,
          maxHeight: imageSectionHeight,
          flexBasis: imageSectionHeight,
          flexShrink: 0,
          overflow: 'hidden',
        }}
      >
        <img
          src={finalImageSrc}
          alt="Generated flyer visual"
          crossOrigin="anonymous"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center 43%',
            transform: 'scale(0.93)',
            transformOrigin: 'center',
            display: 'block',
          }}
          onLoad={() => setImageLoaded(true)}
        />
      </div>

      <div data-drag-boundary="content" className={`relative z-30 flex-1 ${contentPadding} flex flex-col justify-between bg-white/90 text-slate-900`}>
        <div className={stackSpacing}>
          <DraggableControl id="headline" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className="rounded">
          {editingField === 'headline' ? (
            <input
              type="text"
              value={data.headline}
              onChange={(e) => handleFieldChange('headline', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'headline')}
              className={`${headlineSize} ${TEXT_FIT_CLASS} font-bold leading-[var(--flyer-headline-leading)] text-slate-950 bg-transparent border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <h2
              className={`${headlineSize} ${TEXT_FIT_CLASS} font-bold leading-[var(--flyer-headline-leading)] text-slate-950 cursor-pointer hover:bg-slate-100 rounded px-2 py-1 transition-colors`}
              onClick={() => startEditing('headline')}
            >
              {data.headline}
            </h2>
          )}
          </DraggableControl>
          <DraggableControl id="details" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className="rounded">
          {editingField === 'details' ? (
            <textarea
              value={data.details}
              onChange={(e) => handleFieldChange('details', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'details')}
              className={`${detailSize} ${TEXT_FIT_CLASS} leading-[var(--flyer-detail-leading)] text-slate-700 bg-transparent border-none outline-none resize-none`}
              rows={4}
              ref={focusWithoutScroll}
            />
          ) : (
            <p
              className={`${detailSize} ${TEXT_FIT_CLASS} leading-[var(--flyer-detail-leading)] text-slate-700 cursor-pointer hover:bg-slate-100 rounded px-2 py-1 transition-colors`}
              onClick={() => startEditing('details')}
            >
              {data.details}
            </p>
          )}
          </DraggableControl>
        </div>
        <DraggableControl id="cta" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className={`${ctaSpacing} rounded-full`}>
          {editingField === 'cta' ? (
            <input
              type="text"
              value={data.cta}
              onChange={(e) => handleFieldChange('cta', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'cta')}
              className={`w-full ${TEXT_FIT_CLASS} rounded-full bg-slate-950 ${ctaPadding} ${ctaTextSize} font-semibold text-white shadow-[0_14px_40px_rgba(15,23,42,0.25)] transition hover:opacity-90 border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <button
              className={`w-full ${TEXT_FIT_CLASS} rounded-full ${ctaPadding} ${ctaTextSize} font-semibold text-white shadow-[0_14px_40px_rgba(15,23,42,0.25)] transition hover:opacity-90 cursor-pointer`}
              style={{ backgroundColor: brandKit.accentColor }}
              onClick={() => startEditing('cta')}
            >
              {data.cta}
            </button>
          )}
        </DraggableControl>
      </div>
    </div>
  </>
  );
};

const LuxuryFlyer = ({ editingField, data, handleFieldChange, stopEditing, handleKeyDown, startEditing, loading, initialData, imageSectionHeight, hasImage, headlineSize, detailSize, ctaTextSize, contentPadding, stackSpacing, ctaSpacing, ctaPadding, setImageLoaded, brandKit, layout, setLayout, onLayoutCommit, flyerRef }: any) => (
  <>
    <div className="absolute inset-0 pointer-events-none">
      <div className="absolute top-4 left-4 h-20 w-20 rounded-full bg-amber-300/15 blur-3xl" />
      <div className="absolute bottom-6 right-6 h-24 w-24 rounded-full bg-slate-600/10 blur-3xl" />
    </div>
    <div className="relative z-10 h-full flex flex-col">
      <div data-drag-boundary="header" className="flyer-header relative z-40 text-white px-6 py-6 text-center" style={{ background: `linear-gradient(to right, ${brandKit.primaryColor}, ${brandKit.secondaryColor})` }}>
        <BrandLogo brandKit={brandKit} layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} />
        {editingField === 'header' ? (
          <input
            type="text"
            value={data.header}
            onChange={(e) => handleFieldChange('header', e.target.value)}
            onBlur={stopEditing}
            onKeyDown={(e) => handleKeyDown(e, 'header')}
            className="bg-transparent border-none outline-none text-[length:var(--flyer-header-size)] font-bold uppercase tracking-[0.2em] text-white text-center w-full"
            ref={focusWithoutScroll}
          />
        ) : (
          <h1
            className="text-[length:var(--flyer-header-size)] font-bold uppercase tracking-[0.2em] text-white cursor-pointer hover:bg-white/10 rounded px-2 py-1 transition-colors"
            onClick={() => startEditing('header')}
          >
            {data.header}
          </h1>
        )}
      </div>

      <div
        className="flyer-image-area relative z-10 overflow-hidden bg-slate-100 flex items-center justify-center p-4"
        style={{ height: imageSectionHeight }}
      >
        {loading ? (
          <div className="text-center text-slate-500">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-slate-200">
              <svg className="h-8 w-8 animate-spin text-slate-400" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            </div>
            <p className="text-sm">Creating image...</p>
          </div>
        ) : data.imageUrl ? (
          <img
            src={data.imageUrl}
            alt="Generated visual"
            className="h-full w-full object-cover"
            onLoad={(event) => {
              setImageLoaded(true);
              event.currentTarget.closest('.flyer-image-area')?.removeAttribute('data-image-error');
            }}
            onError={(event) => {
              console.error('Generated image failed to load in flyer preview.', { src: event.currentTarget.src });
              event.currentTarget.closest('.flyer-image-area')?.setAttribute('data-image-error', 'true');
            }}
          />
        ) : (
          <div className="text-center text-slate-500">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-slate-200">
              <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            </div>
            <p className="text-sm">{data.imagePrompt ? 'Image could not be loaded. Try remaking it.' : 'Image Placeholder'}</p>
          </div>
        )}
      </div>

      <div data-drag-boundary="content" className={`relative z-30 flex-1 ${contentPadding} flex flex-col justify-between bg-gradient-to-br from-slate-50 to-amber-50 text-slate-900`}>
        <div className={stackSpacing}>
          <DraggableControl id="headline" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className="rounded">
          {editingField === 'headline' ? (
            <input
              type="text"
              value={data.headline}
              onChange={(e) => handleFieldChange('headline', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'headline')}
              className={`${headlineSize} ${TEXT_FIT_CLASS} font-serif font-bold leading-[var(--flyer-headline-leading)] text-slate-950 bg-transparent border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <h2
              className={`${headlineSize} ${TEXT_FIT_CLASS} font-serif font-bold leading-[var(--flyer-headline-leading)] text-slate-950 cursor-pointer hover:bg-amber-100 rounded px-2 py-1 transition-colors`}
              onClick={() => startEditing('headline')}
            >
              {data.headline}
            </h2>
          )}
          </DraggableControl>
          <DraggableControl id="details" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className="rounded">
          {editingField === 'details' ? (
            <textarea
              value={data.details}
              onChange={(e) => handleFieldChange('details', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'details')}
              className={`${detailSize} ${TEXT_FIT_CLASS} leading-[var(--flyer-detail-leading)] text-slate-800 bg-transparent border-none outline-none resize-none`}
              rows={3}
              ref={focusWithoutScroll}
            />
          ) : (
            <p
              className={`${detailSize} ${TEXT_FIT_CLASS} leading-[var(--flyer-detail-leading)] text-slate-800 cursor-pointer hover:bg-amber-100 rounded px-2 py-1 transition-colors`}
              onClick={() => startEditing('details')}
            >
              {data.details}
            </p>
          )}
          </DraggableControl>
        </div>
        <DraggableControl id="cta" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className={`${ctaSpacing} rounded-full`}>
          {editingField === 'cta' ? (
            <input
              type="text"
              value={data.cta}
              onChange={(e) => handleFieldChange('cta', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'cta')}
              className={`w-full ${TEXT_FIT_CLASS} rounded-full bg-gradient-to-r from-amber-500 to-yellow-500 ${ctaPadding} ${ctaTextSize} font-semibold text-white shadow-lg border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <button
              className={`w-full ${TEXT_FIT_CLASS} rounded-full ${ctaPadding} ${ctaTextSize} font-semibold text-white shadow-lg cursor-pointer transition-all`}
              style={{ background: `linear-gradient(to right, ${brandKit.accentColor}, ${brandKit.secondaryColor})` }}
              onClick={() => startEditing('cta')}
            >
              {data.cta}
            </button>
          )}
        </DraggableControl>
      </div>
    </div>
  </>
);

const NightclubFlyer = ({ editingField, data, handleFieldChange, stopEditing, handleKeyDown, startEditing, loading, initialData, imageSectionHeight, hasImage, headlineSize, detailSize, ctaTextSize, contentPadding, stackSpacing, ctaSpacing, ctaPadding, setImageLoaded, brandKit, layout, setLayout, onLayoutCommit, flyerRef }: any) => (
  <>
    <div className="absolute inset-0 pointer-events-none">
      <div className="absolute top-4 left-4 h-20 w-20 rounded-full bg-purple-400/20 blur-3xl" />
      <div className="absolute bottom-6 right-6 h-24 w-24 rounded-full bg-pink-400/15 blur-3xl" />
    </div>
    <div className="relative z-10 h-full flex flex-col bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div data-drag-boundary="header" className="flyer-header relative z-40 text-white px-6 py-8 text-center" style={{ background: `linear-gradient(to right, ${brandKit.primaryColor}, ${brandKit.secondaryColor})` }}>
        <BrandLogo brandKit={brandKit} layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} />
        {editingField === 'header' ? (
          <input
            type="text"
            value={data.header}
            onChange={(e) => handleFieldChange('header', e.target.value)}
            onBlur={stopEditing}
            onKeyDown={(e) => handleKeyDown(e, 'header')}
            className="bg-transparent border-none outline-none text-[length:var(--flyer-header-size)] font-black uppercase tracking-[0.3em] text-white text-center w-full"
            ref={focusWithoutScroll}
          />
        ) : (
          <h1
            className="text-[length:var(--flyer-header-size)] font-black uppercase tracking-[0.3em] text-white cursor-pointer hover:bg-white/10 rounded px-2 py-1 transition-colors"
            onClick={() => startEditing('header')}
          >
            {data.header}
          </h1>
        )}
      </div>

      <div
        className="flyer-image-area relative z-10 overflow-hidden bg-slate-800 flex items-center justify-center p-4"
        style={{ height: imageSectionHeight }}
      >
        {loading ? (
          <div className="text-center text-slate-400">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-slate-700">
              <svg className="h-8 w-8 animate-spin text-slate-500" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            </div>
            <p className="text-sm">Creating image...</p>
          </div>
        ) : data.imageUrl ? (
          <img
            src={data.imageUrl}
            alt="Generated visual"
            className="h-full w-full object-cover"
            onLoad={(event) => {
              setImageLoaded(true);
              event.currentTarget.closest('.flyer-image-area')?.removeAttribute('data-image-error');
            }}
            onError={(event) => {
              console.error('Generated image failed to load in flyer preview.', { src: event.currentTarget.src });
              event.currentTarget.closest('.flyer-image-area')?.setAttribute('data-image-error', 'true');
            }}
          />
        ) : (
          <div className="text-center text-slate-500">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-slate-700">
              <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            </div>
            <p className="text-sm">{data.imagePrompt ? 'Image could not be loaded. Try remaking it.' : 'Image Placeholder'}</p>
          </div>
        )}
      </div>

      <div data-drag-boundary="content" className={`relative z-30 flex-1 ${contentPadding} flex flex-col justify-between text-white`}>
        <div className={stackSpacing}>
          <DraggableControl id="headline" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className="rounded">
          {editingField === 'headline' ? (
            <input
              type="text"
              value={data.headline}
              onChange={(e) => handleFieldChange('headline', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'headline')}
              className={`${headlineSize} ${TEXT_FIT_CLASS} font-black leading-[var(--flyer-headline-leading)] text-white bg-transparent border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <h2
              className={`${headlineSize} ${TEXT_FIT_CLASS} font-black leading-[var(--flyer-headline-leading)] text-white cursor-pointer hover:bg-white/10 rounded px-2 py-1 transition-colors`}
              onClick={() => startEditing('headline')}
            >
              {data.headline}
            </h2>
          )}
          </DraggableControl>
          <DraggableControl id="details" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className="rounded">
          {editingField === 'details' ? (
            <textarea
              value={data.details}
              onChange={(e) => handleFieldChange('details', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'details')}
              className={`${detailSize} ${TEXT_FIT_CLASS} leading-[var(--flyer-detail-leading)] text-pink-100 bg-transparent border-none outline-none resize-none`}
              rows={2}
              ref={focusWithoutScroll}
            />
          ) : (
            <p
              className={`${detailSize} ${TEXT_FIT_CLASS} leading-[var(--flyer-detail-leading)] text-pink-100 cursor-pointer hover:bg-white/10 rounded px-2 py-1 transition-colors`}
              onClick={() => startEditing('details')}
            >
              {data.details}
            </p>
          )}
          </DraggableControl>
        </div>
        <DraggableControl id="cta" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className={`${ctaSpacing} rounded-full`}>
          {editingField === 'cta' ? (
            <input
              type="text"
              value={data.cta}
              onChange={(e) => handleFieldChange('cta', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'cta')}
              className={`w-full ${TEXT_FIT_CLASS} ${ctaPadding} ${ctaTextSize} font-black text-white bg-gradient-to-r from-pink-500 to-purple-500 rounded-full shadow-2xl border-none outline-none uppercase tracking-wider`}
              ref={focusWithoutScroll}
            />
          ) : (
            <button
              className={`w-full ${TEXT_FIT_CLASS} ${ctaPadding} ${ctaTextSize} font-black text-white rounded-full shadow-2xl cursor-pointer transition-all uppercase tracking-wider`}
              style={{ background: `linear-gradient(to right, ${brandKit.accentColor}, ${brandKit.secondaryColor})` }}
              onClick={() => startEditing('cta')}
            >
              {data.cta}
            </button>
          )}
        </DraggableControl>
      </div>
    </div>
  </>
);

const RestaurantFlyer = ({ editingField, data, handleFieldChange, stopEditing, handleKeyDown, startEditing, loading, initialData, imageSectionHeight, hasImage, headlineSize, detailSize, ctaTextSize, contentPadding, stackSpacing, ctaSpacing, ctaPadding, setImageLoaded, brandKit, layout, setLayout, onLayoutCommit, flyerRef }: any) => (
  <>
    <div className="absolute inset-0 pointer-events-none">
      <div className="absolute top-4 left-4 h-20 w-20 rounded-full bg-green-300/15 blur-3xl" />
      <div className="absolute bottom-6 right-6 h-24 w-24 rounded-full bg-orange-400/10 blur-3xl" />
    </div>
    <div className="relative z-10 h-full flex flex-col">
      <div data-drag-boundary="header" className="flyer-header relative z-40 text-white px-5 py-6 text-center" style={{ background: `linear-gradient(to right, ${brandKit.primaryColor}, ${brandKit.secondaryColor})` }}>
        <BrandLogo brandKit={brandKit} layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} />
        {editingField === 'header' ? (
          <input
            type="text"
            value={data.header}
            onChange={(e) => handleFieldChange('header', e.target.value)}
            onBlur={stopEditing}
            onKeyDown={(e) => handleKeyDown(e, 'header')}
            className="bg-transparent border-none outline-none text-[length:var(--flyer-header-size)] font-bold text-white text-center w-full"
            ref={focusWithoutScroll}
          />
        ) : (
          <h1
            className="text-[length:var(--flyer-header-size)] font-bold text-white cursor-pointer hover:bg-white/10 rounded px-2 py-1 transition-colors"
            onClick={() => startEditing('header')}
          >
            {data.header}
          </h1>
        )}
      </div>

      <div
        className="flyer-image-area relative z-10 overflow-hidden bg-slate-100 flex items-center justify-center p-4"
        style={{ height: imageSectionHeight }}
      >
        {loading ? (
          <div className="text-center text-slate-500">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-slate-200">
              <svg className="h-8 w-8 animate-spin text-slate-400" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            </div>
            <p className="text-sm">Creating image...</p>
          </div>
        ) : data.imageUrl ? (
          <img
            src={data.imageUrl}
            alt="Generated visual"
            className="h-full w-full object-cover"
            onLoad={(event) => {
              setImageLoaded(true);
              event.currentTarget.closest('.flyer-image-area')?.removeAttribute('data-image-error');
            }}
            onError={(event) => {
              console.error('Generated image failed to load in flyer preview.', { src: event.currentTarget.src });
              event.currentTarget.closest('.flyer-image-area')?.setAttribute('data-image-error', 'true');
            }}
          />
        ) : (
          <div className="text-center text-slate-500">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-slate-200">
              <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            </div>
            <p className="text-sm">{data.imagePrompt ? 'Image could not be loaded. Try remaking it.' : 'Image Placeholder'}</p>
            {!data.imageUrl && !loading && initialData && (
              <p className="text-xs text-red-500 mt-1">Image creation failed. Showing placeholder instead.</p>
            )}
          </div>
        )}
      </div>

      <div data-drag-boundary="content" className={`relative z-30 flex-1 ${contentPadding} flex flex-col justify-between bg-gradient-to-br from-orange-50 to-green-50 text-slate-900`}>
        <div className={stackSpacing}>
          <DraggableControl id="headline" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className="rounded">
          {editingField === 'headline' ? (
            <input
              type="text"
              value={data.headline}
              onChange={(e) => handleFieldChange('headline', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'headline')}
              className={`${headlineSize} ${TEXT_FIT_CLASS} font-bold leading-[var(--flyer-headline-leading)] text-slate-950 bg-transparent border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <h2
              className={`${headlineSize} ${TEXT_FIT_CLASS} font-bold leading-[var(--flyer-headline-leading)] text-slate-950 cursor-pointer hover:bg-orange-100 rounded px-2 py-1 transition-colors`}
              onClick={() => startEditing('headline')}
            >
              {data.headline}
            </h2>
          )}
          </DraggableControl>
          <DraggableControl id="details" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className="rounded">
          {editingField === 'details' ? (
            <textarea
              value={data.details}
              onChange={(e) => handleFieldChange('details', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'details')}
              className={`${detailSize} ${TEXT_FIT_CLASS} leading-[var(--flyer-detail-leading)] text-slate-700 bg-transparent border-none outline-none resize-none`}
              rows={4}
              ref={focusWithoutScroll}
            />
          ) : (
            <p
              className={`${detailSize} ${TEXT_FIT_CLASS} leading-[var(--flyer-detail-leading)] text-slate-700 cursor-pointer hover:bg-orange-100 rounded px-2 py-1 transition-colors`}
              onClick={() => startEditing('details')}
            >
              {data.details}
            </p>
          )}
          </DraggableControl>
        </div>
        <DraggableControl id="cta" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className={`${ctaSpacing} rounded-full`}>
          {editingField === 'cta' ? (
            <input
              type="text"
              value={data.cta}
              onChange={(e) => handleFieldChange('cta', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'cta')}
              className={`w-full ${TEXT_FIT_CLASS} rounded-full bg-gradient-to-r from-green-500 to-emerald-500 ${ctaPadding} ${ctaTextSize} font-bold text-white shadow-lg border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <button
              className={`w-full ${TEXT_FIT_CLASS} rounded-full ${ctaPadding} ${ctaTextSize} font-bold text-white shadow-lg cursor-pointer transition-all`}
              style={{ background: `linear-gradient(to right, ${brandKit.accentColor}, ${brandKit.secondaryColor})` }}
              onClick={() => startEditing('cta')}
            >
              {data.cta}
            </button>
          )}
        </DraggableControl>
      </div>
    </div>
  </>
);

const CorporateFlyer = ({ editingField, data, handleFieldChange, stopEditing, handleKeyDown, startEditing, loading, initialData, imageSectionHeight, hasImage, headlineSize, detailSize, ctaTextSize, contentPadding, stackSpacing, ctaSpacing, ctaPadding, setImageLoaded, brandKit, layout, setLayout, onLayoutCommit, flyerRef }: any) => (
  <>
    <div className="absolute inset-0 pointer-events-none">
      <div className="absolute top-4 left-4 h-20 w-20 rounded-full bg-blue-300/15 blur-3xl" />
      <div className="absolute bottom-6 right-6 h-24 w-24 rounded-full bg-slate-400/10 blur-3xl" />
    </div>
    <div className="relative z-10 h-full flex flex-col">
      <div data-drag-boundary="header" className="flyer-header relative z-40 text-white px-6 py-5 text-center" style={{ background: `linear-gradient(to right, ${brandKit.primaryColor}, ${brandKit.secondaryColor})` }}>
        <BrandLogo brandKit={brandKit} layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} />
        {editingField === 'header' ? (
          <input
            type="text"
            value={data.header}
            onChange={(e) => handleFieldChange('header', e.target.value)}
            onBlur={stopEditing}
            onKeyDown={(e) => handleKeyDown(e, 'header')}
            className="bg-transparent border-none outline-none text-[length:var(--flyer-header-size)] font-semibold uppercase tracking-[0.15em] text-white text-center w-full"
            ref={focusWithoutScroll}
          />
        ) : (
          <h1
            className="text-[length:var(--flyer-header-size)] font-semibold uppercase tracking-[0.15em] text-white cursor-pointer hover:bg-white/10 rounded px-2 py-1 transition-colors"
            onClick={() => startEditing('header')}
          >
            {data.header}
          </h1>
        )}
      </div>

      <div
        className="flyer-image-area relative z-10 overflow-hidden bg-slate-200 flex items-center justify-center p-4"
        style={{ height: imageSectionHeight }}
      >
        {loading ? (
          <div className="text-center text-slate-600">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-slate-300">
              <svg className="h-8 w-8 animate-spin text-slate-500" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            </div>
            <p className="text-sm">Creating image...</p>
          </div>
        ) : data.imageUrl ? (
          <img
            src={data.imageUrl}
            alt="Generated visual"
            className="h-full w-full object-cover"
            onLoad={(event) => {
              setImageLoaded(true);
              event.currentTarget.closest('.flyer-image-area')?.removeAttribute('data-image-error');
            }}
            onError={(event) => {
              console.error('Generated image failed to load in flyer preview.', { src: event.currentTarget.src });
              event.currentTarget.closest('.flyer-image-area')?.setAttribute('data-image-error', 'true');
            }}
          />
        ) : (
          <div className="text-center text-slate-600">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-slate-300">
              <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            </div>
            <p className="text-sm">{data.imagePrompt ? 'Image could not be loaded. Try remaking it.' : 'Image Placeholder'}</p>
          </div>
        )}
      </div>

      <div data-drag-boundary="content" className={`relative z-30 flex-1 ${contentPadding} flex flex-col justify-between bg-white text-slate-900`}>
        <div className={stackSpacing}>
          <DraggableControl id="headline" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className="rounded">
          {editingField === 'headline' ? (
            <input
              type="text"
              value={data.headline}
              onChange={(e) => handleFieldChange('headline', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'headline')}
              className={`${headlineSize} ${TEXT_FIT_CLASS} font-bold leading-[var(--flyer-headline-leading)] text-slate-950 bg-transparent border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <h2
              className={`${headlineSize} ${TEXT_FIT_CLASS} font-bold leading-[var(--flyer-headline-leading)] text-slate-950 cursor-pointer hover:bg-blue-100 rounded px-2 py-1 transition-colors`}
              onClick={() => startEditing('headline')}
            >
              {data.headline}
            </h2>
          )}
          </DraggableControl>
          <DraggableControl id="details" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className="rounded">
          {editingField === 'details' ? (
            <textarea
              value={data.details}
              onChange={(e) => handleFieldChange('details', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'details')}
              className={`${detailSize} ${TEXT_FIT_CLASS} leading-[var(--flyer-detail-leading)] text-slate-800 bg-transparent border-none outline-none resize-none`}
              rows={3}
              ref={focusWithoutScroll}
            />
          ) : (
            <p
              className={`${detailSize} ${TEXT_FIT_CLASS} leading-[var(--flyer-detail-leading)] text-slate-800 cursor-pointer hover:bg-blue-100 rounded px-2 py-1 transition-colors`}
              onClick={() => startEditing('details')}
            >
              {data.details}
            </p>
          )}
          </DraggableControl>
        </div>
        <DraggableControl id="cta" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className={`${ctaSpacing} rounded-lg`}>
          {editingField === 'cta' ? (
            <input
              type="text"
              value={data.cta}
              onChange={(e) => handleFieldChange('cta', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'cta')}
              className={`w-full ${TEXT_FIT_CLASS} rounded-lg bg-blue-600 ${ctaPadding} ${ctaTextSize} font-semibold text-white shadow-md border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <button
              className={`w-full ${TEXT_FIT_CLASS} rounded-lg ${ctaPadding} ${ctaTextSize} font-semibold text-white shadow-md cursor-pointer transition-colors`}
              style={{ backgroundColor: brandKit.accentColor }}
              onClick={() => startEditing('cta')}
            >
              {data.cta}
            </button>
          )}
        </DraggableControl>
      </div>
    </div>
  </>
);

const StreetFlyer = ({ editingField, data, handleFieldChange, stopEditing, handleKeyDown, startEditing, loading, initialData, imageSectionHeight, hasImage, headlineSize, detailSize, ctaTextSize, contentPadding, stackSpacing, ctaSpacing, ctaPadding, setImageLoaded, brandKit, layout, setLayout, onLayoutCommit, flyerRef }: any) => (
  <>
    <div className="absolute inset-0 pointer-events-none">
      <div className="absolute top-4 left-4 h-20 w-20 rounded-full bg-red-400/20 blur-3xl" />
      <div className="absolute bottom-6 right-6 h-24 w-24 rounded-full bg-yellow-400/15 blur-3xl" />
    </div>
    <div className="relative z-10 h-full flex flex-col">
      <div data-drag-boundary="header" className="flyer-header relative z-40 text-white px-6 py-6 text-center border-b-4" style={{ backgroundColor: brandKit.primaryColor, borderBottomColor: brandKit.accentColor }}>
        <BrandLogo brandKit={brandKit} layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} />
        {editingField === 'header' ? (
          <input
            type="text"
            value={data.header}
            onChange={(e) => handleFieldChange('header', e.target.value)}
            onBlur={stopEditing}
            onKeyDown={(e) => handleKeyDown(e, 'header')}
            className="bg-transparent border-none outline-none text-[length:var(--flyer-header-size)] font-black uppercase tracking-[0.2em] text-white text-center w-full"
            ref={focusWithoutScroll}
          />
        ) : (
          <h1
            className="text-[length:var(--flyer-header-size)] font-black uppercase tracking-[0.2em] text-white cursor-pointer hover:bg-white/10 rounded px-2 py-1 transition-colors"
            onClick={() => startEditing('header')}
          >
            {data.header}
          </h1>
        )}
      </div>

      <div
        className="flyer-image-area relative z-10 overflow-hidden bg-gradient-to-br from-red-500 to-yellow-500 flex items-center justify-center p-4"
        style={{ height: imageSectionHeight }}
      >
        {loading ? (
          <div className="text-center text-white">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-white/20">
              <svg className="h-8 w-8 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            </div>
            <p className="text-sm font-bold">Generating Image...</p>
          </div>
        ) : data.imageUrl ? (
          <img
            src={data.imageUrl}
            alt="Generated visual"
            className="h-full w-full object-cover"
            onLoad={(event) => {
              setImageLoaded(true);
              event.currentTarget.closest('.flyer-image-area')?.removeAttribute('data-image-error');
            }}
            onError={(event) => {
              console.error('Generated image failed to load in flyer preview.', { src: event.currentTarget.src });
              event.currentTarget.closest('.flyer-image-area')?.setAttribute('data-image-error', 'true');
            }}
          />
        ) : (
          <div className="text-center text-white">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-white/20">
              <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            </div>
            <p className="text-sm font-bold">{data.imagePrompt ? 'Image could not be loaded. Try regenerating it.' : 'Image Placeholder'}</p>
          </div>
        )}
      </div>

      <div data-drag-boundary="content" className={`relative z-30 flex-1 ${contentPadding} flex flex-col justify-between bg-black text-white`}>
        <div className={stackSpacing}>
          <DraggableControl id="headline" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className="rounded">
          {editingField === 'headline' ? (
            <input
              type="text"
              value={data.headline}
              onChange={(e) => handleFieldChange('headline', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'headline')}
              className={`${headlineSize} ${TEXT_FIT_CLASS} font-black leading-[var(--flyer-headline-leading)] text-white bg-transparent border-none outline-none uppercase`}
              ref={focusWithoutScroll}
            />
          ) : (
            <h2
              className={`${headlineSize} ${TEXT_FIT_CLASS} font-black leading-[var(--flyer-headline-leading)] text-white cursor-pointer hover:text-yellow-300 rounded px-2 py-1 transition-colors uppercase`}
              onClick={() => startEditing('headline')}
            >
              {data.headline}
            </h2>
          )}
          </DraggableControl>
          <DraggableControl id="details" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className="rounded">
          {editingField === 'details' ? (
            <textarea
              value={data.details}
              onChange={(e) => handleFieldChange('details', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'details')}
              className={`${detailSize} ${TEXT_FIT_CLASS} leading-[var(--flyer-detail-leading)] text-yellow-300 bg-transparent border-none outline-none resize-none font-bold`}
              rows={2}
              ref={focusWithoutScroll}
            />
          ) : (
            <p
              className={`${detailSize} ${TEXT_FIT_CLASS} leading-[var(--flyer-detail-leading)] text-yellow-300 cursor-pointer hover:text-yellow-200 rounded px-2 py-1 transition-colors font-bold`}
              onClick={() => startEditing('details')}
            >
              {data.details}
            </p>
          )}
          </DraggableControl>
        </div>
        <DraggableControl id="cta" layout={layout} setLayout={setLayout} onLayoutCommit={onLayoutCommit} flyerRef={flyerRef} className={`${ctaSpacing} rounded-lg`}>
          {editingField === 'cta' ? (
            <input
              type="text"
              value={data.cta}
              onChange={(e) => handleFieldChange('cta', e.target.value)}
              onBlur={stopEditing}
              onKeyDown={(e) => handleKeyDown(e, 'cta')}
              className={`w-full ${TEXT_FIT_CLASS} ${ctaPadding} ${ctaTextSize} font-black text-black bg-white rounded-lg shadow-2xl border-none outline-none uppercase`}
              ref={focusWithoutScroll}
            />
          ) : (
            <button
              className={`w-full ${TEXT_FIT_CLASS} ${ctaPadding} ${ctaTextSize} font-black rounded-lg shadow-2xl cursor-pointer transition-all uppercase`}
              style={{ backgroundColor: brandKit.accentColor, color: brandKit.primaryColor }}
              onClick={() => startEditing('cta')}
            >
              {data.cta}
            </button>
          )}
        </DraggableControl>
      </div>
    </div>
  </>
);
