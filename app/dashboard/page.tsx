'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard, Pencil, CalendarDays, FolderOpen, Palette,
  LogOut, Lock, Clock, Layers, Wand2, Users, LayoutGrid,
  Menu, X, ArrowUpRight, HelpCircle, CheckCircle2, Volume2, VolumeX, Video,
} from 'lucide-react';
import type { CalendarItem } from '@/components/ContentCalendar';
import WorkspaceSidebar from '@/components/WorkspaceSidebar';
import { needsSetupWizard, clearSetupPrefs } from '@/lib/setupWizard';
import type { FlyerTemplate } from '@/components/Generator';
import type { BrandKit, SavedProject } from '@/components/FlyerEditor';
import {
  getProfile, signOut as authSignOut, consumeWelcomeFlag, type UserProfile,
} from '@/lib/auth';
import { type GeneratorContext } from '@/lib/projects';
import { type TemplateGeneratorPayload } from '@/lib/templates';
import {
  loadCreditState, loadUsageEvents, checkCredits, consumeCredits,
  type CreditState, type UsageEvent, type UsageEventType,
} from '@/lib/credits';
import { learnFromGeneration } from '@/lib/brandManager';
import type { GenerationAction } from '@/components/Generator';
import { toFlyerBrandKit, type SavedBrandKit } from '@/lib/brandKit';
import type { Workspace } from '@/lib/workspaces';
import { workspacesRepository } from '@/lib/repositories/workspacesRepository';
import { brandKitsRepository } from '@/lib/repositories/brandKitsRepository';
import { projectsRepository } from '@/lib/repositories/projectsRepository';
import { getStoredValue, removeStoredValue, saveStoredValue } from '@/lib/storage/localStorageAdapter';

function FeatureSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`lazy-feature-skeleton animate-pulse rounded-xl border border-white/[0.07] bg-white/[0.025] ${
        compact ? 'h-7 w-28' : 'min-h-36 w-full'
      }`}
      aria-label="Loading section"
      role="status"
    />
  );
}

const Generator = dynamic(() => import('@/components/Generator'), { loading: () => <FeatureSkeleton /> });
const FlyerEditor = dynamic(() => import('@/components/FlyerEditor'), { loading: () => <FeatureSkeleton /> });
const ProjectsPanel = dynamic(() => import('@/components/ProjectsPanel'), { loading: () => <FeatureSkeleton /> });
const ContentCalendar = dynamic(() => import('@/components/ContentCalendar'), { loading: () => <FeatureSkeleton /> });
const BrandKitManager = dynamic(() => import('@/components/BrandKitManager'), { loading: () => <FeatureSkeleton /> });
const BrandDNADashboard = dynamic(() => import('@/components/BrandDNADashboard'), { loading: () => <FeatureSkeleton /> });
const WorkspaceModal = dynamic(() => import('@/components/WorkspaceModal'));
const HelpAssistant = dynamic(() => import('@/components/HelpAssistant'));
const SetupWizard = dynamic(() => import('@/components/SetupWizard'));
const StudioSound = dynamic(() => import('@/components/StudioSound'), { loading: () => <FeatureSkeleton compact /> });
const TemplateMarketplace = dynamic(() => import('@/components/TemplateMarketplace'), { loading: () => <FeatureSkeleton /> });
const BrandManager = dynamic(() => import('@/components/BrandManager'), { loading: () => <FeatureSkeleton /> });
const CommandCenter = dynamic(() => import('@/components/CommandCenter'), { loading: () => <FeatureSkeleton /> });
const UpgradeModal = dynamic(() => import('@/components/UpgradeModal'));

type WorkspaceMode = 'overview' | 'studio' | 'calendar' | 'templates';
type TourStep = {
  title: string;
  body: string;
  narration: string;
  mobileNarration: string;
  target?: string;
  mode?: WorkspaceMode;
};
type TourStatus = 'not_started' | 'skipped' | 'completed';
type NarrationSpeed = 'cinematic' | 'balanced' | 'brisk';

interface GeneratedDesign {
  header: string; headline: string; details: string; cta: string;
  imagePrompt: string; sourcePrompt?: string; imageUrl?: string;
  generatedImage?: string; finalImageSrc?: string; imageError?: string;
  importedImageUrl?: string; supportImageUrl?: string;
}

const revokeBlobUrls = (design: GeneratedDesign | null) => {
  if (!design) return;
  const urls = new Set(
    [design.imageUrl, design.generatedImage, design.finalImageSrc, design.supportImageUrl]
      .filter((v): v is string => Boolean(v?.startsWith('blob:')))
  );
  urls.forEach((url) => URL.revokeObjectURL(url));
};

const STUDIO_TOUR_STORAGE_KEY = 'autodesign-studio-walkthrough';
const INTRO_VIDEO_URL: string | null = null;
const WORKSPACE_MODE_STORAGE_KEY = 'autodesign-studio-active-mode';

const TOUR_STEPS: TourStep[] = [
  {
    title: 'Dashboard overview',
    body: 'This is your command center for workspaces, recent activity, brand state, and quick actions.',
    narration: 'Welcome to AutoDesign Studio. ... This is your creative command center, where your workspace, brand system, and recent ideas come together calmly.',
    mobileNarration: 'Welcome to AutoDesign Studio. ... This is your creative command center.',
    target: '[data-tour="overview-dashboard"]',
    mode: 'overview',
  },
  {
    title: 'Design studio',
    body: 'Generate campaign assets, restore saved work, and move from brief to editable design.',
    narration: 'This is your Design Studio. ... It is where a simple idea becomes an editable campaign asset, ready for refinement and export.',
    mobileNarration: 'This is your Design Studio, where ideas become editable campaign assets.',
    target: '[data-tour="studio-tab"]',
    mode: 'studio',
  },
  {
    title: 'Smart Prompt Builder',
    body: 'Start with a natural brief, then use guided fields to shape audience, mood, style, color, and CTA.',
    narration: 'The Smart Prompt Builder helps you shape a creative brief without overthinking it. ... Add the audience, mood, style, color, and call to action, then let the studio carry the structure.',
    mobileNarration: 'The Smart Prompt Builder turns a rough brief into clear creative direction.',
    target: '[data-tour="smart-prompt-builder"]',
    mode: 'studio',
  },
  {
    title: 'Creative Assistant',
    body: 'Use the assistant to refine headlines, CTAs, style, palette, and composition before generating.',
    narration: 'The Creative Assistant is your quiet creative partner. ... Use it to refine headlines, calls to action, layout direction, palette, and the overall feeling of the piece.',
    mobileNarration: 'The Creative Assistant helps refine copy, style, palette, and composition.',
    target: '[data-tour="ai-assistant"]',
    mode: 'studio',
  },
  {
    title: 'Content calendar',
    body: 'Plan a full campaign calendar and generate individual design assets from scheduled ideas.',
    narration: 'The content calendar gives your campaign a rhythm. ... Plan ideas over time, then turn scheduled moments into focused visual assets.',
    mobileNarration: 'The content calendar helps you plan campaign ideas over time.',
    target: '[data-tour="calendar-tab"]',
    mode: 'calendar',
  },
  {
    title: 'Brand Kits',
    body: 'Keep brand colors, tone, logo, and identity ready so new designs stay consistent.',
    narration: 'Brand Kits keep the studio grounded in your identity. ... Colors, tone, logos, and style choices stay close, so every new design feels consistent.',
    mobileNarration: 'Brand Kits keep your colors, tone, and visual identity close.',
    target: '[data-tour="brand-kits"]',
    mode: 'overview',
  },
  {
    title: 'Saved Projects',
    body: 'Saved designs stay available here so you can reopen, duplicate, rename, or continue polishing work.',
    narration: 'Saved Projects are your creative memory. ... Reopen a design, duplicate a direction, rename a concept, or continue polishing when the moment is right.',
    mobileNarration: 'Saved Projects keep your work ready to reopen and refine.',
    target: '[data-tour="saved-projects"]',
    mode: 'studio',
  },
  {
    title: 'Export tools',
    body: 'Download finished assets as PNG, PDF, or campaign packages once a design is open.',
    narration: 'Export tools help you move from polished design to ready asset. ... Download PNGs, PDFs, or campaign packages when the work is ready to leave the studio.',
    mobileNarration: 'Export tools turn finished designs into ready-to-use assets.',
    target: '[data-tour="export-tools"]',
    mode: 'studio',
  },
  {
    title: 'Theme toggle',
    body: 'Switch between automatic, light, and dark modes without losing your place.',
    narration: 'The theme toggle lets the workspace match your environment. ... Use automatic, light, or dark mode, and keep creating without losing your place.',
    mobileNarration: 'The theme toggle lets the workspace match your environment.',
    target: '[data-tour="theme-toggle"]',
  },
];

const NARRATION_RATE: Record<NarrationSpeed, number> = {
  cinematic: 0.9,
  balanced: 0.93,
  brisk: 0.98,
};

const PREMIUM_VOICE_HINTS = [
  'microsoft aria',
  'microsoft jenny',
  'google uk english female',
  'samantha',
  'ava',
  'serena',
  'sonia',
  'moira',
  'tessa',
  'google us english',
];

const AVOID_VOICE_HINTS = ['david', 'mark', 'zira', 'fred', 'default', 'compact', 'robot'];

const scoreNarrationVoice = (voice: SpeechSynthesisVoice) => {
  const name = voice.name.toLowerCase();
  const lang = voice.lang.toLowerCase();
  let score = 0;
  if (lang.startsWith('en')) score += 25;
  if (lang.includes('gb') || lang.includes('us') || lang.includes('au')) score += 8;
  if (voice.localService) score += 4;
  if (name.includes('microsoft') || name.includes('google')) score += 10;
  PREMIUM_VOICE_HINTS.forEach((hint, index) => {
    if (name.includes(hint)) score += 80 - index * 4;
  });
  AVOID_VOICE_HINTS.forEach((hint) => {
    if (name.includes(hint)) score -= 45;
  });
  return score;
};

const selectNarrationVoice = (voices: SpeechSynthesisVoice[]) => {
  const englishVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith('en'));
  const candidates = englishVoices.length ? englishVoices : voices;
  return [...candidates].sort((a, b) => scoreNarrationVoice(b) - scoreNarrationVoice(a))[0] ?? null;
};

const getTourStorageKey = (email: string) => `${STUDIO_TOUR_STORAGE_KEY}:${email.toLowerCase()}`;

const readTourStatus = (email: string): TourStatus => {
  const value = getStoredValue(getTourStorageKey(email));
  return value === 'skipped' || value === 'completed' ? value : 'not_started';
};

const writeTourStatus = (email: string, status: TourStatus) => {
  saveStoredValue(getTourStorageKey(email), status);
};

// Stat card
function StatCard({
  label, value, sub, icon: Icon, accent = false,
}: {
  label: string; value: string | number; sub?: string;
  icon: React.ElementType; accent?: boolean;
}) {
  return (
    <div className={`depth-card flex min-w-0 flex-col gap-3 rounded-xl border px-4 py-4 transition-all duration-200 sm:px-5 ${
      accent ? 'stat-card-hero' : 'border-white/[0.07] bg-[#111318] stat-card-base hover:border-white/[0.12]'
    }`}>
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-[0.13em] text-[#94a3b8]">{label}</span>
        <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${
          accent ? 'bg-indigo-500/20 text-indigo-300 shadow-[0_0_8px_rgba(99,102,241,0.18)]' : 'bg-white/[0.04] text-[#94a3b8]'
        }`}>
          <Icon className="h-3.5 w-3.5" />
        </div>
      </div>
      <div>
        <p className={`text-[clamp(1.25rem,6vw,1.5rem)] font-bold tracking-tight ${accent ? 'text-indigo-300' : 'text-white'}`}>
          {value}
        </p>
        {sub && <p className="mt-0.5 text-xs text-[#94a3b8]">{sub}</p>}
      </div>
    </div>
  );
}

// Feature card
function FeatureCard({
  title, description, icon: Icon, iconBg, onClick, locked = false, glowVariant = '',
}: {
  title: string; description: string; icon: React.ElementType;
  iconBg: string; onClick?: () => void; locked?: boolean; glowVariant?: string;
}) {
  return (
    <button
      type="button"
      onClick={!locked ? onClick : undefined}
      className={`feature-card group relative flex min-h-11 flex-col gap-4 overflow-hidden rounded-xl border border-white/[0.07] bg-[#111318] p-4 text-left transition-all focus-visible:outline-none sm:p-5 ${
        locked
          ? 'cursor-default opacity-50'
          : `cursor-pointer ${glowVariant}`
      }`}
    >
      <div className={`flex h-8 w-8 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-[1.05] ${iconBg}`}>
        <Icon className="h-4 w-4" />
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold text-white">{title}</span>
          {locked
            ? <Lock className="h-3 w-3 text-[#7f8da3]" />
            : <ArrowUpRight className="h-3.5 w-3.5 text-[#7f8da3] opacity-0 transition-opacity group-hover:opacity-100" />
          }
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#94a3b8]">{description}</p>
      </div>
    </button>
  );
}

// Page tabs
const NAV_TABS: { id: WorkspaceMode; label: string; icon: React.ElementType; badge?: string }[] = [
  { id: 'overview',   label: 'Overview',          icon: LayoutDashboard               },
  { id: 'studio',     label: 'Design studio',     icon: Pencil                        },
  { id: 'templates',  label: 'Templates',         icon: LayoutGrid, badge: 'New'      },
  { id: 'calendar',   label: 'Content calendar',  icon: CalendarDays, badge: 'Smart'  },
];

function PageTabs({ mode, onChange }: { mode: WorkspaceMode; onChange: (m: WorkspaceMode) => void }) {
  return (
    <div className="flex items-end gap-0.5 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
      {NAV_TABS.map(({ id, label, icon: Icon, badge }) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          data-tour={id === 'studio' ? 'studio-tab' : id === 'calendar' ? 'calendar-tab' : undefined}
          className={`relative flex min-h-11 flex-shrink-0 items-center gap-1.5 px-3 pb-3 pt-2 text-[12px] font-medium transition-colors sm:gap-2 sm:px-4 sm:text-[13px] ${
            mode === id ? 'text-white' : 'text-[#94a3b8] hover:text-[#cbd5e1]'
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
          {label}
          {badge && (
            <span className={`rounded border px-1 py-px text-[9px] font-bold uppercase tracking-wider ${
              id === 'templates'
                ? 'border-violet-500/[0.28] bg-violet-500/[0.14] text-violet-300'
                : 'ai-badge-live border-indigo-500/[0.20] bg-indigo-500/[0.12] text-indigo-400'
            }`}>
              {badge}
            </span>
          )}
          {mode === id && (
            <span className="absolute bottom-0 left-0 right-0 h-[2px] tab-indicator-glow" />
          )}
        </button>
      ))}
    </div>
  );
}

// Section label
function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="section-dash text-[11px] font-semibold uppercase tracking-[0.13em] text-[#94a3b8]">
      {children}
    </p>
  );
}

// Main component
function StudioWalkthrough({
  open,
  stepIndex,
  onStepChange,
  onPause,
  onExit,
  onFinish,
  onOpenVideo,
}: {
  open: boolean;
  stepIndex: number;
  onStepChange: (index: number) => void;
  onPause: () => void;
  onExit: () => void;
  onFinish: () => void;
  onOpenVideo: () => void;
}) {
  const [position, setPosition] = useState<{ top: number; left: number; placement: 'bottom' | 'center' | 'near' }>({
    top: 0,
    left: 0,
    placement: 'bottom',
  });
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isReading, setIsReading] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [captionsVisible, setCaptionsVisible] = useState(false);
  const [narrationSpeed, setNarrationSpeed] = useState<NarrationSpeed>('cinematic');
  const step = TOUR_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  const selectedVoice = selectNarrationVoice(availableVoices);
  const narrationText = typeof window !== 'undefined' && window.innerWidth < 640 ? step.mobileNarration : step.narration;

  const stopReading = useCallback(() => {
    if (!hasSpeech) return;
    window.speechSynthesis.cancel();
    setIsReading(false);
    setIsPaused(false);
  }, [hasSpeech]);

  const readCurrentStep = useCallback((replay = false) => {
    if (!hasSpeech || !step || isMuted) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(replay ? narrationText : `${step.title}. ... ${narrationText}`);
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.rate = NARRATION_RATE[narrationSpeed];
    utterance.pitch = 0.94;
    utterance.volume = 0.92;
    utterance.onend = () => {
      setIsReading(false);
      setIsPaused(false);
    };
    utterance.onerror = () => {
      setIsReading(false);
      setIsPaused(false);
    };
    setIsReading(true);
    setIsPaused(false);
    window.speechSynthesis.speak(utterance);
  }, [hasSpeech, isMuted, narrationSpeed, narrationText, selectedVoice, step]);

  const replayNarration = () => {
    readCurrentStep(true);
  };

  const toggleMute = () => {
    setIsMuted((current) => {
      if (!current) stopReading();
      return !current;
    });
  };

  const toggleReadingPause = () => {
    if (!hasSpeech || isMuted) return;
    if (!isReading) {
      readCurrentStep();
      return;
    }
    if (isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    } else {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  };

  useEffect(() => {
    if (!hasSpeech) return;

    const loadVoices = () => {
      setAvailableVoices(window.speechSynthesis.getVoices());
    };

    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [hasSpeech]);

  useEffect(() => {
    if (isMuted) stopReading();
  }, [isMuted, stopReading]);

  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      document.querySelectorAll('[data-tour-highlight="true"]').forEach((node) => {
        node.removeAttribute('data-tour-highlight');
      });

      const viewportWidth = window.innerWidth;
      if (viewportWidth < 640) {
        const target = step.target ? document.querySelector<HTMLElement>(step.target) : null;
        target?.setAttribute('data-tour-highlight', 'true');
        setPosition({ top: 0, left: 0, placement: 'bottom' });
        return;
      }

      const target = step.target ? document.querySelector<HTMLElement>(step.target) : null;
      if (viewportWidth < 1024) {
        target?.setAttribute('data-tour-highlight', 'true');
        setPosition({ top: window.innerHeight / 2, left: window.innerWidth / 2, placement: 'center' });
        return;
      }

      if (!target) {
        setPosition({ top: window.innerHeight / 2, left: window.innerWidth / 2, placement: 'center' });
        return;
      }

      target.setAttribute('data-tour-highlight', 'true');

      window.setTimeout(() => {
        const rect = target.getBoundingClientRect();
        const visible = rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
        if (!visible) {
          setPosition({ top: window.innerHeight / 2, left: window.innerWidth / 2, placement: 'center' });
          return;
        }
        const cardWidth = Math.min(340, window.innerWidth - 32);
        const left = Math.min(Math.max(16, rect.left + rect.width / 2 - cardWidth / 2), window.innerWidth - cardWidth - 16);
        const below = rect.bottom + 14;
        const top = below + 230 < window.innerHeight ? below : Math.max(16, rect.top - 250);
        setPosition({ top, left, placement: 'near' });
      }, 120);
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.querySelectorAll('[data-tour-highlight="true"]').forEach((node) => {
        node.removeAttribute('data-tour-highlight');
      });
    };
  }, [open, step.target, stepIndex]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onExit();
      if (event.key === 'ArrowRight' && !isLast) onStepChange(stepIndex + 1);
      if (event.key === 'ArrowLeft' && !isFirst) onStepChange(stepIndex - 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, isFirst, isLast, onExit, onStepChange, stepIndex]);

  useEffect(() => {
    stopReading();
  }, [stepIndex, stopReading]);

  useEffect(() => () => {
    stopReading();
  }, [stopReading]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="studio-tour-layer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-tour-title"
      aria-describedby="studio-tour-description"
    >
      <div className="studio-tour-backdrop" />
      <div
        className={`studio-tour-card ${
          position.placement === 'bottom'
            ? 'studio-tour-card-bottom'
            : position.placement === 'center'
              ? 'studio-tour-card-center'
              : ''
        }`}
        style={position.placement === 'near' ? { top: position.top, left: position.left } : undefined}
      >
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          Step {stepIndex + 1} of {TOUR_STEPS.length}: {step.title}. {step.body}
        </div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <span className="studio-tour-badge">
            Studio Walkthrough
          </span>
          <span className="studio-tour-step">Step {stepIndex + 1} of {TOUR_STEPS.length}</span>
        </div>
        <h2 id="studio-tour-title" className="studio-tour-title">{step.title}</h2>
        <p id="studio-tour-description" className="studio-tour-copy">{step.body}</p>
        {captionsVisible && (
          <div className="studio-tour-captions" aria-live="polite">
            {narrationText}
          </div>
        )}
        <div className="studio-tour-progress-track">
          <div
            className="studio-tour-progress-fill"
            style={{ width: `${((stepIndex + 1) / TOUR_STEPS.length) * 100}%` }}
          />
        </div>
        <div className="studio-tour-control-group">
          <button
            type="button"
            onClick={toggleReadingPause}
            disabled={!hasSpeech || isMuted}
            aria-label={!hasSpeech ? 'Read aloud is not available in this browser' : isMuted ? 'Narration is muted' : isReading ? (isPaused ? 'Resume reading this tour step' : 'Pause reading this tour step') : 'Read this tour step aloud'}
            className="studio-tour-button studio-tour-button-ghost"
          >
            <Volume2 className="h-4 w-4" />
            {isReading ? (isPaused ? 'Resume' : 'Pause') : 'Read aloud'}
          </button>
          <button
            type="button"
            onClick={replayNarration}
            disabled={!hasSpeech || isMuted}
            aria-label="Replay narration for this tour step"
            className="studio-tour-button studio-tour-button-ghost"
          >
            Replay
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-pressed={isMuted}
            className="studio-tour-button studio-tour-button-ghost"
          >
            <VolumeX className="h-4 w-4" />
            {isMuted ? 'Unmute' : 'Mute'}
          </button>
          <button
            type="button"
            onClick={() => setCaptionsVisible((visible) => !visible)}
            aria-pressed={captionsVisible}
            className="studio-tour-button studio-tour-button-ghost"
          >
            {captionsVisible ? 'Hide captions' : 'Captions'}
          </button>
          <label className="studio-tour-select-label">
            <span className="sr-only">Narration speed</span>
            <select
              value={narrationSpeed}
              onChange={(event) => setNarrationSpeed(event.currentTarget.value as NarrationSpeed)}
              className="studio-tour-speed-select"
              aria-label="Narration speed"
            >
              <option value="cinematic">Calm</option>
              <option value="balanced">Natural</option>
              <option value="brisk">Brief</option>
            </select>
          </label>
        </div>
        <div className="studio-tour-footer">
          <div className="studio-tour-control-group">
            <button
              type="button"
              onClick={onOpenVideo}
              className="studio-tour-button studio-tour-button-soft"
            >
              <Video className="h-4 w-4" />
              Intro
            </button>
            <button
              type="button"
              onClick={onPause}
              className="studio-tour-button studio-tour-button-soft"
            >
              Pause tour
            </button>
            <button
              type="button"
              onClick={onExit}
              aria-label="Exit Studio Walkthrough"
              className="studio-tour-button studio-tour-button-soft"
            >
              Stop tour
            </button>
          </div>
          <div className="studio-tour-control-group">
            <button
              type="button"
              onClick={() => onStepChange(stepIndex - 1)}
              disabled={isFirst}
              className="studio-tour-button studio-tour-button-soft"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => (isLast ? onFinish() : onStepChange(stepIndex + 1))}
              className="studio-tour-button studio-tour-button-primary"
            >
              {isLast ? <CheckCircle2 className="h-4 w-4" /> : null}
              {isLast ? 'Finish' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function OnboardingPrompt({
  open,
  dontShowAgain,
  onDontShowAgainChange,
  onStart,
  onSkip,
  onOpenVideo,
}: {
  open: boolean;
  dontShowAgain: boolean;
  onDontShowAgainChange: (value: boolean) => void;
  onStart: () => void;
  onSkip: () => void;
  onOpenVideo: () => void;
}) {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onSkip();
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = Array.from(
        modalRef.current?.querySelectorAll<HTMLElement>(
          'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => !element.hasAttribute('disabled') && element.tabIndex !== -1);

      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const previousActiveElement = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => {
      const firstButton = modalRef.current?.querySelector<HTMLElement>('button');
      firstButton?.focus();
    }, 0);

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      previousActiveElement?.focus?.();
    };
  }, [open, onSkip]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="studio-tour-layer" role="dialog" aria-modal="true" aria-labelledby="studio-onboarding-title" aria-describedby="studio-onboarding-description">
      <div className="studio-tour-backdrop studio-onboarding-backdrop" />
      <div className="studio-onboarding-card" ref={modalRef}>
        <div className="studio-onboarding-hero" aria-hidden="true">
          <div className="studio-onboarding-orbit">
            <Wand2 className="h-6 w-6 studio-onboarding-icon" />
          </div>
        </div>

        <div className="text-center">
          <span className="studio-onboarding-badge">
            Studio Walkthrough
          </span>
          <h2 id="studio-onboarding-title" className="studio-onboarding-title mx-auto mt-5 max-w-md">
            Welcome to AutoDesign Studio
          </h2>
          <p id="studio-onboarding-description" className="studio-onboarding-sub mx-auto mt-3 max-w-[29rem]">
            Take a quick optional tour to learn the dashboard, creative tools, exports, brand kits, and content calendar.
          </p>
        </div>

        <div className="studio-onboarding-footer">
          <div className="grid gap-2 sm:grid-cols-2">
            {/* Primary — always gradient, always white text */}
            <button
              type="button"
              onClick={onStart}
              className="studio-onboarding-btn-primary"
            >
              Start tour
            </button>
            {/* Secondary — adaptive surface */}
            <button
              type="button"
              onClick={onSkip}
              className="studio-onboarding-btn-secondary"
            >
              Skip for now
            </button>
          </div>

          <div className="studio-onboarding-tertiary-row">
            {/* Tertiary — watch intro */}
            <button
              type="button"
              onClick={onOpenVideo}
              className="studio-onboarding-btn-tertiary"
            >
              <Video className="h-4 w-4" />
              Watch quick intro
            </button>
            {/* Checkbox — adaptive */}
            <label className="studio-onboarding-checkbox-label">
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(event) => onDontShowAgainChange(event.currentTarget.checked)}
                className="studio-onboarding-checkbox"
              />
              <span>Don&apos;t show again</span>
            </label>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function IntroVideoModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="studio-tour-layer" role="dialog" aria-modal="true" aria-labelledby="studio-video-title">
      <div className="studio-tour-backdrop studio-video-backdrop" />
      <div className="studio-video-card">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="studio-video-badge">
              Intro video
            </span>
            <h2 id="studio-video-title" className="studio-video-title">Watch quick intro</h2>
            <p className="studio-video-copy">
              A short overview will soon walk you through the studio in under two minutes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close intro video dialog"
            className="studio-video-close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="studio-video-frame">
          {INTRO_VIDEO_URL ? (
            <video className="w-full rounded-xl" controls src={INTRO_VIDEO_URL} />
          ) : (
            <div className="studio-video-placeholder">
              <div className="studio-video-playmark">
                <Video className="h-6 w-6" />
              </div>
              <p className="text-base font-semibold text-slate-900">Intro video coming soon</p>
              <p className="mt-1 max-w-xs text-sm leading-6 text-slate-600">
                This space is ready for the onboarding video once it is added.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function Dashboard() {
  const router = useRouter();
  const [mode, setMode]                                 = useState<WorkspaceMode>('overview');
  const [visitedModes, setVisitedModes]                 = useState<Set<WorkspaceMode>>(() => new Set(['overview']));
  const [generatedDesign, setGeneratedDesign]           = useState<GeneratedDesign | null>(null);
  const [showEditor, setShowEditor]                     = useState(false);
  const [profile, setProfile]                           = useState<UserProfile | null>(null);
  const [showWelcome, setShowWelcome]                   = useState(false);
  const [isLoading, setIsLoading]                       = useState(true);
  const [isGenerating, setIsGenerating]                 = useState(false);
  const [selectedTemplate, setSelectedTemplate]         = useState<FlyerTemplate>('default');
  const [brandKit, setBrandKit]                         = useState<BrandKit>({
    businessName: '', primaryColor: '#6366f1', secondaryColor: '#818cf8',
    accentColor: '#a5b4fc', fontStyle: 'modern', logoUrl: '',
  });
  const [savedProjects, setSavedProjects]               = useState<SavedProject[]>([]);
  const [projectToOpen, setProjectToOpen]               = useState<SavedProject | null>(null);
  const [savedBrandKits, setSavedBrandKits]             = useState<SavedBrandKit[]>([]);
  const [activeBrandKitId, setActiveBrandKitIdState]    = useState<string | null>(null);
  const [generatorContext, setGeneratorContext]          = useState<GeneratorContext | undefined>();
  const [generatorKey, setGeneratorKey]                 = useState(0);
  const [workspaces, setWorkspaces]                     = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceIdState]  = useState<string | null>(null);
  const [showWizard,    setShowWizard]                  = useState(false);
  const [sidebarExpanded, setSidebarExpanded]           = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen]       = useState(false);
  const [tourPromptOpen, setTourPromptOpen]             = useState(false);
  const [tourStatus, setTourStatus]                     = useState<TourStatus>('not_started');
  const [tourDontShowAgain, setTourDontShowAgain]       = useState(false);
  const [introVideoOpen, setIntroVideoOpen]             = useState(false);
  const [tourOpen, setTourOpen]                         = useState(false);
  const [tourStepIndex, setTourStepIndex]               = useState(0);
  const [workspaceModal, setWorkspaceModal]             = useState<{ open: boolean; ws?: Workspace | null }>({ open: false });
  const [creditState, setCreditState]   = useState<CreditState | null>(null);
  const [usageEvents, setUsageEvents]   = useState<UsageEvent[]>([]);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);
  const isRestoringModeRef = useRef(false);
  const markModeVisited = useCallback((nextMode: WorkspaceMode) => {
    setVisitedModes((previous) => {
      if (previous.has(nextMode)) return previous;
      const next = new Set(previous);
      next.add(nextMode);
      return next;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
    const p = await getProfile();
    if (!p || cancelled) { if (!p) router.push('/auth/signin'); return; }
    setProfile(p);
    const savedModeRaw = getStoredValue(`${WORKSPACE_MODE_STORAGE_KEY}:${p.email}`);
    const VALID_MODES: WorkspaceMode[] = ['overview', 'studio', 'calendar', 'templates'];
    if (savedModeRaw && VALID_MODES.includes(savedModeRaw as WorkspaceMode)) {
      markModeVisited(savedModeRaw as WorkspaceMode);
      setMode(savedModeRaw as WorkspaceMode);
    } else if (savedModeRaw) {
      // Clear corrupted/stale value and default to overview
      removeStoredValue(`${WORKSPACE_MODE_STORAGE_KEY}:${p.email}`);
    }
    if (needsSetupWizard()) setShowWizard(true);
    setShowWelcome(consumeWelcomeFlag());
    let ws = await workspacesRepository.list();
    if (!ws.length) {
      setWorkspaces([]);
      setActiveWorkspaceIdState(null);
      setShowWizard(true);
      setIsLoading(false);
      return;
    }
    if (cancelled) return;
    setWorkspaces(ws as Workspace[]);
    const storedDefaultWorkspaceId = await workspacesRepository.getDefaultWorkspaceId();
    const activeWsId = ws.some((workspace) => workspace.id === storedDefaultWorkspaceId)
      ? storedDefaultWorkspaceId
      : (ws[0]?.id || null);
    setActiveWorkspaceIdState(activeWsId);
    if (activeWsId) {
      const [kits, projects] = await Promise.all([
        brandKitsRepository.list(activeWsId),
        projectsRepository.list(activeWsId),
      ]);
      if (cancelled) return;
      const compatibleKits = kits as SavedBrandKit[];
      setSavedBrandKits(compatibleKits);
      const activeKit = compatibleKits.find((kit) => kit.isActive) || null;
      setActiveBrandKitIdState(activeKit?.id || null);
      if (activeKit) setBrandKit(toFlyerBrandKit(activeKit));
      setSavedProjects(projects.map((project) => ({
        id: project.id, name: project.name, userEmail: p.email,
        snapshot: project.snapshot as SavedProject['snapshot'],
        generatorContext: project.generatorContext as GeneratorContext,
        createdAt: project.createdAt, updatedAt: project.updatedAt,
      })));
    }
    const status = readTourStatus(p.email);
    setTourStatus(status);
    if (status === 'not_started') setTourPromptOpen(true);
    // Load credits
    const cs = loadCreditState(p.email);
    setCreditState(cs);
    setUsageEvents(loadUsageEvents(p.email));
    setIsLoading(false);
    };
    void load().catch((error) => {
      console.error('Dashboard persistence load failed', error);
      if (!cancelled) setIsLoading(false);
    });
    return () => { cancelled = true; };
  }, [markModeVisited, router]);

  useEffect(() => () => { revokeBlobUrls(generatedDesign); }, [generatedDesign]);

  const handleBrandKitActivate = (kit: SavedBrandKit | null) => {
    if (kit) setBrandKit(toFlyerBrandKit(kit));
    setActiveBrandKitIdState(kit?.id ?? null);
  };

  const handleApplyBrandDNA = (nextBrandKit: BrandKit) => {
    setBrandKit(nextBrandKit);
  };

  const handleGenerationComplete = (design: GeneratedDesign) => {
    setGeneratedDesign(design); setIsGenerating(false);
    setShowEditor(true); setProjectToOpen(null);
  };

  const handleImportComplete = (design: GeneratedDesign) => {
    setGeneratedDesign(design); setIsGenerating(false);
    setShowEditor(true); setProjectToOpen(null);
  };

  const handleGenerationStart = () => {
    revokeBlobUrls(generatedDesign);
    setGeneratedDesign(null); setShowEditor(false); setIsGenerating(true);
  };

  const handleOpenProject = useCallback((project: SavedProject) => {
    revokeBlobUrls(generatedDesign);
    setGeneratedDesign(null);
    setProjectToOpen(project);
    setShowEditor(true);
    if (project.generatorContext) {
      setGeneratorContext(project.generatorContext);
      setGeneratorKey((k) => k + 1);
    }
    markModeVisited('studio');
    setMode('studio');
    setTimeout(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }, [generatedDesign, markModeVisited]);

  const handleSaveProject = (project: SavedProject) => {
    setSavedProjects((prev) => [project, ...prev.filter((p) => p.id !== project.id)]);
    if (!activeWorkspaceId) return;
    void projectsRepository.save(activeWorkspaceId, {
      id: project.id, brandKitId: activeBrandKitId || undefined,
      name: project.name, designType: 'flyer', template: selectedTemplate, status: 'draft',
      snapshotVersion: 1, snapshot: project.snapshot as unknown as Record<string, unknown>,
      generatorContext: project.generatorContext as unknown as Record<string, unknown> || {},
    }).catch((error) => console.error('Project persistence failed', error));
  };

  const handleSignOut = async () => { await authSignOut(); router.replace('/'); router.refresh(); };

  const handleCreditCheck = useCallback((action: GenerationAction): { allowed: boolean; reason?: string } => {
    if (!creditState || !profile) return { allowed: true };
    const type: UsageEventType = action === 'campaign' ? 'campaign' : 'design';
    const result = checkCredits(creditState, type);
    return { allowed: result.allowed, reason: result.reason };
  }, [creditState, profile]);

  const handleCreditConsume = useCallback((action: GenerationAction) => {
    if (!creditState || !profile) return;
    const type: UsageEventType = action === 'campaign' ? 'campaign' : 'design';
    const desc = action === 'campaign' ? 'Campaign set generated' : 'Design generated';
    const { state: next } = consumeCredits(profile.email, creditState, type, desc);
    setCreditState(next);
    setUsageEvents(loadUsageEvents(profile.email));
  }, [creditState, profile]);

  const handleBrandLearn = useCallback((data: {
    eventType: string; mood: string; visualStyle: string; colorTheme: string;
    fontStyle: string; headline: string; cta: string; targetAudience: string; designType: string;
  }) => {
    if (!profile) return;
    learnFromGeneration({
      userEmail:      profile.email,
      workspaceId:    activeWorkspaceId ?? undefined,
      ...data,
    });
  }, [profile, activeWorkspaceId]);

  const handleUseTemplate = useCallback((payload: TemplateGeneratorPayload) => {
    setGeneratorContext({
      ...payload.context,
      briefDescription: payload.briefDescription,
      headline: payload.headline,
      cta: payload.cta,
      designType: payload.designType,
    });
    setGeneratorKey((k) => k + 1);
    handleModeChange('studio');
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 100);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGenerateCalendarAsset = useCallback((item: CalendarItem) => {
    revokeBlobUrls(generatedDesign);
    setGeneratedDesign({
      header: item.headline, headline: item.headline, details: item.caption,
      cta: item.cta,
      imagePrompt: item.imagePrompt || item.visualTheme || item.headline,
      sourcePrompt: `${item.caption}\n\n${item.hashtags.join(' ')}`,
    });
    setGeneratorContext({
      eventType: item.contentType, mood: item.visualTheme,
      prompt: item.caption, targetAudience: '',
    });
    setShowEditor(true); setProjectToOpen(null);
    markModeVisited('studio');
    setMode('studio');
    setTimeout(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }, [generatedDesign, markModeVisited]);

  const handleSelectWorkspace = async (id: string) => {
    setSavedBrandKits([]);
    setSavedProjects([]);
    setActiveBrandKitIdState(null);
    setActiveWorkspaceIdState(id);
    try {
      await workspacesRepository.setDefaultWorkspaceId(id);
      const [kits, projects] = await Promise.all([brandKitsRepository.list(id), projectsRepository.list(id)]);
      const compatibleKits = kits as SavedBrandKit[];
      setSavedBrandKits(compatibleKits);
      const activeKit = compatibleKits.find((kit) => kit.isActive) || null;
      setActiveBrandKitIdState(activeKit?.id || null);
      if (activeKit) setBrandKit(toFlyerBrandKit(activeKit));
      setSavedProjects(projects.map((project) => ({
        id: project.id, name: project.name, userEmail: profile?.email || '',
        snapshot: project.snapshot as SavedProject['snapshot'],
        generatorContext: project.generatorContext as GeneratorContext,
        createdAt: project.createdAt, updatedAt: project.updatedAt,
      })));
    } catch (error) {
      console.error('Workspace switch failed', error);
    }
  };

  const handleModeChange = (nextMode: WorkspaceMode) => {
    markModeVisited(nextMode);
    setMode(nextMode);
    if (profile) saveStoredValue(`${WORKSPACE_MODE_STORAGE_KEY}:${profile.email}`, nextMode);
    if (typeof window !== 'undefined' && !isRestoringModeRef.current) {
      window.history.pushState({ autodesignMode: nextMode }, '', window.location.pathname);
    }
    setMobileSidebarOpen(false);
  };

  useEffect(() => {
    if (!profile || typeof window === 'undefined') return;
    window.history.replaceState({ autodesignMode: mode }, '', window.location.pathname);
    const onPopState = (event: PopStateEvent) => {
      const nextMode = event.state?.autodesignMode as WorkspaceMode | undefined;
      if (!nextMode || !(['overview', 'studio', 'calendar', 'templates'] as string[]).includes(nextMode)) return;
      isRestoringModeRef.current = true;
      markModeVisited(nextMode);
      setMode(nextMode);
      saveStoredValue(`${WORKSPACE_MODE_STORAGE_KEY}:${profile.email}`, nextMode);
      setMobileSidebarOpen(false);
      window.setTimeout(() => { isRestoringModeRef.current = false; }, 0);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [markModeVisited, mode, profile]);

  const handleTourStepChange = (index: number) => {
    const nextIndex = Math.max(0, Math.min(TOUR_STEPS.length - 1, index));
    const nextStep = TOUR_STEPS[nextIndex];
    setTourStepIndex(nextIndex);
    if (nextStep.mode) handleModeChange(nextStep.mode);
    setMobileSidebarOpen(false);
  };

  const persistTourStatus = (status: TourStatus) => {
    if (profile) writeTourStatus(profile.email, status);
    setTourStatus(status);
  };

  const openTour = () => {
    setTourPromptOpen(false);
    setTourDontShowAgain(false);
    handleTourStepChange(0);
    setTourOpen(true);
    setMobileSidebarOpen(false);
  };

  const skipTourPrompt = () => {
    persistTourStatus(tourDontShowAgain ? 'completed' : 'skipped');
    setTourPromptOpen(false);
  };

  const exitTour = () => {
    persistTourStatus(tourStatus === 'completed' ? 'completed' : 'skipped');
    setTourOpen(false);
  };

  const pauseTour = () => {
    setTourOpen(false);
  };

  const finishTour = () => {
    persistTourStatus('completed');
    setTourOpen(false);
  };

  const handleSaveWorkspace = async (data: Partial<Workspace>) => {
    if (!profile) return;
    if (workspaceModal.ws) {
      await workspacesRepository.update(workspaceModal.ws.id, data);
    } else {
      const created = await workspacesRepository.create({
        name: data.name || 'New Workspace', description: data.description,
        industry: data.industry, color: data.color, emoji: data.emoji,
        professionalProfiles: data.professionalProfiles,
      });
      await handleSelectWorkspace(created.workspaceId);
    }
      setWorkspaces(await workspacesRepository.list() as Workspace[]);
    setWorkspaceModal({ open: false });
  };

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);
  const activeBrandKit  = savedBrandKits.find((k) => k.id === activeBrandKitId);
  const lastProject     = savedProjects[0];
  const lastUpdated     = lastProject?.updatedAt
    ? new Date(lastProject.updatedAt).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })
    : null;
  const totalMembers = activeWorkspace?.members?.length ?? 0;
  const activeWorkspaceName = activeWorkspace?.name ?? 'Workspace';
  const tourButtonLabel = tourStatus === 'not_started' ? 'Start tour' : 'Replay tour';

  // Restart wizard from Settings — expose via window for WorkspaceModal or dev console
  if (typeof window !== 'undefined') {
    (window as Window & { __restartWizard?: () => void }).__restartWizard = () => {
      clearSetupPrefs();
      setShowWizard(true);
    };
  }

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0d0f14]">
        <div className="flex flex-col items-center gap-3">
          <div className="relative flex h-9 w-9 items-center justify-center">
            <div className="absolute h-9 w-9 rounded-full border-2 border-indigo-500/20 border-t-indigo-500 animate-spin" />
            <div className="h-2 w-2 rounded-full bg-indigo-500/50" />
          </div>
          <p className="text-[13px] text-[#94a3b8]">Loading your workspace...</p>
        </div>
      </div>
    );
  }

  // Overview tab — Creative Intelligence Command Center
  const overviewContent = profile ? (
    <CommandCenter
      userEmail={profile.email}
      workspaceId={activeWorkspaceId ?? undefined}
      projects={savedProjects}
      activeBrandKit={activeBrandKit}
      workspaceName={activeWorkspaceName}
      onNavigate={handleModeChange}
      onUpgrade={() => setUpgradeModalOpen(true)}
    />
  ) : null;

  // Studio tab
  const studioContent = (
    <div className="space-y-5">
      {profile && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <BrandDNADashboard
            userEmail={profile.email}
            workspaceId={activeWorkspaceId ?? undefined}
            activeBrandKit={brandKit}
            onApplyBrandKit={handleApplyBrandDNA}
          />
          <div className="surface-premium rounded-xl border border-white/[0.07] bg-[#111318] panel-surface" data-tour="brand-kits">
            {activeWorkspaceId && <BrandKitManager
              brandKits={savedBrandKits}
              activeBrandKitId={activeBrandKitId}
              onBrandKitsChange={setSavedBrandKits}
              onActivate={handleBrandKitActivate}
              workspaceId={activeWorkspaceId}
            />}
          </div>
          {/* Full brand manager panel in studio */}
          <div className="lg:col-span-2">
            <BrandManager
              userEmail={profile.email}
              workspaceId={activeWorkspaceId ?? undefined}
            />
          </div>
        </div>
      )}

      <div className="surface-premium rounded-xl border border-white/[0.07] bg-[#111318] panel-surface p-5" data-tour="saved-projects">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-[13px] font-semibold text-white">Projects</h2>
            <p className="mt-0.5 text-[12px] text-[#94a3b8]">
              {savedProjects.length === 0
                ? 'No saved projects yet'
                : `${savedProjects.length} saved`}
            </p>
          </div>
          {savedProjects.length > 0 && (
            <span className="rounded border border-white/[0.07] px-2 py-0.5 text-[10px] text-[#94a3b8]">
              {savedProjects.length} / 20
            </span>
          )}
        </div>
        {activeWorkspaceId && <ProjectsPanel
          projects={savedProjects}
          onOpen={handleOpenProject}
          onProjectsChange={setSavedProjects}
          workspaceId={activeWorkspaceId}
        />}
      </div>

      <Generator
        key={generatorKey}
        onGenerationComplete={handleGenerationComplete}
        onImportComplete={handleImportComplete}
        onGenerationStart={handleGenerationStart}
        onGenerationEnd={() => setIsGenerating(false)}
        selectedTemplate={selectedTemplate}
        onTemplateChange={setSelectedTemplate}
        brandKit={brandKit}
        restoredContext={generatorContext}
        onContextChange={setGeneratorContext}
        onCreditCheck={handleCreditCheck}
        onCreditConsume={handleCreditConsume}
        onUpgradeRequest={() => setUpgradeModalOpen(true)}
        onBrandLearn={handleBrandLearn}
      />

      {!generatedDesign && !showEditor && !projectToOpen && (
        <div className="empty-canvas-surface flex flex-col items-center gap-5 rounded-xl border border-dashed border-white/[0.07] px-4 py-10 text-center sm:py-14" data-tour="manual-editing">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 shadow-[0_0_14px_rgba(99,102,241,0.20)]">
            <Pencil className="h-5 w-5 text-indigo-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Canvas is empty</p>
            <p className="mt-1 text-[12px] text-[#94a3b8]">Generate a design above, or start with a blank canvas.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              onClick={() => { setShowEditor(true); setProjectToOpen(null); }}
              className="flex min-h-11 items-center gap-2 rounded-lg btn-indigo-glow px-5 py-2.5 text-[13px] font-semibold text-white"
            >
              <Pencil className="h-3.5 w-3.5" />
              Open blank canvas
            </button>
            <button
              onClick={() => handleModeChange('calendar')}
              className="flex min-h-11 items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-5 py-2.5 text-[13px] font-medium text-[#8892a4] transition hover:bg-white/[0.06] hover:text-white"
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Plan a campaign
            </button>
          </div>
        </div>
      )}

      {(generatedDesign || showEditor || projectToOpen) && (
        <div ref={editorRef} className="surface-premium rounded-xl border border-white/[0.07] bg-[#111318] panel-surface p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-[13px] font-semibold text-white">
                {projectToOpen ? projectToOpen.name : 'Flyer Editor'}
              </h2>
              {projectToOpen?.generatorContext?.eventType && (
                <p className="mt-0.5 text-[12px] text-[#94a3b8]">{projectToOpen.generatorContext.eventType}</p>
              )}
            </div>
            <button
              onClick={() => { setGeneratedDesign(null); setShowEditor(false); setProjectToOpen(null); }}
              className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 text-[12px] font-medium text-[#8892a4] transition hover:bg-white/[0.06] hover:text-white"
            >
              New design
            </button>
          </div>
          <FlyerEditor
            initialData={generatedDesign ? {
              header:           generatedDesign.header,
              headline:         generatedDesign.headline,
              details:          generatedDesign.details,
              cta:              generatedDesign.cta,
              imagePrompt:      generatedDesign.imagePrompt,
              sourcePrompt:     generatedDesign.sourcePrompt,
              imageUrl:         generatedDesign.finalImageSrc || generatedDesign.imageUrl || generatedDesign.generatedImage,
              generatedImage:   generatedDesign.finalImageSrc || generatedDesign.generatedImage || generatedDesign.imageUrl,
              finalImageSrc:    generatedDesign.finalImageSrc || generatedDesign.imageUrl || generatedDesign.generatedImage,
              importedImageUrl: generatedDesign.importedImageUrl,
              supportImageUrl:  generatedDesign.supportImageUrl,
            } : undefined}
            loading={isGenerating}
            template={selectedTemplate}
            brandKit={brandKit}
            onBrandKitChange={setBrandKit}
            onTemplateChange={setSelectedTemplate}
            userEmail={profile?.email}
            generatorContext={generatorContext}
            projectToOpen={projectToOpen}
            onSaveProject={handleSaveProject}
            professionalProfiles={activeWorkspace?.professionalProfiles}
          />
        </div>
      )}
    </div>
  );

  // Render
  return (
    <div className="relative flex h-dvh max-w-full overflow-hidden dash-bg bg-[#0d0f14] text-white" data-tour="dashboard-shell">
      <WorkspaceSidebar
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        onSelect={handleSelectWorkspace}
        onCreateWorkspace={() => setWorkspaceModal({ open: true, ws: null })}
        onManageWorkspaces={() =>
          setWorkspaceModal({ open: true, ws: workspaces.find((w) => w.id === activeWorkspaceId) ?? null })
        }
        isExpanded={sidebarExpanded}
        onToggleExpand={() => setSidebarExpanded((v) => !v)}
        isMobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
        bottomSlot={profile ? <StudioSound placement="sidebar" sidebarExpanded={sidebarExpanded} /> : undefined}
      />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex min-h-14 flex-shrink-0 items-center gap-2 border-b border-white/[0.06] header-blur px-3 pr-16 sm:h-11 sm:min-h-0 sm:gap-3 sm:px-6">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#94a3b8] transition-colors hover:bg-white/[0.06] hover:text-white lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          {/* Breadcrumb */}
          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden text-[12px] sm:text-[13px]">
            {activeWorkspace && (
              <>
                <span className="flex-shrink-0 leading-none">{activeWorkspace.emoji}</span>
                <span className="truncate font-medium text-[#8892a4]">{activeWorkspace.name}</span>
                <span className="flex-shrink-0 text-[#7f8da3]">/</span>
              </>
            )}
            <span className="truncate text-[#94a3b8]">
              {mode === 'overview' ? 'Overview' : mode === 'studio' ? 'Design studio' : mode === 'templates' ? 'Templates' : 'Content calendar'}
            </span>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            {showWelcome && (
              <div className="hidden items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/[0.08] px-3 py-1 sm:flex">
                <div className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span className="text-[12px] font-medium text-emerald-300">
                  Welcome, {profile?.name?.split(' ')[0]}
                </span>
                <button
                  onClick={() => setShowWelcome(false)}
                  className="ml-0.5 text-emerald-300/40 transition-colors hover:text-emerald-300"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={openTour}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-[#94a3b8] transition-all hover:border-white/[0.11] hover:bg-white/[0.05] hover:text-white sm:h-7 sm:w-auto sm:gap-1.5 sm:px-3 sm:text-[12px]"
              aria-label={`${tourButtonLabel} Studio Walkthrough`}
              title={`${tourButtonLabel} Studio Walkthrough`}
            >
              <HelpCircle className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">{tourButtonLabel}</span>
            </button>
            <span className="hidden max-w-[220px] truncate text-[12px] text-[#94a3b8] xl:block">{profile?.email}</span>
            <button
              onClick={handleSignOut}
              className="flex h-11 w-11 items-center justify-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] text-[12px] font-medium text-[#5a6578] transition-all hover:border-white/[0.11] hover:bg-white/[0.05] hover:text-white sm:h-7 sm:w-auto sm:px-3"
            >
              <LogOut className="h-3 w-3" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        {/* Tab bar */}
        <div className="flex-shrink-0 border-b border-white/[0.06] tabbar-blur px-2 sm:px-6">
          <PageTabs mode={mode} onChange={handleModeChange} />
        </div>

        {/* Scrollable content */}
        <main className="min-w-0 flex-1 overflow-y-auto custom-scrollbar">
          <div className="mx-auto w-full max-w-[1160px] px-4 py-5 sm:px-6 sm:py-7">
            <section hidden={mode !== 'overview'} className={mode === 'overview' ? 'block' : 'hidden'}>
              {overviewContent}
            </section>
            {visitedModes.has('studio') && <section hidden={mode !== 'studio'} className={mode === 'studio' ? 'block' : 'hidden'}>
              {studioContent}
            </section>}
            {visitedModes.has('templates') && <section hidden={mode !== 'templates'} className={mode === 'templates' ? 'block' : 'hidden'}>
              <TemplateMarketplace onUseTemplate={handleUseTemplate} />
            </section>}
            {visitedModes.has('calendar') && <section hidden={mode !== 'calendar'} className={mode === 'calendar' ? 'block' : 'hidden'}>
              <ContentCalendar
                brandKit={brandKit}
                userEmail={profile?.email}
                onGenerateAsset={handleGenerateCalendarAsset}
              />
            </section>}
            {!visitedModes.has(mode) && <FeatureSkeleton />}
          </div>
        </main>
      </div>

      {workspaceModal.open && (
        <WorkspaceModal
          workspace={workspaceModal.ws}
          onSave={handleSaveWorkspace}
          onClose={() => setWorkspaceModal({ open: false })}
        />
      )}
      <OnboardingPrompt
        open={tourPromptOpen}
        dontShowAgain={tourDontShowAgain}
        onDontShowAgainChange={setTourDontShowAgain}
        onStart={openTour}
        onSkip={skipTourPrompt}
        onOpenVideo={() => setIntroVideoOpen(true)}
      />
      <StudioWalkthrough
        open={tourOpen}
        stepIndex={tourStepIndex}
        onStepChange={handleTourStepChange}
        onPause={pauseTour}
        onExit={exitTour}
        onFinish={finishTour}
        onOpenVideo={() => setIntroVideoOpen(true)}
      />
      <IntroVideoModal
        open={introVideoOpen}
        onClose={() => setIntroVideoOpen(false)}
      />
      <HelpAssistant />
      {showWizard && (
        <SetupWizard
          workspaceId={activeWorkspaceId}
          onClose={(applied) => {
            setShowWizard(false);
            if (applied) window.location.reload();
          }}
        />
      )}
      {creditState && (
        <UpgradeModal
          open={upgradeModalOpen}
          currentPlan={creditState.plan}
          onClose={() => setUpgradeModalOpen(false)}
        />
      )}
    </div>
  );
}
