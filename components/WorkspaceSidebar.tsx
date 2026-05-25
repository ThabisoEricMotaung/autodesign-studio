'use client';
import React from 'react';
import { Plus, ChevronLeft, ChevronRight, Settings, LayoutGrid } from 'lucide-react';
import type { Workspace } from '@/lib/workspaces';

interface Props {
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  onSelect: (id: string) => void;
  onCreateWorkspace: () => void;
  onManageWorkspaces: () => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  isMobileOpen: boolean;
  onMobileClose: () => void;
}

function WorkspaceAvatar({ workspace, size = 'md' }: { workspace: Workspace; size?: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'w-7 h-7 text-sm' : 'w-9 h-9 text-base';
  return (
    <div
      className={`${dim} rounded-xl flex items-center justify-center flex-shrink-0 border`}
      style={{
        backgroundColor: workspace.color + '25',
        borderColor: workspace.color + '55',
      }}
    >
      {workspace.logoUrl ? (
        <img src={workspace.logoUrl} alt="" className="w-full h-full rounded-xl object-cover" />
      ) : (
        <span>{workspace.emoji}</span>
      )}
    </div>
  );
}

function SidebarContent({
  workspaces,
  activeWorkspaceId,
  onSelect,
  onCreateWorkspace,
  onManageWorkspaces,
  isExpanded,
  onToggleExpand,
  onMobileClose,
}: Omit<Props, 'isMobileOpen'>) {
  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex h-14 flex-shrink-0 items-center gap-2 border-b border-white/8 px-3">
        {isExpanded && (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-violet-500">
              <LayoutGrid className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="truncate text-sm font-bold text-white">AutoDesign</span>
          </div>
        )}
        <button
          onClick={() => { onToggleExpand(); onMobileClose(); }}
          className="ml-auto flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg text-white/30 transition-colors hover:bg-white/10 hover:text-white"
          title={isExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
        >
          {isExpanded ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
      </div>

      {/* Workspace list */}
      <div className="flex-1 overflow-y-auto py-3 px-2 space-y-1">
        {!isExpanded && (
          <div className="mb-2 px-1 text-[9px] font-bold uppercase tracking-widest text-white/20 text-center">
            WS
          </div>
        )}
        {isExpanded && (
          <div className="mb-2 px-1 text-[9px] font-bold uppercase tracking-widest text-white/30">
            Workspaces
          </div>
        )}

        {workspaces.map((ws) => {
          const isActive = ws.id === activeWorkspaceId;
          return (
            <button
              key={ws.id}
              onClick={() => { onSelect(ws.id); onMobileClose(); }}
              className={`group w-full flex items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-all ${
                isActive
                  ? 'bg-white/12 ring-1 ring-white/20'
                  : 'hover:bg-white/6 text-white/60 hover:text-white'
              }`}
              title={!isExpanded ? ws.name : undefined}
            >
              <div className="relative flex-shrink-0">
                <WorkspaceAvatar workspace={ws} />
                {isActive && (
                  <div
                    className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-slate-950"
                    style={{ backgroundColor: ws.color }}
                  />
                )}
              </div>
              {isExpanded && (
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm font-medium leading-tight ${isActive ? 'text-white' : ''}`}>
                    {ws.name}
                  </p>
                  {ws.industry && ws.industry !== 'general' && (
                    <p className="truncate text-[10px] text-white/30 capitalize leading-tight">
                      {ws.industry.replace(/-/g, ' ')}
                    </p>
                  )}
                </div>
              )}
            </button>
          );
        })}

        {/* New workspace */}
        <button
          onClick={() => { onCreateWorkspace(); onMobileClose(); }}
          className="w-full flex items-center gap-2.5 rounded-xl px-2 py-2 text-white/30 transition-all hover:bg-white/6 hover:text-white/60"
          title={!isExpanded ? 'New workspace' : undefined}
        >
          <div className="w-9 h-9 flex-shrink-0 rounded-xl border border-dashed border-white/15 flex items-center justify-center">
            <Plus className="h-4 w-4" />
          </div>
          {isExpanded && <span className="text-sm">New Workspace</span>}
        </button>
      </div>

      {/* Footer */}
      <div className="flex-shrink-0 border-t border-white/8 p-2">
        <button
          onClick={onManageWorkspaces}
          className="w-full flex items-center gap-2.5 rounded-xl px-2 py-2 text-white/30 transition-all hover:bg-white/6 hover:text-white"
          title={!isExpanded ? 'Manage workspaces' : undefined}
        >
          <Settings className="h-4 w-4 flex-shrink-0 ml-0.5" />
          {isExpanded && <span className="text-sm">Manage Workspaces</span>}
        </button>
      </div>
    </div>
  );
}

export default function WorkspaceSidebar(props: Props) {
  const { isMobileOpen, onMobileClose, isExpanded } = props;

  return (
    <>
      {/* Mobile overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onMobileClose}
        />
      )}

      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:flex flex-col flex-shrink-0 border-r border-white/8 bg-slate-950/98 backdrop-blur-xl transition-all duration-300 ${
          isExpanded ? 'w-[220px]' : 'w-[60px]'
        }`}
      >
        <SidebarContent {...props} />
      </aside>

      {/* Mobile drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[220px] flex-col border-r border-white/8 bg-slate-950/98 backdrop-blur-xl transition-transform duration-300 lg:hidden ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <SidebarContent {...props} isExpanded={true} />
      </aside>
    </>
  );
}
