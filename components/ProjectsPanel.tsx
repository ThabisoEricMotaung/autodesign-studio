'use client';

import { useState } from 'react';
import type { SavedProject } from './FlyerEditor';
import { persistProjects as persistProjectsToStorage } from '@/lib/projects';
import { shareUrl, upsertShare } from '@/lib/shareStorage';

function formatRelativeDate(iso: string): string {
  try {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60_000);
    if (mins < 2) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    return new Date(iso).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return '';
  }
}

const SOURCE_STYLES: Record<string, string> = {
  'AI-generated': 'border-violet-400/28 bg-violet-400/[0.09] text-violet-200',
  'manual':       'border-slate-400/22 bg-slate-400/[0.07] text-slate-300',
  'edited':       'border-cyan-400/28 bg-cyan-400/[0.09] text-cyan-200',
};

const SOURCE_LABELS: Record<string, string> = {
  'AI-generated': 'Generated',
  manual: 'Manual',
  edited: 'Edited',
};

interface Props {
  projects: SavedProject[];
  userEmail: string;
  onOpen: (project: SavedProject) => void;
  onProjectsChange: (projects: SavedProject[]) => void;
  workspaceId?: string;
}

export default function ProjectsPanel({ projects, userEmail, onOpen, onProjectsChange, workspaceId }: Props) {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const persist = (next: SavedProject[]) => {
    persistProjectsToStorage(userEmail, next, workspaceId);
    onProjectsChange(next);
  };

  const handleRename = (id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) { setRenamingId(null); return; }
    persist(projects.map((p) => p.id === id ? { ...p, name: trimmed, updatedAt: new Date().toISOString() } : p));
    setRenamingId(null);
  };

  const handleDuplicate = (project: SavedProject) => {
    const now = new Date().toISOString();
    const dupe: SavedProject = {
      ...project,
      id: typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `p-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name: `${project.name} Copy`,
      createdAt: now,
      updatedAt: now,
    };
    persist([dupe, ...projects]);
  };

  const handleDelete = (id: string) => {
    persist(projects.filter((p) => p.id !== id));
    setConfirmDeleteId(null);
  };

  const handleShare = (project: SavedProject) => {
    const data = project.snapshot.data;
    const kit = project.snapshot.brandKit;
    upsertShare({
      id: project.id,
      visibility: 'private',
      title: project.name || data.headline || data.header || 'Shared design',
      caption: [data.headline || data.header, data.details, data.cta].filter(Boolean).join('\n\n'),
      cta: data.cta,
      businessName: kit.businessName || data.header,
      imageUrl: data.finalImageSrc || data.imageUrl || data.generatedImage || data.importedImageUrl,
      accentColor: kit.accentColor,
      sourceType: 'project',
    });
    window.open(shareUrl(project.id), '_blank', 'noopener,noreferrer');
  };

  if (projects.length === 0) {
    return (
      <div className="cinematic-card rounded-3xl px-6 py-10 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.08]">
          <svg className="h-5 w-5 text-slate-400" fill="none" viewBox="0 0 24 24" strokeWidth={1.6} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
          </svg>
        </div>
        <p className="text-sm font-medium text-white">No projects yet</p>
        <p className="mt-1 text-xs text-slate-400">Generate your first design and save it here.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {projects.map((project) => {
        const src = project.source ?? (project.snapshot.data.sourcePrompt ? 'AI-generated' : 'manual');
        const srcStyle = SOURCE_STYLES[src] ?? SOURCE_STYLES.manual;
        const srcLabel = SOURCE_LABELS[src] ?? src;
        const bk = project.snapshot.brandKit;
        const isRenaming = renamingId === project.id;
        const isConfirmDelete = confirmDeleteId === project.id;

        return (
          <div
            key={project.id}
            className="project-card group relative flex flex-col rounded-2xl p-4"
          >
            {/* Color swatch strip */}
            <div className="mb-3.5 flex h-1 w-full gap-0.5 overflow-hidden rounded-full opacity-80">
              {[bk.primaryColor, bk.secondaryColor, bk.accentColor].map((c, i) => (
                <div key={i} className="flex-1 rounded-full" style={{ backgroundColor: c }} />
              ))}
            </div>

            {/* Name row */}
            {isRenaming ? (
              <input
                autoFocus
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleRename(project.id, renameValue);
                  if (e.key === 'Escape') setRenamingId(null);
                }}
                onBlur={() => handleRename(project.id, renameValue)}
                className="mb-2 w-full input-cinema rounded-xl px-2.5 py-1.5 text-sm font-semibold"
              />
            ) : (
              <h4 className="mb-0.5 truncate text-sm font-semibold text-white">{project.name}</h4>
            )}

            {/* Badges */}
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <span className={`rounded-full border px-2 py-0.5 text-[0.62rem] font-semibold uppercase tracking-wider ${srcStyle}`}>
                {srcLabel}
              </span>
              <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[0.62rem] text-slate-500">
                {project.snapshot.template}
              </span>
            </div>

            {/* Headline snippet */}
            {project.snapshot.data.headline ? (
              <p className="mb-1 line-clamp-2 text-xs leading-5 text-slate-300">{project.snapshot.data.headline}</p>
            ) : null}

            {/* Generator context chips */}
            {project.generatorContext && (
              <div className="mb-2 flex flex-wrap gap-1">
                {[project.generatorContext.mood, project.generatorContext.visualStyle, project.generatorContext.colorTheme]
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((tag) => (
                    <span key={tag} className="rounded-full border border-white/[0.07] bg-white/[0.03] px-1.5 py-0.5 text-[0.6rem] text-slate-500">
                      {tag}
                    </span>
                  ))}
              </div>
            )}

            {/* Date */}
            <p className="mt-auto pt-2 text-[0.65rem] text-slate-500">
              Updated {formatRelativeDate(project.updatedAt)}
            </p>

            {/* Actions */}
            {isConfirmDelete ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <p className="flex-1 text-xs text-rose-300">Delete &quot;{project.name}&quot;?</p>
                <button
                  type="button"
                  onClick={() => handleDelete(project.id)}
                  className="app-btn app-btn-danger app-btn-sm rounded-full"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="app-btn app-btn-secondary app-btn-sm rounded-full"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {/* Primary actions — always visible */}
                <button
                  type="button"
                  onClick={() => onOpen(project)}
                  title="Open project"
                  className="flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-cyan-400/22 bg-cyan-400/10 px-3 py-1.5 text-[0.72rem] font-semibold text-cyan-200 transition hover:bg-cyan-400/18"
                >
                  <svg className="h-3 w-3 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                  </svg>
                  Open
                </button>
                <button
                  type="button"
                  onClick={() => handleShare(project)}
                  title="Share project"
                  className="flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1.5 text-[0.72rem] font-semibold text-cyan-100 transition hover:bg-cyan-300/16"
                >
                  <svg className="h-3 w-3 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.434.603.739.812m-.739-.812 6.566-3.65m-6.566 5.836 6.566 3.65m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-9.486a2.25 2.25 0 103.935-2.186 2.25 2.25 0 00-3.935 2.186z" />
                  </svg>
                  Share
                </button>
                {/* Secondary actions — icon+label row */}
                <div className="flex w-full gap-1.5">
                  <button
                    type="button"
                    onClick={() => { setRenamingId(project.id); setRenameValue(project.name); }}
                    title="Rename project"
                    className="flex min-h-9 flex-1 items-center justify-center gap-1 rounded-full border border-white/12 bg-white/6 px-2.5 py-1.5 text-[0.72rem] font-semibold text-slate-300 transition hover:bg-white/12"
                  >
                    <svg className="h-3 w-3 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487z" />
                    </svg>
                    Rename
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicate(project)}
                    title="Duplicate project"
                    className="flex min-h-9 flex-1 items-center justify-center gap-1 rounded-full border border-white/12 bg-white/6 px-2.5 py-1.5 text-[0.72rem] font-semibold text-slate-300 transition hover:bg-white/12"
                  >
                    <svg className="h-3 w-3 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" />
                    </svg>
                    Dupe
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(project.id)}
                    title="Delete project"
                    className="flex min-h-9 items-center justify-center gap-1 rounded-full border border-rose-400/20 bg-rose-500/8 px-2.5 py-1.5 text-[0.72rem] font-semibold text-rose-300 transition hover:bg-rose-500/18"
                  >
                    <svg className="h-3 w-3 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                    </svg>
                    Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
