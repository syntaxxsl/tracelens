import { Activity, ArrowLeft, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TrafficEntry } from '../types/har';
import type {
  EntryFindingSummary,
  SecurityAnalysis,
  SecurityFinding,
} from '../types/security';
import { parseHarFile } from '../utils/harParser';
import {
  buildExportCsv,
  buildExportJson,
  downloadTextFile,
} from '../utils/exportTraffic';
import { analyzeSecurity } from '../utils/securityAnalyzer';
import { filterEntries, type FilterState } from '../utils/filterEntries';
import { RequestTable } from './RequestTable';
import { Inspector } from './Inspector';
import { TopBar } from './TopBar';
import { WaterfallView } from './WaterfallView';
import { SecurityAudit } from './SecurityAudit';
import type { SecuritySeverity } from '../types/security';

interface WorkspaceProps {
  file: File;
  onBack: () => void;
}

const INITIAL_FILTERS: FilterState = {
  search: '',
  method: 'ALL',
  status: 'ALL',
  minDurationMs: 0,
};

const EMPTY_ANALYSIS: SecurityAnalysis = {
  findings: [],
  score: 100,
  counts: { critical: 0, high: 0, medium: 0, low: 0, info: 0 },
};

/**
 * Main workspace. Owns the parsed capture, filters, selection and derived
 * security analysis. Switches between the request inspector and the audit view.
 */
export function Workspace({ file, onBack }: WorkspaceProps) {
  const [entries, setEntries] = useState<TrafficEntry[]>([]);
  const [fileName, setFileName] = useState(file.name);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [findingsOnly, setFindingsOnly] = useState(false);
  const [view, setView] = useState<'inspector' | 'audit'>('inspector');
  const [analysis, setAnalysis] = useState<SecurityAnalysis>(EMPTY_ANALYSIS);
  const abortRef = useRef<AbortController | null>(null);

  const loadFile = useCallback(
    async (target: File) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsLoading(true);
      setError(null);
      setEntries([]);
      setSelectedId(null);
      setFilters(INITIAL_FILTERS);
      setFindingsOnly(false);
      setView('inspector');

      try {
        const parsed = await parseHarFile(target);
        if (controller.signal.aborted) return;
        setEntries(parsed.entries);
        setFileName(parsed.fileName);
        setAnalysis(analyzeSecurity(parsed.entries));
        setSelectedId(parsed.entries[0]?.id ?? null);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Failed to parse HAR file.');
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadFile(file);
    return () => abortRef.current?.abort();
  }, [file, loadFile]);

  const filteredEntries = useMemo(
    () => filterEntries(entries, filters, findingsOnly, analysis.findings),
    [entries, filters, findingsOnly, analysis.findings],
  );

  const maxDurationMs = useMemo(
    () => Math.max(...filteredEntries.map((entry) => entry.durationMs), 1),
    [filteredEntries],
  );

  const findingSummaries = useMemo(() => {
    const summaries = new Map<string, EntryFindingSummary>();
    for (const finding of analysis.findings) {
      const existing = summaries.get(finding.entryId);
      if (existing) {
        existing.count += 1;
        if (finding.severity === 'critical' || finding.severity === 'high') {
          existing.highestSeverity = finding.severity;
        }
      } else {
        summaries.set(finding.entryId, {
          count: 1,
          highestSeverity: finding.severity,
        });
      }
    }
    return summaries;
  }, [analysis.findings]);

  const selectedEntry = useMemo(
    () => entries.find((entry) => entry.id === selectedId) ?? null,
    [entries, selectedId],
  );

  const openFindingsCount = analysis.findings.filter(
    (finding) => finding.status === 'open',
  ).length;

  const exportJson = () => {
    downloadTextFile(
      `${fileName.replace(/\.har$/i, '')}-filtered.json`,
      buildExportJson(filteredEntries),
      'application/json;charset=utf-8',
    );
  };

  const exportCsv = () => {
    downloadTextFile(
      `${fileName.replace(/\.har$/i, '')}-filtered.csv`,
      buildExportCsv(filteredEntries),
      'text/csv;charset=utf-8',
    );
  };

  if (isLoading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-canvas text-zinc-400">
        <div className="flex items-center gap-3">
          <Activity size={16} strokeWidth={1.8} className="animate-pulse text-accent" aria-hidden="true" />
          <span className="text-[13px]">Parsing capture…</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-canvas px-6 text-center">
        <p className="text-sm font-medium text-zinc-100">Could not load this HAR file</p>
        <p className="max-w-md text-[13px] leading-6 text-zinc-400">{error}</p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-line bg-[#111113] px-3.5 text-[12px] font-medium text-zinc-200 outline-none transition-colors hover:border-zinc-600 hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ArrowLeft size={13} strokeWidth={1.8} aria-hidden="true" />
          Back to start
        </button>
      </div>
    );
  }

  const severity: SecuritySeverity =
    analysis.counts.critical > 0
      ? 'critical'
      : analysis.counts.high > 0
        ? 'high'
        : analysis.counts.medium > 0
          ? 'medium'
          : analysis.counts.low > 0
            ? 'low'
            : 'info';

  const handleOpenFinding = (finding: SecurityFinding) => {
    setSelectedId(finding.entryId);
    setView('inspector');
  };

  return (
    <div className="flex h-dvh flex-col bg-canvas text-zinc-100">
      <TopBar
        fileName={fileName}
        entryCount={entries.length}
        severity={severity}
        openFindingsCount={openFindingsCount}
        findingsOnly={findingsOnly}
        onToggleFindingsOnly={() => setFindingsOnly((value) => !value)}
        onNewFile={onBack}
        onExportJson={exportJson}
        onExportCsv={exportCsv}
      />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 border-b border-line bg-[#0c0c0e]">
            <button
              type="button"
              onClick={() => setView('inspector')}
              aria-pressed={view === 'inspector'}
              className={`inline-flex h-9 items-center gap-2 border-r border-line px-4 text-[11.5px] font-medium outline-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent ${
                view === 'inspector'
                  ? 'bg-canvas text-zinc-100'
                  : 'bg-[#0c0c0e] text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Activity size={12} strokeWidth={1.8} aria-hidden="true" />
              Inspector
            </button>
            <button
              type="button"
              onClick={() => setView('audit')}
              aria-pressed={view === 'audit'}
              className={`inline-flex h-9 items-center gap-2 px-4 text-[11.5px] font-medium outline-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent ${
                view === 'audit'
                  ? 'bg-canvas text-zinc-100'
                  : 'bg-[#0c0c0e] text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <ShieldCheck size={12} strokeWidth={1.8} aria-hidden="true" />
              Security audit
              {openFindingsCount > 0 && (
                <span className="rounded-full bg-accent/15 px-1.5 py-px font-mono text-[9.5px] leading-4 tabular-nums text-accent">
                  {openFindingsCount}
                </span>
              )}
            </button>
          </div>

          {view === 'inspector' ? (
            <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
              <div className="flex min-h-0 min-w-0 flex-1 flex-col border-r border-line">
                <RequestTable
                  entries={filteredEntries}
                  selectedId={selectedId}
                  maxDurationMs={maxDurationMs}
                  filtersActive={
                    filters.search !== '' ||
                    filters.method !== 'ALL' ||
                    filters.status !== 'ALL' ||
                    filters.minDurationMs > 0 ||
                    findingsOnly
                  }
                  findingsOnly={findingsOnly}
                  findingSummaries={findingSummaries}
                  onSelect={setSelectedId}
                  onResetFilters={() => {
                    setFilters(INITIAL_FILTERS);
                    setFindingsOnly(false);
                  }}
                />
              </div>

              <div className="flex min-h-0 min-w-0 flex-1 flex-col border-t border-line lg:border-t-0">
                <Inspector
                  entry={selectedEntry}
                  entries={entries}
                  onSelect={setSelectedId}
                  filters={filters}
                  onFiltersChange={setFilters}
                  findingSummaries={findingSummaries}
                />
              </div>
            </div>
          ) : (
            <SecurityAudit
              analysis={analysis}
              entries={entries}
              onOpenFinding={handleOpenFinding}
            />
          )}
        </div>

        <aside className="hidden h-full w-[300px] shrink-0 border-l border-line bg-[#0c0c0e] xl:block">
          <WaterfallView entries={filteredEntries} selectedId={selectedId} onSelect={setSelectedId} />
        </aside>
      </div>
    </div>
  );
}
