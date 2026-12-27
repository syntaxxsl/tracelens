import { Braces, Lock, ShieldCheck, type LucideIcon } from 'lucide-react';
import { Brand } from './Brand';
import { Dropzone } from './Dropzone';

interface LandingProps {
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  isLoading: boolean;
  error: string | null;
  onDismissError: () => void;
}

const FEATURES: ReadonlyArray<{ icon: LucideIcon; label: string }> = [
  { icon: Lock, label: 'Files stay in this tab' },
  { icon: Braces, label: 'Headers, payloads, responses' },
  { icon: ShieldCheck, label: 'Security audit and risk score' },
];

/** First screen: short product pitch plus the file/sample loader. */
export function Landing({
  onFileSelected,
  onLoadSample,
  isLoading,
  error,
  onDismissError,
}: LandingProps) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-canvas text-zinc-100">
      <div className="landing-grid pointer-events-none absolute inset-0 -z-10 opacity-40" aria-hidden="true" />

      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8 sm:py-6">
        <Brand />
        <div className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-[#101012]/90 px-3 py-1.5 text-[11px] font-medium text-zinc-400">
          <ShieldCheck size={13} strokeWidth={1.9} className="text-emerald-300/90" aria-hidden="true" />
          <span className="hidden sm:inline">100% client-side</span>
          <span className="sm:hidden">Local only</span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-5 pb-10 pt-3 sm:px-8 sm:pb-14 sm:pt-6">
        <div className="grid w-full items-center gap-10 lg:grid-cols-[1.04fr_0.96fr] lg:gap-14 xl:gap-20">
          <section aria-labelledby="landing-title">
            <p className="flex items-center gap-2.5 text-[10.5px] font-medium uppercase tracking-[0.2em] text-zinc-500">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              HTTP traffic &amp; security analyzer
            </p>

            <h1
              id="landing-title"
              className="mt-5 text-balance text-[2.55rem] font-semibold leading-[1.03] tracking-[-0.045em] text-zinc-50 sm:text-[3.6rem] xl:text-[4.15rem]"
            >
              See what your app sends.
              <br />
              <span className="text-zinc-500">Without sending it anywhere.</span>
            </h1>

            <p className="mt-6 max-w-xl text-[15px] leading-7 text-zinc-400">
              TraceLens turns a HAR export into a clear, local view of every request. Read
              headers, payloads and responses, or load the built-in capture to explore common
              security mistakes.
            </p>

            <ul className="mt-8 grid gap-3 text-[13px] text-zinc-300 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              {FEATURES.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-2.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-line bg-[#111113] text-zinc-400">
                    <Icon size={13} strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <span className="leading-4">{label}</span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-label="Load traffic" className="min-w-0">
            <div className="rounded-xl border border-line bg-[#0f0f11] p-2.5 sm:p-3">
              <div className="mb-2.5 flex items-center justify-between px-1.5 pt-1">
                <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-zinc-500">
                  Start a session
                </span>
                <span className="font-mono text-[10px] text-zinc-600">HAR 1.2</span>
              </div>

              <div className="rounded-lg border border-line-subtle bg-[#0b0b0d] p-2.5 sm:p-3">
                <Dropzone
                  onFileSelected={onFileSelected}
                  onLoadSample={onLoadSample}
                  isLoading={isLoading}
                  error={error}
                  onDismissError={onDismissError}
                />
              </div>
            </div>

            <p className="mt-3 px-1 text-center text-[11px] leading-5 text-zinc-600">
              Works with exports from Chrome DevTools, Firefox, Safari and proxy tools.
            </p>
          </section>
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-5 pb-6 text-[10.5px] text-zinc-600 sm:flex-row sm:px-8 sm:pb-7">
        <span>No server. No accounts. No telemetry.</span>
        <span className="font-mono">TraceLens · Phase 2</span>
      </footer>
    </div>
  );
}
