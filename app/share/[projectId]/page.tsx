'use client';

import { use, useCallback, useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { CheckCircle2, Copy, Download, Link2, MessageSquare, Send, Share2, XCircle } from 'lucide-react';
import { getShare, setShareVisibility, shareUrl, type SharedDesign } from '@/lib/shareStorage';
import {
  loadCollaborationState,
  saveCollaborationState,
  setDesignStatus,
  createActivity,
  getApprovalLabel,
  DESIGN_STATUS_LABELS,
  DESIGN_STATUS_COLORS,
  type CollaborationState,
  type ApprovalStatus,
  type CommentTarget,
} from '@/lib/collaboration';
import { SOCIAL_PLATFORMS } from '@/components/SocialPlatformIcons';

// ── Helpers ────────────────────────────────────────────────────────

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleString('en-ZA', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    });
  } catch { return iso; }
}

// ── Status badge ───────────────────────────────────────────────────

function StatusBadge({ collab }: { collab: CollaborationState }) {
  const label = DESIGN_STATUS_LABELS[collab.designStatus];
  return (
    <span className={`review-status-badge collab-status-${collab.designStatus}`}>
      {label}
    </span>
  );
}

// ── Client review panel ────────────────────────────────────────────

function ClientReviewPanel({
  projectId,
  designTitle,
  reviewerName,
}: {
  projectId: string;
  designTitle: string;
  reviewerName: string;
}) {
  const [collab, setCollab] = useState<CollaborationState>(() =>
    loadCollaborationState(projectId, undefined, designTitle)
  );
  const [commentBody, setCommentBody]     = useState('');
  const [commentTarget, setCommentTarget] = useState<CommentTarget>('general');
  const [approvalNote, setApprovalNote]   = useState('');
  const [replyDrafts, setReplyDrafts]     = useState<Record<string, string>>({});
  const [submitted, setSubmitted]         = useState(false);

  const persist = useCallback((updater: (s: CollaborationState) => CollaborationState) => {
    setCollab((prev) => saveCollaborationState(updater(prev)));
  }, []);

  const openComments  = collab.comments.filter((c) => !c.resolvedAt);
  const latestApproval = collab.approvals[0];

  const submitComment = () => {
    const body = commentBody.trim();
    if (!body) return;
    persist((s) => ({
      ...s,
      comments: [{
        id:        `comment_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        target:    commentTarget,
        author:    reviewerName,
        body,
        createdAt: new Date().toISOString(),
        replies:   [],
      }, ...s.comments],
      activity: [createActivity('Comment added', `${reviewerName} left a comment.`), ...s.activity],
    }));
    setCommentBody('');
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 2500);
  };

  const submitReply = (commentId: string) => {
    const body = replyDrafts[commentId]?.trim();
    if (!body) return;
    persist((s) => ({
      ...s,
      comments: s.comments.map((c) => c.id === commentId
        ? { ...c, replies: [{ id: `reply_${Date.now()}`, author: reviewerName, body, createdAt: new Date().toISOString() }, ...c.replies] }
        : c),
      activity: [createActivity('Reply added', `${reviewerName} replied to a comment.`), ...s.activity],
    }));
    setReplyDrafts((d) => ({ ...d, [commentId]: '' }));
  };

  const submitApproval = (status: ApprovalStatus) => {
    persist((s) => {
      const next: CollaborationState = {
        ...s,
        approvals: [{
          id:        `approval_${Date.now()}`,
          reviewer:  reviewerName,
          status,
          note:      approvalNote.trim(),
          createdAt: new Date().toISOString(),
        }, ...s.approvals],
        activity: [createActivity(getApprovalLabel(status), `${reviewerName}: ${approvalNote.trim() || 'No note.'}`), ...s.activity],
      };
      // Auto-update design status on approval
      if (status === 'approved') next.designStatus = 'approved';
      if (status === 'changes-requested') next.designStatus = 'in-review';
      return next;
    });
    setApprovalNote('');
  };

  const TARGETS: Array<{ id: CommentTarget; label: string }> = [
    { id: 'general', label: 'General' },
    { id: 'text',    label: 'Copy/Text' },
    { id: 'image',   label: 'Image' },
    { id: 'cta',     label: 'CTA' },
  ];

  return (
    <div className="review-panel space-y-6">
      {/* Status row */}
      <div className="review-panel-header">
        <div>
          <h2 className="review-panel-title">Client review</h2>
          <p className="review-panel-subtitle">Leave comments, request changes, or approve this design.</p>
        </div>
        {collab && <StatusBadge collab={collab} />}
      </div>

      {/* Latest approval state */}
      {latestApproval && (
        <div className={`review-approval-banner review-approval-${latestApproval.status}`}>
          <div className="flex items-center gap-2">
            {latestApproval.status === 'approved'
              ? <CheckCircle2 className="h-4 w-4 shrink-0" />
              : <XCircle className="h-4 w-4 shrink-0" />}
            <div>
              <p className="text-sm font-semibold">{getApprovalLabel(latestApproval.status)}</p>
              {latestApproval.note && <p className="mt-0.5 text-xs opacity-80">{latestApproval.note}</p>}
              <p className="mt-0.5 text-[0.65rem] opacity-60">{latestApproval.reviewer} · {formatTime(latestApproval.createdAt)}</p>
            </div>
          </div>
        </div>
      )}

      {/* Approval actions */}
      <div className="review-section">
        <p className="review-section-label">Your verdict</p>
        <textarea
          value={approvalNote}
          onChange={(e) => setApprovalNote(e.target.value)}
          placeholder="Add a note for the designer (optional)…"
          className="review-textarea"
          rows={2}
        />
        <div className="review-approval-actions">
          <button
            type="button"
            onClick={() => submitApproval('approved')}
            className="review-btn-approve"
          >
            <CheckCircle2 className="h-4 w-4" />
            Approve
          </button>
          <button
            type="button"
            onClick={() => submitApproval('changes-requested')}
            className="review-btn-changes"
          >
            <XCircle className="h-4 w-4" />
            Request changes
          </button>
        </div>
      </div>

      {/* Comment compose */}
      <div className="review-section">
        <p className="review-section-label">Leave a comment</p>
        <div className="review-target-row">
          {TARGETS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setCommentTarget(t.id)}
              className={`review-target-btn ${commentTarget === t.id ? 'is-active' : ''}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <textarea
          value={commentBody}
          onChange={(e) => setCommentBody(e.target.value)}
          placeholder="What do you think about this design?"
          className="review-textarea"
          rows={3}
        />
        <button
          type="button"
          onClick={submitComment}
          disabled={!commentBody.trim()}
          className="review-submit-btn"
        >
          <Send className="h-3.5 w-3.5" />
          {submitted ? 'Comment sent!' : 'Send comment'}
        </button>
      </div>

      {/* Comment thread */}
      {openComments.length > 0 && (
        <div className="review-section">
          <p className="review-section-label">
            {openComments.length} open comment{openComments.length !== 1 ? 's' : ''}
          </p>
          <div className="review-comments">
            {openComments.map((comment) => (
              <div key={comment.id} className="review-comment">
                <div className="review-comment-header">
                  <span className="review-comment-target">{comment.target}</span>
                  <span className="review-comment-author">{comment.author}</span>
                  <span className="review-comment-time">{formatTime(comment.createdAt)}</span>
                </div>
                <p className="review-comment-body">{comment.body}</p>

                {/* Replies */}
                {comment.replies.map((reply) => (
                  <div key={reply.id} className="review-reply">
                    <span className="review-comment-author">{reply.author}</span>
                    <span className="review-comment-time">{formatTime(reply.createdAt)}</span>
                    <p className="review-comment-body mt-1">{reply.body}</p>
                  </div>
                ))}

                {/* Reply input */}
                <div className="review-reply-row">
                  <input
                    value={replyDrafts[comment.id] ?? ''}
                    onChange={(e) => setReplyDrafts((d) => ({ ...d, [comment.id]: e.target.value }))}
                    placeholder="Reply…"
                    className="review-reply-input"
                    onKeyDown={(e) => { if (e.key === 'Enter') submitReply(comment.id); }}
                  />
                  <button
                    type="button"
                    onClick={() => submitReply(comment.id)}
                    className="review-reply-btn"
                    disabled={!replyDrafts[comment.id]?.trim()}
                  >
                    Reply
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Approval history */}
      {collab.approvals.length > 1 && (
        <div className="review-section">
          <p className="review-section-label">Approval history</p>
          <div className="space-y-2">
            {collab.approvals.slice(0, 5).map((a) => (
              <div key={a.id} className="review-history-row">
                <span className={`review-history-badge review-approval-dot-${a.status}`} />
                <span className="review-history-label">{getApprovalLabel(a.status)}</span>
                <span className="review-history-reviewer">{a.reviewer}</span>
                {a.note && <span className="review-history-note">&ldquo;{a.note}&rdquo;</span>}
                <span className="review-history-time">{formatTime(a.createdAt)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────

export default function SharePage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);

  const [design, setDesign]                         = useState<SharedDesign | null>(null);
  const [loaded, setLoaded]                         = useState(false);
  const [copyStatus, setCopyStatus]                 = useState('');
  const [nativeShareAvailable, setNativeShareAvailable] = useState(false);
  const [isReviewMode, setIsReviewMode]             = useState(false);

  useEffect(() => {
    setDesign(getShare(projectId));
    setLoaded(true);
    setNativeShareAvailable(Boolean(typeof navigator !== 'undefined' && navigator.share));
    // Detect review mode from URL param
    const params = new URLSearchParams(window.location.search);
    setIsReviewMode(params.get('review') === '1');
  }, [projectId]);

  const link    = useMemo(() => shareUrl(projectId), [projectId]);
  const caption = design?.caption ?? '';

  const copyText = useCallback(async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus(`${label} copied`);
      setTimeout(() => setCopyStatus(''), 2500);
    } catch {
      setCopyStatus('Copy failed — select text manually');
      setTimeout(() => setCopyStatus(''), 3000);
    }
  }, []);

  const handleDownload = useCallback(() => {
    if (!design?.imageUrl) return;
    const a     = document.createElement('a');
    a.href      = design.imageUrl;
    a.download  = `${(design.title ?? 'design').replace(/\s+/g, '-').toLowerCase()}.png`;
    a.click();
  }, [design]);

  const handleNativeShare = useCallback(async () => {
    try { await navigator.share({ title: design?.title ?? 'Design', text: caption, url: link }); }
    catch { /* dismissed */ }
  }, [design, caption, link]);

  const handleTogglePublic = useCallback((enabled: boolean) => {
    if (!design) return;
    const updated = setShareVisibility(projectId, enabled ? 'public' : 'private');
    if (updated) setDesign(updated);
  }, [design, projectId]);

  const directPlatforms   = SOCIAL_PLATFORMS.filter((p) => p.kind === 'direct');
  const workflowPlatforms = SOCIAL_PLATFORMS.filter((p) => p.kind === 'workflow');
  const publicEnabled     = design?.visibility === 'public';

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-cyan-400" />
      </div>
    );
  }

  if (!design) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-slate-950 px-4 text-center">
        <div className="rounded-full border border-slate-800 bg-slate-900 p-6">
          <Share2 className="h-10 w-10 text-slate-500" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-slate-100">Design not found</h1>
          <p className="mt-2 text-sm text-slate-500">This link may be private or no longer available.</p>
        </div>
        <Link href="/" className="rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-cyan-400">
          Create your own
        </Link>
      </div>
    );
  }

  // ── Review mode: clean client-facing presentation ──────────────
  if (isReviewMode) {
    return (
      <div className="review-page-shell">
        {/* Minimal header */}
        <header className="review-page-header">
          <div className="review-page-brand">
            <div className="review-page-logo">A</div>
            <span>AutoDesign Studio</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="review-page-for">Review for <strong>{design.businessName || design.title}</strong></span>
            <a
              href={`/share/${projectId}`}
              className="review-page-switch-link"
            >
              Share view
            </a>
          </div>
        </header>

        <main className="review-page-main">
          {/* Design preview */}
          <div className="review-design-column">
            <div className="review-design-card">
              {design.imageUrl ? (
                <img
                  src={design.imageUrl}
                  alt={design.title}
                  className="h-auto w-full object-contain"
                />
              ) : (
                <div className="review-design-empty">
                  <Share2 className="h-8 w-8 opacity-30" />
                  <p>No preview available</p>
                </div>
              )}
            </div>

            {/* Design info */}
            <div className="review-design-meta">
              <p className="review-design-brand">{design.businessName}</p>
              <h1 className="review-design-title">{design.title}</h1>
              {caption && (
                <p className="review-design-caption">{caption}</p>
              )}
              <div className="review-design-actions">
                {design.imageUrl && (
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="review-download-btn"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { void copyText(link, 'Link'); }}
                  className="review-copy-btn"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Copy link
                </button>
                {nativeShareAvailable && (
                  <button
                    type="button"
                    onClick={() => { void handleNativeShare(); }}
                    className="review-share-btn"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Review panel */}
          <div className="review-panel-column">
            <ClientReviewPanel
              projectId={projectId}
              designTitle={design.title}
              reviewerName={design.businessName ? `${design.businessName} reviewer` : 'Client'}
            />
          </div>
        </main>

        {copyStatus && (
          <div className="share-page-copy-toast" role="status" aria-live="polite">{copyStatus}</div>
        )}
      </div>
    );
  }

  // ── Standard share mode ────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-white/[0.06] px-6 py-4 flex items-center justify-between gap-4">
        <Link href="/" className="text-sm font-semibold text-slate-400 transition-colors hover:text-white">
          Back to AutoDesign Studio
        </Link>
        <a
          href={`/share/${projectId}?review=1`}
          className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/22 bg-cyan-400/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-400/18"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Review mode
        </a>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10">
        <div className="mb-8 lg:mb-0">
          <div className="sticky top-8 overflow-hidden rounded-2xl border border-white/[0.06] bg-slate-900/60 shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
            {design.imageUrl ? (
              <img src={design.imageUrl} alt={design.title} className="h-auto w-full object-contain" />
            ) : (
              <div className="flex aspect-square items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
                <span className="text-sm text-slate-500">No preview available</span>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-cyan-400">{design.businessName ?? 'Design'}</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-white">{design.title}</h1>
            {caption && (
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-400">{caption}</p>
            )}
          </div>

          <div className="share-page-section">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">
                  {publicEnabled ? 'Public link enabled' : 'Private'}
                </p>
                <p className="mt-1 min-w-0 truncate text-xs text-slate-400">
                  {publicEnabled ? link : 'Enable to generate a shareable URL'}
                </p>
              </div>
              <label className="share-toggle-label">
                <input type="checkbox" className="sr-only" checked={publicEnabled} onChange={(e) => handleTogglePublic(e.currentTarget.checked)} />
                <span className="share-page-toggle-track" data-checked={publicEnabled ? '' : undefined}>
                  <span className="share-page-toggle-thumb" />
                </span>
              </label>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => { void copyText(link, 'Link'); }} disabled={!publicEnabled} className="share-page-action-chip disabled:cursor-not-allowed">
                <Link2 className="h-3.5 w-3.5" />Copy link
              </button>
              <button type="button" onClick={() => { void copyText(caption, 'Caption'); }} className="share-page-action-chip">
                <Copy className="h-3.5 w-3.5" />Copy caption
              </button>
              {design.imageUrl && (
                <button type="button" onClick={handleDownload} className="share-page-action-chip">
                  <Download className="h-3.5 w-3.5" />Download
                </button>
              )}
              {nativeShareAvailable && (
                <button type="button" onClick={() => { void handleNativeShare(); }} disabled={!publicEnabled} className="share-page-action-chip share-page-action-chip--accent disabled:cursor-not-allowed">
                  <Share2 className="h-3.5 w-3.5" />Share via device
                </button>
              )}
            </div>
          </div>

          <div className="share-page-section">
            <p className="mb-3 text-sm font-semibold text-white">Share directly</p>
            <div className="share-page-platform-grid">
              {directPlatforms.map((platform) => {
                const Icon = platform.Icon;
                return (
                  <button key={platform.id} type="button" disabled={!publicEnabled} onClick={() => window.open(platform.makeUrl!(link, caption), '_blank', 'noopener,noreferrer')}
                    className="share-page-platform-card disabled:cursor-not-allowed" style={{ '--platform-color': platform.color } as CSSProperties}>
                    <span className="share-page-platform-card-icon"><Icon className="h-5 w-5" /></span>
                    <span className="share-page-platform-card-name">{platform.name}</span>
                    <span className="share-page-platform-card-action">{platform.actionLabel}</span>
                  </button>
                );
              })}
            </div>
            {!publicEnabled && <p className="mt-2 text-xs text-slate-500">Enable the public link above to unlock social sharing.</p>}
          </div>

          <div className="share-page-section">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-white">App-based workflow</p>
              <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-amber-300">Manual step</span>
            </div>
            <p className="mb-3 text-xs leading-5 text-slate-500">Download the design, copy the caption, then open the app to post.</p>
            <div className="share-page-platform-grid">
              {workflowPlatforms.map((platform) => {
                const Icon = platform.Icon;
                return (
                  <button key={platform.id} type="button" onClick={() => { void copyText(caption, `${platform.name} caption`); if (platform.openUrl) window.open(platform.openUrl, '_blank', 'noopener,noreferrer'); }}
                    className="share-page-platform-card" style={{ '--platform-color': platform.color } as CSSProperties}>
                    <span className="share-page-platform-card-icon"><Icon className="h-5 w-5" /></span>
                    <span className="share-page-platform-card-name">{platform.name}</span>
                    <span className="share-page-platform-card-action">{platform.actionLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </main>

      {copyStatus && (
        <div className="share-page-copy-toast" role="status" aria-live="polite">{copyStatus}</div>
      )}
    </div>
  );
}
