"use client";

import { BUDGET_LINE_LABEL, CASH_BUDGET_LINES, spendBand, type BudgetLineKey } from "@/lib/budget";

/** Each budget line's actual and target this month — shown to finance roles only. */
export type BudgetUsage = Record<string, { actual: number; target: number }>;

const peso = (n: number) => "₱" + Math.round(n).toLocaleString("en-PH");
const BAR = { ok: "bg-emerald-600", amber: "bg-amber-500", red: "bg-red-600", none: "bg-slate-500" } as const;

/**
 * The Budget category picker (lib/budget): what the money is spent on. With
 * `usage` (finance roles), how much of that line this month has used — and where
 * this request would take it. A hint only; it never stops a request.
 */
export function BudgetCategorySelect({
  value,
  onChange,
  usage,
  amount,
  alreadyCounted = 0,
  className = "h-9",
  required = true,
}: {
  value: string;
  onChange: (v: string) => void;
  usage: BudgetUsage | null | undefined;
  /** This request's amount, to show where it would take the line. */
  amount: number;
  /** Of `amount`, what this month's actual already includes (a released request being re-categorised). */
  alreadyCounted?: number;
  className?: string;
  required?: boolean;
}) {
  const u = value && usage ? usage[value] : undefined;
  const after = u ? u.actual + Math.max(0, amount - alreadyCounted) : 0;
  const band = u ? spendBand(after, u.target) : "ok";
  return (
    <div className="space-y-1">
      <select
        aria-label="Budget category"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${className} w-full rounded-md border bg-background px-2 text-sm ${required && !value ? "border-amber-400" : ""}`}
      >
        {!value && <option value="">— Pick what it&apos;s spent on —</option>}
        {CASH_BUDGET_LINES.map((k) => <option key={k} value={k}>{BUDGET_LINE_LABEL[k as BudgetLineKey]}</option>)}
      </select>
      {u && (
        <div className="space-y-0.5" data-testid="budget-usage">
          <div className="relative h-1.5 w-full rounded-full bg-muted">
            <div className={`h-1.5 rounded-full ${BAR[band]}`} style={{ width: `${Math.min(100, u.target > 0 ? (after / u.target) * 100 : after > 0 ? 100 : 0)}%` }} />
          </div>
          <div className={`text-[11px] ${band === "red" ? "text-red-600" : band === "amber" ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground"}`}>
            Used this month {peso(u.actual)} of {peso(u.target)}
            {amount > alreadyCounted ? ` · with this request ${peso(after)}${u.target > 0 ? ` (${Math.round((after / u.target) * 100)}%)` : ""}` : ""}
            {band === "red" ? " — over the budget (a warning only)" : ""}
          </div>
        </div>
      )}
    </div>
  );
}
