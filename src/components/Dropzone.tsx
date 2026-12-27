import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent as ReactDragEvent,
  type KeyboardEvent,
} from 'react';
import { AlertTriangle, ArrowRight, FlaskConical, Loader2, Lock, Upload, X } from 'lucide-react';

interface DropzoneProps {
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  isLoading: boolean;
  error: string | null;
  onDismissError: () => void;
}

/**
 * Local file drop area and demo loader.
 * The file never leaves the browser: the parent reads it with `file.text()`
 * and passes the contents straight into the parser.
 */
export function Dropzone({
  onFileSelected,
  onLoadSample,
  isLoading,
  error,
  onDismissError,
}: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [isDragging, setIsDragging] = useState(false);

  // Stop the browser from navigating away when a file is dropped just outside
  // the drop area. The local drop handler still receives its event first.
  useEffect(() => {
    const preventDefault = (event: globalThis.DragEvent) => event.preventDefault();
    const resetDrag = (event: globalThis.DragEvent) => {
      event.preventDefault();
      dragDepth.current = 0;
      setIsDragging(false);
    };

    window.addEventListener('dragover', preventDefault);
    window.addEventListener('drop', resetDrag);
    return () => {
      window.removeEventListener('dragover', preventDefault);
      window.removeEventListener('drop', resetDrag);
    };
  }, []);

  const openPicker = () => {
    if (isLoading) return;
    inputRef.current?.click();
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    // Reset the value so choosing the same file again still fires onChange.
    event.currentTarget.value = '';
    if (file) onFileSelected(file);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openPicker();
    }
  };

  const handleDragEnter = (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepth.current += 1;
    if (!isLoading) setIsDragging(true);
  };

  const handleDragOver = (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setIsDragging(false);
  };

  const handleDrop = (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepth.current = 0;
    setIsDragging(false);
    if (isLoading) return;

    const file = event.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept=".har,.json,application/json"
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleInputChange}
      />

      <div
        role="button"
        tabIndex={0}
        aria-label="Upload a HAR file. Drop a file here or press Enter to browse."
        aria-disabled={isLoading}
        onClick={openPicker}
        onKeyDown={handleKeyDown}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`group relative flex min-h-[246px] cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-6 py-10 text-center outline-none transition-colors duration-150 focus-visible:border-accent ${
          isDragging
            ? 'border-accent bg-[#17130f]'
            : 'border-zinc-700 bg-[#0d0d0f] hover:border-zinc-500 hover:bg-[#101012]'
        } ${isLoading ? 'cursor-wait' : ''}`}
      >
        <span
          className={`mb-5 grid h-11 w-11 place-items-center rounded-lg border transition-colors ${
            isDragging
              ? 'border-accent/50 bg-accent/10 text-accent'
              : 'border-zinc-700/80 bg-zinc-900 text-zinc-300 group-hover:text-zinc-100'
          }`}
          aria-hidden="true"
        >
          {isLoading ? (
            <Loader2 size={19} strokeWidth={1.8} className="animate-spin" />
          ) : (
            <Upload size={19} strokeWidth={1.8} />
          )}
        </span>

        <p className="text-[15px] font-medium tracking-[-0.01em] text-zinc-100">
          {isLoading
            ? 'Reading your file…'
            : isDragging
              ? 'Drop to inspect this capture'
              : 'Drop your HAR file here'}
        </p>

        <p className="mt-1.5 text-[12.5px] leading-5 text-zinc-500">
          or{' '}
          <span className="font-medium text-zinc-300 underline decoration-zinc-600 underline-offset-4 transition-colors group-hover:decoration-zinc-400">
            browse files
          </span>
          <span className="mx-1.5 text-zinc-700">·</span>
          .har or .json
        </p>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-[10.5px] text-zinc-600">
          <Lock size={11} strokeWidth={1.8} aria-hidden="true" />
          Parsed in this tab. Never uploaded.
        </p>
      </div>

      <div className="flex items-center gap-3 px-1">
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
        <span className="text-[9.5px] font-medium uppercase tracking-[0.18em] text-zinc-600">
          or explore the demo
        </span>
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
      </div>

      <button
        type="button"
        onClick={onLoadSample}
        disabled={isLoading}
        className="group flex w-full items-center gap-3.5 rounded-lg bg-accent px-4 py-3.5 text-left text-[#1b1209] outline-none transition-colors duration-150 hover:bg-accent-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span
          className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-black/10 bg-black/10"
          aria-hidden="true"
        >
          <FlaskConical size={17} strokeWidth={1.9} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-semibold leading-5 tracking-[-0.01em]">
            Load Sample Vulnerable Traffic
          </span>
          <span className="mt-0.5 block text-[11.5px] leading-4 text-[#4a3420]">
            15 requests · secrets, CORS, HTTP login &amp; slow export
          </span>
        </span>
        <ArrowRight
          size={17}
          strokeWidth={1.9}
          className="shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </button>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-500/25 bg-rose-500/[0.07] px-3.5 py-3 text-left"
        >
          <AlertTriangle
            size={15}
            strokeWidth={1.8}
            className="mt-0.5 shrink-0 text-rose-300"
            aria-hidden="true"
          />
          <p className="min-w-0 flex-1 text-[12px] leading-5 text-rose-100">{error}</p>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss error"
            className="-mr-1 -mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded text-rose-300/70 outline-none transition-colors hover:bg-rose-500/10 hover:text-rose-200 focus-visible:outline focus-visible:outline-1 focus-visible:outline-rose-300"
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
