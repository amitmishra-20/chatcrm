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
    <div className="space-y-6 animate-enter w-full h-full">
      <div>
        <span className="eyebrow">Platform control</span>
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
          className="soft-input max-w-60"
          placeholder="User numeric ID"
          value={manageUserId}
          onChange={(e) => setManageUserId(e.target.value)}
        />
        <button
          className="soft-button cursor-pointer"
          onClick={() => manageUser("suspend")}
        >
          Suspend
        </button>
        <button
          className="soft-button cursor-pointer"
          onClick={() => manageUser("activate")}
        >
          Activate
        </button>
      </div>
    </div>
  );
}
