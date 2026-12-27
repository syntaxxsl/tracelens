import type { TrafficEntry } from '../types/har';

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Build a JSON export of the filtered entries. */
export function buildExportJson(entries: TrafficEntry[]): string {
  const payload = entries.map((entry) => ({
    id: entry.id,
    method: entry.method,
    url: entry.url,
    host: entry.host,
    path: entry.path,
    status: entry.status,
    statusText: entry.statusText,
    durationMs: entry.durationMs,
    requestSize: entry.requestSize,
    responseSize: entry.responseSize,
    requestHeaders: entry.requestHeaders,
    responseHeaders: entry.responseHeaders,
    requestBody: entry.requestBody,
    responseBody: entry.responseBody,
  }));
  return JSON.stringify(payload, null, 2);
}

/** Build a CSV export of the filtered entries. */
export function buildExportCsv(entries: TrafficEntry[]): string {
  const header = [
    'id',
    'method',
    'url',
    'host',
    'path',
    'status',
    'durationMs',
    'requestSize',
    'responseSize',
  ];
  const rows = entries.map((entry) =>
    [
      entry.id,
      entry.method,
      entry.url,
      entry.host,
      entry.path,
      String(entry.status),
      String(entry.durationMs),
      String(entry.requestSize),
      String(entry.responseSize),
    ].map(csvEscape),
  );
  return [header.join(','), ...rows.map((row) => row.join(','))].join('\n');
}

/** Trigger a browser download for a text payload. */
export function downloadTextFile(
  fileName: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
