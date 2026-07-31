import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !anonKey) throw new Error('Missing Supabase verification environment.');

const stamp = Number(process.env.PHASE1_TEST_STAMP || Date.now());
const password = process.env.PHASE1_TEST_PASSWORD || `Verify-${stamp}-Aa!`;
const emails = [`phase1-owner-${stamp}@mailinator.com`];
const evidence: Record<string, unknown> = { stamp, projectUrl: url };

const fail = (label: string, detail: unknown) => { throw new Error(`${label}: ${JSON.stringify(detail)}`); };
const signedClient = async (email: string) => {
  const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) fail('signIn', error);
  return client;
};

if (process.argv.includes('--signup')) {
  const signups = [];
  for (const [index, email] of emails.entries()) {
    const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: index ? 'Outsider' : 'Owner' },
        emailRedirectTo: process.env.PHASE1_EMAIL_REDIRECT_TO,
      },
    });
    if (error || !data.user) fail('signUp', error);
    const signedUpUser = data.user;
    if (!signedUpUser) throw new Error('Supabase returned no user after sign-up.');
    signups.push({ email, userId: signedUpUser.id, sessionIssuedBeforeConfirmation: Boolean(data.session) });
  }
  console.log(JSON.stringify({ stamp, password, signups }, null, 2));
  process.exit(0);
}

try {
  const owner = await signedClient(emails[0]);

  const createWorkspace = async (name: string, withKit = true) => {
    const { data, error } = await owner.rpc('create_workspace_with_brand_kit', {
      workspace_name: name,
      workspace_description: 'Phase 1 verification',
      workspace_industry: 'technology',
      workspace_colour: '#0891b2',
      workspace_emoji: '🧪',
      brand_business_name: withKit ? `${name} Brand` : null,
    });
    if (error) fail('createWorkspace', error);
    return data[0] as { workspace_id: string; brand_kit_id: string | null };
  };

  const ws1 = await createWorkspace('Security Workspace A');
  const ws2 = await createWorkspace('Security Workspace B');
  const wsConcurrent = await createWorkspace('Concurrent Limit Workspace', false);
  evidence.workspaces = [ws1.workspace_id, ws2.workspace_id, wsConcurrent.workspace_id];

  const { data: kits1, error: kits1Error } = await owner.from('brand_kits').select('id,workspace_id,business_name').eq('workspace_id', ws1.workspace_id);
  const { data: kits2, error: kits2Error } = await owner.from('brand_kits').select('id,workspace_id,business_name').eq('workspace_id', ws2.workspace_id);
  if (kits1Error || kits2Error || kits1?.length !== 1 || kits2?.length !== 1) fail('workspaceKitIsolation', { kits1Error, kits2Error, kits1, kits2 });
  evidence.workspaceKitIsolation = { workspaceA: kits1, workspaceB: kits2 };

  const { data: { user: ownerUser } } = await owner.auth.getUser();
  const crossKitProject = await owner.from('projects').insert({
    workspace_id: ws1.workspace_id, brand_kit_id: ws2.brand_kit_id, created_by: ownerUser!.id,
    name: 'Cross workspace kit', design_type: 'flyer', template: 'default', snapshot: {}, generator_context: {},
  });
  if (!crossKitProject.error) fail('crossWorkspaceBrandKitFk', crossKitProject);
  const crossWorkspaceError = crossKitProject.error;
  if (!crossWorkspaceError) throw new Error('Cross-workspace Brand Kit reference was unexpectedly accepted.');
  evidence.crossWorkspaceBrandKitProject = { rejected: true, code: crossWorkspaceError.code };

  const kitPayload = (name: string) => ({
    workspace_id: wsConcurrent.workspace_id, created_by: ownerUser!.id, business_name: name,
    primary_colour: '#0891b2', secondary_colour: '#06b6d4', accent_colour: '#00d9ff', font_style: 'modern',
  });
  const concurrent = await Promise.all([
    owner.from('brand_kits').insert(kitPayload('Concurrent A')).select('id'),
    owner.from('brand_kits').insert(kitPayload('Concurrent B')).select('id'),
  ]);
  const concurrentSuccesses = concurrent.filter((result) => !result.error).length;
  const concurrentFailures = concurrent.filter((result) => result.error?.message.includes('BRAND_KIT_LIMIT_REACHED')).length;
  const { count: concurrentCount } = await owner.from('brand_kits').select('*', { count: 'exact', head: true }).eq('workspace_id', wsConcurrent.workspace_id);
  if (concurrentSuccesses !== 1 || concurrentFailures !== 1 || concurrentCount !== 1) fail('concurrentLimit', { concurrentSuccesses, concurrentFailures, concurrentCount, concurrent });
  evidence.concurrentFreePlanLimit = { requests: 2, successes: concurrentSuccesses, limitRejections: concurrentFailures, finalRows: concurrentCount };

  const secondKit = await owner.from('brand_kits').insert(kitPayload('Sequential excess'));
  if (!secondKit.error?.message.includes('BRAND_KIT_LIMIT_REACHED')) fail('sequentialLimit', secondKit);
  evidence.sequentialFreePlanLimit = { rejected: true, message: 'BRAND_KIT_LIMIT_REACHED' };

  const logoBytes = new TextEncoder().encode('phase-1-storage-verification');
  const logoPath = `${ws1.workspace_id}/${ws1.brand_kit_id}/verification.png`;
  const logoUpload = await owner.storage.from('brand-assets').upload(logoPath, logoBytes, { contentType: 'image/png' });
  if (logoUpload.error) fail('logoUpload', logoUpload.error);
  const assetRow = await owner.from('assets').insert({
    workspace_id: ws1.workspace_id, brand_kit_id: ws1.brand_kit_id, uploaded_by: ownerUser!.id,
    kind: 'logo', storage_bucket: 'brand-assets', storage_path: logoPath, original_filename: 'verification.png',
    mime_type: 'image/png', file_size_bytes: logoBytes.length,
  }).select('id,storage_path').single();
  if (assetRow.error) fail('assetMetadata', assetRow.error);
  evidence.logoPersistence = { storagePath: logoPath, metadataRow: assetRow.data };

  const projectId = crypto.randomUUID();
  const savedProject = await owner.from('projects').insert({
    id: projectId, workspace_id: ws1.workspace_id, brand_kit_id: ws1.brand_kit_id, created_by: ownerUser!.id,
    name: 'Persistent Design', design_type: 'flyer', template: 'corporate',
    snapshot: { headline: 'Persistence proof' }, generator_context: { prompt: 'Phase 1 verification' },
  });
  if (savedProject.error) fail('saveProject', savedProject.error);
  await owner.auth.signOut();
  const signedInAgain = await signedClient(emails[0]);
  const persisted = await signedInAgain.from('projects').select('id,name,snapshot').eq('id', projectId).single();
  if (persisted.error || persisted.data?.snapshot?.headline !== 'Persistence proof') fail('signOutInPersistence', persisted);
  evidence.signOutInPersistence = persisted.data;

  console.log(JSON.stringify(evidence, null, 2));
} finally {}
