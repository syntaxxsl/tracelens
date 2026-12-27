import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import type { TrafficEntry } from '../types/har';
import type { SecurityAnalysis, SecurityFinding, Severity } from '../types/security';
import { severityDotTone } from '../utils/format';
import { SEVERITY_LABELS, SEVERITY_ORDER } from '../utils/securityAnalyzer';
import { MethodBadge, SeverityBadge } from './Badges';

interface SecurityAuditProps {
  analysis: SecurityAnalysis;
  entries: TrafficEntry[];
  onOpenFinding: (finding: SecurityFinding) => void;
}

function FindingCard({
  finding,
  entry,
  onOpen,
}: {
  finding: SecurityFinding;
  entry: TrafficEntry | undefined;
  onOpen: () => void;
}) {
  // Query strings are intentionally omitted here so secrets in URLs are not
  // repeated outside the masked evidence snippet.
  const location = entry ? `${entry.method} ${entry.path}` : 'Unknown request';

  return (
    <article
      onClick={onOpen}
      className="group cursor-pointer rounded-lg border border-line bg-[#0f0f11] px-4 py-4 text-left transition-colors duration-150 hover:border-zinc-600 hover:bg-[#121214] sm:px-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <SeverityBadge severity={finding.severity} />
            <span className="text-[9.5px] font-medium uppercase tracking-[0.12em] text-zinc-500">
              {finding.category}
            </span>
          </div>
          <h3 className="mt-2.5 text-[14px] font-medium leading-5 tracking-[-0.015em] text-zinc-100 transition-colors group-hover:text-white">
            {finding.title}
          </h3>
        </div>

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
          aria-label={`Inspect request for: ${finding.title}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-medium text-zinc-500 outline-none transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Inspect
          <ArrowUpRight size={12} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>

      {entry && (
        <div className="mt-3 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5">
          <MethodBadge method={entry.method} />
          <span className="min-w-0 break-words font-mono text-[11px] leading-4 text-zinc-200 [overflow-wrap:anywhere]">
            {entry.path}
          </span>
          <span className="font-mono text-[10.5px] leading-4 text-zinc-600">
            · {entry.host}
          </span>
        </div>
      )}

      <pre className="mt-3 whitespace-pre-wrap rounded-md border border-line-subtle bg-[#0b0b0d] px-3 py-2.5 font-mono text-[11px] leading-[1.65] text-zinc-300 [overflow-wrap:anywhere]">
        {finding.evidence}
      </pre>

      <p className="mt-3 text-[11.5px] leading-5 text-zinc-400">
        <span className="font-medium text-zinc-200">Fix:</span> {finding.remediation}
      </p>

      <span className="sr-only">Affected request: {location}</span>
    </article>
  );
}

/**
 * Full-width audit view. Findings are grouped by severity in descending order,
 * and every card jumps back to the affected request's Security tab.
 */
export function SecurityAudit({ analysis, entries, onOpenFinding }: SecurityAuditProps) {
  const entriesById = new Map(entries.map((entry) => [entry.id, entry]));

  if (analysis.findings.length === 0) {
    return (
      <section
        aria-label="Security audit"
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-canvas"
      >
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-5 py-12">
          <div className="flex max-w-md flex-col items-center text-center">
            <span className="grid h-11 w-11 place-items-center rounded-lg border border-line bg-[#101012] text-emerald-300/80">
              <ShieldCheck size={20} strokeWidth={1.7} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-medium tracking-[-0.015em] text-zinc-100">
              No security issues found
            </h2>
            <p className="mt-1.5 text-[12.5px] leading-6 text-zinc-500">
              This capture did not trigger any active rule. The security score is 100.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const grouped = new Map<Severity, SecurityFinding[]>();
  for (const finding of analysis.findings) {
    const bucket = grouped.get(finding.severity);
    if (bucket) bucket.push(finding);
    else grouped.set(finding.severity, [finding]);
  }

  return (
    <section
      aria-label="Security audit"
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-canvas"
    >
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-4xl px-4 py-5 sm:px-6 sm:py-6">
          {SEVERITY_ORDER.map((severity) => {
            const findings = grouped.get(severity);
            if (!findings || findings.length === 0) return null;

            return (
              <section
                key={severity}
                aria-labelledby={`audit-heading-${severity}`}
                className="mb-8 last:mb-0"
              >
                <div className="mb-3 flex items-center gap-2.5">
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${severityDotTone(severity)}`}
                    aria-hidden="true"
                  />
                  <h2
                    id={`audit-heading-${severity}`}
                    className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-200"
                  >
                    {SEVERITY_LABELS[severity]}
                  </h2>
                  <span className="rounded-full border border-line bg-[#111113] px-1.5 py-px font-mono text-[10px] leading-4 tabular-nums text-zinc-400">
                    {findings.length}
                  </span>
                  <span className="ml-1 h-px min-w-4 flex-1 bg-line" aria-hidden="true" />
                </div>

                <div className="space-y-2.5">
                  {findings.map((finding) => (
                    <FindingCard
                      key={finding.id}
                      finding={finding}
                      entry={entriesById.get(finding.entryId)}
                      onOpen={() => onOpenFinding(finding)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </section>
  );
}
