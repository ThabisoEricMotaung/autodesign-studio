'use client';

import { createClient } from '@/lib/supabase/browser';
import { mapDatabaseError } from './errors';
import type { Workspace, WorkspaceProfessionalProfiles } from './types';

interface WorkspaceRow {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  industry: string;
  logo_path: string | null;
  colour: string;
  emoji: string;
  plan: Workspace['plan'];
  allow_client_view: boolean;
  require_approvals: boolean;
  brand_locked: boolean;
  professional_profiles: WorkspaceProfessionalProfiles;
  workspace_members?: Array<{ role: Workspace['role'] }>;
  created_at: string;
  updated_at: string;
}

const mapWorkspace = (row: WorkspaceRow): Workspace => ({
  id: row.id,
  ownerId: row.owner_id,
  name: row.name,
  description: row.description,
  industry: row.industry,
  logoPath: row.logo_path || undefined,
  color: row.colour,
  emoji: row.emoji,
  plan: row.plan,
  settings: {
    allowClientView: row.allow_client_view,
    requireApprovals: row.require_approvals,
    brandLocked: row.brand_locked,
  },
  role: row.workspace_members?.[0]?.role || 'viewer',
  userEmail: '',
  members: [],
  isDefault: false,
  logoUrl: undefined,
  professionalProfiles: row.professional_profiles,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const workspacesRepository = {
  async getDefaultWorkspaceId(): Promise<string | null> {
    const { data: { user } } = await createClient().auth.getUser();
    if (!user) return null;
    const { data, error } = await createClient().from('profiles').select('default_workspace_id').eq('id', user.id).single();
    if (error) throw mapDatabaseError(error, 'Failed to load the active workspace.');
    return data.default_workspace_id || null;
  },

  async setDefaultWorkspaceId(workspaceId: string): Promise<void> {
    const { data: { user } } = await createClient().auth.getUser();
    if (!user) throw new Error('Authentication required.');
    const { error } = await createClient().from('profiles').update({ default_workspace_id: workspaceId }).eq('id', user.id);
    if (error) throw mapDatabaseError(error, 'Failed to save the active workspace.');
  },

  async list(): Promise<Workspace[]> {
    const { data, error } = await createClient()
      .from('workspaces')
      .select('*, workspace_members!inner(role)')
      .is('archived_at', null)
      .order('updated_at', { ascending: false });
    if (error) throw mapDatabaseError(error, 'Failed to load workspaces.');
    return (data || []).map(mapWorkspace);
  },

  async create(input: {
    name: string; description?: string; industry?: string; color?: string; emoji?: string;
    professionalProfiles?: WorkspaceProfessionalProfiles;
    initialBrandKit?: { businessName: string; primaryColor?: string; secondaryColor?: string; accentColor?: string; fontStyle?: string; tone?: string; visualStyle?: string };
  }): Promise<{ workspaceId: string; brandKitId?: string }> {
    const kit = input.initialBrandKit;
    const { data, error } = await createClient().rpc('create_workspace_with_brand_kit', {
      workspace_name: input.name,
      workspace_description: input.description || '',
      workspace_industry: input.industry || 'general',
      workspace_colour: input.color || '#0891b2',
      workspace_emoji: input.emoji || '',
      brand_business_name: kit?.businessName || null,
      brand_primary_colour: kit?.primaryColor || '#0891b2',
      brand_secondary_colour: kit?.secondaryColor || '#06b6d4',
      brand_accent_colour: kit?.accentColor || '#00d9ff',
      brand_font_style: kit?.fontStyle || 'modern',
      brand_tone: kit?.tone || null,
      brand_visual_style: kit?.visualStyle || null,
    });
    if (error) throw mapDatabaseError(error, 'Failed to create workspace.');
    const result = data?.[0];
    if (input.professionalProfiles) {
      const { error: profilesError } = await createClient().from('workspaces')
        .update({ professional_profiles: input.professionalProfiles })
        .eq('id', result.workspace_id);
      if (profilesError) throw mapDatabaseError(profilesError, 'Workspace created, but professional profiles could not be saved.');
    }
    return { workspaceId: result.workspace_id, brandKitId: result.brand_kit_id || undefined };
  },

  async update(workspaceId: string, patch: Partial<Pick<Workspace, 'name' | 'description' | 'industry' | 'color' | 'emoji' | 'settings' | 'professionalProfiles'>>): Promise<void> {
    const values: Record<string, unknown> = {};
    if (patch.name !== undefined) values.name = patch.name;
    if (patch.description !== undefined) values.description = patch.description;
    if (patch.industry !== undefined) values.industry = patch.industry;
    if (patch.color !== undefined) values.colour = patch.color;
    if (patch.emoji !== undefined) values.emoji = patch.emoji;
    if (patch.professionalProfiles !== undefined) values.professional_profiles = patch.professionalProfiles;
    if (patch.settings) Object.assign(values, {
      allow_client_view: patch.settings.allowClientView,
      require_approvals: patch.settings.requireApprovals,
      brand_locked: patch.settings.brandLocked,
    });
    const { error } = await createClient().from('workspaces').update(values).eq('id', workspaceId);
    if (error) throw mapDatabaseError(error, 'Failed to update workspace.');
  },

  async archive(workspaceId: string): Promise<void> {
    const { error } = await createClient().from('workspaces').update({ archived_at: new Date().toISOString() }).eq('id', workspaceId);
    if (error) throw mapDatabaseError(error, 'Failed to archive workspace.');
  },
};
