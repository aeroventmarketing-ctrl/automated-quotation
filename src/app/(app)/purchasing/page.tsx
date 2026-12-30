import { prisma } from "@/lib/db";
import { canReceivePo, purchasingDeptOnly, receiveScope } from "@/lib/purchase-receive-access";
import { DUPLICATE_REVIEW_ROLES } from "@/lib/duplicate-requests";
import { openDuplicates } from "@/lib/duplicate-requests-data";
import { canReceiveEarly, readEarlyReceive } from "@/lib/early-receive";
import { readClientDue } from "@/lib/order-client-due";
import { isRushActive, rushDaysLeft } from "@/lib/rush-order";
import { listStockItemsWithAvailability } from "@/lib/inventory";
import { getStockCosts } from "@/lib/stock-catalogue";
import { AutoRefresh } from "@/components/auto-refresh";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { canViewOrderAmounts, canViewSupplier } from "@/lib/price-visibility";
import { getWorkflowRoles, userHasWorkflowRole, usersWithWorkflowRole, workflowRoleLabel, type WorkflowRoleKey } from "@/lib/workflow-roles";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";
import { purchaseStepsFrom, isPoApproved, effectiveStepRole, isDeptRequisition, PR_STATUS_LABEL, statusBucket, canCancelPurchase, prMainIndex, type PRStatus } from "@/lib/purchasing";
import { readOrderWorkflow, requisitionDeptLabel, REQUISITION_DEPTS } from "@/lib/order-workflow";
import { jobOrderDues, canSetPurchaseDue, type JobOrderDue } from "@/lib/job-order-due";
import { PH_TIME_ZONE } from "@/lib/utils";
import { buildPurchaseChainRow, buildPurchaseTrail, buildReturnViews, buildReconcileView, type MrfRequester } from "@/lib/purchase-chain-row";
import { getVoucherNoByPr } from "@/lib/purchase-voucher";
import { canRaiseReturnAt, hasUnresolvedReturn, coercePurchaseReturns } from "@/lib/purchase-returns";
import { canReconcileAt } from "@/lib/purchase-reconcile";
import { coercePurchaseOrder, poLineFromPRItem, isIssuedFromStockLine, stripToPurchasePrefix, withSpecDetail } from "@/lib/purchase-order";
import { orderBoughtInLines } from "@/lib/department-pnl";
import { poBatchId, poMemberIds } from "@/lib/purchase-batch";
import { getProducts } from "@/lib/product-catalog";
import { REF_PRICE_KEY, matchKey, sameSupplier } from "@/lib/po-catalog";
import { getSuppliers } from "@/lib/suppliers";
import { canWriteCheques, mergePayees } from "@/lib/cheque";
import { getSavedPayees, listCheques } from "@/lib/cheque-data";
import { listReplacements } from "@/lib/po-replacement-data";
import { canDecideReplacement, canRaiseReplacement, canSettleReplacementMoney } from "@/lib/po-replacement";
import { coerceCheckDocs, canAttachCheck, checkAttachableAt, checkReadableAt, checkRemovableAt, hasUnlimitedCheckReads, canApproveCheckDiscrepancy } from "@/lib/voucher-check";
import { coerceCashPayment } from "@/lib/cash-payment";
import { getPaymentTerms } from "@/lib/payment-terms";
import { COMPANY } from "@/lib/config";
import { type ReplenScanRow } from "./replenishment-list";
import { PurchasingWorkspace } from "./purchasing-workspace";
import { BoughtInToRequestPanel } from "./bought-in-to-request";
import { supplierPaymentsFor } from "@/lib/supplier-payments-data";
import type { SupplierPayment } from "@/lib/supplier-payments";
import { boughtInOrdersToRequest, autoRaisedAwaitingCount, type BoughtInToRequest } from "@/lib/bought-in-pending-data";
import { COMPLETED_PAGE, wantsAllCompleted, purchasingOrdersToLoad } from "@/lib/completed-page";
import { type CombinableItem, type BatchCard, type SupplierSuggestion } from "./combined-purchasing";
import { canChangePoDate } from "@/lib/po-date-access";
import { latestPoDateChanges, PO_DATE_ACTION } from "@/lib/po-date";

export const dynamic = "force-dynamic";

const CHAIN_ROLES: WorkflowRoleKey[] = ["payment_approver", "accounting", "logistics", "purchaser", "warehouse", "plant_manager"];
const variantFor = (s: PRStatus): "secondary" | "warning" | "success" | "destructive" =>
  s === "PENDING_APPROVAL" ? "secondary" : s === "REJECTED" ? "destructive" : s === "COMPLETED" ? "success" : "warning";

export default async function PurchasingPage({ searchParams }: { searchParams?: Promise<{ req?: string; completed?: string }> }) {
  const sp = await searchParams;
  const highlightReq = sp?.req;
  const allCompleted = wantsAllCompleted(sp, highlightReq);
  const [viewer, assignments] = await Promise.all([getCurrentUser(), getWorkflowRoles()]);
  const admin = isAdmin(viewer);
  const chainRole = viewer != null && CHAIN_ROLES.some((r) => userHasWorkflowRole(assignments, viewer.id, r));
  const motorHead = viewer != null && userHasWorkflowRole(assignments, viewer.id, "prod_head_motor" as WorkflowRoleKey);
  // The Motor Controller head with no purchasing role of their own sees the tab
  // narrowed to Motor Controller's requests and POs, to receive them
  // (lib/purchase-receive-access).
  const deptOnly = purchasingDeptOnly({ admin, chainRole, motorHead });
  const receiveAccess = receiveScope({ admin, warehouse: viewer != null && userHasWorkflowRole(assignments, viewer.id, "warehouse" as WorkflowRoleKey), motorHead });
  /** May the viewer receive a PO whose requests are these? */
  const mayReceive = (prs: { dept: string | null }[]) => canReceivePo(receiveAccess, prs.map((p) => p.dept));
  const canView = admin || chainRole || deptOnly != null;

  if (!canView) {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">Purchasing</h1>
        <p className="text-sm text-muted-foreground">You don&apos;t have access to purchasing.</p>
      </div>
    );
  }

  // The ROLE on its own, because the cancel rule distinguishes the Purchaser
  // from an admin; `canManagePO` deliberately conflates them.
  const isPurchaser = viewer != null && userHasWorkflowRole(assignments, viewer.id, "purchaser" as WorkflowRoleKey);
  const canManagePO = admin || isPurchaser;
  // PO money amounts show only to money-handling roles (Purchaser, Accounting,
  // Payment Approver) + admins; hidden from Warehouse / Logistics / Plant Manager.
  const showAmounts = canViewOrderAmounts(viewer, assignments);
  const showSupplier = canViewSupplier(viewer, assignments);
  const canAct = (role: WorkflowRoleKey) => admin || (viewer != null && userHasWorkflowRole(assignments, viewer.id, role));
  // Generating a payment voucher from selected requests — Accounting, Payment
  // Approver or an admin.
  const canVoucher = canAct("accounting") || canAct("payment_approver");
  // Today in Philippine time — so "overdue" means the same thing for everyone
  // reading the screen, wherever they are.
  const todayYMD = new Intl.DateTimeFormat("en-CA", { timeZone: PH_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  // Each PO's last date change — a handful of activity entries, read once.
  const poDateChanges = latestPoDateChanges(
    await prisma.activityLog
      .findMany({ where: { action: PO_DATE_ACTION }, select: { actorName: true, createdAt: true, meta: true } })
      .catch(() => []),
  );
  // Attaching the photo of the check issued for a PO — Accounting, the Payment
  // Approver, an admin. Same audience as the voucher itself.
  // Admin or Payment Approver — the pair whose reach outlives the Budgeted
  // window for a check: *"allow admin and payment approver to attach copy of
  // check."*
  const isPaymentApprover = viewer != null && userHasWorkflowRole(assignments, viewer.id, "payment_approver");
  // The ROLE itself, not `canAct` — that reads true for an admin and would make
  // every admin look like Accounting to the check rules.
  const isAccounting = viewer != null && userHasWorkflowRole(assignments, viewer.id, "accounting");
  const checkActor = { admin, paymentApprover: isPaymentApprover, accounting: isAccounting };
  const canAttachCheckHere = canAttachCheck({
    admin,
    workflowRoles: (["accounting", "payment_approver"] as WorkflowRoleKey[]).filter((r) => viewer != null && userHasWorkflowRole(assignments, viewer.id, r)),
  });
  // Possible duplicate requests (lib/duplicate-requests) — the Purchaser, the
  // Payment Approver and the admin only. Cached (the dashboard and the alarm
  // read the same list) and dropped the moment someone confirms.
  const reviewsDuplicates = admin || (viewer != null && DUPLICATE_REVIEW_ROLES.some((r) => userHasWorkflowRole(assignments, viewer.id, r as WorkflowRoleKey)));
  const duplicates = reviewsDuplicates
    ? Object.fromEntries((await openDuplicates().catch(() => [])).map((d) => [d.prId, d.hits]))
    : undefined;
  // Printed cash-voucher number covering each purchase request (if any).
  const voucherNoByPr = await getVoucherNoByPr().catch(() => new Map<string, string>());
  // Who may cancel — the rule is `canCancelPurchase` in `lib/purchasing`, shared
  // with the server action that does the work. Before approval: the requestor,
  // the Purchaser or an admin. Anywhere in the Approved tab: an admin or the
  // Purchaser, PO or no PO, combined or not. From Budgeted on: an admin only.
  const cancelCtxFor = (pr: { status: string; po?: unknown; chainLog?: unknown; kind?: string | null; mrfId?: string | null }) => {
    const status = pr.status as PRStatus;
    return {
      status,
      bucket: statusBucket(status, { isDept: isDeptRequisition(pr), poApproved: isPoApproved(pr.chainLog) }),
    };
  };
  const canCancelPr = (pr: { status: string; createdById: string; po?: unknown; chainLog?: unknown; kind?: string | null; mrfId?: string | null }): boolean =>
    canCancelPurchase(cancelCtxFor(pr), {
      admin,
      purchaser: isPurchaser,
      requestor: viewer != null && pr.createdById === viewer.id,
    });
  // Delete: admin only.
  const canDeleteStatus = (_status: string): boolean => admin;

  const [stockItems, suppliers, paymentTerms, allUsers] = await Promise.all([
    listStockItemsWithAvailability(),
    getSuppliers().catch(() => []),
    getPaymentTerms().catch(() => []),
    prisma.user.findMany({ select: { id: true, name: true } }),
  ]);
  const userName = new Map(allUsers.map((u) => [u.id, u.name] as const));
  // The check writer on PO cards (Approved / Budgeted) — Accounting, Payment Approver, admin.
  const canWriteChequesHere = canWriteCheques({ admin, accounting: isAccounting, paymentApprover: isPaymentApprover });
  const [cheques, savedPayees] = canWriteChequesHere ? await Promise.all([listCheques(), getSavedPayees()]) : [[], []];
  // "Item not available" replacements (lib/po-replacement).
  const replaceActor = { admin, purchaser: isPurchaser, paymentApprover: isPaymentApprover, accounting: isAccounting };
  const replacement = {
    // Supplier names and amounts — only to those the cards show them to.
    cases: showAmounts && showSupplier ? await listReplacements().catch(() => []) : [],
    canRaise: showAmounts && showSupplier && canRaiseReplacement(replaceActor),
    canDecide: canDecideReplacement(replaceActor),
    canSettle: canSettleReplacementMoney(replaceActor),
    viewerId: viewer?.id ?? "",
    admin,
    suppliers: suppliers.map((s) => ({ company: s.company, attention: s.contactPerson, address: s.address, ewt: s.ewt, remarks: s.remarks })),
  };
  const chequePayees = canWriteChequesHere ? mergePayees([...suppliers.map((s) => s.company), ...savedPayees]) : [];
  const namesForRole = (role: WorkflowRoleKey): string[] =>
    usersWithWorkflowRole(assignments, role).map((uid) => userName.get(uid)).filter((n): n is string => !!n);

  let orderGroups: { id: string; title: string; subtitle: string; joDues: JobOrderDue[]; rows: ReturnType<typeof buildPurchaseChainRow>[]; rush: { daysLeft: number | null } | null }[] = [];
  const rushByQuote = new Map<string, number | null>();
  let combinable: CombinableItem[] = [];
  let batches: BatchCard[] = [];
  let suggestions: SupplierSuggestion[] = [];
  let deptRows: ReturnType<typeof buildPurchaseChainRow>[] = [];
  let completedDeptRows: ReturnType<typeof buildPurchaseChainRow>[] = [];
  let completedDeptTotal = 0;
  let finishedOrdersShown = 0;
  let finishedOrdersTotal = 0;
  let tableMissing = false;

  // Which supplier companies give us payment terms — i.e. we pay them later, by
  // check, so a PO to them is expected to carry a photo of that check. The flag
  // lives on the supplier record, deliberately not read out of the PO's free-text
  // payment-terms remark (see the note on `Supplier.terms`).
  const termsCompanies = new Set(suppliers.filter((s) => s.terms).map((s) => s.company.trim().toLowerCase()));
  const givesTerms = (company: string | undefined): boolean => !!company && termsCompanies.has(company.trim().toLowerCase());

  // Product catalogue → supplier lookup, used to suggest same-supplier combines.
  const products = await getProducts().catch(() => []);
  const scanProducts = products.map((p) => ({ id: p.id, sku: p.sku, name: p.name, unit: p.unit }));
  // Carries the supplier ID as well as the name — `Product.suppliers` has held
  // `supplierId` all along (the product form writes it when a supplier is PICKED
  // rather than typed) and nothing ever read it.
  const suppliersByProduct = new Map<string, { id: string; company: string }[]>();
  for (const p of products) {
    suppliersByProduct.set(
      p.name.trim().toLowerCase(),
      p.suppliers.filter((s) => s.company).map((s) => ({ id: s.supplierId ?? "", company: s.company })),
    );
  }
  // One answer to "who carries this line", not two. This used to run its own
  // exact-then-substring lookup, which is a different algorithm from the
  // `matchKey` the PO form itself uses — so a line could be offered a supplier in
  // one place and not the other. It also had no idea about remarks: the owner's
  // rule is that the article decides and the remark is ignored, and `matchKey`
  // now implements exactly that.
  const supplierKeys = [...suppliersByProduct.keys()];
  const suppliersForItem = (itemStr: string): string[] => {
    if (isIssuedFromStockLine(itemStr)) return []; // issued-from-stock record, not purchased
    const desc = poLineFromPRItem(stripToPurchasePrefix(itemStr)).description;
    if (!desc.trim()) return [];
    const key = matchKey(desc, supplierKeys);
    if (!key) return [];
    /**
     * Resolved through the registry, by ID first — so the chip a purchaser
     * presses carries the company as the SUPPLIER LIST spells it, not as the
     * product happens to spell it.
     *
     * That name is not decoration: the combine form takes it as `presetCompany`
     * and looks the supplier up by it to fill in Attention, Address and the EWT
     * default. A stale name in the catalogue found nothing, so the form opened
     * with a company typed in and every other field blank. An unregistered
     * carrier still shows its catalogue name — there is nothing better to show,
     * and the form now says so in as many words.
     */
    return (suppliersByProduct.get(key) ?? []).map(
      (ref) => suppliers.find((s) => sameSupplier(ref, s))?.company ?? ref.company,
    );
  };
  // Catalogue prices: product name → supplier company → unit price. Used to
  // pre-fill PO line prices for the purchaser's reference.
  const catalogPrices: Record<string, Record<string, number>> = {};
  for (const p of products) {
    const m: Record<string, number> = {};
    for (const s of p.suppliers) if (s.price && s.price > 0) m[s.company.toLowerCase()] = s.price;
    if (Object.keys(m).length) catalogPrices[p.name.trim().toLowerCase()] = m;
  }
  // Reference price per item, keyed under REF_PRICE_KEY: the LOWEST supplier
  // price (products' "Lowest price"), else the stock item's unit cost
  // (inventory's "Unit cost"). Autofills a PO line's unit price when the chosen
  // supplier has no saved price of its own.
  // Cached across requests under the stock tag — see `getStockCosts`.
  const stockCosts = await getStockCosts().catch(() => [] as { name: string; sku: string | null; unitCost: unknown }[]);
  const costByName = new Map<string, number>();
  for (const si of stockCosts) {
    const n = si.name.trim().toLowerCase();
    const c = Number(si.unitCost);
    if (c > 0 && !costByName.has(n)) costByName.set(n, c);
  }
  for (const p of products) {
    const key = p.name.trim().toLowerCase();
    const m = catalogPrices[key] ?? {};
    const supplierPrices = Object.values(m).filter((n) => n > 0);
    const ref = supplierPrices.length ? Math.min(...supplierPrices) : costByName.get(key) ?? 0;
    if (ref > 0) {
      m[REF_PRICE_KEY] = ref;
      catalogPrices[key] = m;
    }
  }
  // Inventory-only items (stocked but not in the product catalogue) still offer
  // their unit cost as the reference price.
  for (const [n, c] of costByName) if (!catalogPrices[n]) catalogPrices[n] = { [REF_PRICE_KEY]: c };
  /**
   * Catalogue code → the name these catalogues are keyed by, so a line that
   * recorded its code when it was composed is resolved by that code instead of
   * being matched on text. Both series are here: a line's code may be a stock
   * code or a product code, and `buildSkuIndex` prefers stock where an item is
   * in both.
   */
  const catalogSkuKeys: Record<string, string> = {};
  for (const p of products) {
    const sku = (p.sku ?? "").trim().toUpperCase();
    if (sku && !catalogSkuKeys[sku]) catalogSkuKeys[sku] = p.name.trim().toLowerCase();
  }
  for (const si of stockCosts) {
    const sku = (si.sku ?? "").trim().toUpperCase();
    if (sku && !catalogSkuKeys[sku]) catalogSkuKeys[sku] = si.name.trim().toLowerCase();
  }

  try {
    // Order-linked requests: everything still moving, plus a PAGE of the orders
    // whose purchasing is finished.
    //
    // This read had no status filter and no limit: every purchase request ever
    // raised against an order, whole — its PO lines, chain log, reconciliation,
    // returns and check photos — on a page that refreshes every eight seconds.
    // A finished purchase chain never changes again, and the order's own page
    // (Phase 4) shows it in full for ever, so the workspace does not have to
    // carry all of them to stay complete.
    //
    // Three rules decide what is loaded, and the first two are what keep the
    // live workspace exactly as it was:
    //
    //  1. **Every request that is still moving**, at any age. Terminal means
    //     COMPLETED / REJECTED / CANCELLED — nothing else can leave the chain.
    //  2. **Every request of an order that has one.** An order with three
    //     finished POs and one in flight shows all four, exactly as before:
    //     a chain with a gap in it would be worse than a missing chain.
    //  3. Then the newest `COMPLETED_PAGE` orders whose purchasing is entirely
    //     finished — with `?completed=all` (and any deep link) loading the lot.
    const TERMINAL: PRStatus[] = ["COMPLETED", "REJECTED", "CANCELLED"];
    const [liveOrderPrs, finishedGroups, deptPrs] = await Promise.all([
      prisma.purchaseRequest.findMany({
        where: { quotationId: { not: null }, NOT: { status: { in: TERMINAL } } },
        orderBy: { createdAt: "desc" },
      }),
      // One small row per order that has any finished purchasing: the id and when
      // it last moved. This is the index the page is paged by — never the rows.
      prisma.purchaseRequest.groupBy({
        by: ["quotationId"],
        where: { quotationId: { not: null }, status: { in: TERMINAL } },
        _max: { createdAt: true },
        orderBy: { _max: { createdAt: "desc" } },
      }),
      prisma.purchaseRequest.findMany({
        where: { kind: "department", status: { notIn: ["COMPLETED"] } },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    const liveQuoteIds = [...new Set(liveOrderPrs.map((p) => p.quotationId).filter((q): q is string => !!q))];
    // Which orders to load — the rule, and why it cannot hide live work, is in
    // `purchasingOrdersToLoad` with its tests.
    const picked = purchasingOrdersToLoad(
      liveQuoteIds,
      finishedGroups.map((g) => g.quotationId).filter((q): q is string => !!q),
      allCompleted,
    );
    const showOrderIds = picked.orderIds;
    finishedOrdersShown = picked.finishedShown;
    finishedOrdersTotal = picked.finishedTotal;
    const finishedPrs = showOrderIds.length
      ? await prisma.purchaseRequest.findMany({
          where: { quotationId: { in: showOrderIds }, status: { in: TERMINAL } },
          orderBy: { createdAt: "desc" },
        })
      : [];
    // A combined PO spans several requests and can span several orders, so a
    // member of one that is on this page may belong to an order that is not.
    // Each member carries the whole membership (`po.memberPrIds`), so the gaps
    // are exactly nameable — and a combined PO card missing a member would
    // quietly understate what was ordered.
    const loaded = new Map([...liveOrderPrs, ...finishedPrs].map((pr) => [pr.id, pr] as const));
    const missingMembers = [...new Set([...loaded.values()].flatMap((pr) => poMemberIds(pr.po)))].filter((id) => !loaded.has(id));
    const memberPrs = missingMembers.length
      ? await prisma.purchaseRequest.findMany({ where: { id: { in: missingMembers } } })
      : [];
    const orderPrs = [...new Map([...loaded, ...memberPrs.map((pr) => [pr.id, pr] as const)]).values()]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id));
    const quotationIds = [...new Set(orderPrs.map((p) => p.quotationId).filter((q): q is string => !!q))];
    const quotations = quotationIds.length
      ? await prisma.quotation.findMany({
          where: { id: { in: quotationIds } },
          // What this page reads off an order: its number, the client's company,
          // the MRF form numbers out of `classification`, and the three item
          // fields `orderBoughtInLines` takes. `include` was loading every column
          // of the quotation, every column of the Inquiry and Customer, and every
          // column of every line item — including `unitPrice` and `lineTotal`,
          // which the Purchasing workspace has no business showing.
          select: {
            id: true,
            quoteNumber: true,
            projectName: true,
            classification: true,
            inquiry: { select: { projectName: true, customer: { select: { company: true } } } },
            items: { select: { qty: true, descriptionSnapshot: true, specsSnapshot: true } },
          },
        })
      : [];
    const quoteById = new Map(quotations.map((q) => [q.id, q]));
    // RUSH orders still open (lib/rush-order) → days to their client due date —
    // every request and PO of theirs carries the badge and sorts first.
    for (const q of quotations) {
      if (isRushActive(q.classification) && readOrderWorkflow(q.classification).stage !== "closed") {
        rushByQuote.set(q.id, rushDaysLeft(readClientDue(q.classification)?.date, todayYMD));
      }
    }
    const rushOf = (qid: string | null | undefined) => (qid && rushByQuote.has(qid) ? { daysLeft: rushByQuote.get(qid) ?? null } : null);
    // The quotation's specification per order, so a requisition raised before the
    // generator carried it still reads — and prints on its PO — the way the
    // quotation does.
    const specsByQuote = new Map(
      quotations.map((q) => [q.id, orderBoughtInLines(q.items).map((b) => ({ name: b.name, detail: b.detail }))]),
    );

    // Department requisitions share the same combine-by-supplier workspace as
    // order material requests. A bought-in supplier requisition is BOTH a
    // department requisition AND order-linked (has a quotationId), so it matches
    // both queries — dedupe by id so it renders once, not twice.
    const everyPr = [...new Map([...orderPrs, ...deptPrs].map((pr) => [pr.id, pr])).values()];
    // Narrowed to one department: its own requests, and combined POs whose every
    // member is its own (a PO shared with another department isn't theirs).
    const sharedBatches = deptOnly
      ? new Set(everyPr.filter((pr) => poBatchId(pr.po) && pr.dept !== deptOnly).map((pr) => poBatchId(pr.po)!))
      : new Set<string>();
    const visiblePrs = deptOnly ? everyPr.filter((pr) => pr.dept === deptOnly && !sharedBatches.has(poBatchId(pr.po) ?? "")) : everyPr;
    const allPrs = visiblePrs.map((pr) => {
      const specs = pr.quotationId ? specsByQuote.get(pr.quotationId) ?? [] : [];
      if (specs.length === 0) return pr;
      const items = Array.isArray(pr.items) ? (pr.items as string[]) : [];
      const enriched = withSpecDetail(items, specs);
      // Enrich once here so everything downstream — the cards, the combine
      // picker and the PO's default lines — sees the same full description.
      return enriched.some((l, i) => l !== items[i]) ? { ...pr, items: enriched as unknown as typeof pr.items } : pr;
    });
    const mrfMapByQuote = new Map<string, Map<string, string>>();
    // …and who raised each MRF — the requestor the card names (lib/purchase-chain-row).
    const mrfRequesterByQuote = new Map<string, Map<string, MrfRequester>>();
    for (const q of quotations) {
      const wf = readOrderWorkflow(q.classification);
      mrfMapByQuote.set(q.id, new Map(wf.materialRequests.map((m) => [m.id, m.formNo])));
      mrfRequesterByQuote.set(q.id, new Map(wf.materialRequests.map((m) => [m.id, { byName: m.raisedByName, at: m.raisedAt, deptLabel: requisitionDeptLabel(m.dept), formNo: m.formNo }])));
    }
    const mrfRequesterOf = (qid: string | null, mrfId: string | null | undefined) =>
      qid && mrfId ? mrfRequesterByQuote.get(qid)?.get(mrfId) ?? null : null;
    const orderLabelOf = (qid: string | null) => {
      const q = qid ? quoteById.get(qid) : undefined;
      return q ? `${q.inquiry.customer.company} · ${q.quoteNumber}` : "—";
    };
    const mrfNoOf = (qid: string | null, mrfId: string | null) =>
      qid && mrfId ? mrfMapByQuote.get(qid)?.get(mrfId) ?? null : null;
    const deptLabelOf = (dept: string | null) => requisitionDeptLabel(dept);

    const batched = allPrs.filter((pr) => poBatchId(pr.po));
    const unbatched = allPrs.filter((pr) => !poBatchId(pr.po));

    // Combinable: approved, no PO yet — the PO is prepared after approval now, so
    // several approved requests to the same supplier can share one PO.
    //
    // Material / department requisitions used to be excluded here, "because they
    // run their own approval chain". They do — but by the time one reaches the
    // APPROVED tab that chain has finished with it, and what is left is the same
    // job: write a purchase order. The owner, 15 September: *"If the products is
    // of the same supplier, give the purchaser an option to merge the item
    // request into a single PO"* — looking at the ORDER MATERIAL REQUESTS list,
    // which was the one list this feature could not see.
    //
    // `statusBucket` rather than the raw status is what makes that safe: a
    // department MRF sits at APPROVED while it is still only Plant-Manager-
    // approved, and stays in the Pending tab until the Approver clears it to
    // purchase. Combining one then would put a PO in front of its own approval.
    combinable = unbatched
      .filter((pr) =>
        pr.status === "APPROVED" &&
        !coercePurchaseOrder(pr.po) &&
        statusBucket(pr.status as PRStatus, { isDept: isDeptRequisition(pr), poApproved: isPoApproved(pr.chainLog) }) === "approved")
      .map((pr) => {
        const items = Array.isArray(pr.items) ? (pr.items as string[]) : [];
        // Candidate suppliers = union of the suppliers that stock this request's items.
        const supplierCompanies = [...new Set(items.flatMap((it) => suppliersForItem(it)))];
        return {
          id: pr.id,
          orderId: pr.quotationId ?? "",
          orderLabel: pr.quotationId ? orderLabelOf(pr.quotationId) : `Department · ${deptLabelOf(pr.dept)}`,
          deptLabel: deptLabelOf(pr.dept),
          mrfNo: mrfNoOf(pr.quotationId, pr.mrfId),
          items,
          itemSkus: Array.isArray(pr.itemSkus) ? (pr.itemSkus as unknown[]).map((v) => String(v ?? "")) : [],
          supplierCompanies,
          canDelete: canDeleteStatus(pr.status),
        };
      });

    // Suggest combines: any supplier that can serve 2+ of the combinable requests.
    const byCompany = new Map<string, { company: string; prIds: string[] }>();
    for (const c of combinable) {
      for (const company of c.supplierCompanies) {
        const key = company.toLowerCase();
        const entry = byCompany.get(key) ?? { company, prIds: [] };
        entry.prIds.push(c.id);
        byCompany.set(key, entry);
      }
    }
    suggestions = [...byCompany.values()]
      .filter((e) => e.prIds.length >= 2)
      .sort((a, b) => b.prIds.length - a.prIds.length);

    // Combined POs: group members by batch id.
    const byBatch = new Map<string, typeof batched>();
    for (const pr of batched) {
      const bid = poBatchId(pr.po)!;
      const arr = byBatch.get(bid) ?? [];
      arr.push(pr);
      byBatch.set(bid, arr);
    }
    batches = [...byBatch.values()].map((members) => {
      const anchor = members[0];
      const po = coercePurchaseOrder(anchor.po);
      const status = anchor.status as PRStatus;
      const trail = buildPurchaseTrail(anchor, mrfRequesterOf(anchor.quotationId, anchor.mrfId));
      const bIsDept = isDeptRequisition(anchor);
      const actions = purchaseStepsFrom(status, bIsDept, isPoApproved(anchor.chainLog)).map((step) => {
        const role = effectiveStepRole(step, bIsDept);
        const names = namesForRole(role);
        return { key: step.key, label: step.label, canAct: step.key === "receive" ? mayReceive(members) : canAct(role), roleLabel: `${workflowRoleLabel(role)}${names.length ? ` (${names.join(", ")})` : ""}` };
      });
      const bRequestor = viewer != null && members.some((m) => m.createdById === viewer.id);
      // A batch is a combined PO by construction. Since 7 October the Purchaser
      // may cancel one too — it withdraws every request on it, which is why the
      // confirmation names them.
      const canCancel = canCancelPurchase(cancelCtxFor(anchor), { admin, purchaser: isPurchaser, requestor: bRequestor });
      const canDelete = canDeleteStatus(status);
      // Supplier returns ride on the anchor request (the whole PO).
      const returns = buildReturnViews(anchor);
      const canRaiseReturn = canRaiseReturnAt(status) && (canAct("purchaser") || canAct("warehouse") || canAct("plant_manager"));
      const returnAdvanceRoles = (["purchaser", "logistics", "warehouse", "plant_manager"] as WorkflowRoleKey[]).filter((r) => canAct(r));
      // Voucher reconciliation rides on the anchor (the whole PO / voucher).
      const reconcile = buildReconcileView(anchor);
      const canRecordReconcile = canReconcileAt(status) && (canAct("purchaser") || canAct("accounting") || canAct("payment_approver"));
      const canSettleReconcile = canAct("accounting") || canAct("purchaser");
      const canEscalateReconcile = canAct("accounting") || canAct("purchaser");
      const canApproveReconcile = canAct("payment_approver");
      // One purchase due date for the whole combined PO — stored on every
      // request, shown as the earliest if they ever disagree.
      const dues = [...new Set(members.map((m) => (m.purchaseDueAt ? m.purchaseDueAt.toISOString().slice(0, 10) : "")))];
      const setDues = dues.filter(Boolean).sort();
      return {
        // Goods arrived early (lib/early-receive): stamped on every member.
        earlyReceived: readEarlyReceive(anchor.chainLog),
        canReceiveEarly: members.every((m) => canReceiveEarly(m, mayReceive(members))),
        memberIds: members.map((m) => m.id),
        purchaseDueAt: setDues[0] ?? null,
        purchaseDueMixed: dues.length > 1,
        canSetPurchaseDue: canSetPurchaseDue({ admin, purchaser: isPurchaser, paymentApprover: isPaymentApprover }),
        purchased: prMainIndex(status) >= prMainIndex("PURCHASED"),
        checkDocs: coerceCheckDocs(anchor.voucherCheckDocs),
        cashPaid: coerceCashPayment(anchor.cashPayment),
        supplierGivesTerms: givesTerms(po?.supplier.company),
        // The role may attach one AND this PO is in the window where a check can
        // be attached (Budgeted, not yet completed) — see `checkAttachableAt`.
        canAttachCheck: canAttachCheckHere && checkAttachableAt(status, { isDept: bIsDept, poApproved: isPoApproved(anchor.chainLog) }, checkActor),
        // Wider than Accounting's window: an admin or the Payment Approver reach
        // a completed PO too — see `checkReadableAt` / `checkRemovableAt`.
        canReadCheck: canAttachCheckHere && checkReadableAt(status, { isDept: bIsDept, poApproved: isPoApproved(anchor.chainLog) }, checkActor),
        canRemoveCheck: canAttachCheckHere && checkRemovableAt(status, { isDept: bIsDept, poApproved: isPoApproved(anchor.chainLog) }, checkActor),
        // …and the same two are outside the per-photo AI read allowance.
        unlimitedCheckReads: hasUnlimitedCheckReads(checkActor),
        // …and are the two who may answer a discrepancy — at any stage, so a
        // wrong figure on a completed PO can still be put right.
        canApproveCheckIssue: canApproveCheckDiscrepancy(checkActor),
        anchorId: anchor.id,
        // RUSH if any request on the PO is for a rush order.
        rush: members.map((m) => rushOf(m.quotationId)).find(Boolean) ?? null,
        orderIdForPrint: anchor.quotationId ?? "",
        poNumber: po?.poNumber ?? "—",
        poDate: po?.date ?? "",
        supplierCompany: po?.supplier.company ?? "",
        supplierAttention: po?.supplier.attention ?? "",
        supplierAddress: po?.supplier.address ?? "",
        ewtPct: po?.ewtPct ?? 0,
        ewtMode: po?.ewtMode ?? "percent",
        ewtAmount: po?.ewtAmount ?? 0,
        remarks: po?.remarks ?? "",
        status,
        statusLabel: PR_STATUS_LABEL[status],
        variant: variantFor(status),
        poApproved: isPoApproved(anchor.chainLog),
        lines: po?.lines ?? [],
        members: members.map((m) => ({
          orderLabel: m.quotationId ? orderLabelOf(m.quotationId) : `Department · ${deptLabelOf(m.dept)}`,
          deptLabel: deptLabelOf(m.dept),
          mrfNo: mrfNoOf(m.quotationId, m.mrfId),
          items: Array.isArray(m.items) ? (m.items as string[]) : [],
        })),
        trail,
        actions,
        canManagePO,
        canCancel,
        canDelete,
        returns,
        canRaiseReturn,
        returnAdvanceRoles,
        returnAdmin: admin,
        reconcile,
        canRecordReconcile,
        canSettleReconcile,
        canEscalateReconcile,
        canApproveReconcile,
      } satisfies BatchCard;
    });

    // Per-order individual chains — only unbatched requests.
    orderGroups = quotationIds
      .map((qid) => {
        const q = quoteById.get(qid);
        if (!q) return null;
        const rows = unbatched
          .filter((pr) => pr.quotationId === qid)
          .map((pr) =>
            buildPurchaseChainRow(pr, { mrfNo: mrfNoOf(qid, pr.mrfId), mrfRequester: mrfRequesterOf(qid, pr.mrfId), canManagePO, canCancel: canCancelPr(pr), canDelete: canDeleteStatus(pr.status), namesForRole, canAct, admin, voucherNo: voucherNoByPr.get(pr.id) ?? null, canAttachCheck: canAttachCheckHere, paymentApprover: isPaymentApprover, accounting: isAccounting, givesTerms, receiveAllowed: mayReceive([pr]) }),
          );
        if (rows.length === 0) return null;
        const project = q.projectName ?? q.inquiry.projectName ?? "";
        // Every department's deadline, the owner's choice — an order can be
        // feeding four job orders at once, and which one a given purchase serves
        // is not something this screen can know.
        const joDues = jobOrderDues(readOrderWorkflow(q.classification));
        return { id: q.id, title: q.inquiry.customer.company, subtitle: `Order ${q.quoteNumber}${project ? ` · ${project}` : ""}`, joDues, rows, rush: rushOf(q.id) };
      })
      .filter((g): g is NonNullable<typeof g> => g !== null);

    // Uncombined department requisitions → individual chains. Completed ones are
    // excluded from the active list above; a completed one still carrying an open
    // supplier return stays active (so the replacement can be tracked/resolved),
    // while the rest move to the collapsed "Completed" section below — so a finished
    // PO stays viewable/printable instead of vanishing from the tab.
    // Finished department POs are an archive — view / print / reconcile only —
    // and this page carried every one of them ever, whole, on an eight-second
    // timer, inside a box that is collapsed by default. So they are paged: the
    // newest `COMPLETED_PAGE`, plus a count, plus (in full, whatever the limit)
    // the ones that are not really finished — a completed PO still carrying an
    // unresolved supplier return stays in the ACTIVE list below, and must never
    // be lost to a page limit. `has any returns` is the part SQL can test; the
    // unresolved ones are picked out of that small set here.
    const completedWhere = { kind: "department", status: "COMPLETED" } as const;
    const [completedPage, completedWithReturns, completedCount] = await Promise.all([
      prisma.purchaseRequest.findMany({
        where: completedWhere,
        orderBy: { createdAt: "desc" },
        ...(allCompleted ? {} : { take: COMPLETED_PAGE }),
      }),
      prisma.purchaseRequest.findMany({
        where: { ...completedWhere, NOT: { returns: { equals: [] } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.purchaseRequest.count({ where: completedWhere }),
    ]);
    const completedDept = [
      ...new Map([...completedWithReturns, ...completedPage].map((pr) => [pr.id, pr])).values(),
    ].filter((pr) => !pr.quotationId && (!deptOnly || pr.dept === deptOnly));
    const hasOpenReturn = (pr: (typeof completedDept)[number]) => hasUnresolvedReturn(coercePurchaseReturns(pr.returns));
    const deptRowCtx = (pr: { id: string; status: string; createdById: string; po?: unknown; chainLog?: unknown; kind?: string | null; mrfId?: string | null; dept: string | null }) => ({
      receiveAllowed: mayReceive([pr]),
      mrfNo: null,
      canManagePO,
      canCancel: canCancelPr(pr),
      canDelete: canDeleteStatus(pr.status),
      namesForRole,
      canAct,
      admin,
      voucherNo: voucherNoByPr.get(pr.id) ?? null,
      canAttachCheck: canAttachCheckHere,
      paymentApprover: isPaymentApprover,
      accounting: isAccounting,
      givesTerms,
    });
    // Order-linked (bought-in supplier) requisitions carry a quotationId and are
    // shown under their order above — keep them out of the generic Department
    // requisitions section so they render exactly once.
    deptRows = [...unbatched.filter((pr) => pr.kind === "department"), ...completedDept.filter(hasOpenReturn)]
      .filter((pr) => !pr.quotationId)
      .map((pr) => buildPurchaseChainRow(pr, deptRowCtx(pr)));
    // Completed standalone department POs with no open return — the collapsed
    // "Completed" section (view / print / reconcile only; the chain is terminal).
    completedDeptRows = completedDept
      .filter((pr) => !hasOpenReturn(pr))
      .map((pr) => buildPurchaseChainRow(pr, deptRowCtx(pr)));
    // Exact, not an estimate: every completed row still carrying an open return
    // was fetched above, and those belong to the active list, not this box.
    completedDeptTotal = completedCount - completedDept.filter(hasOpenReturn).length;
  } catch {
    tableMissing = true;
  }

  // Replenishment (stock top-ups). These now follow the SAME purchasing chain as
  // department requisitions (approve → Create PO → voucher → … → receive), so they
  // render through PurchasingChain. A parallel `replenScan` list feeds the
  // scan-to-receive quick box for those that have reached the receive step.
  let replenRows: ReturnType<typeof buildPurchaseChainRow>[] = [];
  let replenScan: ReplenScanRow[] = [];
  if (!tableMissing) {
    try {
      // All statuses — the workspace tab (Pending/Approved/Rejected/Cancelled)
      // decides which ones show, same as the order + department requests.
      // Stock top-ups belong to no department — not shown on a department-only tab.
      const prs = deptOnly ? [] : await prisma.purchaseRequest.findMany({
        where: { kind: "replenishment" },
        orderBy: { createdAt: "asc" },
      });
      const stockIds = [...new Set(prs.map((p) => p.stockItemId).filter((s): s is string => !!s))];
      const stock = stockIds.length ? await prisma.stockItem.findMany({ where: { id: { in: stockIds } }, select: { id: true, sku: true, unit: true } }) : [];
      const stockById = new Map(stock.map((s) => [s.id, s]));
      replenRows = prs.map((pr) =>
        buildPurchaseChainRow(pr, { mrfNo: null, canManagePO, canCancel: canCancelPr(pr), canDelete: canDeleteStatus(pr.status), namesForRole, canAct, admin, voucherNo: voucherNoByPr.get(pr.id) ?? null, canAttachCheck: canAttachCheckHere, paymentApprover: isPaymentApprover, accounting: isAccounting, givesTerms }),
      );
      // Ready to receive = the receive step is available (PLANT_APPROVED) and the
      // viewer is the Warehouse/admin who can post it into stock.
      replenScan = prs
        .filter((pr) => pr.status === "PLANT_APPROVED" && (admin || canAct("warehouse")))
        .map((pr) => {
          const si = pr.stockItemId ? stockById.get(pr.stockItemId) : undefined;
          return { id: pr.id, stockItemId: pr.stockItemId ?? "", sku: si?.sku ?? null, unit: si?.unit ?? "", items: Array.isArray(pr.items) ? (pr.items as string[]) : [] };
        });
    } catch {
      tableMissing = true;
    }
  }

  // Payments made to suppliers (migration 0061) — one raw read for every row and
  // combined PO on the page; nothing shows until the migration is applied.
  if (!tableMissing) {
    const ids = [
      ...orderGroups.flatMap((g) => g.rows.map((r) => r.id)),
      ...deptRows.map((r) => r.id), ...completedDeptRows.map((r) => r.id), ...replenRows.map((r) => r.id),
      ...batches.map((b) => b.anchorId),
    ];
    const { byId } = await supplierPaymentsFor([...new Set(ids)]);
    if (byId.size) {
      const put = <T extends { id: string; supplierPayments?: SupplierPayment[] }>(r: T) => { const p = byId.get(r.id); if (p) r.supplierPayments = p; };
      orderGroups.forEach((g) => g.rows.forEach(put));
      deptRows.forEach(put); completedDeptRows.forEach(put); replenRows.forEach(put);
      batches.forEach((b) => { const p = byId.get(b.anchorId); if (p) b.supplierPayments = p; });
    }
  }

  // Bought-in orders whose items the Purchaser hasn't requested yet, and (admin)
  // the automatic requests left over from before — see BoughtInToRequestPanel.
  let toRequest: BoughtInToRequest[] = [];
  let autoRaisedAwaiting = 0;
  if (!tableMissing) {
    [toRequest, autoRaisedAwaiting] = await Promise.all([
      deptOnly ? Promise.resolve([] as BoughtInToRequest[]) : boughtInOrdersToRequest().catch(() => []),
      admin ? autoRaisedAwaitingCount().catch(() => 0) : Promise.resolve(0),
    ]);
  }

  return (
    <div className="space-y-6">
      <AutoRefresh seconds={8} watch="purchasing" />
      <div>
        <h1 className="text-2xl font-bold">Purchasing</h1>
        <p className="text-sm text-muted-foreground">
          One workspace for every material request. Combine requests to the same supplier into a single PO, then approve, purchase, check and receive — across all orders.
        </p>
      </div>

      {tableMissing ? (
        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Run migration 0012 in Supabase to enable purchasing.</CardContent></Card>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Order material requests</h2>
            <BoughtInToRequestPanel orders={toRequest} canRequest={admin || isPurchaser} autoRaisedAwaiting={autoRaisedAwaiting} admin={admin} />
            <PurchasingWorkspace
              duplicates={duplicates}
              canChangePoDate={canChangePoDate(viewer, assignments)}
              poDateChanges={poDateChanges}
              canWriteCheques={canWriteChequesHere}
              cheques={cheques}
              chequePayees={chequePayees}
              replacement={replacement}
              batches={batches}
              combinable={combinable}
              suggestions={suggestions}
              orderGroups={orderGroups}
              todayYMD={todayYMD}
              suppliers={suppliers}
              paymentTerms={paymentTerms}
              stockItems={stockItems}
              canManagePO={canManagePO}
              poDefaultRemarks={COMPANY.poDefaultRemarks}
              catalogPrices={catalogPrices}
              catalogSuppliers={Object.fromEntries(suppliersByProduct)}
              catalogSkuKeys={catalogSkuKeys}
              scanProducts={scanProducts}
              admin={admin}
              deptRows={deptRows}
              completedDeptRows={completedDeptRows}
              completedDeptTotal={completedDeptTotal}
              finishedOrdersShown={finishedOrdersShown}
              finishedOrdersTotal={finishedOrdersTotal}
              replenRows={replenRows}
              replenScan={replenScan}
              highlightReq={highlightReq}
              showAmounts={showAmounts}
              showSupplier={showSupplier}
              canVoucher={canVoucher}
              canRecordSupplierPayments={admin || canAct("purchaser") || canAct("accounting") || canAct("payment_approver")}
              canCheckStock={admin || canAct("warehouse") || canAct("purchaser") || canAct("payment_approver")}
              canIssueStock={admin || canAct("warehouse")}
              depts={REQUISITION_DEPTS.map((d) => ({ key: d.key, label: d.label }))}
            />
          </section>
        </>
      )}
    </div>
  );
}
