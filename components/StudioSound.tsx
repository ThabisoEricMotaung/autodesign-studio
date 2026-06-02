'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Music2, Play, Pause, Square, Volume2, VolumeX, X, Sparkles } from 'lucide-react';
import { getPreferences, savePreferences } from '@/lib/storage/localStorageAdapter';

type MoodId =
  | 'deep-focus' | 'midnight-jazz' | 'rain-piano' | 'nature-sounds'
  | 'reggae-vibes' | 'classical-focus' | 'lofi-studio' | 'amapiano-energy'
  | 'coffee-shop' | 'ocean-ambience';

interface Mood { id: MoodId; label: string; emoji: string; file: string; }
interface Prefs { mood: MoodId | null; volume: number; muted: boolean; enabled: boolean; }

const STORAGE_KEY = 'autodesign-studio-sound';
const DEFAULT_PREFS: Prefs = { mood: null, volume: 0.65, muted: false, enabled: true };

const MOODS: Mood[] = [
  { id: 'deep-focus',      label: 'Deep Focus',      emoji: '🎯', file: '/audio/deep-focus.mp3'      },
  { id: 'midnight-jazz',   label: 'Midnight Jazz',   emoji: '🎷', file: '/audio/midnight-jazz.mp3'   },
  { id: 'rain-piano',      label: 'Rain and Piano',  emoji: '🌧️', file: '/audio/rain-piano.mp3'      },
  { id: 'nature-sounds',   label: 'Nature Sounds',   emoji: '🌿', file: '/audio/nature-sounds.mp3'   },
  { id: 'reggae-vibes',    label: 'Reggae Vibes',    emoji: '🎸', file: '/audio/reggae-vibes.mp3'    },
  { id: 'classical-focus', label: 'Classical Focus', emoji: '🎻', file: '/audio/classical-focus.mp3' },
  { id: 'lofi-studio',     label: 'Lo-fi Studio',    emoji: '📻', file: '/audio/lofi-studio.mp3'     },
  { id: 'amapiano-energy', label: 'Amapiano Energy', emoji: '🎹', file: '/audio/amapiano-energy.mp3' },
  { id: 'coffee-shop',     label: 'Coffee Shop',     emoji: '☕', file: '/audio/coffee-shop.mp3'     },
  { id: 'ocean-ambience',  label: 'Ocean Ambience',  emoji: '🌊', file: '/audio/ocean-ambience.mp3'  },
];

const DESIGN_MOOD_MAP: { keywords: string[]; mood: MoodId }[] = [
  { keywords: ['luxury','event','gala','wedding','premium','vip','formal','cocktail'], mood: 'midnight-jazz'   },
  { keywords: ['fitness','gym','sport','workout','energy','dance','club','amapiano'],  mood: 'amapiano-energy' },
  { keywords: ['corporate','business','professional','office','law','finance'],         mood: 'deep-focus'      },
  { keywords: ['education','school','university','academic','study','learn'],           mood: 'classical-focus' },
  { keywords: ['nature','wellness','yoga','organic','eco','health','spa','retreat'],    mood: 'nature-sounds'   },
  { keywords: ['restaurant','cafe','coffee','food','bistro','bakery','brunch'],         mood: 'coffee-shop'     },
  { keywords: ['ocean','beach','coastal','sea','marine','summer','resort'],             mood: 'ocean-ambience'  },
  { keywords: ['rain','piano','calm','peaceful','relaxing','quiet'],                    mood: 'rain-piano'      },
  { keywords: ['reggae','tropical','caribbean','island','vibes','rasta'],               mood: 'reggae-vibes'    },
  { keywords: ['creative','studio','design','art','lofi','lo-fi','chill'],              mood: 'lofi-studio'     },
];

function getSuggestedMood(eventType?: string | null): MoodId | null {
  if (!eventType) return null;
  const lower = eventType.toLowerCase();
  for (const { keywords, mood } of DESIGN_MOOD_MAP) {
    if (keywords.some((k) => lower.includes(k))) return mood;
  }
  return null;
}

function loadPrefs(): Prefs {
  try {
    const p = getPreferences<Partial<Prefs>>(STORAGE_KEY, {});
    return {
      mood:    (p.mood ?? null) as MoodId | null,
      volume:  typeof p.volume === 'number' ? Math.min(1, Math.max(0, p.volume)) : DEFAULT_PREFS.volume,
      muted:   p.muted  ?? false,
      enabled: p.enabled !== false,
    };
  } catch { return { ...DEFAULT_PREFS }; }
}

function savePrefs(p: Prefs): void {
  try { savePreferences(STORAGE_KEY, p); } catch { /* storage unavailable */ }
}

export default function StudioSound({ eventType, placement = 'nav', sidebarExpanded = true }: { eventType?: string | null; placement?: 'nav' | 'sidebar'; sidebarExpanded?: boolean }) {
  const [mounted,        setMounted]        = useState(false);
  const [prefs,          setPrefs]          = useState<Prefs>({ ...DEFAULT_PREFS });
  const [panelOpen,      setPanelOpen]      = useState(false);
  const [isPlaying,      setIsPlaying]      = useState(false);
  const [audioError,     setAudioError]     = useState(false);
  const [continuePrompt, setContinuePrompt] = useState(false);
  const audioRef     = useRef<HTMLAudioElement | null>(null);
  const panelRef     = useRef<HTMLDivElement>(null);
  const dismissTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const currentMood     = MOODS.find((m) => m.id === prefs.mood) ?? null;
  const suggestedMoodId = getSuggestedMood(eventType);
  const suggestedMood   = (suggestedMoodId && suggestedMoodId !== prefs.mood)
    ? MOODS.find((m) => m.id === suggestedMoodId) : null;

  useEffect(() => {
    setMounted(true);
    const saved = loadPrefs();
    setPrefs(saved);
    const audio = new Audio();
    audio.loop    = true;
    audio.preload = 'none';
    audioRef.current = audio;
    const onError = () => { setAudioError(true); setIsPlaying(false); };
    const onPlay  = () =>   setIsPlaying(true);
    const onPause = () =>   setIsPlaying(false);
    audio.addEventListener('error', onError);
    audio.addEventListener('play',  onPlay);
    audio.addEventListener('pause', onPause);
    if (saved.mood && saved.enabled) {
      const m = MOODS.find((x) => x.id === saved.mood);
      if (m) { audio.src = m.file; audio.volume = saved.muted ? 0 : saved.volume; }
      setContinuePrompt(true);
      dismissTimer.current = setTimeout(() => setContinuePrompt(false), 12_000);
    }
    return () => {
      audio.removeEventListener('error', onError);
      audio.removeEventListener('play',  onPlay);
      audio.removeEventListener('pause', onPause);
      audio.pause(); audio.src = ''; audioRef.current = null;
      clearTimeout(dismissTimer.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!panelOpen) return;
    const handle = (e: MouseEvent) => {
      if (!panelRef.current?.contains(e.target as Node)) setPanelOpen(false);
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [panelOpen]);

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = prefs.muted ? 0 : prefs.volume;
  }, [prefs.volume, prefs.muted]);

  const updatePrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefs((prev) => { const next = { ...prev, ...patch }; savePrefs(next); return next; });
  }, []);

  const handleStop = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
  }, []);

  // On/Off toggle — panel stays open so the user sees the state change
  const handleToggleEnabled = useCallback(() => {
    if (prefs.enabled) {
      handleStop();
      updatePrefs({ enabled: false });
      setContinuePrompt(false);
      clearTimeout(dismissTimer.current);
    } else {
      // Re-enable without autoplay — user must press Play
      updatePrefs({ enabled: true });
    }
  }, [prefs.enabled, handleStop, updatePrefs]);

  const handlePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !prefs.mood || !prefs.enabled) return;
    setAudioError(false);
    try {
      audio.volume = prefs.muted ? 0 : prefs.volume;
      await audio.play();
      clearTimeout(dismissTimer.current);
      setContinuePrompt(false);
    } catch { setAudioError(true); }
  }, [prefs.mood, prefs.volume, prefs.muted, prefs.enabled]);

  const handlePause = useCallback(() => { audioRef.current?.pause(); }, []);

  const handleMoodSelect = useCallback((id: MoodId) => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause(); audio.currentTime = 0;
      const m = MOODS.find((x) => x.id === id);
      if (m) { audio.src = m.file; audio.load(); audio.volume = prefs.muted ? 0 : prefs.volume; }
    }
    setAudioError(false);
    updatePrefs({ mood: id });
    setContinuePrompt(false);
    clearTimeout(dismissTimer.current);
  }, [prefs.volume, prefs.muted, updatePrefs]);

  if (!mounted) return null;

  const controlsDisabled = !prefs.enabled;

  return (
    <div ref={panelRef} className={placement === 'sidebar' ? 'studio-sound-root studio-sound-root--sidebar' : 'studio-sound-root'}>
      {continuePrompt && currentMood && prefs.enabled && (
        <div className="studio-sound-continue" role="alertdialog" aria-label="Continue Studio Sound?">
          <span className="studio-sound-continue-emoji" aria-hidden="true">{currentMood.emoji}</span>
          <div className="studio-sound-continue-body">
            <p className="studio-sound-continue-name">{currentMood.label}</p>
            <p className="studio-sound-continue-hint">Continue Studio Sound?</p>
          </div>
          <button type="button" className="studio-sound-continue-btn"
            onClick={handlePlay} aria-label={`Resume ${currentMood.label}`}>
            <Play className="h-3 w-3" aria-hidden /> Resume
          </button>
          <button type="button" className="studio-sound-continue-close" aria-label="Dismiss"
            onClick={() => { clearTimeout(dismissTimer.current); setContinuePrompt(false); }}>
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      )}

      {panelOpen && (
          <div className="studio-sound-panel" role="region" aria-label="Studio Sound player">

            <div className="studio-sound-header">
              <div className="flex min-w-0 items-center gap-1.5">
                <Music2 className="h-3.5 w-3.5 shrink-0 text-indigo-400" aria-hidden />
                <span className="studio-sound-title">Studio Sound</span>
                {isPlaying && prefs.enabled && <span className="studio-sound-live-dot" aria-label="Currently playing" />}
              </div>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  className={prefs.enabled ? 'studio-sound-toggle-btn studio-sound-toggle-on' : 'studio-sound-toggle-btn studio-sound-toggle-off'}
                  onClick={handleToggleEnabled}
                  aria-label={prefs.enabled ? 'Turn off Studio Sound' : 'Turn on Studio Sound'}
                  aria-pressed={prefs.enabled}
                >
                  {prefs.enabled ? 'On' : 'Off'}
                </button>
                <button type="button" className="studio-sound-icon-btn"
                  onClick={() => setPanelOpen(false)} aria-label="Close Studio Sound panel">
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>
            </div>

            {!prefs.enabled && (
              <div className="studio-sound-disabled-banner" role="status" aria-live="polite">
                Studio Sound is off
              </div>
            )}

            {prefs.enabled && (
              <div className="studio-sound-now-playing">
                {currentMood ? (
                  <>
                    <span className="text-xl leading-none" aria-hidden="true">{currentMood.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <p className="studio-sound-now-name">{currentMood.label}</p>
                      {audioError ? (
                        <p className="studio-sound-soon">Preview audio coming soon</p>
                      ) : isPlaying ? (
                        <p className="studio-sound-status-on">Playing · ambient loop</p>
                      ) : (
                        <p className="studio-sound-status-off">Ready · press play</p>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="studio-sound-select-hint">Select a mood below to begin</p>
                )}
              </div>
            )}

            <div className={controlsDisabled ? 'studio-sound-controls studio-sound-controls-disabled' : 'studio-sound-controls'}
              role="group" aria-label="Playback controls">
              <button type="button"
                className={isPlaying ? 'studio-sound-ctrl studio-sound-ctrl-pause' : 'studio-sound-ctrl studio-sound-ctrl-play'}
                onClick={isPlaying ? handlePause : handlePlay}
                disabled={!prefs.mood || controlsDisabled}
                aria-label={isPlaying ? 'Pause' : 'Play'} aria-pressed={isPlaying}>
                {isPlaying ? <Pause className="h-3.5 w-3.5" aria-hidden /> : <Play className="h-3.5 w-3.5" aria-hidden />}
              </button>
              <button type="button" className="studio-sound-ctrl-sm"
                onClick={handleStop} disabled={!prefs.mood || controlsDisabled} aria-label="Stop">
                <Square className="h-3 w-3" aria-hidden />
              </button>
              <div className="studio-sound-divider" aria-hidden="true" />
              <button type="button" className="studio-sound-ctrl-sm"
                onClick={() => updatePrefs({ muted: !prefs.muted })}
                disabled={controlsDisabled}
                aria-label={prefs.muted ? 'Unmute' : 'Mute'} aria-pressed={prefs.muted}>
                {prefs.muted ? <VolumeX className="h-3.5 w-3.5" aria-hidden /> : <Volume2 className="h-3.5 w-3.5" aria-hidden />}
              </button>
              <input type="range" min="0" max="1" step="0.05"
                value={prefs.muted ? 0 : prefs.volume}
                onChange={(e) => { const v = Number(e.target.value); updatePrefs({ volume: v, muted: v === 0 }); }}
                disabled={controlsDisabled}
                className="studio-sound-volume" aria-label="Volume"
                aria-valuetext={`${Math.round((prefs.muted ? 0 : prefs.volume) * 100)}%`} />
            </div>

            {prefs.enabled && suggestedMood && (
              <button type="button" className="studio-sound-suggestion"
                onClick={() => handleMoodSelect(suggestedMood.id)}>
                <Sparkles className="h-3 w-3 shrink-0" aria-hidden />
                <span>AI pick: <strong>{suggestedMood.label}</strong> {suggestedMood.emoji}</span>
              </button>
            )}

            <div className={controlsDisabled ? 'studio-sound-grid studio-sound-grid-disabled' : 'studio-sound-grid'}
              role="listbox" aria-label="Sound moods" aria-multiselectable="false">
              {MOODS.map((mood) => {
                const active = prefs.mood === mood.id;
                return (
                  <button key={mood.id} type="button" role="option" aria-selected={active}
                    className={active ? 'studio-sound-mood studio-sound-mood-on' : 'studio-sound-mood'}
                    onClick={() => handleMoodSelect(mood.id)}
                    disabled={controlsDisabled}>
                    <span className="studio-sound-mood-emoji" aria-hidden="true">{mood.emoji}</span>
                    <span className="studio-sound-mood-label">{mood.label}</span>
                  </button>
                );
              })}
            </div>

            <p className="studio-sound-footer">Premium sound packs · coming soon</p>
          </div>
        )}

        <button type="button"
          className={[
            'studio-sound-trigger',
            !prefs.enabled                  && 'studio-sound-trigger-off',
            prefs.enabled && isPlaying      && 'studio-sound-trigger-on',
            panelOpen                       && 'studio-sound-trigger-open',
            placement === 'sidebar' && sidebarExpanded  && 'studio-sound-trigger--sidebar-expanded',
            placement === 'sidebar' && !sidebarExpanded && 'studio-sound-trigger--icon-only',
          ].filter(Boolean).join(' ')}
          onClick={() => {
            setPanelOpen((v) => !v);
            setContinuePrompt(false);
            clearTimeout(dismissTimer.current);
          }}
          aria-label={panelOpen ? 'Close Studio Sound' : 'Open Studio Sound'}
          aria-expanded={panelOpen} aria-haspopup="dialog">
          <Music2 className="h-4 w-4 shrink-0" aria-hidden />
          <span className="studio-sound-trigger-label">Studio Sound</span>
          {isPlaying && prefs.enabled && <span className="studio-sound-pulse" aria-hidden="true" />}
      </button>
    </div>
  );
}
