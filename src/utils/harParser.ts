import type {
  BodyView,
  EntryTimings,
  KeyValueItem,
  ParsedTraffic,
  TrafficEntry,
  TrafficSummary,
} from '../types/har';

/** A user-facing error raised when a file cannot be read as HAR. */
export class HarParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'HarParseError';
  }
}

type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asString = (value: unknown): string => (typeof value === 'string' ? value : '');

/**
 * HAR numbers occasionally arrive as numeric strings from other tools.
 * Anything non-finite falls back to the supplied default.
 */
const asFiniteNumber = (value: unknown, fallback = 0): number => {
  const number =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : Number.NaN;
  return Number.isFinite(number) ? number : fallback;
};

/** HAR uses -1 to mean "not available"; normalize those to zero. */
const asNonNegative = (value: unknown): number => Math.max(0, asFiniteNumber(value, 0));

const byteLength = (text: string): number => new TextEncoder().encode(text).length;

const utf8 = (text: string): string => {
  try {
    return decodeURIComponent(escape(text));
  } catch {
    return text;
  }
};

function safeBase64Decode(value: string): string | null {
  if (typeof atob !== 'function') return null;

  try {
    const binary = atob(value);
    let escaped = '';
    for (let index = 0; index < binary.length; index += 1) {
      escaped += `%${binary.charCodeAt(index).toString(16).padStart(2, '0')}`;
    }
    return decodeURIComponent(escaped);
  } catch {
    // Some payloads are not UTF-8. Try a direct byte-to-char conversion.
    try {
      return utf8(atob(value));
    } catch {
      return null;
    }
  }
}

function isTextualMime(mimeType: string): boolean {
  const mime = mimeType.toLowerCase();
  return (
    mime.startsWith('text/') ||
    /(json|xml|javascript|ecmascript|x-www-form-urlencoded|graphql|yaml|csv|svg)/.test(mime)
  );
}

function mapHeaders(value: unknown): KeyValueItem[] {
  if (!Array.isArray(value)) return [];

  const headers: KeyValueItem[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.name !== 'string') continue;
    const headerValue =
      typeof item.value === 'string'
        ? item.value
        : item.value === null || item.value === undefined
          ? ''
          : String(item.value);
    headers.push({ name: item.name, value: headerValue });
  }
  return headers;
}

function findHeader(headers: KeyValueItem[], name: string): string {
  const wanted = name.toLowerCase();
  return headers.find((header) => header.name.toLowerCase() === wanted)?.value ?? '';
}

interface UrlParts {
  host: string;
  path: string;
  search: string;
  params: KeyValueItem[];
}

function splitUrl(rawUrl: string): UrlParts {
  try {
    const url = new URL(rawUrl);
    return {
      host: url.host || 'unknown',
      path: url.pathname || '/',
      search: url.search,
      params: Array.from(url.searchParams.entries()).map(([name, value]) => ({ name, value })),
    };
  } catch {
    const withoutHash = rawUrl.split('#')[0] ?? rawUrl;
    const queryIndex = withoutHash.indexOf('?');
    const path = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
    const search = queryIndex >= 0 ? withoutHash.slice(queryIndex) : '';
    const params: KeyValueItem[] = [];

    if (search.length > 1) {
      try {
        new URLSearchParams(search).forEach((value, name) => params.push({ name, value }));
      } catch {
        // Keep the raw search string even when it cannot be parsed.
      }
    }

    return { host: 'unknown', path: path || '/', search, params };
  }
}

function mapQueryParams(value: unknown, fallback: KeyValueItem[]): KeyValueItem[] {
  if (!Array.isArray(value) || value.length === 0) return fallback;

  const params: KeyValueItem[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.name !== 'string') continue;
    const paramValue =
      typeof item.value === 'string'
        ? item.value
        : item.value === null || item.value === undefined
          ? ''
          : String(item.value);
    params.push({ name: item.name, value: paramValue });
  }
  return params.length > 0 ? params : fallback;
}

function emptyBody(): BodyView {
  return { kind: 'empty', value: null, raw: '' };
}

/**
 * Turn raw body text into something the inspector can display safely.
 * JSON is parsed only when the MIME type says so or the text clearly looks
 * like an object/array. Everything else stays as plain text.
 */
function parseBodyText(raw: string, mimeType: string): BodyView {
  if (raw.trim() === '') return emptyBody();

  const trimmed = raw.trim();
  const mime = mimeType.toLowerCase();

  if (mime.includes('x-www-form-urlencoded')) {
    try {
      const entries = Array.from(new URLSearchParams(trimmed).entries());
      if (entries.length > 0) {
        const formObject: Record<string, string | string[]> = {};
        for (const [name, value] of entries) {
          const existing = formObject[name];
          if (existing === undefined) formObject[name] = value;
          else if (Array.isArray(existing)) existing.push(value);
          else formObject[name] = [existing, value];
        }
        return { kind: 'json', value: formObject, raw };
      }
    } catch {
      // Fall through to plain text.
    }
  }

  const looksLikeJson = trimmed.startsWith('{') || trimmed.startsWith('[');
  if (mime.includes('json') || looksLikeJson) {
    try {
      return { kind: 'json', value: JSON.parse(raw) as unknown, raw };
    } catch {
      // Invalid JSON is more useful as plain text than as a parser error.
    }
  }

  return { kind: 'text', value: null, raw };
}

function bodyFromParams(params: unknown): BodyView | null {
  if (!Array.isArray(params)) return null;

  const object: Record<string, string | string[]> = {};
  let count = 0;

  for (const param of params) {
    if (!isRecord(param) || typeof param.name !== 'string') continue;
    const value =
      typeof param.value === 'string'
        ? param.value
        : typeof param.fileName === 'string'
          ? `[file] ${param.fileName}`
          : '';

    const existing = object[param.name];
    if (existing === undefined) object[param.name] = value;
    else if (Array.isArray(existing)) existing.push(value);
    else object[param.name] = [existing, value];
    count += 1;
  }

  if (count === 0) return null;
  const raw = JSON.stringify(object, null, 2);
  return { kind: 'json', value: object, raw };
}

function parseRequestBody(request: UnknownRecord, fallbackMime: string): BodyView | null {
  if (!isRecord(request.postData)) return null;

  const postData = request.postData;
  const mimeType = asString(postData.mimeType) || fallbackMime;
  const text = asString(postData.text);

  if (text.length > 0) return parseBodyText(text, mimeType);
  return bodyFromParams(postData.params);
}

function parseResponseBody(response: UnknownRecord, mimeType: string): BodyView | null {
  if (!isRecord(response.content)) return null;

  const content = response.content;
  const text = asString(content.text);
  if (text.length === 0) return null;

  if (asString(content.encoding).toLowerCase() === 'base64') {
    if (!isTextualMime(mimeType)) return { kind: 'binary', value: null, raw: '' };
    const decoded = safeBase64Decode(text);
    if (decoded === null) return { kind: 'binary', value: null, raw: '' };
    return parseBodyText(decoded, mimeType);
  }

  return parseBodyText(text, mimeType);
}

function inferResourceType(rawEntry: UnknownRecord, mimeType: string, status: number): string {
  const explicit = asString(rawEntry._resourceType).trim().toLowerCase();
  if (explicit) return explicit;

  const mime = mimeType.toLowerCase();
  if (mime.includes('html')) return 'document';
  if (mime.includes('css')) return 'stylesheet';
  if (mime.includes('javascript') || mime.includes('ecmascript')) return 'script';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('font/') || mime.includes('font-')) return 'font';
  if (mime.startsWith('audio/') || mime.startsWith('video/')) return 'media';
  if (mime.includes('json') || mime.includes('xml')) return 'xhr';
  if (status >= 300 && status < 400) return 'redirect';
  return 'other';
}

function parseEntry(rawEntry: unknown, index: number, fallbackStartMs: number): TrafficEntry | null {
  if (!isRecord(rawEntry) || !isRecord(rawEntry.request)) return null;

  const request = rawEntry.request;
  const method = asString(request.method).trim().toUpperCase();
  const rawUrl = asString(request.url).trim();
  if (!method || !rawUrl) return null;

  const response = isRecord(rawEntry.response) ? rawEntry.response : {};
  const rawStart = asString(rawEntry.startedDateTime);
  const parsedStart = Date.parse(rawStart);
  const startedAtMs = Number.isFinite(parsedStart) ? parsedStart : fallbackStartMs;
  const startedDateTime = rawStart || new Date(startedAtMs).toISOString();

  const urlParts = splitUrl(rawUrl);
  const requestHeaders = mapHeaders(request.headers);
  const responseHeaders = mapHeaders(response.headers);

  const content = isRecord(response.content) ? response.content : {};
  const mimeType =
    asString(content.mimeType) || findHeader(responseHeaders, 'content-type') || '';
  const queryParams = mapQueryParams(request.queryString, urlParts.params);

  const rawTimings = isRecord(rawEntry.timings) ? rawEntry.timings : {};
  const timings: EntryTimings = {
    blocked: asNonNegative(rawTimings.blocked),
    dns: asNonNegative(rawTimings.dns),
    connect: asNonNegative(rawTimings.connect),
    ssl: asNonNegative(rawTimings.ssl),
    send: asNonNegative(rawTimings.send),
    wait: asNonNegative(rawTimings.wait),
    receive: asNonNegative(rawTimings.receive),
  };

  let durationMs = Math.max(0, asFiniteNumber(rawEntry.time, 0));
  if (durationMs === 0) {
    durationMs =
      timings.blocked + timings.dns + timings.connect + timings.ssl + timings.send + timings.wait + timings.receive;
  }

  const requestBody = parseRequestBody(request, findHeader(requestHeaders, 'content-type'));
  const responseBody = parseResponseBody(response, mimeType);

  const declaredSize = asNonNegative(content.size) || asNonNegative(response.bodySize);
  const capturedTextSize =
    responseBody && responseBody.kind !== 'binary' ? byteLength(responseBody.raw) : 0;
  const responseSize = declaredSize > 0 ? declaredSize : capturedTextSize;

  let status = Math.round(asFiniteNumber(response.status, 0));
  if (status < 0) status = 0;

  return {
    id: `request-${index}`,
    index,
    startedAtMs,
    startedDateTime,
    method,
    url: rawUrl,
    host: urlParts.host,
    path: urlParts.path,
    search: urlParts.search,
    status,
    statusText: asString(response.statusText),
    httpVersion: asString(response.httpVersion) || asString(request.httpVersion) || 'HTTP/1.1',
    type: inferResourceType(rawEntry, mimeType, status),
    mimeType,
    requestHeaders,
    responseHeaders,
    queryParams,
    requestBody,
    responseBody,
    responseSize,
    durationMs,
    timings,
    serverIPAddress: asString(rawEntry.serverIPAddress) || null,
  };
}

function summarize(entries: TrafficEntry[]): TrafficSummary {
  let totalSizeBytes = 0;
  let failedRequests = 0;
  let earliestStart = Number.POSITIVE_INFINITY;
  let latestEnd = Number.NEGATIVE_INFINITY;

  for (const entry of entries) {
    totalSizeBytes += entry.responseSize;
    if (entry.status >= 400 && entry.status <= 599) failedRequests += 1;
    earliestStart = Math.min(earliestStart, entry.startedAtMs);
    latestEnd = Math.max(latestEnd, entry.startedAtMs + entry.durationMs);
  }

  const loadTimeMs =
    Number.isFinite(earliestStart) && Number.isFinite(latestEnd)
      ? Math.max(0, latestEnd - earliestStart)
      : 0;

  return {
    totalRequests: entries.length,
    failedRequests,
    totalSizeBytes,
    loadTimeMs,
  };
}

/**
 * Parse a HAR file from raw text or an already-parsed object.
 *
 * Invalid JSON, missing log.entries and files with no usable requests raise a
 * HarParseError with a message that can be shown directly to the user.
 * Individual malformed entries are skipped and counted instead of rejecting
 * the whole archive.
 */
export function parseHar(input: unknown): ParsedTraffic {
  let root: unknown = input;

  if (typeof input === 'string') {
    const text = input.replace(/^\uFEFF/, '').trim();
    if (text.length === 0) {
      throw new HarParseError('This file is empty. Choose a HAR export that contains at least one request.');
    }

    try {
      root = JSON.parse(text) as unknown;
    } catch {
      throw new HarParseError(
        'This file is not valid JSON. Check that it is a complete .har export and try again.',
      );
    }
  }

  if (!isRecord(root)) {
    throw new HarParseError('This file does not contain a HAR object at the top level.');
  }

  const log = root.log;
  if (!isRecord(log) || !Array.isArray(log.entries)) {
    throw new HarParseError(
      'This file is not a HAR archive. Expected a "log.entries" list of network requests.',
    );
  }

  if (log.entries.length === 0) {
    throw new HarParseError('This HAR archive contains no requests to inspect.');
  }

  const fallbackStartMs = Date.now();
  const entries: TrafficEntry[] = [];
  let skippedEntries = 0;

  log.entries.forEach((rawEntry, index) => {
    const entry = parseEntry(rawEntry, index, fallbackStartMs);
    if (entry) entries.push(entry);
    else skippedEntries += 1;
  });

  if (entries.length === 0) {
    throw new HarParseError(
      'No readable requests were found. Each HAR entry needs a request method and URL.',
    );
  }

  const creator = isRecord(log.creator)
    ? [asString(log.creator.name), asString(log.creator.version)].filter(Boolean).join(' ') || null
    : null;

  return {
    entries,
    summary: summarize(entries),
    skippedEntries,
    creator,
  };
}