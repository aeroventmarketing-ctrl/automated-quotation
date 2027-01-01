import ExcelJS from "exceljs";
import { getCurrentUser } from "@/lib/auth";
import { getWorkflowRoles } from "@/lib/workflow-roles";
import { joMonitoringAccess, loadJoMonitoring, loadJoView } from "@/lib/jo-monitoring-data";
import { JO_STATUS_LABEL, arrangeJoRows, coerceJoView, inYearTab, isJoOverdue } from "@/lib/jo-monitoring";

export const dynamic = "force-dynamic";

/** Job Order Monitoring as an .xlsx in the owner's sheet's columns (with the page's filters). */
export async function GET(req: Request) {
  const [viewer, roles] = await Promise.all([getCurrentUser(), getWorkflowRoles()]);
  if (!viewer || !joMonitoringAccess(viewer, roles)) return new Response("Forbidden", { status: 403 });
  const url = new URL(req.url);
  // The page passes what is on screen; without it, the user's saved view.
  const saved = await loadJoView(viewer.id);
  const sp = (k: string) => url.searchParams.get(k);
  const view = coerceJoView({
    sortBy: sp("sort") ?? saved.sortBy, dir: sp("dir") ?? saved.dir, group: sp("group") != null ? sp("group") === "1" : saved.group,
    dept: sp("dept") ?? saved.dept, status: sp("status") ?? saved.status, year: sp("year") ?? saved.year,
  });
  const { dept, status } = view;
  const needle = (url.searchParams.get("q") ?? "").toLowerCase();
  const todayYMD = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const currentYear = Number(todayYMD.slice(0, 4));
  const rows = arrangeJoRows((await loadJoMonitoring(viewer, roles)).filter((r) =>
    inYearTab(r, view.year, currentYear) &&
    (!dept || r.dept === dept) &&
    (!status || (status === "overdue" ? isJoOverdue(r, todayYMD) : r.status === status)) &&
    (!needle || [r.company, r.orderNo, r.joNumber, r.details, r.isolator, r.remark?.text ?? ""].some((s) => s.toLowerCase().includes(needle)))), view);

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Job Orders");
  ws.columns = [
    { header: "Company", width: 30 },
    { header: "Order Number", width: 26 },
    { header: "Job Order Number", width: 20 },
    { header: "Details", width: 48 },
    { header: "Vibration Isolator", width: 30 },
    { header: "J.O. Deadline", width: 16 },
    { header: "Status", width: 16 },
    { header: "Date Checked", width: 16 },
    { header: "Delivery Date", width: 16 },
    { header: "Remarks", width: 36 },
  ];
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  const d = (ymd: string | null) => (ymd ? new Date(`${ymd}T00:00:00Z`) : null);
  let last = "";
  for (const r of rows) {
    // A blank row between orders — the sheet's layout.
    if (view.group && last && last !== r.quotationId) ws.addRow([]);
    last = r.quotationId;
    ws.addRow([
      r.company, r.orderNo, r.joNumber, r.details, r.isolator, d(r.deadline), JO_STATUS_LABEL[r.status],
      d(r.dateChecked), d(r.deliveryDate), [r.remark?.text ?? "", r.deliveryNote].filter(Boolean).join(" · "),
    ]);
  }
  for (const c of [6, 8, 9]) ws.getColumn(c).numFmt = "mmmm d, yyyy";
  ws.eachRow((row) => row.eachCell((cell) => { cell.alignment = { vertical: "top", wrapText: true }; }));
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Job Order Monitoring ${view.year === "all" ? "all years" : view.year || currentYear} ${todayYMD}.xlsx"`,
    },
  });
}
