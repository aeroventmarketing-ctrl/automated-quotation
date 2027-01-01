import { getCurrentUser } from "@/lib/auth";
import { getWorkflowRoles } from "@/lib/workflow-roles";
import { joMonitoringAccess, loadJoMonitoring, loadJoView } from "@/lib/jo-monitoring-data";
import { AutoRefresh } from "@/components/auto-refresh";
import { JoMonitorTable } from "./jo-monitor-table";

export const dynamic = "force-dynamic";

/**
 * Job Order Monitoring — the owner's "Job Order Monitoring.xlsx", live: every
 * job order on every paid order, all departments. Opened from its tile on the
 * Production Dashboard. See `lib/jo-monitoring`.
 */
export default async function JobOrderMonitoringPage() {
  const [viewer, roles] = await Promise.all([getCurrentUser(), getWorkflowRoles()]);
  if (!viewer || !joMonitoringAccess(viewer, roles)) {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">Job Order Monitoring</h1>
        <p className="text-sm text-muted-foreground">Job Order Monitoring is for admins, the Plant Manager and Engineers.</p>
      </div>
    );
  }
  const [rows, view] = await Promise.all([loadJoMonitoring(viewer, roles), loadJoView(viewer.id)]);
  const todayYMD = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return (
    <div className="space-y-4">
      <AutoRefresh seconds={8} watch="orders" />
      <div>
        <h1 className="text-2xl font-bold">Job Order Monitoring</h1>
        <p className="text-sm text-muted-foreground">
          Every job order on every paid order — Fans &amp; Blower, Duct, Accessories and Motor Controller. Status comes from
          the department job order and the order&apos;s quality and delivery steps; Date Checked is when Plant QC passed.
          Remarks are typed here.
        </p>
      </div>
      <JoMonitorTable rows={rows} todayYMD={todayYMD} initialView={view} />
    </div>
  );
}
