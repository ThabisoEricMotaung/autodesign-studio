'use client';
import React from 'react';
import { Plus, ChevronLeft, ChevronRight, Settings, LayoutGrid, Check } from 'lucide-react';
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

function WorkspaceAvatar({ workspace }: { workspace: Workspace }) {
  return (
    <div
      className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-sm"
      style={{ backgroundColor: workspace.color + '22', color: workspace.color }}
    >
      {workspace.logoUrl ? (
        <img src={workspace.logoUrl} alt="" className="h-full w-full rounded-md object-cover" />
      ) : (
        <span className="leading-none">{workspace.emoji}</span>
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
      {/* Logo row */}
      <div
        className={`flex h-11 flex-shrink-0 items-center border-b border-white/[0.06] ${
          isExpanded ? 'gap-2.5 px-4' : 'justify-center px-2'
        }`}
      >
        {isExpanded && (
          <>
            <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md bg-indigo-500 logo-mark-glow">
              <LayoutGrid className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="flex-1 text-[13px] font-bold tracking-tight text-white">AutoDesign</span>
          </>
        )}
        <button
          onClick={() => { onToggleExpand(); onMobileClose(); }}
          className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-md text-[#7f8da3] transition-colors hover:bg-white/[0.06] hover:text-white lg:h-6 lg:w-6"
          title={isExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
        >
          {isExpanded
            ? <ChevronLeft className="h-3.5 w-3.5" />
            : <ChevronRight className="h-3.5 w-3.5" />
          }
        </button>
      </div>

      {/* Workspace list */}
      <div className="flex-1 overflow-y-auto py-3">
        {isExpanded && (
          <p className="mb-1.5 px-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7f8da3]">
            Workspaces
          </p>
        )}

        <div className={`space-y-px ${isExpanded ? 'px-2' : 'px-1.5'}`}>
          {workspaces.map((ws) => {
            const isActive = ws.id === activeWorkspaceId;
            return (
              <button
                key={ws.id}
                onClick={() => { onSelect(ws.id); onMobileClose(); }}
                title={!isExpanded ? ws.name : undefined}
                className={`group relative flex w-full items-center rounded-lg transition-colors ${
                  isExpanded ? 'min-h-11 gap-2.5 px-2 py-2 lg:min-h-0 lg:py-1.5' : 'justify-center p-2'
                } ${
                  isActive
                    ? 'bg-white/[0.06] text-white ws-item-active-glow'
                    : 'text-[#94a3b8] hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1/2 h-[18px] w-[2px] -translate-y-1/2 rounded-full bg-indigo-500" />
                )}
                <WorkspaceAvatar workspace={ws} />
                {isExpanded && (
                  <div className="min-w-0 flex-1 text-left">
                    <p className="truncate text-[13px] font-medium leading-tight">{ws.name}</p>
                    {ws.industry && ws.industry !== 'general' && (
                      <p className="truncate text-[11px] leading-tight text-[#7f8da3] capitalize">
                        {ws.industry.replace(/-/g, ' ')}
                      </p>
                    )}
                  </div>
                )}
                {isActive && isExpanded && (
                  <Check className="h-3 w-3 flex-shrink-0 text-indigo-400" />
                )}
              </button>
            );
          })}

          {/* New workspace */}
          <button
            onClick={() => { onCreateWorkspace(); onMobileClose(); }}
            title={!isExpanded ? 'New workspace' : undefined}
            className={`flex w-full items-center rounded-lg text-[#7f8da3] transition-colors hover:bg-white/[0.04] hover:text-white ${
              isExpanded ? 'min-h-11 gap-2.5 px-2 py-2 lg:min-h-0 lg:py-1.5' : 'justify-center p-2'
            }`}
          >
            <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md border border-dashed border-white/[0.09]">
              <Plus className="h-3.5 w-3.5" />
            </div>
            {isExpanded && (
              <span className="text-[13px]">New workspace</span>
            )}
          </button>
        </div>
      </div>

      {/* Footer */}
      <div className="flex-shrink-0 border-t border-white/[0.06] p-2">
        <button
          onClick={() => { onManageWorkspaces(); onMobileClose(); }}
          title={!isExpanded ? 'Settings' : undefined}
          className={`flex w-full items-center rounded-lg text-[#7f8da3] transition-colors hover:bg-white/[0.04] hover:text-white ${
            isExpanded ? 'min-h-11 gap-2.5 px-2 py-2 lg:min-h-0 lg:py-1.5' : 'justify-center p-2'
          }`}
        >
          <Settings className="h-4 w-4 flex-shrink-0" />
          {isExpanded && <span className="text-[13px]">Settings</span>}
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
          className="absolute inset-0 z-[70] bg-black/70 lg:hidden"
          onClick={onMobileClose}
        />
      )}

      {/* Desktop sidebar */}
      <aside
        className={`hidden flex-shrink-0 border-r border-white/[0.06] sidebar-surface transition-all duration-200 lg:flex lg:flex-col ${
          isExpanded ? 'lg:w-[200px]' : 'lg:w-[52px]'
        }`}
      >
        <SidebarContent {...props} />
      </aside>

      {/* Mobile drawer */}
      <aside
        data-mobile-sidebar
        style={{ position: 'absolute' }}
        className={`absolute inset-y-0 left-0 z-[75] flex w-[min(84vw,280px)] flex-col border-r border-white/[0.06] sidebar-surface transition-transform duration-300 ease-out lg:hidden ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <SidebarContent {...props} isExpanded={true} />
      </aside>
    </>
  );
}

