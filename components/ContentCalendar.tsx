'use client';
import React, { useState, useCallback } from 'react';
import { CalendarDays, Zap, LayoutList, BarChart3, X, Loader2, Sparkles, RefreshCw } from 'lucide-react';

export type CalendarItem = {
  id: string; date: string; dayOfWeek: string;
  platform: string; contentType: string;
  headline: string; caption: string; hashtags: string[];
  cta: string; visualTheme: string; imagePrompt: string;
  format: 'square' | 'story' | 'banner' | 'flyer';
  promotionalAngle: string; phase: string;
  status: 'planned' | 'generating' | 'ready';
};
export type CalendarData = {
  campaignName: string; theme: string;
  phases: Array<{ name: string; start: string; end: string; focus: string; percentage: number }>;
  startDate: string; endDate: string;
  industry: string; goal: string; duration: number;
  items: CalendarItem[];
};
type BrandKit = {
  businessName?: string; industry?: string; tone?: string;
  visualStyle?: string; primaryColor?: string; accentColor?: string;
};
type ViewMode = 'weekly' | 'monthly' | 'flow';

const PLATFORMS: Record<string, { label: string; color: string; icon: string }> = {
  instagram: { label: 'Instagram', color: 'text-pink-400', icon: '📸' },
  facebook: { label: 'Facebook', color: 'text-blue-400', icon: '👥' },
  whatsapp: { label: 'WhatsApp', color: 'text-green-400', icon: '💬' },
  twitter: { label: 'Twitter/X', color: 'text-sky-400', icon: '🐦' },
  linkedin: { label: 'LinkedIn', color: 'text-blue-500', icon: '💼' },
  tiktok: { label: 'TikTok', color: 'text-red-400', icon: '🎵' },
  multi: { label: 'Multi', color: 'text-violet-400', icon: '🌐' },
};
const CONTENT_TYPES: Record<string, { label: string; color: string; icon: string }> = {
  post: { label: 'Post', color: 'text-cyan-400', icon: '🖼️' },
  story: { label: 'Story', color: 'text-pink-400', icon: '✨' },
  flyer: { label: 'Flyer', color: 'text-amber-400', icon: '🎨' },
  promotion: { label: 'Promotion', color: 'text-green-400', icon: '🎯' },
  engagement: { label: 'Engagement', color: 'text-violet-400', icon: '💬' },
  announcement: { label: 'Announcement', color: 'text-orange-400', icon: '📣' },
  countdown: { label: 'Countdown', color: 'text-red-400', icon: '⏰' },
};
const PHASE_STYLES: Record<string, string> = {
  Awareness: 'from-cyan-500/20 to-blue-500/20 border-cyan-500/30',
  Engagement: 'from-violet-500/20 to-purple-500/20 border-violet-500/30',
  Conversion: 'from-amber-500/20 to-orange-500/20 border-amber-500/30',
};
const PHASE_LABEL_STYLES: Record<string, string> = {
  Awareness: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
  Engagement: 'bg-violet-500/20 text-violet-300 border-violet-500/30',
  Conversion: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
};
const INDUSTRIES = [
  'general','retail','food-beverage','fashion',
  'health-wellness','technology','education',
  'finance','real-estate','beauty','automotive','tourism',
];
const GOALS = [
  'brand-awareness','lead-generation','sales-conversion',
  'community-building','product-launch','event-promotion','customer-retention',
];
const CAMPAIGN_TYPES = ['recurring','product-launch','seasonal','event','promotional'];

function DarkDropdown({
  label, value, onChange, options, placeholder,
}: {
  label: string; value: string; onChange: (v: string) => void;
  options: string[]; placeholder?: string;
}) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-medium text-white/60 uppercase tracking-wider">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500/50 focus:bg-white/10"
      >
        {placeholder && <option value="" className="bg-slate-900">{placeholder}</option>}
        {options.map((o) => (
          <option key={o} value={o} className="bg-slate-900 capitalize">{o.replace(/-/g, ' ')}</option>
        ))}
      </select>
    </div>
  );
}

function SetupForm({
  onGenerate, brandKit, isGenerating,
}: {
  onGenerate: (params: Record<string, unknown>) => void;
  brandKit: BrandKit;
  isGenerating: boolean;
}) {
  const [desc, setDesc] = useState('');
  const [industry, setIndustry] = useState(brandKit.industry || '');
  const [goal, setGoal] = useState('brand-awareness');
  const [campaignType, setCampaignType] = useState('recurring');
  const [duration, setDuration] = useState<7 | 14 | 30>(30);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);

  const handleSubmit = () => {
    if (!desc.trim()) return;
    onGenerate({ businessDescription: desc, industry, campaignGoal: goal, campaignType, duration, startDate, brandKit });
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-500/10 border border-cyan-500/20 rounded-full text-cyan-300 text-sm mb-4">
          <Sparkles className="w-4 h-4" />
          AI Content Calendar
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Plan Your Content Campaign</h2>
        <p className="text-white/50 text-sm">Describe your business and AI will build a complete content calendar</p>
      </div>
      <div className="bg-white/5 border border-white/10 rounded-xl p-6 space-y-5">
        <div className="space-y-1">
          <label className="text-xs font-medium text-white/60 uppercase tracking-wider">Business Description</label>
          <textarea
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Describe your business, products or services, and target audience..."
            rows={3}
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-cyan-500/50 resize-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <DarkDropdown label="Industry" value={industry} onChange={setIndustry} options={INDUSTRIES} placeholder="Select industry" />
          <DarkDropdown label="Campaign Goal" value={goal} onChange={setGoal} options={GOALS} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <DarkDropdown label="Campaign Type" value={campaignType} onChange={setCampaignType} options={CAMPAIGN_TYPES} />
          <div className="space-y-1">
            <label className="text-xs font-medium text-white/60 uppercase tracking-wider">Duration</label>
            <div className="flex gap-2">
              {([7, 14, 30] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setDuration(d)}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-all ${
                    duration === d
                      ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                      : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-white/60 uppercase tracking-wider">Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500/50"
          />
        </div>
        <button
          onClick={handleSubmit}
          disabled={!desc.trim() || isGenerating}
          className="w-full py-3 bg-gradient-to-r from-cyan-500 to-violet-500 rounded-lg font-semibold text-white flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
        >
          {isGenerating ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Generating Campaign...</>
          ) : (
            <><Sparkles className="w-4 h-4" /> Generate Content Calendar</>
          )}
        </button>
      </div>
    </div>
  );
}

function GeneratingState() {
  return (
    <div className="flex flex-col items-center justify-center py-20">
      <div className="w-16 h-16 rounded-full bg-gradient-to-r from-cyan-500 to-violet-500 flex items-center justify-center mb-6 animate-pulse">
        <Sparkles className="w-8 h-8 text-white" />
      </div>
      <h3 className="text-xl font-bold text-white mb-2">Building Your Campaign</h3>
      <p className="text-white/50 text-sm text-center max-w-sm">
        AI is crafting your personalized content calendar with strategic timing and platform-specific posts...
      </p>
      <div className="mt-6 flex gap-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce"
            style={{ animationDelay: `${i * 0.2}s` }}
          />
        ))}
      </div>
    </div>
  );
}

function ContentCard({
  item, onClick, onGenerateAsset,
}: {
  item: CalendarItem;
  onClick: () => void;
  onGenerateAsset?: (item: CalendarItem) => void;
}) {
  const platform = PLATFORMS[item.platform];
  const contentType = CONTENT_TYPES[item.contentType];
  const phaseStyle = PHASE_STYLES[item.phase] || 'from-white/5 to-white/5 border-white/10';
  const phaseLabelStyle = PHASE_LABEL_STYLES[item.phase] || 'bg-white/10 text-white/60 border-white/10';

  return (
    <div
      onClick={onClick}
      className={`relative p-3 rounded-xl border bg-gradient-to-br cursor-pointer hover:scale-[1.02] transition-all ${phaseStyle}`}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className="text-base">{platform?.icon ?? '📱'}</span>
          <span className={`text-xs font-medium ${platform?.color ?? 'text-white'}`}>
            {platform?.label ?? item.platform}
          </span>
        </div>
        <span className={`text-xs px-1.5 py-0.5 rounded border ${phaseLabelStyle}`}>
          {item.phase}
        </span>
      </div>
      <p className="text-sm font-medium text-white mb-1 line-clamp-2">{item.headline}</p>
      <div className="flex items-center gap-1 mb-2">
        <span className={`text-xs ${contentType?.color ?? 'text-white/50'}`}>
          {contentType?.icon} {contentType?.label ?? item.contentType}
        </span>
      </div>
      {onGenerateAsset && (
        <button
          onClick={(e) => { e.stopPropagation(); onGenerateAsset(item); }}
          className="mt-1 w-full py-1 text-xs bg-white/10 hover:bg-white/20 rounded-lg text-white/70 hover:text-white transition-all"
        >
          Generate Asset
        </button>
      )}
    </div>
  );
}

function WeeklyView({
  items, onSelect, onGenerateAsset,
}: {
  items: CalendarItem[];
  onSelect: (item: CalendarItem) => void;
  onGenerateAsset?: (item: CalendarItem) => void;
}) {
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
  const byDate: Record<string, CalendarItem[]> = {};
  for (const item of sorted) {
    if (!byDate[item.date]) byDate[item.date] = [];
    byDate[item.date].push(item);
  }
  const dates = Object.keys(byDate);

  const weeks: string[][] = [];
  let week: string[] = [];
  for (let i = 0; i < dates.length; i++) {
    week.push(dates[i]);
    if (week.length === 7 || i === dates.length - 1) {
      weeks.push(week);
      week = [];
    }
  }

  return (
    <div className="space-y-6">
      {weeks.map((weekDates, wi) => (
        <div key={wi} className="bg-white/5 border border-white/10 rounded-xl p-4">
          <div className="text-xs font-medium text-white/40 mb-3 uppercase tracking-wider">Week {wi + 1}</div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
            {weekDates.map((date) => (
              <div key={date} className="space-y-2">
                <div className="text-xs text-white/50 text-center pb-1 border-b border-white/5">
                  {new Date(date + 'T12:00:00').toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })}
                </div>
                {byDate[date].map((item) => (
                  <ContentCard
                    key={item.id}
                    item={item}
                    onClick={() => onSelect(item)}
                    onGenerateAsset={onGenerateAsset}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function MonthlyView({
  items, calendarData, onSelect, onGenerateAsset,
}: {
  items: CalendarItem[];
  calendarData: CalendarData;
  onSelect: (item: CalendarItem) => void;
  onGenerateAsset?: (item: CalendarItem) => void;
}) {
  const start = new Date(calendarData.startDate + 'T12:00:00');
  const end = new Date(calendarData.endDate + 'T12:00:00');

  const months: Date[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  while (cursor <= end) {
    months.push(new Date(cursor));
    cursor.setMonth(cursor.getMonth() + 1);
  }

  const byDate: Record<string, CalendarItem[]> = {};
  for (const item of items) {
    if (!byDate[item.date]) byDate[item.date] = [];
    byDate[item.date].push(item);
  }

  return (
    <div className="space-y-8">
      {months.map((month) => {
        const year = month.getFullYear();
        const mo = month.getMonth();
        const daysInMonth = new Date(year, mo + 1, 0).getDate();
        const firstDay = new Date(year, mo, 1).getDay();
        const cells: (number | null)[] = Array(firstDay).fill(null);
        for (let i = 1; i <= daysInMonth; i++) cells.push(i);

        return (
          <div key={month.toISOString()} className="bg-white/5 border border-white/10 rounded-xl p-4">
            <h3 className="text-white font-semibold mb-4">
              {month.toLocaleDateString('en', { month: 'long', year: 'numeric' })}
            </h3>
            <div className="grid grid-cols-7 gap-1 mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="text-center text-xs text-white/40 py-1">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((day, i) => {
                if (!day) return <div key={i} />;
                const dateStr = `${year}-${String(mo + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const dayItems = byDate[dateStr] ?? [];
                return (
                  <div
                    key={i}
                    className={`min-h-[60px] rounded-lg p-1 ${dayItems.length ? 'bg-white/5 border border-white/10' : ''}`}
                  >
                    <div className={`text-xs text-center mb-1 ${dayItems.length ? 'text-white font-medium' : 'text-white/30'}`}>
                      {day}
                    </div>
                    {dayItems.slice(0, 2).map((item) => {
                      const pl = PLATFORMS[item.platform];
                      return (
                        <div
                          key={item.id}
                          onClick={() => onSelect(item)}
                          className="text-xs cursor-pointer hover:bg-white/10 rounded px-1 py-0.5 truncate"
                          title={item.headline}
                        >
                          {pl?.icon} <span className="text-white/60">{item.headline.slice(0, 12)}</span>
                        </div>
                      );
                    })}
                    {dayItems.length > 2 && (
                      <div className="text-xs text-white/40 px-1">+{dayItems.length - 2}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function FlowView({
  items, calendarData, onSelect, onGenerateAsset,
}: {
  items: CalendarItem[];
  calendarData: CalendarData;
  onSelect: (item: CalendarItem) => void;
  onGenerateAsset?: (item: CalendarItem) => void;
}) {
  const phaseNames = calendarData.phases?.length
    ? calendarData.phases.map((p) => p.name)
    : ['Awareness', 'Engagement', 'Conversion'];

  return (
    <div className="space-y-6">
      {phaseNames.map((phase) => {
        const phaseItems = items.filter((i) => i.phase === phase);
        if (!phaseItems.length) return null;
        const style = PHASE_STYLES[phase] ?? 'from-white/5 to-white/5 border-white/10';
        const labelStyle = PHASE_LABEL_STYLES[phase] ?? 'bg-white/10 text-white/60 border-white/10';
        const phaseData = calendarData.phases?.find((p) => p.name === phase);

        return (
          <div key={phase} className={`rounded-xl border p-4 bg-gradient-to-br ${style}`}>
            <div className="flex flex-wrap items-center gap-3 mb-3">
              <span className={`px-3 py-1 rounded-full text-sm font-semibold border ${labelStyle}`}>
                {phase}
              </span>
              <span className="text-white/50 text-sm">{phaseItems.length} posts</span>
              {phaseData && (
                <span className="text-white/40 text-xs">
                  {phaseData.start} → {phaseData.end}
                </span>
              )}
              {phaseData?.percentage && (
                <span className="text-white/30 text-xs">{phaseData.percentage}% of campaign</span>
              )}
            </div>
            {phaseData?.focus && (
              <p className="text-white/40 text-xs mb-3 italic">{phaseData.focus}</p>
            )}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {phaseItems.map((item) => (
                <ContentCard
                  key={item.id}
                  item={item}
                  onClick={() => onSelect(item)}
                  onGenerateAsset={onGenerateAsset}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DetailPanel({
  item, onClose, onGenerateAsset,
}: {
  item: CalendarItem;
  onClose: () => void;
  onGenerateAsset?: (item: CalendarItem) => void;
}) {
  const platform = PLATFORMS[item.platform];
  const contentType = CONTENT_TYPES[item.contentType];
  const phaseLabelStyle = PHASE_LABEL_STYLES[item.phase] ?? 'bg-white/10 text-white/60 border-white/10';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-slate-900 border border-white/10 rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{platform?.icon ?? '📱'}</span>
            <div>
              <div className={`text-sm font-semibold ${platform?.color ?? 'text-white'}`}>
                {platform?.label ?? item.platform}
              </div>
              <div className="text-xs text-white/40">{item.date} · {item.dayOfWeek}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-xs px-2 py-0.5 rounded-full border ${phaseLabelStyle}`}>
              {item.phase}
            </span>
            <button
              onClick={onClose}
              className="text-white/40 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-bold text-white mb-1">{item.headline}</h3>
          <span className={`text-xs ${contentType?.color ?? 'text-white/50'}`}>
            {contentType?.icon} {contentType?.label ?? item.contentType} · {item.format}
          </span>
        </div>

        <div className="bg-white/5 rounded-lg p-3">
          <div className="text-xs text-white/40 mb-1 uppercase tracking-wider">Caption</div>
          <p className="text-sm text-white/80 leading-relaxed">{item.caption}</p>
        </div>

        {item.hashtags?.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {item.hashtags.map((tag) => (
              <span key={tag} className="text-xs px-2 py-0.5 bg-white/5 rounded-full text-cyan-400">
                #{tag}
              </span>
            ))}
          </div>
        )}

        {item.cta && (
          <div className="bg-white/5 rounded-lg p-3">
            <div className="text-xs text-white/40 mb-1 uppercase tracking-wider">Call to Action</div>
            <p className="text-sm text-white font-medium">{item.cta}</p>
          </div>
        )}

        {item.imagePrompt && (
          <div className="bg-white/5 rounded-lg p-3">
            <div className="text-xs text-white/40 mb-1 uppercase tracking-wider">Visual Direction</div>
            <p className="text-sm text-white/70 italic">{item.imagePrompt}</p>
          </div>
        )}

        {item.promotionalAngle && (
          <div className="bg-white/5 rounded-lg p-3">
            <div className="text-xs text-white/40 mb-1 uppercase tracking-wider">Promotional Angle</div>
            <p className="text-sm text-white/70">{item.promotionalAngle}</p>
          </div>
        )}

        {onGenerateAsset && (
          <button
            onClick={() => { onGenerateAsset(item); onClose(); }}
            className="w-full py-3 bg-gradient-to-r from-cyan-500 to-violet-500 rounded-xl font-semibold text-white flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
          >
            <Zap className="w-4 h-4" /> Generate Design Asset
          </button>
        )}
      </div>
    </div>
  );
}

function CampaignHeader({
  data, view, onViewChange, onReset,
}: {
  data: CalendarData;
  view: ViewMode;
  onViewChange: (v: ViewMode) => void;
  onReset: () => void;
}) {
  const VIEWS: { id: ViewMode; label: string; icon: React.ReactNode }[] = [
    { id: 'weekly', label: 'Weekly', icon: <CalendarDays className="w-3.5 h-3.5" /> },
    { id: 'monthly', label: 'Monthly', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'flow', label: 'Flow', icon: <LayoutList className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="mb-6">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold text-white">{data.campaignName}</h2>
          <p className="text-sm text-white/50 mt-0.5">{data.theme}</p>
          <div className="flex flex-wrap gap-3 mt-2 text-xs text-white/40">
            <span>{data.startDate} → {data.endDate}</span>
            <span>·</span>
            <span>{data.items.length} posts</span>
            <span>·</span>
            <span className="capitalize">{(data.goal ?? '').replace(/-/g, ' ')}</span>
          </div>
        </div>
        <button
          onClick={onReset}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-white/50 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg transition-all"
        >
          <RefreshCw className="w-3 h-3" /> New Campaign
        </button>
      </div>
      <div className="flex items-center gap-1 bg-white/5 rounded-lg p-1 w-fit">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            onClick={() => onViewChange(v.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
              view === v.id
                ? 'bg-white/15 text-white shadow'
                : 'text-white/50 hover:text-white hover:bg-white/10'
            }`}
          >
            {v.icon} {v.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ContentCalendar({
  brandKit,
  userEmail,
  onGenerateAsset,
}: {
  brandKit: BrandKit;
  userEmail?: string;
  onGenerateAsset?: (item: CalendarItem) => void;
}) {
  const [phase, setPhase] = useState<'setup' | 'generating' | 'calendar'>('setup');
  const [calendarData, setCalendarData] = useState<CalendarData | null>(null);
  const [selectedItem, setSelectedItem] = useState<CalendarItem | null>(null);
  const [view, setView] = useState<ViewMode>('weekly');
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = useCallback(async (params: Record<string, unknown>) => {
    setPhase('generating');
    setError(null);
    try {
      const res = await fetch('/api/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
      }
      const data = (await res.json()) as CalendarData;
      setCalendarData(data);
      setPhase('calendar');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to generate calendar');
      setPhase('setup');
    }
  }, []);

  const handleReset = useCallback(() => {
    setCalendarData(null);
    setPhase('setup');
    setError(null);
    setSelectedItem(null);
  }, []);

  return (
    <div className="h-full flex flex-col">
      {phase === 'setup' && (
        <div className="flex-1 flex items-center justify-center p-6 overflow-y-auto">
          <div className="w-full">
            {error && (
              <div className="max-w-2xl mx-auto mb-4 px-4 py-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-300 text-sm">
                {error}
              </div>
            )}
            <SetupForm onGenerate={handleGenerate} brandKit={brandKit} isGenerating={false} />
          </div>
        </div>
      )}

      {phase === 'generating' && (
        <div className="flex-1 flex items-center justify-center">
          <GeneratingState />
        </div>
      )}

      {phase === 'calendar' && calendarData && (
        <div className="flex-1 flex flex-col min-h-0 p-4 md:p-6 overflow-y-auto">
          <CampaignHeader
            data={calendarData}
            view={view}
            onViewChange={setView}
            onReset={handleReset}
          />
          {view === 'weekly' && (
            <WeeklyView
              items={calendarData.items}
              onSelect={setSelectedItem}
              onGenerateAsset={onGenerateAsset}
            />
          )}
          {view === 'monthly' && (
            <MonthlyView
              items={calendarData.items}
              calendarData={calendarData}
              onSelect={setSelectedItem}
              onGenerateAsset={onGenerateAsset}
            />
          )}
          {view === 'flow' && (
            <FlowView
              items={calendarData.items}
              calendarData={calendarData}
              onSelect={setSelectedItem}
              onGenerateAsset={onGenerateAsset}
            />
          )}
        </div>
      )}

      {selectedItem && (
        <DetailPanel
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onGenerateAsset={onGenerateAsset}
        />
      )}
    </div>
  );
}
