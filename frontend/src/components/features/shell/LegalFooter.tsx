import Link from "next/link";

export function LegalFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto flex flex-col items-center justify-center gap-1.5 border-t border-border px-6 py-5 text-xs text-muted-foreground sm:flex-row sm:gap-3">
      <span>&copy; {year} ChatCRM</span>
      <span className="hidden sm:inline text-border">•</span>
      <nav aria-label="Legal" className="flex items-center gap-3">
        <Link href="/privacy" className="transition-colors hover:text-primary">
          Privacy Policy
        </Link>
        <Link href="/terms" className="transition-colors hover:text-primary">
          Terms of Service
        </Link>
      </nav>
    </footer>
  );
}
