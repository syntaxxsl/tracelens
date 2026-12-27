import type { Severity } from '../types/security';
import { methodTone, severityTone, statusLabel, statusTone } from '../utils/format';
import { SEVERITY_LABELS } from '../utils/securityAnalyzer';

interface BadgeProps {
  size?: 'sm' | 'md';
}

interface MethodBadgeProps extends BadgeProps {
  method: string;
}

/** Compact, subtly color-coded HTTP method pill. */
export function MethodBadge({ method, size = 'sm' }: MethodBadgeProps) {
  const sizing = size === 'md' ? 'min-w-[54px] text-[11px]' : 'min-w-[46px] text-[10px]';

  return (
    <span
      className={`inline-flex items-center justify-center rounded border px-1.5 py-0.5 font-mono font-semibold leading-4 tracking-[0.04em] ${sizing} ${methodTone(method)}`}
    >
      {method}
    </span>
  );
}

interface StatusBadgeProps extends BadgeProps {
  status: number;
}

/** Severity pill for security findings. */
export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase leading-4 tracking-[0.1em] ${severityTone(severity)}`}
    >
      {SEVERITY_LABELS[severity]}
    </span>
  );
}

/** Status code pill. Zero or missing status codes display as "ERR". */
export function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const sizing = size === 'md' ? 'min-w-[46px] text-[11px]' : 'min-w-[38px] text-[10px]';

  return (
    <span
      className={`inline-flex items-center justify-center rounded border px-1.5 py-0.5 font-mono font-semibold leading-4 tabular-nums tracking-[0.02em] ${sizing} ${statusTone(status)}`}
    >
      {statusLabel(status)}
    </span>
  );
}
