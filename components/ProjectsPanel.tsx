'use client';

import { useEffect, useRef, useState } from 'react';
import type { SavedProject } from './FlyerEditor';
import { projectsRepository } from '@/lib/repositories/projectsRepository';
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

interface Props {
  projects: SavedProject[];
  onOpen: (project: SavedProject) => void;
  onProjectsChange: (projects: SavedProject[]) => void;
  workspaceId: string;
}

function MoreMenu({
  open, onRename, onDuplicate, onDelete,
}: {
  open: boolean; onRename: () => void; onDuplicate: () => void; onDelete: () => void;
}) {
  if (!open) return null;
  return (
    <div role="menu" className="card-more-menu" onClick={(e) => e.stopPropagation()}>
      <button type="button" role="menuitem" className="card-more-item" onClick={onRename}>
        <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487z" />
        </svg>
        Rename
      </button>
      <button type="button" role="menuitem" className="card-more-item" onClick={onDuplicate}>
        <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75" />
        </svg>
        Duplicate
      </button>
      <div role="separator" className="card-more-divider" />
      <button type="button" role="menuitem" className="card-more-item card-more-item--danger" onClick={onDelete}>
        <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79" />
        </svg>
        Delete
      </button>
    </div>
  );
}

export default function ProjectsPanel({ projects, onOpen, onProjectsChange, workspaceId }: Props) {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const menuWrapRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => {
    if (!menuOpenId) return;
    const close = (e: PointerEvent) => {
      const wrap = menuWrapRefs.current.get(menuOpenId);
      if (wrap && wrap.contains(e.target as Node)) return;
      setMenuOpenId(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [menuOpenId]);


  const persist = (next: SavedProject[]) => {
    onProjectsChange(next);
    const removed = projects.filter((project) => !next.some((candidate) => candidate.id === project.id));
    void Promise.all([
      ...next.map((project) => projectsRepository.save(workspaceId, {
        id: project.id, name: project.name, designType: 'flyer',
        template: project.snapshot.template || 'default', status: 'draft',
        snapshotVersion: 1, snapshot: project.snapshot as unknown as Record<string, unknown>,
        generatorContext: project.generatorContext as unknown as Record<string, unknown> || {},
      })),
      ...removed.map((project) => projectsRepository.archive(workspaceId, project.id)),
    ]).catch((error) => console.error('Project list persistence failed', error));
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
        const bk = project.snapshot.brandKit || {
          primaryColor: '#0891b2',
          secondaryColor: '#06b6d4',
          accentColor: '#00d9ff',
        };
        const isRenaming = renamingId === project.id;
        const isMenuOpen = menuOpenId === project.id;

        return (
          <div key={project.id} className="project-card spc">

            {/* Colour strip */}
            <div className="spc-strip" aria-hidden>
              {[bk.primaryColor, bk.secondaryColor, bk.accentColor].map((c, i) => (
                <div key={i} className="spc-strip-seg" style={{ backgroundColor: c }} />
              ))}
            </div>

            {/* Header: title + badge + more */}
            <div className="spc-header">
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
                  className="spc-rename-input input-cinema"
                  aria-label="Rename project"
                />
              ) : (
                <h4 className="spc-title">{project.name}</h4>
              )}
              <div className="spc-header-actions">
                {!isRenaming && <span className="spc-badge spc-badge--ai">Generated</span>}
                <div
                  className="card-more-wrap"
                  ref={(el) => {
                    if (el) menuWrapRefs.current.set(project.id, el);
                    else menuWrapRefs.current.delete(project.id);
                  }}
                >
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setMenuOpenId(isMenuOpen ? null : project.id); }}
                    aria-label="More actions"
                    aria-expanded={isMenuOpen}
                    aria-haspopup="menu"
                    className="spc-more-btn"
                  >
                    <span aria-hidden>&#8943;</span>
                  </button>
                  <MoreMenu
                    open={isMenuOpen}
                    onRename={() => { setMenuOpenId(null); setRenamingId(project.id); setRenameValue(project.name); }}
                    onDuplicate={() => { setMenuOpenId(null); handleDuplicate(project); }}
                    onDelete={() => { setMenuOpenId(null); handleDelete(project.id); }}
                  />
                </div>
              </div>{/* spc-header-actions */}
            </div>

            {/* Body: metadata */}
            <div className="spc-body">
              <p className="spc-mood-line">
                {[project.generatorContext?.mood, project.generatorContext?.visualStyle].filter(Boolean).join(', ') || 'Saved creative direction'}
              </p>
              <p className="spc-meta-format">{project.snapshot.exportFormat} | {project.snapshot.template}</p>
              {project.updatedAt ? <p className="spc-meta-date">Updated {formatRelativeDate(project.updatedAt)}</p> : null}
            </div>

            {/* Footer */}
            <div className="spc-footer">
              <button
                type="button"
                onClick={() => onOpen(project)}
                aria-label="Open project"
                className="spc-btn spc-btn--primary"
              >
                <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                </svg>
                Open
              </button>
              <button
                type="button"
                onClick={() => handleShare(project)}
                aria-label="Share project"
                className="spc-btn spc-btn--ghost"
              >
                <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.434.603.739.812m-.739-.812 6.566-3.65m-6.566 5.836 6.566 3.65m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-9.486a2.25 2.25 0 103.935-2.186 2.25 2.25 0 00-3.935 2.186z" />
                </svg>
                Share
              </button>
            </div>

          </div>
        );
      })}
    </div>
  );
}
