export type CollaborationRole = 'owner' | 'editor' | 'reviewer' | 'viewer';
export type ApprovalStatus = 'needs-review' | 'approved' | 'changes-requested';
export type CommentTarget = 'text' | 'image' | 'cta' | 'campaign' | 'general';
export type DesignStatus = 'draft' | 'in-review' | 'approved' | 'archived';
export type ReviewVisibility = 'private' | 'public';

export type Collaborator = {
  id: string;
  name: string;
  email: string;
  role: CollaborationRole;
  invitedAt: string;
  lastActiveAt?: string;
};

export type ReviewCommentReply = {
  id: string;
  author: string;
  body: string;
  createdAt: string;
};

export type ReviewComment = {
  id: string;
  target: CommentTarget;
  author: string;
  body: string;
  createdAt: string;
  resolvedAt?: string;
  replies: ReviewCommentReply[];
};

export type ApprovalRecord = {
  id: string;
  reviewer: string;
  status: ApprovalStatus;
  note?: string;
  versionId?: string;
  createdAt: string;
};

export type DesignVersion = {
  id: string;
  summary: string;
  createdAt: string;
  snapshot: unknown;
};

export type ReviewSecurity = {
  visibility: ReviewVisibility;
  expiresAt: string;
  passwordEnabled: boolean;
  passwordHint?: string;
};

export type ActivityEvent = {
  id: string;
  label: string;
  detail: string;
  createdAt: string;
};

export type CollaborationState = {
  id: string;
  /** The project/design name for use in the review page. */
  designTitle?: string;
  /** Current workflow status of the design. */
  designStatus: DesignStatus;
  collaborators: Collaborator[];
  comments: ReviewComment[];
  approvals: ApprovalRecord[];
  versions: DesignVersion[];
  security: ReviewSecurity;
  activity: ActivityEvent[];
  updatedAt: string;
};

/** Lightweight per-project summary stored in a single index key. */
export type CollaborationSummary = {
  id: string;
  designTitle: string;
  designStatus: DesignStatus;
  openComments: number;
  lastApprovalStatus?: ApprovalStatus;
  collaboratorCount: number;
  updatedAt: string;
};

const STORAGE_PREFIX = 'ads_collaboration';
const SUMMARY_INDEX_KEY = 'ads_collaboration_index';

export const REVIEW_ROLES: CollaborationRole[] = ['owner', 'editor', 'reviewer', 'viewer'];

export const DESIGN_STATUS_LABELS: Record<DesignStatus, string> = {
  draft:       'Draft',
  'in-review': 'In review',
  approved:    'Approved',
  archived:    'Archived',
};

export const DESIGN_STATUS_COLORS: Record<DesignStatus, string> = {
  draft:       'collab-status-draft',
  'in-review': 'collab-status-in-review',
  approved:    'collab-status-approved',
  archived:    'collab-status-archived',
};

export const DEFAULT_REVIEW_SECURITY: ReviewSecurity = {
  visibility: 'private',
  expiresAt: '',
  passwordEnabled: false,
  passwordHint: '',
};

export function collaborationStorageKey(id: string) {
  return `${STORAGE_PREFIX}_${id}`;
}

export function createActivity(label: string, detail: string): ActivityEvent {
  return {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label,
    detail,
    createdAt: new Date().toISOString(),
  };
}

export function createInitialCollaborationState(id: string, ownerEmail?: string, designTitle?: string): CollaborationState {
  const now = new Date().toISOString();
  return {
    id,
    designTitle: designTitle ?? 'Untitled design',
    designStatus: 'draft',
    collaborators: ownerEmail ? [{
      id: `person_${Date.now()}`,
      name: ownerEmail.split('@')[0] || 'Owner',
      email: ownerEmail,
      role: 'owner',
      invitedAt: now,
      lastActiveAt: now,
    }] : [],
    comments: [],
    approvals: [],
    versions: [],
    security: DEFAULT_REVIEW_SECURITY,
    activity: [createActivity('Workspace created', 'Client review workspace is ready.')],
    updatedAt: now,
  };
}

export function loadCollaborationState(id: string, ownerEmail?: string, designTitle?: string): CollaborationState {
  if (typeof window === 'undefined') return createInitialCollaborationState(id, ownerEmail, designTitle);
  try {
    const raw = localStorage.getItem(collaborationStorageKey(id));
    const state = raw ? JSON.parse(raw) as CollaborationState : createInitialCollaborationState(id, ownerEmail, designTitle);
    // Back-fill missing designStatus field for older records
    if (!state.designStatus) state.designStatus = 'draft';
    if (!state.designTitle && designTitle) state.designTitle = designTitle;
    return state;
  } catch {
    return createInitialCollaborationState(id, ownerEmail, designTitle);
  }
}

export function saveCollaborationState(state: CollaborationState): CollaborationState {
  const next = { ...state, updatedAt: new Date().toISOString() };
  if (typeof window !== 'undefined') {
    localStorage.setItem(collaborationStorageKey(next.id), JSON.stringify(next));
    // Update the summary index for dashboard queries
    updateSummaryIndex(next);
  }
  return next;
}

/** Update the lightweight summary index used by dashboard overview queries. */
function updateSummaryIndex(state: CollaborationState): void {
  try {
    const raw = localStorage.getItem(SUMMARY_INDEX_KEY);
    const index: Record<string, CollaborationSummary> = raw ? JSON.parse(raw) : {};
    const openComments = state.comments.filter((c) => !c.resolvedAt).length;
    index[state.id] = {
      id: state.id,
      designTitle: state.designTitle ?? 'Untitled design',
      designStatus: state.designStatus,
      openComments,
      lastApprovalStatus: state.approvals[0]?.status,
      collaboratorCount: state.collaborators.length,
      updatedAt: state.updatedAt,
    };
    localStorage.setItem(SUMMARY_INDEX_KEY, JSON.stringify(index));
  } catch { /* storage full */ }
}

/** Update the design status and persist. */
export function setDesignStatus(state: CollaborationState, status: DesignStatus, userEmail?: string): CollaborationState {
  const label = DESIGN_STATUS_LABELS[status];
  const next: CollaborationState = {
    ...state,
    designStatus: status,
    activity: [createActivity('Status changed', `Design marked as "${label}".`), ...state.activity],
  };
  if (status === 'in-review') {
    next.security = { ...state.security, visibility: 'public' };
  }
  return saveCollaborationState(next);
}

/** Load all collaboration summaries for a user's projects. */
export function loadCollaborationSummaries(): CollaborationSummary[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SUMMARY_INDEX_KEY);
    if (!raw) return [];
    return Object.values(JSON.parse(raw) as Record<string, CollaborationSummary>)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

/** Convenience: how many projects are currently in each status. */
export function getCollaborationCounts(): Record<DesignStatus, number> {
  const summaries = loadCollaborationSummaries();
  const counts: Record<DesignStatus, number> = { draft: 0, 'in-review': 0, approved: 0, archived: 0 };
  for (const s of summaries) {
    counts[s.designStatus] = (counts[s.designStatus] ?? 0) + 1;
  }
  return counts;
}

/** Get all open comments across all projects for dashboard. */
export function getTotalOpenComments(): number {
  return loadCollaborationSummaries().reduce((sum, s) => sum + s.openComments, 0);
}

export function getApprovalLabel(status: ApprovalStatus) {
  if (status === 'approved') return 'Approved';
  if (status === 'changes-requested') return 'Changes requested';
  return 'Needs review';
}

export function getReviewLink(id: string) {
  if (typeof window === 'undefined') return `/share/${id}?review=1`;
  return `${window.location.origin}/share/${id}?review=1`;
}
