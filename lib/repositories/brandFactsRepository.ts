'use client';

import { createClient } from '@/lib/supabase/browser';
import { mapDatabaseError } from './errors';
import type { BrandFactsRecord } from './types';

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

const mapFacts = (row: BrandFactsRow): BrandFactsRecord => ({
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
});

export const brandFactsRepository = {
  async get(workspaceId: string, brandKitId: string): Promise<BrandFactsRecord | null> {
    const { data, error } = await createClient()
      .from('brand_facts')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('brand_kit_id', brandKitId)
      .maybeSingle();
    if (error) throw mapDatabaseError(error, 'Failed to load Brand Facts.');
    return data ? mapFacts(data as BrandFactsRow) : null;
  },

  async upsert(
    workspaceId: string,
    brandKitId: string,
    input: Omit<BrandFactsRecord, 'workspaceId'|'brandKitId'|'createdAt'|'updatedAt'>,
  ): Promise<BrandFactsRecord> {
    const { data, error } = await createClient().from('brand_facts').upsert({
      workspace_id: workspaceId,
      brand_kit_id: brandKitId,
      factual_summary: input.factualSummary,
      approved_claims: input.approvedClaims,
      prohibited_claims: input.prohibitedClaims,
      terminology_rules: input.terminologyRules,
      evidence_requirements: input.evidenceRequirements,
      default_disclosures: input.defaultDisclosures,
      version: input.version,
      approved_by: input.approvedBy || null,
      approved_at: input.approvedAt || null,
    }, { onConflict: 'brand_kit_id' }).select().single();
    if (error) throw mapDatabaseError(error, 'Failed to save Brand Facts.');
    return mapFacts(data as BrandFactsRow);
  },
};
