import type { TrafficEntry } from '../types/har';
import type {
  SecurityAnalysis,
  SecurityFinding,
  SecuritySeverity,
} from '../types/security';

export const SEVERITY_LABELS: Record<SecuritySeverity, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  info: 'Info',
};

export const SEVERITY_ORDER: SecuritySeverity[] = [
  'critical',
  'high',
  'medium',
  'low',
  'info',
];

interface RuleContext {
  entry: TrafficEntry;
  findings: SecurityFinding[];
}

type Rule = (context: RuleContext) => void;

const SECRET_PATTERNS: Array<{ name: string; pattern: RegExp }> = [
  { name: 'AWS access key', pattern: /AKIA[0-9A-Z]{16}/ },
  { name: 'GitHub token', pattern: /ghp_[A-Za-z0-9]{36}/ },
  { name: 'Stripe secret key', pattern: /sk_live_[A-Za-z0-9]{24,}/ },
  { name: 'JWT', pattern: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  { name: 'Private key', pattern: /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/ },
  { name: 'Generic API key', pattern: /(api[_-]?key|secret|token)\s*[:=]\s*['"]?[A-Za-z0-9_\-]{16,}/i },
];

function maskSecret(value: string): string {
  if (value.length <= 8) return '••••';
  return `${value.slice(0, 4)}••••${value.slice(-2)}`;
}

function addFinding(
  findings: SecurityFinding[],
  partial: Omit<SecurityFinding, 'id' | 'status'>,
): void {
  findings.push({
    ...partial,
    id: `finding-${findings.length + 1}`,
    status: 'open',
  });
}

const rules: Rule[] = [
  ({ entry, findings }) => {
    // Credentials in URL query string.
    if (entry.search) {
      const params = new URLSearchParams(entry.search);
      for (const [key, value] of params.entries()) {
        if (/token|secret|key|password|auth|session/i.test(key)) {
          addFinding(findings, {
            entryId: entry.id,
            severity: 'high',
            category: 'Credentials in URL',
            title: `Credential exposed in query string (${key})`,
            evidence: `${entry.method} ${entry.path}?${key}=${maskSecret(value)}`,
            remediation:
              'Move credentials out of the URL. Use headers (Authorization) or request body, and avoid logging URLs.',
          });
        }
      }
    }
  },
  ({ entry, findings }) => {
    // Sensitive headers on the request or response.
    const sensitiveHeaders = ['authorization', 'cookie', 'set-cookie', 'x-api-key'];
    for (const header of sensitiveHeaders) {
      const value = entry.requestHeaders[header] ?? entry.responseHeaders[header];
      if (!value) continue;
      if (header === 'authorization' && /^Bearer\s/i.test(value)) {
        const token = value.replace(/^Bearer\s+/i, '');
        if (token.length > 20) {
          addFinding(findings, {
            entryId: entry.id,
            severity: 'medium',
            category: 'Authentication',
            title: 'Bearer token in request',
            evidence: `Authorization: Bearer ${maskSecret(token)}`,
            remediation:
              'Ensure tokens are short-lived and scoped. Avoid replaying them outside the intended origin.',
          });
        }
      }
      if (header === 'cookie' || header === 'set-cookie') {
        addFinding(findings, {
          entryId: entry.id,
          severity: 'medium',
          category: 'Session',
          title: `${header} header present`,
          evidence: `${header}: ${maskSecret(value)}`,
          remediation:
            'Mark cookies HttpOnly, Secure and SameSite. Avoid exposing session identifiers in client-side code.',
        });
      }
    }
  },
  ({ entry, findings }) => {
    // Secret patterns in request/response bodies and headers.
    const candidates: string[] = [];
    if (entry.requestBody && (entry.requestBody.kind === 'json' || entry.requestBody.kind === 'text')) {
      candidates.push(entry.requestBody.raw);
    }
    if (entry.responseBody && (entry.responseBody.kind === 'json' || entry.responseBody.kind === 'text')) {
      candidates.push(entry.responseBody.raw);
    }
    for (const candidate of candidates) {
      for (const { name, pattern } of SECRET_PATTERNS) {
        const match = candidate.match(pattern);
        if (match) {
          addFinding(findings, {
            entryId: entry.id,
            severity: 'critical',
            category: 'Secrets',
            title: `${name} detected in traffic`,
            evidence: maskSecret(match[0]),
            remediation:
              'Remove the secret from the payload and rotate it. Store secrets server-side and inject them at runtime.',
          });
          break;
        }
      }
    }
  },
  ({ entry, findings }) => {
    // Missing security headers on responses.
    const responseHeaders = entry.responseHeaders;
    const missing: string[] = [];
    if (!responseHeaders['strict-transport-security'] && !responseHeaders['Strict-Transport-Security']) {
      missing.push('Strict-Transport-Security');
    }
    if (!responseHeaders['x-content-type-options'] && !responseHeaders['X-Content-Type-Options']) {
      missing.push('X-Content-Type-Options');
    }
    if (!responseHeaders['x-frame-options'] && !responseHeaders['X-Frame-Options']) {
      missing.push('X-Frame-Options');
    }
    if (missing.length > 0 && entry.status >= 200 && entry.status < 400) {
      addFinding(findings, {
        entryId: entry.id,
        severity: 'low',
        category: 'Headers',
        title: 'Missing security headers',
        evidence: `Missing: ${missing.join(', ')}`,
        remediation:
          'Add the missing headers (HSTS, X-Content-Type-Options, X-Frame-Options) to harden the response.',
      });
    }
  },
  ({ entry, findings }) => {
    // Insecure transport.
    if (entry.url.startsWith('http://')) {
      addFinding(findings, {
        entryId: entry.id,
        severity: 'medium',
        category: 'Transport',
        title: 'Request sent over HTTP',
        evidence: entry.url.replace(/^http:\/\//, 'http://').slice(0, 80),
        remediation: 'Serve and call this endpoint over HTTPS to protect data in transit.',
      });
    }
  },
  ({ entry, findings }) => {
    // CORS wildcard.
    const acao = entry.responseHeaders['access-control-allow-origin'] ?? entry.responseHeaders['Access-Control-Allow-Origin'];
    if (acao === '*') {
      addFinding(findings, {
        entryId: entry.id,
        severity: 'medium',
        category: 'CORS',
        title: 'CORS allows any origin',
        evidence: 'Access-Control-Allow-Origin: *',
        remediation: 'Restrict the allowed origin to the trusted frontend domain instead of *.',
      });
    }
  },
];

/** Run all rules against a capture and produce a scored analysis. */
export function analyzeSecurity(entries: TrafficEntry[]): SecurityAnalysis {
  const findings: SecurityFinding[] = [];
  for (const entry of entries) {
    const context: RuleContext = { entry, findings };
    for (const rule of rules) rule(context);
  }

  const counts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const finding of findings) counts[finding.severity] += 1;

  const penalty =
    counts.critical * 25 + counts.high * 15 + counts.medium * 8 + counts.low * 3 + counts.info * 1;
  const score = Math.max(0, 100 - penalty);

  return { findings, score, counts };
}
