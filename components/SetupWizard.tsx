'use client';
import { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Check, Music2, LayoutGrid, Palette, Sparkles } from 'lucide-react';
import { saveSetupPrefs, type SetupPreferences, type CreationType, type UseCase, type CreativeStyle, type PreferredFormat, type WizardSoundMood } from '@/lib/setupWizard';
import { workspacesRepository } from '@/lib/repositories/workspacesRepository';
import { brandKitsRepository } from '@/lib/repositories/brandKitsRepository';
import { assetsRepository } from '@/lib/repositories/assetsRepository';

const STEPS = 6;
const CREATION_TYPES: { id: CreationType; label: string; desc: string }[] = [
  { id: 'business',  label: 'Business designs', desc: 'Flyers, banners, proposals'  },
  { id: 'events',    label: 'Events',            desc: 'Invites, programs, posters'  },
  { id: 'social',    label: 'Social media',      desc: 'Posts, stories, reels'       },
  { id: 'campaigns', label: 'Campaigns',         desc: 'Seasonal, product, brand'    },
  { id: 'client',    label: 'Client work',       desc: 'Professional deliverables'   },
];
const USE_CASES: { id: UseCase; label: string; desc: string }[] = [
  { id: 'small-business', label: 'Small business',  desc: 'Shop or local service'         },
  { id: 'creator',        label: 'Creator',          desc: 'Content, brand, community'     },
  { id: 'agency',         label: 'Agency',           desc: 'Design for multiple clients'   },
  { id: 'student',        label: 'Student',          desc: 'Projects, portfolios, orgs'    },
  { id: 'organization',   label: 'Organization',     desc: 'NGO, church, club, government' },
];
const CREATIVE_STYLES: { id: CreativeStyle; label: string; desc: string; colors: string[] }[] = [
  { id: 'premium',   label: 'Premium',    desc: 'Elegant, luxury',          colors: ['#1a1a2e','#e4a400','#c9971a'] },
  { id: 'modern',    label: 'Modern',     desc: 'Clean, bold',              colors: ['#6366f1','#8b5cf6','#a78bfa'] },
  { id: 'bold',      label: 'Bold',       desc: 'High contrast, energetic', colors: ['#dc2626','#0d0d0d','#ffffff'] },
  { id: 'minimal',   label: 'Minimal',    desc: 'Whitespace, calm',         colors: ['#171717','#404040','#f5f5f5'] },
  { id: 'kasi',      label: 'Kasi/Local', desc: 'Vibrant, culture-forward', colors: ['#1d4ed8','#fbbf24','#ef4444'] },
  { id: 'corporate', label: 'Corporate',  desc: 'Professional, safe',       colors: ['#1e3a5f','#2563eb','#60a5fa'] },
];
const FORMATS: { id: PreferredFormat; label: string }[] = [
  { id: 'flyers',    label: 'Flyers'            },
  { id: 'instagram', label: 'Instagram posts'   },
  { id: 'stories',   label: 'Stories and Reels' },
  { id: 'banners',   label: 'Banners'           },
  { id: 'print',     label: 'Print posters'     },
];
const SOUND_MOODS: { id: WizardSoundMood; label: string; desc: string }[] = [
  { id: 'deep-focus',      label: 'Deep Focus',      desc: 'Focus and flow'           },
  { id: 'lofi-studio',     label: 'Lo-fi Studio',    desc: 'Chill creative vibes'     },
  { id: 'midnight-jazz',   label: 'Midnight Jazz',   desc: 'Smooth and premium'       },
  { id: 'amapiano-energy', label: 'Amapiano Energy', desc: 'High energy, local vibes' },
  { id: 'coffee-shop',     label: 'Coffee Shop',     desc: 'Warm and casual'          },
];
const INDUSTRIES = ['General','Retail','Food & Beverage','Events','Fitness','Beauty','Education','Finance','Healthcare','Technology','Real Estate','Entertainment','Nonprofit','Fashion','Travel','Construction','Legal','Photography','Other'];
const BRAND_COLORS = ['#6366f1','#8b5cf6','#ec4899','#f43f5e','#f59e0b','#10b981','#0ea5e9','#1d4ed8','#dc2626','#171717','#1e3a5f','#1a1a2e'];

function Chk({ on }: { on: boolean }) {
  if (!on) return null;
  return <span className="wizard-check-badge"><Check className="h-2.5 w-2.5 text-white" aria-hidden /></span>;
}

interface Props { workspaceId?: string | null; onClose: (applied: boolean) => void; }

export default function SetupWizard({ workspaceId, onClose }: Props) {
  const [step, setStep] = useState(0);
  const [cts, setCts]   = useState<CreationType[]>([]);
  const [uc,  setUc]    = useState<UseCase | null>(null);
  const [bn,  setBn]    = useState('');
  const [ind, setInd]   = useState('General');
  const [pc,  setPc]    = useState('');
  const [lu,  setLu]    = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [saveError, setSaveError] = useState('');
  const [cs,  setCs]    = useState<CreativeStyle | null>(null);
  const [pf,  setPf]    = useState<PreferredFormat[]>([]);
  const [se,  setSe]    = useState(false);
  const [sm,  setSm]    = useState<WizardSoundMood | null>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const pct = step < 1 || step > STEPS ? 0 : Math.round((step / STEPS) * 100);

  const tCt  = useCallback((id: CreationType)   => { setCts((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]); }, []);
  const tFmt = useCallback((id: PreferredFormat) => { setPf((p)  => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]); }, []);
  const build = useCallback((): SetupPreferences => ({ creationTypes: cts, useCase: uc, brandName: bn.trim(), industry: ind, primaryColor: pc, logoUrl: lu, creativeStyle: cs, preferredFormats: pf, soundEnabled: se, soundMood: sm, completedAt: null, skipped: false, version: 1 }), [cts, uc, bn, ind, pc, lu, cs, pf, se, sm]);
  const skip   = useCallback(() => { saveSetupPrefs({ ...build(), skipped: true }); onClose(false); }, [build, onClose]);
  const finish = useCallback(async () => {
    setSaveError('');
    try {
      const p = { ...build(), completedAt: new Date().toISOString() };
      saveSetupPrefs(p);
      let targetWorkspaceId = workspaceId || '';
      let brandKitId = '';
      if (!targetWorkspaceId) {
        const created = await workspacesRepository.create({
          name: bn.trim() ? `${bn.trim()} Studio` : 'My Studio',
          description: 'Your creative workspace',
          industry: ind.toLowerCase().replace(/\s+/g, '-'),
          color: pc || '#0891b2',
          emoji: '🎨',
          initialBrandKit: bn.trim() ? {
            businessName: bn.trim(), primaryColor: pc || '#0891b2',
            secondaryColor: '#06b6d4', accentColor: '#00d9ff',
            fontStyle: cs === 'corporate' ? 'classic' : 'modern',
            visualStyle: cs || undefined,
          } : undefined,
        });
        targetWorkspaceId = created.workspaceId;
        brandKitId = created.brandKitId || '';
      } else if (bn.trim()) {
        const kit = await brandKitsRepository.create(targetWorkspaceId, {
          businessName: bn.trim(), primaryColor: pc || '#0891b2',
          secondaryColor: '#06b6d4', accentColor: '#00d9ff',
          fontStyle: cs === 'corporate' ? 'classic' : 'modern',
          visualStyle: cs || undefined, isActive: true,
        });
        brandKitId = kit.id;
      }
      if (logoFile && brandKitId) {
        const asset = await assetsRepository.upload({
          workspaceId: targetWorkspaceId, brandKitId, file: logoFile,
          bucket: 'brand-assets', kind: 'logo',
        });
        await brandKitsRepository.update(targetWorkspaceId, brandKitId, { logoPath: asset.storage_path });
      }
      setStep(7);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not finish setup.');
    }
  }, [build, workspaceId, bn, ind, pc, cs, logoFile]);
  const next = useCallback(() => { if (step < STEPS) setStep((s) => s + 1); else void finish(); }, [step, finish]);
  const prev   = useCallback(() => { if (step > 1) setStep((s) => s - 1); }, [step]);
  const logoUp = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (!f) return; setLogoFile(f); setLu(URL.createObjectURL(f)); };
  const sel = (base: string, active: boolean) => active ? base + ' ' + base + '-selected' : base;

  const body = (() => {
    if (step === 0) return (
      <div className="wizard-body">
        <div className="wizard-welcome-icon" aria-hidden><LayoutGrid className="h-8 w-8 text-indigo-400" /></div>
        <p className="wizard-kicker">AutoDesign Studio</p>
        <h1 className="wizard-heading">Welcome to your creative workspace</h1>
        <p className="wizard-sub">Set up your studio in 2 minutes. We will personalise your brand kit and tools to match how you work.</p>
        <div className="flex flex-col gap-3 mt-6">
          <button type="button" className="wizard-btn-primary" onClick={() => setStep(1)}>Get started <ChevronRight className="h-4 w-4" aria-hidden /></button>
          <button type="button" className="wizard-btn-ghost" onClick={skip}>Skip setup</button>
        </div>
      </div>
    );
    if (step === 7) return (
      <div className="wizard-body text-center">
        <div className="wizard-finish-icon" aria-hidden><Check className="h-10 w-10 text-emerald-400" strokeWidth={2.5} /></div>
        <h1 className="wizard-heading">Your studio is ready</h1>
        <p className="wizard-sub">Brand kit, sound, and workspace are configured.</p>
        <div className="wizard-summary">
          {bn && <div className="wizard-summary-item"><span>Brand: <strong>{bn}</strong></span></div>}
          {cs && <div className="wizard-summary-item"><Palette className="h-3.5 w-3.5 text-indigo-400" aria-hidden /><span>Style: <strong>{cs}</strong></span></div>}
          {se && sm && <div className="wizard-summary-item"><Music2 className="h-3.5 w-3.5 text-indigo-400" aria-hidden /><span>Sound: <strong>{SOUND_MOODS.find((m) => m.id === sm)?.label}</strong></span></div>}
          {pf.length > 0 && <div className="wizard-summary-item"><Sparkles className="h-3.5 w-3.5 text-indigo-400" aria-hidden /><span>{pf.length} formats ready</span></div>}
        </div>
        <button type="button" className="wizard-btn-primary mt-6 w-full justify-center" onClick={() => onClose(true)}>Open your studio <ChevronRight className="h-4 w-4" aria-hidden /></button>
      </div>
    );
    if (step === 1) return (
      <div className="wizard-body">
        <p className="wizard-kicker">Step 1 of {STEPS}</p>
        <h2 className="wizard-heading">What are you creating?</h2>
        <p className="wizard-sub">Select all that apply.</p>
        <div className="wizard-grid">{CREATION_TYPES.map((t) => { const a = cts.includes(t.id); return (<button key={t.id} type="button" className={sel('wizard-option', a)} onClick={() => tCt(t.id)} aria-pressed={a}><span className="wizard-option-label">{t.label}</span><span className="wizard-option-desc">{t.desc}</span><Chk on={a} /></button>); })}</div>
      </div>
    );
    if (step === 2) return (
      <div className="wizard-body">
        <p className="wizard-kicker">Step 2 of {STEPS}</p>
        <h2 className="wizard-heading">What best describes you?</h2>
        <p className="wizard-sub">Helps us suggest the right templates.</p>
        <div className="wizard-grid">{USE_CASES.map((u) => { const a = uc === u.id; return (<button key={u.id} type="button" className={sel('wizard-option', a)} onClick={() => setUc(u.id)} aria-pressed={a}><span className="wizard-option-label">{u.label}</span><span className="wizard-option-desc">{u.desc}</span><Chk on={a} /></button>); })}</div>
      </div>
    );
    if (step === 3) return (
      <div className="wizard-body">
        <p className="wizard-kicker">Step 3 of {STEPS}</p>
        <h2 className="wizard-heading">Add your brand basics</h2>
        <p className="wizard-sub">Optional — set this up later in Brand Kits.</p>
        <div className="wizard-field"><label className="wizard-label" htmlFor="wz3n">Business name</label><input id="wz3n" type="text" className="wizard-input" placeholder="e.g. Sunshine Bakery" maxLength={60} value={bn} onChange={(e) => setBn(e.target.value)} /></div>
        <div className="wizard-field"><label className="wizard-label" htmlFor="wz3i">Industry</label><select id="wz3i" className="wizard-select" value={ind} onChange={(e) => setInd(e.target.value)}>{INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}</select></div>
        <div className="wizard-field"><span className="wizard-label">Brand colour (optional)</span><div className="wizard-colors">{BRAND_COLORS.map((c) => <button key={c} type="button" className={'wizard-color' + (pc === c ? ' wizard-color-selected' : '')} style={{ background: c }} onClick={() => setPc(pc === c ? '' : c)} aria-label={'Colour ' + c} aria-pressed={pc === c} />)}</div></div>
        <div className="wizard-field"><span className="wizard-label">Logo (optional)</span><input type="file" ref={logoRef} accept="image/*" className="sr-only" onChange={logoUp} /><button type="button" className="wizard-logo-upload" onClick={() => logoRef.current?.click()}>{lu ? <img src={lu} alt="Logo" className="wizard-logo-preview" /> : <span className="text-[0.78rem] text-[#475569]">Click to upload</span>}</button>{lu && <button type="button" className="wizard-btn-ghost mt-1" onClick={() => setLu('')}>Remove</button>}</div>
      </div>
    );
    if (step === 4) return (
      <div className="wizard-body">
        <p className="wizard-kicker">Step 4 of {STEPS}</p>
        <h2 className="wizard-heading">Choose your creative style</h2>
        <p className="wizard-sub">Shapes your colour palette and typography.</p>
        <div className="wizard-style-grid">{CREATIVE_STYLES.map((s) => { const a = cs === s.id; return (<button key={s.id} type="button" className={sel('wizard-style-card', a)} onClick={() => setCs(s.id)} aria-pressed={a}><div className="wizard-style-swatch" aria-hidden>{s.colors.map((c, i) => <span key={i} style={{ background: c }} />)}</div><div className="wizard-style-label"><p className="wizard-style-name">{s.label}</p><p className="wizard-style-desc">{s.desc}</p></div>{a && <span className="wizard-style-check" aria-hidden><Check className="h-2.5 w-2.5 text-white" /></span>}</button>); })}</div>
      </div>
    );
    if (step === 5) return (
      <div className="wizard-body">
        <p className="wizard-kicker">Step 5 of {STEPS}</p>
        <h2 className="wizard-heading">Which formats will you use most?</h2>
        <p className="wizard-sub">We will highlight these in templates and exports.</p>
        <div className="wizard-formats">{FORMATS.map((f) => { const a = pf.includes(f.id); return (<button key={f.id} type="button" className={sel('wizard-format', a)} onClick={() => tFmt(f.id)} aria-pressed={a}>{f.label}{a && <Check className="h-3 w-3 ml-0.5 text-indigo-300" aria-hidden />}</button>); })}</div>
      </div>
    );
    if (step === 6) return (
      <div className="wizard-body">
        <p className="wizard-kicker">Step 6 of {STEPS}</p>
        <h2 className="wizard-heading">Studio Sound</h2>
        <p className="wizard-sub">Play ambient music while you design. Change it anytime from the Studio Sound button.</p>
        <div className="wizard-sound-toggle-row"><div><p className="text-[0.84rem] font-semibold text-[#e2e8f0]">Enable Studio Sound</p><p className="text-[0.72rem] text-[#475569] mt-0.5">Ambient music while you work</p></div><label className="wizard-toggle" aria-label="Enable Studio Sound"><input type="checkbox" checked={se} onChange={(e) => { setSe(e.target.checked); if (!e.target.checked) setSm(null); }} /><span className="wizard-toggle-track" /><span className="wizard-toggle-thumb" /></label></div>
        {se && <div className="wizard-sound-moods">{SOUND_MOODS.map((m) => { const a = sm === m.id; return (<button key={m.id} type="button" className={sel('wizard-sound-mood', a)} onClick={() => setSm(m.id)} aria-pressed={a}><div className="min-w-0 text-left"><p className="text-[0.8rem] font-semibold text-[#e2e8f0]">{m.label}</p><p className="text-[0.68rem] text-[#64748b]">{m.desc}</p></div>{a && <Check className="h-3.5 w-3.5 text-indigo-400 ml-auto shrink-0" aria-hidden />}</button>); })}</div>}
      </div>
    );
    return null;
  })();

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="wizard-overlay" role="dialog" aria-modal="true" aria-label="Setup wizard">
      <div className="wizard-card" ref={cardRef}>
        {saveError && <p className="mx-6 mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{saveError}</p>}
        {step > 0 && step < 7 && <div className="wizard-progress" style={{ width: String(pct) + '%' }} aria-hidden />}
        {step > 0 && step < 7 && <button type="button" className="wizard-skip-all-btn" onClick={skip} aria-label="Skip all setup">Skip</button>}
        <div className="wizard-content">{body}</div>
        {step > 0 && step < 7 && (
          <div className="wizard-footer">
            <div className="wizard-dots">{Array.from({ length: STEPS }, (_, i) => <span key={i} className={['wizard-dot', i + 1 === step && 'wizard-dot-active', i + 1 < step && 'wizard-dot-done'].filter(Boolean).join(' ')} aria-hidden />)}</div>
            <div className="flex items-center gap-2">
              {step > 1 && <button type="button" className="wizard-btn-secondary" onClick={prev}><ChevronLeft className="h-3.5 w-3.5" aria-hidden /> Back</button>}
              <button type="button" className="wizard-btn-primary" onClick={next}>{step < STEPS ? 'Next' : 'Finish'}</button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
