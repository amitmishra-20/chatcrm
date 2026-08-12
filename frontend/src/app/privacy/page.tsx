import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How ChatCRM collects, uses and protects your data.",
};

const sections = [
  {
    title: "Data we collect",
    body: "ChatCRM stores the business and customer data you add to your workspace: contact details, quotations, orders, invoices and chat history exchanged through the platform. We do not collect information beyond what is needed to operate the service.",
  },
  {
    title: "How we use it",
    body: "Your data is used to power your dashboard, sync conversations and WhatsApp messages, produce quotations and invoices, and keep your orders and inventory accurate. We do not sell your data.",
  },
  {
    title: "Message handling",
    body: "Chats linked to your workspace are processed to match conversations with customers, products and orders. Message content is treated as confidential and is only shown to users with access to your workspace.",
  },
  {
    title: "Retention",
    body: "We keep your data for as long as your account is active, so your records and conversation history remain available. You can export or delete your workspace data at any time by contacting support.",
  },
  {
    title: "Contact",
    body: "Questions about this policy can be sent to privacy@chatcrm.example.",
  },
];

export default function PrivacyPage() {
  return (
    <main id="main-content" className="min-h-screen bg-background font-sans">
      <div className="mx-auto w-full max-w-2xl px-6 py-16">
        <Link href="/" className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-primary hover:text-primary/80">
          ChatCRM
        </Link>
        <h1 className="mt-4 text-balance text-[28px] font-extrabold tracking-tight text-foreground">
          Privacy Policy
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
