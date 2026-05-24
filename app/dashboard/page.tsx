'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Generator from '@/components/Generator';
import FlyerEditor from '@/components/FlyerEditor';
import ProjectsPanel from '@/components/ProjectsPanel';
import type { FlyerTemplate } from '@/components/Generator';
import type { BrandKit, SavedProject } from '@/components/FlyerEditor';
import {
  getProfile,
  signOut as authSignOut,
  consumeWelcomeFlag,
  type UserProfile,
} from '@/lib/auth';
import { loadProjects, type GeneratorContext } from '@/lib/projects';
import {
  loadBrandKits,
  getActiveBrandKitId,
  toFlyerBrandKit,
  type SavedBrandKit,
} from '@/lib/brandKit';
import BrandKitManager from '@/components/BrandKitManager';

interface GeneratedDesign {
  header: string;
  headline: string;
  details: string;
  cta: string;
  imagePrompt: string;
  sourcePrompt?: string;
  imageUrl?: string;
  generatedImage?: string;
  finalImageSrc?: string;
  imageError?: string;
  importedImageUrl?: string;
  supportImageUrl?: string;
}

const revokeBlobUrls = (design: GeneratedDesign | null) => {
  if (!design) return;
  const urls = new Set([
    design.imageUrl,
    design.generatedImage,
    design.finalImageSrc,
    design.supportImageUrl,
  ].filter((value): value is string => Boolean(value?.startsWith('blob:'))));
  urls.forEach((url) => URL.revokeObjectURL(url));
};

export default function Dashboard() {
  const router = useRouter();
  const [generatedDesign, setGeneratedDesign]   = useState<GeneratedDesign | null>(null);
  const [showEditor, setShowEditor]             = useState(false);
  const [profile, setProfile]                   = useState<UserProfile | null>(null);
  const [showWelcome, setShowWelcome]           = useState(false);
  const [isLoading, setIsLoading]               = useState(true);
  const [isGenerating, setIsGenerating]         = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<FlyerTemplate>('default');
  const [brandKit, setBrandKit]                 = useState<BrandKit>({
    businessName: '',
    primaryColor: '#0891b2',
    secondaryColor: '#06b6d4',
    accentColor: '#00d9ff',
    fontStyle: 'modern',
    logoUrl: '',
  });

  // Projects workspace state
  const [savedProjects, setSavedProjects]         = useState<SavedProject[]>([]);
  const [projectToOpen, setProjectToOpen]         = useState<SavedProject | null>(null);
  const [savedBrandKits, setSavedBrandKits]         = useState<SavedBrandKit[]>([]);
  const [activeBrandKitId, setActiveBrandKitIdState] = useState<string | null>(null);
  const [generatorContext, setGeneratorContext]   = useState<GeneratorContext | undefined>();
  const [generatorKey, setGeneratorKey]           = useState(0); // remount Generator when restoring context
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const p = getProfile();
    if (!p) {
      router.push('/auth/signin');
      return;
    }
    setProfile(p);
    setShowWelcome(consumeWelcomeFlag());
    setSavedProjects(loadProjects<SavedProject>(p.email));
    const kits = loadBrandKits(p.email);
    setSavedBrandKits(kits);
    const activeId = getActiveBrandKitId(p.email);
    setActiveBrandKitIdState(activeId);
    if (activeId) {
      const kit = kits.find((k) => k.id === activeId);
      if (kit) setBrandKit(toFlyerBrandKit(kit));
    }
    setIsLoading(false);
  }, [router]);

  useEffect(() => () => { revokeBlobUrls(generatedDesign); }, [generatedDesign]);

  const handleBrandKitActivate = (kit: SavedBrandKit | null) => {
    if (kit) setBrandKit(toFlyerBrandKit(kit));
    setActiveBrandKitIdState(kit?.id ?? null);
  };

  const handleGenerationComplete = (design: GeneratedDesign) => {
    setGeneratedDesign(design);
    setIsGenerating(false);
    setShowEditor(true);
    setProjectToOpen(null);
  };

  const handleImportComplete = (design: GeneratedDesign) => {
    setGeneratedDesign(design);
    setIsGenerating(false);
    setShowEditor(true);
    setProjectToOpen(null);
  };

  const handleGenerationStart = () => {
    revokeBlobUrls(generatedDesign);
    setGeneratedDesign(null);
    setShowEditor(false);
    setIsGenerating(true);
  };

  const handleGenerationEnd = () => setIsGenerating(false);

  const handleOpenProject = (project: SavedProject) => {
    revokeBlobUrls(generatedDesign);
    setGeneratedDesign(null);
    setProjectToOpen(project);
    setShowEditor(true);
    // Restore generator context if the project has one
    if (project.generatorContext) {
      setGeneratorContext(project.generatorContext);
      setGeneratorKey((k) => k + 1); // remount Generator to apply restoredContext
    }
    // Scroll to editor
    setTimeout(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  const handleSaveProject = (project: SavedProject) => {
    setSavedProjects((prev) => {
      const without = prev.filter((p) => p.id !== project.id);
      return [project, ...without];
    });
  };

  const handleSignOut = () => {
    authSignOut();
    router.push('/');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100">
        <div className="rounded-3xl border border-white/10 bg-white/10 px-10 py-8 text-center shadow-[0_30px_80px_rgba(15,23,42,0.35)] backdrop-blur-3xl">
          Loading your studio...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-white/10 bg-slate-950/70 shadow-[0_10px_40px_rgba(0,0,0,0.3)] backdrop-blur-3xl">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-4 pr-16 sm:px-5 sm:pr-20 lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:pr-44">
          <div className="min-w-0">
            <p className="text-sm uppercase tracking-[0.25em] text-cyan-300/80">AutoDesign Studio</p>
            <h1 className="mt-1 text-2xl font-semibold text-white sm:text-3xl">
              Premium AI Creative Workspace
            </h1>
          </div>
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end lg:flex-nowrap">
            <div className="flex min-w-0 flex-col items-end">
              <span className="text-sm font-medium text-white">{profile?.name}</span>
              <span className="text-xs text-slate-400">{profile?.email}</span>
            </div>
            <button
              onClick={handleSignOut}
              className="min-h-11 shrink-0 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_20px_50px_rgba(56,189,248,0.2)] transition hover:scale-[1.01]"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-3 py-4 sm:px-4 lg:px-5">
        <div className="space-y-5">

          {/* ── Welcome banner ───────────────────────────────── */}
          {showWelcome && (
            <div className="flex items-start justify-between gap-4 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 px-5 py-4">
              <div>
                <p className="text-sm font-semibold text-emerald-300">
                  Welcome to AutoDesign Studio, {profile?.name?.split(' ')[0]}!
                </p>
                <p className="mt-0.5 text-xs text-slate-400">Your studio is ready. Start by generating a design below.</p>
              </div>
              <button
                onClick={() => setShowWelcome(false)}
                className="shrink-0 text-slate-400 hover:text-slate-200 transition-colors"
                aria-label="Dismiss"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}

          {/* ── Saved Projects workspace ─────────────────────── */}
          {profile && (
            <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-5 shadow-[0_20px_55px_rgba(15,23,42,0.28)] backdrop-blur-3xl">
              <BrandKitManager
                brandKits={savedBrandKits}
                userEmail={profile.email}
                activeBrandKitId={activeBrandKitId}
                onBrandKitsChange={setSavedBrandKits}
                onActivate={handleBrandKitActivate}
              />
            </div>
          )}

          <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-5 shadow-[0_20px_55px_rgba(15,23,42,0.28)] backdrop-blur-3xl">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-white">My Projects</h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  {savedProjects.length === 0
                    ? 'No saved projects yet'
                    : `${savedProjects.length} project${savedProjects.length === 1 ? '' : 's'}`}
                </p>
              </div>
              {savedProjects.length > 0 && (
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-400">
                  Up to 20 saved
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

          {/* ── Generator ────────────────────────────────────── */}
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

          {/* ── Manual start prompt ──────────────────────────── */}
          {!generatedDesign && !showEditor && !projectToOpen && (
            <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-8 text-center shadow-[0_30px_80px_rgba(15,23,42,0.35)] backdrop-blur-3xl">
              <p className="text-xl font-semibold text-white">Ready to craft your first design?</p>
              <button
                onClick={() => { setShowEditor(true); setProjectToOpen(null); }}
                className="mt-6 inline-flex rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-8 py-3 text-base font-semibold text-white shadow-[0_18px_50px_rgba(56,189,248,0.24)] transition hover:scale-[1.01]"
              >
                Start Designing Manually
              </button>
            </div>
          )}

          {/* ── Flyer Editor ─────────────────────────────────── */}
          {(generatedDesign || showEditor || projectToOpen) && (
            <div ref={editorRef} className="animate-fade-in rounded-2xl border border-white/10 bg-slate-950/70 p-4 shadow-[0_20px_55px_rgba(15,23,42,0.28)] backdrop-blur-3xl">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-white">
                    {projectToOpen ? projectToOpen.name : 'Flyer Editor'}
                  </h2>
                  {projectToOpen?.generatorContext?.eventType && (
                    <p className="mt-0.5 text-xs text-slate-400">{projectToOpen.generatorContext.eventType}</p>
                  )}
                </div>
                <button
                  onClick={() => {
                    setGeneratedDesign(null);
                    setShowEditor(false);
                    setProjectToOpen(null);
                  }}
                  className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/15"
                >
                  New Design
                </button>
              </div>
              <div className="mt-4">
                <FlyerEditor
                  initialData={generatedDesign ? {
                    header:          generatedDesign.header,
                    headline:        generatedDesign.headline,
                    details:         generatedDesign.details,
                    cta:             generatedDesign.cta,
                    imagePrompt:     generatedDesign.imagePrompt,
                    sourcePrompt:    generatedDesign.sourcePrompt,
                    imageUrl:        generatedDesign.finalImageSrc || generatedDesign.imageUrl || generatedDesign.generatedImage,
                    generatedImage:  generatedDesign.finalImageSrc || generatedDesign.generatedImage || generatedDesign.imageUrl,
                    finalImageSrc:   generatedDesign.finalImageSrc || generatedDesign.imageUrl || generatedDesign.generatedImage,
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
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
