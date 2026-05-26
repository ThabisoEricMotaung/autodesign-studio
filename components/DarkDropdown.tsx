'use client';

import { useEffect, useId, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';

type DropdownOption = {
  value: string;
  label: string;
};

export default function DarkDropdown({
  value,
  options,
  onChange,
  onFocus,
  onBlur,
  onOpenChange,
  ariaLabel,
  placeholder = 'Select an option',
  searchable = true,
}: {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onOpenChange?: (open: boolean) => void;
  ariaLabel: string;
  placeholder?: string;
  searchable?: boolean;
}) {
  const dropdownId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  const selectedOption = useMemo(
    () => options.find((option) => option.value === value),
    [options, value],
  );
  const filteredOptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return options;
    return options.filter((option) => (
      option.label.toLowerCase().includes(query) || option.value.toLowerCase().includes(query)
    ));
  }, [options, search]);

  useEffect(() => {
    onOpenChange?.(open);
  }, [onOpenChange, open]);

  useEffect(() => {
    if (!open) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    window.addEventListener('pointerdown', closeOnOutsideClick);
    return () => window.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [open]);

  useEffect(() => {
    if (!open || !searchable) return;
    window.requestAnimationFrame(() => searchRef.current?.focus());
  }, [open, searchable]);

  const closeMenu = () => {
    setOpen(false);
    setSearch('');
  };

  const selectOption = (option: DropdownOption | undefined) => {
    if (!option) return;
    onChange(option.value);
    closeMenu();
    buttonRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => ((open ? current : selectedIndex) + 1) % Math.max(filteredOptions.length, 1));
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => ((open ? current : selectedIndex) - 1 + Math.max(filteredOptions.length, 1)) % Math.max(filteredOptions.length, 1));
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (open) {
        selectOption(filteredOptions[activeIndex]);
      } else {
        setOpen(true);
      }
      return;
    }

    if (event.key === 'Escape') {
      closeMenu();
    }
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % Math.max(filteredOptions.length, 1));
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => (current - 1 + Math.max(filteredOptions.length, 1)) % Math.max(filteredOptions.length, 1));
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      selectOption(filteredOptions[activeIndex]);
      return;
    }

    if (event.key === 'Escape') {
      closeMenu();
      buttonRef.current?.focus();
    }
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    closeMenu();
    onBlur?.();
  };

  return (
    <div ref={containerRef} className={`relative ${open ? 'z-[80]' : 'z-0'}`} onFocus={onFocus} onBlur={handleBlur}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={dropdownId}
        onClick={() => {
          setActiveIndex(selectedIndex);
          setOpen((current) => !current);
        }}
        onKeyDown={handleKeyDown}
        className="adaptive-control adaptive-focus flex w-full items-center justify-between gap-3 rounded-3xl border px-4 py-3 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] outline-none transition"
      >
        <span className={`truncate ${selectedOption ? '' : 'text-muted'}`}>{selectedOption?.label ?? placeholder}</span>
        <span className={`text-xs text-cyan-200 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true">v</span>
      </button>

      {open && (
        <div
          id={dropdownId}
          role="listbox"
          aria-label={ariaLabel}
          className="adaptive-surface absolute left-0 right-0 top-[calc(100%+0.65rem)] z-[90] max-w-full overflow-hidden rounded-3xl border border-white/15 bg-slate-950/98 p-2 shadow-[0_28px_80px_rgba(2,6,23,0.68)] backdrop-blur-xl"
        >
          {searchable && (
            <div className="pb-2">
              <input
                ref={searchRef}
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder={`Search ${ariaLabel.toLowerCase()}...`}
                className="adaptive-control adaptive-focus w-full rounded-2xl border px-3.5 py-2.5 text-sm outline-none"
              />
            </div>
          )}
          <div className="max-h-64 overflow-y-auto overscroll-contain p-1">
          {filteredOptions.length === 0 && (
            <p className="px-3 py-2.5 text-sm text-muted">No matches found.</p>
          )}
          {filteredOptions.map((option, index) => {
            const selected = option.value === value;
            const active = index === activeIndex;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectOption(option)}
                className={`w-full rounded-2xl px-3.5 py-3 text-left text-sm leading-5 transition ${
                  selected || active
                    ? 'theme-menu-active text-primary ring-1 ring-cyan-300/25'
                    : 'text-secondary hover:bg-white/10 hover:text-primary'
                }`}
              >
                {option.label}
              </button>
            );
          })}
          </div>
        </div>
      )}
    </div>
  );
}
