'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2, Users, Zap, CalendarDays, FolderOpen, Menu } from 'lucide-react';
import Generator from '@/components/Generator';
import FlyerEditor from '@/components/FlyerEditor';
import ProjectsPanel from '@/components/ProjectsPanel';
import ContentCalendar, { type CalendarItem } from '@/components/ContentCalendar';
import WorkspaceSidebar from '@/components/WorkspaceSidebar';
import WorkspaceModal from '@/components/WorkspaceModal';
import type { FlyerTemplate } from '@/components/Generator';
import type { BrandKit, SavedProject } from '@/components/FlyerEditor';
import { getProfile, signOut as authSignOut, consumeWelcomeFlag, type UserProfile } from '@/lib/auth';
import { loadProjects, type GeneratorContext } from '@/lib/projects';
import { loadBrandKits, getActiveBrandKitId, toFlyerBrandKit, type SavedBrandKit } from '@/lib/brandKit';
import BrandKitManager from '@/components/BrandKitManager';
import {
  type Workspace,
  loadWorkspaces, createWorkspace, updateWorkspace, deleteWorkspace,
  getActiveWorkspaceId, setActiveWorkspaceId as persistActiveWsId,
  ensureDefaultWorkspace,
} from '@/lib/workspaces';

type WorkspaceMode = 'overview' | 'studio' | 'calendar';

interface GeneratedDesign {
  header: string; headline: string; details: string; cta: string;
  imagePrompt: string; sourcePrompt?: string; imageUrl?: string;
  generatedImage?: string; finalImageSrc?: string;
  imageError?: string; importedImageUrl?: string; supportImageUrl?: string;
}

const revokeBlobUrls = (d: GeneratedDesign | null) => {
  if (!d) return;
  new Set([d.imageUrl, d.generatedImage, d.finalImageSrc, d.supportImageUrl]
    .filter((v): v is string => Boolean(v?.startsWith('blob:'))))
    .forEach((url) => URL.revokeObjectURL(url));
};

function fmtDate(iso: string): string {
  try {
    const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return days + 'd ago';
    return new Date(iso).toLocaleDateString('en', { month: 'short', day: 'numeric' });
  } catch { return ''; }
}

function ModeTab({ mode, cur, label, icon, onClick }: {
  mode: WorkspaceMode; cur: WorkspaceMode; label: string;
  icon: React.ReactNode; onClick: () => void;
}) {
  const active = mode === cur;
  return (
    <button onClick={onClick}
      className={'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ' + (
        active ? 'bg-white/12 text-white ring-1 ring-white/20' : 'text-white/40 hover:text-white hover:bg-white/6'
      )}>
      {icon}{label}
    </button>
  );
}

function WorkspaceOverview({
  workspace, savedProjects, savedBrandKits, activeBrandKitId,
  onGoToStudio, onGoToCalendar, onOpenProject, onEditWorkspace, onDeleteWorkspace,
}: {
  workspace: Workspace; savedProjects: SavedProject[];
  savedBrandKits: SavedBrandKit[]; activeBrandKitId: string | null;
  onGoToStudio: () => void; onGoToCalendar: () => void;
  onOpenProject: (p: SavedProject) => void;
  onEditWorkspace: () => void; onDeleteWorkspace: () => void;
}) {
  const [showDel, setShowDel] = useState(false);
  const activeKit = savedBrandKits.find((k) => k.id === activeBrandKitId);

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="rounded-2xl border p-6"
        style={{ borderColor: workspace.color + '35', backgroundColor: workspace.color + '0d' }}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl border-2 flex items-center justify-center text-3xl flex-shrink-0"
              style={{ backgroundColor: workspace.color + '20', borderColor: workspace.color + '50' }}>
              {workspace.logoUrl ? (
                <img src={workspace.logoUrl} alt="" className="w-full h-full rounded-2xl object-cover" />
              ) : workspace.emoji}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-white">{workspace.name}</h1>
                {workspace.isDefault && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/40 font-medium uppercase tracking-wider">Personal</span>
                )}
              </div>
              {workspace.description && <p className="text-white/50 text-sm mt-0.5">{workspace.description}</p>}
              {workspace.industry && workspace.industry !== 'general' && (
                <span className="mt-1.5 inline-block text-xs px-2 py-0.5 rounded-full bg-white/8 text-white/40 capitalize">
                  {workspace.industry.replace(/-/g, ' ')}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button onClick={onEditWorkspace} title="Edit"
              className="p-2 rounded-lg text-white/30 hover:text-white hover:bg-white/8 transition-all">
              <Pencil className="w-4 h-4" />
            </button>
            {!workspace.isDefault && (
              <button onClick={() => setShowDel(true)} title="Delete"
                className="p-2 rounded-lg text-white/30 hover:text-red-400 hover:bg-red-500/10 transition-all">
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
        {showDel && (
          <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20">
            <p className="text-sm text-red-300 mb-3">Delete <strong>{workspace.name}</strong>? Projects and brand kits stay in storage.</p>
            <div className="flex gap-2">
              <button onClick={onDeleteWorkspace} className="px-3 py-1.5 text-xs font-semibold text-white bg-red-500 rounded-lg hover:bg-red-600">Delete</button>
              <button onClick={() => setShowDel(false)} className="px-3 py-1.5 text-xs text-white/50 hover:text-white rounded-lg hover:bg-white/8">Cancel</button>
            </div>
          </div>
        )}
        <div className="grid grid-cols-3 gap-3 mt-5">
          {([
            { label: 'Projects', value: savedProjects.length, icon: <FolderOpen className="w-4 h-4" /> },
            { label: 'Brand Kits', value: savedBrandKits.length, icon: <Zap className="w-4 h-4" /> },
            { label: 'Team', value: workspace.members.length || '-', icon: <Users className="w-4 h-4" /> },
          ] as const).map(({ label, value, icon }) => (
            <div key={label} className="bg-black/20 rounded-xl p-3 text-center">
              <div className="flex justify-center text-white/30 mb-1.5">{icon}</div>
              <div className="text-xl font-bold text-white">{value}</div>
              <div className="text-xs text-white/30 mt-0.5">{label}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {[
          { label: 'Design Studio', desc: 'Generate and edit flyers', icon: <Zap className="w-5 h-5 text-cyan-400" />, cls: 'from-cyan-500/20 to-blue-500/20 border-cyan-500/30', hover: 'hover:border-cyan-500/30 hover:text-cyan-300', onClick: onGoToStudio },
          { label: 'Content Calendar', desc: 'Plan your campaign', icon: <CalendarDays className="w-5 h-5 text-violet-400" />, cls: 'from-violet-500/20 to-purple-500/20 border-violet-500/30', hover: 'hover:border-violet-500/30 hover:text-violet-300', onClick: onGoToCalendar },
        ].map((btn) => (
          <button key={btn.label} onClick={btn.onClick}
            className={'flex items-center gap-3 p-4 rounded-2xl border border-white/10 bg-white/[0.03] hover:bg-white/6 transition-all text-left group ' + btn.hover}>
            <div className={'w-10 h-10 rounded-xl bg-gradient-to-br border flex items-center justify-center flex-shrink-0 ' + btn.cls}>
              {btn.icon}
            </div>
            <div>
              <p className="text-sm font-semibold text-white transition-colors">{btn.label}</p>
              <p className="text-xs text-white/40 mt-0.5">{btn.desc}</p>
            </div>
          </button>
        ))}
      </div>

      {savedProjects.length > 0 && (
        <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Recent Projects</h3>
            <button onClick={onGoToStudio} className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors">View all</button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {savedProjects.slice(0, 4).map((p) => (
              <button key={p.id} onClick={() => onOpenProject(p)}
                className="text-left p-3 rounded-xl bg-white/5 border border-white/8 hover:bg-white/10 hover:border-white/15 transition-all group">
                <p className="text-sm font-medium text-white truncate group-hover:text-cyan-300 transition-colors">{p.name}</p>
                <p className="text-xs text-white/30 mt-1">{fmtDate(p.updatedAt)}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {activeKit && (
        <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Active Brand</h3>
          <div className="flex items-center gap-3">
            <div className="flex gap-1.5">
              {[activeKit.primaryColor, activeKit.secondaryColor, activeKit.accentColor].map((c, i) => (
                <div key={i} className="w-6 h-6 rounded-full border border-white/20" style={{ backgroundColor: c }} />
              ))}
            </div>
            <div>
              <p className="text-sm font-medium text-white">{activeKit.businessName || 'Unnamed Brand'}</p>
              {activeKit.tagline && <p className="text-xs text-white/40">{activeKit.tagline}</p>}
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-white/40" />Team
          </h3>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/25 text-violet-300 font-semibold uppercase tracking-wider">Coming Soon</span>
        </div>
        <p className="text-xs text-white/30 mt-2">Invite teammates, assign roles (Owner, Editor, Viewer, Client), and collaborate in real-time.</p>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const router = useRouter();
  const [workspaces, setWorkspaces]               = useState<Workspace[]>([]);
  const [activeWsId, setActiveWsId]               = useState<string | null>(null);
  const [sidebarExpanded, setSidebarExpanded]     = useState(true);
  const [mobileSidebar, setMobileSidebar]         = useState(false);
  const [workspaceMode, setWorkspaceMode]         = useState<WorkspaceMode>('overview');
  const [showWsModal, setShowWsModal]             = useState(false);
  const [editingWs, setEditingWs]                 = useState<Workspace | null>(null);
  const [generatedDesign, setGeneratedDesign]     = useState<GeneratedDesign | null>(null);
  const [showEditor, setShowEditor]               = useState(false);
  const [profile, setProfile]                     = useState<UserProfile | null>(null);
  const [showWelcome, setShowWelcome]             = useState(false);
  const [isLoading, setIsLoading]                 = useState(true);
  const [isGenerating, setIsGenerating]           = useState(false);
  const [selectedTemplate, setSelectedTemplate]   = useState<FlyerTemplate>('default');
  const [brandKit, setBrandKit]                   = useState<BrandKit>({
    businessName: '', primaryColor: '#0891b2', secondaryColor: '#06b6d4',
    accentColor: '#00d9ff', fontStyle: 'modern', logoUrl: '',
  });
  const [savedProjects, setSavedProjects]         = useState<SavedProject[]>([]);
  const [projectToOpen, setProjectToOpen]         = useState<SavedProject | null>(null);
  const [savedBrandKits, setSavedBrandKits]       = useState<SavedBrandKit[]>([]);
  const [activeBrandKitId, setActiveBrandKitId]   = useState<string | null>(null);
  const [generatorContext, setGeneratorContext]   = useState<GeneratorContext | undefined>();
  const [generatorKey, setGeneratorKey]           = useState(0);
  const editorRef = useRef<HTMLDivElement>(null);

  const activeWorkspace = workspaces.find((ws) => ws.id === activeWsId) ?? null;
  const wsStorageId = activeWorkspace?.isDefault ? undefined : activeWorkspace?.id;

  const reloadWsData = useCallback((email: string, ws: Workspace) => {
    const sid = ws.isDefault ? undefined : ws.id;
    const projs = loadProjects<SavedProject>(email, sid);
    setSavedProjects(projs);
    const kits = loadBrandKits(email, sid);
    setSavedBrandKits(kits);
    const aid = getActiveBrandKitId(email, sid);
    setActiveBrandKitId(aid);
    if (aid) { const k = kits.find((x) => x.id === aid); if (k) setBrandKit(toFlyerBrandKit(k)); }
  }, []);

  useEffect(() => {
    const p = getProfile();
    if (!p) { router.push('/auth/signin'); return; }
    setProfile(p);
    setShowWelcome(consumeWelcomeFlag());
    const { workspace, all } = ensureDefaultWorkspace(p.email, p.name);
    setWorkspaces(all);
    const savedId = getActiveWorkspaceId(p.email);
    const chosenId = savedId && all.find((w) => w.id === savedId) ? savedId : workspace.id;
    setActiveWsId(chosenId);
    const chosen = all.find((w) => w.id === chosenId) ?? workspace;
    reloadWsData(p.email, chosen);
    setIsLoading(false);
  }, [router, reloadWsData]);

  const prevActiveWsId = useRef<string | null>(null);
  useEffect(() => {
    if (activeWsId === prevActiveWsId.current) return;
    prevActiveWsId.current = activeWsId;
    if (!profile || !activeWorkspace) return;
    reloadWsData(profile.email, activeWorkspace);
    setWorkspaceMode('overview');
    setShowEditor(false); setProjectToOpen(null); revokeBlobUrls(generatedDesign); setGeneratedDesign(null);
  }, [activeWsId, profile, activeWorkspace, reloadWsData]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { revokeBlobUrls(generatedDesign); }, [generatedDesign]);

  const handleBrandKitActivate = (kit: SavedBrandKit | null) => {
    if (kit) setBrandKit(toFlyerBrandKit(kit));
    setActiveBrandKitId(kit?.id ?? null);
  };
  const handleGenerationComplete = (design: GeneratedDesign) => {
    setGeneratedDesign(design); setIsGenerating(false); setShowEditor(true); setProjectToOpen(null);
  };
  const handleImportComplete = (design: GeneratedDesign) => {
    setGeneratedDesign(design); setIsGenerating(false); setShowEditor(true); setProjectToOpen(null);
  };
  const handleGenerationStart = () => {
    revokeBlobUrls(generatedDesign); setGeneratedDesign(null); setShowEditor(false); setIsGenerating(true);
  };
  const handleGenerationEnd = () => setIsGenerating(false);
  const handleOpenProject = (project: SavedProject) => {
    revokeBlobUrls(generatedDesign); setGeneratedDesign(null);
    setProjectToOpen(project); setShowEditor(true); setWorkspaceMode('studio');
    if (project.generatorContext) { setGeneratorContext(project.generatorContext); setGeneratorKey((k) => k + 1); }
    setTimeout(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  const handleSaveProject = (project: SavedProject) => {
    setSavedProjects((prev) => [project, ...prev.filter((p) => p.id !== project.id)]);
  };
  const handleSignOut = () => { authSignOut(); router.push('/'); };
  const handleCalendarAsset = useCallback((item: CalendarItem) => {
    revokeBlobUrls(generatedDesign);
    setGeneratedDesign({
      header: item.headline, headline: item.headline, details: item.caption, cta: item.cta,
      imagePrompt: item.imagePrompt || item.visualTheme || item.headline,
      sourcePrompt: item.caption + '\n\n' + item.hashtags.join(' '),
    });
    setGeneratorContext({ eventType: item.contentType, mood: item.visualTheme, prompt: item.caption, targetAudience: '' });
    setShowEditor(true); setProjectToOpen(null); setWorkspaceMode('studio');
    setTimeout(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }, [generatedDesign]);

  const handleSelectWorkspace = (id: string) => {
    if (!profile) return;
    setActiveWsId(id); persistActiveWsId(profile.email, id);
  };
  const handleWsSave = (data: Partial<Workspace>) => {
    if (!profile) return;
    if (editingWs) {
      setWorkspaces(updateWorkspace(profile.email, editingWs.id, data));
    } else {
      const { all } = createWorkspace(profile.email, data);
      setWorkspaces(all);
    }
    setShowWsModal(false); setEditingWs(null);
  };
  const handleWsDelete = (ws: Workspace) => {
    if (!profile) return;
    const updated = deleteWorkspace(profile.email, ws.id);
    setWorkspaces(updated);
    if (activeWsId === ws.id) {
      const fb = updated[0];
      if (fb) { setActiveWsId(fb.id); persistActiveWsId(profile.email, fb.id); }
    }
  };

  if (isLoading) return (
    <div className="h-screen flex items-center justify-center bg-slate-950 text-slate-100">
      <div className="rounded-3xl border border-white/10 bg-white/10 px-10 py-8 text-center backdrop-blur-3xl">Loading your studio...</div>
    </div>
  );

  return (
    <div className="h-screen flex overflow-hidden bg-slate-950 text-slate-100">

      <WorkspaceSidebar
        workspaces={workspaces}
        activeWorkspaceId={activeWsId}
        onSelect={handleSelectWorkspace}
        onCreateWorkspace={() => { setEditingWs(null); setShowWsModal(true); }}
        onManageWorkspaces={() => { setEditingWs(null); setShowWsModal(true); }}
        isExpanded={sidebarExpanded}
        onToggleExpand={() => setSidebarExpanded((v) => !v)}
        isMobileOpen={mobileSidebar}
        onMobileClose={() => setMobileSidebar(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="flex-shrink-0 border-b border-white/10 bg-slate-950/70 backdrop-blur-3xl shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
          <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
            <button onClick={() => setMobileSidebar(true)} className="lg:hidden p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/8 transition-colors">
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-xs uppercase tracking-[0.2em] text-cyan-300/70">AutoDesign Studio</p>
              <h1 className="text-lg sm:text-xl font-semibold text-white truncate">
                {activeWorkspace?.name ?? 'Creative Workspace'}
              </h1>
            </div>
            <div className="flex items-center gap-3 flex-shrink-0">
              <div className="hidden sm:flex flex-col items-end">
                <span className="text-sm font-medium text-white">{profile?.name}</span>
                <span className="text-xs text-slate-400">{profile?.email}</span>
              </div>
              <button onClick={handleSignOut}
                className="min-h-9 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-4 py-2 text-sm font-semibold text-white hover:scale-[1.01] transition-transform">
                Sign Out
              </button>
            </div>
          </div>

          {/* Mode tabs */}
          {activeWorkspace && (
            <div className="flex items-center gap-1 px-4 pb-3 sm:px-5">
              <ModeTab mode="overview" cur={workspaceMode} label="Overview" onClick={() => setWorkspaceMode('overview')}
                icon={<svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z" /></svg>}
              />
              <ModeTab mode="studio" cur={workspaceMode} label="Design Studio" onClick={() => setWorkspaceMode('studio')}
                icon={<svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Z" /></svg>}
              />
              <ModeTab mode="calendar" cur={workspaceMode} label="Content Calendar" onClick={() => setWorkspaceMode('calendar')}
                icon={<CalendarDays className="w-3.5 h-3.5" />}
              />
              <span className="ml-1 rounded-full bg-violet-400/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-violet-300 border border-violet-400/20">AI</span>
            </div>
          )}
        </header>

        {/* Main scrollable area */}
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1400px] px-3 py-4 sm:px-5 lg:px-6">

            {showWelcome && (
              <div className="flex items-start justify-between gap-4 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 px-5 py-4 mb-5">
                <div>
                  <p className="text-sm font-semibold text-emerald-300">Welcome, {profile?.name?.split(' ')[0]}!</p>
                  <p className="mt-0.5 text-xs text-slate-400">Your workspace is ready. Start by generating a design or planning a campaign.</p>
                </div>
                <button onClick={() => setShowWelcome(false)} className="shrink-0 text-slate-400 hover:text-slate-200 transition-colors">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            )}

            {/* Overview mode */}
            {workspaceMode === 'overview' && activeWorkspace && (
              <WorkspaceOverview
                workspace={activeWorkspace}
                savedProjects={savedProjects}
                savedBrandKits={savedBrandKits}
                activeBrandKitId={activeBrandKitId}
                onGoToStudio={() => setWorkspaceMode('studio')}
                onGoToCalendar={() => setWorkspaceMode('calendar')}
                onOpenProject={(p) => { handleOpenProject(p); }}
                onEditWorkspace={() => { setEditingWs(activeWorkspace); setShowWsModal(true); }}
                onDeleteWorkspace={() => handleWsDelete(activeWorkspace)}
              />
            )}

            {/* Studio mode */}
            {workspaceMode === 'studio' && (
              <div className="space-y-5">
                {profile && (
                  <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-5 shadow-[0_20px_55px_rgba(15,23,42,0.28)] backdrop-blur-3xl">
                    <BrandKitManager
                      brandKits={savedBrandKits}
                      userEmail={profile.email}
                      activeBrandKitId={activeBrandKitId}
                      onBrandKitsChange={setSavedBrandKits}
                      onActivate={handleBrandKitActivate}
                      workspaceId={wsStorageId}
                    />
                  </div>
                )}

                <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-5 shadow-[0_20px_55px_rgba(15,23,42,0.28)] backdrop-blur-3xl">
                  <div className="mb-4 flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-semibold text-white">My Projects</h2>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {savedProjects.length === 0 ? 'No saved projects yet' : savedProjects.length + ' project' + (savedProjects.length === 1 ? '' : 's')}
                      </p>
                    </div>
                  </div>
                  <ProjectsPanel
                    projects={savedProjects}
                    userEmail={profile?.email ?? ''}
                    onOpen={handleOpenProject}
                    onProjectsChange={setSavedProjects}
                    workspaceId={wsStorageId}
                  />
                </div>

                <Generator
                  key={generatorKey}
                  onGenerationComplete={handleGenerationComplete}
                  onImportComplete={handleImportComplete}
                  onGenerationStart={handleGenerationStart}
                  onGenerationEnd={handleGenerationEnd}
                  selectedTemplate={selectedTemplate}
                  onTemplateChange={setSelectedTemplate}
                  brandKit={brandKit}
                  restoredContext={generatorContext}
                  onContextChange={setGeneratorContext}
                />

                {!generatedDesign && !showEditor && !projectToOpen && (
                  <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-8 text-center backdrop-blur-3xl">
                    <p className="text-xl font-semibold text-white">Ready to design?</p>
                    <button onClick={() => setShowEditor(true)}
                      className="mt-6 inline-flex rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-8 py-3 text-base font-semibold text-white shadow-[0_18px_50px_rgba(56,189,248,0.24)] transition hover:scale-[1.01]">
                      Start Designing
                    </button>
                  </div>
                )}

                {(generatedDesign || showEditor || projectToOpen) && (
                  <div ref={editorRef} className="animate-fade-in rounded-2xl border border-white/10 bg-slate-950/70 p-4 backdrop-blur-3xl">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-xl font-semibold text-white">{projectToOpen ? projectToOpen.name : 'Flyer Editor'}</h2>
                      <button onClick={() => { setGeneratedDesign(null); setShowEditor(false); setProjectToOpen(null); }}
                        className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/15 transition-colors">
                        New Design
                      </button>
                    </div>
                    <FlyerEditor
                      initialData={generatedDesign ? {
                        header: generatedDesign.header, headline: generatedDesign.headline,
                        details: generatedDesign.details, cta: generatedDesign.cta,
                        imagePrompt: generatedDesign.imagePrompt, sourcePrompt: generatedDesign.sourcePrompt,
                        imageUrl: generatedDesign.finalImageSrc || generatedDesign.imageUrl || generatedDesign.generatedImage,
                        generatedImage: generatedDesign.finalImageSrc || generatedDesign.generatedImage || generatedDesign.imageUrl,
                        finalImageSrc: generatedDesign.finalImageSrc || generatedDesign.imageUrl || generatedDesign.generatedImage,
                        importedImageUrl: generatedDesign.importedImageUrl,
                        supportImageUrl: generatedDesign.supportImageUrl,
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
                      workspaceId={wsStorageId}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Calendar mode */}
            {workspaceMode === 'calendar' && (
              <ContentCalendar
                brandKit={brandKit}
                userEmail={profile?.email}
                onGenerateAsset={handleCalendarAsset}
              />
            )}

          </div>
        </main>
      </div>

      {showWsModal && (
        <WorkspaceModal
          workspace={editingWs}
          onSave={handleWsSave}
          onClose={() => { setShowWsModal(false); setEditingWs(null); }}
        />
      )}
    </div>
  );
}
