import { ArrowLeft, Download, FileJson, ShieldCheck } from 'lucide-react';
import { Brand } from './Brand';
import { SeverityBadge } from './Badges';

interface TopBarProps {
  fileName: string;
  entryCount: number;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  openFindingsCount: number;
  findingsOnly: boolean;
  onToggleFindingsOnly: () => void;
  onNewFile: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
}

/**
 * Top application bar for the loaded session. Shows file metadata, a severity
 * summary, findings-only toggle and export actions.
 */
export function TopBar({
  fileName,
  entryCount,
  severity,
  openFindingsCount,
  findingsOnly,
  onToggleFindingsOnly,
  onNewFile,
  onExportJson,
  onExportCsv,
}: TopBarProps) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line bg-[#0c0c0e] px-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onNewFile}
          aria-label="Load another HAR file"
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-[#111113] px-2.5 text-[11.5px] font-medium text-zinc-200 outline-none transition-colors hover:border-zinc-600 hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ArrowLeft size={13} strokeWidth={1.8} aria-hidden="true" />
          <span className="hidden sm:inline">New file</span>
        </button>

        <div className="hidden min-w-0 items-center gap-3 md:flex">
          <Brand size="sm" />
          <span className="h-4 w-px bg-line" aria-hidden="true" />
          <div className="min-w-0">
            <p className="truncate text-[12px] font-medium text-zinc-100" title={fileName}>
              {fileName}
            </p>
            <p className="font-mono text-[10px] text-zinc-500">
              {entryCount} {entryCount === 1 ? 'request' : 'requests'}
            </p>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <span className="hidden items-center gap-1.5 rounded-md border border-line bg-[#111113] px-2.5 py-1 text-[10.5px] font-medium text-zinc-400 lg:inline-flex">
          <ShieldCheck size={12} strokeWidth={1.8} className="text-emerald-300/80" aria-hidden="true" />
          Local only
        </span>

        <SeverityBadge severity={severity} />

        <button
          type="button"
          onClick={onToggleFindingsOnly}
          aria-pressed={findingsOnly}
          className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[11.5px] font-medium outline-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
            findingsOnly
              ? 'border-accent bg-accent/10 text-accent'
              : 'border-line bg-[#111113] text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800'
          }`}
        >
          Findings only
          {openFindingsCount > 0 && (
            <span
              className={`rounded-full px-1.5 py-px font-mono text-[9.5px] leading-4 tabular-nums ${
                findingsOnly ? 'bg-accent/15 text-accent' : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {openFindingsCount}
            </span>
          )}
        </button>

        <div className="flex items-center rounded-md border border-line bg-[#111113] p-0.5">
          <button
            type="button"
            onClick={onExportJson}
            aria-label="Export filtered traffic as JSON"
            className="inline-flex h-7 items-center gap-1.5 rounded px-2 text-[11px] font-medium text-zinc-300 outline-none transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent"
          >
            <FileJson size={12} strokeWidth={1.8} aria-hidden="true" />
            <span className="hidden sm:inline">JSON</span>
          </button>
          <span className="h-4 w-px bg-line" aria-hidden="true" />
          <button
            type="button"
            onClick={onExportCsv}
            aria-label="Export filtered traffic as CSV"
            className="inline-flex h-7 items-center gap-1.5 rounded px-2 text-[11px] font-medium text-zinc-300 outline-none transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent"
          >
            <Download size={12} strokeWidth={1.8} aria-hidden="true" />
            <span className="hidden sm:inline">CSV</span>
          </button>
        </div>
      </div>
    </header>
  );
}
