'use client';

import { createClient } from '@/lib/supabase/browser';
import { mapDatabaseError } from './errors';
import type { BrandKitRecord } from './types';

interface BrandKitRow {
  id: string;
  workspace_id: string;
  business_name: string;
  tagline: string | null;
  industry: string | null;
  primary_colour: string;
  secondary_colour: string;
  accent_colour: string;
  font_style: string;
  tone: string | null;
  visual_style: string | null;
  logo_path: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const mapKit = (row: BrandKitRow): BrandKitRecord => ({
  id: row.id, workspaceId: row.workspace_id, businessName: row.business_name,
  tagline: row.tagline || undefined, industry: row.industry || undefined,
  primaryColor: row.primary_colour, secondaryColor: row.secondary_colour, accentColor: row.accent_colour,
  fontStyle: row.font_style, tone: row.tone || undefined, visualStyle: row.visual_style || undefined,
  logoPath: row.logo_path || undefined, isActive: row.is_active,
  createdAt: row.created_at, updatedAt: row.updated_at,
});

export const brandKitsRepository = {
  async list(workspaceId: string): Promise<BrandKitRecord[]> {
    const { data, error } = await createClient().from('brand_kits').select('*')
      .eq('workspace_id', workspaceId).is('archived_at', null).order('updated_at', { ascending: false });
    if (error) throw mapDatabaseError(error, 'Failed to load Brand Kits.');
    return (data || []).map(mapKit);
  },
  async create(workspaceId: string, input: Omit<BrandKitRecord, 'id'|'workspaceId'|'createdAt'|'updatedAt'|'isActive'> & { isActive?: boolean }): Promise<BrandKitRecord> {
    const { data: { user } } = await createClient().auth.getUser();
    if (!user) throw new Error('Authentication required.');
    const { data, error } = await createClient().from('brand_kits').insert({
      workspace_id: workspaceId, created_by: user.id, business_name: input.businessName,
      tagline: input.tagline || null, industry: input.industry || null,
      primary_colour: input.primaryColor, secondary_colour: input.secondaryColor, accent_colour: input.accentColor,
      font_style: input.fontStyle, tone: input.tone || null, visual_style: input.visualStyle || null,
      logo_path: input.logoPath || null, is_active: input.isActive ?? false,
    }).select().single();
    if (error) throw mapDatabaseError(error, 'Failed to create Brand Kit.');
    return mapKit(data);
  },
  async update(workspaceId: string, brandKitId: string, input: Partial<BrandKitRecord>): Promise<BrandKitRecord> {
    const values: Record<string, unknown> = {};
    const fields: Array<[keyof BrandKitRecord, string]> = [
      ['businessName','business_name'],['tagline','tagline'],['industry','industry'],['primaryColor','primary_colour'],
      ['secondaryColor','secondary_colour'],['accentColor','accent_colour'],['fontStyle','font_style'],
      ['tone','tone'],['visualStyle','visual_style'],['logoPath','logo_path'],['isActive','is_active'],
    ];
    fields.forEach(([source, target]) => { if (input[source] !== undefined) values[target] = input[source] || null; });
    const { data, error } = await createClient().from('brand_kits').update(values)
      .eq('workspace_id', workspaceId).eq('id', brandKitId).select().single();
    if (error) throw mapDatabaseError(error, 'Failed to update Brand Kit.');
    return mapKit(data);
  },
  async archive(workspaceId: string, brandKitId: string): Promise<void> {
    const { error } = await createClient().from('brand_kits').update({ archived_at: new Date().toISOString(), is_active: false })
      .eq('workspace_id', workspaceId).eq('id', brandKitId);
    if (error) throw mapDatabaseError(error, 'Failed to archive Brand Kit.');
  },
};
