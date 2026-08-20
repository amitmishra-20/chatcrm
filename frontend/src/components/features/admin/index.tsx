import Kpi from "@/components/Kpi";
import type { AdminOverview } from "@/types";

type AdminTabProps = {
  adminOverview: AdminOverview | null;
  manageUserId: string;
  setManageUserId: (val: string) => void;
  manageUser: (action: "suspend" | "activate") => void;
};

export default function AdminTab({
  adminOverview,
  manageUserId,
  setManageUserId,
  manageUser,
}: AdminTabProps) {
  return (
    <div className="space-y-5 animate-enter w-full h-full">
      <div>
        <span className="inline-flex items-center gap-[7px] text-[10.5px] font-extrabold tracking-[0.15em] uppercase text-primary border border-primary-border bg-primary-soft rounded-full py-[5px] px-3">Platform control</span>
        <h2 className="mt-1.5 text-[28px] font-extrabold tracking-tight text-foreground text-balance">Admin Sphere</h2>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Kpi title="Customers" value={adminOverview?.customers ?? 0} />
        <Kpi
          title="Businesses"
          value={adminOverview?.businesses ?? 0}
        />
        <Kpi title="Orders" value={adminOverview?.orders ?? 0} />
        <Kpi title="Invoices" value={adminOverview?.invoices ?? 0} />
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          className="w-full border border-border-strong bg-surface rounded-[var(--radius-ctrl)] py-[0.6rem] px-[0.8rem] text-text text-[13.5px] focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] placeholder:text-faint max-w-60"
          placeholder="User numeric ID"
          value={manageUserId}
          onChange={(e) => setManageUserId(e.target.value)}
        />
        <button
          className="border-none rounded-[var(--radius-ctrl)] py-[0.6rem] px-4 text-on-primary bg-primary cursor-pointer font-bold transition-[background-color,box-shadow] hover:bg-primary-hover hover:shadow-md"
          onClick={() => manageUser("suspend")}
        >
          Suspend
        </button>
        <button
          className="border-none rounded-[var(--radius-ctrl)] py-[0.6rem] px-4 text-on-primary bg-primary cursor-pointer font-bold transition-[background-color,box-shadow] hover:bg-primary-hover hover:shadow-md"
          onClick={() => manageUser("activate")}
        >
          Activate
        </button>
      </div>
    </div>
  );
}
