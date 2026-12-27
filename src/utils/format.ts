/** Shared formatting and tone helpers for display components. */

import type { Severity } from '../types/security';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;

  const kilobytes = bytes / 1024;
  if (kilobytes < 1024) {
    return kilobytes >= 100 ? `${kilobytes.toFixed(0)} KB` : `${kilobytes.toFixed(1)} KB`;
  }

  return `${(kilobytes / 1024).toFixed(2)} MB`;
}

/** Request durations are always shown in milliseconds in the table. */
export function formatMs(milliseconds: number): string {
  const safeValue = Number.isFinite(milliseconds) ? Math.max(0, milliseconds) : 0;
  return `${Math.round(safeValue)} ms`;
}

/** The summary switches to seconds so long captures stay easy to read. */
export function formatLoadTime(milliseconds: number): string {
  const safeValue = Number.isFinite(milliseconds) ? Math.max(0, milliseconds) : 0;
  if (safeValue < 1000) return `${Math.round(safeValue)} ms`;
  return `${(safeValue / 1000).toFixed(2)} s`;
}

const RESOURCE_TYPE_LABELS: Record<string, string> = {
  document: 'Document',
  stylesheet: 'Stylesheet',
  script: 'Script',
  fetch: 'Fetch',
  xhr: 'XHR',
  image: 'Image',
  font: 'Font',
  media: 'Media',
  websocket: 'WebSocket',
  manifest: 'Manifest',
  other: 'Other',
};

export function formatResourceType(type: string): string {
  const key = type.toLowerCase();
  if (RESOURCE_TYPE_LABELS[key]) return RESOURCE_TYPE_LABELS[key];
  if (key === '') return 'Other';
  return type.charAt(0).toUpperCase() + type.slice(1);
}

const METHOD_TONES: Record<string, string> = {
  GET: 'border-zinc-700 bg-zinc-800/60 text-zinc-200',
  POST: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
  PUT: 'border-orange-500/25 bg-orange-500/10 text-orange-300',
  PATCH: 'border-yellow-500/20 bg-yellow-500/10 text-yellow-200',
  DELETE: 'border-rose-500/25 bg-rose-500/10 text-rose-300',
  OPTIONS: 'border-sky-500/20 bg-sky-500/10 text-sky-300',
  HEAD: 'border-teal-500/20 bg-teal-500/10 text-teal-300',
};

export function methodTone(method: string): string {
  return METHOD_TONES[method.toUpperCase()] ?? 'border-zinc-700 bg-zinc-800/60 text-zinc-300';
}

/** Subtle, desaturated status colors. No glows. */
export function statusTone(status: number): string {
  if (status >= 500) return 'border-rose-500/25 bg-rose-500/10 text-rose-300';
  if (status >= 400) return 'border-amber-500/25 bg-amber-500/10 text-amber-300';
  if (status >= 300) return 'border-sky-500/25 bg-sky-500/10 text-sky-300';
  if (status >= 200) return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300';
  if (status >= 100) return 'border-zinc-700 bg-zinc-800/60 text-zinc-300';
  return 'border-rose-500/25 bg-rose-500/10 text-rose-300';
}

/** Human-readable label for browsers that expose a zero or missing status. */
export function statusLabel(status: number): string {
  return status > 0 ? String(status) : 'ERR';
}

export function durationBarTone(milliseconds: number): string {
  return milliseconds >= 1000 ? 'bg-accent' : 'bg-zinc-500';
}

const SEVERITY_TONES: Record<Severity, string> = {
  critical: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  high: 'border-orange-500/30 bg-orange-500/10 text-orange-300',
  medium: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
  low: 'border-sky-500/25 bg-sky-500/10 text-sky-300',
  info: 'border-zinc-700 bg-zinc-800/60 text-zinc-300',
};

export function severityTone(severity: Severity): string {
  return SEVERITY_TONES[severity];
}

const SEVERITY_DOT_TONES: Record<Severity, string> = {
  critical: 'bg-rose-400',
  high: 'bg-orange-400',
  medium: 'bg-amber-400',
  low: 'bg-sky-400',
  info: 'bg-zinc-400',
};

export function severityDotTone(severity: Severity): string {
  return SEVERITY_DOT_TONES[severity];
}

export interface ScoreRating {
  label: string;
  tone: string;
}

/** Muted badge colors and a short label for a 0–100 security score. */
export function scoreRating(score: number): ScoreRating {
  if (score >= 90) {
    return {
      label: 'Hardened',
      tone: 'border-emerald-500/25 bg-emerald-500/[0.08] text-emerald-300',
    };
  }
  if (score >= 75) {
    return {
      label: 'Low risk',
      tone: 'border-lime-500/25 bg-lime-500/[0.06] text-lime-200',
    };
  }
  if (score >= 55) {
    return {
      label: 'Elevated',
      tone: 'border-amber-500/25 bg-amber-500/[0.08] text-amber-300',
    };
  }
  if (score >= 35) {
    return {
      label: 'High risk',
      tone: 'border-orange-500/30 bg-orange-500/[0.08] text-orange-300',
    };
  }
  return {
    label: 'Critical risk',
    tone: 'border-rose-500/30 bg-rose-500/[0.08] text-rose-300',
  };
}