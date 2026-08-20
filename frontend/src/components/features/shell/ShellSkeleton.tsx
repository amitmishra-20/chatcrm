import React from "react";

function ShellSkeleton() {
  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-full flex-col gap-3.5 p-3 lg:p-4 min-h-dvh bg-background"
    >
      <div className="min-[822px]:hidden h-14 rounded-[14px] border border-border bg-card p-3 flex items-center justify-between">
        <div className="skeleton h-8 w-32 rounded-[10px]" />
        <div className="skeleton h-8 w-24 rounded-[10px]" />
      </div>

      <div className="flex w-full flex-1 min-h-0 gap-4">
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
            {[0, 1, 2].map((g) => (
              <div key={g} className="space-y-1.5">
                <div className="skeleton h-2.5 w-12 rounded" />
                {[0, 1, 2].map((i) => (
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

        <section className="flex-1 min-w-0 rounded-[14px] border border-border bg-background p-4 md:p-6 shadow-sm">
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-36 rounded-[14px]" />
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
            <div className="skeleton h-80 rounded-[14px] xl:col-span-2" />
            <div className="skeleton h-80 rounded-[14px]" />
          </div>
        </section>
      </div>
    </main>
  );
}

export default React.memo(ShellSkeleton);
