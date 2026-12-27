import type { TrafficEntry } from '../types/har';

interface WaterfallViewProps {
  entries: TrafficEntry[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

interface TimingSegment {
  label: string;
  value: number;
  color: string;
}

const SEGMENT_COLORS: Record<string, string> = {
  DNS: 'bg-sky-500/70',
  'Connect/SSL': 'bg-amber-500/70',
  'Wait/TTFB': 'bg-zinc-400/70',
  Receive: 'bg-emerald-500/70',
};

function segmentsFor(entry: TrafficEntry): TimingSegment[] {
  const dns = Math.max(0, entry.timings.dns);
  const connectSsl = Math.max(0, entry.timings.connect + entry.timings.ssl);
  const waitTtfb = Math.max(0, entry.timings.wait + entry.timings.send + entry.timings.blocked);
  const receive = Math.max(0, entry.timings.receive);
  return [
    { label: 'DNS', value: dns, color: SEGMENT_COLORS.DNS },
    { label: 'Connect/SSL', value: connectSsl, color: SEGMENT_COLORS['Connect/SSL'] },
    { label: 'Wait/TTFB', value: waitTtfb, color: SEGMENT_COLORS['Wait/TTFB'] },
    { label: 'Receive', value: receive, color: SEGMENT_COLORS.Receive },
  ];
}

function shortPath(path: string): string {
  if (path.length <= 34) return path;
  return `${path.slice(0, 16)}…${path.slice(-15)}`;
}

/** Horizontal waterfall of request timings, relative to the earliest request. */
export function WaterfallView({ entries, selectedId, onSelect }: WaterfallViewProps) {
  const sorted = [...entries].sort((left, right) => left.startedAtMs - right.startedAtMs);
  const minStart = sorted.length > 0 ? sorted[0].startedAtMs : 0;
  const maxEnd =
    sorted.length > 0
      ? Math.max(...sorted.map((entry) => entry.startedAtMs + Math.max(entry.durationMs, 1)))
      : 1;
  const span = Math.max(1, maxEnd - minStart);

  return (
    <section
      aria-label="Waterfall timeline"
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-canvas"
    >
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-line bg-[#0c0c0e] px-4 lg:px-5">
        <span className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-zinc-500">
          <span className="h-1 w-1 rounded-full bg-zinc-600" aria-hidden="true" />
          Waterfall
        </span>
        <span className="hidden text-[10.5px] text-zinc-600 sm:block">
          Select a row to inspect
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-3 border-b border-line bg-[#0d0d0f] px-4 py-2 text-[10px] text-zinc-500 lg:px-5">
        <span className="font-medium uppercase tracking-[0.12em]">Legend</span>
        {Object.entries(SEGMENT_COLORS).map(([label, color]) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-sm ${color}`} aria-hidden="true" />
            {label}
          </span>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
        <div className="min-w-[640px]">
          {sorted.map((entry) => {
            const selected = entry.id === selectedId;
            const offsetPercent = ((entry.startedAtMs - minStart) / span) * 100;
            const widthPercent = Math.max(0.6, (entry.durationMs / span) * 100);
            const segments = segmentsFor(entry);
            const segmentTotal = segments.reduce((sum, segment) => sum + segment.value, 0) || 1;
            const tooltip = segments
              .map((segment) => `${segment.label}: ${Math.round(segment.value)} ms`)
              .join('\n');

            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onSelect(entry.id)}
                className={`grid w-full grid-cols-[150px_minmax(0,1fr)] items-center gap-3 border-b border-line-subtle px-4 py-2 text-left outline-none transition-colors last:border-b-0 hover:bg-[#111113] focus-visible:bg-[#111113] sm:grid-cols-[180px_minmax(0,1fr)] lg:px-5 ${
                  selected ? 'bg-[#171512]' : 'bg-transparent'
                }`}
              >
                <span className="min-w-0">
                  <span className="block truncate font-mono text-[11px] font-medium text-zinc-200">
                    {entry.method} {shortPath(entry.path)}
                  </span>
                  <span className="block truncate font-mono text-[9.5px] text-zinc-500">
                    {entry.host}
                  </span>
                </span>

                <span className="relative h-5 min-w-0">
                  <span
                    className="absolute top-1/2 h-2 -translate-y-1/2 rounded-sm bg-zinc-800/60"
                    style={{ left: `${offsetPercent}%`, width: `${widthPercent}%`, minWidth: '3px' }}
                    title={tooltip}
                  >
                    <span className="flex h-full w-full overflow-hidden rounded-sm">
                      {segments.map((segment) => {
                        const segmentWidth = (segment.value / segmentTotal) * 100;
                        if (segmentWidth <= 0) return null;
                        return (
                          <span
                            key={segment.label}
                            className={`h-full ${segment.color}`}
                            style={{ width: `${segmentWidth}%` }}
                            aria-hidden="true"
                          />
                        );
                      })}
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}