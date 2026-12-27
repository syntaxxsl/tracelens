import { Activity, Clock } from 'lucide-react';
import type { TrafficEntry } from '../types/har';
import { formatBytes, formatMs } from '../utils/format';

interface WaterfallViewProps {
  entries: TrafficEntry[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

/**
 * Compact waterfall timeline for the selected request's phase timings. When no
 * request is selected, shows an aggregate view of the whole capture.
 */
export function WaterfallView({ entries, selectedId, onSelect }: WaterfallViewProps) {
  const selected = selectedId ? entries.find((entry) => entry.id === selectedId) : null;
  const scope = selected ?? null;
  const rows = scope ? [scope] : entries.slice(0, 12);
  const maxEnd = Math.max(...rows.map((entry) => entry.startTimeMs + entry.durationMs), 1);
  const minStart = Math.min(...rows.map((entry) => entry.startTimeMs), 0);
  const span = Math.max(maxEnd - minStart, 1);

  return (
    <section aria-label="Timing waterfall" className="flex h-full flex-col overflow-hidden">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-line bg-[#0c0c0e] px-4">
        <span className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-zinc-500">
          <Activity size={11} strokeWidth={1.8} aria-hidden="true" />
          Waterfall
        </span>
        <span className="text-[10px] text-zinc-600">
          {scope ? 'Selected request phases' : `${rows.length} of ${entries.length} requests`}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-4">
        {entries.length === 0 ? (
          <p className="px-1 py-6 text-center text-[11.5px] text-zinc-500">
            No requests to plot.
          </p>
        ) : (
          <div className="space-y-2.5">
            {rows.map((entry) => {
              const offset = ((entry.startTimeMs - minStart) / span) * 100;
              const width = Math.max(2, (entry.durationMs / span) * 100);
              const isSelected = entry.id === selectedId;

              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onSelect(entry.id)}
                  aria-pressed={isSelected}
                  className={`group block w-full rounded-md border px-2.5 py-2 text-left transition-colors outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    isSelected
                      ? 'border-accent bg-accent/5'
                      : 'border-line-subtle bg-[#0f0f11] hover:border-zinc-600 hover:bg-[#121214]'
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate font-mono text-[10.5px] text-zinc-200">
                      {entry.method} {entry.path}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] tabular-nums text-zinc-500">
                      {formatMs(entry.durationMs)}
                    </span>
                  </div>

                  <div className="relative h-3 overflow-hidden rounded-full bg-zinc-900">
                    <span
                      className="absolute top-0 h-full rounded-full bg-accent/70 transition-all group-hover:bg-accent"
                      style={{ left: `${offset}%`, width: `${width}%` }}
                      aria-hidden="true"
                    />
                  </div>

                  <div className="mt-1.5 grid grid-cols-3 gap-2 text-[9.5px] leading-4 text-zinc-500">
                    <span className="flex items-center gap-1">
                      <Clock size={9} strokeWidth={1.8} aria-hidden="true" />
                      {formatMs(entry.durationMs)}
                    </span>
                    <span className="truncate text-center font-mono tabular-nums">
                      {formatBytes(entry.responseSize)}
                    </span>
                    <span className="truncate text-right font-mono tabular-nums text-zinc-600">
                      {entry.status || '—'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
