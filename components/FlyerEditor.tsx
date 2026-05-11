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
}

export interface BrandKit {
  businessName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontStyle: string;
  logoUrl?: string;
}

type LayoutTarget = 'logo' | 'headline' | 'details' | 'cta';
type LayerTarget = LayoutTarget | 'image';
type RegenerationTarget = 'headline' | 'details' | 'cta' | 'image';

type LayoutItem = {
  x: number;
  y: number;
  size?: number;
};

type LayoutState = Record<LayoutTarget, LayoutItem>;
type LayerState = Record<LayerTarget, { locked: boolean; visible: boolean }>;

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
  createdAt: string;
  updatedAt: string;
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
const DRAG_SAFE_PADDING = 16;
const SECTION_SAFE_GAP = 16;
const ORDERED_TEXT_TARGETS: LayoutTarget[] = ['headline', 'details', 'cta'];
const MAX_HISTORY = 60;
const PROJECTS_STORAGE_KEY = 'autodesign-studio-projects';
const MAX_SAVED_PROJECTS = 20;
const MAX_LOGO_FILE_SIZE = 2 * 1024 * 1024;
const SAFE_LOGO_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const FONT_STYLE_OPTIONS = [
  { value: 'modern', label: 'Modern' },
  { value: 'classic', label: 'Classic' },
  { value: 'bold', label: 'Bold' },
  { value: 'elegant', label: 'Elegant' },
  { value: 'playful', label: 'Playful' },
];
const EXPORT_FORMAT_OPTIONS = Object.entries(EXPORT_FORMATS).map(([value, format]) => ({
  value,
  label: `${format.name} (${format.width}x${format.height})`,
}));
const LAYER_CONTROLS: Array<{ layer: LayerTarget; label: string }> = [
  { layer: 'logo', label: 'Logo' },
  { layer: 'headline', label: 'Headline' },
  { layer: 'details', label: 'Details' },
  { layer: 'cta', label: 'CTA' },
  { layer: 'image', label: 'Image' },
];
const REGENERATION_CONTROLS: Array<{ section: RegenerationTarget; label: string }> = [
  { section: 'headline', label: 'Regenerate Headline' },
  { section: 'details', label: 'Regenerate Details' },
  { section: 'cta', label: 'Regenerate CTA' },
  { section: 'image', label: 'Regenerate Image' },
];

const DEFAULT_LAYOUT: LayoutState = {
  logo: { x: 0, y: 0, size: 56 },
  headline: { x: 0, y: 0 },
  details: { x: 0, y: 0 },
  cta: { x: 0, y: 0 },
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

const DEFAULT_LAYERS: LayerState = {
  logo: { locked: false, visible: true },
  headline: { locked: false, visible: true },
  details: { locked: false, visible: true },
  cta: { locked: false, visible: true },
  image: { locked: false, visible: true },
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
    imageUrl: initialData.imageUrl ?? '',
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
  },
  layers: {
    logo: { ...snapshot.layers.logo },
    headline: { ...snapshot.layers.headline },
    details: { ...snapshot.layers.details },
    cta: { ...snapshot.layers.cta },
    image: { ...snapshot.layers.image },
  },
  template: snapshot.template,
  exportFormat: snapshot.exportFormat,
});

const normalizeSnapshot = (snapshot: EditorSnapshot): EditorSnapshot => ({
  data: {
    header: snapshot.data?.header || 'Your Company',
    headline: snapshot.data?.headline || 'Amazing Headline Here',
    details: snapshot.data?.details || 'Add your detailed description here. This is where you can explain your offer, event, or product in more detail.',
    cta: snapshot.data?.cta || 'Call to Action',
    imagePrompt: snapshot.data?.imagePrompt,
    sourcePrompt: snapshot.data?.sourcePrompt,
    imageUrl: snapshot.data?.imageUrl,
  },
  brandKit: { ...DEFAULT_BRAND_KIT, ...(snapshot.brandKit || {}) },
  layout: {
    logo: { ...DEFAULT_LAYOUT.logo, ...(snapshot.layout?.logo || {}) },
    headline: { ...DEFAULT_LAYOUT.headline, ...(snapshot.layout?.headline || {}) },
    details: { ...DEFAULT_LAYOUT.details, ...(snapshot.layout?.details || {}) },
    cta: { ...DEFAULT_LAYOUT.cta, ...(snapshot.layout?.cta || {}) },
  },
  layers: {
    logo: { ...DEFAULT_LAYERS.logo, ...(snapshot.layers?.logo || {}) },
    headline: { ...DEFAULT_LAYERS.headline, ...(snapshot.layers?.headline || {}) },
    details: { ...DEFAULT_LAYERS.details, ...(snapshot.layers?.details || {}) },
    cta: { ...DEFAULT_LAYERS.cta, ...(snapshot.layers?.cta || {}) },
    image: { ...DEFAULT_LAYERS.image, ...(snapshot.layers?.image || {}) },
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
const DRAG_LAYER: Record<LayoutTarget, string> = {
  logo: 'z-40',
  headline: 'z-30',
  details: 'z-30',
  cta: 'z-30',
};

const isTextTarget = (id: LayoutTarget) => ORDERED_TEXT_TARGETS.includes(id);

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
    if (target.closest('input, textarea, select, [data-resize-handle]')) return;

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

  const startResize = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (layer.locked) return;
    event.preventDefault();
    event.stopPropagation();
    const startSize = itemLayout.size ?? DEFAULT_LAYOUT.logo.size ?? 56;
    const pointerX = event.clientX;
    const previousLayout = layout;
    let nextLayout = layout;
    const item = itemRef.current;
    const boundary = item?.closest<HTMLElement>('[data-drag-boundary]');
    const boundaryRect = boundary?.getBoundingClientRect();
    const maxSize = boundaryRect && item
      ? Math.min(MAX_LOGO_SIZE, boundaryRect.right - item.getBoundingClientRect().left, boundaryRect.bottom - item.getBoundingClientRect().top)
      : MAX_LOGO_SIZE;

    const handleMove = (moveEvent: PointerEvent) => {
      const nextSize = clamp(snapToGrid(startSize + moveEvent.clientX - pointerX), MIN_LOGO_SIZE, maxSize);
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

  return (
    <div
      ref={itemRef}
      data-drag-id={id}
      className={`group relative touch-none select-none ${layer.locked ? 'cursor-not-allowed' : ''} ${DRAG_LAYER[id]} ${className}`}
      style={{ transform: `translate3d(${itemLayout.x}px, ${itemLayout.y}px, 0)` }}
      onPointerDown={startDrag}
    >
      {children}
      <span className={`pointer-events-none absolute inset-0 rounded-[inherit] ring-0 transition ${layer.locked ? 'group-hover:ring-2 group-hover:ring-amber-300/60' : 'group-hover:ring-2 group-hover:ring-white/45'}`} />
      {resizable && !layer.locked && (
        <button
          type="button"
          aria-label="Resize logo"
          data-resize-handle
          onPointerDown={startResize}
          className="absolute -bottom-2 -right-2 hidden h-5 w-5 rounded-full border border-white/50 bg-slate-950/80 shadow-lg group-hover:block"
        />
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
    header: initialData?.header || 'Your Company',
    headline: initialData?.headline || 'Amazing Headline Here',
    details: initialData?.details || 'Add your detailed description here. This is where you can explain your offer, event, or product in more detail.',
    cta: initialData?.cta || 'Call to Action',
    imagePrompt: initialData?.imagePrompt,
    sourcePrompt: initialData?.sourcePrompt,
    imageUrl: initialData?.imageUrl,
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
  const [projectName, setProjectName] = useState('');
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>([]);
  const [history, setHistory] = useState<HistoryState>({
    past: [],
    present: initialSnapshot,
    future: [],
  });

  const flyerRef = useRef<HTMLDivElement>(null);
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
    },
    layers: {
      logo: { ...presentRef.current.layers.logo },
      headline: { ...presentRef.current.layers.headline },
      details: { ...presentRef.current.layers.details },
      cta: { ...presentRef.current.layers.cta },
      image: { ...presentRef.current.layers.image },
    },
    template: presentRef.current.template,
    exportFormat: presentRef.current.exportFormat,
    ...overrides,
  }), []);

  const snapshotsMatch = (a: EditorSnapshot, b: EditorSnapshot) => JSON.stringify(a) === JSON.stringify(b);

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
      data: field === 'businessName' && value.trim() && (!snapshot.data.header || snapshot.data.header === 'Your Company')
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

  const handleLayoutCommit = useCallback((previousLayout: LayoutState, nextLayout: LayoutState) => {
    commitHistory(createSnapshot({ layout: previousLayout }), createSnapshot({ layout: nextLayout }));
  }, [commitHistory, createSnapshot]);

  const updateLayer = useCallback((layer: LayerTarget, key: 'locked' | 'visible') => {
    const previousSnapshot = createSnapshot();
    const currentLayers = presentRef.current.layers;
    const nextLayers: LayerState = {
      logo: { ...currentLayers.logo },
      headline: { ...currentLayers.headline },
      details: { ...currentLayers.details },
      cta: { ...currentLayers.cta },
      image: { ...currentLayers.image },
    };
    nextLayers[layer] = {
      ...nextLayers[layer],
      [key]: !nextLayers[layer][key],
    };
    commitHistory(previousSnapshot, createSnapshot({ layers: nextLayers }));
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
        nextData.imageUrl = regeneratedData.imageUrl;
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
      header: initialData.header ?? presentRef.current.data.header,
      headline: initialData.headline ?? presentRef.current.data.headline,
      details: initialData.details ?? presentRef.current.data.details,
      cta: initialData.cta ?? presentRef.current.data.cta,
      imagePrompt: initialData.imagePrompt ?? presentRef.current.data.imagePrompt,
      sourcePrompt: initialData.sourcePrompt ?? presentRef.current.data.sourcePrompt,
      imageUrl: initialData.imageUrl,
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

  const hasImage = Boolean(data.imageUrl);
  const headlineSize = 'text-[length:var(--flyer-headline-size)]';
  const detailSize = 'text-[length:var(--flyer-detail-size)]';
  const ctaTextSize = 'text-[length:var(--flyer-cta-size)]';
  const contentPadding = 'px-[var(--flyer-content-x)] pb-[var(--flyer-content-bottom)] pt-[var(--flyer-content-top)]';
  const stackSpacing = 'space-y-[var(--flyer-stack-gap)]';
  const ctaSpacing = 'mt-[var(--flyer-cta-gap)]';
  const ctaPadding = 'px-[var(--flyer-cta-x)] py-[var(--flyer-cta-y)]';
  const imageSectionHeight = hasImage ? '52%' : '28%';
  const typographyVars = getFlyerTypographyVars(exportFormat, EXPORT_FORMATS[exportFormat].previewWidth);
  const exportTypographyVars = getFlyerTypographyVars(exportFormat, EXPORT_FORMATS[exportFormat].width, true);

  const exportPNG = async () => {
    console.log('PNG export clicked', { imageUrl: data.imageUrl });
    if (!flyerRef.current) {
      console.error('PNG export failed: flyerRef is not available');
      alert('Failed to export PNG');
      return;
    }

    const exportNode = flyerRef.current;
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
      images.forEach((img) => {
        if (isExternalImage(img.src)) {
          replacedImages.push({ img, src: img.src });
          img.src = imagePlaceholder;
          img.style.width = '100%';
          img.style.height = '100%';
          img.style.objectFit = 'cover';
        }
      });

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
    } catch (error) {
      console.error('PNG export failed:', error);
      alert('Failed to export PNG');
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

  const exportPDF = async () => {
    console.log('PDF export clicked', { imageUrl: data.imageUrl });
    if (!flyerRef.current) {
      console.error('PDF export failed: flyerRef is not available');
      alert('Failed to export PDF');
      return;
    }

    const exportNode = flyerRef.current;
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
      images.forEach((img) => {
        if (isExternalImage(img.src)) {
          replacedImages.push({ img, src: img.src });
          img.src = imagePlaceholder;
          img.style.width = '100%';
          img.style.height = '100%';
          img.style.objectFit = 'cover';
        }
      });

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

  const renderFlyerContent = () => {
    const commonProps = {
      editingField,
      data,
      handleFieldChange,
      stopEditing,
      handleKeyDown,
      startEditing,
      loading,
      initialData,
      imageSectionHeight,
      hasImage,
      headlineSize,
      detailSize,
      ctaTextSize,
      contentPadding,
      stackSpacing,
      ctaSpacing,
      ctaPadding,
      setImageLoaded,
      brandKit: activeBrandKit,
      layout,
      setLayout: (updater: (previousLayout: LayoutState) => LayoutState) => updatePresent((snapshot) => ({
        ...snapshot,
        layout: updater(snapshot.layout),
      })),
      onLayoutCommit: handleLayoutCommit,
      flyerRef,
    };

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
              {LAYER_CONTROLS.map(({ layer, label }) => (
                <div key={layer} className="flex items-center justify-between gap-3 rounded-3xl border border-white/10 bg-white/5 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-white">{label}</p>
                    <p className="text-xs text-slate-400">
                      {layers[layer].visible ? 'Visible' : 'Hidden'} / {layers[layer].locked ? 'Locked' : 'Unlocked'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => updateLayer(layer, 'visible')}
                      className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                      aria-label={`${layers[layer].visible ? 'Hide' : 'Show'} ${label}`}
                    >
                      {layers[layer].visible ? 'Hide' : 'Show'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLayer(layer, 'locked')}
                      className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                      aria-label={`${layers[layer].locked ? 'Unlock' : 'Lock'} ${label}`}
                    >
                      {layers[layer].locked ? 'Unlock' : 'Lock'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6 shadow-[0_30px_90px_rgba(15,23,42,0.35)] backdrop-blur-3xl">
            <h3 className="text-xl font-semibold text-white mb-4">My Projects</h3>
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
                  savedProjects.map((project) => (
                    <div key={project.id} className="rounded-3xl border border-white/10 bg-white/5 p-4">
                      <div className="flex flex-col gap-3">
                        <div>
                          <h4 className="font-semibold text-white">{project.name}</h4>
                          <p className="text-xs text-slate-400">
                            {EXPORT_FORMATS[project.snapshot.exportFormat].name} · {project.snapshot.template}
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
                  ))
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
                  placeholder="Company name or header"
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
                  placeholder="Main headline"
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
                  placeholder="Detailed description"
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
                  placeholder="Button text"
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
            <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-4">
              <div
                id="flyerRef"
                ref={flyerRef}
                className="flyer-card relative bg-white mx-auto shadow-[0_30px_90px_rgba(15,23,42,0.35)] rounded-[1.75rem] overflow-hidden"
                style={{
                  fontFamily: FONT_STYLES[activeBrandKit.fontStyle] ?? FONT_STYLES.modern,
                  containerType: 'inline-size',
                  width: `${EXPORT_FORMATS[exportFormat].previewWidth}px`,
                  height: `${EXPORT_FORMATS[exportFormat].previewHeight}px`,
                  ...typographyVars,
                }}
              >
                {!layers.image.visible && (
                  <style>{`.flyer-card .flyer-image-area > * { display: none !important; }`}</style>
                )}
                {renderFlyerContent()}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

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

const DefaultFlyer = ({ editingField, data, handleFieldChange, stopEditing, handleKeyDown, startEditing, loading, initialData, imageSectionHeight, hasImage, headlineSize, detailSize, ctaTextSize, contentPadding, stackSpacing, ctaSpacing, ctaPadding, setImageLoaded, brandKit, layout, setLayout, onLayoutCommit, flyerRef }: any) => (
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
            autoFocus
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
            onLoad={() => setImageLoaded(true)}
          />
        ) : (
          <div className="text-center text-slate-500">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-slate-200">
              <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            </div>
            <p className="text-sm">AI Image Placeholder</p>
            {!data.imageUrl && !loading && initialData && (
              <p className="text-xs text-red-500 mt-1">AI image generation failed. Showing placeholder instead.</p>
            )}
          </div>
        )}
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
              autoFocus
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
              autoFocus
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
              autoFocus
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
            autoFocus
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
            onLoad={() => setImageLoaded(true)}
          />
        ) : (
          <div className="text-center text-slate-500">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-slate-200">
              <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            </div>
            <p className="text-sm">AI Image Placeholder</p>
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
              autoFocus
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
              autoFocus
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
              autoFocus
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
            autoFocus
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
            onLoad={() => setImageLoaded(true)}
          />
        ) : (
          <div className="text-center text-slate-500">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-slate-700">
              <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            </div>
            <p className="text-sm">AI Image Placeholder</p>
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
              autoFocus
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
              autoFocus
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
              autoFocus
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
            autoFocus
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
            onLoad={() => setImageLoaded(true)}
          />
        ) : (
          <div className="text-center text-slate-500">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-slate-200">
              <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            </div>
            <p className="text-sm">AI Image Placeholder</p>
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
              autoFocus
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
              autoFocus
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
              autoFocus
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
            autoFocus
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
            onLoad={() => setImageLoaded(true)}
          />
        ) : (
          <div className="text-center text-slate-600">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-slate-300">
              <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            </div>
            <p className="text-sm">AI Image Placeholder</p>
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
              autoFocus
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
              autoFocus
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
              autoFocus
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
            autoFocus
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
            onLoad={() => setImageLoaded(true)}
          />
        ) : (
          <div className="text-center text-white">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-white/20">
              <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            </div>
            <p className="text-sm font-bold">Image Placeholder</p>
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
              autoFocus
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
              autoFocus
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
              autoFocus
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
