'use client';

import { useMemo, useState } from 'react';
import {
  TEMPLATES,
  CREATIVE_PACKS,
  TEMPLATE_CATEGORIES,
  FORMAT_LABELS,
  ALL_CATEGORIES,
  searchTemplates,
  getPackTemplates,
  templateToGeneratorPayload,
  type DesignTemplate,
  type CreativePack,
  type TemplateCategory,
  type TemplateFormat,
  type TemplateTier,
} from '@/lib/templates';

// ── Types ─────────────────────────────────────────────────────────

interface Props {
  onUseTemplate: (payload: ReturnType<typeof templateToGeneratorPayload>) => void;
}

// ── Mock preview thumbnail ─────────────────────────────────────────

function TemplateThumbnail({
  template,
  size = 'md',
}: {
  template: DesignTemplate;
  size?: 'sm' | 'md' | 'lg';
}) {
  const h = size === 'sm' ? 'h-24' : size === 'lg' ? 'h-44' : 'h-32';
  return (
    <div
      className={`relative w-full ${h} overflow-hidden rounded-xl`}
      style={{ background: template.previewGradient ?? 'linear-gradient(135deg,#0f172a,#1e293b)' }}
    >
      {/* Decorative shimmer line */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

      {/* Mock layout lines */}
      <div className="absolute inset-x-4 bottom-4 space-y-1.5">
        <div className="h-1.5 w-3/4 rounded-full bg-white/25" />
        <div className="h-1 w-1/2 rounded-full bg-white/15" />
        <div className="mt-2 inline-flex rounded-full bg-white/20 px-3 py-0.5">
          <div className="h-1 w-10 rounded-full bg-white/50" />
        </div>
      </div>

      {/* Icon */}
      <div className="absolute right-3 top-3 text-2xl leading-none opacity-70">
        {template.previewIcon ?? '🎨'}
      </div>

      {/* Tier badge */}
      <TierBadge tier={template.tier} className="absolute left-2.5 top-2.5" />
    </div>
  );
}

// ── Tier badge ────────────────────────────────────────────────────

function TierBadge({ tier, className = '' }: { tier: TemplateTier; className?: string }) {
  if (tier === 'free') {
    return (
      <span className={`inline-flex rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-emerald-300 ${className}`}>
        Free
      </span>
    );
  }
  if (tier === 'premium') {
    return (
      <span className={`inline-flex rounded-full border border-amber-300/35 bg-amber-300/15 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-amber-200 ${className}`}>
        Premium
      </span>
    );
  }
  return (
    <span className={`inline-flex rounded-full border border-white/15 bg-white/8 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-slate-400 ${className}`}>
      Soon
    </span>
  );
}

// ── Template card ─────────────────────────────────────────────────

function TemplateCard({
  template,
  onUse,
}: {
  template: DesignTemplate;
  onUse: (template: DesignTemplate) => void;
}) {
  const isLocked = template.tier === 'coming-soon';
  const cat = TEMPLATE_CATEGORIES[template.category];

  return (
    <div className="tmpl-card group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.09] bg-[linear-gradient(155deg,rgba(255,255,255,0.06),rgba(255,255,255,0.022))] shadow-[0_8px_24px_rgba(2,6,23,0.28)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-1 hover:border-white/[0.16] hover:shadow-[0_18px_48px_rgba(2,6,23,0.38)]">
      <TemplateThumbnail template={template} />

      <div className="flex flex-1 flex-col gap-2 p-3.5">
        {/* Category + format */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[0.6rem] font-semibold uppercase tracking-[0.15em] text-slate-500">
            {cat.icon} {cat.label}
          </span>
          <span className="rounded-full border border-white/[0.07] bg-white/[0.04] px-2 py-0.5 text-[0.6rem] text-slate-500">
            {FORMAT_LABELS[template.format]}
          </span>
        </div>

        {/* Name */}
        <h3 className="min-w-0 truncate text-sm font-semibold text-white">
          {template.name}
        </h3>

        {/* Style tags */}
        <div className="flex flex-wrap gap-1">
          {template.styleTags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-white/[0.07] bg-white/[0.04] px-2 py-0.5 text-[0.6rem] text-slate-400"
            >
              {tag}
            </span>
          ))}
        </div>

        {/* CTA */}
        <button
          type="button"
          disabled={isLocked}
          onClick={() => onUse(template)}
          className={`mt-auto flex min-h-9 w-full items-center justify-center gap-1.5 rounded-full border text-[0.78rem] font-semibold transition ${
            isLocked
              ? 'cursor-not-allowed border-white/[0.07] bg-white/[0.03] text-slate-500'
              : 'border-cyan-400/22 bg-cyan-400/10 text-cyan-200 hover:bg-cyan-400/18 active:scale-[0.98]'
          }`}
        >
          {isLocked ? (
            <>
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
              </svg>
              Coming soon
            </>
          ) : (
            <>
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
              </svg>
              Use template
            </>
          )}
        </button>
      </div>
    </div>
  );
}

// ── Pack card ─────────────────────────────────────────────────────

function PackCard({
  pack,
  onUseTemplate,
}: {
  pack: CreativePack;
  onUseTemplate: (template: DesignTemplate) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const packTemplates = useMemo(() => getPackTemplates(pack.id), [pack.id]);

  return (
    <div
      className="pack-card relative overflow-hidden rounded-2xl border border-white/[0.09] p-5 shadow-[0_12px_36px_rgba(2,6,23,0.32)] backdrop-blur-xl"
      style={{
        background: `linear-gradient(145deg, color-mix(in oklab, ${pack.accentColor} 22%, rgba(15,23,42,0.96)), rgba(2,6,23,0.92))`,
        borderColor: `color-mix(in oklab, ${pack.accentColor} 28%, rgba(255,255,255,0.09))`,
      }}
    >
      {/* Glow accent */}
      <div
        className="pointer-events-none absolute -left-12 -top-12 h-40 w-40 rounded-full blur-[60px]"
        style={{ background: pack.accentColor, opacity: 0.18 }}
      />

      <div className="relative z-10">
        {/* Header */}
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-1 flex items-center gap-2">
              <span className="text-lg leading-none">{TEMPLATE_CATEGORIES[pack.category].icon}</span>
              <TierBadge tier={pack.tier} />
            </div>
            <h3 className="text-base font-semibold text-white">{pack.name}</h3>
            <p className="mt-0.5 text-xs text-slate-400">{pack.tagline}</p>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="shrink-0 rounded-full border border-white/15 bg-white/8 px-3 py-1.5 text-[0.72rem] font-semibold text-slate-300 transition hover:bg-white/14"
          >
            {expanded ? 'Less' : 'View pack'}
          </button>
        </div>

        {/* Format chips */}
        <div className="mb-3 flex flex-wrap gap-1.5">
          {pack.formats.map((fmt) => (
            <span
              key={fmt}
              className="rounded-full border border-white/[0.09] bg-white/[0.05] px-2 py-0.5 text-[0.62rem] font-semibold text-slate-300"
            >
              {FORMAT_LABELS[fmt]}
            </span>
          ))}
        </div>

        {/* Description + caption */}
        {expanded && (
          <div className="mb-4 space-y-3 rounded-xl border border-white/[0.07] bg-black/20 p-3">
            <p className="text-xs leading-5 text-slate-300">{pack.description}</p>
            <div>
              <p className="mb-1 text-[0.62rem] font-semibold uppercase tracking-[0.15em] text-slate-500">Caption starter</p>
              <p className="text-xs leading-5 italic text-slate-300">{pack.captionStarter}</p>
            </div>
          </div>
        )}

        {/* Pack templates */}
        {expanded && packTemplates.length > 0 && (
          <div className="mb-4 grid gap-2 sm:grid-cols-2">
            {packTemplates.map((t) => (
              <TemplateCard key={t.id} template={t} onUse={onUseTemplate} />
            ))}
          </div>
        )}

        {/* Main CTA — use first template */}
        {packTemplates.length > 0 && !expanded && (
          <button
            type="button"
            onClick={() => {
              const first = packTemplates.find((t) => t.tier !== 'coming-soon');
              if (first) onUseTemplate(first);
            }}
            className="flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-white/18 bg-white/10 text-[0.82rem] font-semibold text-white transition hover:bg-white/16"
            style={{ borderColor: `color-mix(in oklab, ${pack.accentColor} 42%, rgba(255,255,255,0.12))` }}
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
            </svg>
            Start from this pack
          </button>
        )}
      </div>
    </div>
  );
}

// ── Category pill ─────────────────────────────────────────────────

function CategoryPill({
  category,
  active,
  onClick,
}: {
  category: TemplateCategory | 'all';
  active: boolean;
  onClick: () => void;
}) {
  const meta = category === 'all'
    ? { label: 'All', icon: '✦' }
    : TEMPLATE_CATEGORIES[category];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[0.78rem] font-semibold transition ${
        active
          ? 'border-cyan-400/40 bg-cyan-400/15 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.18)]'
          : 'border-white/[0.08] bg-white/[0.04] text-slate-400 hover:border-white/[0.14] hover:text-slate-200'
      }`}
    >
      <span className="text-xs leading-none">{meta.icon}</span>
      {meta.label}
    </button>
  );
}

// ── Main Marketplace component ────────────────────────────────────

export default function TemplateMarketplace({ onUseTemplate }: Props) {
  const [query, setQuery]             = useState('');
  const [activeCategory, setCategory] = useState<TemplateCategory | 'all'>('all');
  const [activeFormat, setFormat]     = useState<TemplateFormat | 'all'>('all');
  const [activeTier, setTier]         = useState<TemplateTier | 'all'>('all');
  const [activeTab, setTab]           = useState<'templates' | 'packs'>('templates');

  const filteredTemplates = useMemo(() => {
    let list = query.trim() ? searchTemplates(query) : TEMPLATES;
    if (activeCategory !== 'all') list = list.filter((t) => t.category === activeCategory);
    if (activeFormat !== 'all')   list = list.filter((t) => t.format === activeFormat || t.additionalFormats?.includes(activeFormat));
    if (activeTier !== 'all')     list = list.filter((t) => t.tier === activeTier);
    return list;
  }, [query, activeCategory, activeFormat, activeTier]);

  const filteredPacks = useMemo(() => {
    if (activeCategory !== 'all') return CREATIVE_PACKS.filter((p) => p.category === activeCategory);
    if (query.trim()) {
      const q = query.toLowerCase();
      return CREATIVE_PACKS.filter((p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.includes(q),
      );
    }
    return CREATIVE_PACKS;
  }, [query, activeCategory]);

  const handleUseTemplate = (template: DesignTemplate) => {
    onUseTemplate(templateToGeneratorPayload(template));
  };

  const formatOptions: Array<{ value: TemplateFormat | 'all'; label: string }> = [
    { value: 'all',           label: 'All formats' },
    { value: 'flyer',         label: 'Flyer' },
    { value: 'social',        label: 'Social post' },
    { value: 'story',         label: 'Story / Reel' },
    { value: 'poster',        label: 'Poster' },
    { value: 'banner',        label: 'Banner' },
    { value: 'whatsapp',      label: 'WhatsApp' },
    { value: 'email-header',  label: 'Email header' },
  ];

  const tierOptions: Array<{ value: TemplateTier | 'all'; label: string }> = [
    { value: 'all',          label: 'All' },
    { value: 'free',         label: 'Free' },
    { value: 'premium',      label: 'Premium' },
    { value: 'coming-soon',  label: 'Coming soon' },
  ];

  return (
    <div className="tmpl-marketplace space-y-6">
      {/* ── Hero header ──────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[linear-gradient(135deg,rgba(15,23,42,0.82),rgba(30,27,75,0.68))] px-5 py-7 sm:px-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-violet-500/12 blur-[60px]" />
        <div className="pointer-events-none absolute -bottom-10 left-10 h-32 w-64 rounded-full bg-cyan-500/10 blur-[50px]" />
        <div className="relative z-10">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-400/10 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-violet-200">
            <span>✦</span> Template Marketplace
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Start from a premium template
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-6 text-slate-300">
            Browse curated templates and creative packs. Pick one, customise your brief, and generate a production-ready design in seconds.
          </p>
          <div className="mt-5 flex flex-wrap gap-3 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {TEMPLATES.filter((t) => t.tier === 'free').length} free templates
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
              {TEMPLATES.filter((t) => t.tier === 'premium').length} premium templates
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
              {CREATIVE_PACKS.length} creative packs
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
              {ALL_CATEGORIES.length} categories
            </span>
          </div>
        </div>
      </div>

      {/* ── Search + filter bar ───────────────────────────────────── */}
      <div className="flex flex-col gap-3">
        {/* Search input */}
        <div className="relative">
          <svg
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search templates, moods, styles, categories…"
            className="w-full rounded-2xl border border-white/[0.12] bg-white/[0.06] py-3 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-cyan-400/40 focus:ring-2 focus:ring-cyan-400/12"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-500 transition hover:text-slate-300"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Format + tier dropdowns */}
        <div className="flex flex-wrap gap-2">
          <select
            value={activeFormat}
            onChange={(e) => setFormat(e.target.value as TemplateFormat | 'all')}
            className="rounded-xl border border-white/[0.10] bg-white/[0.06] px-3 py-2 text-xs font-medium text-slate-300 outline-none transition focus:border-cyan-400/35"
          >
            {formatOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <select
            value={activeTier}
            onChange={(e) => setTier(e.target.value as TemplateTier | 'all')}
            className="rounded-xl border border-white/[0.10] bg-white/[0.06] px-3 py-2 text-xs font-medium text-slate-300 outline-none transition focus:border-cyan-400/35"
          >
            {tierOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          {(query || activeCategory !== 'all' || activeFormat !== 'all' || activeTier !== 'all') && (
            <button
              type="button"
              onClick={() => { setQuery(''); setCategory('all'); setFormat('all'); setTier('all'); }}
              className="rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-400 transition hover:text-slate-200"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Category pills */}
        <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
          <CategoryPill
            category="all"
            active={activeCategory === 'all'}
            onClick={() => setCategory('all')}
          />
          {ALL_CATEGORIES.map((cat) => (
            <CategoryPill
              key={cat}
              category={cat}
              active={activeCategory === cat}
              onClick={() => setCategory(activeCategory === cat ? 'all' : cat)}
            />
          ))}
        </div>
      </div>

      {/* ── Tabs: Templates / Creative Packs ──────────────────────── */}
      <div className="flex gap-1 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-1">
        {(['templates', 'packs'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setTab(tab)}
            className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition ${
              activeTab === tab
                ? 'bg-white/10 text-white shadow-[0_2px_8px_rgba(2,6,23,0.28)]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab === 'templates' ? (
              <>Templates <span className="ml-1 text-xs text-slate-500">({filteredTemplates.length})</span></>
            ) : (
              <>Creative packs <span className="ml-1 text-xs text-slate-500">({filteredPacks.length})</span></>
            )}
          </button>
        ))}
      </div>

      {/* ── Templates grid ────────────────────────────────────────── */}
      {activeTab === 'templates' && (
        <>
          {filteredTemplates.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-white/[0.08] px-6 py-14 text-center">
              <span className="text-3xl">🔍</span>
              <p className="text-sm font-medium text-white">No templates found</p>
              <p className="text-xs text-slate-400">Try a different search or clear the filters.</p>
              <button
                type="button"
                onClick={() => { setQuery(''); setCategory('all'); setFormat('all'); setTier('all'); }}
                className="mt-1 rounded-full border border-white/[0.10] bg-white/[0.06] px-4 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.10]"
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredTemplates.map((template) => (
                <TemplateCard key={template.id} template={template} onUse={handleUseTemplate} />
              ))}
            </div>
          )}
        </>
      )}

      {/* ── Creative packs grid ───────────────────────────────────── */}
      {activeTab === 'packs' && (
        <>
          {filteredPacks.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-white/[0.08] px-6 py-14 text-center">
              <span className="text-3xl">📦</span>
              <p className="text-sm font-medium text-white">No packs found</p>
              <p className="text-xs text-slate-400">Try clearing filters or searching a different category.</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredPacks.map((pack) => (
                <PackCard key={pack.id} pack={pack} onUseTemplate={handleUseTemplate} />
              ))}
            </div>
          )}
        </>
      )}

      {/* ── Light-mode overrides (applied via data-theme on :root) ── */}
    </div>
  );
}
