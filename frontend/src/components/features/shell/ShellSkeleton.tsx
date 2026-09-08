import React from "react";
import { pathToTab } from "@/lib/helpers";
import type { MainTab } from "@/types";

const SIDEBAR_GROUPS = [
  { group: "Core", tabs: ["overview", "chat"] as MainTab[] },
  { group: "Sales", tabs: ["products", "quotations", "orders", "invoices"] as MainTab[] },
  { group: "Customers", tabs: ["customers"] as MainTab[] },
  { group: "Account", tabs: ["profile", "notifications"] as MainTab[] },
];

function SidebarSkeleton() {
  return (
    <aside className="hidden min-[822px]:flex flex-col w-[250px] shrink-0 rounded-[14px] border border-border bg-card shadow-sm p-4">
      <div className="mb-6 flex items-center gap-2.5">
        <div className="skeleton h-9 w-9 rounded-[10px]" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-3.5 w-20 rounded" />
          <div className="skeleton h-2.5 w-14 rounded" />
        </div>
      </div>
      <div className="mb-6 skeleton h-8 w-full rounded-[10px]" />
      <div className="space-y-4">
        {SIDEBAR_GROUPS.map((g) => (
          <div key={g.group} className="space-y-1.5">
            <div className="skeleton h-2.5 w-12 rounded" />
            {g.tabs.map((_, i) => (
              <div key={i} className="skeleton h-10 w-full rounded-[10px]" />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-auto pt-4 border-t border-border/70">
        <div className="flex items-center gap-3 p-2">
          <div className="skeleton h-9 w-9 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3 w-24 rounded" />
            <div className="skeleton h-2.5 w-32 rounded" />
          </div>
        </div>
      </div>
    </aside>
  );
}

function HeadingSkeleton() {
  return (
    <div className="mb-6 flex items-start justify-between gap-3">
      <div className="space-y-2.5">
        <div className="skeleton h-3 w-28 rounded" />
        <div className="skeleton h-7 w-56 rounded-[10px]" />
      </div>
      <div className="flex items-center gap-2">
        <div className="skeleton h-10 w-28 rounded-[10px]" />
        <div className="skeleton h-10 w-10 rounded-full" />
      </div>
    </div>
  );
}

function OverviewContent() {
  return (
    <>
      <HeadingSkeleton />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-36 rounded-[14px]" />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="skeleton h-80 rounded-[14px] xl:col-span-2" />
        <div className="skeleton h-80 rounded-[14px]" />
      </div>
    </>
  );
}

function ChatContent() {
  return (
    <div className="flex h-full min-h-0 gap-4">
      <div className="hidden min-[1024px]:flex w-[300px] shrink-0 flex-col rounded-[14px] border border-border bg-background overflow-hidden">
        <div className="p-3.5 skeleton h-11" />
        <div className="px-1 py-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex gap-3 py-[13px] px-3">
              <div className="skeleton h-[42px] w-[42px] rounded-full shrink-0" />
              <div className="flex-1 min-w-0 py-1 flex flex-col gap-2">
                <div className="skeleton h-3.5 w-2/5 rounded" />
                <div className="skeleton h-2.5 w-3/5 rounded" />
              </div>
              <div className="skeleton h-2.5 w-9 mt-1 rounded shrink-0" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex-1 min-w-0 min-h-0 rounded-[14px] border border-border bg-background p-4 md:p-6 flex flex-col">
        <div className="flex items-center gap-3 pb-5 border-b border-border/70">
          <div className="skeleton h-10 w-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5 w-40 rounded" />
            <div className="skeleton h-2.5 w-24 rounded" />
          </div>
        </div>
        <div className="mt-8 flex flex-col gap-6">
          <div className="flex flex-col items-start max-w-[60%] gap-1">
            <div className="skeleton h-3 w-20 rounded" />
            <div className="skeleton h-10 w-56 rounded-[14px_14px_14px_4px]" />
          </div>
          <div className="flex flex-col items-end max-w-[60%] ml-auto gap-1">
            <div className="skeleton h-3 w-16 rounded" />
            <div className="skeleton h-10 w-40 rounded-[14px_14px_4px_14px]" />
          </div>
          <div className="flex flex-col items-start max-w-[60%] gap-1">
            <div className="skeleton h-3 w-24 rounded" />
            <div className="skeleton h-10 w-72 rounded-[14px_14px_14px_4px]" />
          </div>
        </div>
        <div className="mt-auto pt-6">
          <div className="skeleton h-11 w-full rounded-[12px]" />
        </div>
      </div>
    </div>
  );
}

function ListContent() {
  return (
    <>
      <HeadingSkeleton />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-24 rounded-[14px]" />
        ))}
      </div>
      <div className="mt-4 rounded-[14px] border border-border bg-background overflow-hidden">
        <div className="flex items-center gap-2 p-3 border-b border-border/70">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-7 w-16 rounded-full" />
          ))}
          <div className="ml-auto skeleton h-8 w-24 rounded-[10px]" />
        </div>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5 border-b border-border/50 last:border-0">
            <div className="skeleton h-9 w-9 rounded-[10px] shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-3 w-2/5 rounded" />
              <div className="skeleton h-2.5 w-3/5 rounded" />
            </div>
            <div className="skeleton h-6 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </>
  );
}

function NotificationsContent() {
  return (
    <>
      <HeadingSkeleton />
      <div className="flex flex-col gap-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-3.5 rounded-[14px] border border-border bg-background p-4">
            <div className="skeleton h-10 w-10 rounded-[11px] shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-3 w-1/2 rounded" />
              <div className="skeleton h-2.5 w-2/3 rounded" />
            </div>
            <div className="skeleton h-2.5 w-10 rounded shrink-0" />
          </div>
        ))}
      </div>
    </>
  );
}

function ProfileContent() {
  return (
    <>
      <HeadingSkeleton />
      <div className="max-w-[560px] flex flex-col gap-5">
        <div className="flex items-center gap-4 rounded-[14px] border border-border bg-background p-5">
          <div className="skeleton h-16 w-16 rounded-full shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-4 w-40 rounded" />
            <div className="skeleton h-2.5 w-24 rounded" />
          </div>
        </div>
        <div className="rounded-[14px] border border-border bg-background p-5 space-y-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="grid gap-1.5">
              <div className="skeleton h-2.5 w-20 rounded" />
              <div className="skeleton h-10 w-full rounded-[10px]" />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function AdminContent() {
  return (
    <div className="space-y-5">
      <HeadingSkeleton />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-[14px] border border-border bg-background shadow-sm p-5 flex flex-col gap-3">
            <div className="skeleton h-3 w-24 rounded" />
            <div className="skeleton h-7 w-16 rounded-[10px]" />
            <div className="skeleton h-2.5 w-32 rounded" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="skeleton h-72 rounded-[14px]" />
        <div className="skeleton h-72 rounded-[14px]" />
      </div>
    </div>
  );
}

const CONTENT_BY_TAB: Record<MainTab, React.ComponentType> = {
  overview: OverviewContent,
  chat: ChatContent,
  profile: ProfileContent,
  products: ListContent,
  quotations: ListContent,
  orders: ListContent,
  invoices: ListContent,
  notifications: NotificationsContent,
  search: ListContent,
  customers: ListContent,
  admin: AdminContent,
};

function ShellSkeleton({ tab = "chat" }: { tab?: MainTab }) {
  const Content = CONTENT_BY_TAB[tab];

  return (
    <main
      id="main-content"
      aria-busy="true"
      className="mx-auto flex w-full max-w-full flex-col gap-3.5 p-3 lg:p-4 min-h-dvh bg-background"
    >
      <div className="min-[822px]:hidden h-14 rounded-[14px] border border-border bg-card p-3 flex items-center justify-between">
        <div className="skeleton h-8 w-32 rounded-[10px]" />
        <div className="skeleton h-8 w-24 rounded-[10px]" />
      </div>

      <div className="flex w-full flex-1 min-h-0 gap-4">
        <SidebarSkeleton />
        <section className="flex-1 min-w-0 rounded-[14px] border border-border bg-background p-4 md:p-6 flex flex-col min-h-0">
          <Content />
        </section>
      </div>
    </main>
  );
}

export default React.memo(ShellSkeleton);