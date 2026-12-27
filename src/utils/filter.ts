import type { StatusFilter, TrafficEntry, TrafficFilters } from '../types/har';

export const DEFAULT_FILTERS: TrafficFilters = {
  search: '',
  method: 'all',
  status: 'all',
};

export const STATUS_FILTER_OPTIONS: ReadonlyArray<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'failed', label: 'Failed (4xx–5xx)' },
  { value: '2xx', label: '2xx · Success' },
  { value: '3xx', label: '3xx · Redirect' },
  { value: '4xx', label: '4xx · Client error' },
  { value: '5xx', label: '5xx · Server error' },
];

function matchesStatus(status: number, filter: StatusFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'failed') return status >= 400 && status <= 599;
  return `${Math.floor(status / 100)}xx` === filter;
}

/**
 * Apply the search text, method and status filters together.
 * Text search covers the fields shown in the request list.
 */
export function filterTraffic(entries: TrafficEntry[], filters: TrafficFilters): TrafficEntry[] {
  const query = filters.search.trim().toLowerCase();

  return entries.filter((entry) => {
    if (filters.method !== 'all' && entry.method !== filters.method) return false;
    if (!matchesStatus(entry.status, filters.status)) return false;
    if (query === '') return true;

    const haystack = [
      entry.method,
      String(entry.status),
      entry.statusText,
      entry.host,
      entry.path,
      entry.search,
      entry.type,
      entry.mimeType,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(query);
  });
}

export function hasActiveFilters(filters: TrafficFilters): boolean {
  return filters.search.trim() !== '' || filters.method !== 'all' || filters.status !== 'all';
}