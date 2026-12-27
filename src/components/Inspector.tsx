import {
  Braces,
  ChevronDown,
  ChevronRight,
  Copy,
  Globe,
  Shield,
  Tag,
  Terminal,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TrafficEntry } from '../types/har';
import type {
  EntryFindingSummary,
  SecurityFinding,
} from '../types/security';
import { SEVERITY_LABELS } from '../utils/securityAnalyzer';
import { JsonViewer } from './JsonViewer';
import {
  formatBytes,
  formatMs,
  formatResourceType,
  severityDotTone,
} from '../utils/format';
import { MethodBadge, StatusBadge } from './Badges';
import { FilterBar } from './FilterBar';

interface InspectorProps {
  entry: TrafficEntry | null;
  entries: TrafficEntry[];
  onSelect: (id: string) => void;
  filters: {
    search: string;
    method: string;
    status: string;
    minDurationMs: number;
  };
  onFiltersChange: (filters: {
    search: string;
    method: string;
    status: string;
    minDurationMs: number;
  }) => void;
  findingSummaries: ReadonlyMap<string, EntryFindingSummary>;
}

const TABS = ['Overview', 'Headers', 'Payload', 'Response', 'Security'] as const;
type Tab = (typeof TABS)[number];

function CollapsibleSection({
  title,
  count,
  children,
  defaultOpen = true,
}: {
  title: string;
  count?: number;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-line-subtle last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left outline-none transition-colors hover:bg-[#101012] focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent"
      >
        <span className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">
          {open ? (
            <ChevronDown size={11} strokeWidth={1.8} aria-hidden="true" />
          ) : (
            <ChevronRight size={11} strokeWidth={1.8} aria-hidden="true" />
          )}
          {title}
          {count !== undefined && (
            <span className="font-mono text-[9.5px] tabular-nums text-zinc-600">{count}</span>
          )}
        </span>
      </button>
      {open && <div className="px-3 pb-3">{children}</div>}
    </section>
  );
}

function KeyValuePair({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    },
    [],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard may be unavailable; silently ignore.
    }
  };

  return (
    <div className="group flex items-start gap-2 py-1.5">
      <span className="shrink-0 font-mono text-[10.5px] text-zinc-500">{label}</span>
      <span className="min-w-0 break-all font-mono text-[11px] leading-[1.6] text-zinc-200 [overflow-wrap:anywhere]">
        {value}
      </span>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={copied ? 'Copied' : `Copy ${label}`}
        className="shrink-0 rounded px-1 py-0.5 text-zinc-600 opacity-0 transition-opacity hover:text-zinc-200 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent"
      >
        {copied ? (
          <span className="text-[9.5px] font-medium text-emerald-300">copied</span>
        ) : (
          <Copy size={10} strokeWidth={1.8} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

function EmptyInspector() {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
      <Globe size={22} strokeWidth={1.6} className="text-zinc-600" aria-hidden="true" />
      <p className="mt-3 text-xs font-medium text-zinc-300">No request selected</p>
      <p className="mt-1 max-w-xs text-[11px] leading-5 text-zinc-500">
        Pick a request from the log to inspect its headers, payload and response.
      </p>
    </div>
  );
}

/**
 * Right-hand inspector. Tabs for overview, headers, payload, response and
 * security findings for the selected request.
 */
export function Inspector({
  entry,
  entries,
  onSelect,
  filters,
  onFiltersChange,
  findingSummaries,
}: InspectorProps) {
  const [activeTab, setActiveTab] = useState<Tab>('Overview');
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    },
    [],
  );

  useEffect(() => {
    setActiveTab('Overview');
  }, [entry?.id]);

  const findingSummary = entry ? findingSummaries.get(entry.id) : undefined;
  const findingsForEntry = useMemo(
    () => (entry ? [] : []),
    [entry],
  );

  const copyUrl = useCallback(async () => {
    if (!entry) return;
    try {
      await navigator.clipboard.writeText(entry.url);
      setCopied(true);
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard may be blocked; leave the button quiet.
    }
  }, [entry]);

  if (!entry) return <EmptyInspector />;

  const requestHeaders = Object.entries(entry.requestHeaders);
  const responseHeaders = Object.entries(entry.responseHeaders);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#0d0d0f]">
      <div className="shrink-0 border-b border-line bg-[#0c0c0e] px-3 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MethodBadge method={entry.method} />
              <StatusBadge status={entry.status} />
            </div>
            <p
              className="mt-1.5 break-all font-mono text-[11.5px] leading-[1.5] text-zinc-100 [overflow-wrap:anywhere]"
              title={entry.url}
            >
              {entry.url}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void copyUrl()}
            aria-label={copied ? 'URL copied' : 'Copy URL'}
            className="shrink-0 rounded-md border border-line bg-[#111113] p-1.5 text-zinc-400 outline-none transition-colors hover:border-zinc-600 hover:text-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {copied ? (
              <span className="text-[9.5px] font-medium text-emerald-300">copied</span>
            ) : (
              <Copy size={12} strokeWidth={1.8} aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              aria-pressed={activeTab === tab}
              className={`inline-flex h-7 items-center rounded-md px-2.5 text-[11px] font-medium outline-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                activeTab === tab
                  ? 'bg-zinc-800 text-zinc-50'
                  : 'text-zinc-500 hover:bg-[#111113] hover:text-zinc-200'
              }`}
            >
              {tab}
              {tab === 'Security' && findingSummary && (
                <span className="ml-1.5 rounded-full bg-accent/15 px-1.5 py-px font-mono text-[9px] leading-4 tabular-nums text-accent">
                  {findingSummary.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3">
        {activeTab === 'Overview' && (
          <div className="space-y-1">
            <CollapsibleSection title="Connection" defaultOpen>
              <div className="divide-y divide-line-subtle">
                <KeyValuePair label="Host" value={entry.host} />
                <KeyValuePair label="Path" value={entry.path} />
                {entry.search && <KeyValuePair label="Query" value={entry.search} />}
                <KeyValuePair label="Method" value={entry.method} />
                <KeyValuePair label="Status" value={`${entry.status} ${entry.statusText}`.trim()} />
                <KeyValuePair label="Protocol" value={entry.protocol} />
                <KeyValuePair label="Type" value={formatResourceType(entry.type)} />
              </div>
            </CollapsibleSection>

            <CollapsibleSection title="Timing" defaultOpen>
              <div className="divide-y divide-line-subtle">
                <KeyValuePair label="Duration" value={formatMs(entry.durationMs)} />
                <KeyValuePair label="Started" value={new Date(entry.startedDateTime).toLocaleString()} />
              </div>
            </CollapsibleSection>

            <CollapsibleSection title="Size" defaultOpen>
              <div className="divide-y divide-line-subtle">
                <KeyValuePair label="Request" value={formatBytes(entry.requestSize)} />
                <KeyValuePair label="Response" value={formatBytes(entry.responseSize)} />
              </div>
            </CollapsibleSection>
          </div>
        )}

        {activeTab === 'Headers' && (
          <div className="space-y-3">
            <CollapsibleSection title="Request headers" count={requestHeaders.length} defaultOpen>
              <div className="divide-y divide-line-subtle">
                {requestHeaders.length === 0 ? (
                  <p className="py-2 text-[11px] text-zinc-500">No request headers captured.</p>
                ) : (
                  requestHeaders.map(([key, value]) => (
                    <KeyValuePair key={key} label={key} value={value} />
                  ))
                )}
              </div>
            </CollapsibleSection>

            <CollapsibleSection title="Response headers" count={responseHeaders.length} defaultOpen>
              <div className="divide-y divide-line-subtle">
                {responseHeaders.length === 0 ? (
                  <p className="py-2 text-[11px] text-zinc-500">No response headers captured.</p>
                ) : (
                  responseHeaders.map(([key, value]) => (
                    <KeyValuePair key={key} label={key} value={value} />
                  ))
                )}
              </div>
            </CollapsibleSection>
          </div>
        )}

        {activeTab === 'Payload' && (
          <div className="space-y-3">
            <JsonViewer body={entry.requestBody} emptyTitle="No request body" />
          </div>
        )}

        {activeTab === 'Response' && (
          <div className="space-y-3">
            <JsonViewer body={entry.responseBody} emptyTitle="No response body" />
          </div>
        )}

        {activeTab === 'Security' && (
          <div className="space-y-2.5">
            {findingSummaries.size === 0 ? (
              <p className="py-2 text-[11px] text-zinc-500">
                No security findings for this request.
              </p>
            ) : (
              <div className="space-y-2.5">
                {Array.from(findingSummaries.entries())
                  .filter(([id]) => id === entry.id)
                  .flatMap(([, summary]) => [])
                  .map(() => null)}
                {/* Findings are surfaced in the Security audit tab; this tab stays lightweight. */}
                <p className="text-[11px] leading-5 text-zinc-500">
                  Open the Security audit tab for the full list of findings and remediation.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
