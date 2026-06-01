'use client';
import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { CalendarDays, Zap, LayoutList, BarChart3, X, Loader2, Sparkles, RefreshCw, ChevronDown } from 'lucide-react';
import { getCampaigns, removeStoredValue, saveCampaigns } from '@/lib/storage/localStorageAdapter';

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
type PersistedCalendarState = {
  phase: 'setup' | 'calendar';
  calendarData: CalendarData | null;
  selectedItemId: string | null;
  view: ViewMode;
};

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
const DATE_PRESETS = [7, 14, 30] as const;
type DurationPreset = typeof DATE_PRESETS[number];
type DurationValue = DurationPreset | 'custom';

const EXAMPLE_BRIEFS: Record<string, string> = {
  'Restaurant weekend specials': 'A boutique restaurant in Pretoria targeting young professionals, promoting weekend dinner specials and table bookings.',
  'Beauty salon bookings': 'A beauty salon targeting working women and students, promoting appointment bookings for hair, nails, lashes, and seasonal self-care packages.',
  'Fitness challenge': 'A fitness studio targeting beginners and busy professionals, promoting a 30-day transformation challenge with coaching and community accountability.',
  'University event': 'A university society hosting a student networking event, targeting students and young professionals who want career advice and connection.',
  'Product launch': 'A local ecommerce brand launching a new product line, targeting style-conscious shoppers and driving online orders.',
  'Church conference': 'A church conference for families and young adults, promoting registration, guest speakers, worship nights, and community participation.',
  'Township business promo': 'A township small business promoting affordable services to local residents, with a focus on trust, convenience, location, and WhatsApp enquiries.',
};

const EXAMPLE_CHIPS = Object.keys(EXAMPLE_BRIEFS);
const toDateInputValue = (date: Date) => date.toISOString().split('T')[0];

function addDaysLocal(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toDateInputValue(d);
}

function inclusiveDaysBetween(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00`).getTime();
  const end = new Date(`${endDate}T00:00:00`).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
  return Math.round((end - start) / 86400000) + 1;
}

const formatDateLabel = (value: string) => value.replace(/-/g, '/');
const labelFromValue = (value: string) => value.replace(/-/g, ' ');

function DarkDropdown({
  label, value, onChange, options, placeholder,
}: {
  label: string; value: string; onChange: (v: string) => void;
  options: string[]; placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const selectedLabel = value ? labelFromValue(value) : placeholder;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative space-y-1.5">
      <label className="text-[0.65rem] font-semibold text-slate-400 uppercase tracking-widest">{label}</label>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="input-cinema flex w-full min-w-0 items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm capitalize"
        aria-expanded={open}
      >
        <span className={`min-w-0 truncate ${value ? 'text-white' : 'text-slate-500'}`}>{selectedLabel}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+0.4rem)] z-[70] max-h-56 overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/95 p-1.5 shadow-[0_22px_55px_rgba(2,6,23,0.5)] backdrop-blur-xl">
          {placeholder && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className="w-full rounded-xl px-3 py-2 text-left text-sm text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              {placeholder}
            </button>
          )}
          {options.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                onChange(option);
                setOpen(false);
              }}
              className={`w-full rounded-xl px-3 py-2 text-left text-sm capitalize transition hover:bg-white/10 hover:text-white ${
                option === value ? 'bg-cyan-400/12 text-cyan-200' : 'text-slate-200'
              }`}
            >
              {labelFromValue(option)}
            </button>
          ))}
        </div>
      )}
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
  const [duration, setDuration] = useState<DurationValue>(30);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(() => addDaysLocal(new Date().toISOString().split('T')[0], 29));
  const [dateError, setDateError] = useState('');

  const selectedDays = useMemo(() => inclusiveDaysBetween(startDate, endDate), [startDate, endDate]);
  const durationLabel = duration === 'custom' ? `${Math.max(selectedDays, 0)}-day` : `${duration}-day`;
  const summary = `Generating a ${durationLabel} ${labelFromValue(goal)} calendar for ${labelFromValue(industry || 'general')} starting ${formatDateLabel(startDate)} and ending ${formatDateLabel(endDate)}.`;

  const applyDuration = (days: DurationPreset) => {
    setDuration(days);
    setEndDate(addDaysLocal(startDate, days - 1));
    setDateError('');
  };

  const updateStartDate = (value: string) => {
    setStartDate(value);
    if (duration !== 'custom') {
      setEndDate(addDaysLocal(value, duration - 1));
      setDateError('');
      return;
    }
    if (inclusiveDaysBetween(value, endDate) < 1) {
      setEndDate(value);
      setDateError('');
    }
  };

  const updateEndDate = (value: string) => {
    setEndDate(value);
    const days = inclusiveDaysBetween(startDate, value);
    if (days < 1) {
      setDateError('End Date cannot be before Start Date.');
      setDuration('custom');
      return;
    }
    setDateError('');
    setDuration(DATE_PRESETS.includes(days as DurationPreset) ? days as DurationPreset : 'custom');
  };

  const applyExample = (label = 'Restaurant weekend specials') => {
    setDesc(EXAMPLE_BRIEFS[label]);
    if (label.includes('Restaurant')) setIndustry('food-beverage');
    if (label.includes('Beauty')) setIndustry('beauty');
    if (label.includes('University')) setIndustry('education');
    if (label.includes('Product')) {
      setGoal('product-launch');
      setCampaignType('product-launch');
    }
    if (label.includes('Church') || label.includes('University')) {
      setGoal('event-promotion');
      setCampaignType('event');
    }
  };

  const improveBrief = () => {
    const clean = desc.trim();
    if (!clean) {
      applyExample();
      return;
    }
    const lower = clean.toLowerCase();
    const additions = [
      clean,
      lower.includes('target') || lower.includes('audience') ? '' : 'Target audience: local customers who are likely to take action.',
      lower.includes('promot') || lower.includes('goal') ? '' : 'Goal: promote the main offer and drive bookings, enquiries, or sales.',
      lower.includes('location') || /\b(in|near)\s+[A-Z][a-z]+/.test(clean) ? '' : 'Location: mention the city or area if it matters.',
    ].filter(Boolean);
    setDesc(additions.join(' '));
  };

  const handleSubmit = () => {
    if (!desc.trim()) return;
    if (selectedDays < 1) {
      setDateError('End Date cannot be before Start Date.');
      return;
    }
    onGenerate({
      businessDescription: desc,
      industry: industry || 'general',
      campaignGoal: goal,
      campaignType,
      duration: selectedDays,
      startDate,
      endDate,
      brandKit,
    });
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-400/[0.08] border border-cyan-400/20 rounded-full text-cyan-300 text-sm mb-5 backdrop-blur-xl">
          <Sparkles className="w-4 h-4" />
          Content calendar
        </div>
        <h2 className="text-2xl font-bold text-white mb-2 tracking-tight">Plan Your Content Campaign</h2>
        <p className="text-slate-400 text-sm">Describe your business and the studio will build a complete content calendar.</p>
      </div>
      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]">
      <div className="glass-card min-w-0 rounded-2xl p-5 md:p-6 space-y-5">
        <div className="space-y-1.5">
          <label className="text-[0.65rem] font-semibold text-slate-400 uppercase tracking-widest">Business Description</label>
          <textarea
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Example: A boutique restaurant in Pretoria targeting young professionals, promoting weekend dinner specials and bookings."
            rows={5}
            className="input-cinema w-full resize-none rounded-xl px-3 py-2.5 text-sm leading-6"
          />
          <p className="text-xs leading-5 text-slate-500">Mention your offer, audience, goal, and location if it changes the message.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => applyExample()} className="rounded-full border border-cyan-300/25 bg-cyan-400/10 px-3 py-1.5 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-400/16">Use Example</button>
          <button type="button" onClick={improveBrief} className="rounded-full border border-white/12 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/[0.1]">Improve Brief</button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <DarkDropdown label="Industry" value={industry} onChange={setIndustry} options={INDUSTRIES} placeholder="Select industry" />
          <DarkDropdown label="Campaign Goal" value={goal} onChange={setGoal} options={GOALS} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <DarkDropdown label="Campaign Type" value={campaignType} onChange={setCampaignType} options={CAMPAIGN_TYPES} />
          <div className="space-y-1.5">
            <label className="text-[0.65rem] font-semibold text-slate-400 uppercase tracking-widest">Duration</label>
            <div className="flex flex-wrap gap-2">
              {DATE_PRESETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => applyDuration(d)}
                  className={`min-w-16 flex-1 rounded-xl border py-2 text-sm font-semibold transition-all ${
                    duration === d
                      ? 'bg-cyan-400/15 border-cyan-400/35 text-cyan-300 shadow-[0_4px_14px_rgba(56,189,248,0.12)]'
                      : 'bg-white/[0.04] border-white/[0.09] text-slate-400 hover:bg-white/[0.08] hover:text-slate-200'
                  }`}
                >
                  {d}d
                </button>
              ))}
              {duration === 'custom' && <span className="inline-flex items-center rounded-xl border border-amber-300/25 bg-amber-300/10 px-3 text-xs font-semibold text-amber-100">Custom</span>}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-[0.65rem] font-semibold text-slate-400 uppercase tracking-widest">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => updateStartDate(e.target.value)}
              className="input-cinema w-full rounded-xl px-3 py-2.5 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[0.65rem] font-semibold text-slate-400 uppercase tracking-widest">End Date</label>
            <input
              type="date"
              value={endDate}
              min={startDate}
              onChange={(e) => updateEndDate(e.target.value)}
              className="input-cinema w-full rounded-xl px-3 py-2.5 text-sm"
            />
          </div>
        </div>
        {dateError && <p className="rounded-xl border border-red-400/20 bg-red-500/10 px-3 py-2 text-sm text-red-200">{dateError}</p>}
        <div className="rounded-2xl border border-white/10 bg-white/[0.045] px-4 py-3 text-sm leading-6 text-slate-300">{summary}</div>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!desc.trim() || Boolean(dateError) || selectedDays < 1 || isGenerating}
          className="w-full py-3 btn-primary-cinema rounded-xl font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none"
        >
          {isGenerating ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Building Campaign...</>
          ) : (
            <><Sparkles className="w-4 h-4" /> Generate content calendar</>
          )}
        </button>
      </div>
      <aside className="glass-card min-w-0 rounded-2xl p-5">
        <div className="mb-4 flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-400/10 text-cyan-200">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">Calendar Assistant</h3>
            <p className="text-xs text-slate-500">Guided brief builder</p>
          </div>
        </div>
        <p className="text-sm leading-6 text-slate-300">Describe your business, offer, audience, and what you want to promote.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {EXAMPLE_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => applyExample(chip)}
              className="rounded-full border border-white/10 bg-white/[0.055] px-3 py-1.5 text-left text-xs font-semibold text-slate-200 transition hover:border-cyan-300/25 hover:bg-cyan-400/10 hover:text-cyan-100"
            >
              {chip}
            </button>
          ))}
        </div>
        <div className="mt-5 space-y-2">
          {['Mention your business type', 'Mention your audience', 'Mention the goal', 'Mention location if relevant'].map((tip) => (
            <div key={tip} className="flex items-start gap-2 rounded-xl border border-white/8 bg-white/[0.035] px-3 py-2 text-xs leading-5 text-slate-300">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300" />
              <span>{tip}</span>
            </div>
          ))}
        </div>
      </aside>
    </div>
    </div>
  );
}

function GeneratingState() {
  return (
    <div className="flex flex-col items-center justify-center py-20">
      <div className="relative mb-6">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400/20 to-violet-500/15 ring-1 ring-white/10 flex items-center justify-center">
          <Sparkles className="w-7 h-7 text-cyan-300" />
        </div>
        <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-cyan-400/10 to-violet-500/10 animate-ping opacity-60" />
      </div>
      <h3 className="text-xl font-bold text-white mb-2 tracking-tight">Building Your Campaign</h3>
      <p className="text-slate-400 text-sm text-center max-w-sm">
        The studio is crafting your personalised content calendar with strategic timing and platform-specific posts...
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
      className="calendar-content-card relative flex min-h-[12rem] flex-col gap-3 rounded-xl p-3.5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="text-base">{platform?.icon ?? 'Post'}</span>
          <span className={`text-xs font-medium ${platform?.color ?? 'text-white'}`}>
            {platform?.label ?? item.platform}
          </span>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[0.65rem] font-semibold ${phaseLabelStyle}`}>
          {item.phase}
        </span>
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm font-semibold leading-5 text-white">{item.headline}</p>
        <p className="line-clamp-3 text-xs leading-5 text-slate-300">{item.caption}</p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`rounded-full border border-white/10 bg-white/[0.04] px-2 py-1 text-xs ${contentType?.color ?? 'text-white/50'}`}>
          {contentType?.icon} {contentType?.label ?? item.contentType}
        </span>
      </div>
      {onGenerateAsset && (
        <button
          onClick={(e) => { e.stopPropagation(); onGenerateAsset(item); }}
          className="mt-auto min-h-10 w-full rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-3 py-2 text-xs font-semibold text-cyan-100 transition hover:border-cyan-300/35 hover:bg-cyan-300/16"
        >
          Generate design from this item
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
  const { byDate, weeks } = useMemo(() => {
    const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
    const grouped: Record<string, CalendarItem[]> = {};
    for (const item of sorted) {
      if (!grouped[item.date]) grouped[item.date] = [];
      grouped[item.date].push(item);
    }
    const dates = Object.keys(grouped);
    const groupedWeeks: string[][] = [];
    let week: string[] = [];
    for (let i = 0; i < dates.length; i++) {
      week.push(dates[i]);
      if (week.length === 7 || i === dates.length - 1) {
        groupedWeeks.push(week);
        week = [];
      }
    }
    return { byDate: grouped, weeks: groupedWeeks };
  }, [items]);

  return (
    <div className="space-y-6">
      {weeks.map((weekDates, wi) => (
        <div key={wi} className="calendar-week-block rounded-2xl p-4">
          <div className="section-kicker mb-3">Week {wi + 1}</div>
          <div className="mobile-card-carousel grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
            {weekDates.map((date) => (
              <div key={date} className="mobile-carousel-card space-y-2">
                <div className="text-xs text-slate-500 text-center pb-1.5 border-b border-white/[0.06] mb-1">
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
  const { months, byDate } = useMemo(() => {
    const start = new Date(calendarData.startDate + 'T12:00:00');
    const end = new Date(calendarData.endDate + 'T12:00:00');
    const visibleMonths: Date[] = [];
    const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
    while (cursor <= end) {
      visibleMonths.push(new Date(cursor));
      cursor.setMonth(cursor.getMonth() + 1);
    }
    const grouped: Record<string, CalendarItem[]> = {};
    for (const item of items) {
      if (!grouped[item.date]) grouped[item.date] = [];
      grouped[item.date].push(item);
    }
    return { months: visibleMonths, byDate: grouped };
  }, [calendarData.endDate, calendarData.startDate, items]);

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
          <div key={month.toISOString()} className="calendar-week-block rounded-2xl p-4">
            <h3 className="text-white font-semibold mb-4">
              {month.toLocaleDateString('en', { month: 'long', year: 'numeric' })}
            </h3>
            <div className="calendar-7col-scroll">
            <div className="calendar-7col-inner">
            <div className="grid grid-cols-7 gap-1 mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="text-center text-xs text-slate-500 py-1 font-medium">{d}</div>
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
                    className={`min-h-[60px] rounded-xl p-1 transition-colors ${dayItems.length ? 'bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.07]' : ''}`}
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
          <div key={phase} className={`calendar-week-block rounded-2xl p-5 bg-gradient-to-br ${style}`}>
            <div className="flex flex-wrap items-center gap-3 mb-3">
              <span className={`px-3 py-1 rounded-full text-sm font-semibold border backdrop-blur-sm ${labelStyle}`}>
                {phase}
              </span>
              <span className="text-white/50 text-sm">{phaseItems.length} posts</span>
              {phaseData && (
                <span className="text-white/40 text-xs">
                  {phaseData.start} to {phaseData.end}
                </span>
              )}
              {phaseData?.percentage && (
                <span className="text-white/30 text-xs">{phaseData.percentage}% of campaign</span>
              )}
            </div>
            {phaseData?.focus && (
              <p className="text-white/40 text-xs mb-3 italic">{phaseData.focus}</p>
            )}
            <div className="mobile-card-carousel grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {phaseItems.map((item) => (
                <div key={item.id} className="mobile-carousel-card">
                  <ContentCard
                    item={item}
                    onClick={() => onSelect(item)}
                    onGenerateAsset={onGenerateAsset}
                  />
                </div>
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
    <>
    <div className="app-modal-backdrop" onClick={onClose} />
    <div className="app-modal-shell">
      <div
        className="detail-panel-modal w-full max-w-md rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto custom-scrollbar"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{platform?.icon ?? 'Post'}</span>
            <div>
              <div className={`text-sm font-semibold ${platform?.color ?? 'text-white'}`}>
                {platform?.label ?? item.platform}
              </div>
              <div className="text-xs text-white/40">{item.date} | {item.dayOfWeek}</div>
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
            {contentType?.icon} {contentType?.label ?? item.contentType} | {item.format}
          </span>
        </div>

        <div className="glass-card rounded-xl p-3">
          <div className="text-[0.6rem] font-semibold text-slate-500 mb-1.5 uppercase tracking-widest">Caption</div>
          <p className="text-sm text-white/80 leading-relaxed">{item.caption}</p>
        </div>

        {item.hashtags?.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {item.hashtags.map((tag) => (
              <span key={tag} className="text-xs px-2 py-0.5 bg-cyan-400/[0.07] border border-cyan-400/20 rounded-full text-cyan-300">
                #{tag}
              </span>
            ))}
          </div>
        )}

        {item.cta && (
          <div className="glass-card rounded-xl p-3">
            <div className="text-[0.6rem] font-semibold text-slate-500 mb-1.5 uppercase tracking-widest">Call to action</div>
            <p className="text-sm text-white font-medium">{item.cta}</p>
          </div>
        )}

        {item.imagePrompt && (
          <div className="glass-card rounded-xl p-3">
            <div className="text-[0.6rem] font-semibold text-slate-500 mb-1.5 uppercase tracking-widest">Visual Direction</div>
            <p className="text-sm text-white/70 italic">{item.imagePrompt}</p>
          </div>
        )}

        {item.promotionalAngle && (
          <div className="glass-card rounded-xl p-3">
            <div className="text-[0.6rem] font-semibold text-slate-500 mb-1.5 uppercase tracking-widest">Promotional Angle</div>
            <p className="text-sm text-white/70">{item.promotionalAngle}</p>
          </div>
        )}

        {onGenerateAsset && (
          <button
            onClick={() => { onGenerateAsset(item); onClose(); }}
            className="w-full py-3 btn-primary-cinema rounded-xl font-semibold text-white flex items-center justify-center gap-2"
          >
            <Zap className="w-4 h-4" /> Generate design from this item
          </button>
        )}
      </div>
    </div>
    </>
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
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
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
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.04] px-3 py-2 text-xs text-slate-400 transition-all hover:border-white/[0.15] hover:bg-white/[0.08] hover:text-white"
        >
          <RefreshCw className="w-3 h-3" /> New campaign
        </button>
      </div>
      <div className="scroll-x-safe flex w-full items-center gap-1 rounded-xl p-1 tab-bar-glass sm:w-fit">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            onClick={() => onViewChange(v.id)}
            className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
              view === v.id
                ? 'bg-white/12 text-white shadow-sm ring-1 ring-white/10'
                : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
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
  const hydratedRef = useRef(false);
  const [storageReady, setStorageReady] = useState(false);
  const storageKey = useMemo(() => `autodesign-content-calendar:${userEmail ?? 'demo'}`, [userEmail]);

  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    try {
      const saved = getCampaigns<PersistedCalendarState | null>(storageKey, null);
      if (!saved) return;
      if (saved.calendarData) {
        setCalendarData(saved.calendarData);
        setPhase(saved.phase === 'calendar' ? 'calendar' : 'setup');
        setView(saved.view === 'monthly' || saved.view === 'flow' ? saved.view : 'weekly');
        setSelectedItem(saved.calendarData.items.find((item) => item.id === saved.selectedItemId) ?? null);
      }
    } catch {
      removeStoredValue(storageKey);
    } finally {
      setStorageReady(true);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!storageReady) return;
    const payload: PersistedCalendarState = {
      phase: phase === 'calendar' ? 'calendar' : 'setup',
      calendarData,
      selectedItemId: selectedItem?.id ?? null,
      view,
    };
    saveCampaigns(storageKey, payload);
  }, [calendarData, phase, selectedItem?.id, storageKey, storageReady, view]);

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
        console.error('[calendar] Generation failed', {
          status: res.status,
          error: (err as { error?: string }).error,
        });
        const message = res.status === 429
          ? 'Calendar generation is busy right now. Please wait a moment and try again.'
          : 'Calendar generation is temporarily unavailable. Please try again shortly.';
        throw new Error(message);
      }
      const data = (await res.json()) as CalendarData;
      setCalendarData(data);
      setPhase('calendar');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Calendar generation is temporarily unavailable. Please try again shortly.');
      setPhase('setup');
    }
  }, []);

  const handleReset = useCallback(() => {
    setCalendarData(null);
    setPhase('setup');
    setError(null);
    setSelectedItem(null);
    removeStoredValue(storageKey);
  }, [storageKey]);

  return (
    <div className="flex h-full min-w-0 flex-col" data-tour="content-calendar">
      {phase === 'setup' && (
        <div className="flex-1 overflow-y-auto p-3 sm:flex sm:items-center sm:justify-center sm:p-6">
          <div className="w-full">
            {error && (
              <div className="max-w-2xl mx-auto mb-4 px-4 py-3 bg-red-500/[0.08] border border-red-500/20 rounded-xl text-red-300 text-sm backdrop-blur-xl shadow-[0_4px_16px_rgba(239,68,68,0.08)]">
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
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-0 sm:p-4 md:p-6">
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
