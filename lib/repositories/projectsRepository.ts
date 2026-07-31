'use client';

import { createClient } from '@/lib/supabase/browser';
import { mapDatabaseError } from './errors';
import type { ProjectRecord } from './types';

interface ProjectRow {
  id: string;
  workspace_id: string;
  brand_kit_id: string | null;
  name: string;
  design_type: string;
  template: string;
  status: ProjectRecord['status'];
  snapshot_version: number;
  snapshot: ProjectRecord['snapshot'];
  generator_context: ProjectRecord['generatorContext'];
  thumbnail_path: string | null;
  created_at: string;
  updated_at: string;
}

const mapProject = (row: ProjectRow): ProjectRecord => ({
  id: row.id, workspaceId: row.workspace_id, brandKitId: row.brand_kit_id || undefined,
  name: row.name, designType: row.design_type, template: row.template, status: row.status,
  snapshotVersion: row.snapshot_version, snapshot: row.snapshot, generatorContext: row.generator_context,
  thumbnailPath: row.thumbnail_path || undefined, createdAt: row.created_at, updatedAt: row.updated_at,
});

export const projectsRepository = {
  async list(workspaceId: string): Promise<ProjectRecord[]> {
    const { data, error } = await createClient().from('projects').select('*').eq('workspace_id', workspaceId)
      .is('archived_at', null).order('updated_at', { ascending: false });
    if (error) throw mapDatabaseError(error, 'Failed to load projects.');
    return (data || []).map(mapProject);
  },
  async save(workspaceId: string, input: Omit<ProjectRecord, 'workspaceId'|'createdAt'|'updatedAt'>): Promise<ProjectRecord> {
    const { data: { user } } = await createClient().auth.getUser();
    if (!user) throw new Error('Authentication required.');
    const { data, error } = await createClient().from('projects').upsert({
      id: input.id, workspace_id: workspaceId, created_by: user.id, brand_kit_id: input.brandKitId || null,
      name: input.name, design_type: input.designType, template: input.template, status: input.status,
      snapshot_version: input.snapshotVersion, snapshot: input.snapshot, generator_context: input.generatorContext,
      thumbnail_path: input.thumbnailPath || null,
    }).select().single();
    if (error) throw mapDatabaseError(error, 'Failed to save project.');
    return mapProject(data);
  },
  async archive(workspaceId: string, projectId: string): Promise<void> {
    const { error } = await createClient().from('projects').update({ archived_at: new Date().toISOString(), status: 'archived' })
      .eq('workspace_id', workspaceId).eq('id', projectId);
    if (error) throw mapDatabaseError(error, 'Failed to archive project.');
  },
};
