import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import type { BrandFactsRecord } from '@/lib/repositories/types';

type BrandFactsRow = {
  brand_kit_id: string;
  workspace_id: string;
  factual_summary: string;
  approved_claims: BrandFactsRecord['approvedClaims'];
  prohibited_claims: BrandFactsRecord['prohibitedClaims'];
  terminology_rules: BrandFactsRecord['terminologyRules'];
  evidence_requirements: BrandFactsRecord['evidenceRequirements'];
  default_disclosures: BrandFactsRecord['defaultDisclosures'];
  version: number;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
};

export async function loadBrandFacts(
  supabase: SupabaseClient,
  brandKitId: unknown,
): Promise<BrandFactsRecord | null> {
  if (typeof brandKitId !== 'string' || !brandKitId) return null;
  const { data, error } = await supabase
    .from('brand_facts')
    .select('*')
    .eq('brand_kit_id', brandKitId)
    .maybeSingle();
  if (error) throw new Error(`Unable to load Brand Facts: ${error.message}`);
  if (!data) return null;
  const row = data as BrandFactsRow;
  return {
    brandKitId: row.brand_kit_id,
    workspaceId: row.workspace_id,
    factualSummary: row.factual_summary,
    approvedClaims: row.approved_claims,
    prohibitedClaims: row.prohibited_claims,
    terminologyRules: row.terminology_rules,
    evidenceRequirements: row.evidence_requirements,
    defaultDisclosures: row.default_disclosures,
    version: row.version,
    approvedBy: row.approved_by || undefined,
    approvedAt: row.approved_at || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function blockedGenerationResponse(version: number, warnings: unknown[]) {
  return {
    error: 'This request conflicts with the approved Brand Facts or is missing required evidence.',
    guardrail: { status: 'blocked' as const, brandFactsVersion: version, warnings },
  };
}
