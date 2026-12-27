import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { LoadedDataset, TrafficFilters } from '../types/har';
import type { SecurityFinding, WorkspaceView } from '../types/security';
import { DEFAULT_FILTERS, filterTraffic, hasActiveFilters } from '../utils/filter';
import {
  analyzeSecurity,
  summarizeFindingsByEntry,
} from '../utils/securityAnalyzer';
import { Inspector, type InspectorTab } from './Inspector';
import { RequestTable } from './RequestTable';
import { SecurityAudit } from './SecurityAudit';
import { TopBar } from './TopBar';
import { WaterfallView } from './WaterfallView';
import { exportJsonReport, exportMarkdownReport } from '../utils/reportExporter';

interface WorkspaceProps {
  dataset: LoadedDataset;
  onClear: () => void;
}

const EMPTY_FINDINGS: SecurityFinding[] = [];

/**
 * Loaded-capture workspace. Holds local view state only: request filters,
 * selected request, active view and the tab used when opening the inspector.
 */
export function Workspace({ dataset, onClear }: WorkspaceProps) {
  const { traffic, fileName, source } = dataset;

  const [activeView, setActiveView] = useState<WorkspaceView>('requests');
  const [filters, setFilters] = useState<TrafficFilters>(() => ({ ...DEFAULT_FILTERS }));
  const [findingsOnly, setFindingsOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inspectorInitialTab, setInspectorInitialTab] = useState<InspectorTab>('headers');

  const security = useMemo(() => analyzeSecurity(traffic.entries), [traffic.entries]);

  const findingSummaries = useMemo(
    () => summarizeFindingsByEntry(security.findings),
    [security.findings],
  );

  const findingsByEntry = useMemo(() => {
    const map = new Map<string, SecurityFinding[]>();
    for (const finding of security.findings) {
      const bucket = map.get(finding.entryId);
      if (bucket) bucket.push(finding);
      else map.set(finding.entryId, [finding]);
    }
    return map;
  }, [security.findings]);

  const methods = useMemo(
    () =>
      Array.from(new Set(traffic.entries.map((entry) => entry.method))).sort((left, right) =>
        left.localeCompare(right),
      ),
    [traffic.entries],
  );

  const textFilteredEntries = useMemo(
    () => filterTraffic(traffic.entries, filters),
    [traffic.entries, filters],
  );

  const filteredEntries = useMemo(
    () =>
      findingsOnly
        ? textFilteredEntries.filter((entry) => findingSummaries.has(entry.id))
        : textFilteredEntries,
    [textFilteredEntries, findingsOnly, findingSummaries],
  );

  const selectedEntry = useMemo(
    () => filteredEntries.find((entry) => entry.id === selectedId) ?? null,
    [filteredEntries, selectedId],
  );

  const maxDurationMs = useMemo(
    () => traffic.entries.reduce((maximum, entry) => Math.max(maximum, entry.durationMs), 0),
    [traffic.entries],
  );

  // If a filter hides the inspected request, close the inspector as well.
  useEffect(() => {
    if (selectedId !== null && !filteredEntries.some((entry) => entry.id === selectedId)) {
      setSelectedId(null);
    }
  }, [filteredEntries, selectedId]);

  const resetFilters = useCallback(() => {
    setFilters({ ...DEFAULT_FILTERS });
    setFindingsOnly(false);
  }, []);

  const closeInspector = useCallback(() => setSelectedId(null), []);

  const handleExportMarkdown = useCallback(() => {
    exportMarkdownReport({ traffic, security, fileName });
  }, [traffic, security, fileName]);

  const handleExportJson = useCallback(() => {
    exportJsonReport({ traffic, security, fileName });
  }, [traffic, security, fileName]);

  const selectEntry = useCallback((id: string) => {
    setInspectorInitialTab('headers');
    setSelectedId(id);
  }, []);

  const changeView = useCallback((view: WorkspaceView) => {
    setActiveView(view);
    setSelectedId(null);
  }, []);

  const openFinding = useCallback((finding: SecurityFinding) => {
    // Clear request filters so the affected request is always visible.
    setFilters({ ...DEFAULT_FILTERS });
    setFindingsOnly(false);
    setActiveView('requests');
    setInspectorInitialTab('security');
    setSelectedId(finding.entryId);
  }, []);

  const activeFilters = hasActiveFilters(filters) || findingsOnly;
  const skippedCount = traffic.skippedEntries;
  const selectedFindings = selectedEntry
    ? (findingsByEntry.get(selectedEntry.id) ?? EMPTY_FINDINGS)
    : EMPTY_FINDINGS;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas text-zinc-100">
      <TopBar
        summary={traffic.summary}
        security={security}
        fileName={fileName}
        source={source}
        activeView={activeView}
        filters={filters}
        methods={methods}
        visibleCount={filteredEntries.length}
        totalCount={traffic.entries.length}
        activeFilters={activeFilters}
        findingsOnly={findingsOnly}
        onExportMarkdown={handleExportMarkdown}
        onExportJson={handleExportJson}
        onViewChange={changeView}
        onFiltersChange={setFilters}
        onFindingsOnlyChange={setFindingsOnly}
        onResetFilters={resetFilters}
        onClear={onClear}
      />

      {skippedCount > 0 && (
        <div
          role="status"
          className="flex shrink-0 items-center gap-2 border-b border-amber-500/20 bg-amber-500/[0.06] px-4 py-2 text-[11px] leading-5 text-amber-200/90 xl:px-5"
        >
          <AlertTriangle size={13} strokeWidth={1.8} className="shrink-0" aria-hidden="true" />
          Skipped {skippedCount} malformed {skippedCount === 1 ? 'entry' : 'entries'} while
          reading this HAR file.
        </div>
      )}

      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        {activeView === 'audit' ? (
          <SecurityAudit
            analysis={security}
            entries={traffic.entries}
            onOpenFinding={openFinding}
          />
        ) : activeView === 'waterfall' ? (
          <>
            <WaterfallView
              entries={filteredEntries}
              selectedId={selectedEntry ? selectedId : null}
              onSelect={selectEntry}
            />

            {selectedEntry && (
              <Inspector
                key={selectedEntry.id}
                entry={selectedEntry}
                findings={selectedFindings}
                initialTab={inspectorInitialTab}
                onClose={closeInspector}
              />
            )}
          </>
        ) : (
          <>
            <RequestTable
              entries={filteredEntries}
              selectedId={selectedEntry ? selectedId : null}
              maxDurationMs={maxDurationMs}
              filtersActive={activeFilters}
              findingsOnly={findingsOnly}
              findingSummaries={findingSummaries}
              onSelect={selectEntry}
              onResetFilters={resetFilters}
            />

            {selectedEntry && (
              <Inspector
                key={selectedEntry.id}
                entry={selectedEntry}
                findings={selectedFindings}
                initialTab={inspectorInitialTab}
                onClose={closeInspector}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
