import type { BrandFactsRecord, EvidenceRequirement } from '@/lib/repositories/types';

export type GenerationEvidence = {
  asOfDate?: string;
  evidenceRefs?: string[];
  humanApproved?: boolean;
  claimCategories?: string[];
};

export type GuardrailWarning = {
  code: 'PROHIBITED_CLAIM' | 'MISSING_EVIDENCE';
  message: string;
  ruleId?: string;
  claimCategory?: string;
  replacementGuidance?: string;
};

const normalize = (value: string) => value.toLocaleLowerCase().replace(/[–—]/g, '-');

const phraseMatches = (text: string, pattern: string) => {
  const alternatives = pattern.split('|').map((part) => normalize(part.trim())).filter(Boolean);
  return alternatives.some((part) => normalize(text).includes(part));
};

const missingEvidence = (requirement: EvidenceRequirement, evidence?: GenerationEvidence) => {
  const categories = evidence?.claimCategories || [];
  if (!categories.includes(requirement.claimCategory)) return false;
  if (requirement.requiresAsOfDate && !evidence?.asOfDate) return true;
  if (requirement.requiresHumanApproval && !evidence?.humanApproved) return true;
  return requirement.requiredEvidence.length > 0 && !(evidence?.evidenceRefs?.length);
};

export function evaluateBrandGuardrails(
  requestText: string,
  facts: BrandFactsRecord | null,
  evidence?: GenerationEvidence,
): GuardrailWarning[] {
  if (!facts) return [];
  const warnings: GuardrailWarning[] = facts.prohibitedClaims
    .filter((rule) => phraseMatches(requestText, rule.pattern))
    .map((rule) => ({
      code: 'PROHIBITED_CLAIM',
      ruleId: rule.id,
      message: rule.reason,
      replacementGuidance: rule.replacementGuidance,
    }));

  facts.evidenceRequirements.filter((rule) => missingEvidence(rule, evidence)).forEach((rule) => {
    warnings.push({
      code: 'MISSING_EVIDENCE',
      claimCategory: rule.claimCategory,
      message: `The request needs ${rule.requiredEvidence.join(', ')}${rule.requiresAsOfDate ? ', an as-of date' : ''}${rule.requiresHumanApproval ? ', and human approval' : ''}.`,
    });
  });
  return warnings;
}

export function brandFactsPromptContext(facts: BrandFactsRecord | null): string {
  if (!facts) return '';
  return [
    '',
    'BRAND FACTS AND ACCURACY GUARDRAILS:',
    JSON.stringify({
      version: facts.version,
      factualSummary: facts.factualSummary,
      approvedClaims: facts.approvedClaims,
      prohibitedClaims: facts.prohibitedClaims,
      terminologyRules: facts.terminologyRules,
      evidenceRequirements: facts.evidenceRequirements,
      defaultDisclosures: facts.defaultDisclosures,
    }),
    'Use only supplied facts and evidence. Never infer capabilities from the brand name, sector, tone, or visual style.',
    'Prohibited claims are hard stops. Do not soften, paraphrase, or fabricate around them.',
    'Apply every terminology rule and applicable disclosure.',
    'If required evidence is absent, do not generate the unsupported claim.',
  ].join('\n');
}
