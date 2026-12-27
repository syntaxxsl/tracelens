import type { KeyboardEvent } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import type { TrafficEntry } from '../types/har';
import type { EntryFindingSummary } from '../types/security';
import {
  durationBarTone,
  formatBytes,
  formatMs,
  formatResourceType,
  severityDotTone,
} from '../utils/format';
import { SEVERITY_LABELS } from '../utils/securityAnalyzer';
import { MethodBadge, StatusBadge } from './Badges';

interface RequestTableProps {
  entries: TrafficEntry[];
  selectedId: string | null;
  maxDurationMs: number;
  filtersActive: boolean;
  findingsOnly: boolean;
  findingSummaries: ReadonlyMap<string, EntryFindingSummary>;
  onSelect: (id: string) => void;
  onResetFilters: () => void;
}

function handleRowKeyDown(
  event: KeyboardEvent<HTMLTableRowElement>,
  id: string,
  onSelect: (id: string) => void,
) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    onSelect(id);
  }
}

/** Scrollable request list with method, status, timing and size columns. */
export function RequestTable({
  entries,
  selectedId,
  maxDurationMs,
  filtersActive,
  findingsOnly,
  findingSummaries,
  onSelect,
  onResetFilters,
}: RequestTableProps) {
  return (
    <section
      aria-label="Captured requests"
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-canvas"
    >
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-line bg-[#0c0c0e] px-4 lg:px-5">
        <span className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-zinc-500">
          <span className="h-1 w-1 rounded-full bg-zinc-600" aria-hidden="true" />
          Request log
        </span>
        <span className="hidden text-[10.5px] text-zinc-600 sm:block">
          Select a row to inspect
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
        <table className="w-full table-fixed border-collapse text-left">
          <caption className="sr-only">
            Captured HTTP requests. Select a row to open its headers, payload, response and
            security findings.
          </caption>

          <thead className="sticky top-0 z-10 bg-[#0c0c0e]">
            <tr className="border-b border-line">
              <th
                scope="col"
                className="w-[70px] py-2.5 pl-3 pr-1.5 text-[9.5px] font-medium uppercase tracking-[0.12em] text-zinc-500 sm:w-[88px] sm:pl-4 sm:pr-2"
              >
                Method
              </th>
              <th
                scope="col"
                className="w-[62px] px-1.5 py-2.5 text-[9.5px] font-medium uppercase tracking-[0.12em] text-zinc-500 sm:w-[80px] sm:px-2"
              >
                Status
              </th>
              <th
                scope="col"
                className="px-1.5 py-2.5 text-[9.5px] font-medium uppercase tracking-[0.12em] text-zinc-500 sm:px-2"
              >
                Host / Path
              </th>
              <th
                scope="col"
                className="hidden w-[96px] px-2 py-2.5 text-[9.5px] font-medium uppercase tracking-[0.12em] text-zinc-500 xl:table-cell"
              >
                Type
              </th>
              <th
                scope="col"
                className="hidden w-[82px] px-2 py-2.5 text-right text-[9.5px] font-medium uppercase tracking-[0.12em] text-zinc-500 md:table-cell"
              >
                Size
              </th>
              <th
                scope="col"
                className="w-[74px] py-2.5 pl-1.5 pr-3 text-right text-[9.5px] font-medium uppercase tracking-[0.12em] text-zinc-500 sm:w-[92px] sm:pl-2 sm:pr-4 lg:w-[140px] xl:w-[152px]"
              >
                Duration
              </th>
            </tr>
          </thead>

          <tbody>
            {entries.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-20 text-center">
                  <div className="mx-auto flex max-w-sm flex-col items-center">
                    <span className="grid h-10 w-10 place-items-center rounded-lg border border-line bg-[#111113] text-zinc-500">
                      <Search size={17} strokeWidth={1.7} aria-hidden="true" />
                    </span>
                    <p className="mt-4 text-sm font-medium text-zinc-200">
                      {findingsOnly
                        ? 'No requests with security findings'
                        : 'No requests match these filters'}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-zinc-500">
                      {findingsOnly
                        ? 'Turn off Findings only or reset the filters to see every request.'
                        : 'Try a different host, path, method or status code.'}
                    </p>
                    {filtersActive && (
                      <button
                        type="button"
                        onClick={onResetFilters}
                        className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-[#111113] px-3 text-[11.5px] font-medium text-zinc-200 outline-none transition-colors hover:border-zinc-600 hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        <RotateCcw size={12} strokeWidth={1.8} aria-hidden="true" />
                        Reset filters
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              entries.map((entry) => {
                const selected = entry.id === selectedId;
                const findingSummary = findingSummaries.get(entry.id);
                const widthPercent =
                  maxDurationMs > 0
                    ? Math.max(4, Math.min(100, (entry.durationMs / maxDurationMs) * 100))
                    : 4;

                return (
                  <tr
                    key={entry.id}
                    tabIndex={0}
                    aria-selected={selected}
                    onClick={() => onSelect(entry.id)}
                    onKeyDown={(event) => handleRowKeyDown(event, entry.id, onSelect)}
                    className={`group cursor-pointer border-b border-line-subtle outline-none transition-colors duration-100 last:border-b-0 focus-visible:bg-[#111113] ${
                      selected
                        ? 'bg-[#171512] hover:bg-[#1b1815] focus-visible:bg-[#1b1815]'
                        : 'bg-transparent hover:bg-[#111113]'
                    }`}
                  >
                    <td
                      className={`relative py-3 pl-3 pr-1.5 align-middle sm:pl-4 sm:pr-2 ${
                        selected
                          ? 'before:absolute before:inset-y-0 before:left-0 before:w-[2px] before:bg-accent'
                          : ''
                      }`}
                    >
                      <MethodBadge method={entry.method} />
                    </td>

                    <td className="px-1.5 py-2.5 align-middle sm:px-2">
                      <span
                        className="inline-flex"
                        title={`${entry.status || 'No status'} ${entry.statusText}`.trim()}
                      >
                        <StatusBadge status={entry.status} />
                      </span>
                    </td>

                    <td className="px-1.5 py-2.5 align-middle sm:px-2">
                      <div className="min-w-0">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <p
                            className={`min-w-0 truncate font-mono text-[11.5px] font-medium leading-[18px] transition-colors ${
                              selected ? 'text-zinc-50' : 'text-zinc-200 group-hover:text-zinc-50'
                            }`}
                            title={entry.path}
                          >
                            {entry.path}
                          </p>
                          {findingSummary && (
                            <span
                              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-zinc-700 bg-[#121214] px-1.5 py-px font-mono text-[9px] font-medium leading-4 tabular-nums text-zinc-300"
                              title={`${findingSummary.count} security ${
                                findingSummary.count === 1 ? 'finding' : 'findings'
                              } · highest severity: ${
                                SEVERITY_LABELS[findingSummary.highestSeverity]
                              }`}
                              aria-label={`${findingSummary.count} security ${
                                findingSummary.count === 1 ? 'finding' : 'findings'
                              }, highest severity ${
                                SEVERITY_LABELS[findingSummary.highestSeverity]
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${severityDotTone(
                                  findingSummary.highestSeverity,
                                )}`}
                                aria-hidden="true"
                              />
                              {findingSummary.count}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 flex min-w-0 items-center gap-1 font-mono text-[10px] leading-4 text-zinc-500">
                          <span className="truncate" title={entry.host}>
                            {entry.host}
                          </span>
                          {entry.search && (
                            <span className="hidden shrink-0 text-zinc-600 sm:inline">
                              {entry.search}
                            </span>
                          )}
                        </p>
                      </div>
                    </td>

                    <td className="hidden px-2 py-2.5 align-middle xl:table-cell">
                      <span
                        className="block truncate text-[11px] text-zinc-400"
                        title={entry.type}
                      >
                        {formatResourceType(entry.type)}
                      </span>
                    </td>

                    <td className="hidden whitespace-nowrap px-2 py-2.5 text-right align-middle font-mono text-[11px] tabular-nums text-zinc-400 md:table-cell">
                      {formatBytes(entry.responseSize)}
                    </td>

                    <td className="py-2.5 pl-1.5 pr-3 text-right align-middle sm:pl-2 sm:pr-4">
                      <div className="flex flex-col items-end gap-1.5">
                        <span
                          className={`font-mono text-[11px] leading-4 tabular-nums ${
                            entry.durationMs >= 1000 ? 'text-accent' : 'text-zinc-300'
                          }`}
                        >
                          {formatMs(entry.durationMs)}
                        </span>
                        <span
                          className="hidden h-[2px] w-full max-w-[96px] overflow-hidden rounded-full bg-zinc-800 md:block"
                          aria-hidden="true"
                        >
                          <span
                            className={`block h-full rounded-full ${durationBarTone(entry.durationMs)}`}
                            style={{ width: `${widthPercent}%` }}
                          />
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
