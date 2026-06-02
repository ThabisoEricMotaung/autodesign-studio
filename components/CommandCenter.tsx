'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  buildCommandCenterSnapshot,
  type CommandCenterSnapshot,
  type CompletionItem,
  type HealthCategory,
  type ImprovementSuggestion,
  type RadarRecommendation,
  type WorkspaceTarget,
} from '@/lib/commandCenter';
import type { SavedProject } from '@/components/FlyerEditor';

interface Props {
  userEmail: string;
  workspaceId?: string;
  projects: SavedProject[];
  activeBrandKit?: { businessName?: string } | null;
  workspaceName?: string;
  onNavigate: (tab: WorkspaceTarget) => void;
  onUpgrade: () => void;
}

function ScoreRing({ score }: { score: number }) {
  return (
    <div className="radar-score-ring" style={{ '--score': `${score * 3.6}deg` } as React.CSSProperties}>
      <div>
        <strong>{score}</strong>
        <span>/ 100</span>
      </div>
    </div>
  );
}

function RecommendationCard({
  item,
  onNavigate,
}: {
  item: RadarRecommendation;
  onNavigate: Props['onNavigate'];
}) {
  return (
    <article className="radar-recommendation">
      <div>
        <h3>{item.title}</h3>
        <p>{item.explanation}</p>
      </div>
      <button type="button" onClick={() => onNavigate(item.target)}>
        {item.actionLabel}
      </button>
    </article>
  );
}

function HealthRow({ item }: { item: HealthCategory }) {
  const percentage = Math.round((item.score / item.maxScore) * 100);
  return (
    <div className="radar-health-row">
      <div className="radar-health-label">
        <span>{item.label}</span>
        <strong>{item.score} / {item.maxScore}</strong>
      </div>
      <div className="radar-progress-track" aria-label={`${item.label}: ${item.score} out of ${item.maxScore}`}>
        <span style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}

function CompletionRow({ item }: { item: CompletionItem }) {
  return (
    <li className={item.complete ? 'is-complete' : undefined}>
      <span className="radar-check" aria-hidden="true">{item.complete ? '\u2713' : ''}</span>
      <span>{item.label}</span>
    </li>
  );
}

function ImprovementRow({
  item,
  onNavigate,
}: {
  item: ImprovementSuggestion;
  onNavigate: Props['onNavigate'];
}) {
  return (
    <li>
      <span className="radar-gain">+{item.gain}</span>
      <span>{item.title}</span>
      <button type="button" onClick={() => onNavigate(item.target)}>Improve</button>
    </li>
  );
}

export default function CommandCenter({
  userEmail,
  workspaceId,
  projects,
  activeBrandKit,
  workspaceName = 'Workspace',
  onNavigate,
}: Props) {
  const [snapshot, setSnapshot] = useState<CommandCenterSnapshot | null>(null);

  const refreshSnapshot = useCallback(() => {
    setSnapshot(buildCommandCenterSnapshot(userEmail, workspaceId, projects));
  }, [projects, userEmail, workspaceId]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(refreshSnapshot);
    const interval = window.setInterval(refreshSnapshot, 1500);
    window.addEventListener('focus', refreshSnapshot);
    window.addEventListener('storage', refreshSnapshot);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshSnapshot);
      window.removeEventListener('storage', refreshSnapshot);
    };
  }, [refreshSnapshot]);

  if (!snapshot) {
    return (
      <div className="radar-loading" data-tour="overview-dashboard">
        <span />
        Loading campaign workspace...
      </div>
    );
  }

  const { health, recommendations, summary } = snapshot;

  return (
    <div className="radar-workspace" data-tour="overview-dashboard">
      <section className="radar-hero">
        <div>
          <p className="radar-eyebrow">{workspaceName}</p>
          <h1>Campaign workspace</h1>
          <p>
            {activeBrandKit?.businessName
              ? `${activeBrandKit.businessName} campaign readiness, next actions, and progress in one place.`
              : 'Track campaign readiness, next actions, and progress in one place.'}
          </p>
        </div>
        <button type="button" onClick={() => onNavigate('studio')} className="radar-primary-btn">
          Open studio
        </button>
      </section>

      <section className="radar-summary-grid" aria-label="Campaign summary">
        <div><strong>{summary.totalProjects}</strong><span>Saved designs</span></div>
        <div><strong>{summary.formatCount}</strong><span>Formats ready</span></div>
        <div><strong>{summary.scheduledCount}</strong><span>Scheduled items</span></div>
        <div><strong>{summary.sharedCount}</strong><span>Shared campaigns</span></div>
      </section>

      <div className="radar-main-grid">
        <section className="radar-panel radar-health-card" data-campaign-health-score={health.score}>
          <div className="radar-panel-heading">
            <div>
              <p className="radar-eyebrow">Campaign health score</p>
              <h2>Readiness breakdown</h2>
            </div>
            <ScoreRing score={health.score} />
          </div>
          <div className="radar-health-list">
            {health.categories.map((item) => <HealthRow key={item.id} item={item} />)}
          </div>
        </section>

        <section className="radar-panel radar-opportunity-card">
          <div className="radar-panel-heading">
            <div>
              <p className="radar-eyebrow">Opportunity radar</p>
              <h2>Recommended next steps</h2>
            </div>
            <span className="radar-count">{recommendations.length}</span>
          </div>
          <div className="radar-recommendation-list">
            {recommendations.map((item) => (
              <RecommendationCard key={item.id} item={item} onNavigate={onNavigate} />
            ))}
          </div>
        </section>
      </div>

      <div className="radar-lower-grid">
        <section className="radar-panel">
          <div className="radar-panel-heading">
            <div>
              <p className="radar-eyebrow">Completion meter</p>
              <h2>{health.completion}% complete</h2>
            </div>
            <strong className="radar-completion-value">{health.completion}%</strong>
          </div>
          <div className="radar-progress-track radar-completion-track" aria-label={`Campaign completion: ${health.completion}%`}>
            <span style={{ width: `${health.completion}%` }} />
          </div>
          <ul className="radar-checklist">
            {health.completionItems.map((item) => <CompletionRow key={item.id} item={item} />)}
          </ul>
        </section>

        <section className="radar-panel">
          <div className="radar-panel-heading">
            <div>
              <p className="radar-eyebrow">Improvement suggestions</p>
              <h2>Raise your score</h2>
            </div>
          </div>
          {health.improvements.length > 0 ? (
            <ul className="radar-improvement-list">
              {health.improvements.map((item) => (
                <ImprovementRow key={item.id} item={item} onNavigate={onNavigate} />
              ))}
            </ul>
          ) : (
            <p className="radar-complete-note">Core campaign steps are complete. Review the campaign before publishing.</p>
          )}
        </section>
      </div>
    </div>
  );
}
