import { useState } from 'react';
import { ArrowLeft, Download, FileJson, FileText, Search } from 'lucide-react';
import { Brand } from './Brand';
import { exportJsonReport, exportMarkdownReport } from '../utils/reportExporter';
import type { LoadedDataset } from '../types/har';
import { createSampleHar } from '../data/sampleHar';
import { parseHar } from '../utils/harParser';

interface TopBarProps {
  dataset: LoadedDataset;
  onClear: () => void;
  onSearch: (query: string) => void;
  onSearchSubmit?: () => void;
  searchQuery: string;
}

export function TopBar({
  dataset,
  onClear,
  onSearch,
  onSearchSubmit,
  searchQuery,
}: TopBarProps) {
  const [exportOpen, setExportOpen] = useState(false);

  const handleExportMarkdown = () => {
    exportMarkdownReport({
      traffic: dataset.traffic,
      security: dataset.security,
      fileName: dataset.fileName,
    });
    setExportOpen(false);
  };

  const handleExportJson = () => {
    exportJsonReport({
      traffic: dataset.traffic,
      security: dataset.security,
      fileName: dataset.fileName,
    });
    setExportOpen(false);
  };

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-canvas/85 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] items-center gap-3 px-4 py-2.5 sm:px-6">
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 py-1.5 text-[12px] font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100"
        >
          <ArrowLeft size={13} strokeWidth={2} />
          <span className="hidden sm:inline">Back</span>
        </button>

        <Brand />

        <div className="hidden min-w-0 items-center gap-2 md:flex">
          <span className="truncate text-[12px] text-zinc-500" title={dataset.fileName}>
            {dataset.fileName}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <div className="relative">
            <Search
              size={13}
              strokeWidth={2}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => onSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') onSearchSubmit?.();
              }}
              placeholder="Filter requests…"
              aria-label="Filter requests"
              className="h-9 w-40 rounded-md border border-line bg-panel px-8 py-1.5 text-[12.5px] text-zinc-200 placeholder:text-zinc-600 outline-none transition-colors focus:border-zinc-500 sm:w-56"
            />
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((value) => !value)}
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 py-1.5 text-[12px] font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100"
            >
              <Download size={13} strokeWidth={2} />
              <span className="hidden sm:inline">Export</span>
            </button>

            {exportOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-44 overflow-hidden rounded-lg border border-line bg-panel-raised shadow-xl">
                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12.5px] text-zinc-200 transition-colors hover:bg-zinc-800"
                >
                  <FileText size={13} strokeWidth={1.8} className="text-zinc-400" />
                  Markdown report
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12.5px] text-zinc-200 transition-colors hover:bg-zinc-800"
                >
                  <FileJson size={13} strokeWidth={1.8} className="text-zinc-400" />
                  JSON report
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
