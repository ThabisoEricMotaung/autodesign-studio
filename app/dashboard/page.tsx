'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard, Pencil, CalendarDays, FolderOpen, Palette,
  LogOut, Lock, Clock, Layers, Wand2, Users,
  Menu, X, ArrowUpRight,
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

// â”€â”€â”€ Stat card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function StatCard({
  label, value, sub, icon: Icon, accent = false,
}: {
  label: string; value: string | number; sub?: string;
  icon: React.ElementType; accent?: boolean;
}) {
  return (
    <div className={`depth-card flex flex-col gap-3 rounded-xl border px-5 py-4 transition-all duration-200 ${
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
        <p className={`text-2xl font-bold tracking-tight ${accent ? 'text-indigo-300' : 'text-white'}`}>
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
      className={`feature-card group relative flex flex-col gap-4 overflow-hidden rounded-xl border border-white/[0.07] bg-[#111318] p-5 text-left transition-all focus-visible:outline-none ${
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
          className={`relative flex flex-shrink-0 items-center gap-2 px-4 pb-3 pt-2 text-[13px] font-medium transition-colors ${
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
    <div className="space-y-8">
      {/* Intelligence command */}
      <div className="dashboard-hero-grid grid grid-cols-1 gap-3 lg:grid-cols-3">
        <section className="hero-command-card relative overflow-hidden rounded-2xl border p-5 sm:p-6 lg:col-span-2">
          <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <div className="ai-status-pill mb-4 inline-flex items-center gap-2 rounded-full px-3 py-1">
                <span className="ai-pulse-dot" />
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-200/90">
                  AI creative engine online
                </span>
              </div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#66748b]">
                {activeWorkspaceName}
              </p>
              <h1 className="mt-2 max-w-2xl text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Creative intelligence command center
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#8c98ab]">
                Generate campaigns, protect brand systems, and move from prompt to polished asset with a calmer operating layer.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMode('studio')}
              className="btn-command-glow inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold text-white"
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
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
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
            onClick={() => setMode('studio')}
            glowVariant="feature-indigo"
          />
          <FeatureCard
            title="Content Calendar"
            description="Plan a full campaign schedule with AI-generated content and copy."
            icon={CalendarDays}
            iconBg="bg-violet-500/15 text-violet-400"
            onClick={() => setMode('calendar')}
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
          <div className="surface-premium mt-3 rounded-xl border border-white/[0.07] bg-[#111318] panel-surface">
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
              onClick={() => setMode('studio')}
              className="flex items-center gap-1 text-[11px] font-medium text-[#94a3b8] transition-colors hover:text-indigo-300"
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
        <div className="surface-premium rounded-xl border border-white/[0.07] bg-[#111318] panel-surface">
          <BrandKitManager
            brandKits={savedBrandKits}
            userEmail={profile.email}
            activeBrandKitId={activeBrandKitId}
            onBrandKitsChange={setSavedBrandKits}
            onActivate={handleBrandKitActivate}
          />
        </div>
      )}

      <div className="surface-premium rounded-xl border border-white/[0.07] bg-[#111318] panel-surface p-5">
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
        <div className="empty-canvas-surface flex flex-col items-center gap-5 rounded-xl border border-dashed border-white/[0.07] py-14 text-center">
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
              className="flex items-center gap-2 rounded-lg btn-indigo-glow px-5 py-2.5 text-[13px] font-semibold text-white"
            >
              <Pencil className="h-3.5 w-3.5" />
              Open blank canvas
            </button>
            <button
              onClick={() => setMode('calendar')}
              className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-5 py-2.5 text-[13px] font-medium text-[#8892a4] transition hover:bg-white/[0.06] hover:text-white"
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Plan a campaign
            </button>
          </div>
        </div>
      )}

      {(generatedDesign || showEditor || projectToOpen) && (
        <div ref={editorRef} className="surface-premium rounded-xl border border-white/[0.07] bg-[#111318] panel-surface p-5">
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
          />
        </div>
      )}
    </div>
  );

  // â”€â”€ Render â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  return (
    <div className="relative flex h-screen overflow-hidden dash-bg bg-[#0d0f14] text-white">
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
        <header className="flex h-11 flex-shrink-0 items-center gap-3 border-b border-white/[0.06] header-blur px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#94a3b8] transition-colors hover:bg-white/[0.06] hover:text-white lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          {/* Breadcrumb */}
          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden text-[13px]">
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
            <span className="hidden text-[12px] text-[#94a3b8] sm:block">{profile?.email}</span>
            <button
              onClick={handleSignOut}
              className="flex h-7 items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 text-[12px] font-medium text-[#5a6578] transition-all hover:border-white/[0.11] hover:bg-white/[0.05] hover:text-white"
            >
              <LogOut className="h-3 w-3" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        {/* â”€â”€ Tab bar â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
        <div className="flex-shrink-0 border-b border-white/[0.06] tabbar-blur px-4 sm:px-6">
          <PageTabs mode={mode} onChange={setMode} />
        </div>

        {/* â”€â”€ Scrollable content â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
        <main className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="mx-auto max-w-[1160px] px-4 py-7 sm:px-6">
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
    </div>
  );
}
