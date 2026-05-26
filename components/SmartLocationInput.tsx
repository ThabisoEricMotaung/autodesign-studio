'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  LocationOption,
  TOP_LOCATION_SUGGESTIONS,
  findNearestLocation,
  searchLocationOptions,
} from '../lib/southAfricaLocations';

const RECENT_LOCATION_STORAGE_KEY = 'smart-location-recent-locations';
const MAX_RECENT_SUGGESTIONS = 5;

const normalizeValue = (value: string) => value.trim().toLowerCase();

const loadRecentLocations = (): LocationOption[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_LOCATION_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocationOption[];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT_SUGGESTIONS) : [];
  } catch {
    return [];
  }
};

const saveRecentLocations = (locations: LocationOption[]) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RECENT_LOCATION_STORAGE_KEY, JSON.stringify(locations.slice(0, MAX_RECENT_SUGGESTIONS)));
  } catch {
    // ignore storage errors
  }
};

function dedupeLocations(locations: LocationOption[]) {
  const seen = new Set<string>();
  return locations.filter((option) => {
    if (seen.has(option.value)) return false;
    seen.add(option.value);
    return true;
  });
}

export default function SmartLocationInput({
  value,
  onChange,
  placeholder = 'Search city, province, or district',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [query, setQuery] = useState(value);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [recentLocations, setRecentLocations] = useState<LocationOption[]>([]);
  const [nearbyLocation, setNearbyLocation] = useState<LocationOption | null>(null);
  const [geoStatus, setGeoStatus] = useState<'idle' | 'pending' | 'detected' | 'denied' | 'error'>('idle');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    setRecentLocations(loadRecentLocations());
  }, []);

  useEffect(() => {
    if (!value.trim() && geoStatus === 'idle' && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      setGeoStatus('pending');
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const nearest = findNearestLocation(position.coords.latitude, position.coords.longitude);
          if (nearest) {
            onChange(nearest.label);
            setNearbyLocation(nearest);
            setRecentLocations((current) => {
              const next = dedupeLocations([nearest, ...current]).slice(0, MAX_RECENT_SUGGESTIONS);
              saveRecentLocations(next);
              return next;
            });
            setGeoStatus('detected');
          } else {
            setGeoStatus('error');
          }
        },
        () => {
          setGeoStatus('denied');
        },
        { timeout: 7000, maximumAge: 10000, enableHighAccuracy: false },
      );
    }
  }, [geoStatus, onChange, value]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current?.contains(event.target as Node)) return;
      setIsOpen(false);
    };

    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const visibleSuggestions = useMemo(() => {
    const normalized = normalizeValue(query);
    const recentMatches = recentLocations.filter((location) =>
      normalizeValue(location.label).includes(normalized) || normalizeValue(location.province).includes(normalized),
    );

    if (normalized) {
      const searchResults = searchLocationOptions(normalized, nearbyLocation ?? undefined);
      return dedupeLocations([...recentMatches, ...searchResults]).slice(0, 7);
    }

    if (nearbyLocation) {
      return dedupeLocations([nearbyLocation, ...recentLocations, ...TOP_LOCATION_SUGGESTIONS]).slice(0, 7);
    }

    return dedupeLocations([...recentLocations, ...TOP_LOCATION_SUGGESTIONS]).slice(0, 7);
  }, [nearbyLocation, query, recentLocations]);

  const selectLocation = (locationOption: LocationOption) => {
    const nextValue = locationOption.label;
    onChange(nextValue);
    setQuery(nextValue);
    setIsOpen(false);
    setHighlightedIndex(0);
    setRecentLocations((current) => {
      const next = dedupeLocations([locationOption, ...current]).slice(0, MAX_RECENT_SUGGESTIONS);
      saveRecentLocations(next);
      return next;
    });
  };

  const handleInputChange = (nextValue: string) => {
    setQuery(nextValue);
    onChange(nextValue);
    setIsOpen(true);
    setHighlightedIndex(0);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!visibleSuggestions.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setIsOpen(true);
      setHighlightedIndex((current) => Math.min(current + 1, visibleSuggestions.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((current) => Math.max(current - 1, 0));
    } else if (event.key === 'Enter') {
      if (!isOpen) return;
      event.preventDefault();
      selectLocation(visibleSuggestions[highlightedIndex]);
    } else if (event.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const helperText = geoStatus === 'pending'
    ? 'Locating nearby city…'
    : geoStatus === 'detected'
      ? `Auto-detected nearby location: ${nearbyLocation?.label}`
      : geoStatus === 'denied'
        ? 'Geolocation denied. Search manually.'
        : 'Search provinces, cities, or popular districts.';

  return (
    <div ref={wrapperRef} className="relative space-y-2">
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(event) => handleInputChange(event.target.value)}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-label="Location"
          placeholder={placeholder}
          className="w-full rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3 text-sm leading-5 text-white outline-none transition duration-200 placeholder:text-slate-500 focus:border-cyan-300/60 focus:bg-white/15 focus:ring-2 focus:ring-cyan-300/20"
        />
      </div>
      <div className="flex flex-col gap-1 text-xs leading-5 text-slate-400 sm:flex-row sm:items-start sm:justify-between">
        <p className="min-w-0 text-slate-400">{helperText}</p>
        <p className="shrink-0 text-slate-500">
          {visibleSuggestions.length > 0 ? `${visibleSuggestions.length} suggestions` : 'No matches yet'}
        </p>
      </div>

      {isOpen && visibleSuggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 z-[70] mt-1 max-h-72 overflow-auto rounded-3xl border border-white/15 bg-slate-950 p-1.5 shadow-[0_22px_70px_rgba(0,0,0,0.45)] backdrop-blur-xl"
        >
          {visibleSuggestions.map((suggestion, index) => (
            <li
              key={suggestion.value}
              role="option"
              aria-selected={highlightedIndex === index}
              onMouseDown={(event) => {
                event.preventDefault();
                selectLocation(suggestion);
              }}
              onMouseEnter={() => setHighlightedIndex(index)}
              className={`flex cursor-pointer flex-col gap-0.5 rounded-2xl px-3 py-3 transition ${
                highlightedIndex === index
                  ? 'bg-white/10 text-white ring-1 ring-cyan-300/40'
                  : 'text-slate-200 hover:bg-white/5'
              }`}
            >
              <span className="text-sm font-semibold">{suggestion.label}</span>
              <span className="text-xs text-slate-400">
                {suggestion.description} · {suggestion.province}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
