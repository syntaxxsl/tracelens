import type { KeyValueItem, TrafficEntry } from '../types/har';
import type {
  EntryFindingSummary,
  FindingCategory,
  SecurityAnalysis,
  SecurityFinding,
  SecurityRuleId,
  Severity,
  SeverityCounts,
} from '../types/security';

/**
 * TraceLens security rule engine. Runs entirely on ParsedTraffic entries in
 * the browser. Every finding has a stable id, so scoring never double-counts.
 */

export const SEVERITY_ORDER: readonly Severity[] = ['critical', 'high', 'medium', 'low', 'info'];

export const SEVERITY_LABELS: Record<Severity, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  info: 'Info',
};

/** Points removed from 100 for each unique finding. */
export const SEVERITY_WEIGHTS: Record<Severity, number> = {
  critical: 30,
  high: 15,
  medium: 6,
  low: 2,
  info: 0,
};

interface PatternDefinition {
  kind: string;
  regex: RegExp;
}

const SECRET_PATTERNS: readonly PatternDefinition[] = [
  { kind: 'Stripe secret key', regex: /\bsk_live_[A-Za-z0-9]{8,}\b/g },
  { kind: 'Stripe publishable key', regex: /\bpk_live_[A-Za-z0-9]{8,}\b/g },
  { kind: 'AWS access key', regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { kind: 'JWT', regex: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}\b/g },
  { kind: 'GitHub token', regex: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g },
  { kind: 'Slack token', regex: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { kind: 'Google API key', regex: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { kind: 'Private key block', regex: /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/g },
];

const JWT_VALUE = /^eyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}$/;
const SENSITIVE_JSON_KEY =
  /"(api[_-]?key|apikey|x-api-key|secret|client[_-]?secret|access[_-]?token|refresh[_-]?token|auth[_-]?token|token|private[_-]?key|password|passwd|pwd)"\s*:\s*"((?:[^"\\]|\\.)*)"/gi;
const SENSITIVE_QUERY_NAME =
  /^(?:access[_-]?token|id[_-]?token|refresh[_-]?token|token|auth|authorization|jwt|api[_-]?key|apikey|key|secret|client[_-]?secret|password|passwd|pwd|sig|signature)$/i;
const PASSWORD_FIELD_NAMES = new Set(['password', 'passwd', 'pwd', 'passcode']);

const SECURITY_HEADERS: ReadonlyArray<{
  name: string;
  key: string;
  severity: Severity;
}> = [
  { name: 'Strict-Transport-Security', key: 'strict-transport-security', severity: 'medium' },
  { name: 'Content-Security-Policy', key: 'content-security-policy', severity: 'medium' },
  { name: 'X-Content-Type-Options', key: 'x-content-type-options', severity: 'low' },
  { name: 'X-Frame-Options', key: 'x-frame-options', severity: 'low' },
];

const STACK_PATTERNS: readonly RegExp[] = [
  /Traceback \(most recent call last\):[\s\S]{0,180}/,
  /\bat\s+(?:async\s+)?[\w.$<>]+\s+\([^()\n]*:\d+:\d+\)(?:\s*\n\s*at\s+(?:async\s+)?[\w.$<>]+\s+\([^()\n]*:\d+:\d+\))?/,
  /\bat\s+[\w.$<>]+\([^()\n]*:\d+\)(?:\s*\n\s*at\s+[^\n]{1,160})?/,
  /\bat\s+[\w.$<>]+\([^)]*\)\s+in\s+[^\n]{1,140}:\d+/,
  /Exception in thread "[^"]+"[\s\S]{0,180}/,
  /Fatal error:[^\n]{0,160} on line \d+/,
  /goroutine \d+ \[running\]:[\s\S]{0,160}/,
  /"stack"\s*:\s*"[^"]*(?:\\n|\n)\s*at\s+[^"]{1,180}/,
];

function headerValues(headers: KeyValueItem[], name: string): string[] {
  const wanted = name.toLowerCase();
  return headers.filter((header) => header.name.toLowerCase() === wanted).map((header) => header.value);
}

function hasNonEmptyHeader(headers: KeyValueItem[], name: string): boolean {
  return headerValues(headers, name).some((value) => value.trim() !== '');
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Show enough of a secret to recognize it without printing it in full. */
function maskSecret(value: string): string {
  const text = value.trim();
  if (text === '') return '(empty)';
  if (text.startsWith('-----BEGIN')) return '-----BEGIN … PRIVATE KEY-----';
  if (text.length <= 10) return `${text.slice(0, 2)}…${text.slice(-2)}`;

  const prefixMatch =
    /^([A-Za-z]{2,12}_(?:live|test|prod|secret|sec|pub|key)_)/i.exec(text) ??
    /^([A-Za-z]{2,10}_)/.exec(text);
  const prefix = prefixMatch ? prefixMatch[1] : text.slice(0, 6);
  const suffix = text.slice(-4);

  if (prefix.length + suffix.length >= text.length) {
    return `${text.slice(0, Math.max(2, Math.ceil(text.length / 3)))}…${text.slice(-2)}`;
  }
  return `${prefix}…${suffix}`;
}

function isBenignSecretValue(value: string): boolean {
  const text = value.trim();
  if (text.length < 6) return true;
  if (/^(?:\*+|x+|•+|redacted|changeme|change-me|placeholder|example|sample|none|null|undefined|true|false|bearer)$/i.test(text)) {
    return true;
  }
  return /^<[^>]+>$/.test(text) || /^\$\{[^}]+\}$/.test(text) || /^your[_-]/i.test(text);
}

function limitEvidence(lines: string[], maximum = 4): string {
  if (lines.length <= maximum) return lines.join('\n');
  return [...lines.slice(0, maximum), `… +${lines.length - maximum} more`].join('\n');
}

function makeId(entry: TrafficEntry, ruleId: SecurityRuleId, suffix?: string): string {
  return `${entry.id}:${ruleId}${suffix ? `:${suffix}` : ''}`;
}

/* -------------------------------------------------------------------------- */
/* Exposed secrets / API keys                                                 */
/* -------------------------------------------------------------------------- */

function analyzeSecrets(entry: TrafficEntry): SecurityFinding | null {
  const evidence: string[] = [];
  const seenValues = new Set<string>();

  const add = (line: string, rawValue: string) => {
    const key = rawValue.trim();
    if (key === '' || seenValues.has(key)) return;
    seenValues.add(key);
    evidence.push(line);
  };

  const scanPatterns = (text: string, scope: string) => {
    if (text === '') return;
    for (const pattern of SECRET_PATTERNS) {
      const regex = new RegExp(pattern.regex.source, pattern.regex.flags);
      let match: RegExpExecArray | null;
      let matches = 0;
      while ((match = regex.exec(text)) !== null && matches < 3) {
        add(`${scope} · ${pattern.kind} ${maskSecret(match[0])}`, match[0]);
        matches += 1;
        if (match.index === regex.lastIndex) regex.lastIndex += 1;
      }
    }
  };

  // 1. JSON response fields with sensitive names.
  if (entry.responseBody?.kind === 'json') {
    const regex = new RegExp(SENSITIVE_JSON_KEY.source, 'gi');
    let match: RegExpExecArray | null;
    let count = 0;
    while ((match = regex.exec(entry.responseBody.raw)) !== null && count < 6) {
      const key = match[1];
      const value = match[2];
      if (!isBenignSecretValue(value)) {
        add(`Response body · "${key}": "${maskSecret(value)}"`, value);
        count += 1;
      }
      if (match.index === regex.lastIndex) regex.lastIndex += 1;
    }
  }

  // 2. High-confidence literal patterns in response and request bodies.
  if (entry.responseBody && entry.responseBody.kind !== 'binary') {
    scanPatterns(entry.responseBody.raw, 'Response body');
  }
  if (entry.requestBody && entry.requestBody.kind !== 'binary') {
    scanPatterns(entry.requestBody.raw, 'Request body');
  }

  // 3. Secrets in query parameters, then in the rest of the URL.
  for (const param of entry.queryParams) {
    const value = safeDecode(param.value).trim();
    if (value === '') continue;

    if (JWT_VALUE.test(value)) {
      add(`URL query · ${param.name}=${maskSecret(value)} (JWT)`, value);
    } else if (/^Bearer\s+\S{8,}$/i.test(value)) {
      const token = value.replace(/^Bearer\s+/i, '');
      add(`URL query · ${param.name}=Bearer ${maskSecret(token)}`, token);
    } else if (
      SENSITIVE_QUERY_NAME.test(param.name) &&
      value.length >= 8 &&
      !isBenignSecretValue(value)
    ) {
      add(`URL query · ${param.name}=${maskSecret(value)}`, value);
    }
  }
  scanPatterns(safeDecode(entry.url), 'URL');

  if (evidence.length === 0) return null;

  return {
    id: makeId(entry, 'exposed-secret'),
    entryId: entry.id,
    ruleId: 'exposed-secret',
    title:
      evidence.length === 1
        ? 'Exposed secret or API key detected'
        : `Exposed secrets or API keys detected (${evidence.length})`,
    severity: 'critical',
    category: 'Secrets',
    evidence: limitEvidence(evidence),
    remediation:
      'Remove secrets from client-visible data, rotate the exposed credential and move privileged calls to a server-side proxy.',
  };
}

/* -------------------------------------------------------------------------- */
/* CORS                                                                       */
/* -------------------------------------------------------------------------- */

function analyzeCors(entry: TrafficEntry): SecurityFinding | null {
  const origins = headerValues(entry.responseHeaders, 'access-control-allow-origin').map((value) =>
    value.trim(),
  );
  if (!origins.includes('*')) return null;

  const allowsCredentials = headerValues(
    entry.responseHeaders,
    'access-control-allow-credentials',
  ).some((value) => value.trim().toLowerCase() === 'true');

  const authKinds: string[] = [];
  if (hasNonEmptyHeader(entry.requestHeaders, 'authorization')) authKinds.push('Authorization');
  if (hasNonEmptyHeader(entry.requestHeaders, 'cookie')) authKinds.push('Cookie');
  const usesAuth = authKinds.length > 0;

  if (!allowsCredentials && !usesAuth) return null;

  const evidence = ['Access-Control-Allow-Origin: *'];
  if (allowsCredentials) evidence.push('Access-Control-Allow-Credentials: true');
  if (usesAuth) evidence.push(`Authenticated request (${authKinds.join(' + ')} present)`);

  const title = allowsCredentials
    ? 'CORS allows every origin with credentials'
    : 'Wildcard CORS on an authenticated API response';

  return {
    id: makeId(entry, 'cors-misconfig'),
    entryId: entry.id,
    ruleId: 'cors-misconfig',
    title,
    severity: 'high',
    category: 'CORS',
    evidence: evidence.join('\n'),
    remediation: allowsCredentials
      ? 'Never pair a wildcard origin with credentials. Echo only allowlisted origins and add Vary: Origin.'
      : 'Replace the wildcard origin with an explicit allowlist of trusted origins.',
  };
}

/* -------------------------------------------------------------------------- */
/* Unencrypted sensitive traffic                                              */
/* -------------------------------------------------------------------------- */

function collectPasswordFieldNames(value: unknown, found: Set<string>, depth = 0): void {
  if (depth > 6 || found.size >= 8 || value === null || typeof value !== 'object') return;

  if (Array.isArray(value)) {
    for (const item of value.slice(0, 20)) collectPasswordFieldNames(item, found, depth + 1);
    return;
  }

  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const lowerKey = key.toLowerCase();
    if (PASSWORD_FIELD_NAMES.has(lowerKey)) {
      const hasValue =
        (typeof child === 'string' && child.trim() !== '') ||
        (typeof child === 'number' && Number.isFinite(child));
      if (hasValue) found.add(lowerKey);
      continue;
    }
    collectPasswordFieldNames(child, found, depth + 1);
  }
}

function unencryptedSensitiveData(entry: TrafficEntry): string[] {
  const sensitive: string[] = [];

  if (hasNonEmptyHeader(entry.requestHeaders, 'authorization')) {
    sensitive.push('Authorization header');
  }
  if (hasNonEmptyHeader(entry.requestHeaders, 'cookie')) {
    sensitive.push('Cookie header');
  }

  const passwordFields = new Set<string>();
  if (entry.requestBody && entry.requestBody.kind === 'json') {
    collectPasswordFieldNames(entry.requestBody.value, passwordFields);
  } else if (entry.requestBody && entry.requestBody.kind === 'text') {
    if (
      /"(?:password|passwd|pwd|passcode)"\s*:/i.test(entry.requestBody.raw) ||
      /(?:^|[?&])(?:password|passwd|pwd|passcode)=/i.test(entry.requestBody.raw)
    ) {
      passwordFields.add('password');
    }
  }
  for (const field of passwordFields) {
    sensitive.push(`"${field}" field in request body`);
  }

  const queryPassword = entry.queryParams.some(
    (param) => PASSWORD_FIELD_NAMES.has(param.name.toLowerCase()) && param.value.trim() !== '',
  );
  if (queryPassword) sensitive.push('password field in URL query');

  return sensitive;
}

function analyzeUnencrypted(entry: TrafficEntry): SecurityFinding | null {
  if (!/^http:\/\//i.test(entry.url)) return null;

  const sensitive = unencryptedSensitiveData(entry);
  if (sensitive.length === 0) return null;

  const queryIndex = entry.url.indexOf('?');
  const displayUrl = queryIndex >= 0 ? `${entry.url.slice(0, queryIndex)}?…` : entry.url;

  return {
    id: makeId(entry, 'unencrypted-sensitive'),
    entryId: entry.id,
    ruleId: 'unencrypted-sensitive',
    title: 'Sensitive data sent over plain HTTP',
    severity: 'high',
    category: 'Transport',
    evidence: `URL: ${displayUrl}\nSensitive data: ${sensitive.join(', ')}`,
    remediation:
      'Serve this endpoint over HTTPS only and redirect all HTTP traffic with HSTS.',
  };
}

/* -------------------------------------------------------------------------- */
/* Insecure cookies                                                           */
/* -------------------------------------------------------------------------- */

function analyzeCookies(entry: TrafficEntry): SecurityFinding[] {
  const findings: SecurityFinding[] = [];
  let insecureCount = 0;

  for (const header of entry.responseHeaders) {
    if (header.name.toLowerCase() !== 'set-cookie') continue;

    const parts = header.value
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length === 0) continue;

    const first = parts[0];
    const equalsIndex = first.indexOf('=');
    const name = (equalsIndex >= 0 ? first.slice(0, equalsIndex) : first).trim() || 'cookie';
    const rawValue = equalsIndex >= 0 ? first.slice(equalsIndex + 1).trim() : '';
    const attributes = parts.slice(1);

    const hasHttpOnly = attributes.some((attribute) => attribute.toLowerCase() === 'httponly');
    const hasSecure = attributes.some((attribute) => attribute.toLowerCase() === 'secure');
    const hasSameSite = attributes.some((attribute) =>
      /^samesite\s*=\s*(?:lax|strict|none)$/i.test(attribute),
    );

    const missing: string[] = [];
    if (!hasHttpOnly) missing.push('HttpOnly');
    if (!hasSecure) missing.push('Secure');
    if (!hasSameSite) missing.push('SameSite');
    if (missing.length === 0) continue;

    insecureCount += 1;
    const maskedValue = rawValue === '' ? '' : maskSecret(rawValue);
    const attributesText = attributes.length > 0 ? `; ${attributes.join('; ')}` : '';

    findings.push({
      id: makeId(entry, 'insecure-cookie', String(insecureCount)),
      entryId: entry.id,
      ruleId: 'insecure-cookie',
      title: `Cookie "${name}" is missing ${missing.join(', ')}`,
      severity: 'medium',
      category: 'Cookies',
      evidence: `Set-Cookie: ${name}=${maskedValue}${attributesText}\nMissing: ${missing.join(', ')}`,
      remediation: `Add ${missing.join(', ')} to this cookie; use SameSite=Lax or Strict and Secure on HTTPS.`,
    });
  }

  return findings;
}

/* -------------------------------------------------------------------------- */
/* Information disclosure                                                     */
/* -------------------------------------------------------------------------- */

function stackTraceSnippet(entry: TrafficEntry): string | null {
  if (entry.status < 500 || entry.status > 599) return null;
  const body = entry.responseBody;
  if (!body || (body.kind !== 'text' && body.kind !== 'json')) return null;

  const normalized = body.raw
    .replace(/\\r/g, '')
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, ' ')
    .replace(/\\"/g, '"');

  for (const pattern of STACK_PATTERNS) {
    const match = pattern.exec(normalized);
    if (match) {
      const snippet = match[0].replace(/\s+/g, ' ').trim();
      return snippet.length > 190 ? `${snippet.slice(0, 187)}…` : snippet;
    }
  }
  return null;
}

function isVerboseServerHeader(value: string): boolean {
  const text = value.trim();
  if (text === '') return false;
  return /\/\s*\d/.test(text) || /\d+\.\d+/.test(text);
}

function analyzeInfoDisclosure(entry: TrafficEntry): SecurityFinding | null {
  const evidence: string[] = [];
  let poweredByFound = false;

  for (const value of headerValues(entry.responseHeaders, 'server')) {
    if (isVerboseServerHeader(value)) evidence.push(`Server: ${value.trim()}`);
  }

  for (const value of headerValues(entry.responseHeaders, 'x-powered-by')) {
    if (value.trim() !== '') {
      poweredByFound = true;
      evidence.push(`X-Powered-By: ${value.trim()}`);
    }
  }

  const stack = stackTraceSnippet(entry);
  if (stack) evidence.push(`5xx response · stack trace: ${stack}`);

  if (evidence.length === 0) return null;

  const title = stack
    ? '5xx response exposes error stack details'
    : poweredByFound && evidence.every((line) => line.startsWith('X-Powered-By:'))
      ? 'X-Powered-By header exposes the application stack'
      : 'Server header exposes version details';

  return {
    id: makeId(entry, 'info-disclosure'),
    entryId: entry.id,
    ruleId: 'info-disclosure',
    title,
    severity: 'low',
    category: 'Information disclosure',
    evidence: limitEvidence(evidence, 3),
    remediation: stack
      ? 'Disable stack traces in production, return generic error messages and remove version headers.'
      : 'Remove version details from Server and X-Powered-By headers at the server or reverse proxy.',
  };
}

/* -------------------------------------------------------------------------- */
/* Missing security headers (grouped by host + response kind)                */
/* -------------------------------------------------------------------------- */

function primaryResponseKind(entry: TrafficEntry): 'document' | 'api' | null {
  if (!/^https:\/\//i.test(entry.url)) return null;
  if (entry.status < 200 || entry.status >= 300) return null;
  if (entry.mimeType.trim() === '') return null;

  const mime = entry.mimeType.toLowerCase();
  const type = entry.type.toLowerCase();

  if (type === 'document' || mime.includes('text/html')) return 'document';
  if (
    type === 'fetch' ||
    type === 'xhr' ||
    mime.includes('json') ||
    mime.includes('xml') ||
    mime.includes('graphql')
  ) {
    return 'api';
  }
  return null;
}

function analyzeMissingHeaders(entries: TrafficEntry[]): SecurityFinding[] {
  const groups = new Map<
    string,
    { kind: 'document' | 'api'; host: string; entries: TrafficEntry[] }
  >();

  for (const entry of entries) {
    const kind = primaryResponseKind(entry);
    if (!kind) continue;
    const key = `${entry.host}|${kind}`;
    const group = groups.get(key);
    if (group) group.entries.push(entry);
    else groups.set(key, { kind, host: entry.host, entries: [entry] });
  }

  const findings: SecurityFinding[] = [];

  for (const group of groups.values()) {
    const missing = SECURITY_HEADERS.filter((header) =>
      group.entries.some((entry) => !hasNonEmptyHeader(entry.responseHeaders, header.name)),
    );
    if (missing.length === 0) continue;

    const representative =
      group.entries.find((entry) =>
        missing.some((header) => !hasNonEmptyHeader(entry.responseHeaders, header.name)),
      ) ?? group.entries[0];

    const severity: Severity = missing.some((header) => header.severity === 'medium')
      ? 'medium'
      : 'low';
    const kindLabel = group.kind === 'document' ? 'document' : 'API';
    const count = group.entries.length;

    findings.push({
      id: makeId(representative, 'missing-security-headers', group.kind),
      entryId: representative.id,
      ruleId: 'missing-security-headers',
      title: `Missing security headers on ${group.host}`,
      severity,
      category: 'Security headers',
      evidence: `${count} HTTPS ${kindLabel} ${count === 1 ? 'response' : 'responses'} checked on ${group.host}\nMissing: ${missing
        .map((header) => header.name)
        .join(', ')}`,
      remediation: missing.some((header) => header.name === 'Strict-Transport-Security')
        ? 'Send HSTS on every HTTPS response and add the other missing headers at the server or proxy.'
        : 'Add the missing security headers to this host’s responses at the server or proxy.',
    });
  }

  return findings;
}

/* -------------------------------------------------------------------------- */
/* Scoring and aggregation                                                    */
/* -------------------------------------------------------------------------- */

function emptyCounts(): SeverityCounts {
  return { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
}

/**
 * Analyze all requests and return unique findings, severity counts, and a
 * weighted 0–100 score. Each unique finding deducts its severity weight.
 */
export function analyzeSecurity(entries: TrafficEntry[]): SecurityAnalysis {
  const collected: SecurityFinding[] = [];

  for (const entry of entries) {
    const secret = analyzeSecrets(entry);
    if (secret) collected.push(secret);

    const cors = analyzeCors(entry);
    if (cors) collected.push(cors);

    const transport = analyzeUnencrypted(entry);
    if (transport) collected.push(transport);

    collected.push(...analyzeCookies(entry));

    const disclosure = analyzeInfoDisclosure(entry);
    if (disclosure) collected.push(disclosure);
  }

  collected.push(...analyzeMissingHeaders(entries));

  // Deduplicate by stable finding id before scoring.
  const unique = new Map<string, SecurityFinding>();
  for (const finding of collected) {
    if (!unique.has(finding.id)) unique.set(finding.id, finding);
  }

  const entryOrder = new Map(entries.map((entry, index) => [entry.id, index]));
  const severityOrder = new Map(SEVERITY_ORDER.map((severity, index) => [severity, index]));
  const findings = Array.from(unique.values()).sort((left, right) => {
    const bySeverity =
      (severityOrder.get(left.severity) ?? 99) - (severityOrder.get(right.severity) ?? 99);
    if (bySeverity !== 0) return bySeverity;
    const byEntry =
      (entryOrder.get(left.entryId) ?? Number.MAX_SAFE_INTEGER) -
      (entryOrder.get(right.entryId) ?? Number.MAX_SAFE_INTEGER);
    if (byEntry !== 0) return byEntry;
    return left.id.localeCompare(right.id);
  });

  const counts = emptyCounts();
  let penalty = 0;
  const affected = new Set<string>();

  for (const finding of findings) {
    counts[finding.severity] += 1;
    penalty += SEVERITY_WEIGHTS[finding.severity];
    affected.add(finding.entryId);
  }

  return {
    findings,
    score: Math.max(0, Math.min(100, Math.round(100 - penalty))),
    counts,
    totalFindings: findings.length,
    affectedRequestCount: affected.size,
  };
}

/** Per-request counts and highest severity, for table indicators and tabs. */
export function summarizeFindingsByEntry(
  findings: readonly SecurityFinding[],
): Map<string, EntryFindingSummary> {
  const summaries = new Map<string, EntryFindingSummary>();
  const order = new Map(SEVERITY_ORDER.map((severity, index) => [severity, index]));

  for (const finding of findings) {
    const current = summaries.get(finding.entryId);
    if (!current) {
      summaries.set(finding.entryId, {
        count: 1,
        highestSeverity: finding.severity,
      });
      continue;
    }

    current.count += 1;
    if (
      (order.get(finding.severity) ?? 99) < (order.get(current.highestSeverity) ?? 99)
    ) {
      current.highestSeverity = finding.severity;
    }
  }

  return summaries;
}

export type { FindingCategory };