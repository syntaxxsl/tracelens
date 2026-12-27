import { Braces, Clock, ShieldCheck, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { KeyValueItem, TrafficEntry } from '../types/har';
import type { SecurityFinding } from '../types/security';
import { formatBytes, formatMs, statusLabel } from '../utils/format';
import { JsonViewer } from './JsonViewer';
import { MethodBadge, SeverityBadge, StatusBadge } from './Badges';

interface InspectorProps {
  entry: TrafficEntry;
  findings: SecurityFinding[];
  initialTab?: InspectorTab;
  onClose: () => void;
}

export type InspectorTab = 'headers' | 'payload' | 'response' | 'security';

const TABS: ReadonlyArray<{ id: InspectorTab; label: string }> = [
  { id: 'headers', label: 'Headers' },
  { id: 'payload', label: 'Payload / Query' },
  { id: 'response', label: 'Response' },
  { id: 'security', label: 'Security' },
];

const META_LABEL =
  'text-[9.5px] font-medium uppercase leading-4 tracking-[0.14em] text-zinc-500';

function SectionTitle({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-3">
      <h3 className="text-[10px] font-medium uppercase tracking-[0.16em] text-zinc-500">
        {title}
      </h3>
      {aside !== undefined && (
        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-600">
          {aside}
        </span>
      )}
    </div>
  );
}

function KeyValueRows({ items }: { items: KeyValueItem[] }) {
  return (
    <dl className="divide-y divide-line-subtle overflow-hidden rounded-md border border-line bg-[#0b0b0d]">
      {items.map((item, index) => (
        <div
          key={`${item.name}-${index}`}
          className="grid grid-cols-[minmax(112px,0.8fr)_minmax(0,1.2fr)] gap-3 px-3 py-2"
        >
          <dt className="font-mono text-[11px] leading-[1.6] text-zinc-400 [overflow-wrap:anywhere]">
            {item.name}
          </dt>
          <dd className="font-mono text-[11px] leading-[1.6] text-zinc-200 [overflow-wrap:anywhere]">
            {item.value || <span className="text-zinc-600">—</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function HeadersTab({ entry }: { entry: TrafficEntry }) {
  return (
    <div className="space-y-6 px-4 py-5 sm:px-5">
      <section>
        <SectionTitle title="Request headers" aside={entry.requestHeaders.length} />
        {entry.requestHeaders.length > 0 ? (
          <KeyValueRows items={entry.requestHeaders} />
        ) : (
          <p className="rounded-md border border-dashed border-line px-3.5 py-3 text-[11px] leading-5 text-zinc-500">
            No request headers were captured for this entry.
          </p>
        )}
      </section>

      <section>
        <SectionTitle title="Response headers" aside={entry.responseHeaders.length} />
        {entry.responseHeaders.length > 0 ? (
          <KeyValueRows items={entry.responseHeaders} />
        ) : (
          <p className="rounded-md border border-dashed border-line px-3.5 py-3 text-[11px] leading-5 text-zinc-500">
            No response headers were captured for this entry.
          </p>
        )}
      </section>
    </div>
  );
}

function PayloadTab({ entry }: { entry: TrafficEntry }) {
  const hasQuery = entry.queryParams.length > 0;
  const hasBody = entry.requestBody !== null && entry.requestBody.kind !== 'empty';

  if (!hasQuery && !hasBody) {
    return (
      <div className="px-4 py-5 sm:px-5">
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-line bg-[#0d0d0f] px-5 py-10 text-center">
          <Braces size={18} strokeWidth={1.6} className="text-zinc-600" aria-hidden="true" />
          <p className="mt-3 text-xs font-medium text-zinc-300">
            No payload or query parameters
          </p>
          <p className="mt-1 max-w-[250px] text-[11px] leading-5 text-zinc-500">
            This {entry.method} request does not send a query string or a request body.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 px-4 py-5 sm:px-5">
      {hasQuery && (
        <section>
          <SectionTitle title="Query parameters" aside={entry.queryParams.length} />
          <KeyValueRows items={entry.queryParams} />
        </section>
      )}

      {hasBody && entry.requestBody && (
        <section>
          <SectionTitle
            title="Request body"
            aside={entry.requestBody.kind === 'json' ? 'JSON' : 'Text'}
          />
          <JsonViewer body={entry.requestBody} />
        </section>
      )}
    </div>
  );
}

function ResponseTab({ entry }: { entry: TrafficEntry }) {
  const statusTitle = `${entry.status || 'No status'} ${entry.statusText}`.trim();

  return (
    <div className="space-y-5 px-4 py-5 sm:px-5">
      <div className="overflow-hidden rounded-md border border-line bg-[#0b0b0d]">
        <dl className="grid grid-cols-3 divide-x divide-line">
          <div className="min-w-0 px-3 py-2.5">
            <dt className={META_LABEL}>Status</dt>
            <dd
              className="mt-1 truncate font-mono text-[11px] leading-4 text-zinc-100"
              title={statusTitle}
            >
              {statusLabel(entry.status)}{' '}
              <span className="font-sans text-[10px] font-normal text-zinc-500">
                {entry.statusText}
              </span>
            </dd>
          </div>
          <div className="min-w-0 px-3 py-2.5">
            <dt className={META_LABEL}>Duration</dt>
            <dd className="mt-1 font-mono text-[11px] leading-4 tabular-nums text-zinc-100">
              {formatMs(entry.durationMs)}
            </dd>
          </div>
          <div className="min-w-0 px-3 py-2.5">
            <dt className={META_LABEL}>Duration</dt>
            <dd className="mt-1 font-mono text-[11px] leading-4 tabular-nums text-zinc-100">
              {formatMs(entry.durationMs)}
            </dd>
          </div>
          <div className="min-w-0 px-3 py-2.5">
            <dt className={META_LABEL}>Size</dt>
            <dd className="mt-1 font-mono text-[11px] leading-4 tabular-nums text-zinc-100">
              {formatBytes(entry.responseSize)}
            </dd>
          </div>
        </dl>
        <div className="border-t border-line px-3 py-2.5">
          <dt className={META_LABEL}>Content-Type</dt>
          <dd className="mt-1 font-mono text-[11px] leading-4 text-zinc-200 [overflow-wrap:anywhere]">
            {entry.mimeType || 'Not provided'}
          </dd>
        </div>
      </div>

      <section>
        <SectionTitle
          title="Response body"
          aside={entry.mimeType ? entry.mimeType.split(';')[0] : undefined}
        />
        <JsonViewer
          body={entry.responseBody}
          emptyTitle="No response body was captured"
          emptyHint="This HAR entry has no response text. Cached assets and 204 responses often omit it."
        />
      </section>
    </div>
  );
}

function SecurityTab({ findings }: { findings: SecurityFinding[] }) {
  if (findings.length === 0) {
    return (
      <div className="px-4 py-5 sm:px-5">
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-line bg-[#0d0d0f] px-5 py-10 text-center">
          <ShieldCheck size={19} strokeWidth={1.6} className="text-emerald-300/70" aria-hidden="true" />
          <p className="mt-3 text-xs font-medium text-zinc-300">
            No findings for this request
          </p>
          <p className="mt-1 max-w-[250px] text-[11px] leading-5 text-zinc-500">
            This request did not trigger any security rule in the current audit.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 px-4 py-5 sm:px-5">
      <p className="text-[11px] leading-5 text-zinc-500">
        <span className="font-mono tabular-nums text-zinc-300">{findings.length}</span>{' '}
        {findings.length === 1 ? 'finding' : 'findings'} on this request. Sorted by severity.
      </p>

      {findings.map((finding) => (
        <article
          key={finding.id}
          className="rounded-md border border-line bg-[#0b0b0d] p-3.5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={finding.severity} />
            <span className="text-[9.5px] font-medium uppercase tracking-[0.12em] text-zinc-500">
              {finding.category}
            </span>
          </div>

          <h3 className="mt-2.5 text-[12.5px] font-medium leading-5 tracking-[-0.01em] text-zinc-100">
            {finding.title}
          </h3>

          <pre className="mt-2.5 whitespace-pre-wrap rounded border border-line-subtle bg-[#0e0e10] px-2.5 py-2 font-mono text-[10.5px] leading-[1.65] text-zinc-300 [overflow-wrap:anywhere]">
            {finding.evidence}
          </pre>

          <p className="mt-2.5 text-[11px] leading-[1.6] text-zinc-400">
            <span className="font-medium text-zinc-200">Fix:</span> {finding.remediation}
          </p>
        </article>
      ))}
    </div>
  );
}

/**
 * Right-hand inspector. On large screens it sits beside the table; on smaller
 * screens it becomes an overlay drawer with a dismissible backdrop.
 */
export function Inspector({ entry, findings, initialTab = 'headers', onClose }: InspectorProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>(initialTab);
  const baseId = useId();
  const panelId = `${baseId}-panel`;
  const asideRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    asideRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <>
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close inspector"
        onClick={onClose}
        className="fixed inset-0 z-40 cursor-default bg-black/65 backdrop-blur-[2px] lg:hidden"
      />

      <aside
        ref={asideRef}
        tabIndex={-1}
        aria-label="Request inspector"
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[460px] animate-[tl-drawer-in_180ms_ease-out] flex-col border-l border-line bg-[#0d0d0f] shadow-2xl shadow-black/50 outline-none lg:static lg:z-auto lg:w-[420px] lg:max-w-none lg:shrink-0 lg:animate-none lg:shadow-none xl:w-[448px]"
      >
        <div className="shrink-0 border-b border-line px-4 pb-4 pt-4 sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                <MethodBadge method={entry.method} size="md" />
                <span
                  className="inline-flex"
                  title={`${entry.status || 'No status'} ${entry.statusText}`.trim()}
                >
                  <StatusBadge status={entry.status} size="md" />
                </span>
                <span className="ml-1 inline-flex items-center gap-1 font-mono text-[11px] leading-4 tabular-nums text-zinc-400">
                  <Clock size={11} strokeWidth={1.8} aria-hidden="true" />
                  {formatMs(entry.durationMs)}
                </span>
                <span className="font-mono text-[11px] leading-4 tabular-nums text-zinc-500">
                  {formatBytes(entry.responseSize)}
                </span>
              </div>

              <p className="mt-3 font-mono text-[13px] font-medium leading-5 text-zinc-100 [overflow-wrap:anywhere]">
                {entry.path}
                <span className="text-zinc-500">{entry.search}</span>
              </p>
              <p className="mt-1 font-mono text-[10.5px] leading-4 text-zinc-500 [overflow-wrap:anywhere]">
                {entry.url}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close inspector"
              className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-md text-zinc-500 outline-none transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <X size={16} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Request details"
          className="flex shrink-0 items-center gap-3 overflow-x-auto border-b border-line bg-[#0e0e10] px-3 sm:gap-5 sm:px-5"
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`${baseId}-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={panelId}
                onClick={() => setActiveTab(tab.id)}
                className={`relative -mb-px inline-flex h-11 shrink-0 items-center whitespace-nowrap border-b-[1.5px] px-0.5 text-[11.5px] font-medium outline-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:text-[12px] ${
                  isActive
                    ? 'border-accent text-zinc-50'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {tab.label}
                {tab.id === 'security' && (
                  <span
                    className={`ml-1.5 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full px-1 font-mono text-[9.5px] font-medium leading-none tabular-nums ${
                      isActive ? 'bg-accent/15 text-accent' : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {findings.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div
          id={panelId}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${activeTab}`}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain outline-none"
        >
          {activeTab === 'headers' && <HeadersTab entry={entry} />}
          {activeTab === 'payload' && <PayloadTab entry={entry} />}
          {activeTab === 'response' && <ResponseTab entry={entry} />}
          {activeTab === 'security' && <SecurityTab findings={findings} />}
        </div>
      </aside>
    </>
  );
}
