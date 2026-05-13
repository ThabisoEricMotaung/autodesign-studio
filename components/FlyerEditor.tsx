'use client';

import { createContext, useCallback, useContext, useState, useRef, useEffect, type CSSProperties, type RefObject } from 'react';
import { toPng } from 'html-to-image';
import jsPDF from 'jspdf';
import DarkDropdown from './DarkDropdown';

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
  businessName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontStyle: string;
  logoUrl?: string;
}

type LayoutTarget = 'logo' | 'headline' | 'details' | 'cta' | 'image' | 'supportImage';
type LayerTarget = LayoutTarget | 'shape';
type RegenerationTarget = 'headline' | 'details' | 'cta' | 'image';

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
  '--flyer-content-x': string;
  '--flyer-content-top': string;
  '--flyer-content-bottom': string;
  '--flyer-stack-gap': string;
  '--flyer-cta-gap': string;
  '--flyer-cta-x': string;
  '--flyer-cta-y': string;
  '--flyer-headline-leading': string;
  '--flyer-detail-leading': string;
};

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

type EditorSnapshot = {
  data: FlyerData;
  brandKit: BrandKit;
  layout: LayoutState;
  layers: LayerState;
  template: FlyerTemplate;
  exportFormat: ExportFormat;
};

type HistoryState = {
  past: EditorSnapshot[];
  present: EditorSnapshot;
  future: EditorSnapshot[];
};

type LayoutSetter = (updater: (previousLayout: LayoutState) => LayoutState) => void;

type SavedProject = {
  id: string;
  name: string;
  snapshot: EditorSnapshot;
  source?: 'AI-generated' | 'manual' | 'edited';
  createdAt: string;
  updatedAt: string;
};

type ImageFitMode = 'cover' | 'contain' | 'stretch';
type EnhancementAction = 'improve-text' | 'headline' | 'cta' | 'background' | 'variations';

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
const PROJECTS_STORAGE_KEY = 'autodesign-studio-projects';
const MAX_SAVED_PROJECTS = 20;
const MAX_LOGO_FILE_SIZE = 2 * 1024 * 1024;
const MAX_DESIGN_IMAGE_FILE_SIZE = 8 * 1024 * 1024;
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
  'Call to Action',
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
  { section: 'headline', label: 'Regenerate Headline' },
  { section: 'details', label: 'Regenerate Details' },
  { section: 'cta', label: 'Regenerate CTA' },
  { section: 'image', label: 'Regenerate Image' },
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
  '--flyer-headline-leading',
  '--flyer-detail-leading',
] as const;

const TYPOGRAPHY_SCALE_BY_FORMAT: Record<ExportFormat, FlyerTypographyScale> = {
  'instagram-portrait': {
    header: 0.031,
    headline: 0.105,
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
    headline: 0.095,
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
    headline: 0.108,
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
    headline: 0.11,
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

const IMAGE_HERO_PREVIEW_HEIGHTS: Record<ExportFormat, number> = {
  'instagram-portrait': 340,
  'instagram-square': 280,
  'story-reel': 420,
  'a4-poster': 180,
};

const IMAGE_PLACEHOLDER_PREVIEW_HEIGHTS: Record<ExportFormat, number> = {
  'instagram-portrait': 180,
  'instagram-square': 160,
  'story-reel': 220,
  'a4-poster': 130,
};

const getImageSectionHeight = (formatKey: ExportFormat, hasImageSource: boolean, isExport = false) => {
  const format = EXPORT_FORMATS[formatKey];
  const previewHeight = hasImageSource ? IMAGE_HERO_PREVIEW_HEIGHTS[formatKey] : IMAGE_PLACEHOLDER_PREVIEW_HEIGHTS[formatKey];
  if (!isExport) return `${previewHeight}px`;
  return `${Math.round((previewHeight / format.previewHeight) * format.height)}px`;
};

const toPx = (value: number) => `${Math.round(value)}px`;

const scaleDimension = (width: number, ratio: number, previewMin: number, exportMin: number, max: number) => {
  const minimum = width >= 500 ? exportMin : previewMin;
  return clamp(width * ratio, minimum, max);
};

const getFlyerTypographyVars = (format: ExportFormat, width: number, isExport = false): FlyerTypographyVars => {
  const scale = TYPOGRAPHY_SCALE_BY_FORMAT[format];
  const detailExportMin = format === 'a4-poster' ? 34 : 42;
  const ctaExportMin = format === 'a4-poster' ? 42 : 52;
  const headlineExportMin = format === 'a4-poster' ? 62 : 72;
  return {
    '--flyer-header-size': toPx(scaleDimension(width, scale.header, 12, 20, 48)),
    '--flyer-headline-size': toPx(scaleDimension(width, scale.headline, 36, headlineExportMin, 132)),
    '--flyer-detail-size': toPx(scaleDimension(width, scale.detail, 20, detailExportMin, 62)),
    '--flyer-cta-size': toPx(scaleDimension(width, scale.cta, 24, ctaExportMin, 72)),
    '--flyer-content-x': toPx(scaleDimension(width, scale.contentX, 18, 42, 96)),
    '--flyer-content-top': toPx(scaleDimension(width, scale.contentTop, 20, 44, 112)),
    '--flyer-content-bottom': toPx(scaleDimension(width, scale.contentBottom, 18, 36, 88)),
    '--flyer-stack-gap': toPx(scaleDimension(width, scale.stackGap, 16, 28, 72)),
    '--flyer-cta-gap': toPx(scaleDimension(width, scale.ctaGap, 18, 34, 82)),
    '--flyer-cta-x': toPx(scaleDimension(width, scale.ctaX, 18, 36, 82)),
    '--flyer-cta-y': toPx(scaleDimension(width, scale.ctaY, 16, isExport ? 28 : 20, 58)),
    '--flyer-headline-leading': scale.headlineLeading,
    '--flyer-detail-leading': scale.detailLeading,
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

const inspectImageSource = (label: string, value: unknown) => {
  const source = typeof value === 'string' ? value : '';
  console.log(label, {
    type: typeof value,
    first100: source.slice(0, 100),
    length: source.length,
    startsWithPngDataUrl: source.startsWith(PNG_DATA_URL_PREFIX),
    hasLineBreaks: /[\r\n]/.test(source),
  });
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
const getProjectSource = (snapshot: EditorSnapshot, explicitSource?: SavedProject['source']) => {
  if (explicitSource) return explicitSource;
  if (snapshot.data.importedImageUrl) return 'edited';
  return snapshot.data.sourcePrompt ? 'AI-generated' : 'manual';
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

export default function FlyerEditor({ initialData, loading, template = 'default', brandKit, onBrandKitChange, onTemplateChange }: {
  initialData?: Partial<FlyerData>;
  loading?: boolean;
  template?: FlyerTemplate;
  brandKit: BrandKit;
  onBrandKitChange: (brandKit: BrandKit) => void;
  onTemplateChange: (template: FlyerTemplate) => void;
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
  };

  const [imageLoaded, setImageLoaded] = useState(false);
  const [editingField, setEditingField] = useState<keyof FlyerData | null>(null);
  const [regeneratingTarget, setRegeneratingTarget] = useState<RegenerationTarget | null>(null);
  const [enhancingAction, setEnhancingAction] = useState<EnhancementAction | null>(null);
  const [enhancementSuggestions, setEnhancementSuggestions] = useState<EnhancementSuggestion[]>([]);
  const [projectName, setProjectName] = useState('');
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>([]);
  const [history, setHistory] = useState<HistoryState>({
    past: [],
    present: initialSnapshot,
    future: [],
  });

  const flyerRef = useRef<HTMLDivElement>(null);
  const exportFlyerRef = useRef<HTMLDivElement>(null);
  const imageUploadRef = useRef<HTMLInputElement>(null);
  const supportImageUploadRef = useRef<HTMLInputElement>(null);
  const editStartSnapshotRef = useRef<EditorSnapshot | null>(null);
  const initialDataKeyRef = useRef(getInitialDataKey(initialData));
  const presentRef = useRef(history.present);
  const { present } = history;
  const { data, brandKit: activeBrandKit, layout, layers, template: activeTemplate, exportFormat } = present;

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
  }, [history.present]);

  useEffect(() => {
    onBrandKitChange(present.brandKit);
  }, [onBrandKitChange, present.brandKit]);

  useEffect(() => {
    onTemplateChange(present.template);
  }, [onTemplateChange, present.template]);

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
    const boundedProjects = projects.slice(0, MAX_SAVED_PROJECTS);
    setSavedProjects(boundedProjects);
    try {
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(boundedProjects));
    } catch (error) {
      console.error('Failed to save projects to localStorage:', error);
    }
  }, []);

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
      snapshot,
      source: getProjectSource(snapshot),
      createdAt: now,
      updatedAt: now,
    };
    persistProjects([nextProject, ...savedProjects]);
    setProjectName(nextProject.name);
  }, [persistProjects, projectName, savedProjects]);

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

  useEffect(() => {
    try {
      const rawProjects = localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (!rawProjects) return;
      const parsedProjects = JSON.parse(rawProjects) as SavedProject[];
      setSavedProjects(parsedProjects.slice(0, MAX_SAVED_PROJECTS).map((project) => ({
        ...project,
        snapshot: normalizeSnapshot(project.snapshot),
      })));
    } catch (error) {
      console.error('Failed to load saved projects:', error);
    }
  }, []);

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
      await img.decode();
    }

    console.log(`${label} image loaded`, {
      srcPrefix: img.currentSrc.slice(0, 60),
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
    });
  };

  const prepareImagesForExport = async (root: HTMLElement, label: string) => {
    const images = Array.from(root.querySelectorAll<HTMLImageElement>('img'));
    const replacedImages: Array<{ img: HTMLImageElement; src: string; crossOrigin: string | null; width: string; height: string; objectFit: string }> = [];

    for (const img of images) {
      const originalCrossOrigin = img.getAttribute('crossorigin');
      img.crossOrigin = 'anonymous';

      if (isBlobImage(img.src) || isExternalImage(img.src)) {
        replacedImages.push({
          img,
          src: img.src,
          crossOrigin: originalCrossOrigin,
          width: img.style.width,
          height: img.style.height,
          objectFit: img.style.objectFit,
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
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = 'cover';
      }

      await waitForImageReady(img, label);
    }

    return replacedImages;
  };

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
    updatePresent((snapshot) => ({
      ...snapshot,
      data: { ...snapshot.data, [field]: value },
    }));
  };

  const startEditing = (field: keyof FlyerData) => {
    rememberEditStart();
    setEditingField(field);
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

  const updateBrandKit = (field: keyof BrandKit, value: string) => {
    updatePresent((snapshot) => ({
      ...snapshot,
      brandKit: { ...snapshot.brandKit, [field]: value },
      data: field === 'businessName' && value.trim() && !snapshot.data.header
        ? { ...snapshot.data, header: value }
        : snapshot.data,
    }));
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

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!SAFE_LOGO_TYPES.has(file.type)) {
        alert('Please upload a PNG, JPEG, WEBP, or GIF logo.');
        event.target.value = '';
        return;
      }

      if (file.size > MAX_LOGO_FILE_SIZE) {
        alert('Logo file is too large. Please upload an image under 2 MB.');
        event.target.value = '';
        return;
      }

      const previousSnapshot = createSnapshot();
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (!SAFE_LOGO_TYPES.has(result.match(/^data:([^;]+);/)?.[1] || '')) {
          alert('Logo upload could not be validated. Please try another image.');
          return;
        }
        const nextBrandKit = { ...presentRef.current.brandKit, logoUrl: result };
        commitHistory(previousSnapshot, createSnapshot({ brandKit: nextBrandKit }));
      };
      reader.onerror = () => {
        alert('Logo upload failed. Please try another image.');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDesignImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!SAFE_DESIGN_IMAGE_TYPES.has(file.type)) {
      alert('Please upload a PNG, JPG, JPEG, or WebP image.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_DESIGN_IMAGE_FILE_SIZE) {
      alert('Image file is too large. Please upload an image under 8 MB.');
      event.target.value = '';
      return;
    }

    const previousSnapshot = createSnapshot();
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (!SAFE_DESIGN_IMAGE_TYPES.has(result.match(/^data:([^;]+);/)?.[1] || '')) {
        alert('Image upload could not be validated. Please try another image.');
        event.target.value = '';
        return;
      }
      commitHistory(previousSnapshot, createSnapshot({
        data: {
          ...presentRef.current.data,
          ...(presentRef.current.data.importedImageUrl ? { importedImageUrl: result } : { imageUrl: result }),
        },
      }));
      event.target.value = '';
    };
    reader.onerror = () => {
      alert('Image upload failed. Please try again.');
      event.target.value = '';
    };
    reader.readAsDataURL(file);
  };

  const openImageUpload = () => {
    if (loading) return;
    imageUploadRef.current?.click();
  };

  const handleSupportImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!SAFE_DESIGN_IMAGE_TYPES.has(file.type)) {
      alert('Please upload a PNG, JPEG, WEBP, or JPG image.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_DESIGN_IMAGE_FILE_SIZE) {
      alert('Image file is too large. Please upload an image under 8 MB.');
      event.target.value = '';
      return;
    }

    const previousSnapshot = createSnapshot();
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (!SAFE_DESIGN_IMAGE_TYPES.has(result.match(/^data:([^;]+);/)?.[1] || '')) {
        alert('Image upload could not be validated. Please try another image.');
        event.target.value = '';
        return;
      }
      commitHistory(previousSnapshot, createSnapshot({
        data: {
          ...presentRef.current.data,
          supportImageUrl: result,
        },
      }));
      event.target.value = '';
    };
    reader.onerror = () => {
      alert('Image upload failed. Please try again.');
      event.target.value = '';
    };
    reader.readAsDataURL(file);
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
        alert(suggestionData?.error || 'Failed to create enhancement suggestion.');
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
      alert('Failed to create enhancement suggestion. Please try again.');
    } finally {
      setEnhancingAction(null);
    }
  }, []);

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
    const regenerationPrompt = [
      `Regenerate only the ${section} for this flyer. Keep all other content unchanged.`,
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
          section,
          template: currentSnapshot.template,
          imagePrompt: currentSnapshot.data.imagePrompt,
          currentDesign: {
            ...currentSnapshot.data,
            imagePrompt: currentSnapshot.data.imagePrompt,
            sourcePrompt: currentSnapshot.data.sourcePrompt,
          },
          brandKit: {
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
        console.error('Section regeneration failed', {
          section,
          status: response.status,
          message,
          response: regeneratedData,
        });
        alert(`Failed to regenerate ${section}. Please try again.`);
        return;
      }

      const latestSnapshot = presentRef.current;
      const nextData: FlyerData = { ...latestSnapshot.data };

      if (section === 'image') {
        if (!regeneratedData.imageUrl || typeof regeneratedData.imageUrl !== 'string') {
          console.error('Image regeneration returned no usable imageUrl; keeping existing image.', {
            section,
            response: regeneratedData,
            existingImagePreserved: Boolean(nextData.imageUrl),
          });
          alert('Image regeneration finished without an image. Please try again.');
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
        alert(`The regenerated ${section} was empty. Please try again.`);
        return;
      }

      commitHistory(previousSnapshot, createSnapshot({ data: nextData }));
    } catch (error) {
      console.error('Section regeneration exception', {
        section,
        error,
      });
      alert(`Failed to regenerate ${section}. Please check your OpenAI API key and try again.`);
    } finally {
      setRegeneratingTarget(null);
    }
  }, [commitHistory, createSnapshot]);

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
  const showGeneratedImageDebug = process.env.NODE_ENV === 'development' && Boolean(data.imagePrompt) && !isImportDesign;
  useEffect(() => {
    inspectImageSource('Flyer editor finalImageSrc before render', finalImageSrc);
  }, [finalImageSrc]);

  const renderImageSrc = finalImageSrc;
  useEffect(() => {
    console.log('Flyer editor image source shape', {
      returnedAsFinalImageSrc: Boolean(data.finalImageSrc),
      returnedAsImageUrl: Boolean(data.imageUrl),
      returnedAsGeneratedImage: Boolean(data.generatedImage),
      finalImageSrcType: typeof finalImageSrc,
      finalImageSrcFirst100: finalImageSrc ? finalImageSrc.slice(0, 100) : '',
      finalImageSrcLength: finalImageSrc?.length ?? 0,
      startsWithBlobUrl: Boolean(finalImageSrc?.startsWith('blob:')),
      hasDirectBase64Source: Boolean(finalImageSrc?.startsWith(PNG_DATA_URL_PREFIX)),
      hasLineBreaks: Boolean(finalImageSrc && /[\r\n]/.test(finalImageSrc)),
    });
    if (!loading && data.imagePrompt && !isImportDesign && !finalImageSrc) {
      console.error('Generated image missing', data);
    }
  }, [loading, data.imagePrompt, data.finalImageSrc, data.imageUrl, data.generatedImage, isImportDesign, finalImageSrc]);

  useEffect(() => {
    [flyerRef.current, exportFlyerRef.current].forEach((root) => {
      root?.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
        img.crossOrigin = 'anonymous';
      });
    });
  }, [present]);
  const headlineSize = 'text-[length:var(--flyer-headline-size)]';
  const detailSize = 'text-[length:var(--flyer-detail-size)]';
  const ctaTextSize = 'text-[length:var(--flyer-cta-size)]';
  const contentPadding = 'px-[var(--flyer-content-x)] pb-[var(--flyer-content-bottom)] pt-[var(--flyer-content-top)]';
  const stackSpacing = 'space-y-[var(--flyer-stack-gap)]';
  const ctaSpacing = 'mt-[var(--flyer-cta-gap)]';
  const ctaPadding = 'px-[var(--flyer-cta-x)] py-[var(--flyer-cta-y)]';
  const previewImageSectionHeight = getImageSectionHeight(exportFormat, hasImage);
  const exportImageSectionHeight = getImageSectionHeight(exportFormat, hasImage, true);
  const typographyVars = getFlyerTypographyVars(exportFormat, EXPORT_FORMATS[exportFormat].previewWidth);
  const exportTypographyVars = getFlyerTypographyVars(exportFormat, EXPORT_FORMATS[exportFormat].width, true);

  const exportPNG = async () => {
    console.log('PNG export clicked', { imageUrl: finalImageSrc });
    if (!exportFlyerRef.current) {
      console.error('PNG export failed reason', 'Export canvas is not available');
      alert('Failed to export PNG');
      return;
    }

    const exportNode = exportFlyerRef.current;
    console.log('PNG export started', { exportFormat, imageUrl: finalImageSrc });
    console.log('Exporting flyer node', exportNode);
    const originalTypographyVars = captureFlyerTypographyVars(exportNode);

    const originalRootStyles = {
      width: exportNode.style.width,
      height: exportNode.style.height,
      backgroundColor: exportNode.style.backgroundColor,
      display: exportNode.style.display,
      visibility: exportNode.style.visibility,
      position: exportNode.style.position,
      overflow: exportNode.style.overflow,
      boxSizing: exportNode.style.boxSizing,
      containerType: exportNode.style.containerType,
    };

    const modifiedNodes: Array<{ element: HTMLElement; original: Partial<CSSStyleDeclaration> }> = [];
    const captureStyle = (element: HTMLElement) => {
      const computed = window.getComputedStyle(element);
      modifiedNodes.push({
        element,
        original: {
          filter: element.style.filter,
          backdropFilter: element.style.backdropFilter,
          boxShadow: element.style.boxShadow,
          backgroundImage: element.style.backgroundImage,
          backgroundColor: element.style.backgroundColor,
        },
      });
      element.style.filter = 'none';
      element.style.backdropFilter = 'none';
      element.style.boxShadow = 'none';
      element.style.backgroundImage = 'none';
      // Preserve computed background for template-specific styling
      if (element.classList.contains('flyer-header') || element.classList.contains('flyer-image-area')) {
        const computedBg = computed.backgroundColor;
        if (computedBg && computedBg !== 'rgba(0, 0, 0, 0)') {
          element.style.backgroundColor = computedBg;
        }
      }
    };

    const allExportNodes = [exportNode, ...Array.from(exportNode.querySelectorAll<HTMLElement>('*'))];
    allExportNodes.forEach(captureStyle);

    let replacedImages: Array<{ img: HTMLImageElement; src: string; crossOrigin: string | null; width: string; height: string; objectFit: string }> = [];
    const replaceImageAreaWithFallback = () => {
      exportNode.querySelectorAll<HTMLElement>('.flyer-image-area').forEach((area) => {
        const fallback = document.createElement('div');
        fallback.style.width = '100%';
        fallback.style.height = '100%';
        fallback.style.backgroundColor = '#e2e8f0';
        area.replaceChildren(fallback);
      });
    };

    try {
      replacedImages = await prepareImagesForExport(exportNode, 'PNG');

      Object.assign(exportNode.style, {
        width: `${EXPORT_FORMATS[exportFormat].width}px`,
        height: `${EXPORT_FORMATS[exportFormat].height}px`,
        backgroundColor: '#ffffff',
        display: 'block',
        visibility: 'visible',
        position: 'relative',
        overflow: 'hidden',
        boxSizing: 'border-box',
        containerType: 'inline-size',
      });
      applyFlyerTypographyVars(exportNode, exportTypographyVars);
      await waitForExportImages(exportNode);

      let dataUrl: string;
      try {
        dataUrl = await toPng(exportNode, {
          cacheBust: true,
          backgroundColor: '#ffffff',
          pixelRatio: 2,
        });
      } catch (innerError) {
        console.error('PNG export failed on first attempt, trying simple image fallback', innerError);
        replaceImageAreaWithFallback();
        dataUrl = await toPng(exportNode, {
          cacheBust: true,
          backgroundColor: '#ffffff',
          pixelRatio: 2,
        });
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
      alert('Failed to export PNG');
    } finally {
      replacedImages.forEach(({ img, src, crossOrigin, width, height, objectFit }) => {
        img.src = src;
        img.style.width = width;
        img.style.height = height;
        img.style.objectFit = objectFit;
        if (crossOrigin === null) {
          img.removeAttribute('crossorigin');
        } else {
          img.setAttribute('crossorigin', crossOrigin);
        }
      });
      modifiedNodes.forEach(({ element, original }) => {
        if (original.filter !== undefined) element.style.filter = original.filter || '';
        if (original.backdropFilter !== undefined) element.style.backdropFilter = original.backdropFilter || '';
        if (original.boxShadow !== undefined) element.style.boxShadow = original.boxShadow || '';
        if (original.backgroundImage !== undefined) element.style.backgroundImage = original.backgroundImage || '';
        if (original.backgroundColor !== undefined) element.style.backgroundColor = original.backgroundColor || '';
      });
      restoreFlyerTypographyVars(exportNode, originalTypographyVars);
      Object.assign(exportNode.style, originalRootStyles);
    }
  };

  const exportPDF = async () => {
    console.log('PDF export clicked', { imageUrl: finalImageSrc });
    if (!exportFlyerRef.current) {
      console.error('PDF export failed: export canvas is not available');
      alert('Failed to export PDF');
      return;
    }

    const exportNode = exportFlyerRef.current;
    console.log('Exporting flyer node for PDF', exportNode);
    const originalTypographyVars = captureFlyerTypographyVars(exportNode);

    const originalRootStyles = {
      width: exportNode.style.width,
      height: exportNode.style.height,
      backgroundColor: exportNode.style.backgroundColor,
      display: exportNode.style.display,
      visibility: exportNode.style.visibility,
      position: exportNode.style.position,
      overflow: exportNode.style.overflow,
      boxSizing: exportNode.style.boxSizing,
      containerType: exportNode.style.containerType,
    };

    const modifiedNodes: Array<{ element: HTMLElement; original: Partial<CSSStyleDeclaration> }> = [];
    const captureStyle = (element: HTMLElement) => {
      const computed = window.getComputedStyle(element);
      modifiedNodes.push({
        element,
        original: {
          filter: element.style.filter,
          backdropFilter: element.style.backdropFilter,
          boxShadow: element.style.boxShadow,
          backgroundImage: element.style.backgroundImage,
          backgroundColor: element.style.backgroundColor,
        },
      });
      element.style.filter = 'none';
      element.style.backdropFilter = 'none';
      element.style.boxShadow = 'none';
      element.style.backgroundImage = 'none';
      // Preserve computed background for template-specific styling
      if (element.classList.contains('flyer-header') || element.classList.contains('flyer-image-area')) {
        const computedBg = computed.backgroundColor;
        if (computedBg && computedBg !== 'rgba(0, 0, 0, 0)') {
          element.style.backgroundColor = computedBg;
        }
      }
    };

    const allExportNodes = [exportNode, ...Array.from(exportNode.querySelectorAll<HTMLElement>('*'))];
    allExportNodes.forEach(captureStyle);

    const images = Array.from(exportNode.querySelectorAll<HTMLImageElement>('img'));
    const replacedImages: Array<{ img: HTMLImageElement; src: string }> = [];
    const replaceImageAreaWithFallback = () => {
      exportNode.querySelectorAll<HTMLElement>('.flyer-image-area').forEach((area) => {
        const fallback = document.createElement('div');
        fallback.style.width = '100%';
        fallback.style.height = '100%';
        fallback.style.backgroundColor = '#e2e8f0';
        area.replaceChildren(fallback);
      });
    };

    try {
      for (const img of images) {
        if (isExternalImage(img.src)) {
          replacedImages.push({ img, src: img.src });
          try {
            img.src = await loadImageAsDataUrl(img.src);
          } catch (error) {
            console.error('Failed to inline external image for PDF export. Using placeholder fallback.', error);
            img.src = imagePlaceholder;
          }
          img.style.width = '100%';
          img.style.height = '100%';
          img.style.objectFit = 'cover';
        }
      }

      Object.assign(exportNode.style, {
        width: `${EXPORT_FORMATS[exportFormat].width}px`,
        height: `${EXPORT_FORMATS[exportFormat].height}px`,
        backgroundColor: '#ffffff',
        display: 'block',
        visibility: 'visible',
        position: 'relative',
        overflow: 'hidden',
        boxSizing: 'border-box',
        containerType: 'inline-size',
      });
      applyFlyerTypographyVars(exportNode, exportTypographyVars);
      await waitForExportImages(exportNode);

      let dataUrl: string;
      try {
        dataUrl = await toPng(exportNode, {
          cacheBust: true,
          backgroundColor: '#ffffff',
          pixelRatio: 2,
        });
      } catch (innerError) {
        console.error('PDF export failed on first PNG capture, trying simple image fallback', innerError);
        replaceImageAreaWithFallback();
        dataUrl = await toPng(exportNode, {
          cacheBust: true,
          backgroundColor: '#ffffff',
          pixelRatio: 2,
        });
      }

      const pdf = new jsPDF({
        orientation: EXPORT_FORMATS[exportFormat].width > EXPORT_FORMATS[exportFormat].height ? 'landscape' : 'portrait',
        unit: 'mm',
        format: exportFormat === 'a4-poster' ? 'a4' : [EXPORT_FORMATS[exportFormat].width * 0.264583, EXPORT_FORMATS[exportFormat].height * 0.264583], // Convert pixels to mm
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      const img = new Image();
      img.src = dataUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load exported image for PDF'));
      });

      // For custom formats, fit the image to the page
      let renderWidth = pageWidth;
      let renderHeight = (img.height * renderWidth) / img.width;

      // If height exceeds page height, scale down
      if (renderHeight > pageHeight) {
        renderHeight = pageHeight;
        renderWidth = (img.width * renderHeight) / img.height;
      }

      const x = (pageWidth - renderWidth) / 2;
      const y = (pageHeight - renderHeight) / 2;

      pdf.addImage(dataUrl, 'PNG', x, y, renderWidth, renderHeight);
      pdf.save('flyer.pdf');
    } catch (error) {
      console.error('PDF export failed:', error);
      alert('Failed to export PDF');
    } finally {
      replacedImages.forEach(({ img, src }) => {
        img.src = src;
      });
      modifiedNodes.forEach(({ element, original }) => {
        if (original.filter !== undefined) element.style.filter = original.filter || '';
        if (original.backdropFilter !== undefined) element.style.backdropFilter = original.backdropFilter || '';
        if (original.boxShadow !== undefined) element.style.boxShadow = original.boxShadow || '';
        if (original.backgroundImage !== undefined) element.style.backgroundImage = original.backgroundImage || '';
        if (original.backgroundColor !== undefined) element.style.backgroundColor = original.backgroundColor || '';
      });
      restoreFlyerTypographyVars(exportNode, originalTypographyVars);
      Object.assign(exportNode.style, originalRootStyles);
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
    <div className="max-w-7xl mx-auto p-6">
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Brand Kit Panel */}
        <div className="space-y-6">
          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-4 shadow-[0_24px_70px_rgba(15,23,42,0.28)] backdrop-blur-3xl">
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
                  className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Undo"
                  title="Undo (Ctrl+Z)"
                >
                  Undo
                </button>
                <button
                  type="button"
                  onClick={redo}
                  disabled={history.future.length === 0}
                  className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Redo"
                  title="Redo (Ctrl+Shift+Z)"
                >
                  Redo
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6 shadow-[0_30px_90px_rgba(15,23,42,0.35)] backdrop-blur-3xl">
            <h3 className="text-xl font-semibold text-white mb-4">Layers</h3>
            <div className="space-y-3">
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
                  <div key={layer} className={`flex items-center justify-between gap-3 rounded-3xl border px-4 py-3 ${layerDisabled ? 'border-white/5 bg-white/[0.03]' : 'border-white/10 bg-white/5'}`}>
                    <div className="min-w-0">
                      <div className="flex items-center gap-3">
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
                        <div>
                          <p className={`text-sm font-semibold ${layerDisabled ? 'text-slate-400' : 'text-white'}`}>{label}</p>
                          <p className="text-xs text-slate-400">
                            {layerStatus}
                          </p>
                          {layer === 'logo' && activeBrandKit.logoUrl && (
                            <p className="text-xs text-cyan-200/80">Connected to the logo shown in Live Preview.</p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => updateLayer(layer, 'visible')}
                        disabled={layerDisabled}
                        className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-35"
                        aria-label={`${layers[layer].visible ? 'Hide' : 'Show'} ${label}`}
                      >
                        {layers[layer].visible ? 'Hide' : 'Show'}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateLayer(layer, 'locked')}
                        disabled={layerDisabled}
                        className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-35"
                        aria-label={`${layers[layer].locked ? 'Unlock' : 'Lock'} ${label}`}
                      >
                        {layers[layer].locked ? 'Unlock' : 'Lock'}
                      </button>
                      {(layer === 'image' || layer === 'supportImage') && !layerDisabled && (
                        <button
                          type="button"
                          onClick={() => toggleImageLayerOrder(layer)}
                          className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                          aria-label={`${layers[layer].aboveText ? 'Send behind text' : 'Bring above text'} ${label}`}
                        >
                          {layers[layer].aboveText ? 'Behind Text' : 'Above Text'}
                        </button>
                      )}
                      {!layerDisabled && (
                        <>
                          <button
                            type="button"
                            onClick={() => reorderLayer(layer, 'forward')}
                            className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                          >
                            Bring Forward
                          </button>
                          <button
                            type="button"
                            onClick={() => reorderLayer(layer, 'backward')}
                            className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                          >
                            Send Backward
                          </button>
                          <button
                            type="button"
                            onClick={() => reorderLayer(layer, 'front')}
                            className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                          >
                            Bring to Front
                          </button>
                          <button
                            type="button"
                            onClick={() => reorderLayer(layer, 'back')}
                            className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                          >
                            Send to Back
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6 shadow-[0_30px_90px_rgba(15,23,42,0.35)] backdrop-blur-3xl">
            <h3 className="text-xl font-semibold text-white mb-1">Saved Projects</h3>
            <p className="mb-4 text-sm text-slate-400">All projects you save from the editor, whether AI-generated or manually created.</p>
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="text"
                  value={projectName}
                  onChange={(event) => setProjectName(event.target.value)}
                  className="min-w-0 flex-1 rounded-3xl border border-white/15 bg-white/10 px-4 py-3 text-white placeholder:text-slate-400 outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20"
                  placeholder="Project name"
                />
                <button
                  type="button"
                  onClick={saveProject}
                  className="rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_18px_55px_rgba(56,189,248,0.2)] transition hover:scale-[1.01]"
                >
                  Save Project
                </button>
              </div>

              <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                {savedProjects.length === 0 ? (
                  <p className="rounded-3xl border border-white/10 bg-white/5 px-4 py-4 text-sm text-slate-300">
                    No saved projects yet.
                  </p>
                ) : (
                  savedProjects.map((project) => {
                    const source = getProjectSource(project.snapshot, project.source);
                    return (
                    <div key={project.id} className="rounded-3xl border border-white/10 bg-white/5 p-4">
                      <div className="flex flex-col gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-semibold text-white">{project.name}</h4>
                            <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-cyan-100">
                              {source}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400">
                            {EXPORT_FORMATS[project.snapshot.exportFormat].name} / {project.snapshot.template}
                          </p>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-3">
                          <button
                            type="button"
                            onClick={() => reopenProject(project)}
                            className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                          >
                            Reopen
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateProject(project)}
                            className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                          >
                            Duplicate
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteProject(project.id)}
                            className="rounded-full border border-red-300/20 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-100 transition hover:bg-red-500/20"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6 shadow-[0_30px_90px_rgba(15,23,42,0.35)] backdrop-blur-3xl">
            <h3 className="text-xl font-semibold text-white mb-4">Brand Kit</h3>

            <div className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">Business Name</label>
                <input
                  type="text"
                  value={activeBrandKit.businessName}
                  onFocus={rememberEditStart}
                  onBlur={() => commitEdit()}
                  onChange={(e) => updateBrandKit('businessName', e.target.value)}
                  className="w-full rounded-3xl border border-white/15 bg-white/10 px-4 py-3 text-white placeholder:text-slate-400 outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20"
                  placeholder="Your business or brand name"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-2">Primary</label>
                  <input
                    type="color"
                    value={activeBrandKit.primaryColor}
                    onFocus={rememberEditStart}
                    onBlur={() => commitEdit()}
                    onChange={(e) => updateBrandKit('primaryColor', e.target.value)}
                    className="w-full h-12 rounded-2xl border border-white/15 bg-white/10 outline-none cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-2">Secondary</label>
                  <input
                    type="color"
                    value={activeBrandKit.secondaryColor}
                    onFocus={rememberEditStart}
                    onBlur={() => commitEdit()}
                    onChange={(e) => updateBrandKit('secondaryColor', e.target.value)}
                    className="w-full h-12 rounded-2xl border border-white/15 bg-white/10 outline-none cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-2">Accent</label>
                  <input
                    type="color"
                    value={activeBrandKit.accentColor}
                    onFocus={rememberEditStart}
                    onBlur={() => commitEdit()}
                    onChange={(e) => updateBrandKit('accentColor', e.target.value)}
                    className="w-full h-12 rounded-2xl border border-white/15 bg-white/10 outline-none cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">Font Style</label>
                <DarkDropdown
                  value={activeBrandKit.fontStyle}
                  onFocus={rememberEditStart}
                  onBlur={() => commitEdit()}
                  onChange={updateFontStyle}
                  options={FONT_STYLE_OPTIONS}
                  ariaLabel="Font Style"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">Logo Upload</label>
                <div className="flex items-center gap-4">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="flex-1 text-sm text-slate-300 file:mr-4 file:py-2 file:px-4 file:rounded-2xl file:border-0 file:text-sm file:font-semibold file:bg-cyan-400/20 file:text-cyan-300 hover:file:bg-cyan-400/30"
                  />
                  {activeBrandKit.logoUrl && (
                    <div className="w-12 h-12 rounded-xl border border-white/10 overflow-hidden bg-white/5">
                      <img src={activeBrandKit.logoUrl} alt="Logo" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">Additional Picture Layer</label>
                <div className="flex items-center gap-4">
                  <input
                    ref={supportImageUploadRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleSupportImageUpload}
                    className="flex-1 text-sm text-slate-300 file:mr-4 file:py-2 file:px-4 file:rounded-2xl file:border-0 file:text-sm file:font-semibold file:bg-cyan-400/20 file:text-cyan-300 hover:file:bg-cyan-400/30"
                  />
                  {data.supportImageUrl && (
                    <div className="h-12 w-12 overflow-hidden rounded-xl border border-white/10 bg-white/5">
                      <img src={data.supportImageUrl} alt="Added picture" className="h-full w-full object-cover" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

        {/* Editor Panel */}
        <div className="space-y-6">
          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6 shadow-[0_30px_90px_rgba(15,23,42,0.35)] backdrop-blur-3xl">
            <h3 className="text-xl font-semibold text-white mb-4">Edit Flyer Content</h3>

            <div className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">Header</label>
                <input
                  type="text"
                  value={data.header}
                  onFocus={rememberEditStart}
                  onBlur={() => commitEdit()}
                  onChange={(e) => updateField('header', e.target.value)}
                  className="w-full rounded-3xl border border-white/15 bg-white/10 px-4 py-3 text-white placeholder:text-slate-400 outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20"
                  placeholder={FIELD_PLACEHOLDERS.header}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">Headline</label>
                <input
                  type="text"
                  value={data.headline}
                  onFocus={rememberEditStart}
                  onBlur={() => commitEdit()}
                  onChange={(e) => updateField('headline', e.target.value)}
                  className="w-full rounded-3xl border border-white/15 bg-white/10 px-4 py-3 text-white placeholder:text-slate-400 outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20"
                  placeholder={FIELD_PLACEHOLDERS.headline}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">Details</label>
                <textarea
                  value={data.details}
                  onFocus={rememberEditStart}
                  onBlur={() => commitEdit()}
                  onChange={(e) => updateField('details', e.target.value)}
                  className="h-24 w-full rounded-[1.5rem] border border-white/15 bg-white/10 px-4 py-4 text-white placeholder:text-slate-400 outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20 resize-none"
                  placeholder={FIELD_PLACEHOLDERS.details}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">Call to Action</label>
                <input
                  type="text"
                  value={data.cta}
                  onFocus={rememberEditStart}
                  onBlur={() => commitEdit()}
                  onChange={(e) => updateField('cta', e.target.value)}
                  className="w-full rounded-3xl border border-white/15 bg-white/10 px-4 py-3 text-white placeholder:text-slate-400 outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20"
                  placeholder={FIELD_PLACEHOLDERS.cta}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-200 mb-3">AI Regeneration</label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {REGENERATION_CONTROLS.map(({ section, label }) => {
                    const isRegenerating = regeneratingTarget === section;
                    return (
                      <button
                        key={section}
                        type="button"
                        onClick={() => regenerateSection(section)}
                        disabled={Boolean(regeneratingTarget) || loading}
                        className="rounded-full border border-white/15 bg-white/10 px-4 py-3 text-sm font-semibold text-slate-100 transition hover:border-cyan-300/45 hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isRegenerating ? 'Regenerating...' : label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {isImportDesign && (
                <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
                  <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
                    <div>
                      <label className="block text-sm font-medium text-slate-200 mb-2">Imported Image Fit</label>
                      <DarkDropdown
                        value={data.importImageFit || 'cover'}
                        onChange={updateImportImageFit}
                        options={IMAGE_FIT_OPTIONS}
                        ariaLabel="Imported Image Fit"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={centerImportedImage}
                      className="rounded-full border border-white/15 bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/15"
                    >
                      Center Image
                    </button>
                    <button
                      type="button"
                      onClick={snapImportedImageToCanvas}
                      className="rounded-full border border-white/15 bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/15"
                    >
                      Snap to Canvas
                    </button>
                  </div>
                  <label className="block text-sm font-medium text-slate-200 mb-3">AI Enhancement Tools</label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {ENHANCEMENT_CONTROLS.map(({ action, label }) => {
                      const isEnhancing = enhancingAction === action;
                      return (
                        <button
                          key={action}
                          type="button"
                          onClick={() => requestEnhancement(action)}
                          disabled={Boolean(enhancingAction) || loading}
                          className="rounded-full border border-white/15 bg-white/10 px-4 py-3 text-sm font-semibold text-slate-100 transition hover:border-cyan-300/45 hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50"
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
            </div>
          </div>

          {/* Export Panel */}
          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6 shadow-[0_30px_90px_rgba(15,23,42,0.35)] backdrop-blur-3xl">
            <h3 className="text-xl font-semibold text-white mb-4">Export Options</h3>

            {/* Format Selector */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-200 mb-3">Export Format</label>
              <DarkDropdown
                value={exportFormat}
                onChange={(value) => {
                  const nextExportFormat = value as ExportFormat;
                  commitHistory(createSnapshot(), createSnapshot({ exportFormat: nextExportFormat }));
                }}
                options={EXPORT_FORMAT_OPTIONS}
                ariaLabel="Export Format"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <button
                onClick={exportPNG}
                className="rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-4 py-3 text-sm font-semibold text-white shadow-[0_18px_55px_rgba(56,189,248,0.2)] transition hover:scale-[1.01]"
              >
                Download PNG
              </button>
              <button
                onClick={exportPDF}
                className="rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-4 py-3 text-sm font-semibold text-white shadow-[0_18px_55px_rgba(56,189,248,0.2)] transition hover:scale-[1.01]"
              >
                Download PDF
              </button>
            </div>
          </div>
        </div>
        </div>

        {/* Preview Panel */}
        <div className="space-y-6">
          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6 shadow-[0_30px_90px_rgba(15,23,42,0.35)] backdrop-blur-3xl">
            <h3 className="text-xl font-semibold text-white mb-4">Live Preview</h3>
            <input
              ref={imageUploadRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleDesignImageUpload}
              className="hidden"
            />
            <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-4">
              <div
                id="flyerRef"
                ref={flyerRef}
                data-image-src-missing={!loading && Boolean(data.imagePrompt) && !isImportDesign && !finalImageSrc ? 'true' : undefined}
                data-image-source-state={showGeneratedImageDebug ? (finalImageSrc ? 'present' : 'missing') : undefined}
                className="flyer-card relative bg-white mx-auto shadow-[0_30px_90px_rgba(15,23,42,0.35)] rounded-[1.75rem] overflow-hidden"
                onClickCapture={(event) => {
                  const target = event.target as HTMLElement;
                  if (target.closest('input, textarea, button, [data-resize-handle]')) return;
                  if (target.closest('.flyer-image-area')) {
                    openImageUpload();
                  }
                }}
                style={{
                  fontFamily: FONT_STYLES[activeBrandKit.fontStyle] ?? FONT_STYLES.modern,
                  containerType: 'inline-size',
                  width: `min(100%, ${EXPORT_FORMATS[exportFormat].previewWidth}px)`,
                  aspectRatio: `${EXPORT_FORMATS[exportFormat].width} / ${EXPORT_FORMATS[exportFormat].height}`,
                  ...typographyVars,
                }}
              >
                <style>{`.flyer-card .flyer-image-area { cursor: pointer; min-height: ${previewImageSectionHeight}; padding: 0 !important; flex: 0 0 auto; } .flyer-card .flyer-image-area img { display: block; width: 100%; height: 100%; max-width: 100%; max-height: none; object-fit: cover; opacity: 1; visibility: visible; position: relative; z-index: 1; } .flyer-card[data-image-source-state="present"] .flyer-image-area::before { content: "Image source present"; position: absolute; bottom: 0.375rem; left: 0.5rem; right: 0.5rem; z-index: 30; border-radius: 999px; background: rgba(15, 23, 42, 0.72); color: white; font-size: 0.6875rem; font-weight: 700; line-height: 1; padding: 0.35rem 0.5rem; text-align: center; pointer-events: none; } .flyer-card .flyer-image-area[data-image-error="true"] img, .flyer-card[data-image-src-missing="true"] .flyer-image-area > * { display: none !important; } .flyer-card .flyer-image-area[data-image-error="true"]::after, .flyer-card[data-image-src-missing="true"] .flyer-image-area::after { content: "Image failed to load"; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 1rem; background: #e2e8f0; color: #334155; font-size: 0.875rem; font-weight: 700; text-align: center; z-index: 20; } .flyer-card[data-image-src-missing="true"] .flyer-image-area::after { content: "No image source resolved"; }`}</style>
                {!layers.image.visible && Boolean(data.importedImageUrl) && (
                  <style>{`.flyer-card .flyer-image-area img { display: none !important; }`}</style>
                )}
                {renderFlyerContent()}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="pointer-events-none fixed left-[-10000px] top-0" aria-hidden="true">
        <div
          ref={exportFlyerRef}
          data-image-src-missing={!loading && Boolean(data.imagePrompt) && !isImportDesign && !finalImageSrc ? 'true' : undefined}
          className="flyer-card relative overflow-hidden rounded-[1.75rem] bg-white"
          style={{
            fontFamily: FONT_STYLES[activeBrandKit.fontStyle] ?? FONT_STYLES.modern,
            containerType: 'inline-size',
            width: `${EXPORT_FORMATS[exportFormat].width}px`,
            height: `${EXPORT_FORMATS[exportFormat].height}px`,
            ...exportTypographyVars,
          }}
        >
          <style>{`.flyer-card .flyer-image-area { min-height: ${exportImageSectionHeight}; padding: 0 !important; flex: 0 0 auto; } .flyer-card .flyer-image-area img { display: block; width: 100%; height: 100%; max-width: 100%; max-height: none; object-fit: cover; opacity: 1; visibility: visible; position: relative; z-index: 1; } .flyer-card .flyer-image-area[data-image-error="true"] img, .flyer-card[data-image-src-missing="true"] .flyer-image-area > * { display: none !important; } .flyer-card .flyer-image-area[data-image-error="true"]::after, .flyer-card[data-image-src-missing="true"] .flyer-image-area::after { content: "Image failed to load"; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 1rem; background: #e2e8f0; color: #334155; font-size: 0.875rem; font-weight: 700; text-align: center; z-index: 20; } .flyer-card[data-image-src-missing="true"] .flyer-image-area::after { content: "No image source resolved"; }`}</style>
          {!layers.image.visible && Boolean(data.importedImageUrl) && (
            <style>{`.flyer-card .flyer-image-area img { display: none !important; }`}</style>
          )}
          {renderFlyerContent(exportFlyerRef, true)}
        </div>
      </div>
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
            className="w-full bg-transparent text-[length:var(--flyer-headline-size)] font-black leading-[var(--flyer-headline-leading)] text-white outline-none drop-shadow-[0_3px_10px_rgba(0,0,0,0.55)]"
            ref={focusWithoutScroll}
          />
        ) : (
          <h2
            className="cursor-pointer rounded px-2 py-1 text-[length:var(--flyer-headline-size)] font-black leading-[var(--flyer-headline-leading)] text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.55)] transition hover:bg-white/10"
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
            className="w-full resize-none bg-transparent text-[length:var(--flyer-detail-size)] font-semibold leading-[var(--flyer-detail-leading)] text-white outline-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)]"
            ref={focusWithoutScroll}
          />
        ) : (
          <p
            className="cursor-pointer rounded px-2 py-1 text-[length:var(--flyer-detail-size)] font-semibold leading-[var(--flyer-detail-leading)] text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)] transition hover:bg-white/10"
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
            className="rounded-full border border-white/30 px-[var(--flyer-cta-x)] py-[var(--flyer-cta-y)] text-[length:var(--flyer-cta-size)] font-bold text-white outline-none"
            style={{ backgroundColor: brandKit.accentColor }}
            ref={focusWithoutScroll}
          />
        ) : (
          <button
            className="rounded-full border border-white/30 px-[var(--flyer-cta-x)] py-[var(--flyer-cta-y)] text-[length:var(--flyer-cta-size)] font-bold text-white shadow-[0_14px_40px_rgba(15,23,42,0.25)] transition hover:opacity-90"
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
        className="generated-hero-image-block relative z-10 w-full flex-none overflow-hidden bg-slate-100"
        style={{
          width: '100%',
          height: '320px',
          minHeight: '320px',
          maxHeight: '320px',
          flexBasis: '320px',
          flexShrink: 0,
          overflow: 'hidden',
          border: process.env.NODE_ENV === 'development' ? '2px solid red' : undefined,
        }}
      >
        <img
          src={finalImageSrc}
          alt="Generated flyer visual"
          crossOrigin="anonymous"
          style={{
            width: '100%',
            height: '320px',
            objectFit: 'cover',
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
              className={`${headlineSize} font-bold leading-[var(--flyer-headline-leading)] text-slate-950 bg-transparent border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <h2
              className={`${headlineSize} font-bold leading-[var(--flyer-headline-leading)] text-slate-950 cursor-pointer hover:bg-slate-100 rounded px-2 py-1 transition-colors`}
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
              className={`${detailSize} leading-[var(--flyer-detail-leading)] text-slate-700 bg-transparent border-none outline-none resize-none`}
              rows={4}
              ref={focusWithoutScroll}
            />
          ) : (
            <p
              className={`${detailSize} leading-[var(--flyer-detail-leading)] text-slate-700 cursor-pointer hover:bg-slate-100 rounded px-2 py-1 transition-colors`}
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
              className={`w-full rounded-full bg-slate-950 ${ctaPadding} ${ctaTextSize} font-semibold text-white shadow-[0_14px_40px_rgba(15,23,42,0.25)] transition hover:opacity-90 border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <button
              className={`w-full rounded-full ${ctaPadding} ${ctaTextSize} font-semibold text-white shadow-[0_14px_40px_rgba(15,23,42,0.25)] transition hover:opacity-90 cursor-pointer`}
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
            <p className="text-sm">Generating AI Image...</p>
          </div>
        ) : data.imageUrl ? (
          <img
            src={data.imageUrl}
            alt="AI Generated"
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
            <p className="text-sm">{data.imagePrompt ? 'Image failed to load' : 'AI Image Placeholder'}</p>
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
              className={`${headlineSize} font-serif font-bold leading-[var(--flyer-headline-leading)] text-slate-950 bg-transparent border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <h2
              className={`${headlineSize} font-serif font-bold leading-[var(--flyer-headline-leading)] text-slate-950 cursor-pointer hover:bg-amber-100 rounded px-2 py-1 transition-colors`}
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
              className={`${detailSize} leading-[var(--flyer-detail-leading)] text-slate-800 bg-transparent border-none outline-none resize-none`}
              rows={3}
              ref={focusWithoutScroll}
            />
          ) : (
            <p
              className={`${detailSize} leading-[var(--flyer-detail-leading)] text-slate-800 cursor-pointer hover:bg-amber-100 rounded px-2 py-1 transition-colors`}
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
              className={`w-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-500 ${ctaPadding} ${ctaTextSize} font-semibold text-white shadow-lg border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <button
              className={`w-full rounded-full ${ctaPadding} ${ctaTextSize} font-semibold text-white shadow-lg cursor-pointer transition-all`}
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
            <p className="text-sm">Generating AI Image...</p>
          </div>
        ) : data.imageUrl ? (
          <img
            src={data.imageUrl}
            alt="AI Generated"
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
            <p className="text-sm">{data.imagePrompt ? 'Image failed to load' : 'AI Image Placeholder'}</p>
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
              className={`${headlineSize} font-black leading-[var(--flyer-headline-leading)] text-white bg-transparent border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <h2
              className={`${headlineSize} font-black leading-[var(--flyer-headline-leading)] text-white cursor-pointer hover:bg-white/10 rounded px-2 py-1 transition-colors`}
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
              className={`${detailSize} leading-[var(--flyer-detail-leading)] text-pink-100 bg-transparent border-none outline-none resize-none`}
              rows={2}
              ref={focusWithoutScroll}
            />
          ) : (
            <p
              className={`${detailSize} leading-[var(--flyer-detail-leading)] text-pink-100 cursor-pointer hover:bg-white/10 rounded px-2 py-1 transition-colors`}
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
              className={`w-full ${ctaPadding} ${ctaTextSize} font-black text-white bg-gradient-to-r from-pink-500 to-purple-500 rounded-full shadow-2xl border-none outline-none uppercase tracking-wider`}
              ref={focusWithoutScroll}
            />
          ) : (
            <button
              className={`w-full ${ctaPadding} ${ctaTextSize} font-black text-white rounded-full shadow-2xl cursor-pointer transition-all uppercase tracking-wider`}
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
            <p className="text-sm">Generating AI Image...</p>
          </div>
        ) : data.imageUrl ? (
          <img
            src={data.imageUrl}
            alt="AI Generated"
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
            <p className="text-sm">{data.imagePrompt ? 'Image failed to load' : 'AI Image Placeholder'}</p>
            {!data.imageUrl && !loading && initialData && (
              <p className="text-xs text-red-500 mt-1">AI image generation failed. Showing placeholder instead.</p>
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
              className={`${headlineSize} font-bold leading-[var(--flyer-headline-leading)] text-slate-950 bg-transparent border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <h2
              className={`${headlineSize} font-bold leading-[var(--flyer-headline-leading)] text-slate-950 cursor-pointer hover:bg-orange-100 rounded px-2 py-1 transition-colors`}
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
              className={`${detailSize} leading-[var(--flyer-detail-leading)] text-slate-700 bg-transparent border-none outline-none resize-none`}
              rows={4}
              ref={focusWithoutScroll}
            />
          ) : (
            <p
              className={`${detailSize} leading-[var(--flyer-detail-leading)] text-slate-700 cursor-pointer hover:bg-orange-100 rounded px-2 py-1 transition-colors`}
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
              className={`w-full rounded-full bg-gradient-to-r from-green-500 to-emerald-500 ${ctaPadding} ${ctaTextSize} font-bold text-white shadow-lg border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <button
              className={`w-full rounded-full ${ctaPadding} ${ctaTextSize} font-bold text-white shadow-lg cursor-pointer transition-all`}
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
            <p className="text-sm">Generating AI Image...</p>
          </div>
        ) : data.imageUrl ? (
          <img
            src={data.imageUrl}
            alt="AI Generated"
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
            <p className="text-sm">{data.imagePrompt ? 'Image failed to load' : 'AI Image Placeholder'}</p>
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
              className={`${headlineSize} font-bold leading-[var(--flyer-headline-leading)] text-slate-950 bg-transparent border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <h2
              className={`${headlineSize} font-bold leading-[var(--flyer-headline-leading)] text-slate-950 cursor-pointer hover:bg-blue-100 rounded px-2 py-1 transition-colors`}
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
              className={`${detailSize} leading-[var(--flyer-detail-leading)] text-slate-800 bg-transparent border-none outline-none resize-none`}
              rows={3}
              ref={focusWithoutScroll}
            />
          ) : (
            <p
              className={`${detailSize} leading-[var(--flyer-detail-leading)] text-slate-800 cursor-pointer hover:bg-blue-100 rounded px-2 py-1 transition-colors`}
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
              className={`w-full rounded-lg bg-blue-600 ${ctaPadding} ${ctaTextSize} font-semibold text-white shadow-md border-none outline-none`}
              ref={focusWithoutScroll}
            />
          ) : (
            <button
              className={`w-full rounded-lg ${ctaPadding} ${ctaTextSize} font-semibold text-white shadow-md cursor-pointer transition-colors`}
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
            alt="AI Generated"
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
            <p className="text-sm font-bold">{data.imagePrompt ? 'Image failed to load' : 'Image Placeholder'}</p>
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
              className={`${headlineSize} font-black leading-[var(--flyer-headline-leading)] text-white bg-transparent border-none outline-none uppercase`}
              ref={focusWithoutScroll}
            />
          ) : (
            <h2
              className={`${headlineSize} font-black leading-[var(--flyer-headline-leading)] text-white cursor-pointer hover:text-yellow-300 rounded px-2 py-1 transition-colors uppercase`}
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
              className={`${detailSize} leading-[var(--flyer-detail-leading)] text-yellow-300 bg-transparent border-none outline-none resize-none font-bold`}
              rows={2}
              ref={focusWithoutScroll}
            />
          ) : (
            <p
              className={`${detailSize} leading-[var(--flyer-detail-leading)] text-yellow-300 cursor-pointer hover:text-yellow-200 rounded px-2 py-1 transition-colors font-bold`}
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
              className={`w-full ${ctaPadding} ${ctaTextSize} font-black text-black bg-white rounded-lg shadow-2xl border-none outline-none uppercase`}
              ref={focusWithoutScroll}
            />
          ) : (
            <button
              className={`w-full ${ctaPadding} ${ctaTextSize} font-black rounded-lg shadow-2xl cursor-pointer transition-all uppercase`}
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



