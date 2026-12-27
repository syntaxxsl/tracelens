import { ScanSearch } from 'lucide-react';

/** TraceLens wordmark used on the landing page and workspace bar. */
export function Brand() {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[7px] border border-zinc-700/80 bg-zinc-900 text-accent">
        <ScanSearch size={17} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <span className="flex flex-col">
        <span className="text-[15px] font-semibold leading-none tracking-[-0.025em] text-zinc-50">
          Trace<span className="text-accent">Lens</span>
        </span>
        <span className="mt-1 hidden text-[9px] font-medium uppercase leading-none tracking-[0.2em] text-zinc-500 sm:block">
          HTTP traffic analyzer
        </span>
      </span>
    </div>
  );
}
