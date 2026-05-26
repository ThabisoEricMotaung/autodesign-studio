'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';

export type CanvasElementType = 'headline' | 'details' | 'cta' | 'image' | null;

export type CanvasTextStyle = {
  align?: 'left' | 'center' | 'right';
  weight?: string;
  color?: string;
  tracking?: string;
  sizeScale?: number;
};

export type CanvasStyleMap = {
  headline?: CanvasTextStyle;
  details?: CanvasTextStyle;
  cta?: CanvasTextStyle;
};

type Props = {
  selectedElement: CanvasElementType;
  canvasStyles: CanvasStyleMap;
  imageHeightScale: number;
  onTextStyleChange: (element: 'headline' | 'details' | 'cta', key: keyof CanvasTextStyle, value: string | number) => void;
  onImageHeightChange: (scale: number) => void;
  onRegenerateImage: () => void;
  onReplaceImage: () => void;
  flyerRef: RefObject<HTMLDivElement | null>;
  isRegenerating: boolean;
  hasImage: boolean;
};

const TEXT_COLORS = [
  { label: 'White', value: '#ffffff' },
  { label: 'Soft White', value: '#f8fafc' },
  { label: 'Yellow', value: '#fde047' },
  { label: 'Gold', value: '#f59e0b' },
  { label: 'Cyan', value: '#22d3ee' },
  { label: 'Violet', value: '#a78bfa' },
  { label: 'Coral', value: '#f97316' },
  { label: 'Slate', value: '#94a3b8' },
  { label: 'Black', value: '#0f172a' },
];

const WEIGHT_OPTIONS = [
  { label: 'Regular', value: '400' },
  { label: 'Semi', value: '600' },
  { label: 'Bold', value: '700' },
  { label: 'Black', value: '900' },
] as const;

const TRACKING_OPTIONS = [
  { label: 'Tight', value: '-0.03em', icon: 'T⁻' },
  { label: 'Normal', value: '0em', icon: 'T' },
  { label: 'Wide', value: '0.08em', icon: 'T⁺' },
  { label: 'Widest', value: '0.18em', icon: 'T⁺⁺' },
] as const;

const ELEMENT_LABELS: Record<string, string> = {
  headline: 'Headline',
  details: 'Details',
  cta: 'CTA Button',
  image: 'Image',
};

const AlignIcon = ({ type }: { type: 'left' | 'center' | 'right' }) => (
  <svg viewBox="0 0 14 10" fill="currentColor" className="h-3 w-3.5">
    {type === 'left' && (
      <>
        <rect x="0" y="0" width="14" height="1.5" rx="0.75" />
        <rect x="0" y="4" width="9" height="1.5" rx="0.75" />
        <rect x="0" y="8" width="11" height="1.5" rx="0.75" />
      </>
    )}
    {type === 'center' && (
      <>
        <rect x="0" y="0" width="14" height="1.5" rx="0.75" />
        <rect x="2.5" y="4" width="9" height="1.5" rx="0.75" />
        <rect x="1.5" y="8" width="11" height="1.5" rx="0.75" />
      </>
    )}
    {type === 'right' && (
      <>
        <rect x="0" y="0" width="14" height="1.5" rx="0.75" />
        <rect x="5" y="4" width="9" height="1.5" rx="0.75" />
        <rect x="3" y="8" width="11" height="1.5" rx="0.75" />
      </>
    )}
  </svg>
);

export default function CanvasToolbar({
  selectedElement,
  canvasStyles,
  imageHeightScale,
  onTextStyleChange,
  onImageHeightChange,
  onRegenerateImage,
  onReplaceImage,
  flyerRef,
  isRegenerating,
}: Props) {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [toolbarTop, setToolbarTop] = useState<number>(-72);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!selectedElement || !flyerRef.current) {
      setVisible(false);
      return;
    }

    const flyer = flyerRef.current;

    const compute = () => {
      const dragId = selectedElement === 'image' ? 'image' : selectedElement;
      const el = flyer.querySelector<HTMLElement>(`[data-drag-id="${dragId}"]`);
      const toolbarH = toolbarRef.current?.offsetHeight ?? 68;
      const GAP = 8;

      if (!el) {
        setToolbarTop(-(toolbarH + GAP));
        setVisible(true);
        return;
      }

      const flyerRect = flyer.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const relTop = elRect.top - flyerRect.top;
      const aboveTop = relTop - toolbarH - GAP;
      const belowTop = elRect.bottom - flyerRect.top + GAP;

      setToolbarTop(aboveTop >= -(toolbarH + GAP + 4) ? aboveTop : belowTop);
      setVisible(true);
    };

    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(flyer);
    return () => ro.disconnect();
  }, [selectedElement, flyerRef]);

  if (!selectedElement) return null;

  const isText =
    selectedElement === 'headline' ||
    selectedElement === 'details' ||
    selectedElement === 'cta';

  const textStyle: CanvasTextStyle =
    isText ? (canvasStyles[selectedElement as 'headline' | 'details' | 'cta'] ?? {}) : {};

  const hasCustomStyle = Boolean(
    textStyle.color ||
    textStyle.weight ||
    textStyle.align ||
    textStyle.tracking ||
    (textStyle.sizeScale !== undefined && textStyle.sizeScale !== 1),
  );

  const imgPct = Math.round(imageHeightScale * 100);

  return (
    <div
      ref={toolbarRef}
      className="pointer-events-none absolute left-0 right-0 z-50 flex justify-center"
      style={{
        top: `${toolbarTop}px`,
        transition: 'top 180ms cubic-bezier(0.4, 0, 0.2, 1), opacity 150ms ease',
        opacity: visible ? 1 : 0,
      }}
      aria-label={`Canvas controls for ${ELEMENT_LABELS[selectedElement] ?? selectedElement}`}
    >
      <div className="pointer-events-auto inline-flex max-w-full flex-col gap-0 overflow-hidden rounded-2xl border border-white/[0.13] bg-slate-950/95 shadow-[0_12px_40px_rgba(0,0,0,0.65),0_0_0_1px_rgba(255,255,255,0.04)] backdrop-blur-3xl">

        {/* Header strip */}
        <div className="flex items-center gap-2 border-b border-white/[0.08] px-3 py-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
          <span className="text-[0.6rem] font-bold uppercase tracking-[0.22em] text-cyan-300/90">
            {ELEMENT_LABELS[selectedElement]}
          </span>
          <span className="ml-auto text-[0.55rem] text-slate-600">esc to deselect</span>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">

          {isText && (
            <>
              {/* Size */}
              <div className="flex items-center gap-1">
                <button
                  onClick={() =>
                    onTextStyleChange(
                      selectedElement as 'headline' | 'details' | 'cta',
                      'sizeScale',
                      Math.max(0.55, +((textStyle.sizeScale ?? 1) - 0.1).toFixed(2)),
                    )
                  }
                  className="flex h-7 w-7 sm:h-6 sm:w-6 items-center justify-center rounded-lg bg-white/[0.07] text-[0.6rem] font-bold text-slate-300 transition hover:bg-white/[0.14] hover:text-white active:scale-95"
                  title="Decrease text size"
                >
                  A-
                </button>
                <span className="w-9 text-center text-[0.6rem] tabular-nums text-slate-400">
                  {Math.round((textStyle.sizeScale ?? 1) * 100)}%
                </span>
                <button
                  onClick={() =>
                    onTextStyleChange(
                      selectedElement as 'headline' | 'details' | 'cta',
                      'sizeScale',
                      Math.min(1.9, +((textStyle.sizeScale ?? 1) + 0.1).toFixed(2)),
                    )
                  }
                  className="flex h-7 w-7 sm:h-6 sm:w-6 items-center justify-center rounded-lg bg-white/[0.07] text-[0.6rem] font-bold text-slate-300 transition hover:bg-white/[0.14] hover:text-white active:scale-95"
                  title="Increase text size"
                >
                  A+
                </button>
              </div>

              <div className="h-4 w-px bg-white/[0.1]" />

              {/* Weight */}
              <div className="flex items-center gap-0.5">
                {WEIGHT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() =>
                      onTextStyleChange(
                        selectedElement as 'headline' | 'details' | 'cta',
                        'weight',
                        (textStyle.weight ?? '900') === opt.value ? '' : opt.value,
                      )
                    }
                    className={`h-7 sm:h-6 rounded-lg px-2 text-[0.6rem] transition active:scale-95 ${
                      (textStyle.weight ?? '900') === opt.value
                        ? 'bg-cyan-400/20 text-cyan-300 ring-1 ring-inset ring-cyan-400/40'
                        : 'bg-white/[0.07] text-slate-300 hover:bg-white/[0.14] hover:text-white'
                    }`}
                    style={{ fontWeight: opt.value }}
                    title={`Weight: ${opt.label}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="h-4 w-px bg-white/[0.1]" />

              {/* Alignment */}
              <div className="flex items-center gap-0.5">
                {(['left', 'center', 'right'] as const).map((a) => (
                  <button
                    key={a}
                    onClick={() =>
                      onTextStyleChange(
                        selectedElement as 'headline' | 'details' | 'cta',
                        'align',
                        (textStyle.align ?? 'left') === a ? '' : a,
                      )
                    }
                    className={`flex h-7 w-8 sm:h-6 sm:w-7 items-center justify-center rounded-lg transition active:scale-95 ${
                      (textStyle.align ?? 'left') === a
                        ? 'bg-cyan-400/20 text-cyan-300 ring-1 ring-inset ring-cyan-400/40'
                        : 'bg-white/[0.07] text-slate-300 hover:bg-white/[0.14] hover:text-white'
                    }`}
                    title={`Align ${a}`}
                    aria-label={`Align ${a}`}
                  >
                    <AlignIcon type={a} />
                  </button>
                ))}
              </div>

              <div className="h-4 w-px bg-white/[0.1]" />

              {/* Tracking */}
              <div className="flex items-center gap-0.5">
                {TRACKING_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() =>
                      onTextStyleChange(
                        selectedElement as 'headline' | 'details' | 'cta',
                        'tracking',
                        (textStyle.tracking ?? '0em') === opt.value ? '' : opt.value,
                      )
                    }
                    className={`h-7 sm:h-6 rounded-lg px-1.5 text-[0.58rem] font-mono transition active:scale-95 ${
                      (textStyle.tracking ?? '0em') === opt.value
                        ? 'bg-cyan-400/20 text-cyan-300 ring-1 ring-inset ring-cyan-400/40'
                        : 'bg-white/[0.07] text-slate-400 hover:bg-white/[0.14] hover:text-white'
                    }`}
                    title={`Tracking: ${opt.label}`}
                  >
                    {opt.icon}
                  </button>
                ))}
              </div>

              <div className="h-4 w-px bg-white/[0.1]" />

              {/* Color swatches */}
              <div className="flex items-center gap-1">
                {TEXT_COLORS.map((col) => (
                  <button
                    key={col.value}
                    onClick={() =>
                      onTextStyleChange(
                        selectedElement as 'headline' | 'details' | 'cta',
                        'color',
                        (textStyle.color ?? '') === col.value ? '' : col.value,
                      )
                    }
                    className={`h-5 w-5 sm:h-4 sm:w-4 rounded-full border-[1.5px] transition hover:scale-110 active:scale-95 ${
                      (textStyle.color ?? '') === col.value
                        ? 'border-cyan-400 shadow-[0_0_0_2px_rgba(34,211,238,0.35)]'
                        : 'border-white/20 hover:border-white/50'
                    }`}
                    style={{ backgroundColor: col.value }}
                    title={col.label}
                    aria-label={`Color: ${col.label}`}
                  />
                ))}
              </div>

              {hasCustomStyle && (
                <>
                  <div className="h-4 w-px bg-white/[0.1]" />
                  <button
                    onClick={() => {
                      const el = selectedElement as 'headline' | 'details' | 'cta';
                      onTextStyleChange(el, 'color', '');
                      onTextStyleChange(el, 'weight', '');
                      onTextStyleChange(el, 'align', '');
                      onTextStyleChange(el, 'tracking', '');
                      onTextStyleChange(el, 'sizeScale', 1);
                    }}
                    className="h-7 sm:h-6 rounded-lg bg-white/[0.07] px-2 text-[0.6rem] text-slate-500 transition hover:bg-red-500/20 hover:text-red-300 active:scale-95"
                    title="Reset all styles for this element"
                  >
                    Reset
                  </button>
                </>
              )}
            </>
          )}

          {selectedElement === 'image' && (
            <>
              {/* Image height */}
              <div className="flex items-center gap-1">
                <span className="text-[0.58rem] text-slate-500">Height</span>
                <button
                  onClick={() => onImageHeightChange(Math.max(0.4, +((imageHeightScale - 0.05).toFixed(2))))}
                  className="flex h-7 w-7 sm:h-6 sm:w-6 items-center justify-center rounded-lg bg-white/[0.07] text-slate-300 transition hover:bg-white/[0.14] hover:text-white active:scale-95"
                  title="Reduce image area"
                >
                  <svg viewBox="0 0 12 12" fill="none" className="h-2.5 w-2.5">
                    <path d="M2 8l4-4 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <span className="w-9 text-center text-[0.6rem] tabular-nums text-slate-400">
                  {imgPct}%
                </span>
                <button
                  onClick={() => onImageHeightChange(Math.min(1.65, +((imageHeightScale + 0.05).toFixed(2))))}
                  className="flex h-7 w-7 sm:h-6 sm:w-6 items-center justify-center rounded-lg bg-white/[0.07] text-slate-300 transition hover:bg-white/[0.14] hover:text-white active:scale-95"
                  title="Expand image area"
                >
                  <svg viewBox="0 0 12 12" fill="none" className="h-2.5 w-2.5">
                    <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>

              <div className="h-4 w-px bg-white/[0.1]" />

              {/* Replace */}
              <button
                onClick={onReplaceImage}
                className="flex h-7 items-center gap-1.5 rounded-xl bg-white/[0.07] px-3 text-[0.65rem] font-medium text-slate-300 transition hover:bg-white/[0.14] hover:text-white active:scale-95"
              >
                <svg viewBox="0 0 14 14" fill="none" className="h-3 w-3 shrink-0">
                  <path
                    d="M1 7a6 6 0 1 0 10.5-3.95M12 1v4H8"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                Replace
              </button>

              {/* Regenerate */}
              <button
                onClick={onRegenerateImage}
                disabled={isRegenerating}
                className="flex h-7 items-center gap-1.5 rounded-xl bg-cyan-400/[0.12] px-3 text-[0.65rem] font-semibold text-cyan-300 transition hover:bg-cyan-400/[0.22] hover:text-cyan-200 disabled:cursor-not-allowed disabled:opacity-40 active:scale-95"
              >
                {isRegenerating ? (
                  <svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
                    <path fill="currentColor" d="M4 12a8 8 0 0 1 8-8V0C5.373 0 0 5.373 0 12h4z" className="opacity-75" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 14 14" fill="none" className="h-3 w-3 shrink-0">
                    <path d="M12.5 2A5.5 5.5 0 1 1 7 1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    <path d="M7 1.5h4V5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
                {isRegenerating ? 'Generating…' : 'Regenerate'}
              </button>
            </>
          )}

        </div>
      </div>
    </div>
  );
}
