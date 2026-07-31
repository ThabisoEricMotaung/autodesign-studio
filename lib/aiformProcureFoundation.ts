import type { BrandFactsRecord } from '@/lib/repositories/types';

export const AIFORM_PROCURE_WORKSPACE = {
  name: 'AiForm Procure',
  description: 'Public procurement and B2B content workspace.',
  industry: 'public procurement/B2B',
  color: '#1A2535',
  plan: 'free' as const,
  settings: {
    requireApprovals: true,
    brandLocked: true,
    allowClientView: false,
  },
};

export const AIFORM_PROCURE_BRAND_KIT = {
  businessName: 'AiForm Procure',
  industry: 'public procurement/B2B',
  primaryColor: '#1A2535',
  secondaryColor: '#1D9E75',
  accentColor: '#C9A84C',
  fontStyle: 'elegant',
  tone: 'professional',
  visualStyle: 'corporate',
  isActive: true,
};

export const AIFORM_PROCURE_TYPOGRAPHY = {
  display: 'Playfair Display',
  body: 'Source Serif 4',
  ui: 'Libre Franklin',
};

export const AIFORM_PROCURE_BRAND_FACTS: Omit<
  BrandFactsRecord,
  'workspaceId'|'brandKitId'|'createdAt'|'updatedAt'|'approvedBy'|'approvedAt'
> = {
  factualSummary: 'AiForm Procure surfaces public procurement opportunities and platform-posted RFQs, with browsing and filtering supported by the fields actually available in the platform.',
  approvedClaims: [
    {
      id: 'official-source-links',
      claim: 'Public opportunities include links to their original official sources.',
      allowedParaphrases: ['Links to original sources are provided for public opportunities.'],
      conditions: ['Only describe records that have a source URL.'],
      evidenceRefs: ['AiForm Procure opportunity record source_url field'],
    },
    {
      id: 'browse-supported-fields',
      claim: 'Users can browse public opportunities by industry, province, and closing date.',
      allowedParaphrases: ['Browse opportunities by industry, province and closing date.'],
      conditions: ['Do not imply B-BBEE-level matching or buyer verification.'],
      evidenceRefs: ['AiForm Procure opportunities browse and filter interface'],
    },
  ],
  prohibitedClaims: [
    {
      id: 'no-bbbee-matching',
      pattern: 'match b-bbee levels|matches b-bbee levels|b-bbee opportunity matching|match bbbee levels|bbbee matching',
      reason: 'AiForm Procure does not match opportunities to a supplier’s B-BBEE level.',
      replacementGuidance: 'Describe the supported industry, province, and closing-date browsing fields only.',
    },
    {
      id: 'no-verified-language',
      pattern: 'verified buyer|verified buyers|verified rfq|verified rfqs|verified network',
      reason: 'The available data does not establish buyer, RFQ, or network verification.',
      replacementGuidance: 'Use “public opportunities” or “platform-posted RFQs,” and cite original sources where available.',
    },
    {
      id: 'no-unsupported-named-organisations',
      pattern: 'eskom|municipalit|parastatal',
      reason: 'Named organisations may not be claimed without a supplied source record and approval.',
      replacementGuidance: 'Use aggregate, non-identifying wording unless a source record and human approval are supplied.',
    },
    {
      id: 'no-unsupported-compliance',
      pattern: 'guaranteed compliant|eligibility guaranteed|compliance guaranteed|fully compliant suppliers',
      reason: 'The platform does not support blanket compliance, eligibility, or guarantee claims.',
      replacementGuidance: 'Offer general preparation guidance and direct readers to the original notice requirements.',
    },
  ],
  terminologyRules: [
    {
      term: 'buyer turnaround time',
      use: 'Never use for opportunity deadline analysis.',
      replacement: 'time remaining when surfaced by AiForm',
      context: 'Deadline-window and ingestion-to-close reporting.',
    },
  ],
  evidenceRequirements: [
    {
      claimCategory: 'metrics',
      requiredEvidence: ['frozen dataset extract'],
      requiresAsOfDate: true,
      requiresHumanApproval: true,
    },
    {
      claimCategory: 'named-organisations',
      requiredEvidence: ['source record'],
      requiresAsOfDate: false,
      requiresHumanApproval: true,
    },
    {
      claimCategory: 'product-capabilities',
      requiredEvidence: ['product documentation'],
      requiresAsOfDate: false,
      requiresHumanApproval: true,
    },
  ],
  defaultDisclosures: [
    {
      id: 'frozen-extract',
      disclosure: 'Figures reflect the frozen extract as of the stated time.',
      appliesWhen: ['metrics'],
    },
    {
      id: 'broad-classification',
      disclosure: 'Categories reflect AiForm’s broad classification.',
      appliesWhen: ['category breakdowns', 'metrics'],
    },
  ],
  version: 1,
};
