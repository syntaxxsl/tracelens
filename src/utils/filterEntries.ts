import type { TrafficEntry } from '../types/har';
import type { SecurityFinding } from '../types/security';

export interface FilterState {
  search: string;
  method: string;
  status: string;
  minDurationMs: number;
}

const STATUS_BUCKETS: Record<string, (status: number) => boolean> = {
  '2xx': (status) => status >= 200 && status < 300,
  '3xx': (status) => status >= 300 && status < 400,
  '4xx': (status) => status >= 400 && status < 500,
  '5xx': (status) => status >= 500 && status < 600,
};

/** Apply the active filters to a list of traffic entries. */
export function filterEntries(
  entries: TrafficEntry[],
  filters: FilterState,
  findingsOnly: boolean,
  findings: SecurityFinding[],
): TrafficEntry[] {
  const findingEntryIds = new Set(findings.map((finding) => finding.entryId));
  const search = filters.search.trim().toLowerCase();

  return entries.filter((entry) => {
    if (findingsOnly && !findingEntryIds.has(entry.id)) return false;

    if (filters.method !== 'ALL' && entry.method !== filters.method) return false;

    if (filters.status !== 'ALL') {
      const bucket = STATUS_BUCKETS[filters.status];
      if (bucket) {
        if (!bucket(entry.status)) return false;
      } else if (String(entry.status) !== filters.status) {
        return false;
      }
    }

    if (filters.minDurationMs > 0 && entry.durationMs < filters.minDurationMs) {
      return false;
    }

    if (search) {
      const haystack = `${entry.method} ${entry.host} ${entry.path} ${entry.search} ${entry.url}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }

    return true;
  });
}
