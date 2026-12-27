/**
 * Raw HAR 1.2 shapes. These describe files we read and the sample we ship.
 * The parser treats incoming files as `unknown` and validates them at runtime.
 */
export interface HarCreator {
  name: string;
  version: string;
  comment?: string;
}

export interface HarHeader {
  name: string;
  value: string;
  comment?: string;
}

export interface HarCookie {
  name: string;
  value: string;
  path?: string;
  domain?: string;
  expires?: string | null;
  httpOnly?: boolean;
  secure?: boolean;
  comment?: string;
}

export interface HarQueryString {
  name: string;
  value: string;
  comment?: string;
}

export interface HarPostParam {
  name: string;
  value?: string;
  fileName?: string;
  contentType?: string;
  comment?: string;
}

export interface HarPostData {
  mimeType?: string;
  params?: HarPostParam[];
  text?: string;
  comment?: string;
}

export interface HarContent {
  size: number;
  compression?: number;
  mimeType?: string;
  text?: string;
  encoding?: string;
  comment?: string;
}

export interface HarRequest {
  method: string;
  url: string;
  httpVersion?: string;
  cookies?: HarCookie[];
  headers?: HarHeader[];
  queryString?: HarQueryString[];
  postData?: HarPostData;
  headersSize?: number;
  bodySize?: number;
  comment?: string;
}

export interface HarResponse {
  status: number;
  statusText?: string;
  httpVersion?: string;
  cookies?: HarCookie[];
  headers?: HarHeader[];
  content?: HarContent;
  redirectURL?: string;
  headersSize?: number;
  bodySize?: number;
  comment?: string;
}

export interface HarTimings {
  blocked?: number;
  dns?: number;
  connect?: number;
  send?: number;
  wait?: number;
  receive?: number;
  ssl?: number;
  comment?: string;
}

export interface HarEntry {
  pageref?: string;
  startedDateTime: string;
  time: number;
  request: HarRequest;
  response: HarResponse;
  cache?: Record<string, unknown>;
  timings?: HarTimings;
  serverIPAddress?: string;
  connection?: string;
  comment?: string;
  _resourceType?: string;
  [key: string]: unknown;
}

export interface HarPageTimings {
  onContentLoad?: number;
  onLoad?: number;
  comment?: string;
}

export interface HarPage {
  startedDateTime: string;
  id: string;
  title: string;
  pageTimings?: HarPageTimings;
  comment?: string;
}

export interface HarLog {
  version: string;
  creator: HarCreator;
  browser?: HarCreator;
  pages?: HarPage[];
  entries: HarEntry[];
  comment?: string;
}

export interface Har {
  log: HarLog;
}

/**
 * Normalized shapes used by the UI. Everything here is display-ready and safe
 * to pass to React: no raw HAR fields survive without validation.
 */
export type BodyKind = 'json' | 'text' | 'binary' | 'empty';

export interface BodyView {
  kind: BodyKind;
  /** Parsed JSON value when kind is "json"; otherwise null. */
  value: unknown;
  /** Raw text used for the copy button and plain-text rendering. */
  raw: string;
}

export interface KeyValueItem {
  name: string;
  value: string;
}

export interface EntryTimings {
  blocked: number;
  dns: number;
  connect: number;
  ssl: number;
  send: number;
  wait: number;
  receive: number;
}

export interface TrafficEntry {
  id: string;
  index: number;
  startedAtMs: number;
  startedDateTime: string;
  method: string;
  url: string;
  host: string;
  path: string;
  /** Query string including the leading "?" — empty when there is none. */
  search: string;
  status: number;
  statusText: string;
  httpVersion: string;
  /** Resource type such as "document", "script" or "fetch". */
  type: string;
  mimeType: string;
  requestHeaders: KeyValueItem[];
  responseHeaders: KeyValueItem[];
  queryParams: KeyValueItem[];
  requestBody: BodyView | null;
  responseBody: BodyView | null;
  /** Response body size in bytes. */
  responseSize: number;
  durationMs: number;
  timings: EntryTimings;
  serverIPAddress: string | null;
}

export interface TrafficSummary {
  totalRequests: number;
  failedRequests: number;
  totalSizeBytes: number;
  loadTimeMs: number;
}

export interface ParsedTraffic {
  entries: TrafficEntry[];
  summary: TrafficSummary;
  /** Entries that were malformed and skipped instead of failing the whole file. */
  skippedEntries: number;
  creator: string | null;
}

export type StatusFilter = 'all' | 'failed' | '2xx' | '3xx' | '4xx' | '5xx';

export interface TrafficFilters {
  search: string;
  method: string;
  status: StatusFilter;
}

export type DatasetSource = 'sample' | 'file';

export interface LoadedDataset {
  traffic: ParsedTraffic;
  fileName: string;
  source: DatasetSource;
}
