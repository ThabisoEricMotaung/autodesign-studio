'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import {
  type SavedBrandKit,
  type BrandTone,
  type BrandVisualStyle,
  createDefaultBrandKit,
  MAX_BRAND_KITS,
} from '@/lib/brandKit';
import { brandKitsRepository } from '@/lib/repositories/brandKitsRepository';
import { assetsRepository } from '@/lib/repositories/assetsRepository';

const FONT_OPTIONS: { value: string; label: string }[] = [
  { value: 'modern', label: 'Modern' },
  { value: 'classic', label: 'Classic' },
  { value: 'bold', label: 'Bold' },
  { value: 'playful', label: 'Playful' },
  { value: 'elegant', label: 'Elegant' },
];

const FONT_FAMILIES: Record<string, string> = {
  modern: 'system-ui, -apple-system, sans-serif',
  classic: 'Georgia, serif',
  bold: 'Impact, Arial Black, sans-serif',
  playful: 'Trebuchet MS, cursive',
  elegant: 'Palatino, Georgia, serif',
};

const TONE_OPTIONS: { value: BrandTone; label: string; desc: string }[] = [
  { value: 'professional', label: 'Professional', desc: 'Polished & authoritative' },
  { value: 'playful', label: 'Playful', desc: 'Fun & energetic' },
  { value: 'luxury', label: 'Luxury', desc: 'Premium & refined' },
  { value: 'bold', label: 'Bold', desc: 'Strong & direct' },
  { value: 'minimal', label: 'Minimal', desc: 'Clean & understated' },
  { value: 'friendly', label: 'Friendly', desc: 'Warm & approachable' },
];

const VISUAL_STYLE_OPTIONS: { value: BrandVisualStyle; label: string; desc: string }[] = [
  { value: 'minimalist', label: 'Minimalist', desc: 'White space & simplicity' },
  { value: 'vibrant', label: 'Vibrant', desc: 'Bold colors & energy' },
  { value: 'elegant', label: 'Elegant', desc: 'Refined & sophisticated' },
  { value: 'bold', label: 'Bold', desc: 'High contrast & impact' },
  { value: 'corporate', label: 'Corporate', desc: 'Structured & reliable' },
  { value: 'creative', label: 'Creative', desc: 'Artistic & expressive' },
];

const COLOR_PRESETS = [
  '#0891b2', '#4f46e5', '#7c3aed', '#db2777', '#dc2626',
  '#ea580c', '#d97706', '#65a30d', '#059669', '#0d9488',
  '#0284c7', '#6d28d9', '#be123c', '#b45309', '#ffffff',
  '#1e293b', '#334155', '#94a3b8', '#f8fafc', '#0f172a',
];

function initials(name: string): string {
  return name.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
}

// ── ColorSwatch ────────────────────────────────────────────────
function ColorSwatch({ label, value, onChange }: {
  label: string; value: string; onChange: (v: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const friendlyLabel = label === 'Primary' ? 'Main colour' : label === 'Secondary' ? 'Supporting colour' : 'Highlight colour';
  const helper = label === 'Primary'
    ? 'The colour users notice first.'
    : label === 'Secondary'
      ? 'A calmer companion colour.'
      : 'The colour for emphasis and CTAs.';
  return (
    <div className="brand-kit-color-swatch">
      <button type="button" onClick={() => inputRef.current?.click()} className="brand-kit-color-preview" style={{ backgroundColor: value }}>
        <span>{friendlyLabel}</span>
        <strong>{value}</strong>
      </button>
      <p>{helper}</p>
      <div className="flex flex-wrap items-center gap-1.5">
        {COLOR_PRESETS.map((c) => (
          <button key={c} type="button" onClick={() => onChange(c)}
            className={"h-5 w-5 rounded-full border-[1.5px] transition hover:scale-110 " + (value === c ? 'border-cyan-400 shadow-[0_0_0_2px_rgba(34,211,238,0.4)]' : 'border-white/20 hover:border-white/50')}
            style={{ backgroundColor: c }} title={c} />
        ))}
        <button type="button" onClick={() => inputRef.current?.click()}
          className="flex h-5 w-5 items-center justify-center rounded-full border border-dashed border-white/30 text-slate-400 transition hover:border-cyan-400 hover:text-cyan-400"
          title="Custom colour">
          <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="currentColor">
            <path d="M6 1v10M1 6h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
        <input ref={inputRef} type="color" value={value}
          onChange={(e) => onChange(e.target.value)} className="sr-only" />
      </div>
    </div>
  );
}

// ── BrandKitCard ───────────────────────────────────────────────
function BrandKitCard({ kit, isActive, onActivate, onEdit, onDelete }: {
  kit: SavedBrandKit; isActive: boolean;
  onActivate: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const [showMenu, setShowMenu] = useState(false);
  const label = kit.businessName.trim() || 'Untitled Brand';
  const mono = initials(label) || '?';
  useEffect(() => {
    if (!showMenu) return;
    const close = () => setShowMenu(false);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [showMenu]);
  return (
    <div
      className={"group relative flex w-36 flex-shrink-0 cursor-pointer flex-col rounded-2xl border p-3.5 transition-all duration-200 backdrop-blur-xl " + (isActive ? 'brand-kit-card-active' : 'border-white/[0.09] bg-white/[0.04] hover:border-white/[0.16] hover:bg-white/[0.07] hover:shadow-[0_12px_32px_rgba(2,6,23,0.35)]')}
      onClick={onActivate}
    >
      {isActive && (
        <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-cyan-400 to-blue-400 px-2 py-0.5 text-[0.5rem] font-bold uppercase tracking-widest text-slate-950 shadow-[0_4px_10px_rgba(56,189,248,0.30)]">Active</span>
      )}
      <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border border-white/[0.08] bg-gradient-to-br from-white/[0.08] to-white/[0.04]">
        {kit.logoUrl ? (
          <img src={kit.logoUrl} alt={label} className="h-full w-full object-contain" />
        ) : (
          <span className="text-sm font-black text-white/80" style={{ fontFamily: FONT_FAMILIES[kit.fontStyle] ?? FONT_FAMILIES.modern }}>{mono}</span>
        )}
      </div>
      <p className="mb-2 truncate text-center text-xs font-semibold text-white" title={label}>{label}</p>
      <div className="flex items-center justify-center gap-1 mb-2">
        {[kit.primaryColor, kit.secondaryColor, kit.accentColor].map((c, i) => (
          <div key={i} className="h-4 w-4 rounded-full border border-white/15 shadow-[0_2px_6px_rgba(0,0,0,0.4)]" style={{ backgroundColor: c }} />
        ))}
      </div>
      <p className="text-center text-[0.55rem] uppercase tracking-widest text-slate-500">{kit.fontStyle}</p>
      <button
        onClick={(e) => { e.stopPropagation(); setShowMenu((s) => !s); }}
        className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-lg text-slate-600 opacity-0 transition group-hover:opacity-100 hover:bg-white/10 hover:text-slate-300"
        aria-label="Kit options"
      >
        <svg viewBox="0 0 16 16" fill="currentColor" className="h-3.5 w-3.5">
          <circle cx="8" cy="3" r="1.3" /><circle cx="8" cy="8" r="1.3" /><circle cx="8" cy="13" r="1.3" />
        </svg>
      </button>
      {showMenu && (
        <div className="absolute right-0 top-8 z-30 min-w-[120px] overflow-hidden rounded-xl border border-white/[0.10] bg-slate-900/95 shadow-[0_16px_40px_rgba(2,6,23,0.55)] backdrop-blur-3xl" onClick={(e) => e.stopPropagation()}>
          <button onClick={() => { setShowMenu(false); onEdit(); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-slate-300 hover:bg-white/[0.07] hover:text-white">
            Edit Kit
          </button>
          <button onClick={() => { setShowMenu(false); onDelete(); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-red-400 hover:bg-red-500/10 hover:text-red-300">
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

// ── BrandKitEditor ─────────────────────────────────────────────
function BrandKitEditor({ kit: initial, onSave, onClose }: {
  kit: SavedBrandKit; onSave: (kit: SavedBrandKit) => Promise<void>; onClose: () => void;
}) {
  const [kit, setKit] = useState<SavedBrandKit>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const logoInputRef = useRef<HTMLInputElement>(null);

  const set = useCallback(function setField<K extends keyof SavedBrandKit>(field: K, value: SavedBrandKit[K]) {
    setKit((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setError('Logo must be under 2 MB'); return; }
    const reader = new FileReader();
    reader.onload = () => set('logoUrl', reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!kit.businessName.trim()) { setError('Brand name is required'); return; }
    setSaving(true); setError('');
    try {
      await onSave({ ...kit, businessName: kit.businessName.trim() });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save Brand Kit.');
    } finally { setSaving(false); }
  };

  const isNew = !initial.businessName;
  return (
    <>
      <div className="app-modal-backdrop" onClick={onClose} />
      <div className="app-modal-shell">
      <div className="app-modal-panel max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl">
        <div className="app-modal-header sticky top-0 z-10 flex items-center justify-between border-b px-5 py-4">
          <h2 className="text-base font-semibold text-white">{isNew ? 'New brand kit' : 'Edit brand kit'}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white">
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
          </button>
        </div>
        <div className="p-5 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-widest mb-1.5">Brand name *</label>
            <input value={kit.businessName} onChange={(e) => set('businessName', e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSave();
                }
              }}
              className="input-cinema w-full rounded-xl px-3 py-2.5 text-sm"
              placeholder="e.g. Acme Corp" maxLength={60} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-widest mb-1.5">Tagline</label>
            <input value={kit.tagline ?? ''} onChange={(e) => set('tagline', e.target.value)}
              className="app-field w-full rounded-xl px-3 py-2.5 text-sm placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
              placeholder="Your brand in one line" maxLength={80} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2">Logo</label>
            {kit.logoUrl ? (
              <div className="flex items-center gap-3">
                <img src={kit.logoUrl} alt="logo" className="h-12 w-12 rounded-lg object-contain border border-white/10 bg-white/5" />
                <div className="flex gap-2">
                  <button onClick={() => logoInputRef.current?.click()} className="text-xs px-3 py-1.5 rounded-lg border border-white/20 text-slate-300 hover:bg-white/10 transition-colors">Replace</button>
                  <button onClick={() => set('logoUrl', '')} className="text-xs px-3 py-1.5 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-colors">Remove</button>
                </div>
              </div>
            ) : (
              <button onClick={() => logoInputRef.current?.click()} className="w-full flex flex-col items-center gap-2 rounded-xl border border-dashed border-white/20 hover:border-cyan-500/40 bg-white/[0.03] hover:bg-white/[0.06] p-6 transition-colors">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="h-6 w-6 text-slate-500"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                <span className="text-xs text-slate-500">Upload logo (PNG, JPG, SVG · max 2 MB)</span>
              </button>
            )}
            <input ref={logoInputRef} type="file" accept="image/*" className="sr-only" onChange={handleLogoUpload} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-widest mb-1.5">Brand colours</label>
            <p className="mb-3 text-xs text-slate-500">Tap a colour card or preset to update your brand palette.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <ColorSwatch label="Primary" value={kit.primaryColor} onChange={(v) => set('primaryColor', v)} />
              <ColorSwatch label="Secondary" value={kit.secondaryColor} onChange={(v) => set('secondaryColor', v)} />
              <ColorSwatch label="Accent" value={kit.accentColor} onChange={(v) => set('accentColor', v)} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2">Typography</label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {FONT_OPTIONS.map((f) => (
                <button key={f.value} onClick={() => set('fontStyle', f.value)}
                  className={"flex flex-col items-center gap-1.5 rounded-xl border p-2.5 transition-all " + (kit.fontStyle === f.value ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-400' : 'border-white/10 bg-white/[0.04] text-slate-400 hover:border-white/20')}>
                  <span className="text-base" style={{ fontFamily: FONT_FAMILIES[f.value] }}>Aa</span>
                  <span className="text-[0.6rem] uppercase tracking-widest">{f.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2">Brand Tone</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {TONE_OPTIONS.map((t) => (
                <button key={t.value} onClick={() => set('tone', t.value as BrandTone)}
                  className={"flex flex-col gap-0.5 rounded-xl border p-2.5 text-left transition-all " + (kit.tone === t.value ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-400' : 'border-white/10 bg-white/[0.04] text-slate-400 hover:border-white/20')}>
                  <span className="text-xs font-semibold">{t.label}</span>
                  <span className="text-[0.6rem] text-slate-500">{t.desc}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2">Visual style</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {VISUAL_STYLE_OPTIONS.map((s) => (
                <button key={s.value} onClick={() => set('visualStyle', s.value as BrandVisualStyle)}
                  className={"flex flex-col gap-0.5 rounded-xl border p-2.5 text-left transition-all " + (kit.visualStyle === s.value ? 'border-violet-500/60 bg-violet-500/10 text-violet-400' : 'border-white/10 bg-white/[0.04] text-slate-400 hover:border-white/20')}>
                  <span className="text-xs font-semibold">{s.label}</span>
                  <span className="text-[0.6rem] text-slate-500">{s.desc}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-widest mb-1.5">Industry</label>
            <input value={kit.industry ?? ''} onChange={(e) => set('industry', e.target.value)}
              className="app-field w-full rounded-xl px-3 py-2.5 text-sm placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
              placeholder="e.g. Fashion, Tech, Food & Beverage" maxLength={60} />
          </div>
          {error && <p className="text-sm text-red-400">{error}</p>}
        </div>
        <div className="app-modal-footer sticky bottom-0 flex gap-3 border-t px-5 py-4">
          <button onClick={onClose} className="flex-1 rounded-xl border border-white/10 py-2.5 text-sm text-slate-300 hover:bg-white/10 transition-colors">Cancel</button>
          <button onClick={handleSave} disabled={saving || !kit.businessName.trim()}
            className="flex-1 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 py-2.5 text-sm font-semibold text-white shadow-lg hover:opacity-90 disabled:opacity-50 transition-all">
            {saving ? 'Saving...' : (isNew ? 'Create kit' : 'Save changes')}
          </button>
        </div>
      </div>
      </div>
    </>
  );
}

// ── BrandKitManager (main export) ──────────────────────────────
export default function BrandKitManager({
  brandKits,
  activeBrandKitId,
  onBrandKitsChange,
  onActivate,
  workspaceId,
}: {
  brandKits: SavedBrandKit[];
  activeBrandKitId: string | null;
  onBrandKitsChange: (kits: SavedBrandKit[]) => void;
  onActivate: (kit: SavedBrandKit | null) => void;
  workspaceId: string;
}) {
  const [editingKit, setEditingKit] = useState<SavedBrandKit | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [operationError, setOperationError] = useState('');

  const handleSave = async (kit: SavedBrandKit) => {
    setOperationError('');
    try {
      let saved;
      const existing = brandKits.find((candidate) => candidate.id === kit.id);
      if (existing) {
        saved = await brandKitsRepository.update(workspaceId, kit.id, { ...kit, isActive: true });
      } else {
        saved = await brandKitsRepository.create(workspaceId, {
          businessName: kit.businessName, tagline: kit.tagline, industry: kit.industry,
          primaryColor: kit.primaryColor, secondaryColor: kit.secondaryColor, accentColor: kit.accentColor,
          fontStyle: kit.fontStyle, tone: kit.tone, visualStyle: kit.visualStyle, isActive: true,
        });
      }
      if (kit.logoUrl?.startsWith('data:')) {
        const blob = await (await fetch(kit.logoUrl)).blob();
        const file = new File([blob], 'brand-logo.png', { type: blob.type || 'image/png' });
        const asset = await assetsRepository.upload({ workspaceId, brandKitId: saved.id, bucket: 'brand-assets', kind: 'logo', file });
        saved = await brandKitsRepository.update(workspaceId, saved.id, { logoPath: asset.storage_path, logoUrl: asset.signedUrl });
      }
      const updated = (await brandKitsRepository.list(workspaceId)) as SavedBrandKit[];
      onBrandKitsChange(updated);
      setEditingKit(null);
      onActivate(saved as SavedBrandKit);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not save Brand Kit.';
      setOperationError(message);
      throw new Error(message);
    }
  };
  const handleActivate = async (kit: SavedBrandKit) => {
    for (const candidate of brandKits.filter((candidate) => candidate.id !== kit.id && candidate.isActive)) {
      await brandKitsRepository.update(workspaceId, candidate.id, { isActive: false });
    }
    await brandKitsRepository.update(workspaceId, kit.id, { isActive: true });
    onBrandKitsChange((await brandKitsRepository.list(workspaceId)) as SavedBrandKit[]);
    onActivate(kit);
  };
  const handleDeactivate = async () => {
    await Promise.all(brandKits.filter((kit) => kit.id === activeBrandKitId).map((kit) => brandKitsRepository.update(workspaceId, kit.id, { isActive: false })));
    onActivate(null);
  };
  const handleDelete = async (kitId: string) => {
    await brandKitsRepository.archive(workspaceId, kitId);
    onBrandKitsChange((await brandKitsRepository.list(workspaceId)) as SavedBrandKit[]);
    setDeleteConfirm(null);
    if (activeBrandKitId === kitId) onActivate(null);
  };

  const activeKit = brandKits.find((k) => k.id === activeBrandKitId) ?? null;
  const canAdd = brandKits.length < MAX_BRAND_KITS;
  return (
    <div className="space-y-4">
      {operationError && <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{operationError}</p>}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-white">Brand Kits</h3>
          <p className="text-xs text-zinc-400 mt-0.5">Apply your brand to every design automatically.</p>
        </div>
        {canAdd && (
          <button onClick={() => setEditingKit(createDefaultBrandKit())}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-400 text-xs font-medium transition-colors">
            <span className="text-base leading-none">+</span> New Kit
          </button>
        )}
      </div>
      {activeKit && (
        <div className="rounded-xl border border-cyan-500/30 bg-gradient-to-br from-cyan-950/40 to-zinc-900/60 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              {activeKit.logoUrl ? (
                <img src={activeKit.logoUrl} alt="logo" className="w-10 h-10 rounded-lg object-cover border border-white/10" />
              ) : (
                <div className="w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold text-white" style={{ background: activeKit.primaryColor }}>
                  {initials(activeKit.businessName)}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">{activeKit.businessName}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 font-medium">Active</span>
                </div>
                {activeKit.tagline && <p className="text-xs text-zinc-400 mt-0.5 line-clamp-1">{activeKit.tagline}</p>}
              </div>
            </div>
            <button onClick={handleDeactivate} className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors shrink-0 mt-0.5">Deactivate</button>
          </div>
        </div>
      )}
      {brandKits.length === 0 ? (
        <button onClick={() => setEditingKit(createDefaultBrandKit())}
          className="w-full rounded-xl border border-dashed border-zinc-700 hover:border-cyan-500/50 bg-zinc-900/40 hover:bg-zinc-800/40 p-8 flex flex-col items-center gap-3 transition-colors group">
          <div className="w-12 h-12 rounded-full bg-zinc-800 group-hover:bg-cyan-500/10 border border-zinc-700 group-hover:border-cyan-500/30 flex items-center justify-center text-2xl transition-colors">+</div>
          <div className="text-center">
            <p className="text-sm font-medium text-zinc-300">Create your first Brand Kit</p>
            <p className="text-xs text-zinc-500 mt-1">Save your colors, fonts, and tone for consistent designs.</p>
          </div>
        </button>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {brandKits.map((kit) => (
            <BrandKitCard key={kit.id} kit={kit} isActive={kit.id === activeBrandKitId}
              onEdit={() => setEditingKit(kit)} onDelete={() => setDeleteConfirm(kit.id)}
              onActivate={() => handleActivate(kit)} />
          ))}
          {canAdd && (
            <button onClick={() => setEditingKit(createDefaultBrandKit())}
              className="w-full rounded-xl border border-dashed border-zinc-700 hover:border-cyan-500/50 bg-zinc-900/20 hover:bg-zinc-800/30 p-4 flex items-center justify-center gap-2 text-sm text-zinc-500 hover:text-zinc-300 transition-colors">
              <span className="text-base">+</span> Add another kit
            </button>
          )}
        </div>
      )}
      {deleteConfirm && (
        <>
          <div className="app-modal-backdrop" onClick={() => setDeleteConfirm(null)} />
          <div className="app-modal-shell">
            <div className="app-modal-panel w-80 rounded-2xl p-6" onClick={(e) => e.stopPropagation()}>
              <h4 className="text-base font-semibold text-white mb-2">Delete Brand Kit?</h4>
              <p className="text-sm text-zinc-400 mb-5">This cannot be undone. The kit will be removed from all future designs.</p>
              <div className="flex gap-3">
                <button onClick={() => setDeleteConfirm(null)} className="flex-1 px-4 py-2 rounded-lg border border-zinc-600 text-zinc-300 text-sm hover:bg-zinc-800 transition-colors">Cancel</button>
                <button onClick={() => handleDelete(deleteConfirm)} className="flex-1 px-4 py-2 rounded-lg bg-red-500/20 border border-red-500/30 text-red-400 text-sm hover:bg-red-500/30 transition-colors font-medium">Delete</button>
              </div>
            </div>
          </div>
        </>
      )}
      {editingKit && (
        <BrandKitEditor kit={editingKit} onSave={handleSave} onClose={() => setEditingKit(null)} />
      )}
    </div>
  );
}
