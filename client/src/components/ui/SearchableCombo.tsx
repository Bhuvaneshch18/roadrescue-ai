import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';

export interface ComboOption {
  value: string;
  label: string;
  meta?: string;
}

export function SearchableCombo({
  label,
  hint,
  value,
  options,
  placeholder,
  loading = false,
  required = false,
  maxVisible = 80,
  onChange,
  onSelectOption,
}: {
  label: string;
  hint?: string;
  value: string;
  options: ComboOption[];
  placeholder?: string;
  loading?: boolean;
  required?: boolean;
  maxVisible?: number;
  onChange: (nextValue: string) => void;
  onSelectOption?: (option: ComboOption) => void;
}) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [open]);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return options;
    const starts: ComboOption[] = [];
    const contains: ComboOption[] = [];
    for (const opt of options) {
      const hay = `${opt.label} ${opt.meta ?? ''}`.toLowerCase();
      if (opt.label.toLowerCase().startsWith(q)) {
        starts.push(opt);
      } else if (hay.includes(q)) {
        contains.push(opt);
      }
    }
    return [...starts, ...contains];
  }, [options, value]);

  const visible = filtered.slice(0, maxVisible);

  useEffect(() => {
    setActiveIndex(0);
  }, [value, open, options.length]);

  const pick = (opt: ComboOption) => {
    onChange(opt.value);
    onSelectOption?.(opt);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setActiveIndex((prev) => Math.min(prev + 1, Math.max(visible.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && open && visible[activeIndex]) {
      e.preventDefault();
      pick(visible[activeIndex]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="relative flex flex-col gap-1.5 text-[13px] font-medium text-[var(--ink-primary)]">
      <span>{label}</span>
      <div className="relative">
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          required={required}
          value={value}
          placeholder={loading ? 'Loading options…' : placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          autoComplete="off"
          className="min-h-[44px] w-full rounded-[9px] border border-[var(--border-strong)] bg-[var(--bg-sunken)] py-2 pl-3 pr-16 text-[14px] font-normal text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)]"
        />
        <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center">
          {value && (
            <button
              type="button"
              aria-label={`Clear ${label}`}
              onClick={() => {
                onChange('');
                setOpen(true);
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-primary)]"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            aria-label={`Toggle ${label} list`}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-primary)]"
          >
            <ChevronDown
              size={15}
              aria-hidden="true"
              className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 m-0 max-h-60 list-none overflow-y-auto rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-1"
          style={{ boxShadow: 'var(--shadow-floating)' }}
        >
          {loading ? (
            <li className="px-3 py-2.5 text-[13px] font-normal text-[var(--ink-muted)]">
              Loading vehicle data…
            </li>
          ) : visible.length === 0 ? (
            <li className="px-3 py-2.5 text-[13px] font-normal text-[var(--ink-muted)]">
              No exact match — you can still save “{value.trim()}” as a custom entry.
            </li>
          ) : (
            <>
              {visible.map((opt, idx) => (
                <li
                  key={`${opt.value}-${opt.meta ?? idx}`}
                  role="option"
                  aria-selected={idx === activeIndex}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(opt);
                  }}
                  className={`flex min-h-[38px] cursor-pointer items-center justify-between gap-2 rounded-[7px] px-3 py-1.5 text-[13px] font-normal transition-colors ${
                    idx === activeIndex
                      ? 'bg-[var(--bg-raised)] text-[var(--accent-ink)]'
                      : 'text-[var(--ink-primary)] hover:bg-[var(--bg-raised)]'
                  }`}
                >
                  <span className="truncate font-medium">{opt.label}</span>
                  {opt.meta && (
                    <span className="shrink-0 text-[12px] text-[var(--ink-muted)]">{opt.meta}</span>
                  )}
                </li>
              ))}
              {filtered.length > maxVisible && (
                <li className="px-3 py-2 text-[11px] font-normal text-[var(--ink-muted)]">
                  Showing first {maxVisible} of {filtered.length} matches. Keep typing to filter.
                </li>
              )}
            </>
          )}
        </ul>
      )}

      {hint && <span className="text-[12px] font-normal text-[var(--ink-muted)]">{hint}</span>}
    </div>
  );
}
