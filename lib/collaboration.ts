export type CollaborationRole = 'owner' | 'editor' | 'reviewer' | 'viewer';
export type ApprovalStatus = 'needs-review' | 'approved' | 'changes-requested';
export type CommentTarget = 'text' | 'image' | 'cta';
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
  collaborators: Collaborator[];
  comments: ReviewComment[];
  approvals: ApprovalRecord[];
  versions: DesignVersion[];
  security: ReviewSecurity;
  activity: ActivityEvent[];
  updatedAt: string;
};

const STORAGE_PREFIX = 'ads_collaboration';

export const REVIEW_ROLES: CollaborationRole[] = ['owner', 'editor', 'reviewer', 'viewer'];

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

export function createInitialCollaborationState(id: string, ownerEmail?: string): CollaborationState {
  const now = new Date().toISOString();
  return {
    id,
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

export function loadCollaborationState(id: string, ownerEmail?: string): CollaborationState {
  if (typeof window === 'undefined') return createInitialCollaborationState(id, ownerEmail);
  try {
    const raw = localStorage.getItem(collaborationStorageKey(id));
    return raw ? JSON.parse(raw) as CollaborationState : createInitialCollaborationState(id, ownerEmail);
  } catch {
    return createInitialCollaborationState(id, ownerEmail);
  }
}

export function saveCollaborationState(state: CollaborationState): CollaborationState {
  const next = { ...state, updatedAt: new Date().toISOString() };
  if (typeof window !== 'undefined') {
    localStorage.setItem(collaborationStorageKey(next.id), JSON.stringify(next));
  }
  return next;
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
