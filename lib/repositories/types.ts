export type WorkspaceRole = 'owner' | 'admin' | 'editor' | 'viewer' | 'client';
export type PlanTier = 'free' | 'creator' | 'business';

export interface WorkspaceProfessionalProfiles {
  linkedIn?: string;
  instagram?: string;
  tiktok?: string;
  facebook?: string;
  x?: string;
  pinterest?: string;
  substack?: string;
  website?: string;
  whatsapp?: string;
}

export interface Workspace {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  industry: string;
  logoPath?: string;
  color: string;
  emoji: string;
  plan: PlanTier;
  settings: {
    allowClientView: boolean;
    requireApprovals: boolean;
    brandLocked: boolean;
  };
  role: WorkspaceRole;
  userEmail: string;
  members: Array<{ email: string; name: string; role: WorkspaceRole; addedAt: string; inviteStatus: 'active'|'pending'|'declined' }>;
  isDefault: boolean;
  logoUrl?: string;
  professionalProfiles?: WorkspaceProfessionalProfiles;
  createdAt: string;
  updatedAt: string;
}

export interface BrandKitRecord {
  id: string;
  workspaceId: string;
  businessName: string;
  tagline?: string;
  industry?: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontStyle: string;
  tone?: string;
  visualStyle?: string;
  logoPath?: string;
  logoUrl?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovedClaim {
  id: string;
  claim: string;
  allowedParaphrases: string[];
  conditions: string[];
  evidenceRefs: string[];
}

export interface ProhibitedClaim {
  id: string;
  pattern: string;
  reason: string;
  replacementGuidance: string;
}

export interface TerminologyRule {
  term: string;
  use: string;
  replacement: string;
  context: string;
}

export interface EvidenceRequirement {
  claimCategory: string;
  requiredEvidence: string[];
  requiresAsOfDate: boolean;
  requiresHumanApproval: boolean;
}

export interface DefaultDisclosure {
  id: string;
  disclosure: string;
  appliesWhen: string[];
}

export interface BrandFactsRecord {
  brandKitId: string;
  workspaceId: string;
  factualSummary: string;
  approvedClaims: ApprovedClaim[];
  prohibitedClaims: ProhibitedClaim[];
  terminologyRules: TerminologyRule[];
  evidenceRequirements: EvidenceRequirement[];
  defaultDisclosures: DefaultDisclosure[];
  version: number;
  approvedBy?: string;
  approvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRecord<TSnapshot = Record<string, unknown>> {
  id: string;
  workspaceId: string;
  brandKitId?: string;
  name: string;
  designType: string;
  template: string;
  status: 'draft' | 'ready' | 'archived';
  snapshotVersion: number;
  snapshot: TSnapshot;
  generatorContext: Record<string, unknown>;
  thumbnailPath?: string;
  createdAt: string;
  updatedAt: string;
}
