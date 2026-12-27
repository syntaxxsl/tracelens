import type { Severity } from '../types/security';

/** Format a byte count as a human-readable string. */
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes) || bytes < 0) {
    return '—';
  }
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exponent);
  return `${value.toFixed(value >= 10 || exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}

/** Format a millisecond duration with an adaptive unit. */
export function formatMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || Number.isNaN(ms)) return '—';
  if (ms < 1) return `${ms.toFixed(2)} ms`;
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

/** Trim a resource type label to a short, readable form. */
export function formatResourceType(type: string | null | undefined): string {
  if (!type) return 'other';
  const normalized = type.toLowerCase();
  if (normalized.includes('javascript')) return 'script';
  if (normalized.includes('css')) return 'style';
  if (normalized.includes('html')) return 'document';
  if (normalized.includes('json')) return 'json';
  if (normalized.includes('image')) return 'image';
  if (normalized.includes('font')) return 'font';
  if (normalized.includes('xml')) return 'xml';
  if (normalized.includes('video')) return 'media';
  if (normalized.includes('audio')) return 'media';
  return normalized.split('/')[0] || 'other';
}

/** Tailwind tone class for a duration bar segment. */
export function durationBarTone(ms: number): string {
  if (ms >= 1000) return 'bg-accent';
  if (ms >= 300) return 'bg-[#d4a24c]';
  return 'bg-zinc-500';
}

/** Tailwind tone class for a severity dot. */
export function severityDotTone(severity: Severity): string {
  switch (severity) {
    case 'critical':
      return 'bg-red-400';
    case 'high':
      return 'bg-orange-400';
    case 'medium':
      return 'bg-amber-400';
    case 'low':
      return 'bg-sky-400';
    case 'info':
    default:
      return 'bg-zinc-500';
  }
}
