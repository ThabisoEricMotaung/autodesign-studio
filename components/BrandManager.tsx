'use client';

import { useEffect, useState } from 'react';
import {
  loadBrandMemory,
  dismissRecommendation,
  refreshRecommendations,
  confidenceLabel,
  confidenceColor,
  RECOMMENDATION_ICONS,
  RECOMMENDATION_PRIORITY_LABELS,
  type BrandMemory,
  type BrandRecommendation,
  type ConfidenceBreakdown,
} from '@/lib/brandManager';

// ── Props ─────────────────────────────────────────────────────────

interface Props {
  userEmail: string;
  workspaceId?: string;
  compact?: boolean;
  onOpenStudio?: () => void;
}

// ── Micro-components ───────────────────────────────────────────────

function CircularScore({ score, size = 72 }: { score: number; size?: number }) {
  const r     = (size - 8) / 2;
  const circ  = 2 * Math.PI * r;
  const dash  = (score / 100) * circ;
  const color = confidenceColor(score);
  return (
    <svg width={size} height={size} className="bm-circular-score" style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={5} />
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none"
        stroke={color}
        strokeWidth={5}
        strokeDasharray={`${dash} ${circ - dash}`}
        strokeLinecap="round"
        style={{ transition: 'stroke-dasharray 800ms cubic-bezier(0.22,1,0.36,1)' }}
      />
    </svg>
  );
}

function BarMeter({ value, color = '#38bdf8', label }: { value: number; color?: string; label: string }) {
  return (
    <div className="bm-bar-row">
      <span className="bm-bar-label">{label}</span>
      <div className="bm-bar-track">
        <div
          className="bm-bar-fill"
          style={{ width: `${value}%`, backgroundColor: color, transition: 'width 700ms cubic-bezier(0.22,1,0.36,1)' }}
        />
      </div>
      <span className="bm-bar-value">{value}%</span>
    </div>
  );
}

function ConfidenceBreakdownPanel({ conf }: { conf: ConfidenceBreakdown }) {
  const bars = [
    { label: 'Colour consistency',  value: conf.colorConsistency,      color: '#7dd3fc' },
    { label: 'Typography',          value: conf.typographyConsistency,  color: '#a78bfa' },
    { label: 'Voice clarity',       value: conf.voiceClarity,           color: '#fbbf24' },
    { label: 'Brand lock adherence',value: conf.brandLockAdherence,     color: '#34d399' },
    { label: 'Experience',          value: conf.experienceBonus * 5,    color: '#94a3b8' },
  ];
  return (
    <div className="bm-breakdown">
      {bars.map((b) => (
        <BarMeter key={b.label} label={b.label} value={b.value} color={b.color} />
      ))}
    </div>
  );
}

function VoicePanel({ memory }: { memory: BrandMemory }) {
  const { voice } = memory;
  if (!voice.sampleCount) {
    return (
      <div className="bm-empty-micro">
        <p>Generate at least 3 designs to unlock voice analysis.</p>
      </div>
    );
  }
  return (
    <div className="bm-voice-grid">
      {/* Tone tags */}
      {voice.toneTags.length > 0 && (
        <div className="bm-voice-section">
          <p className="bm-micro-label">Detected tone</p>
          <div className="bm-tag-row">
            {voice.toneTags.map((tag) => (
              <span key={tag} className="bm-tone-tag">{tag}</span>
            ))}
          </div>
        </div>
      )}
      {/* Keywords */}
      {voice.dominantKeywords.length > 0 && (
        <div className="bm-voice-section">
          <p className="bm-micro-label">Signature keywords</p>
          <div className="bm-tag-row">
            {voice.dominantKeywords.slice(0, 6).map((kw) => (
              <span key={kw} className="bm-keyword-tag">{kw}</span>
            ))}
          </div>
        </div>
      )}
      {/* Metrics */}
      <div className="bm-voice-section">
        <p className="bm-micro-label">Copywriting patterns</p>
        <div className="bm-stat-row">
          <div className="bm-stat-cell">
            <strong>{voice.avgHeadlineWords}</strong><span>Avg headline words</span>
          </div>
          <div className="bm-stat-cell">
            <strong>{voice.avgCtaWords}</strong><span>Avg CTA words</span>
          </div>
          <div className="bm-stat-cell">
            <strong>{voice.sampleCount}</strong><span>Designs analysed</span>
          </div>
        </div>
      </div>
      {/* Top event types */}
      {voice.topEventTypes.length > 0 && (
        <div className="bm-voice-section">
          <p className="bm-micro-label">Creative speciality</p>
          <div className="bm-tag-row">
            {voice.topEventTypes.map((et, i) => (
              <span key={et} className={`bm-event-tag ${i === 0 ? 'is-top' : ''}`}>
                {i === 0 && '★ '}{et}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ColorHistoryPanel({ memory }: { memory: BrandMemory }) {
  if (!memory.colorHistory.length) {
    return <div className="bm-empty-micro"><p>No colour history yet.</p></div>;
  }
  const total = memory.colorHistory.reduce((s, r) => s + r.usageCount, 0);
  return (
    <div className="bm-color-list">
      {memory.colorHistory.slice(0, 8).map((rec) => (
        <div key={rec.color} className="bm-color-row">
          <span className="bm-color-dot" style={{ background: `linear-gradient(135deg, rgba(255,255,255,0.15), transparent)`, borderColor: 'rgba(255,255,255,0.12)' }}>
            <span style={{ background: rec.color }} />
          </span>
          <span className="bm-color-name">{rec.color}</span>
          <div className="bm-color-bar-wrap">
            <div
              className="bm-color-bar-inner"
              style={{ width: `${Math.round((rec.usageCount / total) * 100)}%` }}
            />
          </div>
          <span className="bm-color-count">{rec.usageCount}×</span>
        </div>
      ))}
    </div>
  );
}

function TypographyPanel({ memory }: { memory: BrandMemory }) {
  if (!memory.typographyHistory.length) {
    return <div className="bm-empty-micro"><p>No typography history yet.</p></div>;
  }
  const total = memory.typographyHistory.reduce((s, r) => s + r.usageCount, 0);
  return (
    <div className="bm-type-list">
      {memory.typographyHistory.map((rec) => (
        <div key={rec.fontStyle} className="bm-type-row">
          <span className="bm-type-sample">{rec.fontStyle === 'modern' ? 'Aa' : rec.fontStyle === 'elegant' ? '𝐴𝑎' : rec.fontStyle === 'bold' ? 'A' : 'Aa'}</span>
          <span className="bm-type-name">{rec.fontStyle}</span>
          <div className="bm-color-bar-wrap">
            <div
              className="bm-color-bar-inner bm-type-bar"
              style={{ width: `${Math.round((rec.usageCount / total) * 100)}%` }}
            />
          </div>
          <span className="bm-color-count">{rec.usageCount}×</span>
          {rec.fontStyle === memory.typographyHistory[0]?.fontStyle && (
            <span className="bm-dominant-badge">Primary</span>
          )}
        </div>
      ))}
    </div>
  );
}

function RecommendationCard({
  rec,
  onDismiss,
}: {
  rec: BrandRecommendation;
  onDismiss: (id: string) => void;
}) {
  const priorityClass = rec.priority === 'high' ? 'bm-rec-high' : rec.priority === 'medium' ? 'bm-rec-medium' : 'bm-rec-low';
  return (
    <div className={`bm-rec-card ${priorityClass}`}>
      <div className="bm-rec-header">
        <span className="bm-rec-icon" aria-hidden="true">{RECOMMENDATION_ICONS[rec.type]}</span>
        <div className="bm-rec-title-group">
          <p className="bm-rec-priority">{RECOMMENDATION_PRIORITY_LABELS[rec.priority]}</p>
          <h4 className="bm-rec-title">{rec.title}</h4>
        </div>
        <button
          type="button"
          onClick={() => onDismiss(rec.id)}
          className="bm-rec-dismiss"
          aria-label="Dismiss recommendation"
        >
          ×
        </button>
      </div>
      <p className="bm-rec-detail">{rec.detail}</p>
      {rec.action && (
        <p className="bm-rec-action">↳ {rec.action}</p>
      )}
      {rec.metric && (
        <span className="bm-rec-metric">{rec.metric}</span>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────

type Tab = 'overview' | 'voice' | 'colors' | 'typography' | 'recommendations';

export default function BrandManager({ userEmail, workspaceId, compact = false, onOpenStudio }: Props) {
  const [memory, setMemory]   = useState<BrandMemory | null>(null);
  const [activeTab, setTab]   = useState<Tab>('overview');
  const [expanded, setExpanded] = useState(!compact);

  useEffect(() => {
    setMemory(loadBrandMemory(userEmail, workspaceId));
  }, [userEmail, workspaceId]);

  const handleDismiss = (recId: string) => {
    const next = dismissRecommendation(userEmail, recId, workspaceId);
    if (next) setMemory(next);
  };

  const handleRefresh = () => {
    const next = refreshRecommendations(userEmail, workspaceId);
    if (next) setMemory(next);
  };

  const activeRecs = memory?.recommendations.filter((r) => !r.dismissed) ?? [];
  const highPriorityCount = activeRecs.filter((r) => r.priority === 'high').length;
  const score = memory?.confidence.overall ?? 0;

  // ── Compact widget ────────────────────────────────────────────

  if (compact) {
    return (
      <div className="bm-widget">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="bm-widget-header"
        >
          <div className="bm-widget-left">
            <div className="bm-widget-icon">✦</div>
            <div>
              <p className="bm-widget-title">Brand manager</p>
              <p className="bm-widget-sub">{confidenceLabel(score)} · {score}% confidence</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {highPriorityCount > 0 && (
              <span className="bm-alert-badge">{highPriorityCount}</span>
            )}
            <span className="bm-chevron" style={{ transform: expanded ? 'rotate(180deg)' : undefined }}>▾</span>
          </div>
        </button>
        {expanded && memory && (
          <div className="bm-widget-body">
            <div className="bm-widget-score-row">
              <CircularScore score={score} size={56} />
              <div>
                <p className="bm-widget-conf-label" style={{ color: confidenceColor(score) }}>
                  {confidenceLabel(score)} brand identity
                </p>
                <p className="bm-widget-conf-sub">{memory.totalGenerations} design{memory.totalGenerations !== 1 ? 's' : ''} analysed</p>
              </div>
            </div>
            {activeRecs.slice(0, 2).map((rec) => (
              <RecommendationCard key={rec.id} rec={rec} onDismiss={handleDismiss} />
            ))}
            {onOpenStudio && (
              <button type="button" onClick={onOpenStudio} className="bm-widget-cta">
                Open brand manager →
              </button>
            )}
          </div>
        )}
        {!memory && expanded && (
          <div className="bm-widget-body bm-empty-micro">
            <p>Generate your first design to start learning your brand.</p>
          </div>
        )}
      </div>
    );
  }

  // ── Full panel ────────────────────────────────────────────────

  const TABS: Array<{ id: Tab; label: string; badge?: number }> = [
    { id: 'overview',         label: 'Overview' },
    { id: 'voice',            label: 'Voice' },
    { id: 'colors',           label: 'Colours' },
    { id: 'typography',       label: 'Typography' },
    { id: 'recommendations',  label: 'Recommendations', badge: highPriorityCount || undefined },
  ];

  return (
    <section className="bm-panel">
      {/* Header */}
      <div className="bm-panel-hero">
        <div className="bm-panel-hero-left">
          <div className="bm-panel-kicker">
            <span>✦</span> AI Brand Manager
          </div>
          <h2 className="bm-panel-title">Brand memory &amp; intelligence</h2>
          <p className="bm-panel-subtitle">
            Learns your visual identity, voice, and design patterns to keep every asset consistent.
          </p>
        </div>

        {memory ? (
          <div className="bm-score-block">
            <div className="bm-score-visual">
              <CircularScore score={score} size={80} />
              <div className="bm-score-center">
                <span className="bm-score-number">{score}</span>
                <span className="bm-score-unit">%</span>
              </div>
            </div>
            <div>
              <p className="bm-score-label" style={{ color: confidenceColor(score) }}>
                {confidenceLabel(score)} brand identity
              </p>
              <p className="bm-score-sub">{memory.totalGenerations} design{memory.totalGenerations !== 1 ? 's' : ''} in memory</p>
              <button type="button" onClick={handleRefresh} className="bm-refresh-btn">
                ↺ Refresh insights
              </button>
            </div>
          </div>
        ) : (
          <div className="bm-score-block bm-score-empty">
            <div className="bm-score-visual">
              <CircularScore score={0} size={80} />
              <div className="bm-score-center">
                <span className="bm-score-number" style={{ color: '#475569' }}>—</span>
              </div>
            </div>
            <div>
              <p className="bm-score-label" style={{ color: '#64748b' }}>No data yet</p>
              <p className="bm-score-sub">Generate designs to build brand memory</p>
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="bm-tabs">
        {TABS.map(({ id, label, badge }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`bm-tab ${activeTab === id ? 'is-active' : ''}`}
          >
            {label}
            {badge ? <span className="bm-tab-badge">{badge}</span> : null}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="bm-tab-body">

        {/* Overview */}
        {activeTab === 'overview' && (
          <div className="bm-overview-grid">
            {/* Confidence breakdown */}
            <div className="bm-card">
              <div className="bm-card-title">
                <span>⬛</span> Confidence breakdown
              </div>
              {memory ? (
                <ConfidenceBreakdownPanel conf={memory.confidence} />
              ) : (
                <div className="bm-empty-micro"><p>No data yet. Start generating designs.</p></div>
              )}
            </div>

            {/* Voice summary */}
            <div className="bm-card">
              <div className="bm-card-title">
                <span>💬</span> Brand voice
              </div>
              {memory ? (
                <VoicePanel memory={memory} />
              ) : (
                <div className="bm-empty-micro"><p>Voice profile builds from your design history.</p></div>
              )}
            </div>

            {/* Top colours + typography quick view */}
            <div className="bm-card">
              <div className="bm-card-title">
                <span>🎨</span> Colour signature
              </div>
              {memory ? <ColorHistoryPanel memory={memory} /> : <div className="bm-empty-micro"><p>No history yet.</p></div>}
            </div>

            <div className="bm-card">
              <div className="bm-card-title">
                <span>Aa</span> Typography usage
              </div>
              {memory ? <TypographyPanel memory={memory} /> : <div className="bm-empty-micro"><p>No history yet.</p></div>}
            </div>

            {/* Quick recommendations */}
            {activeRecs.length > 0 && (
              <div className="bm-card bm-card-wide">
                <div className="bm-card-title">
                  <span>✦</span> Priority recommendations
                </div>
                <div className="bm-recs-grid">
                  {activeRecs.slice(0, 3).map((rec) => (
                    <RecommendationCard key={rec.id} rec={rec} onDismiss={handleDismiss} />
                  ))}
                </div>
                {activeRecs.length > 3 && (
                  <button type="button" onClick={() => setTab('recommendations')} className="bm-see-all-btn">
                    See all {activeRecs.length} recommendations →
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Voice analysis */}
        {activeTab === 'voice' && (
          <div className="bm-card-standalone">
            <div className="bm-card-title">
              <span>💬</span> Voice analysis
            </div>
            {memory ? (
              <VoicePanel memory={memory} />
            ) : (
              <div className="bm-empty-state">
                <span className="text-3xl">💬</span>
                <p>No voice data yet</p>
                <p>Generate 3+ designs and the system will detect your consistent tone, keywords, and copywriting patterns.</p>
              </div>
            )}
          </div>
        )}

        {/* Colours */}
        {activeTab === 'colors' && (
          <div className="bm-card-standalone">
            <div className="bm-card-title">
              <span>🎨</span> Colour consistency
            </div>
            {memory ? (
              <>
                <div className="bm-consistency-score">
                  <CircularScore score={memory.confidence.colorConsistency} size={64} />
                  <div className="bm-score-center">
                    <span style={{ fontSize: '1rem', fontWeight: 800, color: confidenceColor(memory.confidence.colorConsistency) }}>
                      {memory.confidence.colorConsistency}%
                    </span>
                  </div>
                  <div>
                    <p className="bm-score-label" style={{ color: confidenceColor(memory.confidence.colorConsistency) }}>
                      {confidenceLabel(memory.confidence.colorConsistency)} colour consistency
                    </p>
                    <p className="bm-score-sub">{memory.colorHistory.length} distinct colour themes used</p>
                  </div>
                </div>
                <ColorHistoryPanel memory={memory} />
              </>
            ) : (
              <div className="bm-empty-state">
                <span className="text-3xl">🎨</span>
                <p>No colour history yet</p>
                <p>Generated designs with colour themes will appear here for consistency analysis.</p>
              </div>
            )}
          </div>
        )}

        {/* Typography */}
        {activeTab === 'typography' && (
          <div className="bm-card-standalone">
            <div className="bm-card-title">
              <span>Aa</span> Typography consistency
            </div>
            {memory ? (
              <>
                <div className="bm-consistency-score">
                  <CircularScore score={memory.confidence.typographyConsistency} size={64} />
                  <div className="bm-score-center">
                    <span style={{ fontSize: '1rem', fontWeight: 800, color: confidenceColor(memory.confidence.typographyConsistency) }}>
                      {memory.confidence.typographyConsistency}%
                    </span>
                  </div>
                  <div>
                    <p className="bm-score-label" style={{ color: confidenceColor(memory.confidence.typographyConsistency) }}>
                      {confidenceLabel(memory.confidence.typographyConsistency)} type consistency
                    </p>
                    <p className="bm-score-sub">{memory.typographyHistory.length} distinct font styles used</p>
                  </div>
                </div>
                <TypographyPanel memory={memory} />
              </>
            ) : (
              <div className="bm-empty-state">
                <span className="text-3xl">Aa</span>
                <p>No typography history yet</p>
                <p>Generate designs with different font styles to build a typography profile.</p>
              </div>
            )}
          </div>
        )}

        {/* Recommendations */}
        {activeTab === 'recommendations' && (
          <div className="bm-card-standalone">
            <div className="bm-card-title">
              <span>✦</span> Creative director recommendations
              {activeRecs.length > 0 && (
                <span className="bm-tab-badge ml-2">{activeRecs.length}</span>
              )}
            </div>
            {activeRecs.length > 0 ? (
              <div className="bm-recs-grid">
                {activeRecs.map((rec) => (
                  <RecommendationCard key={rec.id} rec={rec} onDismiss={handleDismiss} />
                ))}
              </div>
            ) : (
              <div className="bm-empty-state">
                <span className="text-3xl">✦</span>
                <p>No active recommendations</p>
                <p>{memory ? 'Generate more designs to unlock personalised recommendations.' : 'Start generating designs to build your brand memory.'}</p>
                <button type="button" onClick={handleRefresh} className="bm-refresh-btn mt-4">
                  ↺ Refresh recommendations
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
