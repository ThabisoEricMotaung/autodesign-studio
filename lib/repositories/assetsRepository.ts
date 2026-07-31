'use client';

import { createClient } from '@/lib/supabase/browser';
import { mapDatabaseError } from './errors';

type Bucket = 'brand-assets' | 'project-assets' | 'exports';
type Kind = 'logo' | 'source_upload' | 'generated_image' | 'export' | 'thumbnail' | 'supporting_image';

export const assetsRepository = {
  async upload(input: { workspaceId: string; file: File; bucket: Bucket; kind: Kind; projectId?: string; brandKitId?: string }) {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Authentication required.');
    const extension = input.file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
    const assetId = crypto.randomUUID();
    const path = `${input.workspaceId}/${input.projectId || input.brandKitId || 'unassigned'}/${assetId}.${extension}`;
    const { error: uploadError } = await supabase.storage.from(input.bucket).upload(path, input.file, { upsert: false, contentType: input.file.type });
    if (uploadError) throw mapDatabaseError(uploadError, 'Failed to upload asset.');
    const { data, error } = await supabase.from('assets').insert({
      id: assetId, workspace_id: input.workspaceId, project_id: input.projectId || null,
      brand_kit_id: input.brandKitId || null, uploaded_by: user.id, kind: input.kind,
      storage_bucket: input.bucket, storage_path: path, original_filename: input.file.name,
      mime_type: input.file.type, file_size_bytes: input.file.size,
    }).select().single();
    if (error) {
      await supabase.storage.from(input.bucket).remove([path]);
      throw mapDatabaseError(error, 'Failed to record asset metadata.');
    }
    return { ...data, signedUrl: `/api/assets/${data.id}` };
  },
};
