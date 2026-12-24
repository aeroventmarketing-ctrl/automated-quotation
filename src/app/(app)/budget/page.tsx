import Link from "next/link";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { AutoRefresh } from "@/components/auto-refresh";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { BUDGET_GROUP_LABEL, BUDGET_LINES, BUDGET_LINE_LABEL, addMonthsYm, ymLabel, type Band, type BudgetRow } from "@/lib/budget";
import { loadBudgetRange, type BudgetItem } from "@/lib/budget-data";
import { budgetPeriod, budgetViewer, manilaToday } from "./budget-access";
import { BudgetDateRange, BudgetEntries, EditTargets, PrintButton } from "./budget-tools";

export const dynamic = "force-dynamic";

/**
 * The monthly budget (lib/budget) — each line of the owner's Version B
 * distribution, target vs actual, for one month. The admin and the Payment
 * Approver keep the targets and the amounts entered by hand; Accounting can look.
 */
const peso = (n: number) => "₱" + Math.round(n).toLocaleString("en-PH");
const peso2 = (n: number) => "₱" + n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (ymd: string) => new Date(`${ymd}T00:00:00+08:00`).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric" });
const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";

const BAR: Record<Band | "setaside" | "surplus", string> = {
  ok: "bg-emerald-600",
  amber: "bg-amber-500",
  red: "bg-red-600",
  none: "bg-slate-500",
  setaside: "bg-slate-500",
  surplus: "bg-teal-600",
};
const PILL: Record<Band, string> = {
  ok: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  red: "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300",
  none: "bg-muted text-foreground",
};
const TILE: Record<"ok" | "amber" | "red" | "plain", string> = {
  ok: "border-emerald-300 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/30",
  amber: "border-amber-300 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/30",
  red: "border-red-300 bg-red-50/60 dark:border-red-900 dark:bg-red-950/30",
  plain: "",
};

function Tile({ label, value, hint, tone }: { label: string; value: string; hint: string; tone: keyof typeof TILE }) {
  return (
    <div className={`rounded-lg border p-3 ${TILE[tone]}`}>
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{hint}</div>
    </div>
  );
}

/** The bar: actual against the longer of actual and target; the black tick is the target. */
function Bar({ row }: { row: BudgetRow }) {
  const scale = Math.max(row.actual, row.target, 1);
  const w = Math.max(0, Math.min(100, (row.actual / scale) * 100));
  const tick = Math.min(100, (row.target / scale) * 100);
  const tone = row.group === "surplus" ? "surplus" : row.group === "setaside" ? "setaside" : row.band;
  return (
    <div className="relative h-3 w-full rounded-full bg-muted print:border" aria-hidden>
      <div className={`h-3 rounded-full ${BAR[tone]}`} style={{ width: `${w}%` }} />
      {row.target > 0 && <div className="absolute -top-1 h-5 w-0.5 bg-foreground" style={{ left: `calc(${tick}% - 1px)` }} />}
    </div>
  );
}

function Items({ items, period }: { items: BudgetItem[]; period: string }) {
  if (items.length === 0) return <div className="px-3 pb-2 text-xs text-muted-foreground">Nothing recorded on this line {period}.</div>;
  return (
    <div className="overflow-x-auto px-3 pb-2">
      <table className="w-full text-xs">
        <tbody>
          {items.map((it, i) => (
            <tr key={i} className="border-t">
              <td className="whitespace-nowrap py-1 pr-2 text-muted-foreground">{day(it.dateYMD)}</td>
              <td className="whitespace-nowrap py-1 pr-2">{it.source}</td>
              <td className="py-1 pr-2">
                {it.href ? <Link href={it.href} className="underline-offset-2 hover:underline">{it.ref}</Link> : it.ref}
                {it.detail && <span className="text-muted-foreground"> · {it.detail}</span>}
                {it.untagged && <span className="ml-1 rounded bg-amber-100 px-1 text-[10px] font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">no budget category</span>}
              </td>
              <td className="whitespace-nowrap py-1 text-right tabular-nums">{peso2(it.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function BudgetPage({ searchParams }: { searchParams?: Promise<{ m?: string; from?: string; to?: string }> }) {
  const who = await budgetViewer();
  if (!who.ok) {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">Budget</h1>
        <p className="text-sm text-muted-foreground">{who.message}</p>
      </div>
    );
  }
  const sp = await searchParams;
  const thisYm = manilaToday().slice(0, 7);
  const period = budgetPeriod(sp);
  const isRange = period.ym === null;
  // The month the arrows step from, entries are entered in and targets are edited from.
  const ym = period.ym ?? period.toYMD.slice(0, 7);
  const thisPeriod = isRange ? "in these dates" : "this month";
  const data = await loadBudgetRange(period.fromYMD, period.toYMD);
  const { month, items, stored } = data;
  const rowsOf = (g: string) => month.rows.filter((r) => r.group === g);
  const reserve = month.rows.find((r) => r.key === "reserve")!;
  const spendBand: keyof typeof TILE = month.spendTarget <= 0 ? "plain" : month.spendActual > month.spendTarget ? "red" : month.spendActual >= month.spendTarget * 0.9 ? "amber" : "ok";
  const surplusRow = month.rows.find((r) => r.key === "surplus")!;
  const total = month.rows.reduce((s, r) => s + (r.key === "surplus" ? 0 : r.target), 0) + surplusRow.target;
  const totalActual = month.rows.reduce((s, r) => s + (r.key === "surplus" ? 0 : r.actual), 0) + surplusRow.actual;
  const isCurrent = !isRange && ym === thisYm;
  const today = manilaToday();
  const soFar = isRange ? period.fromYMD <= today && today <= period.toYMD : isCurrent;

  const lineRow = (r: BudgetRow) => {
    const def = BUDGET_LINES.find((l) => l.key === r.key);
    const mine = items.filter((it) => it.line === r.key);
    return (
      <details key={r.key} className="group border-t">
        <summary className="grid cursor-pointer grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-3 py-2 hover:bg-muted/40 sm:grid-cols-[minmax(0,2.2fr)_7rem_7rem_minmax(0,3fr)_4rem] [&::-webkit-details-marker]:hidden">
          <div className="min-w-0">
            <div className="font-medium">{r.label}</div>
            <div className="text-xs text-muted-foreground">
              {r.basisNote}
              {r.key === "loans" ? " ceiling" : ""} · {def?.source ?? r.source}
              {r.key !== "surplus" && <span className="print:hidden"> · {mine.length} {mine.length === 1 ? "entry" : "entries"}</span>}
            </div>
          </div>
          <div className="hidden text-right tabular-nums sm:block">{peso(r.target)}</div>
          <div className="text-right font-medium tabular-nums">
            {peso(r.actual)}
            <span className="block text-[11px] font-normal text-muted-foreground sm:hidden">of {peso(r.target)}</span>
          </div>
          <div className="col-span-2 sm:col-span-1"><Bar row={r} /></div>
          <div className="hidden text-right sm:block">
            {r.pct !== null && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${PILL[r.band]}`}>{Math.round(r.pct)}%</span>}
          </div>
        </summary>
        {r.key !== "surplus" && <Items items={mine} period={thisPeriod} />}
      </details>
    );
  };

  return (
    <div className="space-y-4">
      <AutoRefresh seconds={30} watch="budget" />
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Budget — {period.label}</h1>
        <p className="text-sm text-muted-foreground">
          Sales {peso(month.sales)} net of VAT{soFar ? " so far" : ""} · a black tick marks each line&apos;s target · click a line to see what&apos;s in it
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile
          label="Spent vs target"
          value={peso(month.spendActual)}
          hint={`of ${peso(month.spendTarget)} spending target${month.spendTarget > 0 ? ` · ${Math.round((month.spendActual / month.spendTarget) * 100)}%` : ""}`}
          tone={spendBand}
        />
        <Tile
          label="Lines over target"
          value={String(month.overLines.length)}
          hint={month.overLines.length ? month.overLines.map((k) => BUDGET_LINE_LABEL[k].split(" ")[0]).join(" · ") : "Every line within its target"}
          tone={month.overLines.length ? "red" : "ok"}
        />
        <Tile
          label="Emergency reserve"
          value={peso(reserve.actual)}
          hint={`of ${peso(reserve.target)} to set aside${reserve.target > 0 ? ` · ${Math.round((reserve.actual / reserve.target) * 100)}%` : ""}`}
          tone={reserve.target > 0 && reserve.actual >= reserve.target ? "ok" : "amber"}
        />
        <Tile
          label="Retained surplus"
          value={peso(month.surplus.actual)}
          hint={`${month.surplus.pctOfSales}% · target ${peso(month.surplus.target)} (${month.surplus.targetPctOfSales}%)`}
          tone={surplusRow.band === "ok" ? "ok" : surplusRow.band === "amber" ? "amber" : "red"}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Button asChild variant="outline" size="sm">
          <Link href={`/budget?m=${addMonthsYm(ym, -1)}`}><ChevronLeft className="mr-1 h-4 w-4" />{ymLabel(addMonthsYm(ym, -1), true).split(" ")[0]}</Link>
        </Button>
        <span className={`rounded-md border px-3 py-1.5 text-sm font-medium ${isRange ? "" : "border-primary/40 bg-primary/5"}`}>{ymLabel(ym)}</span>
        <Button asChild variant="outline" size="sm">
          <Link href={`/budget?m=${addMonthsYm(ym, 1)}`}>{ymLabel(addMonthsYm(ym, 1), true).split(" ")[0]}<ChevronRight className="ml-1 h-4 w-4" /></Link>
        </Button>
        {!isCurrent && (
          <Button asChild variant="ghost" size="sm"><Link href="/budget">This month</Link></Button>
        )}
        <BudgetDateRange key={`${period.fromYMD}-${period.toYMD}`} fromYMD={period.fromYMD} toYMD={period.toYMD} isRange={isRange} />
        {who.canEdit && <EditTargets schedule={stored.schedule} viewYm={ym} />}
        <Button asChild variant="outline" size="sm">
          <a href={`/budget/xlsx?${period.query}`}><Download className="mr-1 h-4 w-4" />Download Excel</a>
        </Button>
        <PrintButton />
        <div className="ml-auto flex flex-wrap gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />under 90%</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />90–100%</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-red-600" />over target</span>
        </div>
      </div>

      {data.untagged.count > 0 && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          {data.untagged.count} cash request{data.untagged.count === 1 ? "" : "s"} released {thisPeriod} ({peso2(data.untagged.amount)}) {data.untagged.count === 1 ? "has" : "have"} no
          budget category, so {data.untagged.count === 1 ? "it is" : "they are"} counted under Other expenses. Give {data.untagged.count === 1 ? "it" : "them"} one with{" "}
          <Link href="/cash-requests" className="font-medium underline">Edit details in Cash Requests</Link>.
        </div>
      )}

      <Card>
        <CardContent className="p-0 text-sm">
          <div className="hidden grid-cols-[minmax(0,2.2fr)_7rem_7rem_minmax(0,3fr)_4rem] gap-x-3 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:grid">
            <div>Line</div><div className="text-right">Target</div><div className="text-right">Actual</div><div>Used</div><div />
          </div>
          {(["variable", "fixed", "setaside"] as const).map((g) => (
            <div key={g}>
              <div className="border-t bg-muted/50 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {BUDGET_GROUP_LABEL[g]}{g === "variable" ? " (% of sales)" : g === "fixed" ? " (₱)" : ""}
              </div>
              {rowsOf(g).map(lineRow)}
            </div>
          ))}
          {lineRow(surplusRow)}
          <div className="grid grid-cols-[1fr_auto] gap-x-3 border-t-2 border-foreground px-3 py-2 font-semibold sm:grid-cols-[minmax(0,2.2fr)_7rem_7rem_minmax(0,3fr)_4rem]">
            <div>Total</div>
            <div className="hidden text-right tabular-nums sm:block">{peso(total)}</div>
            <div className="text-right tabular-nums">{peso(totalActual)}</div>
          </div>
          <p className="border-t px-3 py-2 text-sm text-muted-foreground">{month.sales > 0 || month.spendActual > 0 ? month.explanation : `No sales or spending recorded ${thisPeriod} yet.`}</p>
        </CardContent>
      </Card>

      {isRange ? (
        <p className="text-xs text-muted-foreground print:hidden">
          Fixed lines (payroll, rent, subscriptions, loans) count the share of each month&apos;s days inside these dates; % lines use the sales inside them. Each month uses the targets it had.
          Amounts entered by hand are added on a single month — pick one with the arrows.
        </p>
      ) : (
        <BudgetEntries ym={ym} entries={data.entries} canEdit={who.canEdit} todayYMD={manilaToday()} />
      )}

      <Card>
        <CardContent className="space-y-2 p-4 text-sm text-muted-foreground">
          <div className="font-semibold text-foreground">How the actuals are counted</div>
          <ul className="list-disc space-y-1 pl-5">
            <li><b>Sales</b> — confirmed orders net of VAT on their recognition date, plus completed counter sales — the same rule as the Sales Dashboard.</li>
            <li><b>Purchase orders</b> — net of VAT, on the day their cash is released (as in Expenses Records). Production departments&apos; POs count on Materials; other departments&apos; on Other expenses. A PO paid through an installment plan counts as the plan pays it instead.</li>
            <li><b>Cash requests</b> — on the day the cash is released, on their budget category; once liquidated, at what was actually spent.</li>
            <li><b>Installments</b> — cleared cheques, cash months marked paid and down payments, on the plan&apos;s budget line (Loans by default). Cash months sent through a Cash Request count through that request.</li>
            <li><b>Payroll</b> — the departments&apos; monthly payroll and Contracting orders&apos; manpower payroll dated in the month. <b>Commissions</b> — when paid.</li>
            <li><b>Income tax and the reserve</b> are set aside, not spent — enter what you set aside below. The surplus is what&apos;s left of sales after every line.</li>
          </ul>
          {stored.at && <div className="text-xs">Targets last changed by {stored.updatedByName} · {when(stored.at)}</div>}
          {stored.history.length > 0 && (
            <details className="text-xs">
              <summary className="cursor-pointer">Target changes ({stored.history.length})</summary>
              <ul className="mt-1 space-y-0.5">
                {[...stored.history].reverse().map((h, i) => (
                  <li key={i}>{when(h.at)} · {h.byName} — {h.text}</li>
                ))}
              </ul>
            </details>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
