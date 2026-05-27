'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard, Pencil, CalendarDays, FolderOpen, Palette,
  LogOut, Lock, Clock, Layers, Wand2, Users,
  Menu, X, ArrowUpRight, HelpCircle, CheckCircle2, Volume2, VolumeX, Video,
} from 'lucide-react';
import Generator from '@/components/Generator';
import FlyerEditor from '@/components/FlyerEditor';
import ProjectsPanel from '@/components/ProjectsPanel';
import ContentCalendar, { type CalendarItem } from '@/components/ContentCalendar';
import BrandKitManager from '@/components/BrandKitManager';
import WorkspaceSidebar from '@/components/WorkspaceSidebar';
import WorkspaceModal from '@/components/WorkspaceModal';
import type { FlyerTemplate } from '@/components/Generator';
import type { BrandKit, SavedProject } from '@/components/FlyerEditor';
import {
  getProfile, signOut as authSignOut, consumeWelcomeFlag, type UserProfile,
} from '@/lib/auth';
import { loadProjects, type GeneratorContext } from '@/lib/projects';
import {
  loadBrandKits, getActiveBrandKitId, toFlyerBrandKit, type SavedBrandKit,
} from '@/lib/brandKit';
import {
  loadWorkspaces, createWorkspace, updateWorkspace,
  getActiveWorkspaceId, setActiveWorkspaceId as persistActiveWsId,
  ensureDefaultWorkspace, type Workspace,
} from '@/lib/workspaces';

type WorkspaceMode = 'overview' | 'studio' | 'calendar';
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
    title: 'Design Studio',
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
    title: 'AI Assistant',
    body: 'Use the assistant to refine headlines, CTAs, style, palette, and composition before generating.',
    narration: 'The AI Assistant is your quiet creative partner. ... Use it to refine headlines, calls to action, layout direction, palette, and the overall feeling of the piece.',
    mobileNarration: 'The AI Assistant helps refine copy, style, palette, and composition.',
    target: '[data-tour="ai-assistant"]',
    mode: 'studio',
  },
  {
    title: 'Content Calendar',
    body: 'Plan a full campaign calendar and generate individual design assets from scheduled ideas.',
    narration: 'The Content Calendar gives your campaign a rhythm. ... Plan ideas over time, then turn scheduled moments into focused visual assets.',
    mobileNarration: 'The Content Calendar helps you plan campaign ideas over time.',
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
  const value = window.localStorage.getItem(getTourStorageKey(email));
  return value === 'skipped' || value === 'completed' ? value : 'not_started';
};

const writeTourStatus = (email: string, status: TourStatus) => {
  window.localStorage.setItem(getTourStorageKey(email), status);
};

// â”€â”€â”€ Stat card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

// â”€â”€â”€ Feature card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

// â”€â”€â”€ Page tabs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const NAV_TABS: { id: WorkspaceMode; label: string; icon: React.ElementType }[] = [
  { id: 'overview',  label: 'Overview',        icon: LayoutDashboard },
  { id: 'studio',    label: 'Design Studio',   icon: Pencil          },
  { id: 'calendar',  label: 'Content Calendar', icon: CalendarDays    },
];

function PageTabs({ mode, onChange }: { mode: WorkspaceMode; onChange: (m: WorkspaceMode) => void }) {
  return (
    <div className="flex items-end gap-0.5 overflow-x-auto">
      {NAV_TABS.map(({ id, label, icon: Icon }) => (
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
          {id === 'calendar' && (
            <span className="rounded ai-badge-live border border-indigo-500/[0.20] bg-indigo-500/[0.12] px-1 py-px text-[9px] font-bold uppercase tracking-wider text-indigo-400">
              AI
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

// â”€â”€â”€ Section label â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="section-dash text-[11px] font-semibold uppercase tracking-[0.13em] text-[#94a3b8]">
      {children}
    </p>
  );
}

// â”€â”€â”€ Main component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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
              Pause Tour
            </button>
            <button
              type="button"
              onClick={onExit}
              aria-label="Exit Studio Walkthrough"
              className="studio-tour-button studio-tour-button-soft"
            >
              Stop Tour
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
            <Wand2 className="h-6 w-6 text-cyan-100" />
          </div>
        </div>

        <div className="text-center">
          <span className="inline-flex rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-cyan-100">
            Studio Walkthrough
          </span>
          <h2 id="studio-onboarding-title" className="mx-auto mt-5 max-w-md text-[clamp(1.75rem,6vw,2.35rem)] font-semibold leading-tight text-white">
            Welcome to AutoDesign Studio
          </h2>
          <p id="studio-onboarding-description" className="mx-auto mt-3 max-w-[29rem] text-sm leading-6 text-slate-200 sm:text-[0.95rem]">
            Take a quick optional tour to learn the dashboard, AI tools, exports, brand kits, and content calendar.
          </p>
        </div>

        <div className="studio-onboarding-footer">
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={onStart}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-5 text-sm font-semibold text-white shadow-[0_16px_40px_rgba(56,189,248,0.20)] transition hover:scale-[1.01]"
            >
              Start Tour
            </button>
            <button
              type="button"
              onClick={onSkip}
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.05] px-5 text-sm font-semibold text-slate-200 transition hover:bg-white/[0.08] hover:text-white"
            >
              Skip for now
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-3 border-t border-white/[0.08] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={onOpenVideo}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/[0.10] bg-white/[0.04] px-4 text-sm font-semibold text-slate-200 transition hover:bg-white/[0.08] hover:text-white"
            >
              <Video className="h-4 w-4" />
              Watch quick intro
            </button>
            <label className="flex min-h-11 items-center justify-center gap-3 rounded-full px-2 text-sm font-medium text-slate-200 sm:justify-start">
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(event) => onDontShowAgainChange(event.currentTarget.checked)}
                className="h-4 w-4 rounded border-white/20 bg-slate-950 text-cyan-300 focus:ring-cyan-300"
              />
              Don&apos;t show again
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
  const [sidebarExpanded, setSidebarExpanded]           = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen]       = useState(false);
  const [tourPromptOpen, setTourPromptOpen]             = useState(false);
  const [tourStatus, setTourStatus]                     = useState<TourStatus>('not_started');
  const [tourDontShowAgain, setTourDontShowAgain]       = useState(false);
  const [introVideoOpen, setIntroVideoOpen]             = useState(false);
  const [tourOpen, setTourOpen]                         = useState(false);
  const [tourStepIndex, setTourStepIndex]               = useState(0);
  const [workspaceModal, setWorkspaceModal]             = useState<{ open: boolean; ws?: Workspace | null }>({ open: false });
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const p = getProfile();
    if (!p) { router.push('/auth/signin'); return; }
    setProfile(p);
    setShowWelcome(consumeWelcomeFlag());
    setSavedProjects(loadProjects<SavedProject>(p.email));
    const kits = loadBrandKits(p.email);
    setSavedBrandKits(kits);
    const activeKitId = getActiveBrandKitId(p.email);
    setActiveBrandKitIdState(activeKitId);
    if (activeKitId) {
      const kit = kits.find((k) => k.id === activeKitId);
      if (kit) setBrandKit(toFlyerBrandKit(kit));
    }
    let ws = loadWorkspaces(p.email);
    if (!ws.length) {
      const result = ensureDefaultWorkspace(p.email, p.name);
      ws = result.all;
    }
    setWorkspaces(ws);
    const activeWsId = getActiveWorkspaceId(p.email);
    setActiveWorkspaceIdState(activeWsId || ws[0]?.id || null);
    const status = readTourStatus(p.email);
    setTourStatus(status);
    if (status === 'not_started') setTourPromptOpen(true);
    setIsLoading(false);
  }, [router]);

  useEffect(() => () => { revokeBlobUrls(generatedDesign); }, [generatedDesign]);

  const handleBrandKitActivate = (kit: SavedBrandKit | null) => {
    if (kit) setBrandKit(toFlyerBrandKit(kit));
    setActiveBrandKitIdState(kit?.id ?? null);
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
    setMode('studio');
    setTimeout(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }, [generatedDesign]);

  const handleSaveProject = (project: SavedProject) => {
    setSavedProjects((prev) => [project, ...prev.filter((p) => p.id !== project.id)]);
  };

  const handleSignOut = () => { authSignOut(); router.push('/'); };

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
    setMode('studio');
    setTimeout(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }, [generatedDesign]);

  const handleSelectWorkspace = (id: string) => {
    setActiveWorkspaceIdState(id);
    if (profile) persistActiveWsId(profile.email, id);
  };

  const handleModeChange = (nextMode: WorkspaceMode) => {
    setMode(nextMode);
    setMobileSidebarOpen(false);
  };

  const handleTourStepChange = (index: number) => {
    const nextIndex = Math.max(0, Math.min(TOUR_STEPS.length - 1, index));
    const nextStep = TOUR_STEPS[nextIndex];
    setTourStepIndex(nextIndex);
    if (nextStep.mode) setMode(nextStep.mode);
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

  const handleSaveWorkspace = (data: Partial<Workspace>) => {
    if (!profile) return;
    if (workspaceModal.ws) {
      setWorkspaces(updateWorkspace(profile.email, workspaceModal.ws.id, data));
    } else {
      const { workspace: newWs, all } = createWorkspace(profile.email, data);
      setWorkspaces(all);
      handleSelectWorkspace(newWs.id);
    }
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
  const tourButtonLabel = tourStatus === 'not_started' ? 'Start Tour' : 'Replay Tour';

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0d0f14]">
        <div className="flex flex-col items-center gap-3">
          <div className="relative flex h-9 w-9 items-center justify-center">
            <div className="absolute h-9 w-9 rounded-full border-2 border-indigo-500/20 border-t-indigo-500 animate-spin" />
            <div className="h-2 w-2 rounded-full bg-indigo-500/50" />
          </div>
          <p className="text-[13px] text-[#94a3b8]">Loading your workspaceâ€¦</p>
        </div>
      </div>
    );
  }

  // â”€â”€ Overview tab â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const overviewContent = (
    <div className="space-y-6 sm:space-y-8" data-tour="overview-dashboard">
      {/* Intelligence command */}
      <div className="dashboard-hero-grid grid grid-cols-1 gap-3 lg:grid-cols-3">
        <section className="hero-command-card relative overflow-hidden rounded-2xl border p-5 sm:p-6 lg:col-span-2">
          <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl min-w-0">
              <div className="ai-status-pill mb-4 inline-flex items-center gap-2 rounded-full px-3 py-1">
                <span className="ai-pulse-dot" />
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-200/90">
                  AI creative engine online
                </span>
              </div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#66748b]">
                {activeWorkspaceName}
              </p>
              <h1 className="mt-2 max-w-2xl text-[clamp(1.55rem,7vw,2rem)] font-semibold leading-tight tracking-tight text-white sm:text-3xl">
                Creative intelligence command center
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#8c98ab]">
                Generate campaigns, protect brand systems, and move from prompt to polished asset with a calmer operating layer.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleModeChange('studio')}
              className="btn-command-glow inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold text-white"
            >
              <Wand2 className="h-4 w-4" />
              Open Studio
            </button>
          </div>
          <div className="hero-signal-row relative z-10 mt-6 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="mini-signal rounded-xl px-3 py-3">
              <span>Workspace focus</span>
              <strong>{activeWorkspace?.industry?.replace(/-/g, ' ') ?? 'creative ops'}</strong>
            </div>
            <div className="mini-signal rounded-xl px-3 py-3">
              <span>Brand system</span>
              <strong>{activeBrandKit ? 'active' : 'ready'}</strong>
            </div>
            <div className="mini-signal rounded-xl px-3 py-3">
              <span>Production state</span>
              <strong>{savedProjects.length ? 'in motion' : 'new slate'}</strong>
            </div>
          </div>
        </section>

        <aside className="intelligence-rail relative overflow-hidden rounded-2xl border p-5">
          <div className="relative z-10">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#66748b]">Assistant signal</p>
                <h2 className="mt-1 text-base font-semibold text-white">Next best action</h2>
              </div>
              <div className="ai-core-ring flex h-10 w-10 items-center justify-center rounded-xl">
                <Wand2 className="h-4 w-4 text-cyan-200" />
              </div>
            </div>
            <div className="space-y-3">
              <div className="signal-card rounded-xl p-3">
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-200/70">Suggested</span>
                <p className="mt-1 text-sm font-medium text-white">
                  {activeBrandKit ? `Create with ${activeBrandKit.businessName || 'active brand kit'}` : 'Set an active brand kit'}
                </p>
              </div>
              <div className="signal-card rounded-xl p-3">
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-violet-200/70">Recent context</span>
                <p className="mt-1 text-sm font-medium text-white">
                  {lastProject?.name ?? 'No saved creative context yet'}
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Stats */}
      <div>
        <SectionLabel>At a glance</SectionLabel>
        <div className="mt-3 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-4">
          <StatCard
            label="Projects"
            value={savedProjects.length}
            sub={savedProjects.length === 0 ? 'No designs yet' : `${savedProjects.length} design${savedProjects.length === 1 ? '' : 's'}`}
            icon={FolderOpen}
            accent
          />
          <StatCard
            label="Brand Kits"
            value={savedBrandKits.length}
            sub={activeBrandKit ? (activeBrandKit.businessName || 'Unnamed kit') : 'None active'}
            icon={Palette}
          />
          <StatCard
            label="Last edit"
            value={lastUpdated ?? 'â€”'}
            sub={lastProject?.name ?? 'No recent projects'}
            icon={Clock}
          />
          <StatCard
            label="Members"
            value={totalMembers || 'â€”'}
            sub={totalMembers ? `In ${activeWorkspace?.name ?? 'workspace'}` : 'Solo workspace'}
            icon={Users}
          />
        </div>
      </div>

      {/* Quick actions */}
      <div>
        <SectionLabel>Quick actions</SectionLabel>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FeatureCard
            title="Design Studio"
            description="Generate AI-powered flyers, posters, and social visuals from a prompt."
            icon={Wand2}
            iconBg="bg-indigo-500/15 text-indigo-400"
            onClick={() => handleModeChange('studio')}
            glowVariant="feature-indigo"
          />
          <FeatureCard
            title="Content Calendar"
            description="Plan a full campaign schedule with AI-generated content and copy."
            icon={CalendarDays}
            iconBg="bg-violet-500/15 text-violet-400"
            onClick={() => handleModeChange('calendar')}
            glowVariant="feature-violet"
          />
          <FeatureCard
            title="Batch Export"
            description="Export all designs across multiple formats and resolutions at once."
            icon={Layers}
            iconBg="bg-amber-500/15 text-amber-400"
            locked
          />
          <FeatureCard
            title="Team Access"
            description="Invite collaborators, assign roles, and manage workspace permissions."
            icon={Users}
            iconBg="bg-emerald-500/15 text-emerald-400"
            locked
          />
        </div>
      </div>

      {/* Brand identity */}
      {profile && (
        <div>
          <SectionLabel>Brand identity</SectionLabel>
          <div className="surface-premium mt-3 rounded-xl border border-white/[0.07] bg-[#111318] panel-surface" data-tour="brand-kits">
            <BrandKitManager
              brandKits={savedBrandKits}
              userEmail={profile.email}
              activeBrandKitId={activeBrandKitId}
              onBrandKitsChange={setSavedBrandKits}
              onActivate={handleBrandKitActivate}
            />
          </div>
        </div>
      )}

      {/* Recent projects */}
      {savedProjects.length > 0 && (
        <div>
          <div className="flex items-center justify-between">
            <SectionLabel>Recent projects</SectionLabel>
            <button
              onClick={() => handleModeChange('studio')}
              className="flex min-h-11 items-center gap-1 text-[11px] font-medium text-[#94a3b8] transition-colors hover:text-indigo-300 sm:min-h-0"
            >
              View all <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
          <div className="surface-premium mt-3 rounded-xl border border-white/[0.07] bg-[#111318] panel-surface p-4">
            <ProjectsPanel
              projects={savedProjects.slice(0, 4)}
              userEmail={profile?.email ?? ''}
              onOpen={handleOpenProject}
              onProjectsChange={setSavedProjects}
            />
          </div>
        </div>
      )}
    </div>
  );

  // â”€â”€ Studio tab â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const studioContent = (
    <div className="space-y-5">
      {profile && (
        <div className="surface-premium rounded-xl border border-white/[0.07] bg-[#111318] panel-surface" data-tour="brand-kits">
          <BrandKitManager
            brandKits={savedBrandKits}
            userEmail={profile.email}
            activeBrandKitId={activeBrandKitId}
            onBrandKitsChange={setSavedBrandKits}
            onActivate={handleBrandKitActivate}
          />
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
        <ProjectsPanel
          projects={savedProjects}
          userEmail={profile?.email ?? ''}
          onOpen={handleOpenProject}
          onProjectsChange={setSavedProjects}
        />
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

  // â”€â”€ Render â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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
      />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* â”€â”€ Top bar â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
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
              {mode === 'overview' ? 'Overview' : mode === 'studio' ? 'Design Studio' : 'Content Calendar'}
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

        {/* â”€â”€ Tab bar â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
        <div className="flex-shrink-0 border-b border-white/[0.06] tabbar-blur px-2 sm:px-6">
          <PageTabs mode={mode} onChange={handleModeChange} />
        </div>

        {/* â”€â”€ Scrollable content â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
        <main className="min-w-0 flex-1 overflow-y-auto custom-scrollbar">
          <div className="mx-auto w-full max-w-[1160px] px-3 py-5 sm:px-6 sm:py-7">
            {mode === 'overview' && overviewContent}
            {mode === 'studio'   && studioContent}
            {mode === 'calendar' && (
              <ContentCalendar
                brandKit={brandKit}
                userEmail={profile?.email}
                onGenerateAsset={handleGenerateCalendarAsset}
              />
            )}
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
    </div>
  );
}
