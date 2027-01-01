import { getCurrentUser } from "@/lib/auth";
import { getWorkflowRoles } from "@/lib/workflow-roles";
import { loadMcSharing, mcSharingAccess } from "@/lib/mc-sharing-data";
import { AutoRefresh } from "@/components/auto-refresh";
import { McSharingTable } from "./mc-sharing-table";

export const dynamic = "force-dynamic";

/**
 * MC Sharing — the owner's "Motor Controller Sharing.xlsx", live: the Motor
 * Controller head's 30% profit share per MC job order. See `lib/mc-sharing`.
 */
export default async function McSharingPage({ searchParams }: { searchParams?: Promise<{ year?: string }> }) {
  const sp = (await searchParams) ?? {};
  const [viewer, roles] = await Promise.all([getCurrentUser(), getWorkflowRoles()]);
  const access = mcSharingAccess(viewer, roles);
  if (!viewer || !access.canView) {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">MC Sharing</h1>
        <p className="text-sm text-muted-foreground">MC Sharing is for admins, the Payment Approver, Accounting and the Motor Controller head.</p>
      </div>
    );
  }
  const rows = await loadMcSharing();
  const todayYMD = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const year = sp.year && (sp.year === "all" || /^\d{4}$/.test(sp.year)) ? sp.year : "";
  return (
    <div className="space-y-4">
      <AutoRefresh seconds={15} watch="orders" />
      <div>
        <h1 className="text-2xl font-bold">MC Sharing</h1>
        <p className="text-sm text-muted-foreground">
          The Motor Controller head&apos;s profit share, per Motor Controller job order. Order Amount = as on the
          quotation: the Motor Controller lines, less the quotation&apos;s discount. Materials = the department&apos;s
          material requests on the order: their purchase orders plus what was issued from stock (inventory cost). Labor =
          ₱1,500 a piece for DOL, ₱2,500 for Y/Δ or Y/YY. Revenue = Order Amount − (Materials + Labor); the share is 30% of
          Revenue. An order with several job orders shows each one&apos;s amount and labor, then an order total with the
          order&apos;s materials and share. Job orders count toward the Total Share once the Motor Controller department marks them Finished.
        </p>
      </div>
      <McSharingTable rows={rows} todayYMD={todayYMD} initialYear={year} canPay={access.canPay} canOverride={access.canOverride} />
    </div>
  );
}
