"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { postMissingMrfRelease } from "../../orders/actions";
import type { AuditRow } from "@/lib/mrf-release-audit";

const n = (x: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format(x);
const keyOf = (r: AuditRow) => `${r.mrfId}|${r.sku}`;

export function ReleaseAuditTable({ rows }: { rows: AuditRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  async function fix(r: AuditRow): Promise<string> {
    try {
      const res = await postMissingMrfRelease(r.quotationId, r.mrfId, r.sku);
      if (!res.ok) return res.error;
      const parts = [
        res.deducted ? `${n(res.deducted)} ${r.unit} deducted` : "",
        res.left ? `${n(res.left)} ${r.unit} still to post — not in stock` : "",
        r.overCounted ? "count corrected" : "",
      ].filter(Boolean);
      return parts.length ? `Done — ${parts.join(" · ")}.` : "Nothing to fix.";
    } catch (e) {
      return e instanceof Error ? e.message : "Failed";
    }
  }
  async function one(r: AuditRow) {
    if (!window.confirm(`MRF #${r.formNo} · ${r.itemName}: ${r.missing ? `deduct ${n(r.missing)} ${r.unit} from stock` : "correct the count"}?`)) return;
    setBusy(keyOf(r));
    const note = await fix(r);
    setNotes((s) => ({ ...s, [keyOf(r)]: note }));
    setBusy(null);
    router.refresh();
  }
  async function all() {
    if (!window.confirm(`Fix all ${rows.length} rows? Each missing deduction is posted from stock (only what is in stock).`)) return;
    setBusy("all");
    for (const r of rows) {
      const note = await fix(r);
      setNotes((s) => ({ ...s, [keyOf(r)]: note }));
    }
    setBusy(null);
    router.refresh();
  }

  if (rows.length === 0) {
    return <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Every release has been taken out of stock — nothing to fix.</CardContent></Card>;
  }
  return (
    <Card>
      <CardContent className="space-y-3 pt-6">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">{rows.length} item{rows.length === 1 ? "" : "s"} to check</span>
          <Button size="sm" disabled={busy != null} onClick={all}>{busy === "all" ? "Fixing…" : `Fix all (${rows.length})`}</Button>
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[860px] text-sm">
            <TableHeader>
              <TableRow>
                <TableHead>MRF · order</TableHead>
                <TableHead>Item</TableHead>
                <TableHead className="text-right">Released</TableHead>
                <TableHead className="text-right">Taken from stock</TableHead>
                <TableHead className="text-right">Missing</TableHead>
                <TableHead className="text-right">On hand now</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={keyOf(r)} className="align-top">
                  <TableCell className="whitespace-nowrap">
                    <Link href={`/orders/${r.quotationId}`} className="font-medium hover:underline">MRF #{r.formNo}</Link>
                    <div className="text-xs text-muted-foreground">{r.quoteNumber} · {r.deptLabel}</div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{r.itemName}</div>
                    <div className="text-xs text-muted-foreground">SKU {r.sku}{r.overCounted ? ` · ${r.overCounted} line${r.overCounted === 1 ? "" : "s"} counted twice` : ""}</div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{n(r.released)} {r.unit}</TableCell>
                  <TableCell className="text-right tabular-nums">{n(r.deducted)} {r.unit}</TableCell>
                  <TableCell className={`text-right font-semibold tabular-nums ${r.missing ? "text-destructive" : ""}`}>{r.missing ? `${n(r.missing)} ${r.unit}` : "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{n(r.onHand)} {r.unit}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy != null} onClick={() => one(r)}>
                      {busy === keyOf(r) ? "…" : "Fix"}
                    </Button>
                    {notes[keyOf(r)] && <div className="mt-1 max-w-[16rem] text-xs text-muted-foreground">{notes[keyOf(r)]}</div>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
