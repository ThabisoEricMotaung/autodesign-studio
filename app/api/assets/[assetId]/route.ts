import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/supabase/server';

export async function GET(
  _request: Request,
  context: { params: Promise<{ assetId: string }> },
) {
  const { supabase, user } = await requireUser();
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });

  const { assetId } = await context.params;
  const { data: asset, error } = await supabase
    .from('assets')
    .select('storage_bucket, storage_path')
    .eq('id', assetId)
    .single();

  if (error || !asset) {
    return NextResponse.json({ error: 'Asset not found.' }, { status: 404 });
  }

  const { data, error: signedUrlError } = await supabase.storage
    .from(asset.storage_bucket)
    .createSignedUrl(asset.storage_path, 60);

  if (signedUrlError) {
    return NextResponse.json({ error: 'Unable to load asset.' }, { status: 500 });
  }

  return NextResponse.redirect(data.signedUrl);
}
