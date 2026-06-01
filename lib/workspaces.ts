import {
  getStoredValue,
  getWorkspaces,
  removeStoredValue,
  saveStoredValue,
  saveWorkspaces,
} from '@/lib/storage/localStorageAdapter';

export type WorkspaceRole = 'owner' | 'admin' | 'editor' | 'viewer' | 'client';

export interface WorkspaceMember {
  email: string;
  name: string;
  role: WorkspaceRole;
  addedAt: string;
  inviteStatus: 'active' | 'pending' | 'declined';
}

export interface WorkspaceSettings {
  allowClientView: boolean;
  requireApprovals: boolean;
  brandLocked: boolean;
}

export interface WorkspaceProfessionalProfiles {
  linkedIn?: string;
  instagram?: string;
  tiktok?: string;
  facebook?: string;
  x?: string;
  pinterest?: string;
  substack?: string;
  website?: string;
  whatsapp?: string;
}

export interface Workspace {
  id: string;
  name: string;
  description: string;
  industry: string;
  logoUrl?: string;
  color: string;
  emoji: string;
  userEmail: string;
  members: WorkspaceMember[];
  settings: WorkspaceSettings;
  professionalProfiles?: WorkspaceProfessionalProfiles;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export const WORKSPACE_COLORS = [
  '#0891b2', '#7c3aed', '#059669', '#dc2626',
  '#d97706', '#2563eb', '#9333ea', '#c2410c',
  '#0f766e', '#4f46e5', '#db2777', '#65a30d',
];

export const WORKSPACE_EMOJIS = [
  '🏢', '🎨', '🚀', '💡', '🌟', '🎯', '🏪', '🍕',
  '💼', '🎭', '🌿', '⚡', '🎵', '📱', '🛍️', '🏋️',
  '🏠', '✈️', '🎓', '💊', '🔧', '🎬', '🍷', '💻',
];

export const WORKSPACE_INDUSTRIES = [
  'general', 'retail', 'food-beverage', 'fashion', 'health-wellness',
  'technology', 'education', 'finance', 'real-estate', 'beauty',
  'automotive', 'tourism', 'entertainment', 'sports', 'nonprofit',
];

const STORAGE_PREFIX = 'ads_workspaces';
const ACTIVE_WS_PREFIX = 'ads_active_workspace';
export const MAX_WORKSPACES = 20;

function storageKey(userEmail: string): string {
  return `${STORAGE_PREFIX}_${userEmail.trim().toLowerCase()}`;
}

function activeKey(userEmail: string): string {
  return `${ACTIVE_WS_PREFIX}_${userEmail.trim().toLowerCase()}`;
}

export function loadWorkspaces(userEmail: string): Workspace[] {
  if (typeof window === 'undefined') return [];
  try {
    return getWorkspaces<Workspace[]>(storageKey(userEmail), []);
  } catch {
    return [];
  }
}

export function persistWorkspaces(userEmail: string, workspaces: Workspace[]): void {
  if (typeof window === 'undefined') return;
  try {
    saveWorkspaces(storageKey(userEmail), workspaces.slice(0, MAX_WORKSPACES));
  } catch (err) {
    console.error('Failed to save workspaces:', err);
  }
}

export function getActiveWorkspaceId(userEmail: string): string | null {
  if (typeof window === 'undefined') return null;
  return getStoredValue(activeKey(userEmail));
}

export function setActiveWorkspaceId(userEmail: string, id: string | null): void {
  if (typeof window === 'undefined') return;
  if (id) {
    saveStoredValue(activeKey(userEmail), id);
  } else {
    removeStoredValue(activeKey(userEmail));
  }
}

export function createWorkspace(
  userEmail: string,
  data: Partial<Omit<Workspace, 'id' | 'userEmail' | 'members' | 'settings' | 'createdAt' | 'updatedAt'>>,
): { workspace: Workspace; all: Workspace[] } {
  const now = new Date().toISOString();
  const workspace: Workspace = {
    id: `ws_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: data.name ?? 'New Workspace',
    description: data.description ?? '',
    industry: data.industry ?? 'general',
    logoUrl: data.logoUrl,
    color: data.color ?? WORKSPACE_COLORS[0],
    emoji: data.emoji ?? '🏢',
    userEmail,
    members: [],
    settings: { allowClientView: false, requireApprovals: false, brandLocked: false },
    professionalProfiles: data.professionalProfiles,
    isDefault: data.isDefault ?? false,
    createdAt: now,
    updatedAt: now,
  };
  const all = loadWorkspaces(userEmail);
  const updated = [...all, workspace];
  persistWorkspaces(userEmail, updated);
  return { workspace, all: updated };
}

export function updateWorkspace(userEmail: string, id: string, data: Partial<Workspace>): Workspace[] {
  const all = loadWorkspaces(userEmail);
  const updated = all.map((ws) =>
    ws.id === id ? { ...ws, ...data, id, userEmail, updatedAt: new Date().toISOString() } : ws,
  );
  persistWorkspaces(userEmail, updated);
  return updated;
}

export function deleteWorkspace(userEmail: string, id: string): Workspace[] {
  const all = loadWorkspaces(userEmail).filter((ws) => ws.id !== id);
  persistWorkspaces(userEmail, all);
  return all;
}

export function ensureDefaultWorkspace(
  userEmail: string,
  userName?: string,
): { workspace: Workspace; all: Workspace[]; isNew: boolean } {
  const all = loadWorkspaces(userEmail);
  const existing = all.find((ws) => ws.isDefault);
  if (existing) return { workspace: existing, all, isNew: false };

  const displayName = userName?.split(' ')[0];
  const { workspace, all: newAll } = createWorkspace(userEmail, {
    name: displayName ? `${displayName}'s Studio` : 'My Studio',
    description: 'Your personal creative workspace',
    emoji: '🎨',
    color: '#0891b2',
    isDefault: true,
  });
  return { workspace, all: newAll, isNew: true };
}
