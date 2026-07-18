import Kpi from "./Kpi";

type AdminTabProps = {
  adminOverview: any;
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
    <div className="space-y-4 animate-in fade-in duration-150 w-full h-full">
      <h2 className="text-2xl font-semibold text-[#1A1C29]">Admin Sphere</h2>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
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
