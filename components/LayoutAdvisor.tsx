'use client';

import { useState, useMemo } from 'react';
import {
  type LayoutStyle,
  type LayoutContext,
  type LayoutProfile,
  LAYOUT_PROFILES,
  analyzeContext,
} from '@/lib/layoutIntelligence';

const SCORE_LABELS: Record<string, string> = {
  readability: 'Readability',
  spacing: 'Spacing',
  balance: 'Balance',
  contrast: 'Contrast',
  mobileFriendly: 'Mobile',
  printSafe: 'Print',
};

const SCORE_COLORS: Record<number, string> = {};
function scoreColor(v: number) {
  if (v >= 90) return 'bg-emerald-400';
  if (v >= 75) return 'bg-cyan-400';
  if (v >= 60) return 'bg-amber-400';
  return 'bg-rose-400';
}

function LayoutThumbnail({ profile }: { profile: LayoutProfile }) {
  const { dna } = profile;
  const isAiry = dna.whitespaceBalance === 'airy';
  const isDense = dna.whitespaceBalance === 'dense';
  const hasHeroImage = dna.imageProminence === 'hero' || dna.imageProminence === 'background';
  const hasAccentImage = dna.imageProminence === 'accent';
  const isSplit = dna.gridSystem === 'split';
  const isAsym = dna.gridSystem === 'asymmetric';
  const isLayered = dna.gridSystem === 'layered';
  const pad = isAiry ? 'p-2.5' : isDense ? 'p-1' : 'p-2';

  return (
    <div className={`relative w-full aspect-[3/4] rounded-lg overflow-hidden bg-slate-900 ${pad} flex flex-col gap-1`}>
      {hasHeroImage && (
        <div className={`${isLayered ? 'absolute inset-0' : 'rounded flex-1'} bg-slate-700/60`} />
      )}
      {hasAccentImage && !isSplit && (
        <div className="h-[28%] w-[55%] rounded bg-slate-700/50 self-end" />
      )}
      {isSplit && (
        <div className="flex flex-1 gap-1">
          <div className="flex-1 bg-slate-700/50 rounded" />
          <div className="flex-1 flex flex-col gap-1 justify-center">
            <div className="h-1.5 bg-slate-400/60 rounded-full w-3/4" />
            <div className="h-2.5 bg-white/70 rounded-full w-full" />
            <div className="h-1 bg-slate-400/40 rounded-full w-2/3" />
          </div>
        </div>
      )}
      {!isSplit && (
        <div className={`${isLayered ? 'relative z-10' : ''} flex flex-col gap-1 ${isAiry ? 'mt-auto' : 'mt-1'}`}>
          {isAsym ? (
            <div className="h-1 bg-slate-400/50 rounded-full w-2/5" />
          ) : null}
          <div className="h-2.5 bg-white/80 rounded-full w-[85%]" />
          <div className="h-1 bg-slate-400/50 rounded-full w-3/5" />
          <div className="h-1 bg-slate-400/40 rounded-full w-4/5" />
        </div>
      )}
      {!isSplit && (
        <div className={`${isLayered ? 'relative z-10' : ''} mt-auto`}>
          <div className="h-4 rounded-full bg-cyan-500/60 w-1/2 mx-auto" />
        </div>
      )}
    </div>
  );
}

function ScoreBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 shrink-0 text-[0.6rem] text-slate-400">{label}</span>
      <div className="flex-1 h-1 rounded-full bg-white/10">
        <div className={`h-full rounded-full ${scoreColor(value)} transition-all duration-500`} style={{ width: `${value}%` }} />
      </div>
      <span className="w-6 text-right text-[0.6rem] font-semibold text-slate-300">{value}</span>
    </div>
  );
}

function LayoutCard({
  profile,
  isSelected,
  isRecommended,
  confidence,
  onSelect,
}: {
  profile: LayoutProfile;
  isSelected: boolean;
  isRecommended: boolean;
  confidence: number;
  onSelect: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      className={`relative flex flex-col rounded-2xl border transition-all duration-200 cursor-pointer
        ${isSelected
          ? 'border-cyan-400/50 bg-cyan-400/8 shadow-[0_0_20px_rgba(34,211,238,0.12)]'
          : 'border-white/8 bg-white/4 hover:border-white/16 hover:bg-white/6'}`}
      onClick={onSelect}
    >
      {isRecommended && (
        <div className="absolute -top-2.5 left-3 z-10 flex items-center gap-1 rounded-full border border-cyan-400/40 bg-cyan-400/15 px-2 py-0.5">
          <span className="text-[0.55rem] font-bold uppercase tracking-widest text-cyan-200">Suggested</span>
          <span className="text-[0.55rem] text-cyan-400">{confidence}%</span>
        </div>
      )}

      <div className="p-2.5 pb-0">
        <LayoutThumbnail profile={profile} />
      </div>

      <div className="p-2.5 pt-2">
        <div className="flex items-start gap-1.5">
          <span className="text-base leading-none mt-0.5">{profile.icon}</span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white leading-tight">{profile.name}</p>
            <p className="mt-0.5 text-[0.6rem] leading-snug text-slate-400 line-clamp-2">{profile.description}</p>
          </div>
        </div>

        {isSelected && (
          <div className="mt-2.5 space-y-1">
            {Object.entries(profile.baseScore).map(([key, val]) => (
              <ScoreBar key={key} label={SCORE_LABELS[key] ?? key} value={val} />
            ))}
          </div>
        )}
      </div>

      {isSelected && (
        <div className="border-t border-white/8 px-2.5 pb-2.5">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setExpanded((v) => !v); }}
            className="mt-2 flex w-full items-center justify-between text-[0.65rem] font-semibold text-cyan-200 hover:text-cyan-100"
          >
            <span>Why this layout?</span>
            <svg className={`h-3 w-3 transition-transform ${expanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {expanded && (
            <div className="mt-2 space-y-1.5">
              <p className="text-[0.65rem] font-semibold text-white leading-snug">{profile.reasoning.headline}</p>
              <ul className="space-y-1">
                {profile.reasoning.bodyPoints.map((pt) => (
                  <li key={pt} className="flex gap-1.5 text-[0.62rem] text-slate-300 leading-snug">
                    <span className="shrink-0 text-cyan-400 mt-px">·</span>
                    {pt}
                  </li>
                ))}
              </ul>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {profile.reasoning.bestFor.map((tag) => (
                  <span key={tag} className="rounded-full border border-white/10 bg-white/5 px-1.5 py-0.5 text-[0.55rem] text-slate-400">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function LayoutAdvisor({
  context,
  value,
  onChange,
}: {
  context: LayoutContext;
  value: LayoutStyle | null;
  onChange: (style: LayoutStyle | null) => void;
}) {
  const analysis = useMemo(() => analyzeContext(context), [context]);
  const [open, setOpen] = useState(false);

  const profiles = Object.values(LAYOUT_PROFILES);

  const effectiveValue = value ?? (analysis.confidence > 0 ? analysis.recommended : null);

  return (
    <div className="rounded-3xl border border-white/8 bg-slate-950/50 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-500/20 text-sm text-violet-300">⬡</span>
          <div>
            <p className="text-sm font-semibold text-white">Layout Intelligence</p>
            {analysis.confidence > 0 && (
              <p className="text-[0.65rem] text-slate-400">
                Suggested layout: <span className="text-cyan-300">{LAYOUT_PROFILES[analysis.recommended].name}</span>
                <span className="ml-1 text-slate-500">({analysis.confidence}% confidence)</span>
              </p>
            )}
            {analysis.confidence === 0 && (
              <p className="text-[0.65rem] text-slate-400">Fill in event type or mood to get a smart recommendation</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {effectiveValue && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="text-[0.65rem] text-slate-500 hover:text-slate-300 transition"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex items-center gap-1.5 rounded-full border border-white/12 bg-white/6 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
          >
            {open ? 'Collapse' : (effectiveValue ? 'Change' : 'Choose Layout')}
            <svg className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>
      </div>

      {!open && effectiveValue && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl border border-white/8 bg-white/4 px-3 py-2">
          <span className="text-lg">{LAYOUT_PROFILES[effectiveValue].icon}</span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white">{LAYOUT_PROFILES[effectiveValue].name}</p>
            <p className="text-[0.62rem] text-slate-400 truncate">{LAYOUT_PROFILES[effectiveValue].description}</p>
          </div>
          {value === null && analysis.confidence > 0 && (
            <span className="shrink-0 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-widest text-cyan-200">
              Suggested
            </span>
          )}
        </div>
      )}

      {open && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {profiles.map((profile) => (
            <LayoutCard
              key={profile.style}
              profile={profile}
              isSelected={effectiveValue === profile.style}
              isRecommended={analysis.recommended === profile.style && analysis.confidence > 0}
              confidence={analysis.confidence}
              onSelect={() => {
                onChange(profile.style);
                setOpen(false);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
