import type { BodyView, TrafficEntry } from '../types/har';

interface HarHeader {
  name: string;
  value: string;
}

interface HarContent {
  size?: number;
  mimeType?: string;
  text?: string;
  encoding?: string;
}

interface HarRequest {
  method: string;
  url: string;
  httpVersion?: string;
  headers?: HarHeader[];
  queryString?: { name: string; value: string }[];
  postData?: { mimeType?: string; text?: string; params?: { name: string; value: string }[] };
  bodySize?: number;
}

interface HarResponse {
  status: number;
  statusText?: string;
  httpVersion?: string;
  headers?: HarHeader[];
  content?: HarContent;
  bodySize?: number;
  redirectURL?: string;
}

interface HarEntry {
  startedDateTime: string;
  time: number;
  request: HarRequest;
  response: HarResponse;
  timings?: Record<string, number>;
  _resourceType?: string;
  serverIPAddress?: string;
  connection?: string;
}

interface HarFile {
  log: {
    version?: string;
    creator?: { name: string; version: string };
    entries: HarEntry[];
  };
}

function headersToRecord(headers: HarHeader[] | undefined): Record<string, string> {
  const record: Record<string, string> = {};
  if (!headers) return record;
  for (const header of headers) {
    record[header.name] = header.value;
  }
  return record;
}

function safeParseJson(text: string): unknown | null {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function buildBodyView(content: HarContent | undefined, fallbackSize: number): BodyView {
  if (!content) return { kind: 'empty' };
  const mimeType = content.mimeType ?? '';
  const text = content.text ?? '';
  const size = content.size ?? fallbackSize ?? 0;

  if (size === 0 && !text) return { kind: 'empty' };

  // Binary payloads are base64-encoded in HAR files.
  if (content.encoding === 'base64' && text) {
    return { kind: 'binary', size, mimeType };
  }

  if (mimeType.includes('json') || mimeType.includes('javascript')) {
    const parsed = safeParseJson(text);
    if (parsed !== null) return { kind: 'json', value: parsed, raw: text };
  }

  if (mimeType.startsWith('text/') || mimeType.includes('xml') || mimeType.includes('html')) {
    return { kind: 'text', raw: text };
  }

  // Heuristic: try JSON even when mime type is missing or generic.
  if (text.trim().startsWith('{') || text.trim().startsWith('[')) {
    const parsed = safeParseJson(text);
    if (parsed !== null) return { kind: 'json', value: parsed, raw: text };
  }

  if (text) return { kind: 'text', raw: text };
  return { kind: 'empty' };
}

function splitUrl(url: string): { host: string; path: string; search: string } {
  try {
    const parsed = new URL(url);
    return {
      host: parsed.host,
      path: parsed.pathname || '/',
      search: parsed.search,
    };
  } catch {
    const match = url.match(/^https?:\/\/([^/]+)([^?]*)(\?.*)?$/);
    if (match) {
      return { host: match[1], path: match[2] || '/', search: match[3] ?? '' };
    }
    return { host: '', path: url, search: '' };
  }
}

let entryCounter = 0;

/** Parse a HAR file into normalized traffic entries. */
export async function parseHarFile(file: File): Promise<{ fileName: string; entries: TrafficEntry[] }> {
  const text = await file.text();
  let parsed: HarFile;
  try {
    parsed = JSON.parse(text) as HarFile;
  } catch {
    throw new Error('This file is not valid JSON. Export a HAR 1.2 file from your browser or proxy.');
  }

  if (!parsed?.log?.entries || !Array.isArray(parsed.log.entries)) {
    throw new Error('Missing log.entries. This does not look like a HAR 1.2 file.');
  }

  const entries: TrafficEntry[] = parsed.log.entries.map((raw) => {
    const { host, path, search } = splitUrl(raw.request.url);
    const requestHeaders = headersToRecord(raw.request.headers);
    const responseHeaders = headersToRecord(raw.response.headers);
    const durationMs = Math.max(0, Number(raw.time) || 0);
    const started = new Date(raw.startedDateTime);
    const startTimeMs = Number.isNaN(started.getTime()) ? 0 : started.getTime();

    const requestSize =
      raw.request.bodySize && raw.request.bodySize > 0
        ? raw.request.bodySize
        : raw.request.postData?.text?.length ?? 0;
    const responseSize =
      raw.response.bodySize && raw.response.bodySize > 0
        ? raw.response.bodySize
        : raw.response.content?.size ?? 0;

    const requestBody: BodyView = raw.request.postData
      ? buildBodyView(
          {
            size: requestSize,
            mimeType: raw.request.postData.mimeType,
            text: raw.request.postData.text,
          },
          requestSize,
        )
      : { kind: 'empty' };

    const responseBody = buildBodyView(raw.response.content, responseSize);

    return {
      id: `entry-${++entryCounter}`,
      method: (raw.request.method || 'GET').toUpperCase(),
      url: raw.request.url,
      host,
      path,
      search,
      status: raw.response.status ?? 0,
      statusText: raw.response.statusText ?? '',
      protocol: raw.response.httpVersion ?? raw.request.httpVersion ?? '',
      type: raw._resourceType ?? responseHeaders['content-type'] ?? raw.response.content?.mimeType ?? '',
      startedDateTime: raw.startedDateTime,
      startTimeMs,
      durationMs,
      requestSize,
      responseSize,
      requestHeaders,
      responseHeaders,
      requestBody,
      responseBody,
      timings: raw.timings,
    };
  });

  return { fileName: file.name, entries };
}
