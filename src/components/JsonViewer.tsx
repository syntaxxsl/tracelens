import { Check, Copy, FileText } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { BodyView } from '../types/har';

interface JsonViewerProps {
  body: BodyView | null;
  emptyTitle?: string;
  emptyHint?: string;
}

const TOKEN_PATTERN =
  /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*")(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;

const TOKEN_CLASS = {
  key: 'text-zinc-100',
  string: 'text-[#e3c59a]',
  number: 'text-[#f0a35e]',
  boolean: 'text-[#b9c7a5]',
  null: 'text-zinc-500',
  punctuation: 'text-zinc-600',
} as const;

/** Tokenize pretty-printed JSON into small spans with a restrained palette. */
function highlightJson(source: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  TOKEN_PATTERN.lastIndex = 0;

  while ((match = TOKEN_PATTERN.exec(source)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(source.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = match[1];
    const colon = match[2];

    if (key !== undefined) {
      const keyEnd = colon !== undefined ? token.length - colon.length : token.length;
      nodes.push(
        <span key={`${match.index}-key`} className={TOKEN_CLASS.key}>
          {token.slice(0, keyEnd)}
        </span>,
      );
      if (colon !== undefined) {
        nodes.push(
          <span key={`${match.index}-colon`} className={TOKEN_CLASS.punctuation}>
            {token.slice(keyEnd)}
          </span>,
        );
      }
    } else if (token === 'null') {
      nodes.push(
        <span key={`${match.index}-null`} className={TOKEN_CLASS.null}>
          {token}
        </span>,
      );
    } else if (token === 'true' || token === 'false') {
      nodes.push(
        <span key={`${match.index}-boolean`} className={TOKEN_CLASS.boolean}>
          {token}
        </span>,
      );
    } else {
      nodes.push(
        <span key={`${match.index}-number`} className={TOKEN_CLASS.number}>
          {token}
        </span>,
      );
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < source.length) nodes.push(source.slice(lastIndex));
  return nodes;
}

interface EmptyBodyProps {
  title: string;
  hint: string;
}

function EmptyBody({ title, hint }: EmptyBodyProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-line bg-[#0d0d0f] px-5 py-9 text-center">
      <FileText size={18} strokeWidth={1.6} className="text-zinc-600" aria-hidden="true" />
      <p className="mt-3 text-xs font-medium text-zinc-300">{title}</p>
      <p className="mt-1 max-w-xs text-[11px] leading-5 text-zinc-500">{hint}</p>
    </div>
  );
}

/**
 * Formats JSON payloads with syntax colors, plain text as raw monospace, and
 * shows a clear empty/binary state when there is no text to display.
 */
export function JsonViewer({ body, emptyTitle, emptyHint }: JsonViewerProps) {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    },
    [],
  );

  const raw = body && (body.kind === 'json' || body.kind === 'text') ? body.raw : '';
  const tokens = useMemo(() => {
    if (!body || body.kind !== 'json') return null;
    const formatted = JSON.stringify(body.value, null, 2) ?? body.raw;
    return highlightJson(formatted);
  }, [body]);

  const copyBody = async () => {
    if (!raw) return;

    try {
      await navigator.clipboard.writeText(raw);
      setCopied(true);
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard access can be blocked by browser permissions. Leave the button quiet.
    }
  };

  if (!body || body.kind === 'empty') {
    return (
      <EmptyBody
        title={emptyTitle ?? 'No captured body'}
        hint={
          emptyHint ??
          'This request did not include a body in the HAR file. Cached files and 204 responses often omit it.'
        }
      />
    );
  }

  if (body.kind === 'binary') {
    return (
      <EmptyBody
        title="Binary response"
        hint="This body is not text, so it cannot be shown in the inspector."
      />
    );
  }

  const isJson = body.kind === 'json';

  return (
    <div className="overflow-hidden rounded-md border border-line bg-[#0b0b0d]">
      <div className="flex items-center justify-between gap-3 border-b border-line bg-[#0e0e10] px-3 py-1.5">
        <span className="font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-zinc-500">
          {isJson ? 'JSON' : 'Raw text'}
        </span>
        <button
          type="button"
          onClick={() => void copyBody()}
          aria-label={copied ? 'Body copied' : 'Copy body'}
          className="inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[10.5px] font-medium text-zinc-400 outline-none transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent"
        >
          {copied ? (
            <Check size={12} strokeWidth={2} className="text-emerald-300" aria-hidden="true" />
          ) : (
            <Copy size={12} strokeWidth={1.8} aria-hidden="true" />
          )}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <pre
        className={`overflow-x-auto p-3.5 font-mono text-[11.5px] leading-[1.7] ${
          isJson ? 'text-zinc-500' : 'text-zinc-200'
        }`}
      >
        <code className="block min-w-max">{isJson ? (tokens ?? body.raw) : raw}</code>
      </pre>
    </div>
  );
}
