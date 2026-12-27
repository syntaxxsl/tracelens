import type { ParsedTraffic, TrafficEntry } from '../types/har';
import type { SecurityAnalysis, SecurityFinding } from '../types/security';
import { formatBytes, formatLoadTime, formatMs } from './format';
import { SEVERITY_LABELS, SEVERITY_ORDER } from './securityAnalyzer';

export interface ReportInput {
  traffic: ParsedTraffic;
  security: SecurityAnalysis;
  fileName: string;
}

function safeFileName(fileName: string, extension: string): string {
  const base = fileName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]+/g, '-');
  return `${base || 'tracelens-report'}${extension}`;
}

function downloadText(fileName: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function entryFor(traffic: ParsedTraffic, entryId: string): TrafficEntry | undefined {
  return traffic.entries.find((entry) => entry.id === entryId);
}

function buildMarkdown(input: ReportInput): string {
  const { traffic, security, fileName } = input;
  const slowest = [...traffic.entries]
    .sort((left, right) => right.durationMs - left.durationMs)
    .slice(0, 5);

  const lines: string[] = [];
  lines.push('# TraceLens security and performance report');
  lines.push('');
  lines.push(`Source file: ${fileName}`);
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push('');
  lines.push('## Capture summary');
  lines.push('');
  lines.push(`- Total requests: ${traffic.summary.totalRequests}`);
  lines.push(`- Failed requests (4xx-5xx): ${traffic.summary.failedRequests}`);
  lines.push(`- Total size: ${formatBytes(traffic.summary.totalSizeBytes)}`);
  lines.push(`- Load time: ${formatLoadTime(traffic.summary.loadTimeMs)}`);
  lines.push(`- Malformed entries skipped: ${traffic.skippedEntries}`);
  lines.push('');
  lines.push('## Security score');
  lines.push('');
  lines.push(`- Score: ${security.score}/100`);
  lines.push(`- Total findings: ${security.totalFindings}`);
  lines.push(`- Affected requests: ${security.affectedRequestCount} of ${traffic.summary.totalRequests}`);
  lines.push(`- Critical: ${security.counts.critical}`);
  lines.push(`- High: ${security.counts.high}`);
  lines.push(`- Medium: ${security.counts.medium}`);
  lines.push(`- Low: ${security.counts.low}`);
  lines.push(`- Info: ${security.counts.info}`);
  lines.push('');
  lines.push('## Findings by severity');
  lines.push('');

  let hasFindings = false;
  for (const severity of SEVERITY_ORDER) {
    const findings = security.findings.filter((finding) => finding.severity === severity);
    if (findings.length === 0) continue;
    hasFindings = true;
    lines.push(`### ${SEVERITY_LABELS[severity]} (${findings.length})`);
    lines.push('');
    for (const finding of findings) {
      const entry = entryFor(traffic, finding.entryId);
      lines.push(`#### ${finding.title}`);
      lines.push('');
      lines.push(`- Rule: ${finding.ruleId}`);
      lines.push(`- Category: ${finding.category}`);
      if (entry) {
        lines.push(`- Endpoint: ${entry.method} ${entry.path} (${entry.host})`);
      }
      lines.push(`- Remediation: ${finding.remediation}`);
      lines.push('');
      lines.push('Evidence:');
      lines.push('');
      lines.push('```');
      lines.push(finding.evidence);
      lines.push('```');
      lines.push('');
    }
  }

  if (!hasFindings) {
    lines.push('No security findings were detected.');
    lines.push('');
  }

  lines.push('## Slowest endpoints');
  lines.push('');
  lines.push('| Method | Path | Host | Duration |');
  lines.push('| --- | --- | --- | --- |');
  for (const entry of slowest) {
    lines.push(`| ${entry.method} | ${entry.path} | ${entry.host} | ${formatMs(entry.durationMs)} |`);
  }
  lines.push('');

  return lines.join('\n');
}

function buildJson(input: ReportInput): string {
  const { traffic, security } = input;
  const slowest = [...traffic.entries]
    .sort((left, right) => right.durationMs - left.durationMs)
    .slice(0, 5)
    .map((entry) => ({
      method: entry.method,
      path: entry.path,
      host: entry.host,
      durationMs: entry.durationMs,
    }));

  const findings: Array<SecurityFinding & { endpoint: { method: string; path: string; host: string } | null }> =
    security.findings.map((finding) => {
      const entry = entryFor(traffic, finding.entryId);
      return {
        ...finding,
        endpoint: entry
          ? { method: entry.method, path: entry.path, host: entry.host }
          : null,
      };
    });

  return JSON.stringify(
    {
      sourceFile: input.fileName,
      generatedAt: new Date().toISOString(),
      summary: {
        totalRequests: traffic.summary.totalRequests,
        failedRequests: traffic.summary.failedRequests,
        totalSizeBytes: traffic.summary.totalSizeBytes,
        loadTimeMs: traffic.summary.loadTimeMs,
        skippedEntries: traffic.skippedEntries,
      },
      security: {
        score: security.score,
        totalFindings: security.totalFindings,
        affectedRequestCount: security.affectedRequestCount,
        counts: security.counts,
        findings,
      },
      slowestEndpoints: slowest,
    },
    null,
    2,
  );
}

export function exportMarkdownReport(input: ReportInput): void {
  downloadText(safeFileName(input.fileName, '.md'), buildMarkdown(input), 'text/markdown;charset=utf-8');
}

export function exportJsonReport(input: ReportInput): void {
  downloadText(safeFileName(input.fileName, '.json'), buildJson(input), 'application/json;charset=utf-8');
}