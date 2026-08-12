import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms governing your use of ChatCRM.",
};

const sections = [
  {
    title: "Acceptance",
    body: "By signing into ChatCRM you agree to these terms. If you are using ChatCRM on behalf of a business, you confirm you are authorised to bind that business to these terms.",
  },
  {
    title: "Your workspace",
    body: "You are responsible for the accounts, data and conversations within your workspace and for keeping your login credentials secure. Notify us promptly if you believe your workspace has been compromised.",
  },
  {
    title: "Acceptable use",
    body: "You agree not to misuse the platform, attempt to access data outside your workspace, disrupt the service, or use it for unlawful purposes. Sending unsolicited bulk messages to customers is prohibited.",
  },
  {
    title: "Service availability",
    body: "We aim to keep ChatCRM available and reliable, but we do not guarantee uninterrupted access. We may update, change or retire features as the platform evolves, with reasonable notice where practical.",
  },
  {
    title: "Liability",
    body: "ChatCRM is provided on an as-is basis. To the maximum extent permitted by law, we are not liable for indirect, incidental or consequential losses arising from your use of the service.",
  },
  {
    title: "Contact",
    body: "Questions about these terms can be sent to legal@chatcrm.example.",
  },
];

export default function TermsPage() {
  return (
    <main id="main-content" className="min-h-screen bg-background font-sans">
      <div className="mx-auto w-full max-w-2xl px-6 py-16">
        <Link href="/" className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-primary hover:text-primary/80">
          ChatCRM
        </Link>
        <h1 className="mt-4 text-balance text-[28px] font-extrabold tracking-tight text-foreground">
          Terms of Service
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: August 2026</p>
        <div className="mt-10 flex flex-col gap-8">
          {sections.map((s) => (
            <section key={s.title}>
              <h2 className="text-[19px] font-bold tracking-tight text-foreground">{s.title}</h2>
              <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">{s.body}</p>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
