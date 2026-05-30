'use client';

import { useEffect, useState } from 'react';
import {
  loadCollaborationSummaries,
  getCollaborationCounts,
  getTotalOpenComments,
  loadCollaborationState,
  DESIGN_STATUS_LABELS,
  type CollaborationSummary,
  type ActivityEvent,
} from '@/lib/collaboration';

// ── Types ─────────────────────────────────────────────────────────

interface Props {
  userEmail?: string;
  maxEvents?: number;
  compact?: boolean;
}

interface AggregatedEvent extends ActivityEvent {
  projectId: string;
  projectTitle: string;
}

// ── Helpers ────────────────────────────────────────────────────────

function formatTime(iso: string): string {
  try {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60_000);
    if (mins < 2)  return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24)  return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return days === 1 ? 'Yesterday' : `${days}d ago`;
  } catch { return ''; }
}

function eventIcon(label: string): string {
  const l = label.toLowerCase();
  if (l.includes('approv'))        return '✅';
  if (l.includes('changes'))       return '↩️';
  if (l.includes('comment'))       return '💬';
  if (l.includes('reply'))         return '↪️';
  if (l.includes('version'))       return '📌';
  if (l.includes('restore'))       return '🔄';
  if (l.includes('invite'))        return '👤';
  if (l.includes('share') || l.includes('link'))   return '🔗';
  if (l.includes('present'))       return '🖥️';
  if (l.includes('status'))        return '🏷️';
  if (l.includes('security'))      return '🔒';
  if (l.includes('workspace') || l.includes('created')) return '🆕';
  return '✦';
}

// ── Status pill ───────────────────────────────────────────────────

function StatusPill({ status }: { status: CollaborationSummary['designStatus'] }) {
  const map: Record<string, string> = {
    draft:       'activity-pill-draft',
    'in-review': 'activity-pill-review',
    approved:    'activity-pill-approved',
    archived:    'activity-pill-archived',
  };
  return (
    <span className={`activity-status-pill ${map[status] ?? ''}`}>
      {DESIGN_STATUS_LABELS[status]}
    </span>
  );
}

// ── Main component ────────────────────────────────────────────────

export default function ActivityFeed({ userEmail: _userEmail, maxEvents = 20, compact = false }: Props) {
  const [summaries, setSummaries]   = useState<CollaborationSummary[]>([]);
  const [events, setEvents]         = useState<AggregatedEvent[]>([]);
  const [counts, setCounts]         = useState({ draft: 0, 'in-review': 0, approved: 0, archived: 0 });
  const [openComments, setOpen]     = useState(0);
  const [activeTab, setTab]         = useState<'activity' | 'projects'>('activity');

  useEffect(() => {
    const s = loadCollaborationSummaries();
    setSummaries(s);
    setCounts(getCollaborationCounts());
    setOpen(getTotalOpenComments());

    // Aggregate events from all projects (load only if there are summaries)
    const allEvents: AggregatedEvent[] = [];
    for (const summary of s.slice(0, 15)) {
      try {
        const state = loadCollaborationState(summary.id);
        for (const evt of state.activity.slice(0, 5)) {
          allEvents.push({ ...evt, projectId: summary.id, projectTitle: summary.designTitle });
        }
      } catch { /* skip corrupted entries */ }
    }
    allEvents.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    setEvents(allEvents.slice(0, maxEvents));
  }, [maxEvents]);

  if (compact) {
    return (
      <div className="activity-feed-compact space-y-2">
        {events.slice(0, 5).length === 0 ? (
          <p className="text-xs text-slate-500">No recent activity.</p>
        ) : events.slice(0, 5).map((evt) => (
          <div key={evt.id} className="activity-feed-row-compact">
            <span className="activity-icon-sm" aria-hidden="true">{eventIcon(evt.label)}</span>
            <div className="min-w-0">
              <p className="activity-label-sm">{evt.label}</p>
              <p className="activity-project-sm truncate">{evt.projectTitle}</p>
            </div>
            <span className="activity-time-sm shrink-0">{formatTime(evt.createdAt)}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="activity-feed space-y-5">
      {/* Summary counts */}
      <div className="activity-counts-grid">
        <div className="activity-count-card">
          <span className="activity-count-number activity-count-review">{counts['in-review']}</span>
          <span className="activity-count-label">In review</span>
        </div>
        <div className="activity-count-card">
          <span className="activity-count-number activity-count-approved">{counts.approved}</span>
          <span className="activity-count-label">Approved</span>
        </div>
        <div className="activity-count-card">
          <span className="activity-count-number activity-count-comments">{openComments}</span>
          <span className="activity-count-label">Open comments</span>
        </div>
        <div className="activity-count-card">
          <span className="activity-count-number">{summaries.length}</span>
          <span className="activity-count-label">Total projects</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="activity-tabs">
        <button
          type="button"
          onClick={() => setTab('activity')}
          className={`activity-tab ${activeTab === 'activity' ? 'is-active' : ''}`}
        >
          Activity
        </button>
        <button
          type="button"
          onClick={() => setTab('projects')}
          className={`activity-tab ${activeTab === 'projects' ? 'is-active' : ''}`}
        >
          Projects <span className="activity-tab-count">{summaries.length}</span>
        </button>
      </div>

      {/* Activity timeline */}
      {activeTab === 'activity' && (
        <div className="activity-timeline">
          {events.length === 0 ? (
            <div className="activity-empty">
              <span className="text-2xl">✦</span>
              <p>No workspace activity yet.</p>
              <p>Create a design and open the Collaborate tab to start.</p>
            </div>
          ) : events.map((evt, i) => (
            <div key={`${evt.id}-${i}`} className="activity-event">
              <div className="activity-event-dot" aria-hidden="true">
                <span>{eventIcon(evt.label)}</span>
              </div>
              <div className="activity-event-content">
                <p className="activity-event-label">{evt.label}</p>
                <p className="activity-event-detail">{evt.detail}</p>
                <div className="activity-event-meta">
                  <span className="activity-event-project">{evt.projectTitle}</span>
                  <span className="activity-event-time">{formatTime(evt.createdAt)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Projects list */}
      {activeTab === 'projects' && (
        <div className="activity-projects">
          {summaries.length === 0 ? (
            <div className="activity-empty">
              <span className="text-2xl">📂</span>
              <p>No collaboration projects yet.</p>
            </div>
          ) : summaries.map((s) => (
            <div key={s.id} className="activity-project-row">
              <div className="min-w-0 flex-1">
                <p className="activity-project-name">{s.designTitle}</p>
                <div className="flex items-center gap-2 mt-1">
                  <StatusPill status={s.designStatus} />
                  {s.openComments > 0 && (
                    <span className="activity-open-comments">
                      {s.openComments} comment{s.openComments !== 1 ? 's' : ''}
                    </span>
                  )}
                  {s.collaboratorCount > 0 && (
                    <span className="activity-collaborator-count">
                      {s.collaboratorCount} {s.collaboratorCount === 1 ? 'person' : 'people'}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <span className="activity-project-time">{formatTime(s.updatedAt)}</span>
                <a
                  href={`/share/${s.id}?review=1`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="activity-review-link"
                >
                  Review →
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
