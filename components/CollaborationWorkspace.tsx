'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { toPng } from 'html-to-image';
import {
  CheckCircle2, Clock, Copy, Eye, History, Link2, Lock, MessageSquare,
  MonitorPlay, RotateCcw, Send, ShieldCheck, UserPlus, X,
} from 'lucide-react';
import {
  REVIEW_ROLES,
  DESIGN_STATUS_LABELS,
  DESIGN_STATUS_COLORS,
  createActivity,
  getApprovalLabel,
  getReviewLink,
  loadCollaborationState,
  saveCollaborationState,
  setDesignStatus,
  type ApprovalStatus,
  type CollaborationRole,
  type CollaborationState,
  type CommentTarget,
  type DesignStatus,
  type DesignVersion,
  type ReviewSecurity,
} from '@/lib/collaboration';

type Props = {
  projectId: string;
  designTitle: string;
  userEmail?: string;
  sourceRef: RefObject<HTMLDivElement | null>;
  currentSnapshot: unknown;
  onRestoreVersion: (snapshot: unknown) => void;
};

const TARGETS: Array<{ id: CommentTarget; label: string }> = [
  { id: 'text', label: 'Text' },
  { id: 'image', label: 'Image' },
  { id: 'cta', label: 'CTA' },
];

const APPROVALS: Array<{ id: ApprovalStatus; label: string }> = [
  { id: 'approved', label: 'Approve' },
  { id: 'changes-requested', label: 'Request changes' },
  { id: 'needs-review', label: 'Needs review' },
];

const formatTime = (value: string) => {
  try {
    return new Date(value).toLocaleString('en-ZA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return value;
  }
};

export default function CollaborationWorkspace({
  projectId,
  designTitle,
  userEmail,
  sourceRef,
  currentSnapshot,
  onRestoreVersion,
}: Props) {
  const [state, setState] = useState<CollaborationState>(() => loadCollaborationState(projectId, userEmail));
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<CollaborationRole>('reviewer');
  const [commentTarget, setCommentTarget] = useState<CommentTarget>('text');
  const [commentBody, setCommentBody] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [approvalNote, setApprovalNote] = useState('');
  const [versionSummary, setVersionSummary] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [presentationOpen, setPresentationOpen] = useState(false);
  const [presentationMode, setPresentationMode] = useState<'cinematic' | 'comparison' | 'social'>('cinematic');
  const [presentationImage, setPresentationImage] = useState('');
  const [securityDraft, setSecurityDraft] = useState<ReviewSecurity>(state.security);
  const mountedProjectRef = useRef(projectId);

  useEffect(() => {
    if (mountedProjectRef.current === projectId) return;
    mountedProjectRef.current = projectId;
    const next = loadCollaborationState(projectId, userEmail);
    setState(next);
    setSecurityDraft(next.security);
  }, [projectId, userEmail]);

  const persist = useCallback((updater: (current: CollaborationState) => CollaborationState) => {
    setState((current) => {
      const next = saveCollaborationState(updater(current));
      setSecurityDraft(next.security);
      return next;
    });
  }, []);

  const openComments = state.comments.filter((comment) => !comment.resolvedAt);
  const resolvedComments = state.comments.length - openComments.length;
  const latestApproval = state.approvals[0];
  const reviewLink = getReviewLink(projectId);

  const approvalSummary = useMemo(() => {
    const approved = state.approvals.filter((approval) => approval.status === 'approved').length;
    const changeRequests = state.approvals.filter((approval) => approval.status === 'changes-requested').length;
    return { approved, changeRequests };
  }, [state.approvals]);

  const capturePresentation = async () => {
    if (!sourceRef.current) return;
    try {
      const image = await toPng(sourceRef.current, {
        cacheBust: true,
        pixelRatio: Math.min(2, window.devicePixelRatio || 1),
        backgroundColor: '#0f172a',
      });
      setPresentationImage(image);
    } catch (error) {
      console.error('Presentation capture failed', error);
    }
  };

  const addInvite = () => {
    const email = inviteEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) return;
    persist((current) => ({
      ...current,
      collaborators: [
        {
          id: `person_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: email.split('@')[0] || 'Reviewer',
          email,
          role: inviteRole,
          invitedAt: new Date().toISOString(),
        },
        ...current.collaborators.filter((person) => person.email !== email),
      ],
      activity: [createActivity('Invite sent', `${email} added as ${inviteRole}.`), ...current.activity],
    }));
    setInviteEmail('');
  };

  const addComment = () => {
    const body = commentBody.trim();
    if (!body) return;
    persist((current) => ({
      ...current,
      comments: [{
        id: `comment_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        target: commentTarget,
        author: userEmail || 'Reviewer',
        body,
        createdAt: new Date().toISOString(),
        replies: [],
      }, ...current.comments],
      activity: [createActivity('Comment added', `New ${commentTarget} note added.`), ...current.activity],
    }));
    setCommentBody('');
  };

  const addReply = (commentId: string) => {
    const body = replyDrafts[commentId]?.trim();
    if (!body) return;
    persist((current) => ({
      ...current,
      comments: current.comments.map((comment) => comment.id === commentId ? {
        ...comment,
        replies: [{
          id: `reply_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          author: userEmail || 'Reviewer',
          body,
          createdAt: new Date().toISOString(),
        }, ...comment.replies],
      } : comment),
      activity: [createActivity('Reply added', 'A comment thread was updated.'), ...current.activity],
    }));
    setReplyDrafts((drafts) => ({ ...drafts, [commentId]: '' }));
  };

  const resolveComment = (commentId: string) => {
    persist((current) => ({
      ...current,
      comments: current.comments.map((comment) => comment.id === commentId ? { ...comment, resolvedAt: new Date().toISOString() } : comment),
      activity: [createActivity('Comment resolved', 'A review note was marked resolved.'), ...current.activity],
    }));
  };

  const setApproval = (status: ApprovalStatus) => {
    persist((current) => ({
      ...current,
      approvals: [{
        id: `approval_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        reviewer: userEmail || 'Reviewer',
        status,
        note: approvalNote.trim(),
        versionId: current.versions[0]?.id,
        createdAt: new Date().toISOString(),
      }, ...current.approvals],
      activity: [createActivity(getApprovalLabel(status), approvalNote.trim() || 'Approval status updated.'), ...current.activity],
    }));
    setApprovalNote('');
  };

  const saveVersion = () => {
    const summary = versionSummary.trim() || `Version ${state.versions.length + 1}`;
    persist((current) => ({
      ...current,
      versions: [{
        id: `version_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        summary,
        createdAt: new Date().toISOString(),
        snapshot: currentSnapshot,
      }, ...current.versions].slice(0, 12),
      activity: [createActivity('Version saved', summary), ...current.activity],
    }));
    setVersionSummary('');
  };

  const restoreVersion = (version: DesignVersion) => {
    onRestoreVersion(version.snapshot);
    persist((current) => ({
      ...current,
      activity: [createActivity('Version restored', version.summary), ...current.activity],
    }));
  };

  const saveSecurity = () => {
    persist((current) => ({
      ...current,
      security: securityDraft,
      activity: [createActivity('Review security updated', `${securityDraft.visibility} review link settings saved.`), ...current.activity],
    }));
  };

  const copyReviewLink = async () => {
    try {
      await navigator.clipboard.writeText(reviewLink);
      setCopyStatus('Review link copied');
    } catch {
      setCopyStatus('Copy failed. Select the link manually.');
    }
    window.setTimeout(() => setCopyStatus(''), 2200);
  };

  const openPresentation = () => {
    setPresentationOpen(true);
    void capturePresentation();
    persist((current) => ({
      ...current,
      activity: [createActivity('Presentation opened', `${presentationMode} preview started.`), ...current.activity],
    }));
  };

  return (
    <section className="collab-workspace">
      <div className="collab-hero">
        <div>
          <p className="collab-kicker">Creative Workspace</p>
          <h3>Collaboration and client review</h3>
          <p>Invite reviewers, collect comments, track approvals, and protect review links without leaving the editor.</p>
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          {/* Design status badge + selector */}
          <div className={`collab-status ${DESIGN_STATUS_COLORS[state.designStatus]}`}>
            <span>{DESIGN_STATUS_LABELS[state.designStatus]}</span>
            <small>{latestApproval ? getApprovalLabel(latestApproval.status) : 'No approvals yet'}</small>
          </div>
          <div className="flex flex-wrap gap-1.5 justify-end">
            {(['draft', 'in-review', 'approved', 'archived'] as DesignStatus[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setState(setDesignStatus(state, s, userEmail))}
                className={`collab-status-btn ${state.designStatus === s ? 'is-active' : ''}`}
              >
                {DESIGN_STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="collab-metrics">
        <div><strong>{state.collaborators.length}</strong><span>People</span></div>
        <div><strong>{openComments.length}</strong><span>Open comments</span></div>
        <div><strong>{approvalSummary.approved}</strong><span>Approvals</span></div>
        <div><strong>{state.versions.length}</strong><span>Versions</span></div>
      </div>

      <div className="collab-grid">
        <article className="collab-card">
          <div className="collab-card-title"><UserPlus className="h-4 w-4" /><span>Invite system</span></div>
          <div className="collab-invite-row">
            <input value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="client@example.com" />
            <select value={inviteRole} onChange={(event) => setInviteRole(event.target.value as CollaborationRole)}>
              {REVIEW_ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
            </select>
            <button type="button" onClick={addInvite}><Send className="h-4 w-4" />Invite</button>
          </div>
          <div className="collab-people-list">
            {state.collaborators.map((person) => (
              <div key={person.id}>
                <span>{person.name.slice(0, 2).toUpperCase()}</span>
                <p><strong>{person.email}</strong><small>{person.role} | invited {formatTime(person.invitedAt)}</small></p>
              </div>
            ))}
          </div>
        </article>

        <article className="collab-card">
          <div className="collab-card-title"><ShieldCheck className="h-4 w-4" /><span>Approval workflow</span></div>
          <textarea value={approvalNote} onChange={(event) => setApprovalNote(event.target.value)} placeholder="Optional approval note..." />
          <div className="collab-approval-actions">
            {APPROVALS.map((approval) => (
              <button key={approval.id} type="button" onClick={() => setApproval(approval.id)} className={`collab-approval-${approval.id}`}>
                {approval.label}
              </button>
            ))}
          </div>
          <div className="collab-approval-list">
            {state.approvals.slice(0, 4).map((approval) => (
              <p key={approval.id}><strong>{getApprovalLabel(approval.status)}</strong><span>{approval.reviewer} | {formatTime(approval.createdAt)}</span></p>
            ))}
          </div>
        </article>

        <article className="collab-card collab-wide">
          <div className="collab-card-title"><MessageSquare className="h-4 w-4" /><span>Comments</span></div>
          <div className="collab-comment-compose">
            <div className="collab-targets">
              {TARGETS.map((target) => (
                <button key={target.id} type="button" className={commentTarget === target.id ? 'is-active' : ''} onClick={() => setCommentTarget(target.id)}>
                  {target.label}
                </button>
              ))}
            </div>
            <textarea value={commentBody} onChange={(event) => setCommentBody(event.target.value)} placeholder="Add a client note or team comment..." />
            <button type="button" onClick={addComment}><MessageSquare className="h-4 w-4" />Add comment</button>
          </div>
          <div className="collab-comments">
            {state.comments.length === 0 ? (
              <p className="collab-empty-line">No comments yet. Add notes on text, image, or CTA areas.</p>
            ) : state.comments.map((comment) => (
              <div key={comment.id} className={comment.resolvedAt ? 'is-resolved' : ''}>
                <header>
                  <span>{comment.target}</span>
                  <small>{comment.author} | {formatTime(comment.createdAt)}</small>
                </header>
                <p>{comment.body}</p>
                {comment.replies.map((reply) => (
                  <blockquote key={reply.id}>{reply.body}<small>{reply.author} | {formatTime(reply.createdAt)}</small></blockquote>
                ))}
                {!comment.resolvedAt && (
                  <div className="collab-reply-row">
                    <input value={replyDrafts[comment.id] ?? ''} onChange={(event) => setReplyDrafts((drafts) => ({ ...drafts, [comment.id]: event.target.value }))} placeholder="Reply..." />
                    <button type="button" onClick={() => addReply(comment.id)}>Reply</button>
                    <button type="button" onClick={() => resolveComment(comment.id)}>Resolve</button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="collab-muted">{resolvedComments} resolved comment{resolvedComments === 1 ? '' : 's'}</p>
        </article>

        <article className="collab-card">
          <div className="collab-card-title"><History className="h-4 w-4" /><span>Version history</span></div>
          <div className="collab-version-save">
            <input value={versionSummary} onChange={(event) => setVersionSummary(event.target.value)} placeholder="Summary of changes" />
            <button type="button" onClick={saveVersion}><Clock className="h-4 w-4" />Save version</button>
          </div>
          <div className="collab-version-list">
            {state.versions.length === 0 ? <p className="collab-empty-line">No saved versions yet.</p> : state.versions.map((version) => (
              <div key={version.id}>
                <p><strong>{version.summary}</strong><small>{formatTime(version.createdAt)}</small></p>
                <button type="button" onClick={() => restoreVersion(version)}><RotateCcw className="h-4 w-4" />Restore</button>
              </div>
            ))}
          </div>
        </article>

        <article className="collab-card">
          <div className="collab-card-title"><Lock className="h-4 w-4" /><span>Sharing security</span></div>
          <div className="collab-security-grid">
            <label><span>Visibility</span><select value={securityDraft.visibility} onChange={(event) => setSecurityDraft((current) => ({ ...current, visibility: event.target.value as 'private' | 'public' }))}><option value="private">Private review</option><option value="public">Public review</option></select></label>
            <label><span>Expires</span><input type="date" value={securityDraft.expiresAt} onChange={(event) => setSecurityDraft((current) => ({ ...current, expiresAt: event.target.value }))} /></label>
            <label className="collab-checkbox"><input type="checkbox" checked={securityDraft.passwordEnabled} onChange={() => setSecurityDraft((current) => ({ ...current, passwordEnabled: !current.passwordEnabled }))} /><span>Password protected</span></label>
            <input value={securityDraft.passwordHint ?? ''} onChange={(event) => setSecurityDraft((current) => ({ ...current, passwordHint: event.target.value }))} placeholder="Password hint or note" />
          </div>
          <div className="collab-link-row">
            <button type="button" onClick={copyReviewLink}><Copy className="h-4 w-4" />Copy review link</button>
            <button type="button" onClick={saveSecurity}><ShieldCheck className="h-4 w-4" />Save security</button>
          </div>
          <p className="collab-muted"><Link2 className="h-3.5 w-3.5" /> {reviewLink}</p>
          {copyStatus && <p className="collab-toast">{copyStatus}</p>}
        </article>

        <article className="collab-card">
          <div className="collab-card-title"><MonitorPlay className="h-4 w-4" /><span>Presentation mode</span></div>
          <div className="collab-presentation-modes">
            {(['cinematic', 'comparison', 'social'] as const).map((mode) => (
              <button key={mode} type="button" className={presentationMode === mode ? 'is-active' : ''} onClick={() => setPresentationMode(mode)}>
                {mode === 'cinematic' ? 'Cinematic' : mode === 'comparison' ? 'Before/After' : 'Social simulation'}
              </button>
            ))}
          </div>
          <button type="button" className="collab-present-button" onClick={openPresentation}><Eye className="h-4 w-4" />Open presentation</button>
        </article>

        <article className="collab-card">
          <div className="collab-card-title"><Clock className="h-4 w-4" /><span>Activity timeline</span></div>
          <div className="collab-timeline">
            {state.activity.slice(0, 8).map((activity) => (
              <div key={activity.id}><strong>{activity.label}</strong><span>{activity.detail}</span><small>{formatTime(activity.createdAt)}</small></div>
            ))}
          </div>
        </article>
      </div>

      {presentationOpen && (
        <div className="collab-presentation-layer" role="dialog" aria-modal="true" aria-label="Presentation mode">
          <button type="button" className="collab-presentation-close" onClick={() => setPresentationOpen(false)} aria-label="Close presentation"><X className="h-5 w-5" /></button>
          <div className={`collab-presentation-frame collab-presentation-${presentationMode}`}>
            <div className="collab-presentation-meta">
              <span>{presentationMode === 'social' ? 'Social simulation' : presentationMode === 'comparison' ? 'Before / After' : 'Cinematic review'}</span>
              <strong>{designTitle}</strong>
            </div>
            {presentationImage ? <img src={presentationImage} alt={`${designTitle} presentation preview`} /> : <div className="collab-presentation-empty">Preparing preview...</div>}
            {presentationMode === 'social' && <div className="collab-social-shell"><span>@brand</span><p>{designTitle}</p><button>Learn more</button></div>}
            {presentationMode === 'comparison' && <div className="collab-comparison-divider"><span>After</span></div>}
          </div>
        </div>
      )}
    </section>
  );
}
