import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ChevronDown, Search, Check, X } from 'lucide-react';

/**
 * Accessible searchable dropdown component matching the Apollo Tyres UI design system.
 */
export function SearchableSelect({
  options = [],
  value = '',
  onChange,
  placeholder = 'Select an option',
  searchPlaceholder = 'Search...',
  emptyMessage = 'No matching options found.',
  disabled = false,
  loading = false,
  id
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const normalizedOptions = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === 'string'
          ? { value: opt, label: opt }
          : { value: String(opt.value ?? opt.name ?? ''), label: String(opt.label ?? opt.name ?? '') }
      ),
    [options]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [normalizedOptions, query]);

  const selectedOption = useMemo(
    () => normalizedOptions.find((opt) => opt.value === value) || null,
    [normalizedOptions, value]
  );

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setHighlightedIdx(0);
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 15);
      return () => clearTimeout(timer);
    } else {
      setQuery('');
    }
  }, [open]);

  const selectOption = (opt) => {
    onChange?.(opt.value);
    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e) => {
    if (disabled || loading) return;
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        filteredOptions.length > 0 ? Math.min(prev + 1, filteredOptions.length - 1) : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredOptions[highlightedIdx]) {
        selectOption(filteredOptions[highlightedIdx]);
      }
    }
  };

  return (
    <div ref={containerRef} className="relative w-full" onKeyDown={handleKeyDown}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        disabled={disabled || loading}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 rounded-[8px] border-[1.5px] px-3 py-2.5 text-sm text-left outline-none transition ${
          open
            ? 'border-[var(--purple-600)] ring-[3px] ring-[var(--purple-100)] bg-white dark:bg-slate-800'
            : 'border-[var(--gray-300)] dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[var(--purple-400)]'
        } ${disabled || loading ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <span
          className={`truncate ${
            selectedOption
              ? 'text-[var(--gray-900)] dark:text-white font-medium'
              : 'text-[var(--gray-400)] dark:text-slate-400'
          }`}
        >
          {loading ? 'Loading areas...' : selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--gray-500)] transition-transform ${
            open ? 'rotate-180 text-[var(--purple-600)]' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 z-50 rounded-[10px] border border-[var(--border)] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-[var(--shadow-lg,0_10px_25px_-5px_rgba(0,0,0,0.12))] overflow-hidden"
        >
          <div className="p-2 border-b border-[var(--border)] dark:border-slate-800 bg-[var(--bg-soft)] dark:bg-slate-800/70">
            <div className="relative flex items-center">
              <Search className="h-3.5 w-3.5 text-[var(--gray-400)] absolute left-2.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightedIdx(0);
                }}
                placeholder={searchPlaceholder}
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-[6px] border border-[var(--gray-300)] dark:border-slate-700 bg-white dark:bg-slate-900 text-[var(--gray-900)] dark:text-white outline-none focus:border-[var(--purple-600)]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 text-[var(--gray-400)] hover:text-[var(--gray-700)] dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto py-1">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-[var(--gray-500)] dark:text-slate-400">
                {emptyMessage}
              </div>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightedIdx;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIdx(idx)}
                    onClick={() => selectOption(opt)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs sm:text-[13px] transition ${
                      isSelected
                        ? 'bg-[var(--purple-50)] dark:bg-purple-950/50 text-[var(--purple-700)] dark:text-purple-200 font-bold'
                        : isHighlighted
                        ? 'bg-slate-100 dark:bg-slate-800 text-[var(--gray-900)] dark:text-white'
                        : 'text-[var(--gray-800)] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[var(--purple-600)] dark:text-purple-300" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
