import Link from "next/link";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="relative flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_100%_0%,hsl(var(--primary)/0.06),transparent_32%)]" />
      <div className="relative flex flex-col items-center">
        <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-[14px] bg-primary text-white shadow-[0_16px_40px_-8px_hsl(var(--primary)/0.4)]">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
        </div>
        <p className="mb-2 font-mono text-xs font-bold uppercase tracking-[0.14em] text-primary">404</p>
        <h1 className="max-w-[16ch] text-balance text-[28px] font-extrabold tracking-tight text-foreground">
          This page wandered off
        </h1>
        <p className="mt-3 max-w-[38ch] text-pretty text-sm leading-relaxed text-muted-foreground">
          The link you followed doesn&apos;t point to a conversation, order or workspace. Head back to your inbox and try again.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex h-11 items-center gap-2 rounded-[10px] bg-primary px-6 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-primary/90 active:scale-[0.98]"
        >
          Back to inbox
        </Link>
      </div>
    </main>
  );
}
