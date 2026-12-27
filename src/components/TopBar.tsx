import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  Download,
  FileText,
  FlaskConical,
  List,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { DatasetSource, StatusFilter, TrafficFilters, TrafficSummary } from '../types/har';
import type { SecurityAnalysis, Severity, WorkspaceView } from '../types/security';
import { STATUS_FILTER_OPTIONS } from '../utils/filter';
import { formatBytes, formatLoadTime, scoreRating, severityDotTone } from '../utils/format';
import { SEVERITY_LABELS, SEVERITY_ORDER } from '../utils/securityAnalyzer';
import { Brand } from './Brand';

interface TopBarProps {
  summary: TrafficSummary;
  security: SecurityAnalysis;
  fileName: string;
  source: DatasetSource;
  activeView: WorkspaceView;
  filters: TrafficFilters;
  methods: string[];
  visibleCount: number;
  totalCount: number;
  activeFilters: boolean;
  findingsOnly: boolean;
  onExportMarkdown: () => void;
  onExportJson: () => void;
  onViewChange: (view: WorkspaceView) => void;
  onFiltersChange: (filters: TrafficFilters) => void;
  onFindingsOnlyChange: (value: boolean) => void;
  onResetFilters: () => void;
  onClear: () => void;
}

interface StatProps {
  label: string;
  shortLabel?: string;
  value: string;
  valueClassName?: string;
}

function Stat({ label, shortLabel, value, valueClassName = 'text-zinc-100' }: StatProps) {
  return (
    <div className="flex min-w-0 flex-col xl:border-l xl:border-line xl:px-5 xl:first:border-l-0 xl:first:pl-0 xl:last:pr-0">
      <dt className="text-[9.5px] font-medium uppercase leading-[1.3] tracking-[0.12em] text-zinc-500 sm:text-[10px] xl:whitespace-nowrap xl:tracking-[0.14em]">
        {shortLabel ? (
          <>
            <span className="xl:hidden">{shortLabel}</span>
            <span className="hidden xl:inline">{label}</span>
          </>
        ) : (
          label
        )}
      </dt>
      <dd className={`mt-1.5 font-mono text-[13px] font-medium leading-none tabular-nums ${valueClassName}`}>
        {value}
      </dd>
    </div>
  );
}

interface FilterSelectProps {
  label: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  onChange: (value: string) => void;
}

function FilterSelect({ label, value, options, onChange }: FilterSelectProps) {
  return (
    <div className="relative shrink-0">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-8 w-full appearance-none rounded-md border border-line bg-[#0b0b0d] pl-3 pr-8 text-[12px] text-zinc-300 outline-none transition-colors hover:border-zinc-600 focus:border-zinc-500"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={13}
        strokeWidth={1.8}
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500"
        aria-hidden="true"
      />
    </div>
  );
}

function ViewSwitcher({
  activeView,
  totalFindings,
  onViewChange,
}: {
  activeView: WorkspaceView;
  totalFindings: number;
  onViewChange: (view: WorkspaceView) => void;
}) {
  const base =
    'inline-flex h-7 items-center gap-1.5 rounded-[5px] px-2.5 text-[11.5px] font-medium outline-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
  const active = 'bg-zinc-800 text-zinc-50';
  const idle = 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200';

  return (
    <div
      role="group"
      aria-label="Workspace view"
      className="inline-flex shrink-0 rounded-md border border-line bg-[#0b0b0d] p-0.5"
    >
      <button
        type="button"
        aria-pressed={activeView === 'requests'}
        onClick={() => onViewChange('requests')}
        className={`${base} ${activeView === 'requests' ? active : idle}`}
      >
        <List size={12} strokeWidth={1.9} aria-hidden="true" />
        Requests
      </button>
      <button
        type="button"
        aria-pressed={activeView === 'waterfall'}
        onClick={() => onViewChange('waterfall')}
        className={`${base} ${activeView === 'waterfall' ? active : idle}`}
      >
        <BarChart3 size={12} strokeWidth={1.9} aria-hidden="true" />
        Waterfall
      </button>
      <button
        type="button"
        aria-pressed={activeView === 'audit'}
        onClick={() => onViewChange('audit')}
        className={`${base} ${activeView === 'audit' ? active : idle}`}
      >
        <ShieldAlert size={12} strokeWidth={1.9} aria-hidden="true" />
        Security Audit ({totalFindings})
      </button>
    </div>
  );
}

function ExportMenu({
  onMarkdown,
  onJson,
}: {
  onMarkdown: () => void;
  onJson: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointer = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-[#0b0b0d] px-2.5 text-[11.5px] font-medium text-zinc-300 outline-none transition-colors hover:border-zinc-600 hover:text-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Download size={13} strokeWidth={1.8} aria-hidden="true" />
        <span className="hidden sm:inline">Export</span>
        <ChevronDown size={12} strokeWidth={1.8} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-1 w-40 overflow-hidden rounded-md border border-line bg-[#111113] p-1 shadow-xl shadow-black/40"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onMarkdown();
              setOpen(false);
            }}
            className="flex w-full items-center rounded px-2.5 py-1.5 text-left text-[11.5px] text-zinc-300 outline-none transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:bg-zinc-800"
          >
            Markdown (.md)
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onJson();
              setOpen(false);
            }}
            className="flex w-full items-center rounded px-2.5 py-1.5 text-left text-[11.5px] text-zinc-300 outline-none transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:bg-zinc-800"
          >
            JSON (.json)
          </button>
        </div>
      )}
    </div>
  );
}

function ScoreBadge({ score }: { score: number }) {
  const rating = scoreRating(score);
  const Icon = score >= 70 ? ShieldCheck : ShieldAlert;

  return (
    <div
      title={`Security score ${score}/100 · ${rating.label}. Each unique finding deducts: critical 30, high 15, medium 6, low 2, info 0.`}
      className={`order-2 ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1.5 sm:order-3 sm:gap-2 lg:px-2.5 ${rating.tone}`}
    >
      <Icon size={13} strokeWidth={1.8} className="shrink-0" aria-hidden="true" />
      <span className="flex flex-col leading-none">
        <span className="text-[8px] font-medium uppercase leading-none tracking-[0.13em] opacity-75">
          Security score
        </span>
        <span className="mt-1 font-mono text-[12px] font-semibold leading-none tabular-nums">
          {score}
          <span className="text-[9px] font-normal opacity-70"> / 100</span>
        </span>
      </span>
      <span className="ml-0.5 hidden text-[10px] font-medium leading-4 opacity-80 lg:inline">
        {rating.label}
      </span>
    </div>
  );
}

function SeverityCounts({ security }: { security: SecurityAnalysis }) {
  const severities: readonly Severity[] =
    security.counts.info > 0
      ? SEVERITY_ORDER
      : SEVERITY_ORDER.filter((severity) => severity !== 'info');

  return (
    <ul
      className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-3"
      aria-label="Findings by severity"
    >
      {severities.map((severity) => {
        const count = security.counts[severity];
        return (
          <li
            key={severity}
            className="inline-flex items-center gap-1.5"
            title={`${count} ${SEVERITY_LABELS[severity]} ${count === 1 ? 'finding' : 'findings'}`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${severityDotTone(severity)}`}
              aria-hidden="true"
            />
            <span className="text-[9px] font-medium uppercase tracking-[0.12em] text-zinc-500">
              {SEVERITY_LABELS[severity]}
            </span>
            <span className="font-mono text-[10.5px] font-medium leading-none tabular-nums text-zinc-200">
              {count}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Workspace header: summary, security overview, view switcher and filters. */
export function TopBar({
  summary,
  security,
  fileName,
  source,
  activeView,
  filters,
  methods,
  visibleCount,
  totalCount,
  activeFilters,
  findingsOnly,
  onExportMarkdown,
  onExportJson,
  onViewChange,
  onFiltersChange,
  onFindingsOnlyChange,
  onResetFilters,
  onClear,
}: TopBarProps) {
  const methodOptions = [
    { value: 'all', label: 'All methods' },
    ...methods.map((method) => ({ value: method, label: method })),
  ];

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  const inAuditView = activeView === 'audit';

  return (
    <header className="shrink-0 border-b border-line bg-[#0b0b0d]">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 xl:h-16 xl:flex-nowrap xl:px-5 xl:py-0">
        <div className="flex min-w-0 items-center gap-3">
          <Brand />
          <span className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
          <span
            className="hidden min-w-0 items-center gap-1.5 text-[11px] text-zinc-500 sm:flex"
            title={fileName}
          >
            {source === 'sample' ? (
              <FlaskConical size={12} strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <FileText size={12} strokeWidth={1.8} aria-hidden="true" />
            )}
            <span className="max-w-[150px] truncate font-mono text-zinc-400">{fileName}</span>
            {source === 'sample' && (
              <span className="rounded border border-line px-1.5 py-px text-[9px] font-medium uppercase tracking-[0.12em] text-zinc-500">
                Demo
              </span>
            )}
          </span>
        </div>

        <dl className="order-3 grid w-full grid-cols-4 gap-x-3 border-t border-line-subtle pt-3 xl:order-none xl:ml-auto xl:flex xl:w-auto xl:items-center xl:gap-0 xl:border-0 xl:pt-0">
          <Stat label="Total requests" value={String(summary.totalRequests)} />
          <Stat
            label="Failed (4xx–5xx)"
            shortLabel="Failed"
            value={String(summary.failedRequests)}
            valueClassName={summary.failedRequests > 0 ? 'text-amber-300' : 'text-zinc-100'}
          />
          <Stat label="Total size" value={formatBytes(summary.totalSizeBytes)} />
          <Stat label="Load time" value={formatLoadTime(summary.loadTimeMs)} />
        </dl>

        <button
          type="button"
          onClick={onClear}
          title="Clear this capture and load another file"
          className="order-2 ml-auto inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-line bg-[#111113] px-2.5 text-[11.5px] font-medium text-zinc-300 outline-none transition-colors hover:border-zinc-600 hover:bg-zinc-800 hover:text-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent xl:order-none xl:ml-0"
        >
          <Trash2 size={13} strokeWidth={1.8} aria-hidden="true" />
          <span className="hidden sm:inline">Clear / New file</span>
          <span className="sm:hidden">New file</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 border-t border-line bg-[#0d0d0f] px-4 py-2.5 sm:gap-x-4 xl:px-5">
        <div className="order-1">
          <ViewSwitcher
            activeView={activeView}
            totalFindings={security.totalFindings}
            onViewChange={onViewChange}
          />
        </div>

        <div className="order-2">
          <ExportMenu onMarkdown={onExportMarkdown} onJson={onExportJson} />
        </div>

        <ScoreBadge score={security.score} />

        <div className="order-3 w-full sm:order-2 sm:ml-0 sm:w-auto">
          <SeverityCounts security={security} />
        </div>
      </div>

      {inAuditView ? (
        <div className="flex min-h-[49px] flex-wrap items-center gap-x-3 gap-y-1 border-t border-line bg-[#0e0e10] px-4 py-2.5 xl:px-5">
          <p className="text-[11.5px] leading-5 text-zinc-300">
            <span className="font-mono tabular-nums text-zinc-100">{security.totalFindings}</span>{' '}
            {security.totalFindings === 1 ? 'finding' : 'findings'} across{' '}
            <span className="font-mono tabular-nums text-zinc-100">
              {security.affectedRequestCount}
            </span>{' '}
            of <span className="font-mono tabular-nums text-zinc-100">{summary.totalRequests}</span>{' '}
            {summary.totalRequests === 1 ? 'request' : 'requests'}
          </p>
          <span className="hidden h-3 w-px bg-line sm:block" aria-hidden="true" />
          <p className="text-[11px] leading-5 text-zinc-500">
            Sorted by severity. Select a finding to inspect its request.
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 border-t border-line bg-[#0e0e10] px-4 py-2.5 xl:px-5">
          <div className="relative min-w-0 flex-1 basis-[200px] sm:max-w-[340px]">
            <Search
              size={14}
              strokeWidth={1.8}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={filters.search}
              onChange={(event) => onFiltersChange({ ...filters, search: event.target.value })}
              placeholder="Search host, path, status…"
              aria-label="Search requests"
              autoComplete="off"
              spellCheck={false}
              className="h-8 w-full rounded-md border border-line bg-[#0b0b0d] pl-8 pr-8 text-[12px] text-zinc-200 outline-none transition-colors placeholder:text-zinc-600 hover:border-zinc-700 focus:border-zinc-500 [&::-webkit-search-cancel-button]:appearance-none"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => onFiltersChange({ ...filters, search: '' })}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded text-zinc-500 outline-none transition-colors hover:bg-zinc-800 hover:text-zinc-200 focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent"
              >
                <X size={12} aria-hidden="true" />
              </button>
            )}
          </div>

          <FilterSelect
            label="Filter by method"
            value={filters.method}
            options={methodOptions}
            onChange={(method) => onFiltersChange({ ...filters, method })}
          />

          <FilterSelect
            label="Filter by status"
            value={filters.status}
            options={STATUS_FILTER_OPTIONS}
            onChange={(status) =>
              onFiltersChange({ ...filters, status: status as StatusFilter })
            }
          />

          <button
            type="button"
            role="switch"
            aria-checked={findingsOnly}
            title="Show only requests with security findings"
            onClick={() => onFindingsOnlyChange(!findingsOnly)}
            className={`inline-flex h-8 shrink-0 items-center gap-2 rounded-md border px-2.5 text-[11.5px] font-medium outline-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              findingsOnly
                ? 'border-accent/40 bg-accent/10 text-accent'
                : 'border-line bg-[#0b0b0d] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
            }`}
          >
            <span
              className={`relative h-3.5 w-6 shrink-0 rounded-full transition-colors ${
                findingsOnly ? 'bg-accent/35' : 'bg-zinc-700'
              }`}
              aria-hidden="true"
            >
              <span
                className={`absolute top-[3px] h-2 w-2 rounded-full transition-all ${
                  findingsOnly ? 'left-[13px] bg-accent' : 'left-[3px] bg-zinc-400'
                }`}
              />
            </span>
            Findings only
          </button>

          {activeFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-[11.5px] font-medium text-zinc-400 outline-none transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <RotateCcw size={12} strokeWidth={1.8} aria-hidden="true" />
              Reset
            </button>
          )}

          <p
            className="ml-auto whitespace-nowrap font-mono text-[11px] tabular-nums text-zinc-500"
            aria-live="polite"
          >
            {visibleCount === totalCount
              ? `${totalCount} requests`
              : `${visibleCount} of ${totalCount} requests`}
          </p>
        </div>
      )}
    </header>
  );
}
