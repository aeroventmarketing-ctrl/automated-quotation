import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { MONTH_STATE_LABEL, type InstallmentChequeRow, type MonthState } from "@/lib/installments";

const peso = (n: number) => "₱" + new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const day = (ymd: string) => new Date(`${ymd}T00:00:00+08:00`).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric" });

const TONE: Partial<Record<MonthState, string>> = {
  overdue: "border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300",
  due: "border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  soon: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  to_issue: "border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-300",
};

/**
 * The installment plans' post-dated cheques (lib/installments), under the PO
 * register. Read-only here — clearing one, moving its date or numbering the run is
 * done on the Installments page, by the Payment Approver or an admin.
 */
export function InstallmentCheques({ rows, totals, horizonDays = 60 }: {
  rows: InstallmentChequeRow[];
  totals: { issued: number; firstPriority: number; issuedCount: number };
  horizonDays?: number;
}) {
  // Plans run up to 60 months: show what needs eyes now and the next two months,
  // and say how many more are further out.
  const limit = new Date(Date.now() + horizonDays * 86_400_000).toISOString().slice(0, 10);
  const near = rows.filter((r) => r.dueYMD <= limit || r.state === "overdue");
  const later = rows.length - near.length;
  return (
    <Card>
      <CardContent className="space-y-2 pt-4 text-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="font-semibold">Installment cheques</div>
          <Link href="/installments" className="text-xs font-medium text-primary hover:underline">Manage in Installments →</Link>
        </div>
        <p className="text-xs text-muted-foreground">
          Post-dated cheques for supplier installment plans. {totals.issuedCount} issued and not yet cleared ({peso(totals.issued)}) —
          included in the cash position below{totals.firstPriority > 0 ? <>, {peso(totals.firstPriority)} of it in First Priority</> : null}.
        </p>
        {near.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nothing due in the next {horizonDays} days.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-1.5 pr-2 font-medium">Cheque date</th>
                  <th className="py-1.5 pr-2 font-medium">Supplier</th>
                  <th className="py-1.5 pr-2 font-medium">Month</th>
                  <th className="py-1.5 pr-2 font-medium">Cheque</th>
                  <th className="py-1.5 pr-2 text-right font-medium">Amount</th>
                  <th className="py-1.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {near.map((r) => (
                  <tr key={`${r.planId}-${r.n}`} className="border-b">
                    <td className="py-1.5 pr-2 whitespace-nowrap">{day(r.dueYMD)}{r.moved && <span className="text-[11px] text-muted-foreground"> · moved</span>}</td>
                    <td className="py-1.5 pr-2">
                      <Link href={`/installments?id=${r.planId}`} className="hover:underline">{r.supplier}</Link>
                      <div className="text-[11px] text-muted-foreground">{r.description}{r.poNumber ? ` · ${r.poNumber}` : ""}</div>
                    </td>
                    <td className="py-1.5 pr-2 text-xs text-muted-foreground">{r.n} of {r.of}</td>
                    <td className="py-1.5 pr-2 text-xs">
                      {r.checkNo ? <><span className="font-mono">#{r.checkNo}</span>{r.bank ? ` · ${r.bank}` : ""}</> : <span className="text-muted-foreground">not written yet</span>}
                      {r.photoPath && <> · <a href={`/api/installment-uploads?path=${encodeURIComponent(r.photoPath)}`} target="_blank" rel="noreferrer" className="text-primary hover:underline">view</a></>}
                    </td>
                    <td className="py-1.5 pr-2 text-right tabular-nums">{peso(r.amount)}</td>
                    <td className="py-1.5">
                      <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${TONE[r.state] ?? "border-border bg-muted text-muted-foreground"}`}>{MONTH_STATE_LABEL[r.state]}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {later > 0 && <p className="text-xs text-muted-foreground">+ {later} more cheque{later === 1 ? "" : "s"} dated after the next {horizonDays} days — see Installments.</p>}
      </CardContent>
    </Card>
  );
}
