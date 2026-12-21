import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { CATEGORY_LABELS, filterVehicleCatalog, type VehicleCatalogEntry } from '../../data/vehicleCatalog';
import type { VehicleCategory } from '../../types';

const FILTER_TABS: Array<VehicleCategory | 'all'> = ['all', 'car', 'ev', 'two_wheeler', 'bus', 'truck'];

export function VehicleModelCombobox({
  id,
  label = 'Search vehicle make or model',
  placeholder = 'Type company or model (e.g., Swift, Creta, Nexon EV, Classic 350)',
  initialCategory = 'all',
  valueLabel = '',
  autoFocus = false,
  inlineList = false,
  onSelect,
  onCustomSelect,
}: {
  id?: string;
  label?: string;
  placeholder?: string;
  initialCategory?: VehicleCategory | 'all';
  valueLabel?: string;
  autoFocus?: boolean;
  inlineList?: boolean;
  onSelect: (entry: VehicleCatalogEntry) => void;
  onCustomSelect?: (rawText: string, category: VehicleCategory) => void;
}) {
  const autoId = useId();
  const inputId = id ?? `veh-combo-${autoId}`;
  const listboxId = `veh-list-${autoId}`;
  const wrapperRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState(valueLabel);
  const [open, setOpen] = useState(inlineList);
  const [categoryFilter, setCategoryFilter] = useState<VehicleCategory | 'all'>(initialCategory);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setQuery(valueLabel);
  }, [valueLabel]);

  useEffect(() => {
    if (inlineList || !open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open, inlineList]);

  const results = useMemo(
    () => filterVehicleCatalog(query, categoryFilter, 50),
    [query, categoryFilter],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query, categoryFilter]);

  const handleChoose = (entry: VehicleCatalogEntry) => {
    setQuery(`${entry.manufacturer} ${entry.model}`);
    if (!inlineList) setOpen(false);
    onSelect(entry);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, Math.max(results.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && open) {
      if (results[activeIndex]) {
        e.preventDefault();
        handleChoose(results[activeIndex]);
      } else if (query.trim().length >= 2 && onCustomSelect) {
        e.preventDefault();
        const cat = categoryFilter === 'all' ? 'car' : categoryFilter;
        onCustomSelect(query.trim(), cat);
        if (!inlineList) setOpen(false);
      }
    } else if (e.key === 'Escape' && !inlineList) {
      setOpen(false);
    }
  };

  const showCustom =
    query.trim().length >= 2 &&
    !results.some((r) => `${r.manufacturer} ${r.model}`.toLowerCase() === query.trim().toLowerCase()) &&
    Boolean(onCustomSelect);

  const listPanel = (
    <div
      className={
        inlineList
          ? 'mt-2 flex flex-col gap-2'
          : 'absolute inset-x-0 top-[calc(100%+6px)] z-50 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-2'
      }
      style={inlineList ? undefined : { boxShadow: 'var(--shadow-floating)' }}
    >
      {/* Category filter strip */}
      <div className="flex flex-wrap gap-1 px-0.5 pb-1" role="group" aria-label="Filter models by vehicle type">
        {FILTER_TABS.map((cat) => {
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[30px] rounded-[6px] px-2.5 text-[12px] font-medium transition-colors ${
                active
                  ? 'bg-[var(--accent)] text-[var(--ink-on-accent)]'
                  : 'bg-[var(--bg-raised)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          );
        })}
      </div>

      {/* Matching models listbox */}
      <ul
        id={listboxId}
        role="listbox"
        aria-label="Matching vehicle models"
        className="m-0 flex max-h-[264px] list-none flex-col gap-0.5 overflow-y-auto p-0"
      >
        {results.map((entry, idx) => {
          const highlighted = idx === activeIndex;
          return (
            <li
              key={entry.id}
              id={`${listboxId}-opt-${idx}`}
              role="option"
              aria-selected={highlighted}
              onMouseEnter={() => setActiveIndex(idx)}
              onMouseDown={(e) => {
                // Prevent input blur before selection runs
                e.preventDefault();
                handleChoose(entry);
              }}
              className={`flex min-h-[42px] cursor-pointer items-center justify-between gap-3 rounded-[8px] px-3 py-2 text-[13px] transition-colors ${
                highlighted ? 'bg-[var(--accent-soft)] text-[var(--ink-primary)]' : 'text-[var(--ink-primary)] hover:bg-[var(--bg-raised)]'
              }`}
            >
              <div className="flex min-w-0 flex-col leading-tight">
                <span className="truncate font-semibold">{entry.model}</span>
                <span className="truncate text-[12px] text-[var(--ink-muted)]">{entry.manufacturer}</span>
              </div>
              <span className="shrink-0 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-raised)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                {CATEGORY_LABELS[entry.category]}
              </span>
            </li>
          );
        })}

        {results.length === 0 && (
          <li className="px-3 py-3 text-[13px] text-[var(--ink-muted)]">
            No matching model found in the catalog for “{query}”.
          </li>
        )}

        {showCustom && onCustomSelect && (
          <li className="border-t border-[var(--border-subtle)] pt-1">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                const cat = categoryFilter === 'all' ? 'car' : categoryFilter;
                onCustomSelect(query.trim(), cat);
                if (!inlineList) setOpen(false);
              }}
              className="flex min-h-[40px] w-full items-center justify-between rounded-[8px] px-3 py-2 text-left text-[13px] font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-soft)]"
            >
              <span>Use custom vehicle: “{query.trim()}”</span>
            </button>
          </li>
        )}
      </ul>

      <div className="px-2 pt-1 text-[11px] text-[var(--ink-muted)]">
        Showing {results.length} matching model{results.length === 1 ? '' : 's'} — type company or model to filter
      </div>
    </div>
  );

  return (
    <div className="relative flex flex-col gap-1.5" ref={wrapperRef}>
      {label && (
        <label htmlFor={inputId} className="text-[13px] font-medium text-[var(--ink-primary)]">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <Search size={16} className="pointer-events-none absolute left-3 text-[var(--ink-muted)]" aria-hidden="true" />
        <input
          id={inputId}
          type="text"
          role="combobox"
          autoFocus={autoFocus}
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={open && results[activeIndex] ? `${listboxId}-opt-${activeIndex}` : undefined}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="min-h-[44px] w-full rounded-[9px] border border-[var(--border-strong)] bg-[var(--bg-sunken)] py-2 pl-9 pr-16 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)]"
        />
        <div className="absolute right-1.5 flex items-center gap-0.5">
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQuery('');
                if (!open) setOpen(true);
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--ink-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-primary)]"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
          {!inlineList && (
            <button
              type="button"
              aria-label={open ? 'Close vehicle dropdown' : 'Open vehicle dropdown'}
              onClick={() => setOpen((v) => !v)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--ink-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-primary)]"
            >
              <ChevronDown
                size={16}
                aria-hidden="true"
                className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
              />
            </button>
          )}
        </div>
      </div>

      {open && listPanel}
    </div>
  );
}
