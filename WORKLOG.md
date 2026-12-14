## 2026-12-14 · Material utilization % on every order

The owner, on order 4378F (NEO EASTAR, not ticked Contracting): *"percent utilization not showing."* It
showed on Contracting orders only, as first agreed. Clarified: show **Material's** percent on **every
order**; Manpower Payroll and Total Expenses stay on Contracting orders; outside Contracting, Total
Material Purchase stays the admin's and the Payment Approver's.

- Order page: Total Material Purchase carries its coloured percent (amber from 50%, red from 55%, "Over
  60% limit" past 60%) wherever it shows, with a line naming the base (the order amount net of VAT) when
  the order isn't Contracting. 4378F: ₱111,469.60 of ₱519,559.63 = 21.5%.

Verified on the role harness (order not Contracting): the Payment Approver sees ₱17,200 · 19.3% and the base
line; Accounting and Sales see no Total Material Purchase, as before.

## 2026-12-14 · Contracting orders: utilization % on Material Purchase, Manpower Payroll and Total Expenses

The owner: *"In Total Material Purchase and Manpower Payroll, add percent utilization. For Material
Purchase, limit to 60% … 50% is amber, 55%–60% is red. For Manpower Payroll, limit to 25% … 20% is amber,
25% is red."* Clarified: a percent of the **order amount net of VAT**; past the limit it stays red with an
**"Over N% limit"** tag (display only, nothing blocked); shown on **Contracting orders only**; Total Expenses
gets a percent with no colour band.

- `utilization` + `MATERIAL_UTIL` / `MANPOWER_UTIL` (lib/order-contracting — tested): Material green under
  50%, amber 50% to under 55%, red from 55%, over the limit past 60%; Manpower green under 20%, amber 20% to
  under 25%, red from 25%, over the limit past 25%. Rounded to one decimal for display; the band uses the
  exact value.
- The base is the commission's net of VAT (`netOfVat`, lib/sales-commission): ÷1.12 for VAT-inclusive /
  VAT-added orders, the amount as is otherwise. 3424F: ₱121,730.40 → ₱108,687.86, so Material ₱54,054 is
  49.7% and Payroll ₱3,000 is 2.8%.
- Order page: a coloured pill beside each figure (`UtilizationPill`) and one line under Total Expenses
  naming the base and the limits. Same viewers as the figures (admin, Payment Approver, Accounting).

Verified on the role harness (₱100,000 order → ₱89,285.71 net): payroll ₱20,000 = 22.4% amber; ₱30,000 =
33.6% red + "Over 25% limit"; a ₱30,000 order with ₱17,200 material = 64.2% red + "Over 60% limit"; a
non-Contracting order shows no percent.

## 2026-12-11 · Orders: Contracting tick box · Manpower Payroll · Total Expenses

The owner: *"put a word 'Contracting' and a tick box. Once ticked, another box will appear above admin
override where we can add the manpower payroll used in the said order. Manpower Payroll amount will show
below Total Material Purchase and Total Expenses will show below Manpower Payroll (= Total Material
Purchase + Manpower Payroll)."* Clarified: **several entries** (date, description, amount); the **admin,
Payment Approver and Accounting** tick it, keep the payroll and see the figures; the tick box sits in the
**Phase 1 box**, under Rush Order.

- `lib/order-contracting` (tested): the record on the order's classification (`contracting`), the steps
  (tick / untick, add / edit / remove an entry, with checks), `payrollTotal`, `totalExpenses`, and who
  keeps it. It gates nothing in the workflow. Unticking keeps the entries but counts them nowhere;
  re-ticking brings them back.
- `contractingStep` (orders/[id]/contracting-actions): writes only the `contracting` key, guarded by the
  record it read, so two people entering payroll at once can't lose each other's lines; logged to Activity.
- Order page: **Contracting** tick box in Phase 1 (others see it greyed once ticked); **Manpower Payroll**
  and **Total Expenses** under Total Material Purchase; the **Manpower Payroll** box above Admin override.
  On a Contracting order Accounting now also sees Total Material Purchase (its Total Expenses includes it).

Verified on the role harness: Accounting ticked it and added two entries (₱18,000 + ₱12,000.50) → Phase 1
read Material ₱17,200 · Payroll ₱30,000.50 · Total Expenses ₱47,200.50 for Accounting, admin and the Payment
Approver; the Payment Approver edited and removed an entry and the figures followed; Sales sees the
tick box greyed and no figures; the Warehouseman sees neither.

## 2026-12-11 · Request RUSH: the client's current sales in-charge too

The owner: *"allow Flor to request rush too"* (order 3231S, account transferred Desiree → Flor Gil; follow-up
to #653). **Request RUSH** was the quotation preparer's only.

- `canRequestRush` (lib/rush-order — tested) also accepts the client's current sales in-charge
  (`accountHolder`); the server action (`rushStep`) checks `isCurrentAccountOwner`, and the order page
  shows the button to them. Approve / decline / mark / remove stay the Payment Approver's or an admin's.

Verified on the role harness (account Sam → Desiree, order prepared by Sam): Sam and Desiree see
**Request RUSH**, another salesperson does not; Desiree sent a request (saved as requested by her).

## 2026-12-11 · Receipt Generation: the updated Sales Invoice (SI) pattern

The owner uploaded `bir-receipts-template_updated12022026.xlsx`: *"update Sales Invoice pattern in Receipt
Generation … Update on the SI tab only, do not update other tab."*

What changed on SI, and what was taken into `templates/bir-receipts-template.xlsx`:
- The VAT breakdown (VATable sales, VAT-exempt, zero-rated, VAT amount — rows 16–19) moved from column
  **E** to column **D**; D17/D18 carry the uploaded `0.00` number format (one cell style appended to the
  shared style table — no existing style changed, so Input / DR / CR look the same).
- Row 14 is **17.1** high (was 20.15).
- The new drawing on SI: a **"Less Witholding Tax"** text box beside K18 and a black bar at J18.

Kept as they were, on purpose:
- Input, DR and CR — byte-for-byte unchanged.
- SI's column widths (incl. column A at 7.86) and automatic row heights: the uploaded file differs only by
  Excel's re-save rounding from another PC, and the owner had set A to 7.86 (#645).
- SI's printer settings stay the **EPSON LQ-310** (the uploaded file carried a Brother DCP-T830DW).

Tests: the evaluator test now checks D16–D19 against Excel's cached values; receipts suites pass. A
generated SI (rendered to PDF) matches the uploaded sheet's layout.

## 2026-12-09 · Phase 5 (owner-approved): the client's current sales in-charge acts as the order's salesperson

Follow-up to #652 on order 3231S (PGA Green, Desiree → Flor Gil). Asked whether the later delivery steps —
which named only the quotation's preparer — should also accept the client's current salesperson, the
owner answered: *"yes, allow the current salesperson."* This is a change in **who** may press them; the
steps, their order and their gates are unchanged.

- New `isOrderSalesperson` (orders/actions): the preparer, or the client's current sales in-charge
  (`isCurrentAccountOwner`). It replaces the preparer-only check in: multiple-batch management
  (`canManageMultiDelivery` → office pick up, multiple-batch, multi-batch pick up, open a batch), the
  batch's **Sales** steps (`advanceMultiBatch`), batch documents (`saveMultiBatchDoc`), cancel a batch,
  **Record payment** (`recordOrderPayment`) and the closing documents (`loadForCloseDoc`).
- The order page's matching flag (`isPreparerViewer`) follows the same rule, so the buttons appear for them.
- Unchanged: steps that already accept any Sales user (Sales 2nd QC, office pick-up proof); Mark
  delivered is Logistics' / the Warehouseman's.

Verified on the role harness (account Sam → Desiree, order prepared by Sam, multiple-batch): Desiree and
Sam see **Open delivery batch**, another salesperson does not; Desiree opened a batch (saved as hers).

## 2026-12-09 · Transferred accounts: the new sales in-charge can read payment slips and sale documents

The owner, on order 3231S (PGA Green, transferred Desiree → Flor Gil): *"Flor Gil still cannot upload proof
of payment"* — the new payment row read **"Not allowed"**.

- The proof itself uploaded; the refusal came from the AI **read slip** (`/api/ai/read-deposit-slip`) that
  runs on it, which allowed the quotation's preparer, Engineers, Accounting, the Payment Approver and the
  admin — not the client's current sales in-charge. A transferred order keeps the old salesperson as
  its preparer. The same gap in the AI sale-document reader (`/api/ai/read-sale-doc`).
- Both now also allow the client's **current sales in-charge** (`isCurrentAccountOwner`), the rule the
  quotation's own sale / revision actions already use.

Verified on the role harness: an account transferred to Desiree on an order Sam prepared — Desiree passes
the read-slip permission (Sam still does); another salesperson is still refused.

## 2026-12-05 · Transferred accounts: the new holder can attach documents · the first holder is recorded · Hand over open work

The owner, on PGA GREEN GLOBAL SOLUTIONS COMPANY: *"Cannot upload document in transferred client account.
Previously this is from Desiree and Transferred to Flor Gil."* The profile's history read only "Flor Gil ·
Dec 4 · Present", and every quotation and inquiry still said Desiree Enigo.

- **Cause 1 — documents:** attaching an inquiry's documents (Inquiry Form, RFQ/BOQ) was the inquiry
  creator's or an admin's only; the inquiries were still Desiree's, so Flor Gil was refused.
- **Cause 2 — the transfer:** the client's account record already existed (its BIR 2303, saved by
  Desiree) with an **empty** holder history. The transfer took that as "no holder", so it started the
  history at Flor Gil — Desiree never recorded, nothing handed over, and the commission rule (#650) saw
  no transfer.
- Fixes:
  - The client's **current sales in-charge** may attach an inquiry's documents and open the client's
    sale documents, as the creator / preparer can (`saveInquiryDocs`, inquiry page, `canViewSaleDocPath`).
  - The **first holder** (who raised the first inquiry) is put back in front of a history that started
    later with someone else (`withFirstHolder`, lib/account-transfer — tested): in the transfer itself,
    on the profile's history (PGA now reads Desiree → Flor Gil), and in the commission rule — so an order
    of PGA fully paid since Dec 4 pays Flor Gil.
  - **Hand over open work** on the profile (current in-charge, Engineer, admin) when the previous
    holder still has open quotations / inquiries for the client — for PGA and any account transferred
    the broken way, or before the hand-over existed (`handOverOpenWork`); it also saves the first holder
    into the history. The open-work rule is shared with the transfer (`openWorkOf`, lib/account-handover).

Verified on the role harness: the broken state rebuilt (history only "Desiree · Dec 4", the inquiries and an
open quotation Sam's) → Desiree gets the inquiry's upload controls; history shows Sam Sales (Aug 25 – Dec 4)
→ Desiree; the order fully paid today is on Desiree's Commissions; **Hand over open work** moved Sam's open
quotation and inquiry (the order and its inquiry stayed) and saved Sam into the history; the offer is gone
afterwards. A fresh transfer of an account with an empty history now records Sam and hands over.

## 2026-12-04 · Client profile: Engineers transfer accounts · the new salesperson earns the commission

The owner, on a client profile's **Sales in-charge**: *"give authority to Engineer to transfer account to
other salesperson. Once transferred to new sales, new sales can have the commission once sales is
closed, full payment is made by client."* Clarified: **any Engineer, any client**; commission to the new
salesperson on orders **fully paid after the transfer** (even ones the previous salesperson confirmed;
fully paid before stays with them); **open quotations and inquiries move** to the new salesperson.

- **Who may transfer:** the current sales in-charge, an admin, and now any Engineer — also on a client
  with no in-charge yet (`canTransferAccount`, lib/account-transfer — tested; page and server).
- **Commission:** an order of a transferred client that becomes fully paid on or after the transfer
  day pays whoever held the account that day (or holds it now, while unpaid); earlier ones stay with
  the preparer; a client never transferred is untouched (`commissionPayee`, lib/commission-payee —
  tested). The commissions view reads only transferred accounts' histories, straight from Postgres
  (`transferredAccountHistories`), and a salesperson's own view now includes their transferred clients'
  orders and drops the ones transferred away.
- **Handover:** on transfer, the outgoing holder's open inquiries (New / Drafting / Quoted / Sent, with
  no confirmed order) and unconfirmed quotations of that client go to the new salesperson (created by /
  prepared by). Confirmed orders keep their preparer. Logged in the activity log with the counts.
- Note: a handed-over quotation now shows the new salesperson as "prepared by", including on a re-print.

Verified on the role harness: HARNESS CLIENT CORP (held by Sam Sales) with a confirmed order fully paid
today, an open inquiry and an open quotation — the Engineer (Elena Cruz) saw Transfer and moved the
account to Desiree Enigo; the order's commission now shows on Desiree's Commissions and not Sam's; the
open quotation and inquiry went to Desiree, the order and its inquiry stayed with Sam; *"Account HARNESS
CLIENT CORP transferred from Sam Sales to Desiree Enigo — 1 open quotation and 1 open inquiry handed over"*.

## 2026-12-03 · Release to requestor: refuse what isn't in stock · count per line · Release audit

The owner: the INDUCTION MOTOR 0.5 HP (TECO) on MRF #0661 was *"received and confirmed and released …
but it is still showing in inventory"* (2 on hand). Its history showed only **+2 Bought (Nov 29)** and
**Delivered (Dec 2)** — no release deduction at all.

- **Cause:** MRF #0661 was released to Office before the motors were in stock. The release deducted
  "only what is on hand" — zero — silently, and recorded the line as released; the motors then arrived
  and stayed in stock as if never handed over. And because the MRF carries the same items twice (two
  orders for one client), the release credited each line with the item's total ("Released 2" on a
  line of 1, "Released 4" on 2).
- Clarified with the owner:
  - **Block with a message** — a released line whose item isn't in stock (on hand less what is held
    awaiting a Receive) is refused: *"…: only 0 pc in stock, 1 to release — receive the PO first, then
    release (or untick this line)."* The panel warns on the line before the press. The full quantity is
    deducted otherwise — the silent clamp is gone (`releaseBlockedByStock`).
  - **Count per line** — the panel sends each line's position on the MRF (`itemIndex`); the release
    credits that line only (same description required). Callers without it keep the old behaviour.
  - **Audit list + one-click fix** — Inventory → **Release audit** (admin): every MRF item released for
    more than left stock, or counted twice (`lib/mrf-release-audit`, tested). **Fix** / **Fix all**
    (`postMissingMrfRelease`) posts the missing deduction exactly as the release writes it ("MRF #…
    released to …", so history and unrelease read it as the release), never more than is usable now
    (a shortfall is reported), and puts a line counted twice back to its own quantity; logged.
- Not changed: the order's own "Release from stock" (Phase 1/5) still deducts only what is on hand.

Verified on the role harness: MRF #0661 rebuilt (motor ×2 lines released, nothing deducted; bearings ×2
deducted 4 but counted 4+4) → the audit listed both; **Fix all** → motor 2 → 0 ("2 deducted … the release
had deducted 0 of 2"), lines 2/4/2/4 → 1/2/1/2, bearing stock untouched, list empty. MRF #0930 (motor,
now 0 in stock) → panel warning and refusal, MRF unchanged. MRF #0931 (bearing on two lines of 1) →
released 1 and 1, stock 10 → 8.

## 2026-12-03 · My Dashboard: no "Confirm materials received" for the Purchaser · purchase tasks no longer cut short

The owner, on the Purchaser's My Dashboard (rows of *"Confirm materials received · MRF #0666 / #0642 /
#0665 …"*): *"this tasks is not to be approved by purchaser. Remove any task in my dashboard that is not
for purchaser role."*

- Office has no department head, so the Purchaser is one of its five "requestor" seats, and an Office
  MRF's receipt confirmation went to whoever raised it — often the Purchaser. A viewer whose only Office
  seat is the Purchaser role no longer gets it (`purchaserSeatOnly`, lib/mrf-confirm-task — tested);
  Admin still does, and anyone with an Office seat can still confirm on the order page (the frozen
  Phase 3 gating is unchanged). A Purchaser who is also Sales / Engineer / Payment Approver keeps theirs.
- Audit of every task type for a Purchaser: the rest are theirs (prepare PO, their purchase-chain
  steps, supplier returns and reconciliation, the duplicate-request check, cash-request steps, stock
  edit reviews).
- **Bug found on the way:** the "Purchased materials available" task looked up the department head with
  `deptRole`, which throws on an Office request. At Plant Manager approval of any Office MRF purchase
  that threw inside the purchase-task loop, whose catch swallowed it — every purchase task after it
  (Prepare Purchase Order, chain steps…) silently vanished from everyone's dashboard. Now a department
  with no head is skipped.

Verified on the role harness: an issued Office MRF #0666 raised by the Purchaser (Allan Ramos), a newer
Office request at Plant Manager approved, and an approved request awaiting its PO — the Purchaser's
dashboard shows **Prepare Purchase Order** and no confirmation; Admin's shows the confirmation.

## 2026-12-02 · Location gate: never stuck on "Checking your location…"

The owner set an allowed location for May-Ann Asong (14.577134, 121.006822, 300 m) and the app then
sat on *Verifying location — Checking your location…* with no way forward.

- Cause: on a desktop browser the "Allow location?" prompt can wait unanswered (in Edge it is only the
  pin icon in the address bar), and while it waits the browser never times out; the gate had no limit
  of its own and showed no Retry / Sign out while checking. A page's own auto-refresh could also
  restart the check (the locations arrived as a new array), flashing the gate.
- Now (`GeofenceGate`):
  - a **20 s watchdog** ends the wait: *"Your browser didn't give a location. Allow location for this
    site (the location icon in the address bar), and make sure the device's location is on — on
    Windows: Settings → Privacy & security → Location. Then press Retry."*;
  - a browser still **asking** for permission is said so while checking; a denied one is reported at once;
  - the precise (GPS) reading gets 8 s, then the quicker **network-based** location (what a desktop PC
    has) is used;
  - **Retry** and **Sign out** are always on the screen;
  - the check is keyed by the locations' values, so a page refresh doesn't restart it.
- A rough reading counts as inside when its accuracy circle reaches the area, capped at one more radius
  (300 m → at most 600 m), so a desk PC reading 50–150 m off isn't locked out but a city-wide fix never
  lets anyone in (`judgePosition`, lib/geofence-judge — tested). The "outside" message now also says
  how accurate the device's reading was.

Verified on the role harness: a browser that never answers → after 20 s the instructions with Retry /
Sign out (buttons there from the start); a reading 380 m away at ±120 m → the app opens, and stays open
through 20 s of the Purchasing page's auto-refresh with no flash of the gate; 9 km away → blocked,
"within about 35 m".

## 2026-12-02 · Purchasing: the Motor Controller head receives Motor Controller POs · Receive picks the item's own row

The owner, on the Inventory "Bought — in stock but not usable yet" list: *"When warehouseman or motor
controller head receives the delivered item in purchasing tab … automatically remove it in the list
without pressing the delivered button."* Clarified: the buttons that clear it stay **Receive & Add Stock**
and **Goods arrived — Receive now**; the Motor Controller head may press them on **Motor Controller POs
only**, on the **Purchasing tab narrowed to Motor Controller requests and POs**.

- **Fixed — receiving left the line "not usable yet".** The receive panel had no department, so it
  applied the Plant Warehouse rule and pre-selected nothing for an item stocked only at the **Office**
  (where Motor / Office purchases are filed). The line sat on "skip", nothing was confirmed, and the
  item stayed in the Inventory list after the Receive. The panel now gets the request's department, and
  when the rule finds no row it uses the item's own row (`StockMatchPanel`, receiving only).
- **Motor Controller head on Purchasing.** The tab shows for them (nav), narrowed to Motor Controller
  requests and to combined POs whose every member is Motor Controller's — no stock top-ups, no
  bought-in panel, no amounts or supplier names (their existing visibility), and no buttons but
  **Receive & Add Stock** and **Goods arrived — Receive now**. A purchaser / warehouse role on the same
  person keeps the full tab.
- The rule is `lib/purchase-receive-access` (`receiveScope`, `canReceivePo`, `purchasingDeptOnly` —
  tested); all four receive actions (single, combined, early, combined early) enforce it, so a
  non-Motor PO is refused on the server. The chain rows take `receiveAllowed`.
- Inventory's **Delivered** stays as the fallback when receiving in Purchasing isn't possible.

Verified on the role harness: PO-MC0002 (Motor, Cash & Check Released, 2 pc held on the Office row),
PO-MC0003 (Motor, Plant Manager approved), PO-FAN0002 (Fans). The Motor Controller head saw Purchasing
with the two Motor POs only, no amounts, and only the two receive buttons; Goods arrived on PO-MC0002
picked the Office row and confirmed the hold (released by Marco Dela Cruz); Receive & Add Stock on
PO-MC0003 completed it (stock 2 → 5); the Inventory list emptied. The Warehouseman still saw and could
receive the Fans PO. Role-harness table clean.

## 2026-12-01 · Receipt Generation: the updated BIR Sales Invoice template (withholding tax on the SI)

The owner, for BIR's updated Sales Invoice requirements, uploaded
`bir-receipts-template_updated12012026.xlsx` (*"There a change in SI Tab and Input Tab"*), with a sample
showing the SI's bottom figure as the amount after withholding tax.

- The uploaded file replaces `templates/bir-receipts-template.xlsx` (the root upload is removed). What
  changed in it:
  - **SI K18** — new: `=Input!B15`, the **Less Withholding Tax**;
  - **SI K20** — the bottom line is now `=SUM(K14)-K18`, **Total Sales less the withholding tax** (it was
    `=K14`, the Total Sales);
  - **SI column A** — the upload had it at 8.453125 stored (≈ 7.82 shown); the owner: *"set it back to
    7.86"* — 8.4921875 stored, as since #585. The only byte changed in the uploaded file.
  - **Input** — the same cells and formulas; only formatting was re-saved.
- Nothing in the code changes: the generator fills the Input sheet and computes every print-sheet
  formula from the template itself, so K18 / K20 come out right on their own. Row heights, column
  widths, page setup and printer settings stay exactly the uploaded file's (the existing test).
- Tests: the evaluator reproduces Excel's cached K18 / K20 on the template's own sample (₱62.50 /
  ₱6,937.50); a filled workbook prints K18 ₱1,000 and K20 ₱111,000 on ₱112,000 at EWT 1%.

Verified: the Century Park order (Total ₱65,460.02, VAT ₱7,013.57, EWT 1%) → SI K18 ₱584.46, K20 ₱64,875.56.

## 2026-11-27 · Admin → Users: allowed locations per user

The owner: *"add a geolocation in each user so I can limit in a specific location the usage of the app.
Once no coordinate is set user can use it anywhere, once coordinate is set user can use it in the
specific location."* Clarified: a **radius per user** (default 300 m), **several locations** per user,
the **whole app blocked** outside them (or with location off), **admins always exempt**.

- Admin → Users → **Allowed locations**: every user with where they can use the app. **Set location** /
  **Edit locations** → name, latitude, longitude, radius (default 300 m), **Use my current location**,
  add / remove rows → Save. **Remove** clears them. Admins show "Anywhere (admin)" with no button, and the
  server refuses a location on an admin.
- A user's own locations override the company geofence (Admin → Location); with none, the company
  geofence applies when it is on, otherwise anywhere (`gateLocationsFor`, lib/geofence — tested).
- It uses the existing location gate: outside every allowed radius, or with location denied /
  unavailable, the app shows *Location restricted* with Retry / Sign out. The gate now also looks again
  every 5 minutes while the app is open, and blocks if the user has clearly moved outside (a momentary
  loss of signal does not block).
- Stored in AppSetting `user-geofence` (`{ userId: locations[] }`) — no migration. `saveUserGeofence`
  (admin/actions), `UserLocationsCard` (admin/users).
- Like the company geofence, the check uses the device's reported location in the browser, so it can
  be defeated by someone faking their GPS; it stops ordinary use away from the site.

Verified on the role harness (Playwright faking positions): admin set Willy Ho (Warehouse) to "Plant",
300 m, with Use my current location → Willy at the plant: app opens; 9 km away: *Location restricted*;
location denied: blocked; Allan Ramos (no location) 600 km away: app opens; admin always opens; after
**Remove**, Willy far away: app opens.

## 2026-11-27 · Inventory: the Motor Controller head presses Delivered — on Motor Controller's own lines only

The owner, on the "Bought — in stock but not usable yet" box: *"allow motor controller head to press
the delivered button but limited to items requested by motor controller department only"*.

- Each held line is traced to who asked for it: its PO → the request(s) carrying that PO (a combined
  PO's members too) → those whose lines carry the item's SKU (every request on the PO when none
  records it). `holdDeptsFor` (awaiting-delivery-data), `holdRequestDepts` / `canConfirmHold`
  (lib/awaiting-delivery) — unit- and DB-tested.
- The **Motor Controller head** sees **Delivered** (and a tick box for the bulk Delivered) only on lines
  every one of whose requests is Motor Controller's. A line shared with another department, or whose
  request can't be found, stays with the Warehouseman. **Not delivered** stays admin only.
- The rule lives in `lib/catalogue-access` (`confirmDeliveryDepts`, `canConfirmAnyDelivery`,
  `canRemoveUndelivered`) and the capability grid (new rows; the Motor Controller head added as a
  person — the only moved cells are the new rows). The server action applies the same rule: other
  lines are skipped, and a request for none of one's own is refused.
- The role harness gains a Motor Controller head ("Marco Dela Cruz").

Verified on the role harness: PO-MC0001 (Motor Controller, control box) and PO-FAN0001 (Fans, push
button) both held — the Motor Controller head saw Delivered on the control box only and confirmed it
(released by Marco Dela Cruz; the Fans line still held); the Warehouseman saw both; Sales neither.

## 2026-11-26 · Receive & Add Stock: a held Office line is added to stock only once

From the owner's Stock value check (the jump itself was a THHN wire's cost; the owner found it):
*"add to stock only once"*.

- Cash & Check Released files a Motor Controller / Office line under the **Office** row; Receive & Add
  Stock (no department to go on) picked the **Plant Warehouse** row of the same SKU. That row had no
  hold, so Receive added the goods again while the Office hold stayed — the PO in stock twice.
- Receive now confirms the held row of the same SKU instead of adding to the other row
  (`remapToHeldRows`, lib/awaiting-delivery; unit- and DB-tested). Rows without a SKU, and SKUs with no
  held row, are left as the Warehouseman chose. Earlier double counts are not undone automatically.

Verified (DB test): a Motor line held on the Office row (10 pc), received onto the Plant row — nothing
added on the Plant row (3 stays 3), the Office hold confirmed, Office 10.

## 2026-11-25 · A split MRF no longer reads "Cancelled" because one of its requests was cancelled

The owner, on MRF #0624 (Motor Controller): *"MRF is cancelled but PO is completed. Please check"* —
the MRF card's badge read **Cancelled** while Phase 4 showed its POs **Completed**.

- Cause: the MRF was split across suppliers into three purchase requests. The card's badge follows
  ONE linked request, and the order page took the last one raised — here a cancelled split. The MRF
  itself was never cancelled (its Release To Requestor button was still showing, which a cancelled MRF
  hides).
- Now a split MRF follows its newest **live** request; a cancelled / rejected one is used only when
  every request of the MRF was dropped (`linkedPrByMrf`, lib/mrf-linked-pr, tested). The same fix in
  My Dashboard's Materials feed, which read the same last request ("Purchased — received into stock").
- No data changed: the MRF, its requests and stock are as they were — only which request the badge
  follows.

Verified on the role harness: MRF #0624 with two Completed splits and a newer Cancelled one — the card
reads **Completed**.

## 2026-11-25 · Release to requestor: a readable reason when bought stock isn't usable yet

The owner, pressing **Release & Deduct From Stock** for SPIRAL WRAP CS-08 (WHITE) on an MRF whose PO was
still *Awaiting approval · Logistics*: *"error when release and deduct from stock button is pressed"* —
the screen showed Next's production paragraph ("An error occurred in the Server Components render…").

- Cause: the bought quantity went into stock at Cash & Check Released, held as **not usable** until the
  Warehouseman's Receive & Add Stock (#632, the owner's rule: no MRF release from it). The issue guard
  refused, correctly — but it THREW, and production redacts a thrown message.
- `releaseMaterialToRequestor` now checks first and RETURNS the refusal (lib/action-result): *"SPIRAL
  WRAP CS-08 (WHITE): 1 pc in stock is not usable yet — bought on PO-…, still awaiting the Warehouseman's
  Receive & Add Stock. Release it once the goods are received (or untick this line)."* Nothing is
  written; the panel stays open with the reason under the button.
- The Release panel warns on the line before anyone presses: *"⚠ 1 pc of this is bought but not usable
  yet — awaiting the Warehouseman's Receive & Add Stock."* (the order page now carries each item's held
  quantity).
- The rule itself is unchanged: other lines release as before, and once the PO is received (or the
  goods confirmed **Delivered** on the Inventory page) the line releases normally.

Verified on the role harness: CONTROL BOX (3 pc, all held on PO-AFBM20260001200) + IDEC PUSH BUTTON (6 pc
free) on MRF #0921 — the panel warned on the control box; Release refused with the sentence above,
stock and MRF untouched; unticking it released the push button (6 → 3), MRF *partial*.

## 2026-11-25 · Release to requestor: each line's stock item is chosen automatically

The owner, on an MRF's **Release to requestor** panel (every line on "— skip —", *"no SKU on this
line"*): *"automatically show control box 300 x 250 x 150 in the dropdown instead of manually choosing
in the dropdown list. Do this to all the item to be released and add to stock."* (Approving this change
to the frozen Phase 3 release panel.)

- Cause: the panel looked the SKU up on the whole line, `3 pc · CONTROL BOX 300 X 250 X 150`. With the
  quantity still on the front no item name could ever match, so no line had a SKU and nothing was
  pre-selected.
- Now the quantity and unit are taken off first (`itemNameOfLabel`, lib/stock-line-match): the item's
  name finds its SKU, the SKU picks the stock row (Plant / Office by the department, as before). Still
  **SKU only** — an item no inventory row carries, or one with no SKU, stays on "skip" and says so.
- The same panel serves every "add to stock" flow (Receive & Add Stock on a PO, a combined PO, the
  order's stock release), so all of them use the same lookup. Receive already passed the request
  line's recorded SKU; this adds the name lookup where none was recorded.

Verified on the role harness: MRF #0921 with CONTROL BOX 300 X 250 X 150 and IDEC PUSH BUTTON … RED
(both in the Plant Warehouse with a SKU) plus a hand-typed line — the Warehouseman's Release panel
opened with both items chosen (SKU ELE000123 / ELE000124 · Plant Warehouse); the hand-typed line on
"skip".

## 2026-11-25 · Orders: "Possible duplicate request" notice, with a Not a duplicate button

The owner: *"In Orders workflow add a notification for duplicate material request. Notification will
show the original MRF or Purchase Order number, date and time of first request. Show this … to
purchaser, payment approver and admin. Once user has checked, the user has the option to press the
button to confirm that it is not a duplicate order."* Clarified (approving this addition to the frozen
Phase 4 purchasing card): **same item, same order** (by SKU, else by name; any department; cancelled
and rejected requests don't count); **any quantity**, both shown; on the **order's Phase 4 card, the
Purchasing workspace, My Dashboard and the alarm**; **warning only**.

- An open purchase request that asks again for an item an earlier MRF / request on the same order
  already asked for shows an orange box: *"BOLT M10 × 40 (10 pc here) — first requested on MRF #0911 ·
  PO-DUP0001 · Nov 21, 2026, 9:15 AM (4 pc, Fans & Blower)"* — the earliest request, its PO number(s)
  when it has one, its date and time, its quantity and department.
- **Not a duplicate** (Purchaser / Payment Approver / admin, server-checked) stamps who and when on the
  request (`chainLog.not_duplicate`), logs it, and the notice goes away everywhere. Nothing is blocked.
- Requests of the same MRF (a requisition split across suppliers) are one request, never duplicates of
  each other. Completed / rejected / cancelled requests are not flagged; a cancelled MRF or a
  rejected / cancelled request is never "the first request".
- My Dashboard: a Purchasing task per flagged request, opening the request on the order. The alarm:
  "Possible duplicate request — check and confirm", joined to the order's entry when it already rings,
  opening Phase 4 (the card now has `id="phase-4"`). Both follow the go-live and notification-baseline
  gates.
- Only those three roles see it. The Purchasing workspace, the dashboard and the alarm read one cached
  list (2 min; cleared the moment someone confirms) — so a brand-new duplicate can take up to two
  minutes to show there; the order page checks live. Combined-PO cards don't show the box.

`lib/duplicate-requests.ts` (tested), `lib/duplicate-requests-data.ts` (`duplicateFlagsFor`,
`openDuplicates`), `confirmNotDuplicate` (orders/actions), `DuplicateNotice` (orders/[id]),
`PurchasingChain` `duplicates` prop.

Verified on the role harness: MRF #0911 (Fans, 4 pc BOLT M10 × 40, PO-DUP0001) then MRF #0912 (Duct,
10 pc of the same + a washer) — the Purchaser saw the box on #0912 only (the washer not flagged), on the
order and in Purchasing, a dashboard task and the alarm; the Warehouseman and Sales saw nothing. The
Payment Approver pressed **Not a duplicate** → stamped "Rey Gil", activity logged, the box, the task and
the alarm all gone.

## 2026-11-25 · Inventory: Delivered / Not delivered on several lines at once

The owner, on the "Bought — in stock but not usable yet" box (63 lines): *"add an option to press
multiple delivered button and not delivered button"*.

- A tick box on every line, a **select-all** box in the header, and clicking a **PO number** ticks (or
  unticks) every line of that PO.
- With lines ticked: **Delivered (N)** (Warehouseman / admin) and **Not delivered (N)** (admin), each
  confirmed once, then *"N lines marked delivered"*. Lines someone else handled in the meantime are
  skipped and counted.
- Same rules as the single buttons (lib/awaiting-delivery): Delivered marks each hold so the PO's own
  Receive won't add it again; Not delivered takes the quantity back out of stock. One activity-log
  entry per batch, naming the POs. The single per-line buttons stay.

`confirmAwaitingDeliveries` / `removeUndeliveredStocks` (inventory/actions — the single actions now
call them), `AwaitingDeliveryPanel`.

Verified on the role harness: three lines on PO-BULK1 / PO-BULK2 — the Warehouseman clicked PO-BULK1 →
2 ticked → **Delivered (2)** → both released, stock unchanged; the admin ticked all → **Not delivered** →
the last line taken back out (3 → 0).

## 2026-11-24 · Inventory history: the admin can unrelease an item issued / released on an MRF

The owner, on an item's Stock movements: *"For admin only, add an option to unrelease the released
item. Once unreleased button is pressed, item count will be updated and returned to inventory count.
Mrf, order number and workflow will also be updated."* Clarified (approving this change to the frozen
Phase 3 MRF data): the button on the **Inventory history row**; the admin **chooses the quantity**; the
MRF line goes **back to waiting**; a department's **receipt confirmation is cleared**.

- On every **Issued on MRF** / **Released on MRF** row, the admin sees **Unrelease** → a quantity (default:
  what is still out of that movement) → **Return to stock**.
- **Stock:** the quantity comes back in — a row *Unreleased — returned · Back from Duct (admin)* with the
  same MRF / order reference. Never more than went out: repeated unreleases are counted against the
  movement, and the row reads *Returned to stock* once all of it is back.
- **MRF on the order:** an item **issued from stock** goes back to *waiting for the warehouse* (part of
  it → the rest stays issued, the returned part waits; identical waiting lines merge); a **released**
  (bought) item has its released count lowered — *awaiting release* again. The MRF status follows
  (Issued / Completed → Partial) and the "<Dept> Request Received" confirmation is cleared, so the
  department confirms again when it is handed over again.
- A Fans → department **stock transfer** booked on the issue is reversed with an offsetting entry.
- The MRF line is matched by the item's name, then its SKU; when it can't tell between different
  articles it refuses rather than guess. Logged in the activity log. Admin only (server-checked).

`lib/mrf-unrelease.ts` (tested), `adminUnreleaseMrfMovement` (orders/actions), `UnreleaseButton`
(inventory/history); `classifyMovement` reads the return; `loadStockHistory` carries what is still out.

Verified on the role harness: MRF #0901 (2 pc issued, completed, confirmed by the Fans head) — unrelease
1 → stock 10 → 11, MRF *partial*, confirmation cleared, 1 issued + 1 waiting; unrelease the other →
stock 12, row reads *Returned to stock*. MRF #0902 (1 pc released to Duct) → stock 5 → 6, line awaiting
release, MRF *partial*. The Warehouseman sees no Unrelease.

## 2026-11-24 · Purchasing: the admin can change a request's department

The owner, with an MRF raised under **Office** that belongs to **Motor Controller**: *"allow admin to
change the department in pending, approved, budgeted tab"* — and, asked, chose to **change both** the
purchase request and the MRF on the order's Materials tab. (Owner-approved change touching the frozen
Phases 3 & 4 data.)

- On a request card in Purchasing (Pending / Approved / Budgeted), the department name is a dropdown
  for the **admin** (Fans & Blower, Duct, Accessories, Motor Controller, Office). Picking one asks to
  confirm, then moves the request.
- An order's MRF moves with it — the request's `dept` and the MRF's `dept` in the order workflow — so
  the department head who sees it, the stock-location rule and the job-order costs follow the new
  department.
- Not offered on stock top-ups (no department) or on rejected, cancelled or completed requests; the
  server refuses non-admins and closed requests. Each change is logged (*Department changed Office →
  Motor Controller — MRF #0675 — order*).

`adminChangePurchaseDepartment` (orders/actions), `AdminDeptChange` (purchasing/admin-pr-manage).

Verified on the role harness: an Office MRF #0675 (Approved) — the admin picked Motor Controller →
the request and the order's MRF both read `motor`; the card header now shows Motor Controller; the
Purchaser sees no dropdown.

## 2026-11-21 · Admin → Catalogue: Motor controller prices, editable

The owner, on Admin → Catalogue and a quotation's Motor Controller line (DOL · 3-phase · 220 V · 1.5 HP
→ ₱11,653.60): *"add an option in 1st picture so I can update the motor controller price in 2nd
picture"*.

The starter / VFD prices were tables inside the quotation builder, so changing one needed a deploy.
They now follow the motors:
- **New card on Admin → Catalogue — "Motor controller prices".** **Add 80 motor controller prices**
  copies them in: DOL by phase/voltage (1-phase 220 V; 3-phase 220 V, 380/400 V, 440 V) × 0.25–7.5 HP,
  Y-Delta 220 / 440 V and Y-Double Y 380/400 V × 5–50 HP, and VFD 1–150 HP. **Show controller prices**
  filters the list to them; each is edited with **Edit** (or in bulk with the Excel / CSV round trip).
- Prices are **net, before VAT**, as the tables were — the quotation adds VAT (₱10,405 → ₱11,653.60).
- **Safe to press again:** creates only, never overwrites an edited price.
- The quotation reads the catalogue first and falls back to the old table for any row that is missing
  or zeroed, so nothing changes until a price is edited. Sizes / voltages that aren't sold still have
  no price, whatever the catalogue holds.
- Codes are `MTR-CTRL-…` (e.g. `MTR-CTRL-DOL-3PH-220V-001.50HP`), inside the motors' `MTR-` prefix, so
  they ride the motor price map and stay out of the shop and the website price list exactly as motors
  do. Family MOTOR (no migration). The "Motor prices" counter now leaves controllers out.

`lib/motor-controller-prices.ts` (tables moved out of the builder, catalogue rows, catalogue-first
prices — tested to the peso against every table entry); `seedMotorControllerCatalogue` (sharing the
motor seed's create-only logic); `ControllerSeedButton`.

Verified on the role harness (admin): the card read *0 of 80*; **Add** → 80 rows; **Show controller
prices** listed them; **Edit** on DOL 3-phase 220 V 1.5 HP saved ₱11,000 on the active default price
row the quotation's motor price map reads.

## 2026-11-21 · The Warehouseman receives as soon as the goods arrive — "Goods arrived — Receive now" and Delivered

The owner: *"Is there a way where warehouseman can bypass all approvers and press receive and add to
stock button?"* — then chose *"option 1, optionally with option 2 as a shortcut on the Inventory
page"*: confirm the delivery early while the PO's other steps carry on, plus **Delivered** on the
Inventory page. (A change to the frozen Phase 4 chain, approved by the owner.)

**On the PO — Goods arrived — Receive now** (single and combined POs)
- Offered to the Warehouseman (and admin) from **Cash & Check Released** until the Plant Manager's
  final approval (at Plant Manager approved the ordinary Receive is already open). Never for an Office
  bought-in requisition — those go to the client, not the shelf.
- It is the ordinary receive panel: the stock held since cash release becomes usable, anything that
  wasn't added then goes in now, and the quantities can be corrected (a short delivery stays held).
- **The PO does not jump ahead.** Hand-off, logistics, Item bought, the checks and the voucher
  reconciliation still happen; nobody's sign-off is faked. The card and trail say *Goods arrived —
  received into stock early (the remaining steps carry on) — Willy Ho*.
- **At the Plant Manager's final approval the PO completes on its own** — received by the Warehouseman,
  on the early date. No second Receive to press.

**On the Inventory page — Delivered** now on every "not usable yet" line, not only short-delivery
leftovers. The confirmed hold is marked, and the PO's own Receive later counts it as already in stock —
nothing is added twice.

Guards: the early stamp (`chainLog.early_receive`) is not a chain step, so an admin roll-back keeps it;
Cash & Check Released pressed again after a roll-back adds nothing for goods already received.

`lib/early-receive.ts` (tested); `receivePurchaseRequestEarly` / `receiveCombinedPOEarly`; the `plant`
step completes an early-received PO; `DELIVERED_MARK` + `planConfirm` counting confirmed holds
(`lib/awaiting-delivery`, tested, incl. against Postgres).

Verified on the role harness: PO A (10 pc, 3 on hand) — cash released → 13 on hand, 10 held; the
Warehouseman pressed **Goods arrived — Receive now** → held 0, PO still at *Cash released*; jumped to
*Warehouseman received*, the Plant Manager's final approval → **Completed**, received by Willy Ho, on
hand still 13. PO B (20 pc) — **Delivered** on the Inventory page → usable; the PO's ordinary Receive
later → Completed, on hand still 20.

## 2026-11-21 · Stock availability & issue: Office / Plant Warehouse chosen automatically

The owner, on an MRF's *Stock availability & issue* with every line reading "Office" while the
stock came from the Plant Warehouse: *"what is the meaning of office and plant warehouse
dropdown?"* — then *"can we do this automatically to show where the stock is available and choose
the location only when both plant and office has available stock?"*

For Motor Controller and Office requests (the departments that may take from either place):
- Stock in **one** place → that place is used and shown on the line; **no dropdown**.
- Stock in **both** places → the dropdown, Office by default, as before.
- Neither → no dropdown; the line reads out of stock.

It also fixes a quiet miss: an item with an **empty Office row** and stock in the plant used to read
*out of stock* (the default Office row was the one looked at) and could be sent to purchasing. It
now finds the plant's stock. Fans & Blower, Duct and Accessories are unchanged — Plant Warehouse
only, never Office, no dropdown.

UI only: the screen chooses which stock row an Issue deducts; the issue actions, who may issue and
the location guard on the server are unchanged. `issueLocationChoice` in `lib/stock-location.ts`
(tested), used by `orders/[id]/mrf-stock-check.tsx` and `requisitions/requisition-stock-check.tsx`.

Verified on the role harness (a Motor Controller requisition): pulley stocked only in the plant →
*Plant Warehouse · 18 pc available*, no dropdown; motor in both → dropdown on Office; bearing with
Office 0 / plant 4 → *Plant Warehouse · 4 pc available*, no dropdown.

## 2026-11-20 · Bought items go into stock at Cash & Check Released — not usable until the Warehouseman's Receive

The owner, after PO-1075 needed an admin to press every role before its items reached inventory:
*"Is it possible that once I pressed the Cash & Check Released button purchased item will be added to
inventory but warehouseman should press the Receive & Add to stock button to confirm the delivery of
the item?"* — chose **Option B** (in stock straight away) *"but there must be a message in the bought
and added item that it can only be usable once warehouseman press the received … button. By this
everyone will see the notification and can notify the warehouseman."* Clarified (approving this
change to the frozen Phases 3 & 4): usable on **Receive & Add Stock**; a **short delivery** keeps the
missing quantity in stock, still not usable; a line with **no inventory item for its SKU** is added on
Receive as before; until confirmed it is blocked from **MRF issue / release, counter sales, Check
availability and the covered-by-stock rule**.

**What happens now**
- **Cash & Check Released** (single or combined PO) adds each PO line to its inventory item's on hand
  — matched by SKU only (the line's, or the request line it was drafted from), the location picked
  the way Receive pre-selects it, units agreeing. The ledger reads *Bought — PO-… (Cash & Check
  Released) · not usable until Receive & Add Stock*. Office bought-in requisitions (they go to the
  client) and anything uncertain are left for Receive.
- That quantity is **held** — an active reservation tagged *PO-… · awaiting delivery confirmation* —
  so every "free" figure already excludes it: MRF / requisition pickers, the Sales "Check
  availability" search, counter sales, the storefront, and the Purchasing covered-by-stock rule. The
  stock ledger itself refuses to issue out of it (*Only 3 pc … is usable — 10 pc not usable yet …*).
- **Everyone sees it:** an amber **"Bought — in stock but not usable yet"** panel on the Inventory tab
  (item, quantity, PO, since), a chip on the item's row, and *· 10 not usable yet* beside the stock
  figure in Purchasing, the MRF / requisition stock checks and Check availability.
- **Receive & Add Stock** confirms instead of adding again: what arrived releases the hold; only
  extra quantity, or lines that weren't added at cash release, are added. **Short delivery** (8 of 10):
  the 2 stay in stock, still held, marked *short delivery — the rest still to arrive*; the Warehouseman
  (or admin) presses **Delivered** on the Inventory panel when they come, or an admin presses **Not
  delivered** to take them back out.
- **Rolled back** to before cash release, **cancelled** or **deleted**: whatever is still held comes
  back out of stock. A hold can't be released or edited away from the reservation list.
- POs already past cash release before this shipped have nothing held — their Receive adds stock
  exactly as before.

**Worth knowing:** held stock is in on hand, so the inventory value includes it from cash release. A
physical count typed in as an adjustment while goods are still held would remove them from on hand —
confirm or remove the holds first.

No database change: the hold is a `StockReservation`. `lib/awaiting-delivery.ts` (rules, tested),
`lib/awaiting-delivery-data.ts` (tested against Postgres), wired into `advancePurchaseRequest`,
`advanceCombinedPO`, `receivePurchaseRequest`, `receiveCombinedPO`, `adminRollbackPurchase`,
`cancelPurchaseRequest`, `deletePurchaseRequest`; the issue guard in `applyStockChange`; Inventory
`confirmAwaitingDelivery` / `removeUndeliveredStock` and `AwaitingDeliveryPanel`.

Verified on the role harness: Payment Approver released cash on a 10 pc PO (3 already on hand) → on
hand 13, 10 held; the Inventory panel showed it to Sales, Purchaser and admin; Check availability
answered 3 available · 10 not usable; the Warehouseman received 8 → PO completed, on hand still 13,
2 held as a short delivery; **Delivered** released them.

## 2026-11-14 · Purchasing · Approved: lines free stock already covers are left off the PO

The owner (approving this change to the frozen Phase 4): *"In approved purchasing tab, if requested
number of item is greater or equal in available stock in inventory, show the row so it can be
purchased or included in purchase order. If requested number of item is lesser than the available
stock in inventory, remove the row so it will not be included in the purchase order."* Clarified:
**hide, auto-return**; a line that stays is bought at its **full requested quantity**; measured
against **free stock** (on hand − reservations); applies to order MRFs, department requisitions,
replenishment top-ups and combined POs.

- On a request in the **Approved** tab (approved, not yet budgeted), a line whose requested quantity
  is **below** the free stock is greyed and struck through with *Covered by stock — 100 pc free · not
  purchased*. Equal or more stays purchasable, as the owner put it ("greater or equal").
- **Create Purchase Order** drafts only the purchasable lines (SKUs kept aligned). When every line is
  covered, the card says *nothing to purchase; issue it from the warehouse* and offers no Create PO.
- **Combine builder:** covered lines are struck through and left out of the new combined PO; a
  request with nothing left to buy can't be ticked; a suggested combine that free stock reduces to one
  request says so instead of opening.
- **A combined PO already saved** in the Approved tab is **flagged, not changed**: *Covered by stock —
  N free · consider removing*. Taking a line off a saved PO is the Purchaser's Edit (and an amount
  change at Voucher ready sends it back for approval), never done behind their back.
- **Nothing is deleted.** The line stays on the request; when free stock drops to the requested
  quantity or below, it is purchasable again on its own. The warehouse issues covered lines from stock
  as before (the MRF handshake is unchanged).
- **Never hidden on a guess:** no inventory item with the line's SKU, an unreadable quantity, or
  different units on the two sides (2 sheets vs 50 kg) → stays purchasable.
- Pending, Budgeted and later tabs, and the order page's Phase 4 card, are unchanged.

`lib/stock-covered.ts` (tested), used by `orders/[id]/purchasing-chain.tsx` and
`purchasing/combined-purchasing.tsx` (`coverByStock`, switched on by the Purchasing workspace);
`CombinableItem` now carries `itemSkus`.

## 2026-11-13 · Sales Dashboard: "Sales this month" opens the monthly sales history

The owner: *"Make the sales this month tile clickable, once click it will show the monthly sales
history with text and graph."*

- The **Sales this month** tile is now a link (*View monthly history →*) to `/dashboard/sales-history`.
- **In words:** this month so far (amount, number of sales, who leads); last month's close and the
  share of it reached so far; the best month on record; the last 12 complete months' total and
  monthly average; year to date against the same months last year.
- **Graph:** sales per month as bars (12 months / 24 months / All), each labelled, the month in
  progress lighter, a dashed line at the average of the months shown.
- **Table:** every month from the first sale, newest first — sales, change vs the prior month (the
  month in progress says *in progress* rather than a misleading drop), orders, counter sales, the
  month's top salesperson, and **Deals →** opening the WON sales report for that month.
- One rule for the tile and the page: `quoteSaleEvent` / `counterSaleEvent` in
  `lib/monthly-sales.ts` (a confirmed quotation's payable total on its payment / PO date; a completed
  counter sale on completion). The dashboard now uses them too, so this month's bar always equals the
  tile. Test mode's cutoff applies as on the dashboard; shop-floor (client-restricted) roles are sent
  back, as they don't see the tile either.

Read-only — no workflow, figure or permission changes. `lib/monthly-sales.ts` tested.

## 2026-11-13 · An approved supplier price reaches the Inventory item: a Price movements row, unit cost = highest

The owner, on Inventory · History · MS PLATE 3/16" (4.0mm) · Price movements: *"price movement is not
updating when I approve the price change"* — and chose **"Row + unit cost = highest"**: list the
supplier price change there, and set the item's unit cost to the highest supplier price after the
change (TKL ₱3,865 vs Metal Exponent ₱3,800 → unit cost ₱3,865).

**Why it didn't show.** Approving a Products change wrote only `Product.suppliers`. Inventory's price
history logs `StockItem` price writes, and nothing touched the stock item — so the approval never
reached its Price movements, and its unit cost stayed where it was.

**Now.** When a supplier price change is applied — the Admin / Payment Approver **approving** a
proposed change, or saving / adding a product themselves — every active inventory item of the same
name (the join the PO price catalogue already uses) gets:
- a **"Supplier price"** row in Price movements: *Supplier price: TKL Steel ₱3,800 → ₱3,865 · unit
  cost = highest supplier price (₱3,865)*, Changed by = who proposed it, Approved by = who approved
  it (blank for the owner's own save);
- its **unit cost set to the highest supplier price** on the product after the change. The selling
  price is not touched.
- The row is logged even when the unit cost was already the highest (the supplier prices still
  moved). Nothing is logged for a change that moves no supplier price (a rename, a note).
- Safeguards: the unit cost is **kept** (and the row says why) when Products and Inventory count in
  different units (a per-kg price is not a per-sheet cost), or when no supplier is priced.
- A rejected or still-pending change does nothing to the item. The Excel product import is unchanged.

The inventory unit cost is what stock is valued at and what in-house transfers / P&L cost read, so
those follow the approved price from now on. Same authority as before: only the Admin / Payment
Approver can set an inventory price, and only they approve a product change.

`lib/supplier-cost-sync.ts` (the rule, tested), `lib/supplier-cost-sync-data.ts`, wired into
`approveProductChange` / `updateProduct` / `createProduct`; `PriceSource` gains `"supplier"`.

## 2026-11-07 · The department head is told when their job order is issued

The owner: *"Once issue job order button is pressed. Notify in pending my action of the corresponding
head that the job order is issued"* — *"just notify the department head that there is a job order"*,
on the dashboard **and** the alarm, for **every** issue (the first release and later top-ups).

- As soon as a department's job order is issued, its head (Fans & Blower / Duct / Accessories / Motor
  Controller production head) gets **"Fans & Blower job order issued"** in Pending Your Action and on
  the approver alarm, opening the order at Phase 2. The wording says where the order is:
  *— awaiting Plant Manager to receive* before the Plant Manager's "Job Orders Received",
  *— start production* after it. It clears when the head presses **Start production**.
- A department issued later, while the order is already in production, tells its head the same way.
- The order-level "Start production" line is dropped for a head who has the notice — it says the same.
- Read-only: who acts and the order of steps are unchanged (the frozen Phase 2 actions untouched).

`issuedJobOrderNotices` in `lib/job-order-tasks.ts` (tested), used by `lib/my-dashboard.ts` and
`lib/pending-approvals.ts`.

Verified on the role harness (a Fans & Blower head): after the Engineer pressed **Issue Job Order**,
the head's dashboard and alarm read *Fans & Blower job order issued — awaiting Plant Manager to
receive*; once received, *— start production* (and no separate "Start production"); once production
started, the notice was gone.

## 2026-11-07 · Approver alarm rings for job orders to create, approve or issue (fix to #624)

The owner: *"The latest feature we added for engineer was silently broken. Please investigate"* — then
*"Go"*.

**What was wrong.** #624 was asked to *notify* the Engineer and the admin when a job order must be
created, approved or issued. It put the tasks on My Dashboard (`lib/my-dashboard`) but not on the
**approver alarm** — the popup / sound / flashing tab every signed-in user polls on every page, which
is built separately (`lib/pending-approvals`) and only knew each order's single next step. So
Engineers and admins were never rung for a job order, and the Technical Head only once, for "Issue job
orders" at release. No error anywhere — the dashboard looked right, which is all #624 was checked
against. Reproduced on the role harness: the Engineer's dashboard listed *Approve Fans & Blower job
order* and *Create Motor Controller job order*; `/api/pending-approvals` returned neither.

**The fix.**
- The alarm now uses the same rule as the dashboard (`jobOrderTasks`): Engineers and admins are rung
  for every department's create / approve / issue; the Technical Head for issue. Each step passes the
  alarm's go-live and backlog gates against when it became due. The order-level "Issue job orders" is
  dropped where the department steps say it more precisely. A job order added (and awaiting approval
  or issue) while production is underway still rings; "Complete production" still doesn't.
- One alarm entry per order, its own step and its job-order steps joined, opening Phase 2. Entries now
  carry a `key` naming what is owed, and the alarm remembers keys rather than order ids — so when an
  order moves to a new step for the viewer (approved → now to issue) it rings again instead of being
  treated as already rung.

**And the missing "Create".** The owner, with the Engineer's dashboard: *"Create duct job order is
showing but create motor controller job order and create fans and blowers job order is not."* The
rule only asked for Create while the department was NOT yet issued — but a department can be issued
from its panel before any job-order document exists, and then nobody was asked to create one.
Reproduced exactly (Fans and Motor issued without documents → only "Create Duct job order"). Now a
needed department with no job-order document gets **Create** until that department's production is
finished, issued or not — on the dashboard and the alarm alike (one rule, `jobOrderTasks`). Orders
already in production whose departments were issued without a document will now show Create.

Verified on the role harness: with a Fans & Blower job order awaiting approval, the alarm feed gave the
Engineer and the admin *Approve Fans & Blower job order* (and *Create Motor Controller job order* on
another order); the Technical Head kept "Issue job orders"; Sales nothing. After the Engineer approved
it, all three got *Issue Fans & Blower job order* under a new key. With production underway and a
second, unapproved job order added, the Engineer was rung and the Technical Head was not. The popup
showed 4 orders waiting for the Engineer (was 2). An order in production with Fans & Blower issued and
no document now shows *Create Fans & Blower job order* on the Engineer's dashboard and alarm.

## 2026-11-07 · Request lines keep their own SKU — edits, splits and partial issues no longer shift codes

The owner, on PO-AFBM20260001051: *"Sku223 and sku253 is different in sku and description. I like to
know what happened"* — then *"Proceed to fix"*. (Fix to the frozen Phase 3/4 areas, approved.)

**What happened.** A request stores one catalogue code per line (`itemSkus`), aligned BY POSITION with
its lines, and the stored code wins over a lookup by name — for the SKU chip, the "N in stock"
count, the PO line's code (price / supplier matching) and the stock item **Receive & Add Stock**
pre-selects. Three writes rewrote the lines but not the codes:
1. **Admin Edit of the request lines** (`adminEditPurchaseRequestItems`) — the old codes stayed at
   their positions, so a changed line kept the code of what used to be there. Most likely the cause
   on 1051 (lines 2 and 5 wrong, 3 and 4 right). It also wrote no activity entry.
2. **Split for a second supplier** — the moved lines left their codes behind (none on the new request,
   the old ones misaligned on the original).
3. **Partial issue from stock** — one line became two (issued + shortfall) and every later code
   shifted down a line.

**The fix.**
- All three now keep the codes with their lines (`lib/item-sku-align.ts`, tested): an edit keeps the
  code of every unchanged line and looks up any changed / new line by its name (an old code is never
  carried onto changed text); a split moves each line's code with it; a partial issue gives both
  halves the line's code. Admin edits are now recorded (`purchase.edit_items`, removed / added lines).
- **"SKU doesn't match · was CON000223"** — on any request line whose stored code contradicts its own
  name (the name is a catalogue item with a different code), the card shows the warning and USES the
  name's code for the chip, the stock count, the stock check and the receiving pre-selection, so
  nothing is counted or received into the other item. A name the catalogue doesn't know can't be
  checked and is left alone.
- **Admin → Data check · "Request lines carrying another item's SKU"** — every request (and PO line)
  whose stored code contradicts its line, with **Correct** per request and **Correct all**: sets the
  code the name gives on the request and on its PO's lines (every member of a combined PO), recomputed
  on the server, recorded as `purchase.sku_repair`.

Verified on the role harness (stock seeded with DRILL BIT 8.5mm = CON000223, DRILL BIT 8.5mm - COBALT =
CON000300, CUTTING OFF BLADE 14"Ø = CON000254, HACKSAW BLADE = CON000253): a drifted request showed
"SKU CON000300 · SKU doesn't match · was CON000223" and "CON000254 · was CON000253"; Data check listed
both lines and **Correct** fixed them (then read Clear), logged. An admin edit changing one line and
deleting another saved `[CON000300, 10001]` and logged the edit; a partial issue (6 asked, 4 in stock)
gave `[10001, 10001, CON000254]`; a split moved CON000300 with its line.

## 2026-11-05 · Rush orders — flagged, shown everywhere, sorted first, stamped on the paper

The owner: *"Sometimes we have a rush client order. I need to show it to every role and every stage
of the workflow that it is a rush order."* Suggested first, then built on *"go"* with their answers:
the Sales in-charge requests, the Payment Approver **or** an admin approves; printed Job Order, MRF and
PO carry the stamp; one level (Rush); badges + rush-first sorting + a 4-hour alarm + a Management
tile; no suggested deadlines. (Badges, sorting and stamps across the frozen phases — approved; who
acts, the step order and the gating are untouched.)

**Marking it** — Phase 1 box, under the Client Due Date (`RushControl`):
- **Request RUSH** — the order's Sales in-charge (who prepared the quotation), with a reason. Shows
  "RUSH requested" (grey) and an **Approve RUSH request** task in the Payment Approver's / admin's
  Pending Your Action.
- **Approve RUSH / Decline** (optional reason), **Mark RUSH** directly, **Remove RUSH** (reason
  required) — the Payment Approver or an admin. A client due date is required to request, mark or
  approve. Any time until the order is closed.
- Stored as `classification.rush` (state, reason, who/when, append-only history), written with
  `jsonb_set` guarded on the state it was read in — it can't undo a workflow step or race another
  decision. Activity entries `order.rush.*`. No migration.

**Shown everywhere** — the red **RUSH · 3d left** badge (`RushBadge`, days to the client due date):
- order page header and every phase card (red border), for every role incl. the progress-hidden view;
- Orders list (sorted first);
- Pending Your Action on every dashboard (My Dashboard / Production Dashboard) — every task whose link
  is the order or one of its purchase requests; sorted first; **"Waiting 5h — RUSH"** once a rush task
  has waited 4 hours at its step; the Materials feed (sorted first);
- Purchasing — the order's group and any combined PO with a rush request (sorted first);
- Purchase Plan rows (first in every group);
- Team Calendar — a red "Rush orders — client due dates" list above the calendar (the calendar's
  schedules are typed in by people, so the dates sit beside it rather than as fake events);
- Management Dashboard — **Rush orders** tile (open · on time · late) and a list with the stage each
  is at and since when.

**Printed** — "RUSH ORDER — due Nov 8, 2026":
- Job Orders (all four departments) — in the sheet's print header, top right, red (`stampRushXlsx`):
  no cell, formula or protection touched; the HTML View fallback gets a banner;
- MRF print page — a red box under the title;
- PO — view, print page and .xlsx (the **Purchase Order** sheet only; never the BIR 2307), and there
  just **"RUSH"**, no date — the PO goes to the supplier (the owner: *"Put the word 'RUSH' but no
  date"*). A combined PO is stamped when any request on it is for a rush order.

**Pieces:** `lib/rush-order.ts` (states, who, days left, alarm, sort, stamp text — tested),
`lib/excel/rush-stamp.ts` (tested), `lib/rush-order-data.ts`, `orders/[id]/rush-actions.ts`,
`orders/[id]/rush-control.tsx`, `components/rush-badge.tsx`.

Verified on the role harness: Sales asked without a client due date → refused; with one → "RUSH
requested", and the Payment Approver's dashboard showed *Approve RUSH request*; approving lit the
header and all phase cards. Then: Sales' dashboard led with the order (*Waiting 15d — RUSH*); the
Payment Approver, Warehouse, Purchaser and admin dashboards led with its tasks and MRFs (client hidden
for the restricted roles); the Orders list put it first; Purchasing, the Purchase Plan and the Team
Calendar showed it; Management read *1 on time · 0 late*. The MRF and PO prints (PO: "RUSH" only), the PO .xlsx (PO sheet
only, not the 2307) and an Accessories Job Order .xlsx (and its View) carried the stamp. The Warehouse
saw the badge but no buttons; Remove needed a reason and cleared every badge; a second request was
declined with its reason; the history listed all five steps.

## 2026-11-05 · My Dashboard: job orders to create, approve or issue (Engineer and admin)

The owner: *"In Phase 2 of Orders Tab, notify Engineer Role and Admin Role, if they must create a job
order, approve job order or issue job order. Show it in My Dashboard Pending your action for engineer
role and Production Pending your action for admin role."*

- **Pending Your Action** now carries one task per Phase 2 department (Fans & Blower, Duct,
  Accessories, Motor Controller), naming the department's earliest outstanding step:
  - **Create … job order** — the paid quotation has items for the department, no job order yet;
  - **Approve … job order** — a job order there isn't approved yet (incl. one added after issue);
  - **Issue … job order** — every job order approved, the department not issued to production yet.
- For **Engineers and admins** (the admin's My Dashboard is the Production Dashboard). The Technical
  Head, who may also issue, gets the issue step. Only while job orders can still be issued (released →
  producing). Each opens the order at Phase 2.
- The order-level *"Issue job orders"* task is dropped for a viewer who gets the department tasks —
  they say the same thing more precisely.

Read-only: who may create, approve or issue is unchanged (the frozen Phase 2 actions untouched).
`lib/job-order-tasks.ts` (tested), used in `lib/my-dashboard.ts` with `quotationJobOrderDepts` over the
items the dashboard already loads — no new query.

Rendered on the role harness: an order with an unapproved Accessories job order and an approved,
unissued Motor Controller one showed *Approve Accessories job order* and *Issue Motor Controller job
order*; an order whose quotation has a motor controller and no job order showed *Create Motor
Controller job order* — for the Engineer and the admin; Sales and the Purchaser saw none.

## 2026-11-05 · Order workflow: "Total Material Purchase" in the Phase 1 box

The owner: *"In order workflow … in the lower left portion of the box. Put a word 'Total Material
Purchase' which shows the total amount of materials purchased specific to that client order."*
Answers to the clarifying questions:

- **Which POs:** approved and budgeted — every PO on the order once it is in Purchasing's Approved or
  Budgeted tab, through bought and received (`statusBucket` "approved", COMPLETED included). Pending
  (incl. a department request the Payment Approver hasn't approved), rejected and cancelled don't count.
- **Amount:** the PO total as printed (VAT-inclusive), before EWT.
- **Combined PO** shared with other orders: only this order's lines, at the PO's prices (matched by
  SKU, else description). Wholly this order's: the whole PO, once.
- **Who sees it:** admin and the Payment Approver only.

Shown under the Phase 1 sign-offs: *TOTAL MATERIAL PURCHASE · ₱13,333.78 · 3 approved / budgeted POs ·
PO total, before EWT* ("No approved purchase order yet" when there is none). A read-only figure — the
Phase 1 sign-offs and gating are untouched. `lib/order-material-purchase.ts` (tested); the page reads
the order's purchase requests it already loads, so no new query.

Rendered on the role harness (an order with two approved single POs ₱10,000 + ₱1,000, a cancelled
₱999 PO, a request with no PO yet, and a combined PO shared with other orders where this order asked
for 4 of its GI sheets at ₱583.444): ₱13,333.78 from 3 POs for admin and the Payment Approver; not
shown to the Purchaser, Accounting or Sales.

## 2026-11-03 · Purchasing: a combined PO sent back can be approved again

The owner: *"I cannot approve some PO."* Combined PO-AFBM20260000995 (VIS Industrial Corp, 3 Fans &
Blower MRF requests) sat at **AWAITING APPROVAL · Payment Approver** after an amount change at Voucher
ready sent it back (₱165,693.27 → ₱99,628.45), and **Approve Purchase** did nothing: press it, the
card came back unchanged. (Fix to the frozen Phase 4 area, raised by the owner.)

Why: the send-back returns a department / MRF request to **APPROVED with `approve_po` cleared**, so
the step it waits at is `approve_po` — and `advanceCombinedPO` had no case for `approve_po` in its
switch. It wrote `status: "APPROVED"` (the status it was already at) and no chain log, so nothing was
recorded and the card kept asking for the same approval. The single-request path (`advancePurchaseRequest`)
has always handled it; only the combined one did not.

- **`approve_po` / `reject_po` (and `approve` / `reject`) on a combined PO are now recorded** — the
  sign-off, with the acting designation, goes into each member's chain log and an activity entry is
  written, as the single-request path does.
- **Members that came back at different statuses are approved together.** A combined PO can carry both
  kinds, and a send-back splits them: a department / MRF request waits at APPROVED, an order-linked one
  at PENDING_APPROVAL. The card (built from the anchor) offers one button, so the old "every member must
  be at this step's `from` status" check refused the mixed case with *"That step isn't available at the
  current status."* Each member now takes the shape of the decision its own status calls for — one
  decision by one person, every request on the PO.
- **Each member keeps its own chain log.** The other combined chain steps (sign, release cash, deliver,
  warehouse received…) copied the *anchor's* log over every member, overwriting what each of them
  carried — its send-back stamp, its own approval. They now merge into each member's own.

The rule and its shapes: `lib/po-edit-access.ts` (`awaitingPurchaseApproval`, `approveMemberFields`,
`rejectMemberFields`), beside `sentBackFields` so the way back stays in step with the way out, and
tested in `po-edit-access.test.ts`.

## 2026-10-30 · Purchasing: the Purchaser edits a PO through the Pending and Approved tabs

The owner: *"allow purchaser to edit purchase order, delete and modify rows in purchase order in
Purchasing Pending and Purchasing Approved Tab."* (Approved change to the frozen Phase 4 area.)

- Until now the Payment Approver's PO approval locked the PO to admins, so a PO in the Approved tab —
  e.g. *"Voucher ready — awaiting signing"* — showed no Edit for the Purchaser.
- Now the Purchaser gets **Edit** — supplier, terms, EWT, remarks and the lines (change, add, delete
  with ×) — on single and combined POs while the request is in the **Pending or Approved** tab:
  PENDING_APPROVAL, APPROVED, VOUCHER_READY. From **voucher signed** (Budgeted) on, admin only, as
  before. Accounting, Warehouse, Sales etc. never.
- An admin's reach is unchanged (a single PO any time; a combined PO until the voucher is signed). A
  single PO that never takes the Approver's PO approval (one linked to an order) keeps the reach the
  Purchaser always had.
- The catalogue-price rule still applies to every save (a different price needs a reason).

One rule for the cards and the server actions: `lib/po-edit-access.ts` (`canEditSinglePo`,
`canEditCombinedPo`, tested), used by `savePurchaseOrder`, `updateCombinedPO`, the single-PO card
(`purchasing-chain.tsx`) and the combined-PO card (`combined-purchasing.tsx`).

**An amount change at Voucher ready goes back to the Payment Approver** — offered, and the owner:
*"Please proceed with this."* At Voucher ready Accounting has already drawn the voucher and checks from
the PO's amount, and the next step is the Payment Approver signing them. So an edit (by anyone, admin
included) that moves the PO's total or net there (`sendsBackForApproval`):

- clears the Payment Approver's PO approval and the prepared voucher, and returns the request to the
  **Pending** tab awaiting **Approve purchase** — a department / MRF requisition back to APPROVED
  without `approve_po` (the Plant Manager's MRF approval stands); any other request back to
  PENDING_APPROVAL with the Approver's decision cleared. Then Accounting prepares the voucher afresh;
- on a combined PO, every request on it, together;
- stamps `chainLog.sent_back` (who, as what, when, net from → to), shown on the card's trail —
  *"Amount changed ₱1,189.29 → ₱991.07 after the voucher was prepared — sent back to the Payment
  Approver — Allan Ramos (Purchaser)"* — and an activity entry `purchase.sent_back`;
- is announced in the edit form before saving, the moment the amount moves (`SendBackNotice`).

An edit that leaves the amount alone (remarks, terms, a description) sends nothing back. A PO already
sent back can still be edited in the Pending tab (an existing PO only — a new one still waits for
approval). Check photos already attached stay on the request.

Verified on the role harness as the Purchaser: a single department PO, APPROVED and PO-approved, showed
Edit; deleting one of its two lines and changing the other's qty to 12 saved. Combined
PO-AFBM2026000770 at VOUCHER_READY showed Edit and saved qty 11 on both members. A PO at VOUCHER_SIGNED
showed no Edit; Accounting saw no Edit. Send-back, with POs at Voucher ready: a remark-only edit
showed no warning and stayed at Voucher ready; deleting a row on a single department PO showed the
warning (₱1,189.29 → ₱991.07) and saved it back to APPROVED with `approve_po` and the voucher cleared;
combined PO-770 (qty 10 → 11) sent both members back; an order-linked PO went back to
PENDING_APPROVAL with the decision cleared. The Payment Approver then saw *Approve purchase* and the
trail line.

## 2026-10-29 · Purchase Plan: every approved / budgeted PO, not only MRF ones

The owner: *"PO-AFBM20260001004 and PO-AFBM20260001001 not showing in the purchase plan. Once in
approved tab and budgeted tab. All PO … should show in purchase plan. Once rejected and cancelled it
will automatically be dropped from the list."* Both were department requisitions (Fans & Blower,
Office) — no order, no MRF — and the plan only had MRF rows. Answers to the clarifying questions:

- **Which POs:** all of them — department requisitions, stock replenishment, and the Purchaser's own
  requests on bought-in orders. A PO raised from an MRF stays on its MRF's row, as before.
- **When on the plan:** while the request is in Purchasing's **Approved** or **Budgeted** tab
  (`isPlanPoActive`, tested). Pending (incl. a department request the Approver hasn't cleared) is not
  yet on; **received into stock (Completed) drops off**; **rejected / cancelled drop off completely**
  — not into the Rejected / Cancelled box.
- **The row:** Order no. = the linked order, else where it came from (*"Fans & Blower requisition"*,
  *"Stock replenishment"*), opening the request in Purchasing; Account holder = the order's
  salesperson, else the **requestor**; Ordered date = the order's, else the request date; PO number;
  MRF no. "—"; MRF status = the tab (Approved / Budgeted); Purchase due date from Purchasing (with its
  colours); Client due date from the linked order, else "—"; Type fixed at *Purchase to supplier*.
- The count reads *"N open MRFs · M POs"*; the My Dashboard tile adds the PO rows, so it still equals
  the table's row count.

Rendered on the role harness (seeded: Fans & Blower requisition VOUCHER_READY PO-…1004, an Office
requisition linked to an order PO-…1003, a budgeted stock replenishment, and pending / rejected /
completed ones): searching 1004 showed *Fans & Blower requisition · Pablito Latican · Approved · due
today*; 1003 showed under its order with the salesperson and "Set on the order"; the replenishment
read Budgeted; the pending, rejected and completed POs were not on the plan. The table read
"3 open MRFs · 25 POs" and the tile 28.

## 2026-10-28 · EWT Summary: supplier rows dated by the PO date (as the 2307)

The owner, asked whether the EWT Summary and the 2307 should use the same date: *"use the PO date"*.

- The Supplier EWT · 1601-EQ DATE — and so which month / quarter a row falls in — is now the **PO
  date**, the same date the 2307 takes its quarter and month column from. It was the date the supplier
  was paid (cleared check, cash day, last payment), falling back to the PO date when unpaid. A PO with
  no usable date falls back to the day the request was raised, labelled *"Request date (PO has no
  date)"*. Changing a PO date (PO date · Change) moves its row with it.
- The Client EWT · 1701Q side is unchanged (dated by the client's payment — there is no PO).
- The report's header line reads *"dated by the PO date, as on the 2307"*. The supplier rows no longer
  read checks, cash payments or supplier payments, so the report reads less.
- A proof of payment to BIR stays on its row (keyed by the PO), wherever the row now falls.

`supplierPaidDate` → `supplierEwtDate` in `lib/ewt-summary.ts` (tested).

Rendered on the role harness: the JSL PO (check cleared Oct 3, PO dated Sep 28) moved from October to
September, still Paid with its proof; every supplier row's date reads "PO date"; a PO with no date shows
its request date, labelled.

## 2026-10-28 · PO date: change it at any stage (admin, Payment Approver, Purchaser); combined-PO edit keeps its date

The owner: *"Is there a possibility that we can manually edit the PO date and will reflect to the
system?"* — then *"build for admin, payment approver role and purchaser role."* (Approved change to
the frozen Phase 4 area.)

- **PO date · Change** beside *Print PO & 2307* on every PO card in Purchasing (single and combined),
  for admin, the Payment Approver and the Purchaser only (`canChangePoDate`, `lib/po-date-access.ts`).
  It changes **only** `po.date`, at **any** stage (approved, purchased, received, paid), and needs a
  **reason**. On a combined PO every member request gets the new date in one statement.
- Each change is an ActivityLog entry (`purchase.po_date`: from, to, reason, the request ids); the card
  shows the last one — *"Changed from Sep 1, 2026 by Allan Ramos, Oct 28, 2026 — reason"*.
- Everything reading `po.date` follows: the printed PO, the **2307**'s quarter and month column, Check
  Monitoring's PO date, and the EWT Summary's date for a PO not yet paid (paid rows use the paid date).
- Outside Purchasing (the order page's Phase 4 chain) the date shows read-only.
- **Bug fix:** editing a combined PO started its date at today, so saving the edit silently re-dated
  the PO. The form now starts at the PO's saved date.

**Pieces:** `lib/po-date.ts` (date validation, last change per request — tested),
`lib/po-date-access.ts`, `purchasing/po-date-actions.ts` (`changePoDate`),
`purchasing/po-date-control.tsx`.

Verified on the role harness: the Purchaser re-dated combined PO-AFBM2026000762 to Oct 15, 2026 —
Save stayed disabled until a reason was typed; all three member requests carried the new date, the
activity entry was written and the card showed the change line. Accounting saw the dates with no
Change button. The admin's edit form for combined PO-770 opened at 2026-09-01 (its saved date), not
today.

## 2026-10-27 · My Dashboard: EWT Summary — Supplier EWT (1601-EQ) and Client EWT (1701Q)

The owner, with *SAMPLE TEMPLATE FOR EWT by Rey.xlsx*: an EWT summary tile beside Sales Summary on the
admin, Payment Approver and Accounting dashboards; a Supplier EWT – 1601EQ table and a Client EWT –
1701Q table; DATE · REGISTERED NAME · ADDRESS · TIN · S.I. # · TAXABLE · ÷1.12 · ×1% · STATUS (paid if
POP attached) · POP (upload + eye view); generated monthly or quarterly. Answers to the clarifying
questions:

- **Supplier EWT amount** = the PO's own "LESS EWT" (percent or flat); POs without EWT are left out.
- **Supplier DATE** = when the supplier was paid — the latest of a cleared check (else its date), the
  Paid-in-cash day, recorded payments to the supplier; not paid yet → the PO date, labelled so.
- **POP** = a **proof of payment to BIR**, uploaded on the row — *"to be considered paid, a proof of
  payment to BIR should be uploaded"*; for clients, *"a proof of payment showing the EWT has been paid
  to BIR"*. Per row, plus **Attach one proof to all N unpaid** (one BIR payment covers a period).
- **Client rows** = confirmed sales where EWT was withheld (Collection Receipt read, else the order's
  EWT payment lines — the Sales Summary's figure), dated by payment.
- Column G is headed **NET OF VAT** (gross ÷ 1.12; the template's "INPUT TAX" relabelled). A sale that
  charges no VAT (zero-rated) keeps its gross.
- Tile opens `/reports/ewt-summary`; **Excel** per table in the template's layout (A1:E1 EWT SUMMARY,
  A2:E2 generation line, headers row 4, G as `=F/1.12`, SUM total), **PDF** per table, and **Print**.

**Pieces:** `lib/ewt-summary.ts` (access, periods, paid date, totals — tested),
`lib/ewt-summary-data.ts` (a combined PO is one row; a PO whose every request is rejected/cancelled
is void; supplier address/TIN from the supplier directory, SI # from the PO's reconciliation; client
SI #/TIN from the closing-document reads, fetched only for the period's orders),
`lib/excel/ewt-summary-xlsx.ts`, `lib/pdf/ewt-summary-pdf.tsx`, `/api/ewt-uploads` (storage
`ewt/<kind>/…`, gated), actions `attachEwtProof` / `attachEwtProofToUnpaid` / `removeEwtProof`.
Access everywhere — page, exports, upload, view, actions — is `canUseEwtSummary`: admin, Payment
Approver, Accounting.

**Storage — migration 0063, to apply by hand** (`EwtRemittance`, with the RLS block). Before it,
every row reads Unpaid, a banner says to apply it, and saving a proof says so.

The tile is a plain link: the report reads POs and sales only when opened, so the dashboard's
refreshes don't pay for it.

Rendered on the role harness (seeded: a check-cleared PO, a cash-paid flat-₱500 EWT PO, an unpaid 2%
PO, a combined PO, a cancelled PO, a no-EWT PO, a zero-rated sale with ₱450 EWT): October listed the
cleared check on Oct 3 (JSL, STA. CRUZ, TIN and SI 232522 from the directory and reconciliation,
13,520.23 / 12,071.63 / 120.72), the combined PO once, the cancelled and no-EWT POs not at all, the
unpaid PO on its PO date; the zero-rated sale 90,000 / 90,000 / 450. Before 0063 the banner showed;
after it, a row upload turned JSL Paid, "Attach one proof to all 10 unpaid" made 11 paid, removing one
made it Unpaid again (10 paid, ₱120.72 still to remit). Excel read back matches the template; the PDF
renders. Purchaser, Sales and Warehouse were refused the page (and 403 on Excel and upload); the tile
showed for Accounting, the Payment Approver and admin only. (Uploads stubbed — the harness has no
storage key.)

## 2026-10-27 · Purchase Plan: PO number column

The owner: *"In Purchase Plan, add a column named PO Number in between Account Holder and MRF number.
PO Number column will show the Purchase Order Number to supplier related to MRF number."* Answers to
the clarifying questions: all POs stacked; "No PO yet" in grey; the number opens the PO, plain text for
Sales; searchable, on the Rejected / Cancelled box too, and in Group by / Sort by.

- **The cell** (`PoNumbers` in `plan-table.tsx`): every PO raised from the MRF's purchase requests,
  oldest first, one per line, each number once (a combined PO's members share one). A rejected or
  cancelled request's PO is void and left off the plan's rows; the Rejected / Cancelled box shows it.
  Nothing yet → grey "No PO yet". `planPoNumbers` in `lib/purchaser-plan.ts`, tested.
- **Link:** opens `/purchasing/po/{id}/view` in a new tab for viewers with `canViewSupplier` — the PO
  names the supplier and carries the prices. Sales (who may open the plan) see the number as text.
- **Search** matches PO numbers; **Sort by / Group by "PO number"** (sort by the first PO; group by
  the POs it is on; "No PO yet" last either way). The column header sorts too.
- **Read:** one narrow raw query picks `po->>'poNumber'` and `po->>'createdAt'` out of the JSON for
  requests with an MRF, rather than shipping the whole PO for one field.

Rendered on the role harness (seeded: MRF #0101 on two POs, #0102 approved without a PO, #0103's
request cancelled after its PO): admin and Purchaser saw "PO-AFBM20260000985 / PO-AFBM20260000991"
stacked and linked, "No PO yet" on #0042 / #0102, and PO-AFBM20260000900 in the Rejected / Cancelled
box; Sales saw the same numbers unlinked. Search "0000991" found #0101; Group by PO number gave
"PO-…985 / PO-…991 (1)" then "No PO yet (2)".

## 2026-10-26 · Egress: the fan catalogue and the stock costs are read once, not on every render

The owner's Supabase chart: 15–21 GB/day, 99.6% Shared Pooler, Sundays near zero (people, not a job).
Their `pg_stat_statements`, top 25 by rows (no `stats_reset` given, so the window is unknown and
counts may include traffic from before September's fixes):

```
32,115 × 598   CatalogueItem id, modelCode, description, specs   ← quotation page, every render
32,151 × 596   PriceListEntry for the same
32,868 × 282   CatalogueItem LIKE 'MTR-%' + its prices          ← getMotorPrices, every render
26,557 × 1,079 StockItem id, sku, name, unit, quantity, location ← listStockItemsWithAvailability
21,877 × 1,079 StockItem id, name, sku, unitCost                ← Purchasing / PO price catalogue
```

Catalogue rows average ~500 bytes on the wire (specs ~300 B, description ~130 B, measured from the
catalogue CSVs), so the quotation page alone was ~10 GB of the window.

**Cached across requests:**
- `getQuoteCatalog()` (`lib/quote-catalogue.ts`) — the shaped map the builder is handed, numbers and
  strings only. Tag `catalogue:fans`, dropped by every catalogue write (`upsertCatalogueItem`,
  `seedMotorCatalogue`, `deleteCatalogueItem`, `clearCatalogue`, CSV catalogue / price-list import);
  300 s floor for edits made in the SQL editor.
- `getMotorPrices()` — its read now sits behind the same tag.
- `listStockItemsWithAvailability()` — now built on `getStockCatalogue()` (names cached, quantities
  live), so the full-width read became the narrow `{id, quantity}` one.
- `getStockCosts()` (`lib/stock-catalogue.ts`) — name / SKU / unit cost under the stock tag; every
  unit-cost write already calls `revalidateStockCatalogue`. Used by the Purchasing page,
  `buildPoPriceCatalog` and `auditPoPrices`. A read-path swap only — same rows, same values.

Measured on the harness with statement logging, five warm loads each: the quotation page read the
catalogue **0** times and motor prices **0** times (was one each per load); Purchasing did **0** full
stock reads and **0** unit-cost reads, leaving the narrow live quantity read. An admin edit of a
catalogue price (22,738 → 23,000) showed on the quotation page on the next load.

Not done yet, pending a clean measurement window: the purchase-request reads (several 1,300–1,900-row
reads per Purchasing render) and the slimmed order reads behind the approver alarm and dashboards.

## 2026-10-26 · Cabinet Blower (DIDW) Forward Curved: cabinet factor ÷0.54, not ÷0.9

The owner, after the computation above: *"Here is the division factors to be used in Cabinet Blower
(DIDW) Forward Curved: /0.9 - Forward Curved, /0.57 - DIDW, 0.54 - Cabinet … correct computation should
be 1 ÷ (0.9 × 0.57 × 0.54)."*

`CFABCAB` was 1 / (0.9 × 0.57 × **0.9**) = 2.16591 — the cabinet step used the forward-curve ÷0.9 a
second time. Now 1 / (0.9 × 0.57 × **0.54**) = **3.60985** (the owner's 3.6102 is the same figure
rounded), matching the backward-curved cabinet `CEBCAB` = 1 / (0.57 × 0.54). Changed in all three
copies: the quotation builder's `TAG_FACTORS`, `lib/fan-body-factors.ts` (P&L body COGS — kept in step
by rule), and the HVAC selection tool's cabinet factor (CFABCAB ÷0.54 on the DIDWCFAB price).

The owner's line now prices: body 22,738 × 3.60985 = 82,080.72; + motor 14,386.32 = 96,467.04 net;
× 1.12 = **108,043.08**. Saved quotations keep their stored price until the line is edited (any change
to it re-prices). The P&L's body cost for these fans rises by the same factor, past orders included.
Test: `fan-body-factors.test.ts`.

## 2026-10-26 · Quotation builder: "Body + Motor" shows the body as priced

The owner, on a Cabinet Blower (DIDW) · Forward Curved · Belt · Black Iron line (Body ₱ 22,738, 1.5 HP
3-ph 4-pole, 400 V, Unit ₱ 71,270.92): *"Please check and show how this is computed."*

The price was right; the readout beside it was not. The computation:

- Body: catalogue 22,738 × CFABCAB type factor 1 / (0.9 × 0.57 × 0.9) = 2.16591 → **49,248.43**, × 1
  (Black Iron Sheet), no paint upgrade, not customized.
- Motor 1A1HK3F3T (1.5 HP, 3-ph, 4-pole): **14,386.32** from the Products motor catalogue.
- Net unit = 49,248.43 + 14,386.32 = **63,634.75** (no +10% dynamic balancing — that is 3-ph above 10 HP).
- Unit incl. VAT = 63,634.75 × 1.12 = **71,270.92**.

"Body + Motor" read **37,124.32** because it added the *catalogue* body (22,738) instead of the priced
body (49,248.43), so it matched nothing on the line. It now uses the same `computeUnitPrice(bodyPriceOf…)`
as the price itself (63,634.75 here, with "(incl. +10%)" when dynamic balancing applies), so Body +
Motor × 1.12 = the Amount. Display only; no price changes.

## 2026-10-26 · My Dashboard: a PO paid in cash no longer asks for its check photo

The owner, on My Dashboard (WINGS COMMERCIAL PO-AFBM20260000985 and PO-AFBM20260000980, both
"Attach the check photo"): *"This PO number has a duplicated PO. One is paid in cash and one is waiting
for the check to upload."*

The *Attach the check photo* task (`my-dashboard.ts`, 2c) never looked at the **Paid in cash** tick
(`PurchaseRequest.cashPayment`), so a PO settled in cash — already "Cleared · Cash" on Check
monitoring — kept asking for a check that will never exist. It now skips a PO ticked as paid in cash;
on a combined PO, a tick on any member counts. Notification only — no step, status or gate changes.

The duplicate itself is data, not code: whether the other WINGS PO is a genuine second purchase or a
copy to cancel is the owner's call (asked).

Rendered on the role harness: with HARNESS-DUE and one member of combined PO-770 ticked as paid in
cash, the admin's task list dropped exactly those two; HARNESS-ORDER, HARNESS-LIVE, PO-762 and the rest
still asked.

## 2026-10-26 · Inventory: stock movement history and price movement history

The owner, on the Inventory tab: *"1. Monitor the price movement of each items in inventory, show the
date of price movement, show who edited or changed the price and when 2. Add stock movement history,
where and when the item go, when it was added and deducted, who edited and other important details for
monitoring."* Answers to the clarifying questions: track unit cost and sell price; visibility as prices
are today; per item plus a full ledger page; seed price history from approved Edit requests.

**Where:** a 🕘 icon beside every item name on Inventory opens `/inventory/history?item=…`; the header's
**Stock & price history** button ("Stock history" for roles without prices) opens the whole ledger.
Filters: item / SKU, date range, type (Added / Deducted / Transfer / Adjustment / Reservation), by whom.
**Export Excel** (`/api/inventory-history/export`) carries the same filters, up to 5,000 rows.

**Stock movements** read the ledger every stock change has always written (`StockMovement`), so the
history goes back to day one. Each row: date & time, type, **where it went / came from**, ± qty, on hand
after, reference, who, and the person's own note. The ledger's reason text is read back into a type
and destination (`lib/stock-history.ts`, tested): purchase received (its **PO number matched in** from
the purchase request received by the same person at the same moment), reorder received, MRF issue /
release (the **MRF number resolved to its order**, linked), order released from stock (linked),
requisition issue, counter sale (linked) and its returns, transfers out / in / cancelled, opening
balance, import, on-hand set, and manual adjustments. Reservations show too — reserved and released,
who and for which order — since they hold stock though on hand doesn't move. Per item: added /
deducted totals for what's shown.

**Price movements** — new table `StockPriceChange` (**migration 0062, apply by hand**; it has the RLS
block). Every price write logs old → new unit cost and sell price, % change, how, who changed it and
who approved it: approved Edit requests (proposer + the signers, in order), the Admin / Payment
Approver's direct set, Excel import, new item, merge of duplicates. `logPriceChange` checks the table
exists first (`to_regclass`), so before the migration a price edit still saves (verified) — it just
isn't logged. Changes before the log started are **rebuilt from approved Edit requests**
(`priceHistoryFromApprovals`, tested): only the ones that moved a price, each against the edit before
it; the earliest reads "first on record". Prices set outside that chain before today can't be recovered.

**Who sees what** — the Inventory page's own flags, no new rule: stock history for everyone who can
open Inventory; price history only with `showPrices`, and the sell price only with `showSellPrice` too
(the Purchaser and Accounting see unit cost changes only; a sell-price-only change is hidden from them).
Warehouse and Sales get the stock tab only; the price export refuses them (403).

No workflow change: the frozen Phase 3/4 actions are untouched — references are resolved when the
history is read.

Rendered on the role harness: Nihonbond #16 showed purchase received "From supplier ·
PO-AFBM20260000777", "Released on MRF · Duct · MRF #0042 · 2026 - AFBM00003963J" (linked), counter
sale, transfer to Office with its note, reserved / released, opening balance; price tab showed two
rebuilt approvals (₱100 → ₱120, signed by Allan Ramos, Rey Gil). Before 0062: the Payment Approver's
₱120 → ₱130 saved with no error. After 0062: ₱130 → ₱140 / ₱195 → ₱210 "Set directly · Rey Gil", then a
Warehouse-raised edit approved by the Purchaser and Payment Approver logged "Approved edit · Willy Ho ·
Allan Ramos, Rey Gil". 390px: no horizontal page scroll.

## 2026-10-26 · Payments to supplier: edit a row; only an admin deletes

The owner, on PO-AFBM20260000945 (JOEL LATERO SHOP, "₱18,500.00 · 50% Down payment · Rey Gil · no
proof"): *"add an option to edit or update the payment to supplier row. Only admin has the ability to
delete."*

- **Edit** (pencil on every row) — the Purchaser, Accounting, the Payment Approver or an admin, on the
  Budgeted tab: the same form as Add, filled in — date, amount, note, and the proof (add one later,
  replace or remove it). `updateSupplierPayment` patches that entry in one atomic statement, keeps its
  id and who first recorded it, and stamps `editedByName` / `editedAt`; the row reads "· edited by
  <name>, <date>".
- **Delete** (bin) — admin only, on screen and in `removeSupplierPayment` ("Only an admin can delete a
  supplier payment — use Edit to correct it.").

Rendered on the role harness: Accounting saw the pencil and no bin; edited ₱18,500 → ₱17,500 and the
note → "Paid ₱17,500.00 · 7.5% · Balance ₱216,064.67", "50% Down payment (corrected again) · Rey Gil ·
edited by Michelle Cotura, Oct 26, 2026"; the stored entry kept its id and recorder. Admin saw both
the pencil and the bin.

## 2026-10-26 · Purchasing: payments to the supplier (down payments) with proof

The owner, on PO-AFBM20260000954 (JOEL LATERO SHOP, ₱40,000.00) in the Budgeted tab: *"add an option to
add lists of payments and dates of payments made. Add a link to upload proof of payment and eye view
for easy viewing. Some PO requires DP to suppliers, we want to monitor those payments made."* (Phase 4
is frozen; this addition was asked for by the owner. It is a record only — no step, status, role or
gate changes.)

**On every PO in the Budgeted tab** — single requests and combined POs — a **Payments to supplier**
panel: each payment's date, amount, note and who recorded it, with its proof (file name · 👁 view ·
download, through `/api/purchase-uploads`). The header totals it against what the supplier is owed —
the PO net (total less EWT): "Paid ₱12,000.00 · 5.1% · Balance ₱221,564.67", "Fully paid", or
"Overpaid ₱…". **Add payment**: date (today by default), amount, note, Upload proof. Remove per line.
Who: the Purchaser, Accounting, the Payment Approver or an admin (`supplier-payment-actions.ts`,
checked server-side). On other tabs, and on the order page's Phase 4 card, the list shows read-only
once a payment exists; roles that can't see amounts don't see it at all.

**Storage — migration 0061, to apply by hand.** `PurchaseRequest.supplierPayments` (JSONB), on the
anchor request of a combined PO. Its own column for the reason `cashPayment` is (`coercePurchaseOrder`
would drop it from the `po` JSON). The column is read and written with **raw SQL and kept out of the
Prisma model**, so no existing PurchaseRequest query can break before the migration is applied: until
then the panels show with nothing recorded, and saving says "apply migration 0061_supplier_payments
in Supabase". Appends are one atomic `jsonb ||` statement.

`src/lib/supplier-payments.ts` (coerce + totals, tested), `supplier-payments-data.ts` (the raw read),
`purchasing/supplier-payments-panel.tsx`.

Rendered on the role harness: before the migration, Budgeted showed 14 panels and saving returned the
migration hint; after it, Accounting saved "₱2,000.00 · 50% down payment" on combined PO-770 → "Paid
₱2,000.00 · 0.9% · Balance ₱231,564.67"; with a proof-bearing payment added, the Purchaser and Payment
Approver saw the file with its eye link, the Warehouse saw no panel, and Remove took a line out and
the totals with it; Approved tab — no Add buttons. (The harness has no file storage, so the upload
itself wasn't exercised; it uses the same upload route as the check photos.)

## 2026-10-24 · VAT zero-rated = no VAT (like VAT Exclusive) but may deduct EWT; VAT Exclusive may not

The owner, on 2026 - AFBM00004019J (VAT Exclusive +12%) and 2026 - AFBM00003945J (zero-rated): *"Check
for errors."* Both were arithmetically consistent with the code; the issue was the rule. *"VAT Zero
Rated means it has no VAT (same as VAT Exclusive) but VAT Zero Rated can deduct EWT while VAT Exclusive
cannot deduct EWT … 1. VAT Zero Rated - No VAT but can deduct EWT. 2. VAT Exclusive - NO VAT and cannot
deduct EWT."* Then: existing ones — **unpaid only**; counter sales — **same rule**; EWT — **block it
everywhere**.

**Zero-rated pricing (quotations / orders).** ZERO_RATED used the entered (VAT-inclusive) price as the
total, so the client paid the VAT portion. It now shows it ÷1.12 like EXCLUSIVE: 3945J (lines
₱4,028,158.81, 10% discount) goes from ₱3,625,342.93 to ₱3,236,913.33. `vatDisplayBasisIsGross(vatMode,
{ zeroRatedGross })` is the one switch, used by `payableTotal`, the quotation builder, the PDF, the
Excel export and the P&L (`saleLineNet`, `markupDiscountNet`, the pricing audit). Receipts and
commission follow `payableTotal`.

**"Unpaid only"** — `zeroRatedKeepsGross(classification)`: a zero-rated quote whose sale has a payment
dated before **2026-10-25** (`ZERO_RATED_NET_FROM`) was paid at the old price and keeps it. Read from
the stored payments, so no migration and the answer never flips later. The PDF's net line now says
"VAT zero-rated" on the new basis too (it said "VAT exclusive price").

**Counter sales: no price change.** Their VAT Exclusive already charges the entered price with no VAT
line, and zero-rated does the same — already "same as VAT Exclusive". Stripping VAT from zero-rated
alone would have made them differ.

**EWT (BIR 2307) not on VAT Exclusive.** `ewtAllowed` / `paymentKindsFor` / `newEwtOnExclusive`
(`lib/sale.ts`, tested). The "EWT withheld" payment option is gone on a VAT Exclusive sale — the
quotation's sale panel and a counter sale's payments — and `recordSale` / `saveCounterSalePayments`
refuse a save that ADDS one (an EWT line saved before the rule stays, so the sale can still be edited).
A VAT Exclusive counter sale no longer has a BIR 2307 slot (one already uploaded still shows, marked
"not expected"). The order's Record-payment box and batch payments only ever record cash payments, so
there was nothing to block there; quotation closing documents already excluded the 2307 for VAT
Exclusive.

**Label.** "Unit ₱ (incl. VAT)" stays: the price is always typed VAT-inclusive, and every no-VAT mode
now strips it.

Rendered on the role harness: two zero-rated orders, a ₱100,000 line, 10% discount — unpaid: builder
"NET AMOUNT (VAT zero-rated) ₱89,285.71 · LESS 10% ₱8,928.57 · NET ₱80,357.14", Orders list
₱80,357.14, PDF the same; paid on 2026-10-20: ₱100,000.00 → ₱90,000.00 everywhere.

## 2026-10-24 · Receiving (and releasing) into stock: pre-selected by SKU only

The owner, after the SKU-only change to issuing: *"yes, switch receiving to SKU only too."*

`StockMatchPanel` (`orders/[id]/stock-match-panel.tsx`) pre-selects, for each line, the stock item the
quantity goes into (or comes out of). It scored names fuzzily (exact, contains, shared words and
codes), with a SKU-in-the-text bonus — so goods bought as NIHONBOND #16 (1.3mm) could be pre-selected
into the (1.2mm). Now it pre-selects only the stock item with exactly the line's SKU
(`stockRowsForLine`): the line's recorded code (`MatchLine.sku`, passed from `itemSkus` by the
single-PO receive), else the SKU chip's code; the department's location policy picks the row. No SKU
or no such stock item → nothing pre-selected, and the line says "no SKU on this line" / "no stock item
has SKU X — choose the item, or nothing will be posted for this line". The dropdown still lets the
warehouse choose by hand (it shows each item's SKU) or skip.

The one panel serves four places, all switched: receiving a single PO ("Receive & Add Stock"),
receiving a combined PO, releasing an MRF to the requestor, and a stock-only order's release. Only the
pre-selection changed — no step, role or gating.

Rendered on the role harness as the Warehouse: a PO for NIHONBOND #16 (1.3mm) × 15 plus a line with no
SKU — pre-selected "NIHONBOND #16 (1.3mm) (pc) · SKU CON000473 · Plant Warehouse" and "— skip —";
"→ 15 received into NIHONBOND #16 (1.3mm)" and "→ no SKU on this line — choose the item …". Receiving
took the 1.3mm 30 → 45; the 1.2mm stayed 0.

## 2026-10-24 · Stock availability & issue: match the line's own item, not a bracket-blind name

The owner, on a Fans & Blower requisition: *"In inventory tab Nihonbond #16 has 30pcs in stock but
when checking for in stock availability and issue it shows out of stock."* The line: `15 pcs ·
NIHONBOND #16 (1.3mm) (For angle corner)`, SKU CON000473 — badge "30 pc in stock"; the panel: "out of
stock".

**Cause.** `RequisitionStockCheck` (the Purchasing "Stock availability & issue" panel) matched stock by
name with every bracket deleted, so NIHONBOND #16 **(1.2mm)** (0 left) and **(1.3mm)** (30) were both
"nihonbond #16", and it took the first — the 1.2mm. It never used the line's SKU. Pressing Issue would
have deducted the wrong item.

**Fix — by SKU only.** The owner, on the first version (SKU, then exact name): *"Match by SKU only, do
not use anything else. We always upload products with SKU for further confusions."* So
`stockRowsForLine(code, stock)` (`src/lib/stock-line-match.ts`, tested) returns the stock rows whose SKU
is exactly the line's — one per location, `pickIssueRow` chooses — and nothing else. The line's SKU is
the one printed beside it: its recorded `itemSkus`, or, for a line raised before codes were recorded,
the catalogue code its SKU chip shows. The **"in stock" badge** (`onHandFor`) follows the same rule now
— the name pass and the name index are gone — so badge and panel can't disagree. The panel also says
how many are free ("· 30 pc available"), "· SKU X not in inventory" for a code no stock item carries,
and "· no SKU on this line — can't match stock" for a line with none.

**The MRF screens too (Phase 3 — the owner approved: "yes").** `material-requests.tsx` (the one-click
"Issue Available From Stock"), `mrf-triage-panel.tsx` ("Check availability & process" — the pre-selected
item) and `mrf-stock-check.tsx` ("Check stock availability & issue") all matched stock by the same
bracket-blind name. They now use `stockRowsForLine` on the SKU printed beside the MRF line (MRF lines
carry no recorded code, so that is the SKU chip's code from the stock list), with the department's
location policy choosing the row. The stock check says "· N available", "· SKU X not in inventory" or
"· no SKU on this line — can't match stock". No step, role or gating changed. Not changed: the
receive-into-stock panel (`stock-match-panel.tsx`), whose pre-selection can be changed by hand — raised
with the owner.

Rendered on the role harness as the Warehouse, with both NIHONBOND sizes in Plant Warehouse: the panel
reads "NIHONBOND #16 (1.3mm) · 15 pcs · Plant Warehouse · 30 pc available · Issue 15"; the gloves "out
of stock"; a hand-typed line with no SKU "no SKU on this line — can't match stock" and its badge "Not
in inventory". Issue 15 took the 1.3mm from 30 to 15 and left the 1.2mm at 0. On an order's MRF #0601
(NIHONBOND #16 (1.3mm) × 15, plus a line with no SKU): the stock check read "30 pc available · Issue 15"
and "no SKU on this line"; triage pre-selected "NIHONBOND #16 (1.3mm) · SKU CON000473" and Purchase
for the other; "Issue Available From Stock" took the 1.3mm 30 → 15, left the 1.2mm at 0 and sent the
no-SKU line to purchasing.

## 2026-10-21 · "N in stock" on combined POs, and on the Budgeted tab

The owner, comparing a single request (MRF #0514, "VIBRATION ISOLATOR … · SKU CAT00250 · 0 pc in
stock") with a combined PO: *"word 0 pc in stock not showing when PO is combined. This issue was
already resolved before but silently failed. Stock availability must show in Purchasing pending,
approved and budgeted tab."*

**Why it was missing.** The 2026-10-07 change put the badge on `PurchasingChain` — the single-request
card — only. A combined PO is drawn by a different component (`BatchCardView` in
`combined-purchasing.tsx`), which showed the SKU but never got the badge, so every request that was
combined into a PO lost its stock figure. And the badge was limited to Pending and Approved.

**Fix.** `BatchCardView` builds the same `buildOnHandIndex` from the same inventory list and puts the
same `StockOnHand` badge (green "N in stock", red "0 … in stock", grey "Not in inventory") beside each
PO line, matched by its SKU then name. `showOnHand` is now on for **Pending, Approved and Budgeted**,
for single requests and combined POs alike; Rejected and Cancelled stay without.

Rendered on the role harness as the Purchaser: combined PO-AFBM2026000762 (GI SHEET 24GA, 50 in the
warehouse) shows "SKU 10002 · 50 pc in stock" on Budgeted, the combined PO-770 the same on Approved;
Budgeted single requests now carry badges too; Rejected none.

## 2026-10-21 · Bought-in orders: nothing requested automatically — the Purchaser requests the items

The owner, on order 2026 - AFBM00003963J's Office request for 24 Spring Vibration Isolators ("Raised
automatically when the payment was cleared — Rey Gil"): *"System is automatically raising a material
request when payment was cleared by Payment Approver/admin. System must not automatically request any
material."* Their choices: the **Purchaser presses a button**; the request goes to the **Payment
Approver only**; the automatic requests still awaiting approval are **cancelled**. (Phases 1 and 4 are
frozen; this change was explicitly asked for and its shape chosen by the owner in this conversation.)

- **Clearing payment no longer raises anything.** `advanceOrderStage`'s `payment_cleared` step on a
  bought-in-only order just moves it to For PO creation (the Phase 1 line reads "Payment cleared —
  Purchaser to request the items"; the Orders list button "Clear payment", not "… & create PO").
- **`requestBoughtInItems(quotationId)`** — Purchaser or admin; bought-in-only order at `released`.
  Files the same Office requisition as before (bought-in lines with spec and grid price, SKUs),
  APPROVED, so its next step is the Payment Approver's "Approve Purchase". Note "Bought-in items
  requested for order …" (`BOUGHT_IN_REQUEST_NOTE`) — distinct from the auto prefix. Blocked while a
  request is live or bought; a cancelled or rejected one allows another (now a person's deliberate
  act, not a quiet re-raise).
- **Where the button is:** the order page's bought-in panel ("Request bought-in items"; others read
  "Waiting for the Purchaser…"), and a new **"Bought-in orders to request"** list at the top of
  Purchasing (`boughtInOrdersToRequest`, same tests as the action).
- **Labels:** `isBoughtInRequest` — the card reads "Bought-in items — awaiting purchase approval" (not
  "Plant Manager approved"), and the trail "Bought-in items requested — <name> (Purchaser)".
- **Awaiting hint:** with no live request the order waits on the Purchaser, "Request the bought-in
  items" (was "Prepare & process the Purchase Order").
- **Old automatic requests:** for an admin, Purchasing shows "N bought-in requests were raised
  automatically … still awaiting purchase approval — Cancel them" (`cancelAutoRaisedBoughtInRequests`:
  APPROVED, no purchase approval, no PO; stamped with the admin's name). Those orders then appear in
  the to-request list. Done by button rather than a SQL migration, since migrations are applied by
  hand.

Rendered on the role harness with a bought-in order at Documents checked: the Payment Approver cleared
payment from the Orders list → stage For PO creation, **no request created**, "Waiting for the
Purchaser…". As the Purchaser the button showed on the order page and in Purchasing; pressing it filed
the request (APPROVED, "Bought-in items requested for order 2026 - AFBM00003963J", Allan Ramos). As the
Payment Approver: "Bought-in items — awaiting purchase approval", "Bought-in items requested — Allan
Ramos (Purchaser)", Approve Purchase. As admin with one old automatic request on another order: the
banner said 1, "Cancel them" cancelled it (Admin Ana) and left the Purchaser's request alone.

## 2026-10-20 · Check monitoring: one check attached to two requests of a combined PO counts once

The owner, searching Check monitoring for ₱5,834.44: *"found a duplicate in check monitoring"* —
PO-AFBM2026000762 (VIS Industrial, a combined PO of three requests) on Upcoming as check 0000486775
"Overdue — not cleared", and "1 more on Cleared".

**Cause.** The same check had been attached to two of the combined PO's requests. The register makes a
row per attached photo, so the one check was two records: one copy was marked cleared, the other stayed
overdue — alarming the admin, counted in Overdue / Needs attention, and in "Still to clear" and the Cash
Position's payables, as ₱5,834.44 still to pay on a check that had already cleared.

**Fix.** `distinctChecks` (`src/lib/check-monitor.ts`): within one purchase order, copies carrying the
same check number (normalised, so "0000486775" = "486775") are one check. The copy that speaks for it
is the most settled — cleared beats not cleared, then one a person has corrected or moved. Checks whose
number couldn't be read are never merged; two different checks on one PO (a split payment) stay two
rows. `buildCheckWatch` uses it, so the register, its tiles, the Excel/PDF exports, the Management and
My Dashboard alarms and the Cash Position all count the check once. The row says "attached 2× on this
PO — counted once" so someone can remove the extra copy. The Expenses ↔ Checks reconciliation sums
distinct checks too (it would have read 2 × 5,834.44 against a 5,834.44 PO).

Two test fixtures had several checks on one PO all sharing the default check number; each now has its
own number. Rendered on the role harness with PO-762's check attached to cmb-a (not cleared) and cmb-b
(cleared): Upcoming has no row for ₱5,834.44, Cleared has one, "attached 2× on this PO — counted once".

## 2026-10-15 · Acknowledgement Form badges: admin and Payment Approver only

The owner: *"only admin and payment approver can see the badge, no one else"*.

The Ack. Form badge, the AI verdict badge, the Orders list's **Documents** filter and the "Check with
AI" buttons now show only for an admin or the Payment Approver; for everyone else the page doesn't
even send the Acknowledgement Form data. `/api/ai/verify-ack-form` refuses Accounting now too (was
Accounting / Payment Approver / admin).

Rendered on the role harness: admin and Payment Approver see the filter, both badges and the button;
Accounting and Sales see none of them and the route answers 403.

## 2026-10-15 · Acknowledgement Form: AI check that the upload really is one

The owner: *"use the AI reading capacity to verify if the uploaded image is an acknowledgement form or
acknowledgement receipt"*.

**`POST /api/ai/verify-ack-form`** `{quotationId, path}` — Accounting, the Payment Approver or an
admin. The file must be one of that order's Acknowledgement Form uploads (`ackFormFiles`: the order's
`or_cr_af` / `unsigned_or_cr_af`, and each live delivery batch's). The AI names the document by its
printed title: Acknowledgement Form / Acknowledgement Receipt / Collection Receipt / Official Receipt /
Sales Invoice / Delivery Receipt / Delivery Form / other, with the title it saw, a confidence and a
one-line reason. Verdict (`ackVerdict`): **ack** for an Acknowledgement Form or Receipt, **not_ack**
for anything else, **unclear** under 70% sure. Stored per file in `classification.ackFormChecks` with
one atomic `jsonb` merge (so a workflow step saved at the same moment isn't overwritten). Same read
allowance as the closing-document reader: 3 per file, unlimited for admin / Payment Approver.
Advisory only — it never blocks a step.

**Orders list.** Under each order's Ack. Form badge: "✓ AI: is an Acknowledgement Form", "✗ AI: not
an Acknowledgement Form", "? AI couldn't tell" or "Not checked by AI". Click it for each file's verdict,
the title the AI read, who checked it and when. "Check with AI" per order, and with a Documents filter
on, "✨ Check N files with AI" runs every unchecked file in view one by one with progress. Two more
Documents options: "AI says it isn't one" and "not checked by AI". Buttons only for the three roles.

Rendered on the role harness: as Accounting, three orders with a flagged, a confirmed and an unchecked
file show the right badges, details and filters; "Check with AI" and the bulk button call the route and
show its error (the harness has no file storage or AI key, so the AI read itself was not exercised
here). As Sales: badges shown, no buttons, the route answers 403. A path that isn't one of the
order's Acknowledgement Form uploads is refused (400).

## 2026-10-15 · Orders: filter by Acknowledgement Form uploaded

The owner, on the Orders list: *"in orders, list all order number that have been uploaded with
acknowledgement form"*.

The Acknowledgement Form is the `or_cr_af` closing-document slot on a **VAT-exclusive** order (on a
VAT-inclusive order the same slot is the Collection Receipt). It is uploaded on the order, or on each
batch of a multiple-batch delivery; the unsigned copy made when the delivery documents are prepared is
`unsigned_or_cr_af`. `ackFormState` (`src/lib/ack-form.ts`, tested) reads all of these (ignoring
cancelled batches).

The Orders list gets a **Documents** filter: All orders / Acknowledgement Form uploaded / … — signed /
… — not yet (VAT-exclusive orders without one), with the count of orders shown. Each order with one
carries a badge under its number: "✓ Ack. Form" (signed) or "Ack. Form · unsigned". Read-only — no
workflow change.

Rendered on the role harness as admin: with a signed AF on one non-VAT order, an unsigned one on
another, a third non-VAT order without one, and a VAT-inclusive order with a Collection Receipt —
"uploaded" lists the first two, "signed" the first, "not yet" the third; the VAT-inclusive order is
in none.

## 2026-10-15 · P&L: "Lines losing money" on Office, stricter bought-in cost matching

The owner, on the Departmental P&L (Aug–Oct 2026: Office sales −₱16,127,879.00, total sales
−₱13,691,669.56): *"please check what I need so details will tally?"*, then *"yes please build both"*.

The department rows do add up to the totals; it is Office that is negative. Office books a bought-in
line as its net less the supplier cost, so −₱16M means some lines carry a cost far above their sale.
Three things were found and fixed:

- **The Office breakdown hid those lines.** It listed only lines with a positive amount, so every
  loss-making line was left out, and the breakdown could never add up to the summary. Negative lines
  are now listed (in red), so the breakdown matches the summary.
- **"Lines losing money"** (new, top of the Office breakdown). Every Office line whose cost exceeds its
  sale, biggest loss first (15 shown, "Show all"), with the total they take off Office. Each shows
  where its cost came from: the Products-tab product (unit cost × qty, and whether it matched by SKU,
  model code or name, and on which code), the roof-ventilator supplier grid, or a counter sale's stock
  items. A negative-priced quotation line is named as such.
- **Stricter cost matching** (`officeCostLookup`). Any word with a digit used to count as a model
  code, so a line saying "220V", "60Hz" or "12" took the cost of an unrelated product that also said
  it, multiplied by the line's qty. A model code must now mix letters and digits and not be a rating
  or size (`isModelCodeToken`: not 220V / 60Hz / 3PH / 1HP / 12in / 200x300 / bare numbers). A product
  with numbers but no real model code needs every word of its name on the line. Lines that no longer
  match show "no COGS" (amber) instead of a wrong cost. The Office-resale flag uses the same matcher.

Tests: `src/lib/office-cost-lookup.test.ts`. Rendered on the role harness as admin with a counter sale
of 100 × a ₱850 stock item sold for ₱1,000: "Lines losing money (1) — take ₱84,000.00 off Office
sales", "GI SHEET 24GA · ₱850.00 × 100 · stock item unit cost", and the row now appears in the Office
sales table too.

## 2026-10-15 · Expenses ↔ Checks reconciliation; combined POs counted once in Expenses Records

The owner, comparing PO-AFBM20260000607 on Expenses Records (₱79,337.70) with Check monitoring
(₱88,064.84): *"please check amount is different in expenses and check monitoring. Check and compare
other expenses and check for discrepancies"*, then *"yes please build the reconciliation view"*.

**Why the two differ.** They are the same purchase on two bases. Expenses Records books a PO net of
VAT (total ÷ 1.12 for a VAT-registered supplier: 88,858.22 ÷ 1.12 = 79,337.70). The check pays the
supplier the total less EWT (88,858.22 − 793.38 = 88,064.84). The only real discrepancy is a check
that isn't total − EWT.

**The view.** It is a new "Expenses ↔ Checks reconciliation" card beside Expenses Records, on the
Management Dashboard (admin) and on Accounting's My Dashboard. It has one row per purchase order whose
cash was released in the range. Each row shows the PO total, the expense (net of VAT), the VAT, the
EWT, what the check should say (total − EWT) and what the check photo says (or the typed correction).
It also shows the difference and a status: Matches, Check differs (more than ₱1 out, red, listed
first), Check not read, No check yet, or Paid in cash. You can set the From/To dates, search, and tick
"Discrepancies only". Office POs are listed too, marked "not in Expenses Records". Pure logic is in
`src/lib/expense-check-recon.ts` (tested); the read is `getExpenseCheckRecon` (Accounting / admin).

**Bug found while comparing: combined POs were counted several times.** A combined PO's requests each
carry the whole PO. Expenses Records, the P&L summary and the P&L detail summed them request by
request, so a 3-request combined PO was booked three times. All three now group by purchase order
(same key as Check monitoring) and book it once, under its first production-department request.
Expenses Records' detail reads "· combined PO, N requests (also <depts>)". The Phase 4 cash-voucher
tally was not touched.

Rendered on the role harness: as Accounting (My Dashboard) and admin (Management), the card shows
mismatched checks in red first, a combined PO as one row "combined · 3 requests", and Expenses Records
lists that combined PO once. The Purchaser does not see the card.

## 2026-10-15 · Bought-in requisition: say it was raised automatically

The owner, on order 2026 - AFBM00003874S's purchase card ("Requested — Reyjellan Gil (Requestor)",
"Plant Manager approved — awaiting purchase approval"): *"Admin or payment approver did not request
this."*

**What happened.** When payment is cleared on a bought-in order, `autoRaiseBoughtInRequisition` raises
the Office requisition for the bought-in lines by itself — created already approved, under the name of
whoever pressed "Payment cleared". Nobody requested it and no Plant Manager saw it, but the card read as
if that person had requested it and the Plant Manager had approved it. The workflow itself was right:
the next step really is the Payment Approver's "Approve purchase".

**Fix (labels only).** `isAutoRaisedBoughtIn` (Office, kind department, note "Bought-in items for order
…") marks these rows. Their trail's first line reads "Raised automatically when the payment was cleared
— <name> (cleared by) · date" instead of "Requested — <name> (Requestor)", and the status reads
"Bought-in items — awaiting purchase approval" instead of "Plant Manager approved — …". Every other
requisition, and MRF-escalated ones, are unchanged. No steps, roles or gating changed.

Rendered on the role harness as the Payment Approver, with a system-raised requisition on a bought-in
order: the order page and the Purchasing page's Pending tab both read "Bought-in items — awaiting
purchase approval" and "Raised automatically when the payment was cleared — Reyjellan Gil (cleared by)".

## 2026-10-15 · Admin: "Mark production finished" for the whole order

The owner, on order 2026 - AFBM00003439A at "For JO creation": *"add an option that when pressed by
admin the production will be Mark Finished"*. (Phase 2 is frozen; this change was asked for — and so
approved — by the owner in that request.)

**On the Phase 2 card**, for an admin only, while the order is at For JO creation / JO released / JO
Received / In Production: a **Mark production finished** button (with a confirmation that says how many
job orders it will close). `adminFinishProduction` closes every job order not yet finished (stamped
"<name> (admin)", start time filled if it never started), moves the stage to **Production finished**
and records the stamp `production_finished_admin`; the card then shows "✓ Production marked finished
by admin — name, time". From there the order carries on as normal: Sales notifies the client (Phase
5). Server-side it refuses anyone but an admin and any stage outside Phase 2; an admin rollback undoes
it as for any stage.

Rendered on the role harness: as an Engineer the button is not shown. As admin on an order at For JO
creation with no job orders → "Production finished", "Notify client the order is ready · Sales";
on an order In Production with Fans in production and Duct finished → Fans closed as "Admin Ana
(admin)", Duct untouched, same next step; the card shows the admin stamp and the button is gone.

## 2026-10-15 · Pressurization: basement levels

The owner, reading the user guide: *"If there is a basement. Should we include basement in the floor
count?"* — then *"yes please build"* a proper field instead of the count-it-as-floors workaround.

**Basement levels** (`PressInput.basements`, 0–20, absent = 0) on the Pressurization tab, beside "Floors
above ground". The schedule now runs B2, B1, G, L1 … with heights from G (basements negative); the
stack effect is worked over the whole stair, lowest basement to top floor; the exit door's leakage stays
at G; basement doors leak like any floor door; a basement can be the fire floor (the picker lists top
floor down to the lowest basement). The section drawing puts the grade line under G and shades the
basements below it ("BELOW GRADE"); the calc sheet records the basement count and labels heights "from
G". With no basements the result is exactly as before (tested).

Rendered as an Engineer on the sample: 2 basements → 6,203 CFM (was 5,882; two more doors leaking and
7 m more stack), "7 floors over the door-force limit" (B2 63.5 Pa … L4); fire floor B1 → schedule marks
it, the drawing opens its door below grade; the sheet downloads.

## 2026-10-15 · Commission base: VAT comes out of flat-price lines too

The owner, on the commission voucher line *"2026 - AFBM00003289S · TERNION ENGINEERING COMPANY — 1.5% of
69,999.19"*: *"Gross Amount for 3289S is 71766.80 base should be 64,077.50 and commission should be
961.16"*, and for the change, *"Unpaid only"*.

**Cause.** `netOfVat` kept flat-price lines (KDK, Aerovent Jet Fan / Inline Duct Fan —
`classification.vatExemptTotal`) at face value and divided only the rest by 1.12. 3289S is mostly KDK
ceiling cassettes, so its base came out at 69,999.19 instead of 71,766.80 ÷ 1.12. "Flat" only means the
quote never rescales the price by the VAT presentation; the price is VAT-inclusive like any other. The
BIR receipts, the P&L and counter sales already take VAT out of the whole amount — only the commission
didn't.

**Fix.** On VAT Inclusive and VAT Exclusive +12% orders the base is now gross ÷ 1.12, every line
included; VAT Exclusive (÷1.12) and Zero Rated still deduct nothing. Each order deal carries
`nets: { current, legacy }`: a commission already marked PAID keeps the old base it was paid on
(`legacyNetOfVat`), everything unpaid uses the new one. The Sales Head's 0.25% override follows its own
row's paid state the same way. Tests pin 3289S: 71,766.80 → 64,077.50 → 961.16 (old: 69,999.19 → 1,049.99).

## 2026-10-14 · HVAC Tools: Pressurization section view (option D)

The owner: *"Build option D now"*. The Pressurization tab's results have two views, "Chart &
schedule" (option C) and **"Section view"** (option D) — the same solve either way.

The section (`tools/pressurization/section-view.tsx`) draws the building: the roof fan with its CFM and
Pa, supply air down the stair shaft, every floor with its stair door (a solid bar when shut; on the fire
floor a gap with the air going through at the criteria velocity, the floor tinted red with a flame), a
pressure tag per floor coloured by the floor's check (green / red over the door-force limit / amber
under the minimum), and an arrow showing which way stack effect raises the pressure. Click (or
Enter on) a floor to make it the fire floor — the form's fire-floor field follows and the airflow is
re-solved; hover a floor for its pressure, leakage, door force and check. "Save image (.png)" exports
the drawing at 2× for proposals; the drawing carries its own colours (a white engineering sheet), so the
PNG matches the screen in either theme. Tall stairs thin the labels (every 2nd or 5th floor) but always
label the fire floor and any floor that fails a check.

Rendered as an Engineer on the sample: clicking L14 moved the fire floor (the form's field read 14)
and the fan went 5,882 → 5,889 CFM; hovering G showed 61.9 Pa, 0.131 m³/s, 104 N, "Over the limit";
the PNG saved (1280 px wide) with the fan, the open door on L14, G–L4 red and the stack arrow.

## 2026-10-14 · HVAC Tools: Pressurization (floor by floor) and Smoke Exhaust

The owner asked for building pressurization and smoke evacuation design in HVAC Tools, saw four mock
programs (A quick calculator, B wizard, C floor-by-floor schedule, D building section view) and chose
*"C, plus D later"*. This is C; D (the clickable section drawing) is not built.

**Pressurization** (`/tools/pressurization`, `lib/hvac/pressurization.ts`). Quick answer at the top —
fan CFM @ in.wg, a status chip, "Select fan" and "Calc sheet (.xlsx)". Inputs: criteria preset (EN
12101-6 Class A / Class B, NFPA 92 sprinklered, custom), the stair (floors, floor height, outdoor and
stair temperatures), the door (size, leakage area from EN 12101-6 Annex A, exit door, other leakage,
closer force), fire floor, duct leakage %, duct losses. Each floor gets ΔP, leakage, door force and a
check: the fan is sized so the weakest floor holds the design pressure, and stack effect
(3460·h·(1/T_out − 1/T_stair)) lifts the rest; a floor whose door force passes the limit is "Over", one
below the minimum "Under". Airflow = max(all doors closed, fire-floor door open at the criteria velocity
+ the others' leakage) + duct leakage; fan pressure = top floor + losses; relief vent area for the
open-door air. Chart and schedule side by side. The sample (15 storeys, 32 °C out / 26 °C stair, Class
A) shows the point of the tool: L15 holds 50 Pa, the ground floor ~62 Pa, and the lowest floors are over
the 58.2 Pa a 100 N door force allows on a 0.9 × 2.1 m door.

**Calc sheet** (`/api/tools/pressurization/xlsx`, `lib/excel/pressurization-xlsx.ts`): criteria,
inputs, the floor schedule with coloured checks, airflow and fan, flags, method — solved again on the
server from the inputs. Page Break view at 120%. Sales / Engineer / admin, like the HVAC Tools menu.

**Smoke Exhaust** (`/tools/smoke-exhaust`, `lib/hvac/smoke-exhaust.ts`): atrium / mall by the NFPA 92
axisymmetric plume (flame height, mass flow, smoke temperature and density, exhaust volume, per-point
plugholing limit and the fewest points that avoid it, make-up air and its opening area, suggested EN
12101-3 fan temperature class), or car park / basement by air changes. "Select fan" per exhaust point.

**Fan Selector** reads `?airflow=&airflowUnit=&pressure=&pressureUnit=` and pre-fills the duty; the
user still presses Select. (Its "tag" control is the fan-family filter, so nothing is passed to it.)

Rendered as an Engineer: the sample shows 5,882 CFM @ 1.20 in.wg, "5 floors over the door-force
limit" (G–L4 red on the chart and in the schedule, L5 at 58.0 Pa just inside 58.2); the sheet downloads
(~10 KB); "Select fan" lands on the Fan Selector with 5882 CFM and 1.2 in.wg filled in. Smoke Exhaust:
71,832 CFM, 4 × 17,958 CFM, no plugholing; the car-park sample 42,378 CFM over 2 fans.

Criteria and design fires are starting figures; the screens and the sheet say to confirm them against
the Fire Code (RA 9514 IRR) and the PSME Code.

## 2026-10-14 · Bought-in orders: "awaiting" follows the purchase request

The owner: *"Order 3512 is flashing for Allan Ramos and Purchaser but we cannot find anything to be
approved by purchaser."* (Frozen order workflow — the owner approved this fix in the conversation.)

**Cause.** `pendingStep` named the Purchaser for a bought-in order for the whole time it sits at
"For PO creation" (`released`) — from payment cleared until Sales notifies the client — without
looking at the order's purchase request. That request is raised already Approved, so its first step
is the Payment Approver's "Approve purchase"; after that the PO is with the Purchaser, then
Accounting, the Payment Approver, Logistics… The orders list badge, the order page's approvers, the
approver alarm and My Dashboard all read `pendingStep`, so all four pointed at the Purchaser.

**Fix.** `boughtInPurchasePending` (lib/bought-in-pending, pure) reads the order's department
requisitions: any bought (PURCHASED onward) → Sales, "Notify Client — Order Ready" (the same test
`notifyClientBoughtInOrder` makes); otherwise each live request's next step — APPROVED without the
purchase approval → Payment Approver; approved, no PO → Purchaser; PO prepared → Accounting; later
statuses → that step's role (`purchaseStepsFrom` / `effectiveStepRole`); none live → the Purchaser, as
before. `pendingStep` takes it as an optional last argument, used only for a bought-in order at
`released`. The order page builds it from the requests it already loads; the list, alarm and My
Dashboard use `boughtInPendingLookup` — one small SQL read for the orders at `released` (status, PO
present, approve_po signed), no PO JSON. No buttons, gating or stage order changed.

Rendered on three test orders at "released": request Approved, not purchase-approved → "Approve
purchase · Payment Approver — Rey Gil" on the order card and list badge, on the Payment Approver's My
Dashboard, not the Purchaser's; PO prepared → "Voucher & Check Prepared · Accounting"; bought →
"Notify Client — Order Ready · Sales". The purchase chain's own badge on the same orders already said
the same — only the order-level hint was wrong.

## 2026-10-14 · Receipt unit: "pc" for one, "pcs" for two or more

The owner: *"retain pc if Qty=1, if Qty=2 or more use pcs instead"*. `receiptUnit(unit, qty)`: a
piece unit (any spelling, or none) prints "pc" when the qty is 1 and "pcs" when it is 2 or more; other
units pass as written. In the box, changing a line's qty flips its unit between "pc" and "pcs" (only
when the unit is one of those two, so a typed "set" or "lot" is never touched).

## 2026-10-14 · Receipt unit: "pc", not "Pcs"

The owner: *"change Pcs to pc"*. The Receipt Generation prefill now prints pieces as "pc": a line with
no unit, or any spelling of piece(s) from the catalogue ("Pcs", "pcs", "Pc.", "piece"…), reads "pc"
(`receiptUnit`); other units (set, lot, m, kg) pass as written. A blank line added in the box starts
at "pc" too. The unit is still editable before download.

## 2026-10-14 · Receipt Generation: Engineers too

The owner: *"Add receipt generation in engineer role"*. `canGenerateReceipts` now also lets a user
whose base role is ENGINEER in — the order page's Receipt Generation box (still only on VAT Inclusive,
Zero Rated and VAT Exclusive +12% orders) and the download route, both read the one rule. The grid's
Engineer cell moved false → true; nothing else moved (Sales, Sales Head, Purchaser, Warehouse, Plant
Manager, Logistics stay shut).

## 2026-10-14 · Purchase due date on combined POs (Approved / Budgeted)

The owner: *"Add purchase due date same as 1st picture to combine PO of Purchasing Approved, Budgeted
tab. Add purchase due date in single PO of Purchasing Budgeted tab."* (Phase 4 — approved by the owner
in this request.)

**Combined PO.** The combined-PO card's footer now carries the same purchase due control as a single
PO, in the same place: after "Print PO & 2307", before the check badge. A combined PO is bought in one
go, so it has one date: `setPurchaseDueFor(ids, date)` writes it to every request on the PO in one
`updateMany` (same rule as before — Purchaser, Payment Approver, admin; `canSetPurchaseDue`), and
`setPurchaseDue` is now that action for one id. If a combined PO's requests ever carry different dates
(set before they were combined), the card shows the earliest with "(earliest)"; changing it sets one
date for all.

**Single PO, Budgeted.** Already rendered the control (`PurchasingChain`, next to Print PO): for the
Purchaser, Payment Approver and admin it shows "Add one" / "Change"; other roles see it only once a date
is set. Nothing to change there.

Rendered as the Purchaser, Budgeted tab: both combined POs show "No purchase due date · Add one"; set Oct
20 on PO-…770 → "Buy by Oct 20, 2026 · Change", and both of its requests hold 2026-10-20. One request of
PO-…762 given Oct 10 → "Overdue — Oct 10, 2026 (earliest)". Admin and Payment Approver the same;
Accounting sees no control where no date is set.

## 2026-10-14 · Receipt description details joined with " / "

The owner: *"change the - to /"*. `joinDescription` now joins the Product Selection description lines
with " / " ("Ceiling Cassette / KDK Brand / Model: 24CHG"); a continuation row reads "/ Belt driven /
Galvanized housing". Wrapping (48 characters a row) is unchanged.

## 2026-10-14 · Receipt lines take the quotation's full Product Selection description

The owner, on order 2026 - AFBM00003289S: the receipt's qty, unit and description must come from the
quotation's Product Selection box; *"Fit the product Selection box description rows to Receipt
Generation description row, separate Product Selection Description with 'space-dash-space'. If Receipt
Generation Description row is filled up, use another row if needed."*

The prefill used only the description's first line ("Ceiling Cassette"). Now `joinDescription` joins
every line with " - " ("Ceiling Cassette - KDK Brand - Model: 24CHG") and `wrapDescription` breaks it
into rows of at most 48 characters, between words: the first row carries qty, unit and price; a
continuation row carries only the rest of the description. 48 because both receipts share the rows and
the Sales Invoice's description runs C–I (≈45.6 Excel width units at 10pt) before the price column; the
Delivery Receipt's is wider (≈78). Continuation rows count toward the SI's 7 rows and the DR's 13 a page.

Rendered as Accounting: the KDK line on one row; a five-detail blower line on two ("Centrifugal Blower -
Model: CB-18 - 2HP 3PH 230V" / "- Belt driven - Galvanized housing"); the same rows on SI and DR in the
download, then "Nothing follows".

## 2026-10-14 · Client due date: set on the order, shown (greyed) on the Purchase Plan

The owner: *"wire Client Due date in order workflow to purchase plan, Sales role, admin role, engineer
role, payment approver role will input the client due date in order workflow and will reflect in client
due purchase plan. Gray out the client due date in purchase plan, Editing client due date will be
available only in order workflow. Do not remove the history link in purchase plan and add history link
in order workflow."*

**One date, on the order.** The Phase 1 picker is now the only place the client due date is edited
(same four seats, `canEditClientDue`). The plan's `savePlanClientDue` action is removed; its Client due
date cell is a greyed, dashed, read-only box with the date, who set it, "Change on the order" (→
`/orders/{id}#phase-1`) and History.

**History, atomically.** `classification.clientDue` now carries `history` (from → to, who, when; newest
first). The action writes the date, the stamp and the new history line in ONE `jsonb_set` statement,
so there is no state where the date moved and the trail doesn't say who moved it; re-saving the same
date writes nothing. The order's box has "History (n)".

**The plan reads the order** (`planClientDue`): once an order has a record, every MRF row of that
order shows the order's date, and its History is the order's trail followed by any client-due edits
made on the plan before the move — nothing anybody did is dropped. An order with no record yet keeps
showing a date that was typed on the plan for that MRF, with "Set on this plan before — set it on the
order", so no date disappears the day this ships.

Rendered: Sam Sales sets Oct 20 then Oct 24 on the order → History (2) on the order ("Oct 20 → Oct 24",
"Set to Oct 20"); on the plan both MRF rows of that order show Oct 24 greyed, no input, the same
History (2) and the link; a third order's MRF with a pre-move plan date (Sep 14, JayR Basal) still
shows it with the note. Purchaser and Sales alike get no input on the plan.

## 2026-10-14 · Client Due Date in the Phase 1 box

The owner: *"In phase 1 box at the farthest right side put a word 'Client Due Date' put a date picker
below the word. This addition will help us monitor the client due."* Phase 1 is frozen; this is the
owner's own explicit ask, and it is display + a date — it changes nothing about who acts, the steps,
the gating or the stage progression.

Stored on the quotation's classification as its own key, `clientDue` ({date, byName, at}) — beside the
workflow, never inside it — and written with a single `jsonb_set` (or `- 'clientDue'` to clear), not
a read-modify-write of the blob, so a date pick can't undo a workflow step saved a moment earlier.
Who may set it is the owner's existing ruling for a client due date (`purchaserPlanAccess`
`canEditClientDue`: Admin, Engineer, Payment Approver, Sales); everyone else sees it read-only. Under
the date: the Purchase Plan's colour and "Due in N days / Overdue by N days", and "Set by … · when".

Rendered: Sam Sales picks Oct 17 → saved, "Due in 3 days" (amber), survives reload; stored with name
and time; the workflow JSON byte-identical before and after. Purchaser and Accounting see "Oct 17, 2026
· Due in 3 days · Set by Sam Sales" with no picker. The picker sits at the card's right edge.

## 2026-10-13 · Delivery Receipt over several pages — 13 lines a page, DR (2), DR (3)…

The owner: *"allow printing of multiple pages for Delivery receipt."* Their answers: **13 lines** fit
one page of the booklet (the template's note said 16, its print area held 14), and the rest go on
**more DR sheets**.

So `formLines` lays the DR out as 13-line pages (`drPages`), "Nothing follows" after the last line
when its page has room, up to a ceiling of ten pages (the old 16-line refusal is gone). Page 1 stays
on the DR sheet (rows 5–17, via Input G15:I27; rows 18–20 now empty). Pages 2+ are **copies of the
uploaded DR sheet** — "DR (2)", "DR (3)"… straight after DR — with the same header formulas (client,
date, TIN, address from Input) and their lines as values. Each copy is a full package citizen
(`addSheetCopies`): its own sheet part and relationships, its **own byte copy of DR's printer
settings**, the content type, a workbook entry, its own print area (`A1:K18`, unchanged — 13 lines fit
inside it), CR's print area re-indexed so it still means CR, and the document properties' sheet list.

Tests: 17 lines → DR 1–13, DR (2) 14–17 + Nothing follows, header on both; 30 lines → tabs Input, SI,
DR, DR (2), DR (3), CR, print areas on the right sheets, copies' cols / rows / merges / margins / page
setup identical to the template DR, two distinct printer-settings parts each byte-equal to DR's. A
second parser (ExcelJS) reads the six sheets and print areas back; every XML part is well-formed.
Rendered: a 17-line order's box says "prints on 2 pages: DR, DR (2)" and the download matches.

## 2026-10-13 · Receipts template: SI column A widened to 7.86

The owner: *"In SI tab of the downloaded excel file change Column A from 6.91 to 7.86."* Changed in the
template itself (`templates/bir-receipts-template.xlsx`), so it stays the one source of truth and a
future upload simply replaces it. Excel stores a width with its cell padding: the 6.91 the owner sees
is stored as 7.54296875, an offset of 0.633 on their screen, so 7.86 is stored as 8.4921875 (the
nearest 1/256). Only that one `<col>` tag differs — every other part of the package, and every other
byte of the SI sheet, is identical to before. A test pins it in the downloaded file.

## 2026-10-13 · Receipts workbook opens in Page Break view at 120%

The owner: *"default the downloaded excel file to Page Break view 120%."* Every sheet's `<sheetView>`
now carries `view="pageBreakPreview"`, `zoomScale="120"` (the zoom it opens at) and
`zoomScaleSheetLayoutView="120"` (Page Break Preview's remembered zoom). `zoomScaleNormal`, frozen
panes and selections stay the template's — and so, as before, every width, height and print setting.
A test pins all four sheets.

Noticed, not changed: the DR sheet's print area is `A1:K18`, but its 16 item rows run to row 20 — on
a Delivery Receipt with 15 or 16 lines, the last two fall outside the printed page. Flagged to the
owner; widening it is a print-setting change.

## 2026-10-13 · Receipt Generation moves onto the order, below Phase 6 — VAT orders only

The owner, before the tab was merged: *"Instead of appearing below Cash Request, make it appear to the
Order workflow, this will appear only on VAT Inclusive, Zero Rated and VAT Exclusive +12% transactions.
Make it appear below Phase 6 - Sales Commissions box."*

So there is no sidebar tab and no `/receipts` page. The order page shows a **Receipt Generation** box
directly under Phase 6 · Sales commission (above the admin's override card) when the order's VAT
presentation is Inclusive, Zero Rated or Exclusive +12% (`receiptsApplyTo` — not Exclusive ÷1.12) and
the viewer is Accounting, the Payment Approver or Admin (`canGenerateReceipts`, unchanged). The form
is pre-filled from that order (`receipt-prefill.ts`, read only when the box will show), stays
editable, and has "Reset to the order's figures". The workbook writer and the download route are
unchanged — same byte-for-byte layout guarantee.

Rendered: Accounting / Payment Approver / Admin see it on a VAT-inclusive order, below Phase 6, with
the order's two lines (₱700,000, VAT ₱75,000) and a working download; on the same order switched to
VAT Exclusive (÷1.12) it's gone; Sales and Purchaser never see it; no sidebar tab for anyone.

## 2026-10-13 · Receipt Generation — Accounting's BIR receipts, in their own template

The owner: *"below Cash Requests tab and above Commissions tab, add a Receipt Generation tab … enable
the Accounting role to print receipts, pattern of receipt printing is uploaded in github with filename
BIR Receipts template.xlsx. Show this tab to payment approver and admin role. Make the uploaded file
consistent, do not change the row height and the column width."*

**The template** (moved, byte-identical, to `templates/bir-receipts-template.xlsx` — not `public/`: its
sample rows name a real client and TIN) is an **Input** sheet feeding three print sheets that land on
pre-printed BIR booklets: **SI** Sales Invoice (7 lines), **DR** Delivery Receipt (16), **CR**
Collection Receipt. Their layout IS the product.

**Why not ExcelJS.** Loading and re-saving rewrites every part and drops the four
`printerSettings*.bin` parts (paper/tray for those booklets). `excel/bir-receipts-xlsx.ts` instead edits
the package as XML and changes **only cell contents**: the Input values; the SI/DR item rows pointed at
the Input lines by formula (a cleared, still-styled cell where a row is empty, so no stray "0" prints);
CR's empty merged second words line wired to Input!B9; every formula's cached result; and
`fullCalcOnLoad`. A test asserts `<cols>`, every row tag (`ht`), merges, margins, page setup, styles,
theme and all four printer-settings parts are byte-identical, and that the package has exactly the
template's parts (minus the calc chain). A small evaluator recomputes the template's formulas; run on
the template's own sample it reproduces every value Excel had cached.

**The page** (`/receipts`, `canGenerateReceipts` — Admin, Accounting, Payment Approver; grid test also
checks the tab sits between Cash Requests and Commissions): load from an order (client, TIN, Registered
Address and Trade Name-as-Business-Style from the 2303; quotation lines priced to sum to the payable;
VAT 12% / zero-rated; EWT 1% if the client withheld), the template's fields, live totals by the
template's formulas, amount in words in the template's wording ("… & 50/100"), then Download. Over 7
lines the SI prints "As per <PO>"; over 16 is refused (the template's own notes).

Rendered as Accounting: tab between Cash Requests and Commissions; order loaded (2 × ₱250,000 + 4 ×
₱50,000 = ₱700,000, VAT ₱75,000); downloaded; SI/DR/CR drawn at the sheet's real widths and heights —
names, TIN, lines, "Nothing follows", totals, words and PO in their cells. Payment Approver and Admin
get it; Sales and Purchaser neither the tab nor the route (403). LibreOffice here has no Calc, so the
check was against the XML and a true-size drawing, not an Excel print.

## 2026-10-13 · BIR 2303: Trade Name, not Name of Taxpayer

The owner, correcting the first training: *"look at the trade name instead of taxpayer name. In the
example trade name is Aerovent Fans and Blowers Manufacturing."* For a sole proprietor the Name of
Taxpayer is the owner's own name (Gil, Reyjellan Latican); the business the client trades as is in
Business Information Details → TRADE NAME 1.

So the field is now **Trade Name**: the reader is told to take TRADE NAME 1, Title Case with small
joining words lower-case ("Aerovent Fans and Blowers Manufacturing"), and to fall back to the
registered name — with a warning saying so — only when the form prints no trade name. Stored as
`tradeName`; a value saved earlier under `taxpayerName` (e.g. Modair's) still shows until someone saves
or re-reads it. A test pins the instruction, so the correction can't quietly revert.

## 2026-10-13 · Commission rules 7 & 8: documents filed, and the client's BIR 2303

The owner, on the commission criteria: *"Add [step 19 — Accounting files all delivery documents and
presses 'File Documents-Close Order'] in the criteria for release of commission"* and *"There must be
an uploaded 2303 in the client details to be able to receive commission."* Their answers to my
questions: release on the next 15th/30th after the **last** of payment, filing and 2303; counter sales
keep today's rules; the 2303 is needed only on **VAT Inclusive, VAT Exclusive +12% and Zero Rated**
orders (not VAT Exclusive ÷1.12); and every commission not yet **paid** is held — paid ones untouched.

**Why it needed doing.** The order page's Phase 6 card already waited for the order to be closed, but
the Commissions page — where the money is actually ticked onto a voucher and marked paid — approved on
₱1M + full payment alone. Both now read rules 7–8 from the one engine (`groupByPersonMonth`), with the
pure helpers in `lib/commission-holds.ts` so the browser can name a hold in the engine's own words.

- **Held** = no amount, no release date, not voucherable, not markable paid; the sale **still counts**
  toward the month's ₱1M. The Sales Head's 0.25% is held with the deal it comes from.
- **Release** = next 15th/30th on or after the latest of full payment, the `documents_filed` stamp, and
  the client's **first** 2303 upload (`firstUploadedAt`, kept on replace — a clearer copy never pushes a
  payout back). Still never before the 15th of the month after the sales month.
- **Where it shows**: Commissions row "On hold" + the reason; an "On hold" tile; rules 7–8 in the
  "How a commission is earned" card; the order card's amber box with a link to the client's profile
  and no buttons. Every order-card step (approve, voucher, approve voucher, release budget, received)
  re-checks on the server, as does Mark paid.
- **Read cost**: which clients have a 2303 is picked out of the account registry by Postgres
  (`bir2303OnFile`) — the 296 KB blob never crosses the wire.

Rendered (₱700k + ₱700k VAT-inclusive, Sep, both paid): filed order with no 2303 → "On hold · Client's
BIR 2303 not uploaded"; unfiled → both reasons; 2303 first uploaded Oct 8 (replaced Oct 28) → the filed
one "Approved · Release Oct 15" and into Ready for payout. Order card: amber hold box, no buttons, no
"awaiting" step; with the 2303, approved automatically.

## 2026-10-13 · BIR 2303: the client's account holder, not every salesperson

The owner: *"Allow sales account holder, accounting, admin and payment approver change the 2303
section."* Two moves in the grid: **Sales narrows** to the client's own sales in-charge — any other
salesperson now sees the fields and the eye but can't change them — and **the Payment Approver gains**
upload / AI read / edit. Engineer stays eye-only.

"Account holder" is the person in the profile's Sales in-charge box: the open assignment, or for a
client never assigned, the creator of its first inquiry (`accountHolderId` in `lib/account.ts`, the same
fallback the profile uses). It is a fact about the client, so every caller — page, upload route, view
route, AI route, both actions — passes it to the one pure rule.

Rendered: Sam Sales (holder) edits; a second salesperson gets neither the link nor Edit, and 403 from
both routes; Payment Approver, Accounting, Admin edit (the approver's save stamped "Rey Gil");
Engineer and Purchaser refused.

## 2026-10-12 · BIR 2303 in Client details — upload, eye, AI read

The owner taught the form off a sample certificate (TIN & Branch Code, Name of Taxpayer, TIN Issuance
Date, Taxpayer Type, Registered Address), then: *"Add the following in Client Details … Add a link
wherein the sales role or accounting role can upload the BIR 2303, put an eyeview and use AI reading to
autofill the additional fields."* The 2303 is what VAT-inclusive, VAT-exclusive (+12%) and zero-rated
transactions will lean on.

**Where it lives.** No migration. Like the TIN before it, it rides in the account registry
(`AccountData.bir2303`). The 2303's TIN & Branch Code **is** the client's existing `tin` — the one the
Sales Summary prints — so there is one TIN, not two. The registry parser now knows `bir2303`; it had
to, because every registry writer saves what the parser returns, and an unknown field is a deleted one
(verified: saving the old "Edit client details" dialog keeps the 2303 intact).

**Who** (`bir2303-access.ts`, grid test beside it): Admin, Sales, Accounting upload / read / edit;
Payment Approver and Engineer get the eye only; everyone else neither. The five fields show to whoever
opens the profile, as the TIN always has. The route, the AI route and both actions all ask the same
function.

**The flow.** Upload BIR 2303 → stored under `customers/{id}/bir2303/` → the AI reads it at once and
fills the editor → a person checks it against the eye and presses Save. The AI never saves: it fills
the boxes, someone signs for them. Reads are capped at 3 per file (admin unlimited); a new upload has
its own 3. The route reads the file on the client's record, never a path from the browser.

**Rules the code enforces, not the model.** The TIN is 9 digits plus a 3- or 5-digit branch code
(older forms `000`, current `00000`) and is kept exactly — never padded or trimmed; anything else is
refused with the digit count. The issuance date must be a real date. A read the code can't stand behind
leaves that box empty with the reason. Taxpayer Type drops the parenthetical ("… (Resident Citizen)"),
as the owner wrote it.

Rendered as Sales: upload → editor filled with the owner's sample (201-616-609-00000 · Gil, Reyjellan
Latican · January 29, 1999 · Single Proprietorship Only · 7635 Narra Road …) → Save → shown with "Last
saved by Sam Sales"; a 13-digit TIN refused. Per seat: Accounting / Admin get Replace · Read with AI ·
Edit; Payment Approver / Engineer the eye only; Purchaser nothing, and 403 from both routes. (Storage
and the AI were stubbed in the harness — it has neither.)

## 2026-10-11 · Purchase Plan: the ten coming due, then "Show N more"

The owner: *"show the 10 soon to due rows with show more button at the bottom same as"* the Rejected /
Cancelled box.

The main table now shows **ten rows, then "Show N more"** (and "Show less" once open) — the same word
and the same place as the box below it. The cap counts rows, not groups: with a grouping on, the first
ten rows are kept in their groups and a group past the tenth row waits for the button. Search and sort
apply first; the button counts what they left.

Making the first ten the *soon to due* ones needed one rule in the sort. Sorting by Purchase due date
used to put a row whose purchase was **already received** in date order with everything else — and a
received row usually has the oldest date, so it took the top slots as if it were most overdue. Now the
due-date sort ranks **still owed** first, then **received**, then **no due date**, in both directions;
within each class the date order is unchanged.

Rendered as Purchaser with 14 open MRFs (3 received, 10 owed, 1 with no date): "14 open MRFs", rows
Sep 9 (overdue 32 days) → Oct 5 → Oct 12 → … → Nov 15, then "Show 4 more"; clicked → 14 rows, the
no-date MRF last; "Show less" → 10.

## 2026-10-11 · MRF no. lands on the MRF's card, not its printable form

The owner, after clicking an MRF no. on the Purchase Plan and getting the printable "Consumables, Tools
& Material Request Form": that was not the "specific MRF" they meant. It is the MRF **in the order's
workflow** — the card in Phase 3 · Materials, where its buttons are.

So **MRF no. → `/orders/{id}#mrf-{mrfId}`**. Each MRF card in `material-requests.tsx` now carries
`id="mrf-…"`, `scroll-mt-24` (clears the sticky top bar) and Tailwind `target:` styles that ring the card
while it is the page's target. Display only — no workflow, gating or buttons change in the frozen Phase
3 file. The plan's link is a plain `<a>`, not Next's `<Link>`, on purpose: `:target` only updates on a
real navigation, and a full load is also what makes the browser do the scrolling.

Phase 3 shows whenever an order has any MRF, so the anchor exists for every role that has the plan.

Verified as Purchaser, Sales and Payment Approver: URL `/orders/…#mrf-…`, MRF #0272's card 96px from
the top, `:target` true, ring drawn; its "Office Request Received" button right there.

Noticed while looking: the order page's own MRF card says **"Completed"** for an MRF still awaiting
"Office Request Received" — the same ambiguity just fixed in the plan, in frozen Phase 3. Flagged to the
owner, not changed.

## 2026-10-11 · Purchase Plan: rejected and cancelled MRFs get their own box

The owner: *"in Purchase Plan, make a separate box for Rejected/Cancelled MRF."*

Two kinds go there (`closedInfo`):
- the **MRF itself was cancelled** — stamped with who (`handledByName`) and when; these used to be
  left off the plan altogether;
- **every purchase request raised from it was rejected or cancelled** in Purchasing — with the
  decider, the time, and for a rejection the reason (`decisionNote`); these used to sit in the main
  table reading "Rejected".

Two rules worth stating: **one rejected request beside a live one is not closed** — the MRF is still
being bought, so it stays on the plan; and **a completed MRF never goes in the box** — it finished, it
wasn't called off. The box is read-only, newest first, ten rows then "Show N more".

**The tile and the table count by the same rule** (`isPlanActive`). That meant the dashboard needs
each MRF's purchase-request statuses — two columns, read only for the five seats that see the tile.

Rendered: #0901 (MRF cancelled by Admin Ana) and #0902 (purchase rejected by Rey Gil, "Over budget —
find a cheaper supplier") in the box, newest first; #0903 (one rejected, one live request) stays on the
plan. Tile 6, "6 open MRFs", 6 rows.

## 2026-10-11 · Purchase Plan: each link goes where its label says

The owner: *"make MRF clickable, once clicked it will be redirected to specific MRF. Order number is
clickable but it is redirected in the wrong page, it should be redirected to the workflow of the order
number."*

My first build pointed **Order no.** at the MRF's own form page — a number that names an order, leading
to a form. Now a row carries two links: **Order no. → `/orders/{id}`**, the order's workflow; **MRF no.
→ `/orders/{id}/mrf/{mrfId}`**, that one MRF (which has its own "Back to order").

Verified as the Purchaser, Sales and an Engineer: Order no. landed on the order page with its stage strip
and Phase 1 / 2 cards; MRF no. landed on the MRF 0262 form. My first click test reported both wrong —
the links navigate in-page, and I read the address before the navigation finished. Reading the hrefs
showed the links were right; waiting for each navigation confirmed it.

## 2026-10-11 · Judged at Receive & Add Stock, not at Item Bought

The owner, on the entry below: *"Better reference for this is when warehouseman press the button
Receive & Add to stock."*

I had used **Item Bought** (`purchasedAt`), reading the schema's "when the purchase has to be made
by" literally. The owner's reference is the one that matters on the floor: the purchase is done when
it lands in stock, where the department can be served from it. So `receivedOn` now reads
`receivedAt` — stamped by Receive & Add Stock, by the single and combined receive actions alike — and
**only on a COMPLETED request**, so a receipt that was rolled back never counts. (An Office
requisition linked to an order skips warehouse receiving and is stamped when it's checked, which is
also when it completes.)

The consequence worth stating: **bought but not yet received keeps counting down**, and goes red past
its due date — it is still owed. Rendered: #0280, bought Oct 10 and not yet received, is back to red
"Overdue by 2 days"; the three received rows read "Received Sep 7 · on time", "Received Sep 12 · 3
days late" (grey) and "Received Sep 17 · on time". Still fits at 1500px and 1366px.

## 2026-10-11 · "Completed" was the purchase, not the MRF

The owner, over a Purchase Plan full of green **Completed** badges flagged *Overdue by 33 days*: *"how
do we know or what is our basis for us to say that the MRF is completed?"*

We didn't — and that was my labelling. Two different "completed"s:

- an **MRF** is completed only when the requesting department presses *Request Received* with every
  item released (`confirmMaterialReceipt`, orders/actions.ts) — and then it leaves the plan;
- a **purchase request** is COMPLETED at the Warehouse's *Receive & Add Stock*, the last purchasing step.

The plan showed the second under a column headed "MRF status", on rows that are on the plan precisely
because the MRF is still open. So it said "done" about things that weren't, and then painted them red
for a deadline that had already been met or missed.

**Status.** When the purchase is complete, the column now says where the MRF actually is:
*Received in stock · awaiting release* (Warehouse to release), *Partly released*, or *Released ·
awaiting confirmation* (department to confirm). They sort and group after Budgeted, in that order.

**Colour.** `purchaseDueAt` is documented as *when the purchase has to be made by*, so the event it
is measured against is **Item Bought** (`purchasedAt`) — not arrival in stock, which is what I first
offered the owner; the schema comment corrected me before any code was written. Once bought, the
countdown stops: green *Bought Sep 7 · on time*, or a **grey** pill with *Bought Sep 12 · 3 days late*
in red text. Grey, not red: red means "act now", and there is nothing left to act on. A split MRF counts
as bought when its last live request is.

Owner's choice: the rows **stay on the plan** — they are still open work, just not purchasing work.

**Rendered** with five rows mirroring the screenshot: #0262 received, not released → "Received in stock ·
awaiting release", green "Bought Sep 7 · on time"; #0272 released, unconfirmed, bought 3 days after due
→ "Released · awaiting confirmation", grey "3 days late"; #0276 partly released, bought on the due day →
green; #0280 bought a day late but not yet received → "Budgeted", grey "1 day late"; #0284 not bought →
still red "Overdue by 2 days". The longer labels first pushed Client due date off the card; they now
wrap, and all eight columns fit at 1500px and 1366px — checked in the picture as well as the measure.

## 2026-10-11 · Purchase Plan: renamed, sortable, groupable, and coloured by due date

The owner: *"1. rename purchaser plan to purchase plan · 2. Add an option to sort, group and arrange
ascending and descending by date, order number, account holder, status, type, purchase due date and
client due date · 3. Add color indicator in Purchase Due Date Column — Yellow: 7 days before, Amber:
3 days before, Red: overdue, Green: on time."*

**Renamed** wherever a person reads it — tile, title, messages — and the page moved to
`/purchase-plan`, with `/purchaser-plan` left as a redirect so a saved link still lands. The database
tables (`PurchaserPlanEntry`, `PurchaserPlanEdit`) and the internal file names keep the old spelling:
nobody sees them, and renaming a table means another migration for no visible gain.

**Sort / group / direction.** A *Group by* box, a *Sort by* box and an *Ascending / Descending*
button, over the seven fields named. Clicking a column header is the same control. Two choices worth
recording:
- **Blanks stay last in both directions.** A row with no due date isn't the earliest or the latest —
  it's undecided — and flipping to descending shouldn't drag every undecided row to the top.
- **Status sorts and groups by stage**, Requested → Pending → Approved → Budgeted → Completed, not
  alphabetically (which would put Approved before Requested).
Dates group by month. The viewer's last choice is kept in their own browser (`localStorage`, wrapped so
a private window just gets the default).

**The colours** (`purchaseDueTone`), in whole Manila calendar days from today:

| | days to the due date | |
| --- | --- | --- |
| Red | past it | overdue |
| Amber | 0–3 (due today counts — it isn't late yet) | |
| Yellow | 4–7 | |
| Green | more than 7 | on time |
| none | no due date set | |

"Today" is computed on the server in Manila time and handed down, so two viewers in different
timezones never see different colours. The colour is never the only signal: each date also says
*Overdue by 2 days* / *Due today* / *Due in 5 days*. Amber is drawn in **orange** shades — Tailwind's
amber is a hair from its yellow, and two bands nobody can tell apart would defeat having two.

**Rendered** against seven MRFs spanning every band: Oct 9 → red "Overdue by 2 days"; Oct 11 → amber
"Due today"; Oct 14 → amber "Due in 3 days"; Oct 15 → yellow; Oct 18 → yellow "Due in 7 days"; Oct 19
→ green "Due in 8 days"; no date → no colour. Descending kept the undated row last; grouping by status
ran Requested → Pending → Approved → Budgeted; by type, "No type yet" last; the choice survived a
reload. The table fits its card with no sideways scroll at 1500px and 1366px. Permissions unchanged on
the new address for all seven seats.

One honest note on my own measuring: "Purchase to supplier" looked clipped in its dropdown while my
width check said it fit — the check measured the wrong thing. The box now sizes itself to its longest
option, which holds whatever font a viewer's computer uses.

## 2026-10-11 · The Purchaser Plan — Sales joins, and the two columns split

The owner: *"Add sales role who can see the Purchaser Plan tile, sales role can add and edit client
due date. Purchaser role cannot add and edit the client due date. Engineer role, admin role and
payment approver can edit and add client due date."*

One edit flag became two, `canEditType` and `canEditClientDue`, in the same single rule
(`purchaser-plan-access`) the tile, page and server actions all read:

| | sees | Type | Client due date |
| --- | --- | --- | --- |
| Admin · Payment Approver · Engineer | ✓ | ✓ | ✓ |
| Purchaser | ✓ | ✓ | **—** |
| Sales | **✓** | — | **✓** |
| everyone else | — | — | — |

Sales was granted the Client due date and nothing else, so Type stays with the four who had it.
Holding two seats gives the union. The server refuses each field on its own flag, so the read-only
cells are enforced, not just hidden.

**A correction made on the way.** I first said a plain Sales user is redirected away from My
Dashboard and would never see the tile. The comment I'd read says so, but the code it sits above
doesn't: `hasRole` includes the SALES and ENGINEER account roles. The tile reaches them, and the
render below shows it.

Rendered: Admin, Payment Approver and Engineer can edit both columns. The Purchaser sees the tile with
Type editable and Client due read-only; Sales sees the tile with Type read-only and Client due
editable. Warehouse and Accounting get no tile and are refused the page. Sam Sales set #0450's Client
due to Nov 5, and the Purchaser saw it read-only with the whole trail underneath: Sam Sales, Admin Ana,
Elena Cruz. A deliberate grant of the Client due date to the Purchaser failed the grid before it was
reverted.

## 2026-10-11 · The Purchaser Plan — every editor, not just the last

The owner, on the "who last set it" stamp: *"Record every person who made the edit for tracking
purposes."*

The stamp answered *who touched this most recently*. It could not answer *who else did*, and each new
edit overwrote the last person's name — exactly the information you want when a due date turns out to
be wrong.

So the plan now keeps **`PurchaserPlanEdit`** (added to migration 0060, which hadn't been applied yet;
the file stays safe to re-run): one row per change — field, from, to, who (id and name), when.
**Append-only**: nothing ever updates or deletes a row, so the trail can't be rewritten. The change
and its trail row are written in **one transaction**, so there is no state where a value changed and
the trail doesn't say who did it. Re-saving a value that's already there writes nothing — a trail full
of "Oct 24 → Oct 24" would bury the changes that matter.

On the page, each field keeps its latest-editor stamp and gains **History (N)**, which opens every
change newest first: *"Oct 24, 2026 → Oct 30, 2026 · Admin Ana · Oct 11, 11:53 AM"*.

Rendered: four people changed MRF #0450 in turn — Allan Ramos (Type → Purchase to supplier), Rey Gil
(→ For fabrication), Elena Cruz (Client due → Oct 24), Admin Ana (→ Oct 30) — then the Purchaser
re-saved "For fabrication" unchanged. The table holds exactly those four rows, with their from/to, and
nothing for the re-save; History (2) under each field listed all of them, newest first.

## 2026-10-11 · The Purchaser Plan

The owner uploaded *PURCHASER TABLE updated.xlsx* and asked for it as a live table behind a dashboard
tile, for the Purchaser, Engineer, Admin and Payment Approver: Type · Order no. · Ordered date ·
Account holder · MRF no. · MRF status · Purchase due date · Client due date.

### What the workbook settled before anything was asked

Two tabs. **"Test 1"** is the requested layout — eight columns. **"Copy 1"** carries sample rows, and
they answer the biggest question on their own: it is **one row per MRF** (order 3747A appears four
times, for MRFs 0450–0453). Copy 1 also has Company name; Test 1 drops it — consistent with the
Purchaser already seeing "Client hidden" — so the plan follows Test 1 and shows no client.

### What the owner ruled

- **Rows**: open MRFs only — completed and cancelled ones drop off.
- **Ordered date**: the first payment (a terms client's PO date) — `saleRecognitionDate`, the date the
  system already dates a sale by.
- **MRF status**: the **Purchasing tab name** (Pending / Approved / Budgeted / Completed / Rejected /
  Cancelled), computed with the workspace's own `statusBucket` + `isBudgetCommitted`, so a
  Plant-Manager-approved MRF reads Pending here exactly as it does in Purchasing. An MRF that never
  reached Purchasing says where it is: Requested / Issued from stock / Partly issued. A split
  requisition reports the request furthest behind.
- **Who edits**: all four roles, and **show who edited and when** — every Type and Client due date
  carries its editor and timestamp underneath.

Decided without asking: **Account holder** is the quotation's prepared-by salesperson, the person
commissions credit; **Purchase due date** is the due date set in Purchasing ("Add one"), the earliest
if an MRF was split; **Order no.** opens the MRF itself (`/orders/{id}/mrf/{mrfId}`); default order is
Purchase due date, soonest first — the column the owner's sheet carries its sort arrow on.

### Built

- `PurchaserPlanEntry` (migration **0060**, RLS block included): only the two human columns, each with
  by/at. Everything else is read live, never copied, so it cannot go stale.
- `lib/purchaser-plan` (pure rules, 20 tests) · `lib/purchaser-plan-access` (one gate for tile, page and
  actions; grid test across 11 seats, which caught a deliberate widening to the Warehouse) ·
  `lib/purchaser-plan-data` (reuses My Dashboard's narrowed, slimmed order query — no new egress
  fingerprint).
- The tile's number is counted in the loop My Dashboard already runs, so it costs no read.
- The page reads on click, so the plan's data never rides along on every dashboard load.

### Rendered

| | tile | page |
| --- | --- | --- |
| Purchaser · Engineer · Admin · Payment Approver | "3 · Purchaser Plan" | 3 rows |
| Sales · Warehouse · Accounting | none | refused |

Before the migration: rows shown, with a banner naming 0060 — nothing crashes. After it: the Purchaser
set MRF #0450 to *For fabrication* and Client due *Oct 24, 2026*; both read "Allan Ramos · Oct 11,
11:40 AM" and survived a reload. #0453 (Budgeted, due Oct 8) sorts above #0450 (Approved, due Oct 13);
#0451 (Requested, no due date) sits last; completed #0452 is absent. The Order no. link opened the MRF
for the Purchaser, Engineer and Payment Approver. The table was measured to fit its card with no
horizontal scroll.

## 2026-10-10 · Confirm what you asked for, not what your seat could

The owner, on the Purchaser's dashboard: *"In my dashboard, show only the task related to each role
except for admin role."* — over a list of *"Confirm materials received · MRF #0420 / #0351 / #0404 /
#0436 / #0324"*.

### Why the Purchaser had them

Every one was an **Office** MRF. Office has no production head, so five seats count as its requestor —
Admin, Sales, Engineer, Purchaser, Payment Approver (`isOfficeMrfRequestor`, an earlier owner ruling).
The dashboard handed each of them **every** Office confirmation, whoever had actually raised the
request. The Purchaser was being asked to confirm receipt of materials other people had ordered.

Two leaks of this shape were found; the owner was asked about both:

- **Office MRF confirmation** → *"Who raised it"*: only the raiser, plus Admin. **Changed.**
- **Sales-owned steps** (Sales 2nd QC, POD approval…), which show to every Sales and Engineer user on
  every order → *"Leave as is"*. **Unchanged.**

### The change

`lib/mrf-confirm-task` decides whose dashboard lists the task. It is **narrower than, never wider
than** the server's rule: the viewer must still pass `isMrfRequestor`, and then, for an Office MRF, must
be the person named in `raisedByName` (or Admin). Production-department MRFs are untouched — they
already go to exactly one role, that department's head.

It changes **who is told**, not **who may act**. `confirmMaterialReceipt` and the order page still
accept any of the five Office seats (frozen Phase 3 gating, not touched), so a colleague can still
confirm on someone's behalf — the Purchaser keeps *Office Request Received* on the order page.

**The orphan guard.** An MRF records its raiser by name, stamped from the account name. If no account
answers to that name any more — renamed, removed — narrowing would leave the task on Admin's list
alone. So an unresolvable raiser falls back to every Office seat, as before. The account names are
read once, and only when an unconfirmed Office MRF is actually met.

### Rendered

Two Office MRFs, both released and unconfirmed: #9001 raised by Sam Sales, #9002 by a name no account
holds.

| dashboard | #9001 (Sam Sales) | #9002 (orphan) |
| --- | --- | --- |
| Admin | shown | shown |
| Sam Sales | **shown** | shown |
| Purchaser | **hidden** | shown |
| Payment Approver | **hidden** | shown |
| Engineer | **hidden** | shown |

And on the order page the Purchaser still has *Office Request Received* on #9001.

## 2026-10-08 · The whole row, editable — for the two who approve it

The owner, on the Inventory edit panel: *"Add an option to change name, unit, on hand, reserved,
available, unit cost, sell price, value and status in inventory tab for admin and payment approver
only."*

### Three of the nine aren't stored

Available, Value and Status have no column. They follow — Available = On hand − Reserved, Value = On
hand × Unit cost, Status from On hand against Reorder at. Asked how "changing" them should work, the
owner chose **"Recalculate live"**: edit the inputs, and the panel shows the three as they will read
after Save. They then cannot disagree with the stock.

So the formulas moved into `lib/stock-figures` and the list and the preview both call them. The
preview is not an approximation of the row — it is the row.

### On hand is still a movement

Typing a new On hand writes a **"Set to" `StockMovement`** — "Set on the item list (Edit)", with the
editor's name — never a bare overwrite of `quantity`. Tomorrow's figure is explained by the history
instead of simply being different.

And On hand / Reserved are sent **only if they were changed in the panel**. The page may be minutes
old; re-sending the number it loaded would silently undo a receipt or an issue the warehouse made in
the meantime. Saving a price on an item no longer risks rewinding its stock.

### Reserved is a correction, not an overwrite

Reserved is the sum of reservations, each naming the order holding it. The owner chose **"Correction
entry"** (`lib/reserved-correction`):

- **raising** it adds one reservation, *"Inventory correction"*, for the difference;
- **lowering** it releases correction entries first (newest first), then the **oldest** order
  reservations — and the last one touched is **reduced in place**, keeping its order number, its
  original holder and its date, with the reduction written into its note.

### Who

`canEditStockRecord` in `catalogue-access` — `isCataloguePriceOwner`, i.e. Admin and Payment Approver,
the two whose edits already apply at once. The server refuses the four fields from anyone else on the
same test, rather than dropping them. The grid moved one new row, and a deliberate mutation
(`|| canManageItems`) was caught by it on the Warehouse cell before being reverted.

### Rendered

| | Name / Unit / On hand / Reserved | live preview |
| --- | --- | --- |
| Admin Ana | ✅ | ✅ |
| Rey Gil (Payment Approver) | ✅ | ✅ |
| Willy Ho (Warehouse) | — the old Edit | — |
| Allan Ramos (Purchaser) | — the old Edit | — |
| Michelle Cotura (Accounting) | no Edit | — |

Admin on BELT B-50 (4 on hand, 2 reserved for AFBM00003128J): the preview went 2 / ₱840 / OK →
typing 7 and 1 → 6 / ₱1,470 / OK → typing 1 and 3 → **−2, red, Low, "More reserved than on hand."**
Saved at 7 / 1 with a new name and unit, the database holds: `ADJUSTMENT +3 → 7 · Set on the item
list (Edit) · Admin Ana`; the order's reservation **2 → 1 in place**, still Willy Ho's, still for
AFBM00003128J; and an APPLIED action reading *"name → BELT B-50 V-BELT, unit pc → pcs, on hand 4 → 7,
reserved 2 → 1"*.

Payment Approver on GI SHEET 24GA, Reserved 0 → 3: one `Inventory correction` reservation of 3 under
Rey Gil, On hand untouched and **no** movement written, because it wasn't changed.

Not exercised: a forged request from a non-owner carrying the four fields. The server refuses it on the
same predicate the grid asserts, but no browser path can send it, so it was not driven end to end.

## 2026-10-07 · The Purchaser's cancel reaches the purchase order

The owner, looking at a PO on the Approved tab: *"Allow cancellation of PO in approved tab or after
creating or generating a PO for purchaser role."*

This is the **second** time they have asked for this. On 15 September: *"Add an option to cancel PO in
approved Purchasing tab for purchaser role"* — and I built the narrowest reading of it that could be
called correct: approved, **no PO written yet**, and **never** a combined one. The cancel button
therefore vanished at exactly the moment the Purchaser was most likely to want it, because writing the
PO is what makes you notice the supplier is wrong.

That is the lesson worth keeping: a permission scoped to its smallest defensible version is not a
safe default, it is a half-answer that gets asked again.

### Where the line is now

Asked how far it should reach, the owner drew it: **"Purchaser cannot cancel the PO once it is in the
Budgeted tab"**, combined POs included.

So the boundary is where the **money is committed**, not where the paperwork starts:

| | Purchaser | Admin |
| --- | --- | --- |
| Pending (`PENDING_APPROVAL`) | ✅ (also the requestor) | ✅ |
| Approved, no PO | ✅ | ✅ |
| Approved, **PO written** | ✅ *(was ❌)* | ✅ |
| Approved, **combined PO** | ✅ *(was ❌)* | ✅ |
| **Voucher & check prepared** (`VOUCHER_READY`) | ✅ *(was ❌)* | ✅ |
| **Voucher & check signed** onward — the Budgeted tab | ❌ | ✅ |
| Received into stock / already closed | ❌ | ❌ |

A PO is a document the Purchaser wrote and may unwrite. A signed voucher is cash released against it,
and unwinding that is an admin's job.

### One predicate, not two comparisons

`isBudgetCommitted(status)` — `VOUCHER_SIGNED` onward — is now **both** the Budgeted tab's split and
the Purchaser's cancel boundary. The owner described the permission in terms of the tab, so the tab
and the permission share a definition rather than two copies of the same comparison that could later
be moved apart. `PurchaseCancelContext` lost `poPrepared` and `combined` entirely: fields a rule no
longer reads are fields that quietly go stale.

### The confirmations now say what goes

Cancelling reaches further, so the question asks for more:

- a request with a PO: **"Cancel PO-AFBM2026000999? The purchase order is withdrawn and the request
  goes to Cancelled."**
- a combined PO: **"Cancel combined PO-AFBM2026000770? This withdraws all 2 requests on it (Office).
  They go to Cancelled and have to be raised again."** — the count and the departments, in the
  question rather than in the aftermath.

### Proved end to end

Not just the button: Allan Ramos (Purchaser) pressed Cancel on an approved request **carrying
PO-AFBM2026000999**, and the row is now `CANCELLED · decidedByName "Allan Ramos"` in the database. The
server action and the page share `canCancelPurchase`, so the button and the door cannot disagree.

Counted across the tabs — Purchaser: 0 cancels on Pending, **8** on Approved, **0** on Budgeted;
Admin: 8 on Approved and **14** on Budgeted; Accounting: none anywhere. The combined card offers its
Cancel to the Purchaser and the admin, not to Accounting. Role grid unchanged.

## 2026-10-07 · How many we already have, beside what we are about to buy

The owner, on MRF #0441 in the Purchasing workspace: *"In purchasing pending and approved tab, show
the available quantity in each row. Get the details in inventory tab. For example if Induction Motor
5.5HP, 3PH or SKU CAT00182 show 0 in stock if no stock is available or 2 in stock if 2 items is
available."*

There was already an answer on that card — a **"Check stock availability"** button that opens a search
box you type into, one item at a time. For a seven-line requisition that is seven searches before the
first decision, which is why the question being asked of the screen ("do we have to buy this?") was
not actually being answered by it.

### No new reading

`listStockItemsWithAvailability()` is **already loaded** by the purchasing page — it feeds the
receive/issue panels — and already handed to `PurchasingChain` as `stockItems`. So this is a join
between two lists that are both in memory: `buildOnHandIndex` once per render, a map lookup per line.

### Three states, and the third is the point

- **`2 unit in stock`** (green) — counted, free to issue.
- **`0 unit in stock`** (red) — the item is on the shelf list with none left.
- **`Not in inventory`** (grey, dashed) — *no inventory item answers to this line at all.*

Null is not zero. Printing "0 in stock" for an unmatched line would quietly claim the warehouse had
been asked and had answered, and the two mean different things to whoever has to decide whether a
second purchase is a duplicate. Both still read as "this has to be bought", so the row scans the same
way; it is the colour and the hover that separate a counted zero from an unanswered question.

"Available" is **on hand minus active reservations** — what could be issued this minute, not a total
that includes units already promised to another job.

### Matching: code first, then name

The code is the line's recorded identity (`PurchaseRequest.itemSkus`, written when the description was
still clean), so an exact code beats any name similarity. The name pass reuses `skuNameCandidates` —
the same peeling the SKU chip uses — so a line and its own code never disagree about which item they
are.

### Where it shows

`showOnHand` is off by default and switched on by the workspace's **Pending** and **Approved** tabs
only. Those are the tabs where somebody is still deciding whether to buy; Budgeted, Rejected and
Cancelled are records of a decision already taken, and today's shelf count says nothing about them.
The order page's read-only Phase 4 card is untouched.

### Rendered

Admin Ana, Allan Ramos (Purchaser), Rey Gil (Payment Approver) and Michelle Cotura (Accounting) all
see the same thing on the harness:

| line | badge | matched by |
| --- | --- | --- |
| `1 unit · INDUCTION MOTOR 2 HP, 1PH, 4 POLE` · SKU CAT00182 | `0 unit in stock` | name |
| `1 unit · NENUTEC VARIABLE AIR VOLUME 10" DIAMETER …` · SKU CAT00199 | `2 unit in stock` | **code** — the bin is labelled differently |
| `2 pc · CUTTING DISC 4in (for grinder)` | `12 pc in stock` | name, with the remark peeled |
| `10 pc · HARNESS OFFICE PAPER` · SKU PRD10004 | `Not in inventory` | — |

Pending: 1 badge. Approved: 9. Budgeted, Rejected, Cancelled: none. Role grid unchanged.

## 2026-10-06 · The fourth list, and the scrollbar inside the card

The owner, on the Purchase Orders — Summary card (85 rows): *"copy the behavior made in MRF and other
2 we have done before."*

That card was the one list of the four that already had an answer to its own length — a `max-h-96
overflow-y-auto` scroll box — and it was the worse answer. A scroll area nested in a page that also
scrolls hands the wheel to whichever of the two the pointer happens to be over, so reaching PO 85
means first not scrolling the page by accident; and the rows below the fold are invisible in every
sense, including to a browser's find-in-page.

It now behaves exactly like the other three: ten rows, then **"Show 10 more"**, then **"Show less"**.
The inner scrollbar is gone — the card is as tall as what it is showing.

Rendered as Admin Ana against the harness's 20 POs: ten rows and `Show 10 more` collapsed, twenty
rows and `Show less` open, back to ten on a second press, and no scroll box in the card at either
size. The other three lists on the page were unchanged by it (`Show 5 more`, `Show 35 more`,
`Show 40 more` all still there).

## 2026-10-06 · Ten rows, then the word "Show more"

The owner, with three screenshots — **ORDERS (15)**, **PURCHASING (36)**, **Materials — MRF Status
showing 50 of 58**: *"limit to 10 rows only. Put a clickable show more word at the bottom of 3 tiles
or box … that when clicked it will show more rows."*

Yesterday's entry raised the Materials cap from 15 to 50 because a cap with no way past it hides work.
Today is the other half of the same thought: a list that shows everything at once is not more useful
either — 59 purchasing rows pushed the Purchase Orders summary, the Materials card and the activity
feed below the fold, so the price of seeing the 59th row was not seeing the next card at all.

### The change

`ShowMoreList` — a client component that renders the first **10** rows and, when there are more, a
plain clickable word underneath: **"Show 49 more"**, then **"Show less"**. It applies to each area
group inside *Pending Your Action* (so ORDERS and PURCHASING each get their own) and to the Materials
feed.

**It fetches nothing.** The rows are built on the server exactly as before and handed over as
elements; the button only decides how many of them are on screen. A group of ten or fewer gets no
button at all, so the common case looks untouched.

The Materials header now reads **"latest 50 of 60"** rather than "showing 50 of 60" — with the toggle
collapsed, only ten are showing, and the 50 is what the page loaded, not what is visible.

### Rendered

Admin Ana's dashboard, against 15 confirmed orders, 59 purchase approvals and 60 seeded MRFs:

| group | collapsed | button | expanded |
| --- | --- | --- | --- |
| ORDERS (15) | 10 rows | `Show 5 more` | 15 rows |
| PURCHASING (59) | 10 rows | `Show 49 more` | 59 rows |
| CASH REQUESTS (2) | 2 rows | — | — |
| INVENTORY (1) | 1 row | — | — |
| Materials (60) | 10 rows | `Show 40 more` | 50 rows |

Each toggles independently; the role grid is unchanged (no permission touched).

## 2026-10-05 · Fifteen rows, and the read I thought was wasteful

The owner, counting the Materials card: *"MRF is limited to 15 rows only. Check if this is the case."*

It was. A bare `.slice(0, 15)` on the feed, with no "show more" anywhere, so the sixteenth-oldest MRF
simply was not on the page. Nothing was missing from the database; the list just stopped.

### A correction, before the change

I offered three options and recommended the third: *narrow the read — stop loading every order's line
items for a feed that only needs MRF rows.* Reading the code properly, that premise was wrong twice
over.

`classification` is **already** narrowed — #553 subtracts the revision snapshots in Postgres, 14 kB an
order down to 429 bytes. And `items` is not along for the ride: the task loop calls
`isStockOnlyOrder`, `isBoughtInOnlyOrder` and `pendingStep` on **every** confirmed order, and those
read `specsSnapshot` *and* `descriptionSnapshot` (the latter through `isServiceLine`). Dropping either
would change which lines count as services, and with it the routing decisions this dashboard makes.

So the read stays as it is. That is the second time this week I have guessed at where the egress goes;
the measurement is still the thing to do, not another hypothesis.

### What did change

`MATERIALS_FEED_ROWS = 50`, named rather than inline, with `RETURNS_FEED_ROWS` kept at 15 — a return
is rarer than an MRF and fifteen of them is already a long way back.

**Raising it costs no extra reading.** Both feeds are assembled in full from orders the page loads
anyway; the slice only decides how much of what is already in memory reaches the screen.

And the cap now says so. `materialsTotal` carries the pre-slice count, and the card reads
**"Materials — MRF Status · showing 50 of 60"** when the two differ. The old cap gave no sign of
itself, which is why it took a person counting rows to find it — the next one announces itself.

Rendered against 60 seeded MRFs: fifty rows, and the header saying so.

## 2026-10-05 · The Weather hood belongs to the Duct department

The owner, on ACCE-JO2600095: *"Weather hood shows in Accessories JO. It should appear in Duct
Department JO."*

Job-order routing is frozen Phase 2, so this was investigated first and changed only after the owner
approved the specific move — Weather hood alone.

### Why it landed in Accessories

Everything in the taxonomy category "Ventilation Accessories" goes to the Accessories job order
**unless it is named as duct work**, and only two things were named: the eight Air Duct types, and the
dampers. A Weather hood is group "Air Terminals", on neither list, so it fell through.

### Dampers were already the precedent

A damper is a Ventilation Accessory that the DUCT department fabricates — `DUCT_DAMPER_TYPES` exists
for exactly that, and a damper line becomes a Duct segment carrying its type, its sized dimensions and
no run length. `DUCT_TERMINAL_TYPES` is the same arrangement for Air Terminals the duct department
builds, and it currently holds one entry.

Nothing is lost in the move. The Accessories line's dimension labels ("Neck", "With Insect screen")
were never auto-filled — `accessoryDimensions` emits the size with blank labels for the engineer to
complete — and the Duct segment has its own free-text **More Details** column for the same purpose.

It is also removed from `ACCESSORY_TYPE_SUGGESTIONS`, so an engineer cannot put it back on the wrong
job order by hand, and added to the Duct panel's type picker under an "Air Terminals" group so one can
be added there deliberately.

### The blast radius is the test

Grilles, diffusers and louvers are Air Terminals too and must not move; dampers and Air Duct types must
stay exactly where they are. Those five assertions pass with or without the change — which is the
point of them. The five that assert the move fail when `DUCT_TERMINAL_TYPES` is emptied, which is the
only reason to trust the other five.

Existing job orders are untouched: this changes what new ones generate.

## 2026-10-05 · The remark is a person's, not the machine's

The owner, on the MRF form prefilled from an order: *"make the remark box blank as standard. Let it be
filled by authorized to fill the remarks box."*

Every prefilled row arrived with the quotation's whole specification already typed into its Remark
box — `Variable Air Volume · Complete with VAV Actuator & Thermostat · Duct Diameter: 250 mm (10 in)
· Airflow Range: 306 – 2294 CMH`. The description, quantity and unit are the order's answer and are
facts about what was sold. The remark is not: it is what a person wants to say about this line.

### Why the machine-written one cost more than it looked

It **travels**. `mrfItemLine` glues the remark onto the purchase line as `(remark)`, so it reaches the
supplier's purchase order — and it is the text every downstream matcher then had to read the article
back out of. That is the single thread running through #551 (the SKU the Purchasing tab could not
find), #563 (a remark carrying brackets, which the peel refused) and #564 (the 6" VAV priced as a
10", because the remark's numbers joined the model-code set).

Each of those was a fix to reading the text better. This removes the text that was never meant to be
read by a machine in the first place.

### What did NOT change

`MrfSuggestion.remark` is still built and still carried. Nothing upstream moved — including the
de-duplication in `suggestOfficeMrfRows`, which keys on the remark, so two lines of the same product
with different specifications stay two rows instead of merging and summing their quantities. That is
pinned by a test, because blanking at the source would have silently collapsed them.

Only the box starts empty. The rule now lives in `mrfSeedRows` rather than inline in the form, so it
is a thing that can be read and tested rather than a literal buried in a component.

### On "authorized"

No new permission. The form is already reachable only by an MRF requestor for that department (or an
admin) — `isMrfRequestorFor` — so the people who can type in the box are exactly the people the owner
means. Adding a second gate inside an already-gated form would change who acts, which is Phase 3 and
needs its own approval; flagged rather than assumed.

### The consequence worth stating

The specification no longer reaches the supplier's PO on its own. For a catalogue-matched line the
product name carries the size (`NENUTEC VARIABLE AIR VOLUME 6" DIAMETER`), and since #563 the line
also carries its code. For a line the catalogue could not match, the wording is the quotation's own
and any detail the supplier needs is now the requestor's to type.

## 2026-10-03 · The line records what it is, instead of being guessed at

*"It will be better if products and inventory is referenced by sku."* — approved, so: the second half
of #563, which that change deliberately left alone.

A material request holds `description` and `remark` as separate fields and looks the code up off a
clean name, which is why its own card shows `SKU CAT00199`. `mrfItemLine` then glues the two into
`"<qty> <unit> · <description> (<remark>)"`, and from that point every consumer has to take the
article back out of a string written for a person to read. #563 fixed one way that went wrong. The
general problem is that it is a guess at all, and the thing being guessed decides the supplier and the
price.

### Recorded where it is known, not re-derived where it is not

`PurchaseRequest.itemSkus` (migration 0059): a JSON array aligned **by index** with `items`. Written at
all four places a purchase-request line is composed — department requisition, bought-in supplier
requisition, MRF triage, and the incremental per-line path — from the stored `description`, before the
remark is attached. An unmatched line stores `""` rather than being skipped, because a hole would
shift every later code onto the wrong line.

`catalogKeyFor` then resolves **by code first, by text second**, and the text half is permanent, not a
migration step: a line typed by hand has no code, and neither does any request raised before 0059.
Both still have to resolve. A code naming a product the catalogue no longer holds falls back too.

### The guarantee that nearly got broken

The first cut added `sku` to `POLine` *and* carried it through `coercePurchaseOrder`. A test caught
it: **"has nowhere to keep an item code, so one cannot be smuggled onto it."** A purchase order is the
SUPPLIER'S copy, and dropping unlisted keys is exactly what keeps our internal codes off it.

So the code travels to the form, where it decides the supplier and the price, and is dropped from the
document that is saved and printed. That is now written on the field itself, and pinned by its own
test.

### Proved on a line whose text lies

Two requests, same description — one naming the 10" — and the 6" product belongs to a different
supplier than the 10":

```
CARRIED (code CAT00199)   chip CAT00199   IDEAL CONTROLS INCORPORATED   ₱30,894
NOCODE  (no code)         chip CAT00201   ZENITH UNITED ELECTRIC CORP.  ₱32,301
```

The first is the code overruling the text. The second is the old behaviour, still correct for history.

Two false alarms on the way, both mine: a stale product cache (a seed written straight to the database
fires no `revalidateTag`), and a probe whose ancestor-walk found the wrong card — the same bug as the
A/B in #557. The server was right in both cases. Worth the habit of confirming the instrument before
believing what it says about the code.

## 2026-10-03 · A remark in brackets, and the 6" VAV priced as a 10"

The owner, on MRF #0406: *"In MRF there is an sku but in PO sku is not showing. I noticed that when
remarks is added in PO, sku is dropped. It will be better if products and inventory is referenced by
sku."*

The MRF stores `description` and `remark` as separate fields and resolves the SKU off the description,
which is why its own card shows `SKU CAT00199`. Purchasing gets one glued string — `mrfItemLine`
writes `"<qty> <unit> · <description> (<remark>)"` — and has to take the article back out of it. The
peel was

```js
const TRAILING_PARENTHETICAL = /\s*\([^()]*\)\s*$/;
```

and `[^()]*` is the whole bug: a remark that itself contains brackets cannot be peeled at all. This
remark carries `Duct Diameter: 250 mm (10 in)`, so the regex could never reach back past `(10 in)` to
the opening bracket. A unit of measure in brackets is about as ordinary as a remark gets.

### It was costing more than a chip

The same candidates feed `matchKey`, which decides which product a line IS, and from that its supplier
and its unit price. With the remark still glued on, the line's model-code set picks up every number in
it — including that `10`. The 6" product's code is `6`, the 10" product's is `10`, and both are now
present, so the two tie and the first key wins. Rendered on the owner's three lines, same screen, only
the peel swapped:

```
before   SKU chips: (none)              prices  32301 · 28400 · 32301
after    CAT00199 CAT00198 CAT00201     prices  30894 · 28400 · 32301
```

The 6" VAV was being bought at the 10" VAV's price. The supplier happened to survive here only because
all three products share one; with a decoy from another supplier it is #560 again.

### The fix

`peelTrailingGroup` counts brackets backwards from the end instead of forbidding them, so a balanced
trailing group comes off whole. An unbalanced tail, or a line that is nothing but a bracketed group, is
left alone — peeling those would throw away the only text there is. Exact names are still tried first,
so `FLEX DUCT (INSULATED (R6))` keeps its own code rather than being peeled into another item's.

Backing the old regex out again fails five of the new tests, which is the only reason to trust them.

### What this does NOT do

The owner's second sentence is the bigger one, and it is right: this chain still identifies a product
by **re-reading text** that was composed for a human. The MRF knew the SKU and threw it away at the
join. Carrying it instead means changing what a purchase-request item IS — through MRF triage, the
purchase request, and the PO — which is Phase 3 and Phase 4, so it needs the owner's approval before
anyone starts. Asked, not assumed.

## 2026-10-01 · The save worked; the next render undid it

The owner: *"in Admin Templates tab, tried revising the templates — after revising I cannot save the
revised version of template."*

They could save. `upsertTemplate` wrote the revision correctly every time. Then the page re-rendered —
and `ensureBuiltinTemplates()` runs on **every render of that page**, where four of the six built-ins
carried:

```js
// Keep the terms in sync with the code-defined terms so updates here reach the
// live template (these terms are managed in config, not admin).
if (config.terms !== COMPANY.servicesTerms) { …overwrite config.terms… }
```

So the edit was written and then reverted, in the gap between the save and the redraw. Reproduced
against a real database before touching anything:

```
standard                 kept the admin's edit
power_roof_ventilator    REVERTED to the code default
wind_driven_roof_vent    REVERTED to the code default
air_terminals            REVERTED to the code default
kdk                      kept the admin's edit
services                 REVERTED to the code default
```

### The contradiction, not the code

The sync was deliberate and its comment says so: those terms were meant to be code-managed. But the
admin screen offers a **Terms box for every template**, so the screen was inviting an edit the next
render would throw away — silently, reporting success and showing no error. A screen that cannot keep
what it accepts is worse than one that never offered.

### Ownership, not a switch

Turning the sync off would strand every template the moment the wording needs a code-side change.
Leaving it on is what caused this. So the rule is ownership: a template nobody has edited keeps
following the code, and **the first time a human saves one it becomes theirs**. `upsertTemplate`
stamps `adminEdited: true`; the seeders return early on a stamped row. Deleting that line from
Advanced config hands the template back, and the screen says so in one line under the Terms box —
the trade-off is real and would otherwise be invisible.

KDK's spec note is covered by the same flag. It only reset the note when the note was *empty*, which
made "clear this note" impossible for exactly the same reason.

### Checked both ways

The tests run the seeding twice over an admin edit, for all six templates. Backing the fix out again
fails precisely four of them — `power_roof_ventilator`, `wind_driven_roof_vent`, `air_terminals`,
`services` — which is the list the reproduction produced. A test that passes with the bug still
present would have been worth nothing here.

Then the real loop in a browser: open Services, replace the Terms, Save, reload the page, reopen.
`SURVIVED: true`.

## 2026-09-29 · The purchase orders already written

#560 stopped the matcher handing a VAV line to an air circuit breaker. It cannot un-write the purchase
orders that were issued while it did, and nothing in this app ever re-checks a PO after it is saved —
not approval, not printing, not the voucher. *"Please do this."*

So: a second card on **Admin → Data check**, beside the price audit that already lives there, listing
purchase orders whose supplier the catalogue does not name for what they buy.

### What makes a row

Per purchase order, not per line, because the supplier is a PO-level field. A PO is listed when at
least one of its lines resolves to a catalogued product AND the company on the PO matches none of the
carriers those lines name. Matching runs through `sameSupplier`, so it follows the ID.

That last point is not a detail. A PO stores its supplier as a **company name only**, so a supplier
renamed since it was raised would otherwise look like a mismatch on every order it ever appeared on,
and the audit would be reporting the rename rather than the bug. The PO's company is resolved through
the registry first, and the comparison is by id.

Combined POs are one document held on every member request, so they are reported once, with a member
count — the same trap as #555.

### What it refuses to say

- **No opinion** when no line resolves to a catalogued product. Silence beats a guess.
- **The catalogue total is null unless every line can be priced** from that carrier. A total covering
  one line of two, printed beside the PO's full value, is a comparison that misleads, and the gap
  between the two columns is the number people will act on.
- And on the card itself, in bold: buying from a supplier the catalogue does not list is an ordinary
  thing to do — a one-off, a stock-out, a better price, a supplier added to Products only later. A row
  means the two disagree. It is not a verdict.

Sorted by the size of the money gap, which is the order anyone works through them in. A row with no
comparable total sorts by its own value, so a large PO never hides at the bottom because its prices
could not be rebuilt.

### Rendered, because that is where these break

Seeded a wrong PO and a correct one, opened the page as Admin, and read it:

```
PO-AFBM20260000503  ZENITH UNITED ELECTRIC CORP. → IDEAL CONTROLS INCORPORATED
                    ₱3,348.00 on the PO     ₱182,376.00 at catalogue prices
```

The correct PO does not appear. One formatting fault only the render could show:
`formatCurrency(-234668.86)` prints `₱-234,668.86`, with the minus stranded after the symbol, and
which way the gap runs is the whole point of that column. It says "₱234,668.86 less than the PO" now.

## 2026-09-29 · Two item codes, the wrong way round

The owner, re-importing a corrected inventory sheet — both rows refused:

```
Row 2 (“… FIBERGLASS CLOTH - PER METER”): Renaming Item Code "CAT00094"
  (currently “… PER BOX”) … clashes with the existing item CAT00095
Row 3 (“… FIBERGLASS CLOTH - PER BOX”):   Renaming Item Code "CAT00095"
  (currently “… PER METER”) … clashes with the existing item CAT00094
```

Read the two together and they are one edit: a **swap**. Each row's rename was refused because of the
other row, and the other row was in the same file doing exactly the reverse.

The guard itself is right — two live items answering to one name makes every name lookup a guess. It
was checking each row against the database *as it stands*, one row at a time, so it could not see that
the item in the way was itself moving out of the way. Under that rule a swap is not merely awkward,
it is unperformable. And the advice it offered — *"Merge them first"* — would have destroyed one of
the two items the owner was trying to keep.

### The fix is the file, read whole

Before any row is applied, the import now reads the sheet once to learn what name each Item Code ends
up with. A rename is then refused only when the blocking item is **not** itself being renamed by this
file. Nothing else about the guard moved.

Ordering needs no cleverness, because `name` is not unique in the database — only `(sku, location)` and
`(barcode, location)` are. The two rows may cross over in file order; the pair is correct again by the
last row. Which also means an N-way rotation works for free, and that is tested rather than assumed.

### What is still refused

Two codes given the **same** name in one file is not a swap, it is a duplicate, and it still fails —
nothing vacates, so two live items would answer to one name afterwards. So does a rename onto a name
held by an item the file never mentions.

Tested against a real Postgres: the swap, a three-way rotation, both refusals, and the quantities left
intact on both items — the merge the old message recommended is exactly what must not happen.

## 2026-09-29 · The half of #551 I decided not to fix

The owner, on a PO built from an MRF for Nenutec VAVs: *"when creating PO in nenutec product, supplier
shows zenith united corp … and no other choices. Supplier of Nenutec product is Ideal Controls
Incorporated."*

Three days ago, in #551, I quoted **this exact line**, fixed the SKU lookup, and wrote down why I was
not fixing the other caller:

> *`po-catalog`'s `matchKey` calls `itemNameCandidates` to decide which product a PO line is, and from
> that its supplier and its unit price. Widening the names it will accept would change what a purchase
> order costs.*

That reasoning protected the fuzzy matcher and left the line itself unmatched, which is how the SKU
chip came to read `CAT00199` while the supplier box read a different company entirely. Two lookups,
one line, two answers about what the thing even is. The caution was real; applying it by leaving the
caller alone was the wrong conclusion.

### Why an air circuit breaker wins a VAV line

What reaches the fuzzy pass is the article **plus its whole specification**:

```
NENUTEC VARIABLE AIR VOLUME 6" DIAMETER · Complete with VAV Actuator & Thermostat
  · Duct Diameter: 250 mm (10 in) · Airflow Range: 306 – 2294 CMH
```

Every number in that tail — 250, 10, 306, 2294 — joins the line's model-code set. The cross-model
guard then waves through any product whose OWN codes happen to appear there, and the score adds 100
per code. So a product carrying **two** of those numbers outranks the product actually named at the
front of the line, which carries one:

```
keys = 4" 6" 8" 10" … VAVs                       → nenutec variable air volume 6" diameter
keys = … + "air circuit breaker 250 a 10 ka"     → air circuit breaker 250 a 10 ka
```

The same tail also makes the **10"** product's only code present, so even among the Nenutec products
the size was decided by a number in the spec rather than the one in the name.

### The fix, and why it cannot loosen anything

The peeled names are tried in **step 1**, where the test is EXACT — a catalogue entry that *is* this
candidate, ignoring punctuation and spacing. That can never select a looser product than the fuzzy
pass would; it can only stop the fuzzy pass being reached on a line whose article the catalogue knows
by name. Longest prefix first, so a product whose real name contains ` · ` still matches itself before
any shortening of it, and a catalogue entry that really is the whole line still wins.

### It was repricing, not just mislabelling

The A/B, same seeded request, same screen, only `matchKey` swapped:

```
before   ZENITH UNITED ELECTRIC CORP.      ₱558 · ₱558 · ₱558     ← the circuit breaker's price
after    IDEAL CONTROLS INCORPORATED       ₱28,400 · ₱30,894 · ₱31,894
```

Which is the failure #552 described and this is a fresh instance of: one eligible supplier is exactly
the condition that auto-picks, and picking force-overwrites every line's unit price. A ₱91,188 PO was
being written as ₱3,348.

## 2026-09-29 · 999 of 1,041, one press

The marker shipped, and the owner's screenshot answered the question I hadn't asked: **999 of 1,041**
products were name-only. *"is there a faster way of editing and renaming the suppliers in products?"*
Re-picking one at a time is the right tool for one product and no tool at all for a thousand.

### What the button is allowed to do

`planSupplierWiring()` is deliberately narrow, because it runs over the whole catalogue on one press:

- A link is wired only when **exactly one** supplier carries that company name. Two registry rows
  sharing a name is a tie, and a tie is not broken by taking the first.
- A company that is **not** in the supplier list is left exactly as it is. No button can invent a
  supplier record.
- Nothing is removed, no price is read or written. The only field that changes is the id — plus the
  company adopting the supplier list's exact spelling, which it already matched apart from case.
- A dead id (its supplier deleted) is repaired rather than trusted.
- Running it twice does nothing the second time.

### The count that did not match

First run through the browser reported *"20 left"* under a button that then read **18**. Both were
right and the report was still wrong: the plan was counting **links** and the button counts
**products**, and one product can carry several. A number that disagrees with the number next to it is
a number nobody trusts, so the plan now reports `leftoverProducts` and the two agree.

### Verified in the database, not just on screen

```
BULK001  {"price":1001,"company":"JOEL LATERO SHOP","supplierId":"sup-joel"}          ← wired, price kept
BULK010  {"price":1010,"company":"JSL ELECTRIC CORPORATION","supplierId":"sup-jsl"}   ← seeded lowercase; spelling adopted
ORPH001  {"price":500,"company":"NOBODY TRADING 1","supplierId":""}                   ← untouched, not registered
DONE001  {"price":777,"company":"JOEL LATERO SHOP","supplierId":"sup-joel"}           ← untouched, already wired
```

The UI gate (`canAddOrRemoveProducts`) and the server gate (`requireProductShaper` →
`canSetCataloguePrice`) are the same set — Admin and the Payment Approver — which the role grid
confirms rather than the code merely asserting it.

## 2026-09-29 · Which supplier links are wired, and a one-click way to wire the rest

Follow-up to the supplier-id work below. Having made the id do the work, there was no way to see
which products actually carry one — the chip reads `IDEAL CONTROLS INCORPORATED` whether it is wired
by id or matched by name, and the difference only surfaces as a purchase order made out to the wrong
company. The owner: *"please do it."*

### Three states, not two

`supplierLinkState()` is the whole rule:

- **linked** — an id, and a supplier that answers to it. Renaming the supplier cannot break this.
- **name only** — no id (or a DEAD one), but the company name is in the supplier list. Works today;
  a rename breaks it. Marked amber.
- **not in supplier list** — neither resolves. Already broken: the PO form cannot offer this company
  at all. Marked red.

The dead-id case is the one worth pinning: an id whose supplier was deleted must not count as a link
just because the field is populated. It falls through to the name, like any other unwired record.

### The marker had to come with a way to act on it

A marker on a thousand products that you cannot cheaply act on is a complaint, not a tool. Two things
make it actionable.

**Finding them.** A "Name-only links (N)" toggle next to the search box, filtering to exactly those
products. Without it you would open a thousand rows to find the dozen worth re-picking.

**Fixing one.** Re-picking the supplier from the dropdown used to do *nothing at all* — `add()` saw
the company was already listed, cleared the dropdown and returned. The only route was to remove the
chip and add it back, which **loses the unit price**, which on this catalogue is a reason not to fix
the link at all. Picking a supplier already on the list now upgrades that link in place: the id is
written, the company adopts the supplier list's spelling, and the code and price are kept unless the
pick supplies new ones.

Proved in the harness through the whole loop, including the database:

```
before   IDEAL CONTROLS INCORPORATED · ₱31,894.00 · name only
re-pick  IDEAL CONTROLS INCORPORATED               ← marker gone immediately
save     IDEAL CONTROLS INCORPORATED · ₱31,894.00  ← price intact
DB       {"price":31894,"company":"IDEAL CONTROLS INCORPORATED","supplierId":"sup-ideal-controls"}
```

Nothing is written on its own: a link is only upgraded when someone opens that product and saves it.

## 2026-09-29 · The supplier id was always there; nothing read it

The owner, looking at Products filtered to "ideal": *"Are we using SKU as reference? Should we use
Supplier ID to easily wire everything?"*

The answer to the first half is yes, and it is fine — SKU is the product's key and the catalogue is
keyed on it. The answer to the second half is that we were **not** using the supplier id, and the
field has existed the whole time. `Product.suppliers[]` carries a `supplierId`, written by the
product form whenever a supplier is *picked* rather than typed. Nothing anywhere read it back. Every
link from a product to its supplier was remade, on every render, by comparing company names.

That is why `IDEAL CONTROLS` and `IDEAL CONTROLS INCORPORATED` were two different companies as far as
the PO picker was concerned, and why renaming a supplier in Admin › Suppliers silently orphans every
product that names it.

### The landmine underneath it

Before any of that could be wired, `coerceSuppliers` had to stop doing this:

```js
id: String(o.id ?? randomUUID()),
```

`coerceOne` runs on every **read**. A supplier that predates ids, or one whose record was written
without one, therefore got a *different* id each time the registry was loaded. Wiring anything to an
id like that would have produced links that resolve once and are orphaned by the next page load —
worse than the name matching it replaced, and much harder to see.

It is now derived from the company name, `name:<lowercased company>`: the same on every read,
prefixed so it can never collide with a real `randomUUID()` and so anyone reading the JSON can see at
a glance which records predate ids. The first time anything saves the list, a real id is persisted and
the fallback stops applying to that record.

### By id first, by name second — and the second is not temporary

`sameSupplier(ref, supplier)` matches on id when the link has one, and on company name otherwise. The
name half stays permanently, because an id only exists on a link whose supplier was picked from the
registry. A supplier typed by hand carries `id: ""`, and matching those on an empty string would make
every hand-typed link match every supplier. Dropping the name match would turn today's working links
into orphans, which is the opposite of the point.

One other thing fell out of this. "Which suppliers may this PO be offered?" was written **twice** —
once in the order page's PO panel, once in the combined-PO card — and the two had drifted: only one of
them ever told you when a carrier had been dropped. There is now one `eligibleSuppliers()` and both
call it.

It takes the carriers, not the lines, on purpose. `matchKey` is tokenised across the whole catalogue —
a thousand products — and these forms re-render on every keystroke in the company box. The panel was
already scanning the catalogue three times per render to answer three questions about the same set;
it now scans once and answers all three from the result.

### The proof: one renamed supplier, two products

Name matching and id matching agree in every ordinary case, so a test that only shows them agreeing
shows nothing. The harness was seeded with the *disagreement*: registry renamed to `IDEAL CONTROLS
INCORPORATED`, two products both still naming the old `IDEAL CONTROLS`, one link carrying the
`supplierId` and one not. Two purchase requests, one PO form each, same page load — so nothing about
cache timing can explain the difference.

```
AAA WITH ID (link has supplierId)  → "Showing 1 supplier that carry these products"
                                      Company name: IDEAL CONTROLS INCORPORATED  (auto-filled)
                                      Attention / Address / EWT all pulled through
BBB NO ID   (link has name only)   → "IDEAL CONTROLS carries these products but isn't in the
                                      supplier list — add it under Admin › Suppliers…"
                                      Company name: empty
```

The second row is what the whole app did until today. The first is what the id buys: a rename in
Admin › Suppliers no longer breaks the link.

The same resolution now runs behind the Purchasing tab's **suggested combines**. Those chips used to
be labelled with whatever the *product* said, and the label is not decoration — the combine form
takes it as `presetCompany` and looks the supplier up by it to fill Attention, Address and the EWT
default. A stale catalogue name found nothing, so the form opened with a company typed into it and
every other field blank. Resolved through the registry by id:

```
before   IDEAL CONTROLS · 2 requests →      form: company typed, Attention/Address blank
after    IDEAL CONTROLS INCORPORATED · 2 →  form: IDEAL CONTROLS INCORPORATED
                                                   MS REYES - 0917 000 0000
                                                   MANILA
```

The A/B was run twice. The first run showed nothing, because the product catalogue is cached since
#556 and a seed written straight to the database fires no `revalidateTag` — the page was answering
from a snapshot taken before the products existed. Worth writing down: from here on, a harness check
that seeds through Prisma needs a cold cache, or it is testing yesterday.

### What this does not do yet

PO **lines** are still matched to products by fuzzy name (`matchKey`), not by SKU or id. That is the
bigger half of the owner's question and it reaches into frozen Phase 3/4 territory, so it is not in
this change.

## 2026-09-29 · The catalogues are read across requests, not just within one

The owner, from the outside: *"when admin account is always logged in egress usage goes up. What I do
is I always log in the payment approver account and log in admin account only when necessary."* A
workaround, and a correct one — for two real costs.

### Why an admin session is the expensive one

`my-dashboard`'s role check is

```js
const has = (r) => isAdmin(user) || userHasWorkflowRole(assignments, user.id, r);
```

An admin satisfies **every** workflow role at once, so their dashboard builds the purchaser,
warehouse, accounting, payment-approver, plant-manager and logistics feeds together where any other
role builds one. And it carried `AutoRefresh seconds={8}`.

The poll is one COUNT; what is expensive is what it TRIGGERS. Now 30s — nothing on that screen moves
on an eight-second scale, and returning to the tab still refreshes immediately, which is the only
case where a wait would be felt.

### Product: cached whole, because it cannot be narrowed

9,600 calls × 1,041 rows in 40 hours. Not narrowable: `po-catalog`'s `matchKey` is fuzzy and
tokenised across the WHOLE catalogue, so a shorter list would change which product a PO line matches
and with it the supplier and the unit price — the bug fixed three days earlier. Hence a cache.

`ProductRow` carries no Prisma `Decimal`; every field is a string, a null or a coerced plain object.
That is what makes it safe through Next's data cache at all.

Invalidated by tag from all 20 write sites, each attached to the `revalidatePath` the writer already
called. The 300s `revalidate` is a floor, not the mechanism.

### StockItem: split, because quantities must never be stale

`quantity` IS a `Decimal`, and a warehouse hand issuing against a thirty-second-old number is exactly
the failure this must not introduce. So the wide part is cached and the volatile part is live:

```
6 calls   SELECT id, quantity FROM StockItem       ← every render
1 call    SELECT id, sku, name, unit, location …   ← 6 renders, 1 read
```

The live read also defines **which items exist**, which handles the two cases a TTL would get wrong:
a deactivated item is absent from it and disappears at once; a created item is present in it but
missing from the cache, so its details are fetched directly — usually nothing, occasionally one row.
Only a NAME, SKU or LOCATION can lag, and only until the next write or 120s.

### Tested the hard way

Not through the app — straight into the database, so no invalidation could fire:

```
update quantity → visible on the next render      ✓
insert a new item → visible on the next render    ✓  (despite the cached detail list)
rename a product on /products → shows on /requisitions immediately   ✓
five loads of /requisitions → Product tuples read: 0, page still 200 ✓
```

The first measurement I tried was wrong and worth recording: I counted TUPLES, and this change does
not reduce the tuple count — it reduces the WIDTH of each tuple, and how often the wide one is read.
`pg_stat_user_tables` cannot see that. `pg_stat_statements` can, which is what the 6-vs-1 above is.


## 2026-09-25 · A reconciliation belongs to the purchase order, not to one request on it

Follow-up to the same report, with the owner's approval to change what the Phase 4 action writes:
*"Make it consistent."*

### Nine writers, one invariant, stated nowhere

`recordReconciliation` wrote to a single `PurchaseRequest`. So did the three receipt edits, escalate,
approve, settle, and both AI-read actions — **nine of them**, each ending in the same line:

```js
await prisma.purchaseRequest.update({ where: { id: purchaseRequestId }, ... })
```

Every one of those records describes the **purchase order**: on a combined PO the lines are the
combined lines and the total is the combined total. A combined PO has no row of its own — the same
`po` JSON sits on every member — so writing to the one member whose id reached the action left the
others holding nothing, and any reader asking a sibling "is this reconciled?" was told no.

They now all go through `writeReconciliation(pr, next)`. "Which rows does this land on?" is answered
once instead of nine times, and the tenth writer added later gets it right by construction.

### `updateMany`, and why not a transaction

The codebase's existing combined-PO idiom is `$transaction(ids.map(update))`. That is right for
editing the PO itself and wrong here: a member id that no longer resolves — a request deleted out of
the batch — makes every `update` in the transaction fail, and the PO could then **never be
reconciled at all**. `updateMany` writes the rows that exist and ignores the ones that do not, which
is the correct failure for a record-keeping step.

The current request is always in the id list, even if the member list has drifted and forgotten it.

### The display fix stays

Shipped an hour earlier: a PO leaves the backlog when ANY member carries a reconciliation. That is
not made redundant by this — it is what keeps the **existing** production data correct. Every
combined PO reconciled before today still has its record on one member only, and nothing here
backfills them. The reader tolerating that is why those POs do not reappear.

Two tests assert exactly that pair: after the fan-out every member carries the record; and with the
old one-member write the rows disagree while the list is still right.

## 2026-09-25 · One purchase order, four rows, and a reconciliation that wouldn't stick

The owner, on the Unreconciled PO list opened an hour earlier: *"List shows multiple same PO's. When
reconciling it returns to unreconciled"*. `PO-AFBM20260000797` four times, ₱44,845.98 each.

Two symptoms, one cause, written down in `lib/purchase-batch`'s own header:

> every member PurchaseRequest carries the SAME `po` JSON (with the combined lines and one PO number)

A combined PO covering four requests is **four rows in `PurchaseRequest`**, each holding the same PO
number and the same COMBINED total. A loop over requests therefore reports one purchase order four
times, at four times its value. The count was always wrong the same way — showing only a number hid
it, and listing the items is what made it visible.

And `recordReconciliation` ends with:

```js
await prisma.purchaseRequest.update({ where: { id: purchaseRequestId }, ... })
```

**One member.** The other three keep an empty `reconciliation`, so the PO stays in the backlog after
being reconciled — which is exactly what "it returns to unreconciled" describes.

### Keyed on the batch, not the PO number

```ts
const purchaseOrderKey = (prId: string, po: unknown) => poBatchId(po) ?? prId;
```

A single-request PO has no batch id and falls back to its own request id, so it can never merge with
anything. Keying on the PO NUMBER would have been the obvious choice and is worse: two unrelated
requests that happen to carry the same number would silently collapse into one, and that is a data
error to surface, not to hide. There is a test for exactly that case.

The raw `pr.po` goes into the key, not the coerced object — `coercePurchaseOrder` rebuilds the JSON
field by field and drops unknown keys, `batchId` among them.

### A PO is handled if ANY member is

`handled` is a separate set, filtered at the end rather than checked inline, because the reconciled
member can be visited after its unreconciled siblings — and in the owner's data it was. Skipping the
reconciled row and letting a sibling create the entry is how the PO would have stayed in the backlog
even after the collapse.

The row says "· 4 requests on this PO" when it stands for more than one, so the combined total does
not read as belonging to the single request behind the link.

### Fixed where it is displayed, NOT where it is written

The deeper inconsistency is still there: reconciling a combined PO leaves three member rows with no
record. The lists and counts now agree with reality, which is what the owner is looking at. Making
`recordReconciliation` write to every member is a change to what a Phase 4 action writes, across
several purchase requests, and that is asked for before it is done.

### Tests

Seven, against real Postgres, from the owner's own numbers: one row not four, the PO's net not four
times it, dated from the oldest request, out of the backlog when any member is reconciled — including
when that member is seen last — once in the hand-tallied list, four separate rows when four requests
merely share a PO number, and no "N requests" note when a PO really is one request.

## 2026-09-25 · Two tiles that answered the wrong question

The owner: *"in Unreconciled Vouchers and Unreconciled PO, copy the behavior to be same as Reconciled
by hand. Reconciled by hand tile shows all items reconciled by hand when clicked."*

Both were links. Clicking jumped to the Purchasing or Cash Requests tab positioned on the FIRST
outstanding item — which answers "show me one of these" when the question a number provokes is "show
me *which* ones". "Reconciled by hand" beside them already did the right thing: click, and the list
opens full-width under the row.

### Counting and listing must come from the same loop

`getUnreconciledCounts` returned four numbers. It now returns the rows too — pushed from **inside the
existing loop, after the existing guards**, not recomputed alongside them. A tile whose number
disagreed with its own list would be worse than one that only ever showed a number, and two passes
over the same rules is how that happens. Not one guard changed.

`firstPoId` / `firstVoucherId` existed only to aim those deep links. Each row now carries its own
`href`, so they went rather than staying as fields nobody reads.

### One component, not two near-copies

The two lists differ in icon, label and caption. `UnreconciledCard` takes those as props, so the next
change to how a row reads is made once instead of twice-and-hopefully-identically.

### The bug that only rendering could find

The first version passed the Lucide icon as a prop: `icon={Wallet}`. It typechecks. It lints. It
builds. Then every request fails with

> Functions cannot be passed directly to Client Components

because a React component is a function, and a Server Component may not hand one to a Client
Component. The whole Production Dashboard rendered as an error boundary with a "Try Again" button.

The icon is chosen by a key now — `icon="voucher"` — and the map lives on the client side of the
boundary.

Worth writing down twice: **typecheck, lint, 896 unit tests and a production build all passed on a
dashboard that was completely broken.** Opening the page is what found it, and opening the page is
what found every UI fault this week.

### Verified by clicking

Each of the three tiles, in the harness: `aria-expanded` false → true → false, the right caption, and
the count agreeing with the rows beneath it. Unreconciled PO showed 2 and listed exactly its two —
reference, supplier, amount, and "Raised by Michelle Cotura · Sep 25, 2026, 5:40 PM". The
zero-count Vouchers tile opens to "Every released voucher is liquidated." rather than an empty box.

## 2026-09-25 · 296 KB to answer "who owns this client?"

The owner's egress chart went UP after the auth fix — 16.6 GB on 24 September against ~10.5 GB/day
before. Five measurements later, here is what was true.

### The auth fix never fired, and I had the reason wrong twice

`pg_stat_statements`, on a window reset after the deploy, still had the five GoTrue queries at the
top: 437,368 validations. So `getClaims()` was falling back.

My first explanation — the project signs with a legacy shared secret — was checkable, and the owner
checked: the JWKS endpoint returns a real ES256 key. Wrong.

Reading the shipped `auth-js` rather than remembering it gave the actual condition:

```js
const signingKey = !header.alg || header.alg.startsWith('HS') || !header.kid || !crypto.subtle
    ? null : await this.fetchJwk(header.kid, ...)
if (!signingKey) { await this.getUser(token) }   // the five queries
```

It branches on **the token's** `alg`, not the project's published keys. A key can exist in JWKS as
standby while the legacy secret is still what signs. Publishing is step one; rotating is step two.

### Ordering by calls is blind to bytes, which I knew and did anyway

Auth is 30% of the CALLS and about 7% of the BYTES — five queries returning one small row each.
Chasing it further would have been chasing 7%.

`order by rows desc` said something different:

```
11,981 calls × 1,046 rows   StockItem    ← the whole table
 9,600 calls × 1,041 rows   Product      ← the whole table
```

`rows_per_call` of 1,046 against 1,049 live rows means no WHERE clause. **94.8M rows in 40 hours —
56.8M/day against 12.6M/day in the earlier window.** A 4.5× rise, from the SKU-chip feature adding
full-catalogue reads to pages that already refresh every eight seconds.

In the first investigation I named StockItem and Product, then retracted it against the wrong
denominator. The retraction was the error.

### Why the catalogue reads are NOT narrowed here

The obvious fix — fetch only the names on the page — is unsafe, and finding that out cost less than
shipping it would have:

- `matchKey` is **fuzzy**, tokenised across the whole product catalogue. Narrowing it would break the
  supplier and price matching fixed three hours earlier.
- The release-to-requestor stock picker browses the catalogue by design.

That needs a cache with write invalidation, not a narrower query. It is the bigger half and it starts
fresh, not at the end of a long session.

### What this commit does: one key instead of the whole map

`getAccountData(customerId)` read the entire registry — every client's ownership history,
conversations and follow-up record — to return one customer's few hundred bytes. On the quotation
detail page and the customer detail page, both of which auto-refresh.

Postgres can pick the key out: `config -> 'accounts' -> $customerId`. Measured on a 1,200-customer
registry:

```
whole registry on the wire: 496 kB
one customer on the wire  : 409 bytes
                            1,242x
```

And a correction that makes the earlier number too small: **`pg_column_size` reports the COMPRESSED
size.** The 296 KB I quoted is what TOAST stores; the wire carries it decompressed, and in this test
540 KB of JSON compressed to 13 KB — 40×. So "2.5 GB, 9% of egress" was conservative.

`getAccountsRegistry` is now memoised per request as well, for the passes that genuinely walk every
account.

### The test is the equivalence, not the speed

The narrow read is only safe if it returns exactly what indexing into the whole registry returned —
including for the records `parseAccounts` drops, where both must say null. Eleven cases against real
Postgres: one per parse branch, a customer that never existed, the empty string, and three
customer ids shaped like SQL injection (they are parameters, and the registry is still there
afterwards).

## 2026-09-25 · The supplier the PO form dropped without saying so

The owner: *"when creating PO for Nenutec products it is showing Zenith United as supplier, it
should be Ideal Controls"*. And in Products, Ideal Controls was saved against the item all along.

### Two guesses I did not act on

The obvious reading was that yesterday's long spec'd description — the one that hid the SKU — was
also matching the wrong product. I tested it instead of assuming. With the NENUTEC products in the
catalogue the matcher finds them correctly, decoys or not; it only goes wrong when the product is
absent entirely, where it silently landed on `vav actuator`.

The second guess was bad catalogue data. The owner checked: Products says Ideal Controls.

Both wrong, and asking one question settled what an hour of reading could not.

### The picker shows an INTERSECTION, and only apologised for the empty case

```
eligible = registered suppliers  ∩  carriers named by the catalogue
```

Ideal Controls is not in the supplier list, so it fell out of that intersection. There was already a
message for *nothing* surviving — it even names the missing company. There was none for the partial
case, which is the one that reached the owner:

- the grey line counted the survivors, "Showing 1 supplier that carry these products", which is true
  of Zenith and silent about Ideal Controls;
- one survivor is exactly the condition that AUTO-PICKS;
- and `pickSupplier` calls `withCatalogPrices(..., force = true)`, which overwrites **every line's
  unit price** with the picked supplier's.

So a missing registry entry did not merely mislabel the purchase order. It priced it.

A form that fills itself in confidently reads as a form that knows.

### The fix

`unregisteredCarriers(lines, catalogue, registeredCompanies)` — pure, in `po-catalog` — names the
carriers the intersection dropped. Both PO forms (the order panel and the combined-PO card) now say
which company is missing and where to add it, and **neither auto-picks when a carrier was dropped**:
the lone survivor is a guess at that point, and the auto-pick would write its prices over the lines.

### Reproduced both ways on the page

A product carrying IDEAL CONTROLS and ZENITH, with only ZENITH in the supplier list, one function
guarded and unguarded under a running dev server:

```
before → Company name: "ZENITH UNITED ELECTRIC CORP."   amber: (none)
after  → Company name: (empty)                          amber: IDEAL CONTROLS also carries these
                                                               products but isn't in the supplier list…
```

The first line is the owner's screenshot.

### What this does NOT change

The seeded unit prices still read ₱558 / ₱398. That is `catalogReferencePriceFor` — the *lowest*
carrier's price, shown before any supplier is chosen — and it is deliberate and documented. It
refines the moment a supplier is picked. Changing how a line is priced before a supplier exists is a
money decision, not a bug fix, and it stays out of this commit.

## 2026-09-24 · The SKU the Purchasing tab could not find

The owner sent two screenshots of the same material request, MRF #0363. On the order page each
line carried its code — `SKU CAT00199`. In the Purchasing workspace the same three lines carried
none. *"sku not showing in purchasing tab. Please check"*.

### The two screens ask by different names

The MRF card looks the item up by its stored description:

```
NENUTEC VARIABLE AIR VOLUME 6" DIAMETER
```

Purchasing looks it up by `poLineFromPRItem(line).description`, which is *everything after the qty
and unit* — and a requisition line is composed, so that is the item name with its whole
specification glued on:

```
NENUTEC VARIABLE AIR VOLUME 6" DIAMETER · Complete with VAV Actuator & Thermostat ·
Duct Diameter: 250 mm (10 in) · Airflow Range: 306 – 2294 CMH
```

No catalogue row is called that, so the lookup returned null and the chip never rendered.

`itemNameCandidates` already peels a trailing `(…)` — added when a *remark* hid a SKU. It could not
help here: the peel is anchored at the end and this line ends in `CMH`. The `(10 in)` sits in the
middle, where the regex cannot reach it.

### Why the fix is not in `itemNameCandidates`

The obvious move — teach `itemNameCandidates` about `·` — would have been wrong. `po-catalog`'s
`matchKey` calls it to decide **which product a PO line is**, and from that the supplier and the unit
price. Its own comment records the last time a looser match went wrong: a remark mentioning a size
handed an `INDUCTION MOTOR 2 HP` line to the **1 HP** product, and with it the wrong supplier.

Widening that function would have changed what a purchase order costs, to make a chip appear. So the
shortening lives in `skuNameCandidates`, which only `skuFor` uses, and every caller of `skuFor` is a
code printed beside an item for somebody walking to a shelf.

Candidates come out longest first, because the two shortenings interleave — `A · B (remark)` yields
`A · B (remark)`, `A · B` and `A`, and trying `A` before `A · B` would hand a spec'd line the bare
item's code wherever the catalogue holds both. The untouched name is always the longest, so a product
whose real name contains `·` still beats any shortening of itself.

### Proved both ways on the real screen

Reproduced in the harness — two catalogue products with short names, one purchase request whose lines
carry the full specification:

```
old candidate list → SKU chips present: 0 of 2      (the owner's screenshot)
new candidate list → SKU chips present: 2 of 2      CAT00199 and CAT00198, not swapped
```

Same database, same page, one function swapped underneath a running dev server. The 6" and the 4"
resolve to their own codes rather than collapsing onto one.

## 2026-09-23 · Finding one commission among four hundred

The owner: *"add a search bar so I can search by order number and client name"*.

The Commissions page is a card per salesperson per month, and each card is a table. The salesperson
is the heading you scroll to and the month is written beside it — what is hard to find is the ROW.

### It had to be a client component, and that had a cost worth paying

Every other table in this app filters as you type. Matching that meant getting the rows into the
browser, and the rows could not import `lib/sales-commission` — it reaches Prisma. So the page now
answers the four questions that module owns (`dealKey`, `isVoucherable`, `canMarkPaid`,
`markPaidOpensYMD`) on the SERVER and sends the answers down with each row; the types travel as
`import type`, which compiles away to nothing.

The consequence is the reassuring one: **the browser cannot widen anything.** It receives rows
already decided and picks which to show. A tick still carries only a key, and the voucher page still
recomputes every peso from the confirmed sales.

### Two separators problem

Order numbers are printed `2026 - AFBM00003264S` and typed `AFBM00003264`, or pasted out of an email
as `2026-AFBM00003264S`. A plain substring match finds none of those. So the matcher runs two passes
— as-written, then with everything but letters and digits stripped from both sides — and a hit on
either counts. A punctuation-only term squashes to the empty string, which `includes` would treat as
matching every row, so that case is rejected explicitly and tested.

### What a filter must not quietly do to a total

Hiding rows does not make a month earn less, and the numbers on the card are month facts: "Sales this
month", the Qualified badge, Earned / Paid / Unpaid. Recomputing them from the visible rows would put
a smaller, wrong figure under a familiar label — the kind of number somebody quotes in a meeting.

So while a search is active the card keeps its real totals and SAYS so ("Totals are for the whole
month, not the matches"), and the header reads "1 of 4 sales match" rather than "1 sale".

The one thing that does follow the filter is **Select all**, which ticks what is on screen and
nothing else. Ticking a month's worth of money from a card showing one row is how you put a
commission on a voucher without ever having looked at it.

### Rendered, because typecheck and lint have caught none of this week's UI faults

The harness needed a month that actually qualifies before any tick box would appear — two ₱700,000
orders, paid in full. Two false starts getting there, both mine: the seed wrote the sale fields at
the top level instead of under `sale`, and then used `at` for the payment date where the reader wants
`date`. Neither would have shown up as an error; the rows simply did not appear.

With real tickable rows: `Select all 2` unfiltered → `Select all 1` filtered → ticks exactly one, and
the hidden row is still unticked when the search clears. A tick made before filtering survives its
row being hidden and stays visible in the sticky voucher bar.

## 2026-09-23 · Four-fifths of the database traffic was not the application

The owner sent the Supabase chart: 241 GB of a 250 GB allowance, 13 days in. Shared Pooler 95–97%
of it. The two earlier fixes had taken the daily figure from ~26 GB to ~10.5 GB and it had stopped
falling.

### Measuring it properly, and being wrong twice on the way

First I ranked by ROWS and said the StockItem and Product catalogues were "45–50% of the bytes".
Then `stats_reset` came back as 18 Sep 13:38 — a 4.7-day window, not two days — and the same
arithmetic gave **10%**. I had compared the two catalogues against *the top fifteen queries'
estimated bytes* rather than against actual egress, which is the same class of error as the three
before it. Said so and carried on.

The honest numbers over that window: **59.3M rows** (~2.5 GB/day of row data) against **~10.5 GB/day**
of actual egress. So query results were about a quarter of it. Then I guessed the rest was
connection churn — wrong again: `pg_stat_database.sessions` is 275,009 since 22 May, ~2,200/day.
Connections are pooled fine.

Ordering by CALLS instead of rows is what found it.

### 80% of the calls do no work for the application

```
BEGIN + COMMIT + DEALLOCATE ALL      2,854,752   46%
Supabase Auth (5 queries × ~421k)    2,109,840   34%
everything the app actually asks     ~1,196,000  20%
```

`supabase.auth.getUser()` is not a local check. It posts the token to the Auth server, which reads
`sessions`, `users`, `identities`, `mfa_factors` and `mfa_amr_claims` **in this same database**. And
it was called TWICE per request: once in `middleware.ts` and once in `getCurrentUser()`. React's
`cache()` memoises the second within a request but cannot reach across into middleware — they are
separate executions.

The ratio proves it: 421,580 auth validations against 182,891 `User` lookups, **2.3 : 1**.

`/api/changes` — the endpoint built to make this app cheap — was paying ten auth queries per poll,
every eight seconds, per open tab.

### getClaims, and why it is a safe swap rather than a gamble

`getClaims()` verifies the JWT's signature locally with WebCrypto against the project's cached JWKS.
If the project still signs with a symmetric secret it falls back to exactly the server call
`getUser()` makes — so the worst case is today's behaviour, and the best case removes 2.1M queries.

`hasSession()` is new and narrower: "is somebody signed in", with no `User` row read at all. The
poll route asked for a user purely to null-check it and never looked at it.

### The trade-off, written down rather than buried

A locally-verified token is trusted until it EXPIRES, so revoking a session in the Supabase dashboard
is no longer instant — it lands within the access token's lifetime, an hour by default.

Acceptable here because Supabase Auth is not this app's gate: every request still resolves the `User`
row by email, so disabling somebody in AeroERP locks them out on their next request exactly as
before. The window applies only to a ban applied in Supabase while the app's own record is left
alone.

### What was verified, and what was not

The REJECT path was tested against real `getClaims()` with Supabase configured: no session → 307 to
/login; a public path → 200; `/api/changes` with no session → 307; and **a hand-forged JWT carrying
`sub` and `email` → 307**, because local verification is still verification.

The ACCEPT path with a genuine Supabase token could not be exercised here — the role harness patches
`getCurrentUser` to read a cookie, so it never reaches the real client. It does prove the gating
still works for all seven roles. If `getClaims` mishandled a valid token the failure would be nobody
can sign in: loud, immediate and one revert away, not a silent hole.

The harness needed teaching about `hasSession` too. Patched only on `getCurrentUser`, every
`/api/changes` poll would have 401'd and the auto-refresh the harness exists to exercise would have
looked broken while the app was fine.

### Still outstanding

`DEALLOCATE ALL` at 953,168 — Prisma discarding prepared statements on every transaction because it
is talking through a transaction-mode pooler. That is `?pgbouncer=true` missing from `DATABASE_URL`,
an environment variable the owner has to set; no code can fix it.

## 2026-09-23 · Paid in cash — a tickbox that clears a PO no check is coming for

The owner, looking at eleven SMARTPLUS PAINT CENTER rows stuck on *For Payment*: *"add an option to
pay in cash by clicking tickbox to be cleared. Once cleared it will move to cleared tab."*

### What was wrong

Check monitoring lists every PO that owes a check but has none attached. Some of those were simply
paid in cash — no check exists and none is coming — so they sat in Upcoming permanently, offering an
**Attach check** button with nothing to attach, and counting towards both the attention badge and
the **Still to clear** total long after the money had gone.

### Where the record lives, and where it cannot

Not in the `po` JSON. `coercePurchaseOrder` rebuilds that object field by field and drops keys it
does not recognise, so a stamp kept there would survive until the next time anybody saved the PO and
then vanish without trace. Adding it to the coercer would mean editing `lib/purchase-order.ts`,
which is frozen Phase 4.

Not in `chainLog` either — that preserves unknown keys, but it is documented as the sign-off log for
chain STEPS and is walked by the frozen rollback action.

So `PurchaseRequest.cashPayment`, its own column. "How this purchase was paid" is a fact about the
purchase, not about the document sent to the supplier.

### The reading is deliberately a second query

`cashPayment` arrives with a migration, and this repo deploys `prisma generate && next build` with
no `prisma migrate deploy` — the same gap that took the catalogue page down yesterday. Adding the
column to the register's own select would have been WORSE than a crash: that query already catches
into `[]`, so a column that was not there yet would have rendered an EMPTY check register rather
than failing loudly. An empty register is a lie; a missing "Cash" tag for a few minutes is not.

So it is its own small read with its own empty-on-failure, and the register renders exactly as
before if the migration has not landed.

### Cash outranks "is a check expected?"

The cash branch is checked BEFORE `expectsCheck` and does not depend on it. Gated the other way,
ticking a PO that no longer expected a check would have DELETED the row rather than moving it — and
a button that makes a payment disappear is one nobody presses twice. A cash payment is a fact about
money that left; it outranks any rule about what was anticipated. A test pins it.

Everything downstream needed nothing: the tabs, the **Still to clear** total and the attention
counts all key off `state === "cleared"` already.

### Found by clicking it

The box is driven by the server — the tick is only true once the row comes back cleared — so a plain
`checked={on}` sprang straight back to unticked for the second or two the action took. The reader
clicked and saw nothing happen, then the row jumped tabs. It now shows the state being moved TO
while saving, and says *Saving…*.

### Checked on the harness

Ticked a ₱8,424.11 row: Upcoming 17 → 16, Cleared 0 → 1, Still to clear ₱416,436.68 → ₱408,012.57 —
exactly the row's amount, and the Cash position panel's Accounts Payable moved with it. The Cleared
tab reads *Cash · Finished · cleared Sep 23 · by Admin Ana · Paid in cash*. Unticking restored all
three figures precisely. Accounting sees no tickbox: this is admin-only, the same gate as clearing
a check.

### …and the PO row says so

Follow-up, same day: *"once cash tick box is clicked … put a notification in row of PO number
colored in green stating that the PO is paid in cash."*

The amber **Check not attached** badge is a reminder to go and attach one. Once the PO was settled in
cash that reminder is not merely redundant — it is asking for a document that does not exist. So the
green badge REPLACES it rather than sitting beside it, and carries the date it was paid.

Shown only while no check photo is attached, which is the same condition `buildCheckWatch` takes its
cash branch on. If a photo ever turns up, the check is what paid and the register says so; the card
must not go on claiming cash while a check sits next to it.

Threading it through cost one optional field each way in `purchase-chain-row.ts`: `cashPayment?` in
(so callers that never select it still compile) and `cashPaid` out, beside `checkDocs`. Both pages
that build these rows already `findMany` without a `select`, so the column arrives with no query
change at all.

Frozen Phase 4 files — `purchase-chain-row.ts`, `purchasing-chain.tsx`, `combined-purchasing.tsx`,
`purchasing/page.tsx` — touched with the owner's explicit approval, and UI-only: a badge, no change
to who acts, the step order, the gating or the stage progression.

**And the Attach check button goes with it.** Left in at first — removing it is a gating change, and
a mis-tick is meant to be recoverable. The owner ruled otherwise: *"once paid in cash is ticked,
attach check must not show. When paid in cash is unticked, attach check will show."* They are right;
there is no check to photograph, so the button could only ever invite a wrong action. It is derived
from `paidInCash` rather than stored, so unticking brings it straight back.

Measured both ways on the harness rather than eyeballed, because a de-duplicated survey cannot prove
a PARTICULAR row changed: with one PO ticked, 3 cash badges / 3 attach buttons / 3 amber badges;
unticking that one PO gave 2 / 4 / 4. One badge swapped for one button, exactly, and reversibly.

## 2026-09-23 · The catalogue page 500'd, because code ships before schema

Minutes after the motor-catalogue merge, Admin → Catalogue went down in production:
*"This page couldn't be loaded."*

### What happened

`MOTOR` is a new value on the `Family` enum, added by migration `0057`. The deploy script is:

```
"build": "prisma generate && next build"
```

No `prisma migrate deploy`. **Migrations are applied by hand, so code always lands before schema.**
The new code ran `count({ where: { family: "MOTOR" } })`, Postgres answered
`invalid input value for enum "Family": "MOTOR"`, and the page 500'd. A second read would have
failed the same way — the website price-list CSV, whose exclusion was `family: { notIn: [...,
"MOTOR"] }`.

This was visible on the harness during development, and was read as "the throwaway database is
stale" rather than as "this is exactly what production will do". The harness was telling the truth.

### The fix is not "remember to run migrations"

It is to stop asking the database a question it might not be able to answer yet. **`MOTOR` is now a
label, not a query key.** Every read finds motors by their model-code prefix instead:

- the price map: `where: { modelCode: { startsWith: "MTR-" } }`
- the catalogue page's count: computed in JS over rows already fetched (one query fewer, too)
- the website price list: `notIn` the fabricated families as before, motors dropped in JS after

A query keyed on a model code cannot fail on a missing enum value, whatever order a deploy happens
in. The family still shows on the row, still groups the tab, still drives the chip — it just no
longer gatekeeps whether the page renders.

One place genuinely needs the enum: the seed action, because it WRITES `family: "MOTOR"`. That now
checks `pg_enum` first and fails with a sentence naming the migration and the one-line SQL, instead
of a raw Prisma error that names the symptom and nothing to do about it.

### The rule worth keeping

A new enum value, a new column, a new table — anything a migration supplies — must not be on the
critical path of a page render in the same deploy that introduces it. Either the deploy applies
migrations first, or the code tolerates their absence. This repo does the former nowhere, so the
code has to do the latter.

## 2026-09-22 · Motor prices move into the catalogue

The owner asked how to handle a price increase, and then said the thing that changed the answer:
*"Price increases does not happen once. It happen per supplier."* Then, looking at the Catalogue tab:
*"can you add in the catalog all motors?"*

### The trap in that request

Adding the motors to the Catalogue tab is the easy half, and on its own it would have been worse than
doing nothing. FOUR places read a motor price — the quotation builder, the staff fan selector, the
inquiry workspace and the product-list export — and all four imported the number straight from
`src/lib/pricing/motors.ts` at build time. The owner would have edited a price, saved it, and every
quote would have kept the old figure. Silently.

So this is two pieces shipped together: seed the rows, and rewire the readers.

### The model code cannot be the motor's model code

`CatalogueItem.modelCode` is UNIQUE and TECO's codes are not. Eight codes in `pricing/motors.ts` are
shared by two or three rows at DIFFERENT prices — `1K3F2T` is 1 HP 3-phase at 2, 4 and 6 poles, at
₱10,001 / ₱10,001 / ₱15,572 — because the pole is not encoded in the code. Same for frame numbers: 32
distinct frames across 81 TECO rows.

So the catalogue code is synthetic (`MTR-FAN-005.00HP-3PH-4P`) and the real codes ride in `specs`,
where the builder already reads them. One row per price, flat — the alternative was one item per
(HP, phase) with the pole as a `PriceListEntry.variantKey`, which reads better but **cannot be bulk
edited**, because the catalogue CSV importer only ever writes the `default` variant. That would have
defeated the entire point.

A key that ROUNDS is a key waiting to stop being unique: at one decimal the 0.25 HP motor came out as
`000.3`. Two decimals.

### The two TECO tables are not merged

`pricing/motors.ts` and `teco-induction-selling.ts` describe the same TECO motors, and **33 of 41
overlapping prices have drifted** — ₱15,440 apart on a 100 HP 4-pole, ₱12,305 the other way on a
15 HP 6-pole. That is deliberate: the selling file's own header says it is independent and that fan
pricing "must not change". Merging them here would have silently re-priced every fabricated fan.

Both are seeded as separate rows, named so the difference is visible in the tab instead of buried in
two files. Whether fan motors should adopt the newer TECO prices is a commercial decision and it
belongs to the owner. A test pins the separation so nobody collapses it by accident.

### Seeded from the code tables, so day one is a no-op

The safety property the whole change rests on: the seed copies today's figures, so the app prices
identically the moment it lands. A test walks every motor, standard and explosion-proof, and asserts
it to the peso — and two more walk every TECO and Hyundai row for both mountings, including the
flange-falls-back-to-foot rule that `tecoNetPrice` has always applied.

Everything falls back. No catalogue row, a zeroed price, a database hiccup — each one prices the old
way rather than pricing at zero. A quotation that is quietly wrong is far worse than one that is
quietly old-fashioned.

### The seed button never overwrites

Press it twice and nothing is undone. It only ever CREATES: a motor already in the catalogue keeps
the price it has. A seed that "refreshed" from the code tables would wipe out a price increase the
moment somebody pressed the button again, which is the one thing this must never do. The screen says
so, because "will this reset what I just typed?" is what stops somebody pressing it at all.

### Found on the way

- **A ninth price table.** `EXPROOF_PRICE_BY_HP` — nine explosion-proof prices, an override rather
  than a surcharge, so it seeds as its own rows and can be raised independently.
- **The Catalogue tab had no search and no filter.** 316 rows in one table; this adds 282 more. Now
  there is a search across model / name / family (all words must match, in any order) and a family
  chip row with counts, capped at 100 rows until asked for more — and it says what it is HIDING,
  because a silently truncated list is how somebody concludes an item does not exist.
- **The Edit form would have rejected a motor outright.** `catalogueSchema` hardcodes the family
  list and would have failed validation on `MOTOR`. So does the dropdown in the manager. Both fixed.
  The CSV importer derives its list from the Prisma enum, so the bulk-edit path needed nothing.
- **Motors would have flooded the website price-list CSV**, which lists every active non-fabricated
  item. That report's whole question is "what do we charge for this online?", which a 15 HP 6-pole
  motor has no answer to. Excluded by name.

## 2026-09-21 · The coil: apparatus dew point and bypass factor

The first cut of the Moisture tool shipped with a note saying two things had been left out. One of
them was coil bypass factor, on the grounds that it "needs coil geometry and is a different
calculation". The owner's reply was two words: *"No its not"*.

They were right, and the reason matters more than the correction.

### Bypass factor is a psychrometric construction, not a coil property

Take the on-coil state and the off-coil state. Draw the straight line between them. Carry it on down
to the saturation curve. Where it lands is the **apparatus dew point** — the single saturated surface
the whole coil behaves as if it were. The bypass factor is then just where the off-coil state sits
along that line:

```
BF = (t_off − t_ADP) / (t_on − t_ADP)   =   (W_off − W_ADP) / (W_on − W_ADP)
```

Rows, fin spacing and face velocity are what you need to go the OTHER way — predicting an off-coil
state for a coil you have not chosen yet. Here the designer has already chosen it. So this needed
nothing that was not already in the file: the same `satPressurePsia` curve `dewPointF` inverts a few
lines above it.

The cost of the wrong reason was telling a client *"the coil has to get below 14.2 °C"* instead of
*"a 12.0 °C apparatus dew point at a 0.08 bypass factor"* — one is a constraint, the other is a
number a supplier can quote against.

### Two on-coil cases, and deliberately not a third

- **Room air**, recirculated. The coil sees room air and has to take out the WHOLE balance — internal
  gains and the outdoor-air term both — through the room-to-off-coil difference. So
  `removalLbHr / (W_room − W_off)` is exactly its mass flow, and the screen quotes the CFM.
- **Outdoor air**, a dedicated fresh-air unit drying the air before it reaches the room.

A **mixed** on-coil state is left out on purpose. Mixing needs the supply airflow, the supply airflow
needs the sensible load, and the mixed state then feeds back into the supply humidity it helped set.
That is a loop this screen has no business closing when it holds only the latent half of the job. Two
exact cases beat three where one is a guess.

### Null is an answer

A line steep enough — a duty latent enough — passes UNDER the saturation curve without ever touching
it. There is then no apparatus dew point, and returning a number would be inventing one. That is the
textbook case where one coil cannot do it in a pass: overcooling with reheat, or a desiccant.

### What rendering the range found

Sweeping realistic duties turned up something no single test case would have. A dedicated outdoor-air
coil taking 34 °C / 70% down to 13–19 °C refused at **every** off-coil humidity anyone would think to
type. The duty is ordinary; it is the 95% that is wrong. Deep dehumidification leaves air all but
saturated, and the construction says so sharply because the saturation curve is strongly convex
through that range.

So the refusal no longer stops at "no". It bisects for the lowest off-coil humidity that DOES have an
apparatus dew point and says it: *"The shallowest one coil can leave it at 17 °C is about 99.2%"*.
A test pins it as a threshold — an ADP exists 0.05% above it and does not 0.05% below.

### Not touched

The water balance is unchanged. The coil block is additive: leave the off-coil temperature blank and
the screen is exactly what it was, and a coil refusal never takes the balance down with it. Both are
tested.

## 2026-09-21 · Moisture Removal Analysis — the latent half, counted as water

The owner asked what a Moisture Removal Analysis is, read the answer, and said: *"Make it a new
calculator."*

### Why a new one rather than a mode on Air Heat

Air Heat already reports a latent load in BTU/hr, and that is the same physics. It is the wrong UNIT
for the three questions the business is actually asked:

- *"How many litres a day does this dehumidifier have to pull?"*
- *"Will a bigger exhaust fan fix the damp?"*
- *"How cold does the coil have to get before anything condenses at all?"*

A dehumidifier is sold in litres, a condensate drain is sized in litres, and the fan question has an
answer that is not a number at all.

### The balance, which is the whole tool

```
generated inside  +  ṁ·W_outdoor  =  ṁ·W_indoor  +  REMOVED
REMOVED = generated + ṁ·(W_outdoor − W_indoor)
```

Everything goes through the HUMIDITY RATIO. A test pins the reason: the same air merely heated reads
a LOWER relative humidity while carrying exactly the same water, so an analysis built on RH would be
reporting the thermometer.

### The sign, which is the commercial point

`ṁ·(W_out − W_in)` is signed, and both signs are real:

- Outdoor wetter than the target — the tropical norm — and ventilation ADDS. The screen says so in
  those words: *"A bigger fan will not fix this."*
- Outdoor drier than the room — a laundry, a drying room, a pool hall — and ventilation REMOVES for
  nothing. The screen sizes it: *"A fan can do this one… 355 CFM… worth pricing against the machine."*

Same honesty the ventilation tool owes about cooling. A fan cannot beat ambient, and it cannot dry
below it either.

### What the tests found

**The first refusal was too aggressive.** It fired whenever nothing was ADDING moisture — which threw
away a real answer: outdoor air drier than the target, no process running, and the room dries itself.
That is the reason somebody opens this screen before buying a dehumidifier they do not need. Narrowed
to "nothing is MOVING": no air, and no source.

**An altitude assertion was simply wrong.** The draft asserted that thin air must lower the load,
because there is less mass per cfm. The load went UP. Both effects are real and pull opposite ways —
`W = 0.622·pw/(p − pw)` rises as `p` falls, so the same temperature and RH hold MORE water per pound
of dry air. At 2,000 m the second wins. The tests now pin the two mechanisms instead of a net that is
not a fact.

**And a hand figure was out by 4%.** The explanation given to the owner said 1,000 cfm of Manila
outdoor air is ~660 litres a day. The tool says **634**, because it corrects the air density for
34 °C where the envelope arithmetic used standard 70 °F air. The tool is right.

### Found by looking

Rendering it turned up two things no test would have: a "Coil must reach below" label that reads as
an instruction in the branch where no coil is bought at all — now the fact, *"Room dew point"*, with
the coil consequence in the sub-line — and a 1% bar stub on a term that REMOVES water, which drew as
a stray green dot beside the minus sign that already said it.


## 2026-09-21 · The Orders list read every quotation and every line item ever written

Chasing the egress by ROWS had pointed at the catalogues three times. Asking for the untruncated
query text pointed somewhere else entirely, and the answer was one page.

### Reading the query text

`pg_stat_statements` truncates at whatever the console shows, but two things in the visible prefix
were enough:

- `select q."id", q."quoteNumber", … q."classificatio` at **99 rows a call** — the approver alarm,
  with the go-live gate halving it exactly as `pending-approvals.test.ts` says.
- `SELECT "QuotationItem"."id", "QuotationItem"."qty", …` at **9,674 rows a call**. Prisma returns
  columns in SCHEMA order and prepends the primary key to a NESTED relation select, so `id` then
  `qty` means `items: { select: { qty, descriptionSnapshot, specsSnapshot } }` — the specs ARE in
  there — and 9,674 of 9,711 is the whole table.

Which named `app/(app)/orders/page.tsx`:

```ts
prisma.quotation.findMany({
  select: { …, classification: true,
            items: { select: { qty, descriptionSnapshot, specsSnapshot } } },
  orderBy: { createdAt: "desc" },
})            // ← no WHERE at all
```

…followed twelve lines later by:

```ts
if (!sale || !isSaleConfirmed(sale)) return null;
```

Every quotation ever written — drafts, rejected quotes, the lot — with the whole of `classification`
and **every line item in the company**, to render about two hundred rows. On the owner's measured
widths that is **10.18 MB per render**, and the page refreshes on every quotation write anywhere.

### Two fixes, both patterns this codebase already had

**The WHERE.** `isSaleConfirmed` returns false without a PO, so a quotation whose `sale.po` is absent
can never survive that `return null`. The same NECESSARY condition the alarm, My Dashboard and
`slimClassificationByOrder` already ask in SQL — and the invariant behind it is pinned for every
caller at once by `pending-approvals.test.ts`. 1,339 quotations → 209, and because `items` rides
along, 9,711 line items → ~1,500.

**The slim classification.** The list opens only `sale` and `workflow`, which is exactly what
`slimClassificationByOrder` keeps: 1,070 bytes a row measured, against ~440 slim.

```
/orders, one render
  before : 1.43 MB classification + 8.75 MB line items = 10.18 MB
  after  : 0.09 MB              + 1.37 MB             =  1.46 MB   (−86%)
```

`CONFIRMED_SALE` moved out of `pnl-actions` and into `lib/slim-classification`, beside the slim read
it travels with. Being private to the P&L is how `/orders` came to have no filter at all.

### Checked by looking

The rendered Orders list is byte-identical before and after for Admin, Sales and the Purchaser — same
orders, same order. The role harness is identical to baseline, run against the same fixtures both
ways.


## 2026-09-21 · Rows are not bytes

The owner ran `pg_stat_statements` again, on a clean window. Two things came out of it, and the
second one nearly cost another wasted day.

### The alarm fix worked

Shares, which are window-independent (the two windows are different lengths, so raw call counts are
not comparable and were not compared):

```
share of all rows                   before    after
approver alarm (its own read)         8.5%     2.7%
  …its rows per call                   201       99
StockItem catalogue                  25.0%    25.2%
Product catalogue                    18.5%    18.7%
```

The alarm's share fell by a factor of three, and the go-live gate halved its rows per call exactly as
the tests said it would.

### …and the catalogues were the wrong target

The plan was to cache the two catalogues next: 44% of rows, unchanged. Before writing it, the owner
measured the actual column widths:

```
                                        rows   bytes per full read
Quotation: classification              1,339              1,399 kB   → 1,070 B/row
QuotationItem: specs + description     9,711              8,549 kB   →   901 B/row
Product: all columns                   1,045                331 kB   →   324 B/row
PurchaseRequest: po + voucherCheckDocs 1,051                252 kB   →   246 B/row
StockItem: all columns                 1,049                168 kB   →   164 B/row
```

Which inverts the ranking. **Egress bills bytes, and a StockItem row is a sixth of a line item.**
Multiplying measured widths by the rows actually read:

```
Quotation — full rows with classification      21%
QuotationItem — three FULL-TABLE reads         18%   ← 870 MB from 100 calls
StockItem catalogue                            12%
QuotationItem — the alarm's line items         12%
Product catalogue                              10%
```

So the catalogues are ~22% of bytes, not 44%. Caching them — the work that was about to be done —
would have fixed a fifth of the bill at best. **A prediction of 4,000 B/row for `PurchaseRequest` was
out by a factor of sixteen.** Rows had been standing in for bytes for three rounds.

### What this one does

The quotation builder was watching the `orders` scope — `max(updatedAt)` across every quotation — so
anybody's autosave rebuilt everybody's open builder. And a builder rebuild is one of the fattest
reads in the app: the quotation with its `classification` (1,070 B), every line item with its
`specsSnapshot` (901 B each), the catalogue picker and the price list.

The same narrowing `order-detail` already has, with the same machinery, and the same two guards:

```
poll carries the quote id : true
somebody else's autosave  → rebuilds: 0   (want 0)
this quote's own autosave → rebuilds: 1   (want ≥1)
keyed token  1:1789962731792
no-key token 2:1789962731792   ← an old browser mid-deploy still sees the whole table
```

### Still open

The two biggest lines are `Quotation` full rows and three queries reading the ENTIRE `QuotationItem`
table — 9,674 rows a call, 8.5 MB a call, 100 calls. `pg_stat_statements` truncates the query text at
120 characters, which names the table but not the caller, and the obvious suspect
(`saleLinesByQuotation`, behind the P&L) filters to its date range first and is therefore innocent.
Finding them needs the untruncated query text.


## 2026-09-18 · A read I made three times more frequent

The owner's egress chart, two days after the alarm fix: **16.59 GB on 18 September**, higher than the
17th and no better than the week before. 195.52 GB of the 250 GB allowance gone, with 23 days of the
billing period left.

So the alarm fix did not show. Part of the reason is mine.

### Optimising the wrong metric

`pg_stat_statements` ranked the alarm first — 60% of database **time**. It was 31% of **rows**. The
two catalogue reads were 44% of rows and 4% of time. Egress bills BYTES, and I spent the work on the
column that measures CPU.

### …and a regression shipped alongside it

`#541` widened My Dashboard's check feed from the admin to Accounting and the Payment Approver, which
was right — they are the two who can fix a duplicate. What went with it was not: the feed reads

```ts
prisma.purchaseRequest.findMany({
  select: { id, quotationId, po, voucherCheckDocs, status, createdAt },
})
```

— every purchase request in the system, carrying the two fattest columns in the table, on everyone's
landing page, under the broadest refresh scope in the app. Widening the audience tripled it.

And every one of those rows without a check photo contributes **nothing**: this feed passes no
`expectsCheck`, so a request with no photo produces no row, and neither task it pushes can fire
without one — `notifiesAdmin` needs a clearing date, a duplicate needs a check number. On the harness
fixture that is 23 rows fetched to use 9.

### The filter, and the version of it that looked right

```sql
where jsonb_typeof("voucherCheckDocs") = 'array'
  and "voucherCheckDocs" <> '[]'::jsonb
```

The obvious spelling uses `jsonb_array_length(...) > 0` for the second test, guarded by the first.
It is not guarded. **SQL does not promise to evaluate an `AND` left to right**, and Postgres really
does reach the length call on a row holding an object:

```
ERROR:  cannot get array length of a non-array
```

Caught by inserting such a row and running it, not by reading it. And the failure is worse than an
error: the block is wrapped in `try { … } catch { /* ignore */ }`, so the page renders perfectly and
**every check task silently disappears** — no overdue-check task for the admin, no duplicate warning
for anyone. Measured on the harness, with one malformed row present:

```
                naive filter    safe filter
duplicate tasks       0              4
page crashed        false          false
```

`<>` compares any two jsonb values without caring what they are, so the order stops mattering.

`HARNESS-CHK-BADJSON` now seeds that row permanently.


## 2026-09-18 · A combined PO is one purchase order, however many requests it covers

The owner, with the check register showing PO-AFBM2026000762 three times at ₱5,834.44 and
PO-AFBM2026000770 twice at ₱235,668.86: *"disallow uploading multiple same POs, check for all
roles."*

Nothing had been uploaded twice, and there was nothing to disallow.

### What those rows actually were

Two things, read together, say it:

- `nextPoNo()` allocates the PO number inside a **transaction** over a counter, so two POs cannot be
  issued the same number.
- Only three places write the `po` JSON. One is `savePurchaseOrder` (one row). The other two are
  `createCombinedPO` and `updateCombinedPO`, which write the **same** `po` JSON to **every member**
  request — `purchase-batch.ts` says so outright: *"every member PurchaseRequest carries the SAME
  `po` JSON (with the combined lines and one PO number)"*.

So several requests sharing a PO number is not a duplicate. It is a combined PO, working as designed.
The register was walking purchase REQUESTS, so a three-member combined PO became three rows — and
since each member carries the whole PO's JSON, each row claimed the **whole PO's net**.

### Why that is not cosmetic

Those rows are Accounts Payable. They feed *Still to clear*, the cash position's Total Payables and
the Funding Shortfall. Reproduced on the harness with the owner's two POs seeded the way
`createCombinedPO` really writes them:

```
                  rows for …762   rows for …770   Still to clear
before                  3               2         ₱653,141.94
after                   1               1         ₱408,012.57
```

**₱245,129 of payables that did not exist**, from two POs. The Funding Shortfall was overstated by
the same amount.

It also mis-stated the checks. One check is written per PO and attaches to the **anchor** request, so
the other members hold no photo — and each of them was being reported as its own purchase order still
*"Check not attached"*, sitting beside the anchor that had one.

### One row per PURCHASE ORDER

`buildCheckWatch` now groups the requests first — batch id where the caller supplies one, else the PO
number, which groups a combined PO anyway since every member carries it. The group's row speaks for
the member holding the photo where there is one (that is the anchor, and it is the row every action
has to address), else the lowest id, which is stable: the register must not reshuffle between polls
because Postgres returned the members in a different order.

Guarded against becoming a merge, which would be the worse bug: separate POs stay separate, and two
requests with no PO number at all stay apart rather than collapsing into one.

### What was NOT done, and why

No refusal was added to PO creation. There is nothing to refuse — the numbers are unique, and the
only thing that shares one is the combined PO the owner asked for. A guard there would have broken
that feature while fixing nothing.


## 2026-09-16 · An open order watches its own row

The owner ran `pg_stat_statements` on the live database, which settled an argument I had been having
with a fixture. Grouped by cause:

```
                                      rows  % rows    calls   db time  % time
Approver alarm (+ its line items)  18.6 M     31%   60,092      745s     60%
StockItem catalogue, whole table   14.8 M     25%   14,174       20s      2%
Product catalogue, whole table     11.0 M     19%   10,559       30s      2%
Other confirmed-order reads         3.4 M      6%   17,283      388s     31%
```

The alarm is the biggest by database TIME, and `efc7f86` is aimed at it. But **44% of every row
leaving the database is two reference tables being read whole, over and over** — 1,046 stock items
and 1,041 products, ~25,000 times. They are *fast* (4% of time between them), which is exactly why
nobody had looked: they cost bandwidth, not load, and bandwidth is the bill.

### Where 25,000 catalogue reads come from

The order page reads both catalogues on every render — the stock list for the MRF pickers, the
product list for the autocomplete. That is fine. What was not fine is how often it rendered.

`order-detail` watched **four whole tables**:

```ts
"order-detail": [quotations, purchaseRequests, stockActions, stockItems],
```

`quotations` is `max(updatedAt)` across EVERY order. In this ERP almost every action writes a
`Quotation` — every stage stamp, job order, MRF and delivery batch lives in `classification`. So
anybody stamping anything on ANY order re-rendered EVERY open order page, and each of those re-read
both catalogues.

### Narrower AND more correct

This page shows one order. Its data is that row, its purchase requests, and stock. An unrelated order
moving was never news here — so watching the row itself is not a trade against staleness, it is the
question the page was always asking:

```ts
"order-detail": [oneQuotation, purchaseRequestsOfOrder, stockActions, stockItems],
```

Measured in a browser against the real app:

```
poll carries the order id                    : true
wrote a DIFFERENT order  → re-renders: 0   (want 0)
wrote THIS order         → re-renders: 1   (want ≥1)
this order's own PR      → token moves     (want yes)
an unrelated requisition → token holds     (want yes)
```

Stock stays global on purpose. A movement on any item changes what the pickers may offer, and that is
a real dependency — unlike an unrelated order, which is not.

### The two ways to get this wrong, both pinned

**A deleted order must still refresh.** `oneQuotation` returns `n` as 1-or-0 rather than a row count,
because a deletion moves no `updatedAt` anywhere. Without the flip, an order deleted underneath
someone would sit on their screen for ever instead of re-rendering into its 404.

**An old browser must not freeze.** During a deploy, a tab still running the previous bundle asks
without an id. The keyed counters fall back to the whole table in that case, so it behaves exactly as
it did before rather than holding a token that never moves. Verified both ways: after writing an
unrelated order the un-keyed token moved and the keyed one did not.


## 2026-09-16 · The siren that read the whole order book, twice a minute

The owner, with the Supabase egress chart: **25.6 GB** of Shared Pooler egress on 15 September, 16 GB
on the 14th, 55 GB on the 11th. 97% of all egress, and 13 September — a Sunday — near zero.

That last fact is the diagnosis. Egress that tracks *working days* is not a background job. It is
people having the app open.

### What was open

`AutoRefresh` was fixed months ago: every page polls a ~100-byte token and only re-renders when it
moves. Every page — but not the **approver alarm**, which is mounted in the app-wide layout and so
polls from every page, for every signed-in user, all day, on a plain 30-second timer.

And it is by far the most expensive thing in the app to ask. Its own comment says so:

> *Postgres recorded it as the single biggest consumer in the database: 531 million rows across
> 585,000 calls. Three rounds of work later it is still the top query by bytes, at ~6,953 calls a day.*

Three rounds of work had gone into making the query cheaper — a necessary condition pushed into SQL,
nine dead `classification` keys subtracted, the customer joined rather than `include`d. All of it
real, all of it aimed at the wrong number. **The query was not too expensive. It was being asked too
often.** At 30 seconds that is ~120 identical questions an hour per open tab, of which perhaps two
have a different answer.

### Ask before you fetch

The same bargain `AutoRefresh` already strikes, now struck by the alarm: poll
`/api/changes?scope=approvals` first, and only ask the real question when the token moves.

Measured on the harness, watching one tab:

```
after load          → 1 fetch      (it must learn what is already pending)
after a quiet tick  → 1 fetch      (before: 2)
after an order was written → 2     (it wakes within one poll)
```

Two things the new scope had to get right:

**`AppSetting` is in the token, not just `Quotation`.** Four of its rows decide whether the alarm
rings at all — the notifications switch, the role assignments, the notification baseline, the go-live
moment. Watching orders alone would leave an admin's *"turn notifications off"* ignored until somebody
happened to touch an order.

**The token is committed only after the fetch it authorised succeeds.** Recording it at poll time
looked equivalent and is not: a token poll that works followed by a fetch that fails would leave the
alarm believing it had already seen that change, and it would sit silent until the next one. A siren
may not have that failure. It fails open everywhere else too — an unreadable token means fetch anyway.

### …and the orders that could never ring

The loop ended with `if (!alertPasses(q.createdAt, golive)) continue` — the owner's *"Transactions
before August 1, 2026 should not give any alarm or notifications. Date before the said day is a
testing stage."*

That test ran **after** fetching the order and every one of its line items. So every order from the
practice weeks — the oldest and the most numerous, since the system was being exercised then — was
read out of Postgres in full, on every poll, by every user, and discarded on the last line of the
loop.

The gate is now in the SQL. On the harness fixture that is 50 confirmed orders down to 16.

It is the same comparison, not a narrower one, and the loop still runs it on everything returned.
`pending-approvals.test.ts` pins the equivalence case by case — including the boundary, where `>=`
instead of `>` would ring the last test order ever raised.

### What this does not claim

The saving is in the call count, and the call count depends on how often orders are actually written.
A busy hour will still fetch; a quiet night will not fetch at all, where before it asked 120 times an
hour per open tab until morning. The egress chart is the measurement that matters, and it will take a
day to read.


## 2026-09-16 · One check number, one purchase order

The owner, with a screenshot of Check Monitoring searched for `486718`: *"disallow duplicate input.
Put a message in every role and every tab when possible."*

Two rows. Same supplier, same ₱2,695.71, same clearing date, same check no. **0000486718** — on
PO-AFBM20260000609 and PO-AFBM20260000632, raised three weeks apart. One of them flagged
"⚠ 1 unresolved". The other completely clean.

### Why only one was flagged

The duplicate test already existed. It ran when a check was **read**, and its answer was stored on
that check for good:

> *Stored rather than recomputed on every render: the duplicate-check-number test is a fact about the
> moment of reading.*

Which means it can only ever land on the PO recorded **second**. The PO recorded first was clean when
it was read, and nothing ever went back to tell it otherwise. A fact about a PAIR was being kept on
one half of the pair.

So the register was not showing a warning and a mistake — it was showing the same mistake twice, once
with a warning and once without, and the clean row is the one a person trusts.

### Disallowed, at both places a number can enter

A check number is pre-printed on one piece of paper and spent once. Two POs carrying one number is
therefore always an error; the only open question is which of the two. Where one check legitimately
covers several requests this system already has an answer — a **combined PO**, one PO number, one
check, several member rows, which the duplicate test has always counted as a single purchase order.
So there is no honest case left for a refusal to catch by mistake, and it refuses:

- **Typed** (`correctCheckRead`, the Fix form on the PO card) — checked before anything is written,
  so a form carrying a good amount and a duplicate number changes nothing at all.
- **Read** (`/api/ai/read-check`) — the read is thrown away and the **photo is kept**. That is the
  right way round: the paper is the evidence, and storing a number the system has just decided is
  impossible would put it on the register, the cash position and the exports, where the only thing
  distinguishing it from a real one is an amber line somebody has to notice. The refusal is recorded
  on the check, so "not read" never has to mean both *the AI couldn't* and *the system wouldn't*, and
  it does **not** cost a read try — that allowance is needed to re-read once the real mistake is put
  right.

Both say the same sentence, from `duplicateCheckRefusal`, and both name the other PO: *"already
recorded somewhere"* is a claim nobody can go and check.

It also catches the closer version — the same number on two photos of **one** PO, which the old test
could not see, being asked only about OTHER purchase orders.

### …and said, on every screen that can act

`duplicateCheckIndex` asks the question of the **whole register at once**, symmetric by construction,
so neither half of a pair can sit on screen looking clean:

- **Check Monitoring** — a red banner above the tabs (so it is readable from either one), `also on PO-x`
  under the check number on **both** rows, matched by the search box (including the word "duplicate"),
  and a cross-tab hint on the search line, because one half clearing puts the pair on two tabs.
- **My Dashboard** — a task per row, for Admin, Accounting *and* the Payment Approver. Deliberately
  wider than the overdue-check task beside it, which stays admin-only: clearing a check is an admin
  decision, but between those three are both ways out of a duplicate — Accounting removes the wrong
  photo, the Payment Approver corrects the number. They already read the whole register at `/checks`,
  so nothing is disclosed that they could not see anyway.
- **Management dashboard** — the Check Monitoring tile leads with it, in red.
- **The Excel and PDF exports** — first in the Remarks column, because a printed register gets quoted
  at people away from the screen.

The tile and the banner count **numbers, not rows**: two rows sharing one number is one problem, and
a tile reading 4 beside a banner reading 2 about the same register is the kind of disagreement nobody
can debug from the outside.

### What it does not reach

The check card inside the **Purchasing** workspace still renders the warning stored on the check. A
live answer there would need the whole purchase-request table on every render of that page, and that
read was deliberately removed from it (`b92dc35`). Going forward the card cannot be one-sided — no new
duplicate can be recorded — and the one-sided pairs already in the data are named on both POs by the
register, which links straight through to either.

### Found by looking

The harness seeded the owner's pair with the warning on one half only, the way the old code really
left it. Rendering it turned up a second duplicate nobody had reported: check **0000486709** on two
fixtures, flagged on neither. The register found it the moment the question was asked of the whole
table instead of one row at a time.


## 2026-09-16 · Sizing an exhaust fan: a calculation of its own

The owner: *"What is the proper computation for an exhaust fan or ventilation fan?"* — then, offered
three ways to serve it, *"Pick 3"*: a calculation of its own rather than a patched sign on Air Heat.

### Why it could not just be a mode on Air Heat

Air Heat *could* already do the heat balance — run it backwards, enter the load. Two things stopped
that being the answer.

**The sign.** Enter a ventilation job there the way the air actually flows — entering 88 °F at the
louvre, leaving 95 °F at the fan — and it returns **−30,240 BTU/hr**. Correct: the AIR is being
heated. Also the opposite sign from the figure anybody wants to quote, and the diagram beside it
prints the same job as +30,240 "heat removed". Two screens, one job, opposite signs.

**ΔT is a decision, not a measurement.** This is the real reason. You cannot measure the room
temperature of a building whose fan does not exist yet. ΔT is *how far above outdoor you are willing
to let the room sit*, and the airflow falls out of that choice — halve the allowed rise and the fan
doubles. A screen whose two boxes say "entering" and "leaving" cannot say that.

### The two computations, and the one that wins

```
1 · AIR CHANGES   CFM = volume(ft³) × ACH / 60      the occupancy minimum
2 · HEAT BALANCE  CFM = Q(BTU/hr) / (1.08 × ΔT)     what the heat needs
                  install the LARGER, and say which governed
```

The heat gain is built up on screen — motors, people, lighting, roof, process — each with its share
of the total as a bar, because the shares are the interesting part.

**Motors divide by efficiency rather than multiply.** Nameplate HP is SHAFT power; the motor's own
losses land in the room too, so `q = HP × 2545 × loadFactor ÷ efficiency`. A test pins that the
result is larger than the naive `HP × 2545 × load`, because getting this backwards is silent.

**People use the sensible half only** — 245 / 275 / 375 / 580 BTU/hr by activity (ASHRAE ch. 18). An
earlier figure of 500 quoted in conversation was too high and is corrected here.

### The refusal that earns its place

> Ventilation cannot cool below the outdoor air — it can only bring outdoor air in. Set the room
> target above the outdoor temperature, or the job needs refrigeration rather than a fan.

A target at or below outdoor is refused outright rather than returning an enormous airflow. Finding
that out after installation is the expensive way, and a calculator that quietly returns 400,000 cfm
for a 24 °C target in Manila is participating in the mistake.

A rise under 1 °C is refused too — ventilation chases ambient loosely, and the airflow runs away.

### The commercial fact the tool now states

On the worked example — a 20 × 30 × 6 m fabrication shop, 30 HP of motors, 20 people, 5 kW of
lighting, bare GI roof — **the roof is 78% of a 447,058 BTU/hr load**. The fan comes out at 45,994
cfm, and the heat governs.

Switch the roof to insulated and the total drops to 149,974 BTU/hr, the heat balance falls to 15,429
cfm, and the **air-change minimum takes over** at 16,951 cfm. Insulation does not shrink the fan a
little; it changes which computation is in charge.

So when one source is over half the load the tool says so: *"Roof / solar alone is 78% of the load —
worth attacking directly before buying the fan for it."* That is a second product line rather than a
lost sale.

### Two bugs found by using it, not by reading it

1. **Duplicate React keys in the occupancy list.** Workshop and Assembly are both 8 ACH; Welding and
   Kitchen are both 20. The ACH NUMBER was serving as both React key and option value, so each pair
   collided — duplicate-key errors in the console, and a `<select>` that could not tell the two apart.
   Key and value are now the preset's own key. All four verified selectable independently.
2. **The "attack this first" advice never fired.** It read `gains[0]`, and the gains come back in
   definition order — so it was testing *motors* at 16%, not the roof at 78%. It sorts now. Visible
   only by reading the rendered sentence and noticing something missing.
## 2026-09-16 · The storefront's React warning, on every page of the shop

Noticed while screenshotting the HVAC tools page, reported to the owner as pre-existing, and then:
*"Fix the getServerSnapshot warning."*

```
The result of getServerSnapshot should be cached to avoid an infinite loop
```

### One line, and the file already knew

`useSyncExternalStore` compares snapshots with `Object.is`. A snapshot function that returns a fresh
value never compares equal to its own previous result, so React cannot tell "unchanged" from
"changed" — hence the warning, and the infinite loop it is named after.

`cart-store.ts` passed `() => []` as its server snapshot. A new array, every call.

The striking part is that **the file already contains the fix, two lines above, for the other
snapshot**: `read()` caches `cache` and reuses it whenever the stored JSON is unchanged, with a
comment saying *"so useSyncExternalStore sees a stable reference and doesn't loop."* Somebody
understood the hazard exactly, applied it to the client snapshot, and wrote `() => []` for the server
one in the same breath. Both now share a module-level `EMPTY`, and the snapshot function is hoisted
rather than written inline at the call site — an arrow there is a new function on every render, which
is the same mistake wearing a different hat.

`ui-store.ts` was checked too and was already correct: its `SERVER_STATE` is a module constant.

### Why it showed up on a fan calculator

Nothing on the HVAC tools page has a cart. The storefront **header** does — the `Cart 0` badge runs
`useCartCount` → `useCart` — so the warning fired on every page of the shop, tools included. That is
also why it was visible in three different tabs' console output and looked like it belonged to the
page being worked on.

### Verified by watching the console, then by using the cart

Gone from `/store`, `/store/cart`, and the tools page on both the `air-heat` and `fan-law` tabs —
which matters, because a fix that only cleared the tab being worked on would have proved nothing.

Then the cart itself, since the change touched both the snapshot and the seed for `cache`: the header
badge reads 0 → 3 → 5 → 0 as lines are added and cleared, and a deliberately corrupt localStorage
payload falls back to an empty cart without throwing. That last one exercises the `cache = EMPTY`
path specifically.

(The storefront home also logs four 502s for product images. Those are Supabase Storage reads and the
harness has no bucket — an artefact of the test environment, not of the shop.)
## 2026-09-16 · "Where do I measure these?" — a diagram on the Air Heat tool

The owner, looking at the live tool on a phone: *"How do I measure leaving air and entering air. Make
a graphical representation for proper understanding."* The two boxes on the form assume you already
know which side of the coil each reading comes from, and that assumption is exactly the thing a field
label cannot state. So the answer went **on the page the question was asked from** — a **Where do I
measure these?** button above the two air-state blocks, opening an inline SVG figure and six notes on
instrument technique. Closed by default, so the calculator stays short on a phone.

### The first drawing was the wrong drawing

It showed a ducted air handler: room → mixing box → coil → fan → supply grille, with the coil as the
boundary and a cross on the grille where the fan's own heat contaminates the reading. Technically
sound, and the owner's reply was: *"this one is better to be added into the tool, not the previous
image"*, pointing at the non-ducted version they had asked for separately.

They were right, and the reason is the business. **Aerovent makes fans and blowers, not air
handlers.** The customer standing in front of one of their machines is almost always looking at a
wall exhaust fan or a propeller fan in an opening — no coil, and therefore no ΔT across the fan at
all. A coil diagram answers a question their customers rarely ask, and quietly implies the tool is
for somebody else's equipment. The coil version never reached `main`; it was replaced on the branch.

### What shipped, and why the first panel matters most

Three cases, and the first is the point of the whole figure:

1. **A fan on its own moves air; it does not cool it.** ΔT ≈ 0. The only change across it is the
   motor's own heat, which is a RISE — about **2.4 °F per HP per 1,000 cfm**, so 2 HP at 4,000 cfm is
   1.2 °F. Feed that in and the answer is the motor's shaft power restated in BTU, not a cooling
   load. Saying so plainly is the most useful thing on the page, because a calculator that accepts
   two numbers and returns a plausible figure will otherwise be used to size something.
2. **An exhaust or ventilation fan: the ROOM is the boundary, not the fan.** The two readings sit on
   opposite sides of the building — outdoor make-up air in at the louvre, room air out at the fan
   inlet — and that is the calculation worth doing. 4,000 cfm with a 95 °F room and 88 °F outside
   removes 30,240 BTU/hr, 2.5 tons, which is a number you can put in front of a client.
3. **A fan with a coil blowing into open air.** A real ΔT, but the discharge is a free jet that
   entrains room air within a diameter or two, so the reading must be taken in the core, close in.

Plus the footer nobody thinks about until they are standing there: with no duct there is nothing to
traverse, so the CFM itself is the harder measurement — flow hood, anemometer grid × free area, or
the fan curve read at the static the fan is really working against.

### Drawn as a plate, not as line art

Unlike the duct drawing, this figure brings its own surface — panels, borders and a fixed
slate/emerald/amber palette — instead of inheriting `currentColor`. A dense infographic reads better
as a self-contained plate, and it then looks identical on the staff card and on the storefront's very
different palette rather than shifting between them. It scrolls sideways below 760px, the same thing
the wide tables in this app do; shrinking this much lettering to 400px would defeat the point.

### Found by rendering it and looking, on both versions

Neither of these would have shown up in a test. On the coil drawing: the ΔT bracket sat on the COIL
label, and the fan read as a keyhole until its blades became wedges repeated at 120°. On this one:
text ran off the right edge in two places, panel 3's captions sat on the jet lines, and its probe
badges collided with its own subtitle. All fixed by screenshotting each pass rather than by reading
the diff.

### Two corrections while here

**This app has no dark theme.** `globals.css` defines its tokens in a single `:root` block with no
`.dark` override and nothing anywhere sets the class, so every `dark:` class in the codebase —
including ones written earlier this week — is inert. An earlier comment claimed the drawing stayed
legible "in light and dark"; it does not say that now.

**A pre-existing warning on the public tools page**, noted but not fixed here: every tab logs *"The
result of getServerSnapshot should be cached to avoid an infinite loop."* It is on `fan-law` and
`ductulator` as much as on `air-heat`, so it predates this work and belongs to whatever storefront
store uses `useSyncExternalStore`.

## 2026-09-16 · Air heat, backwards: the airflow a load needs

The owner, straight after using the forward one: *"Add the reverse solve for required CFM."* It is the
commoner question on a real job — you are handed a room load and a supply temperature, and what you
need is the fan.

```
CFM = Qs ÷ (1.08 × ΔT)
```

### One code path, not a second calculator

The two modes disagree about exactly one thing: where `cfm` comes from. In `heat` mode it is typed
in; in `airflow` mode it is solved from the load. **Everything after that line is shared** — the same
constants, the same density factor, the same latent and total and SHR.

That is the whole design, and it is what makes the round trip hold: feed the airflow it gives back
into the forward mode and the load it was asked for comes out. A test asserts exactly that, because
two calculators for one equation is two things that can drift, and the drift would show up as an
engineer's quote being wrong in a way nobody could explain.

The screen shows it too: ask for 24,000 BTU/hr and the Sensible box reads **24,000 BTU/hr** beside
the 889 CFM it needs.

### Sensible drives it, never total

The airflow through a coil is set by the sensible load and the supply-air temperature difference. The
total decides how big the coil is, not how much air the fan moves. So the load box asks for the
sensible load and says so.

The latent and total still appear, because once the airflow is known the air states determine them:
889 cfm between those two states also removes 9,290 BTU/hr of latent, for 33,290 total. The SHR is
**0.721 either way round**, which is right — it belongs to the air states, not to the airflow.

### Two details worth the words

**Magnitudes, not signs.** A job sheet says "24,000 BTU/hr" whether the coil heats or cools. Working
it signed would make a heating load come out as a negative airflow and get refused over a sign the
user never typed, so the reverse uses magnitudes — while the sensible figure it reports back stays
signed, negative for heating, exactly as the forward mode has always shown it.

**ΔT = 0 is a sentence, not an Infinity.** Equal entering and leaving temperatures divide by zero.
Rather than print an infinite airflow it says: *"air at the room temperature carries no sensible heat,
however much of it there is."*

### Verified by using it

24,000 BTU/hr across 80 °F → 55 °F gives **889 CFM**, and 24000 ÷ (1.08 × 25) = 888.9. Entering the
same load as **2 TR** lands on the identical airflow; switching the readout to L/s gives **420 L/s**,
and 889 ÷ 2.11888 = 419.6. ASHRAE's bigger constant needs less air; thin air needs more. Both screens,
staff and storefront, give the same numbers from the same library.

## 2026-09-16 · Air heat: sensible, latent, total and SHR

The owner: *"I would like to add sensible heat computation. Before adding it in the system. Show to me
the calculation then ask me before adding."* So the maths went to them first, derived rather than
quoted, and every scope choice below is theirs.

### One constant, not four

Everything on this screen is the same number wearing different clothes — the mass of dry air an
airflow carries per hour:

```
ṁ = ρ × 60 × CFM = 4.5 × CFM      lb(dry air)/hr   at ρ = 0.075 lb/ft³
```

Multiply by a property of air and the familiar constants fall out: `4.5 × cp` is the 1.08, `4.5 × hfg
/ 7000` is the 0.68, and 4.5 itself is the total-heat constant because enthalpy is already per pound.
They are **derived in the library, not typed in**, because the relationship between them is the thing
that has to stay true — and a test asserts `4.5 × 0.240 = 1.08` for exactly that reason.

### The switch picks a BASIS, not a number

The owner wanted 1.08 and 1.10 both available: 1.08 is what Philippine worksheets use, 1.10 is
current ASHRAE. But pairing 1.08 with 0.69 would take the specific heat from Carrier and the latent
heat from ASHRAE, and the total would then match neither. So the switch moves every constant
together — Carrier is (0.240, 1060) → 1.08 / 0.68, ASHRAE is (0.244, 1076) → 1.10 / 0.69 — and the
constants actually applied are printed under the answer, so a figure can be checked against a
worksheet without anyone having to guess which was used.

### Qs + Ql ≠ Qt, and what to do about it

Worked the classic way the three heats do not close: on the example screen they are out by **2.14%**
on the Carrier basis. Neither figure is wrong. The 0.68 constant assumes one latent heat while the
entering and leaving air sit at different temperatures, so the exact latent term carries a cross
product the simplification drops — 22,541 BTU/hr against 20,947.

Textbook behaviour, and a calculator printing 6.24 TR in one box and 6.38 TR in another would have
been reported as a bug within the day. Shown the three options, the owner chose: **total is sensible
plus latent**, so the figures always add up, and enthalpy is optional — when both are given, the
enthalpy-based total appears beside them as a cross-check with the gap named. Over 3% it turns amber
and says to check the chart, which is how a misread psychrometric point gets caught.

### Two things the tests found

**A wrong answer given for the right reason.** A relative humidity of 140% came back as *"give the
humidity for both air states"* — true, but not the problem, and it sends the reader to the wrong box.
The range check now runs before the pairing check.

**Standard air is not standard.** The density factor divided by the nominal 0.075 lb/ft³, but the
ideal gas law at sea level and 70 °F gives 0.07489 — 0.15% apart, a definitional artefact and not a
fact about anybody's air. A user who touched nothing was being shown a total constant of **4.49**
where they expect 4.5, and would rightly have asked why. The factor now ratios against the same
formula at the standard point, so standard conditions come out at exactly 1.

### Density is an ordinary field, not an advanced one

The owner's call, and the right one: Baguio at ~1500 m runs a **0.835** factor, so a load worked at
sea level is 17% out. Hot air is the same story — a dryer exhaust at 150 °F is 0.869. That is not a
detail to discover after quoting, so altitude and the air temperature at the meter sit on the form
with everything else.

### Verified by using it

Both screens, against the hand calculation: 2000 cfm, 80 °F/50% RH → 55 °F/95% RH gives **54,000 /
20,903 / 74,903 BTU/hr and SHR 0.721**, footed *"Using 1.08 sensible · 0.68 latent · ΔT 25 °F ·
moisture 76.5 → 61.1 gr/lb · density factor 1"*. Switching to ASHRAE moves it to 55,000 / 21,211 —
the 1.85% expected. Baguio drops the constants to 0.90 / 0.57 and the sensible to 45,000, and raises
the moisture to 91.9 gr/lb, because thinner air holds more water at the same RH. The cross-check
reads *"76,545 BTU/hr from Δh — -2.1% from the total above."*

One thing found by looking rather than measuring: the labels were not tied to their inputs, so
"Altitude" was decoration — a screen reader would announce an unnamed spin button and clicking the
word focused nothing. The other HVAC tools predate that; this one does not repeat it.

## 2026-09-15 · Three from one report: the walk-in that wasn't a sale, the sale that wasn't stock, and the PO that couldn't merge

Three separate things, and each turned out to be a different kind of problem.

### 1 · Counter sales were never in the Sales Summary (Vatable)

Not a display quirk — `buildSalesSummary` queried `Quotation` and nothing else, and a counter sale
lives in its own table with no quotation behind it. A VATable walk-in is output VAT the company owes
exactly like any other sale, so its absence from a BIR register was **a hole in a filing**.

The row identity had to change to say so honestly: `quotationId` / `quoteNumber` are now `id` /
`reference` with a `kind: "order" | "counter"`, because a walk-in has no quote number to give.

**The gate is looser than the orders', deliberately.** An order is not a sale until it is confirmed
and paid; a counter sale that reads COMPLETED has handed the goods over the counter and booked the
full amount. `paymentCleared` only tracks whether a cheque has landed since, and a cheque in the
drawer does not un-sell the goods.

This was not the first rule I wrote. The first one required `paymentCleared` — mirroring
`sales-commission`, which felt like the house rule. Then the harness said 11 sales, not 12: the one
completed counter sale in it has `paymentCleared = false`, so the "fix" would have left the owner
looking at the same empty report and reporting it again. **The safer way to be wrong is the row
appearing:** a line Accounting can argue with beats a line nobody can see. VOID sales stay out.

A counter sale carries no captured document numbers (no AI read on its attachments), so SI / CR / DR
come through blank. A blank column on a row that exists beats a missing row.

### 2 · "Not deducting quantity in inventory" — the deduction was never broken

`completeCounterSale` issues stock for every line carrying a `stockItemId`, and always has. What was
broken is that a line did not have to carry one: **the item picker's default was "Ad-hoc / Not In
Inventory"**, so a sale rung up without touching that dropdown moved nothing — on a page whose own
subtitle promises *"stock is deducted after you complete the sale."*

Offered three ways to close it, the owner chose the strictest: **a counter sale can only sell things
that exist in inventory.** So ad-hoc is gone — not warned about, not auto-matched, gone.

`unlinkedCounterLines` in `lib/counter-sale` is the rule, enforced in `cleanItems` on the server,
because a dropdown is a courtesy and not a control. Both forms now ask for the item:

- the new-sale picker opens on *"— Choose an inventory item —"* and refuses to submit without one;
- the **admin edit** had no picker at all — just a free-text description and an "Add Ad-hoc Line"
  button, a second door to the same problem. It has one now, and a legacy line whose item has since
  left inventory still shows what it was, so an old sale can be read before it is re-picked.

The warning banner on a sale with unlinked lines stays. It is now about the sales recorded BEFORE
this rule, which still need someone to look at them.

### 3 · Merging same-supplier requests already existed — and could not see material requests

The Purchasing page has said *"Combine requests to the same supplier into a single PO"* for months,
with tick boxes and auto-suggested combines. The list it works on was built with
`!isDeptRequisition(pr)`: **material and department requisitions were explicitly excluded**, "because
they run their own approval chain". That is the ORDER MATERIAL REQUESTS list in the owner's
screenshot — the one list the feature could not see.

They do run their own chain, but by the time one reaches the **Approved** tab that chain has finished
with it and what is left is the same job: write a purchase order. One supplier should get one
purchase order, whoever asked for the items.

`statusBucket` rather than the raw status is what makes it safe, and it is the trap here: a
department MRF sits at APPROVED while it is still only *Plant-Manager*-approved, and stays in the
**Pending** tab until the Approver clears it to purchase. Combining one then would put a purchase
order in front of its own approval. The server's `createCombinedPO` was refusing every department
request outright with a misleading message about the Plant Manager; it now applies that same bucket
test.

### Verified by using it

- **Sales Summary, August 2026**: 11 sales / ₱5,462,358.40 → **12 sales / ₱5,472,358.40**, the new
  row being `Aug 31 · Walk-in Client Co. · ₱10,000.00`. Exactly the counter sale, exactly its amount.
- **Counter sale form**: first option is *"— Choose an inventory item —"*, no Ad-hoc anywhere, and
  typing an item name without picking one is refused with *"must come from inventory"*.
- **Purchasing, as Allan Ramos (purchaser)**: the four approved department requests now appear in the
  combine picker, the chip reads **"HARNESS STEEL CORP · 2 requests"**, and pressing it through to
  *Create Combined PO* wrote a real combined PO — `memberPrIds: 2`, kind `department`. The path the
  owner asked for, taken end to end.

## 2026-09-15 · The Purchaser can call off a purchase they haven't written a PO for

The owner: *"Add an option to cancel PO in approved Purchasing tab for purchaser role."*

This is **Phase 4 · Purchasing**, frozen. The owner asked for it directly, which is the approval
CLAUDE.md requires — but "the Approved tab" is ten statuses wide, running from *Approved — awaiting
Purchase Order* all the way to *Plant Manager approved*, so the scope was put back to the owner
before anything was written. They chose the narrowest reading available, twice:

> **Only before a PO is prepared**, and **single-request POs only.**

So the Purchaser's new window is exactly one state: **approved, no purchase order written yet, not a
combined PO.** Everything else stays admin-only, unchanged.

### Why those two edges are the right ones

Once a PO exists it carries a number, a supplier and a voucher moving behind it; cancelling then
unwinds the Approver's signature and Accounting's voucher, which is not the Purchaser's to undo. And
cancelling a **combined** PO cancels every request on it — one press by one Purchaser would withdraw
three other departments' requests without their knowing.

### One rule, not two

The gate was written in two places that had to agree: `canCancelPr` on the Purchasing page (draws the
button) and `cancelPurchaseRequest` in `orders/actions` (does the work). Both are now thin callers of
**`canCancelPurchase` in `lib/purchasing`** — the `catalogue-access` lesson from CLAUDE.md, where a
gate written twice eventually meant two things and the half nobody watched was the one that drifted.

The server checks it against **every member** of a combined PO, so a batch can only be cancelled when
each request on it could be cancelled on its own.

One trap the rule has to see and a status-only check would not: a **department MRF at APPROVED** is
only *Plant-Manager*-approved and still sits in the **Pending** tab awaiting the Approver. Its status
says APPROVED; its tab says pending. The owner asked for the Approved tab, so the rule keys off the
bucket, and that case is pinned by a test.

### Measured, not assumed

`isCancellable`'s comment has always claimed *"a PO can be cancelled by the purchaser up until it's
received into stock"*, while both gates said admin-only past approval. The comment described an
intention that the code never implemented; it now describes what it does.

In the role harness, on the Approved tab, counting the actual "Cancel this PO" buttons:

| | before | after |
|---|---|---|
| Purchaser | 0 | **5** — the five approved requests with no PO |
| Admin | 5 | 5 — unchanged |
| Accounting / Payment Approver / Warehouse | 0 | 0 |

The admin row is the one worth having measured: the baseline was taken by checking the pre-change
files into the harness and counting, rather than by reasoning that the admin branch was untouched.

Then the button was actually pressed as **Allan Ramos (purchaser)** — the request moved to CANCELLED
with `decidedByName = "Allan Ramos"`, and the count dropped 5 → 4.

And the server's own composition, run over the real rows rather than over invented ones:

```
APPROVED      | approved | po:false | comb:false   admin:YES  purchaser:YES  requestor:no
APPROVED      | approved | po:true  | comb:false   admin:YES  purchaser:no   requestor:no
CASH_RELEASED | approved | po:true  | comb:false   admin:YES  purchaser:no   requestor:no
COMPLETED     | approved | po:true  | comb:false   admin:no   purchaser:no   requestor:no
```

## 2026-09-15 · One slip, the whole voucher — and the three things you can do to it

The owner, in two lines: *"once file is attached. File will also attach to other rows that is related
to the said voucher and can be viewable. Purpose of such is faster attachment of voucher. I attach
once and auto attach to other"*, and *"Add an option to delete, replace and edit the attached file."*

### What "the said voucher" actually is

A commission voucher pays a whole set of commissions at once — *"Total every approved inquiry and
make a single cash voucher per sales personnel"* — so one deposit slip evidences every row on it.
Attaching it fifteen times is not fifteen facts. It is one fact typed fifteen times.

`lib/commission-voucher-set.ts` works out the set, in order of how well each answer knows what it is
talking about:

1. **The printed voucher.** `recordPrintedCommissionVoucher` already stores the exact deal keys a
   numbered voucher covers. That is not an inference — it is the document.
2. **The release day.** No voucher printed: the person's commissions released the same day in Manila.
3. **The payout in flight.** A payment that straddled midnight: their paid-and-unsigned-for rows.

And two boundaries that hold in every case: never across salespeople (the file lives under the
payee's id, and the route serving it reads the payee out of that path), and never from no voucher
onto a voucher — a voucher says which rows it covers, and this one is not among them.

### The rule I nearly shipped

Rule 2 was first written as *the same `paidAt`, exactly*. "Mark voucher paid" stamps a whole voucher
in one millisecond, so it looked right, and it passed.

Then the harness data: Sam Sales's two commissions, released 11:33 AM and 2:27 PM on 2 September —
Accounting pressing the button on each row in turn, which is the ordinary way it happens. Under the
exact rule, attaching would have landed on one row and the owner would have reported the same thing
again a day later. A **day**, not a timestamp. In Manila, not UTC: the two agree through the working
day and part company before 8 AM local, which is stamped on the previous date in UTC.

That case is now a test, and it was found by running against real rows rather than by reasoning about
the code.

### Attach follows the voucher; delete, replace and rename follow the file

Two different sets, deliberately. An attachment spreads across a voucher. An edit to a document
follows **that document** — every row of that salesperson carrying it — because a file has one
identity: a rename that reached some copies and not others would file the same slip under two names
with no way to tell which was right.

So `removeDealProof` and `removeCommissionProof`, which each removed from their own little scope, are
gone. In their place `removeProofFile` / `replaceProofFile` / `renameProofFile`, addressed by
`(salespersonId, path)` and shared by both places a proof is shown — the eye on a row and the list on
the payout panel. The salesperson is taken from the **path**, never from the caller.

**Edit** is a rename. The file itself cannot be edited in a browser and should not be — it is
evidence. What can usefully change is the label it is read by, so `1789457410841-2178031.pdf` becomes
`Metrobank slip 09-12`.

`editProofDocs` in `lib/commission-proof.ts` is the one place all four verbs are defined, returning
null for "this row didn't move" — not an error: one edit fans across rows that are not all in the
same state, and the caller counts the ones that changed. Replace swaps **in place**, so the order a
person reads does not shuffle under them.

### Verified by using it, not by reading it

The harness has no Supabase bucket, so `uploadToStorage` was stubbed to a local folder **in the
throwaway worktree only** — the repository's copy is untouched. Then, as Accounting:

- attached one slip to one of Sam Sales's two commissions → *"Attached to 2 commissions on this
  voucher"*, and both rows carried it in the database;
- renamed it from one row → both renamed; replaced it → both swapped, in place; attached a second
  file → both got it; deleted both → both cleared. Rey Gil's payout, released the same day, never
  moved: a different person is a different voucher;
- as **Sam Sales** (the payee): the slip visible on both rows, and no rename / replace / delete
  controls anywhere;
- as **Elena Cruz** (another salesperson): Sam's rows not on her page at all.

The document route still answers 502 (authorised, file not in this bucket) for the payee, Accounting
and the Payment Approver, and 404 for the other salesperson and for Warehouse — unchanged.

The panel was screenshotted at each step rather than trusted, which is the lesson from the morning:
the rename box sits inside the panel, the panel inside the viewport, and every line readable.

## 2026-09-15 · The eye's panel was invisible, and then it was cut in half

Reported an hour after it shipped: *"message in eye view cannot be read."* The screenshot showed the
words of the panel and the words of the rows behind it printed on top of one another.

### A colour that was never there

The panel was drawn with `bg-popover`. **This project's CSS has never defined `--popover`** — it
defines `--card`, `--muted`, `--accent`, `--border` and the rest, but not that one. Tailwind emitted
`background-color: hsl(var(--popover))`, the variable resolved to nothing, and the panel had no
background at all. Every row behind it read straight through.

Nothing caught it: it is valid Tailwind, valid CSS, and it type-checks. The only use of the class in
the whole codebase was the one I had just written.

### And underneath it, a second one

With a real background the panel was readable — and clipped. The commissions table sits in an
`overflow-x-auto` wrapper so a wide table can scroll, and that wrapper cuts off anything hanging out
of it. **The "Attach another" button was sliced in half**, and the Close button was gone entirely.

Which would have been the next thing reported. It was found by taking a screenshot and looking at
it, rather than by asking whether the colour was fixed.

### One change answers both

The panel is now a centred overlay with a dimmed backdrop: `position: fixed` escapes the scroll
container, so nothing clips it; the backdrop settles what is panel and what is page; and there is no
z-index race with the status badges of neighbouring rows. It also behaves on a phone, where a 16rem
popover hung off a button in a scrolling table never would have.

Verified by opening it and measuring, not by looking at the diff: background
`rgb(255, 255, 255)`, fully inside the viewport, topmost element at its own centre, and the full text
readable both when a slip is attached and when none is.
## 2026-09-15 · An eye on every paid commission

The owner: *"put an eye view at action column, when eye view is clicked, proof of payment can be
viewed. Put the proof of payment or signed voucher on the corresponding row or client where the
commission is paid."*

### The row is now where the evidence lives

An eye sits in the Action column of every **paid** commission — before payment there is nothing to
evidence — and it opens what is attached to that exact row. It carries a small dot when there is
something behind it, so a row with evidence can be told from one without at a glance.

The same panel ATTACHES, for the three seats that may: Accounting, the Payment Approver, an admin.
One row at a time, so a slip goes on the exact commission it belongs to — the client, the order, the
amount, all on the line beside it.

### Why a per-row attach as well as the payout one

The payout-level attach (yesterday's) covers a whole voucher and deliberately skips anything the
payee has already signed for: one click that swept a confirmed payout into a later payment's slip is
a mistake nobody asked for. That rule is right for a sweep and wrong for a deliberate choice — and
the owner's screenshot is exactly the case it blocked: Desiree's rows, confirmed at 2:14 PM, with no
slip on them. Choosing a row by hand is a different act, so the per-row attach accepts a confirmed
row.

### The Action column exists for the salesperson now

It used to be drawn only for Accounting. The eye belongs to the payee too — *"Proof of payment must
be viewable by sales account holder"* — so the column appears for them, carrying just their eye. The
tick box and "Mark paid" stay behind `canManage`, exactly as before.

### Verified by opening every eye on the page

| | eyes | what they open |
| --- | --- | --- |
| Sam, the payee | 2 — his own rows | `signed-voucher.pdf`, **no** attach control |
| Accounting | 4 — everyone's | the same file on Sam's two, attach on all |
| Payment Approver | 4 | same |
| Another salesperson | only their own | — |
| Warehouse | **no Action column at all** | — |

### A limit worth writing down

The rows on this page are the RECOMPUTED entitlement, so a payee whose deal has stopped computing —
a revised order, a month that no longer clears quota — has no row, and therefore no eye. Their
receipt panel still lists the slips while a payout is unconfirmed (that one reads the payout record),
so the only uncovered case is a confirmed payout whose deal has since changed. Worth knowing before
someone reports it as a missing file.

This is also what the harness showed when the fixture's commissions were seeded against another
person's orders — the payee had no rows at all. Not the feature; worth checking a real one.

## 2026-09-15 · Proof of payment, and the chase list it lives on

The owner: *"add an option to attach proof of payment to sales personnel for accounting, payment
approver and admin. Proof of payment must be viewable by sales account holder."*

Two sentences, and the difference between them is the whole rule. **Attaching is a job** — three
seats hold it. **Viewing is a relationship** — the salesperson sees the proof of their own payment,
because the point of it is that the person owed the money can check it.

### Three pairs of hands on one row

```
paid / paidByName          Accounting: we released it
paymentProof               Accounting / Approver / admin: here is the slip
receivedAt / receivedById  the salesperson: it reached me
```

The middle one closes the gap between the other two. Before it, a payee who had not been paid could
only say so; now they can see what was sent, and the argument is about a document rather than a
memory.

### The permission is read out of the PATH

A proof lives at `commissions/<salespersonId>/…`, which is not decoration. The route that serves the
file answers *"is this the payee?"* from where the file actually is, not from the record that points
at it — so a wrong record cannot serve a file to the wrong person. Checked end to end against the
running app:

| GET the slip | |
| --- | --- |
| Elena, the payee | allowed |
| Sam, another salesperson | **404** — not "forbidden": whether it exists is none of his business |
| Accounting | allowed |
| Warehouse | **404** |

### The button was in the wrong place, and the fixture said so

It went first into the "Ready for payout" row — where the owner would naturally reach for it, and
where it can only ever refuse. The `Commission` row is written when the voucher is marked **paid**,
so before that there is nothing to attach a proof to. A proof of payment cannot precede the payment.

So there is a second panel: **Paid — awaiting the payee's confirmation**. It is Accounting's chase
list (who has been paid and has not signed for it), and it is where the slip is attached. The order
on the page is now the order the work happens in: release the voucher → evidence it → wait for the
payee.

### The payee's panel now reads the payout record, not the entitlement

Found while testing, and worth more than the feature that exposed it. The receipt link was built from
`buildCommissions`, which RECOMPUTES who has earned what from the confirmed sales. A deal can stop
computing — a revised order, a month that no longer clears the quota, a cutoff moved — and the payee
would silently lose the ability to confirm a payout that had genuinely reached them. It now reads the
`Commission` table, like the action always did, so the link can never offer a confirmation the action
would refuse.

### Verified across five people

| | sees the slip | may attach | own confirm link |
| --- | --- | --- | --- |
| Elena (the payee) | ✓ | — | ✓ |
| Sam (another rep) | — | — | — |
| Accounting | ✓ | ✓ | — |
| Payment Approver | ✓ | ✓ | ✓ (she is also a payee) |
| Warehouse | — | — | — |

`commission-access.test.ts` — the capability grid — gained a `canAttachProof` column in the same
commit, per CLAUDE.md. It is one seat wider than `canManage`: the Payment Approver does not record
the payout but does hold the evidence of it.

**Not verified locally:** the upload round-trip itself. The harness runs without a Supabase Storage
bucket, so a real file cannot be stored there; the route is the same shape as `cash-uploads` and the
permission on it is tested, but the first real attach will be in production.

### Migration 0056 — apply by hand in Supabase

```sql
alter table "Commission"
  add column if not exists "paymentProof" jsonb not null default '[]'::jsonb;
```

## 2026-09-15 · Every salesperson signs for their own commission

The owner: *"show a link in every sales personnel. Link can be clickable by sales personnel when
receiving commissions. Once clicked it will be the proof that the sales personnel received the
amount."*

### One word decided the whole design

**Proof.** Everything below follows from it:

- **Only the payee may click.** Not Accounting, who released the money; not an admin, who can do
  everything else on that page. A receipt the payer can stamp on the payee's behalf says *"Accounting
  believes Accounting paid this"* — it records nothing that was not already known. The value of the
  record is that a second, interested person wrote it.
- **Only after it was paid.** Confirming receipt of money nobody has released is a guess.
- **Once.** There is no un-confirming. A receipt that can be withdrawn is not evidence, and the
  mistake it would guard against — clicking too early — is already answered by the rule above.

The action takes **no arguments at all**. It reads the payee's id from the session and stamps what
that person is owed, so there is nothing to point at somebody else's row.

### What it looks like

A green panel above the month cards, for the viewer and nobody else: *"₱13,392.86 has been released
to you — 2 commissions. Confirm below once the money is in your hands."* It asks a second time
before writing, because it cannot be undone.

Each paid row then carries the stamp in place of nothing: **Received by Sam Sales · Sep 15, 2026,
1:44 PM**, visible to everyone who can see that row. Until it exists the row says *"Awaiting the
payee's confirmation"* — that is information too, and it is what Accounting needs to chase.

One click covers everything released and unconfirmed, because one cash voucher is what the person is
handed. Each row still gets its own stamp, so a single line can be checked on its own later.

### Verified across four people

| on the Commissions page | offered a link | sees Sam's stamp |
| --- | --- | --- |
| Sam Sales (the payee), before | ₱13,392.86 | — |
| Admin Ana, before | **₱26,785.71 — her own** | — |
| Accounting (not a payee), before | **nothing** | — |
| Sam Sales, after clicking | nothing left | ✓ ×2 |
| Admin Ana, after Sam clicked | still her own ₱26,785.71 | ✓ ×2 |

Accounting can see two rows sitting at *"Awaiting the payee's confirmation"* and has no way to
answer for them. That row of the table is the feature.

### Migration 0055 — apply by hand in Supabase

```sql
alter table "Commission"
  add column if not exists "receivedAt" timestamp(3),
  add column if not exists "receivedById" text,
  add column if not exists "receivedByName" text;
```

`paidAt` / `paidByName` stay exactly what they were — what Accounting did. These three are what the
salesperson said. They are separate columns rather than a second meaning for the first pair precisely
because a different person writes them. `receivedById` rides alongside the name so the proof survives
a rename: the name is what a person reads, the id is what it can be checked against.

## 2026-09-15 · The testing stage stays quiet, even when someone touches it in September

The owner: *"Transactions before August 1, 2026 should not give any alarm or notifications. Date
before the said day is a testing stage."*

The switch for this already exists, and its default is already that moment — `alerts_go_live`,
1 Aug 2026 05:00 Manila. **No new setting, and nothing to turn on.** What was wrong is which
timestamp each alert handed it.

### Every alert has two dates, and they were asking about the wrong one

An alert knows when the thing HAPPENED and when someone last TOUCHED it. The approver alarm asked
about the second:

```ts
const pendingSince = stampTimes.length ? [...stampTimes].sort().at(-1)! : q.createdAt.toISOString();
if (!alertPasses(pendingSince, golive)) continue;
```

`pendingSince` is the most recent approval stamp. So a practice order from July sits silent — until
somebody presses one button on it in September, at which point it is "pending since September" and
starts ringing. The gate was working perfectly on a question nobody meant to ask.

Demonstrated on the harness before changing anything, with a July order carrying a September stamp:

| approver alarm, Engineer | before | after |
| --- | --- | --- |
| `2026 - HARNESSDELIVERED` (raised 5 Sep) | rings | rings |
| `2026 - JULYTEST` (raised 20 Jul, stamped 10 Sep) | **rings** | silent |

### What changed

The alarm now asks about the ORDER as well as the step. And on My Dashboard, the tasks and feeds
whose `since` is a later stamp than the record itself now carry that record's own date:

- purchase-request tasks (the request's date, not the step's)
- supplier-return tasks and the returns feed (a return stamped after launch on a July purchase)
- the missing-check chase (`since` is the voucher date, months after the purchase)
- check clearing (`since` is the clearing date — a test PO's check can clear long after launch)
- cash requests, commission payouts (the payout date is months after the sale), stock actions
- the Materials feed (an MRF raised on a July order and released in September)

`MyTask.createdAt` already existed for exactly this, documented as *"a pre-launch order stays quiet
even after a post-launch stage stamp bumps `since`"*. It was simply not filled in on most surfaces.

### The rule is pinned

`alert-golive.test.ts` asserts the default moment really is 1 Aug 2026 in Manila, that a July
transaction never passes, that a September stamp on a July transaction fails when both dates are
asked about, and — the reason the fix was needed at all — that **a missing timestamp is a free pass**.
That last one is why a surface holding a date must hand it over: `undefined` does not suppress
anything.

### Worth knowing

This silences pre-August transactions completely, on the owner's word that everything before that
date is practice. A real order raised in July and still in flight would go quiet too.

## 2026-09-15 · The PO refused the save for a good reason and told nobody

Reported from Purchasing: **Save Changes** on a purchase order answers with

> An error occurred in the Server Components render. The specific message is omitted in production
> builds to avoid leaking sensitive details. A digest property is included on this error instance…

Nothing was broken. The save was refused, correctly, by a rule the app has always had — and the one
sentence that says what to do about it never reached the screen.

### What the rule actually said

Reproduced against the harness, where the dev server does not redact:

> **“GI SHEET 24GA” is priced at 850 but the catalogue says 100. Give a reason for the different
> price, or use the catalogue price.**

That is the price-deviation guard: a price off the catalogue is allowed — a supplier quoting
something new on a Friday must not stop purchasing — but it has to carry a reason, recorded and
reviewed afterwards. The purchaser needed to type a reason. Instead they got a paragraph about
digests, five times in a row, with no way to tell which of the PO's lines was the problem.

### Why the sentence vanished

**Next.js redacts every error thrown by a server action in production.** That is the right default
for a crash — a stack trace or a database message must never reach a browser — and exactly wrong for
the refusals this app writes on purpose. `savePurchaseOrder` has five of them, every one a careful
sentence, and production replaced all five with the same paragraph.

A RETURNED value is not redacted. So the refusals are returned now (`lib/action-result`), and `throw`
goes back to meaning what it should: something went wrong that the user can do nothing about.

The rules themselves are untouched — the same conditions refuse the same saves, and nothing is
written when one does. `save-po-price.test.ts`, which runs against a real Postgres, still asserts
that the refusal happens, that the figures are in it, and that nothing was written; it now also
asserts the refusal **resolves rather than rejects**, because a thrown one is the bug.

### Not just this button

`throw new Error("…")` appears **391 times in the order actions alone**, 657 across all the action
files, and a good share of those are sentences meant for a person. Every one of them is currently a
paragraph about digests when it fires in production. This entry fixes the one that was reported;
the pattern is `lib/action-result`, and the ones worth converting next are the buttons that refuse
in normal use rather than only when something is wrong — the approval steps, the cash-voucher
guards, and the stock-issue checks.

### A note on the harness

`save-po-price.test.ts` truncates `PurchaseRequest` and `Product` in `beforeEach`. Pointing
`TEST_DATABASE_URL` at the database the role harness was using emptied its fixture mid-session —
harmless (a reboot reseeds) but worth knowing before running it anywhere that matters.

## 2026-09-15 · A client got the check-in email every hour for a day

Reported by the client, through Purchasing: the "Keeping in touch" email arriving hourly, through
the night, against a setting that says **every 30 days, at most 12 times**.

Neither number was wrong. Both read the same record — the list of stamps written when a check-in
goes out — and that record was being deleted a fraction of a second after it was written.

### One JSON blob, two writers, every hour

The account registry is a single JSON row: `{ accounts: { [customerId]: … } }`. Every writer read the
whole thing, worked, and wrote the whole thing back. The hourly cron ran two of them **concurrently**:

```ts
const [followUps, marketing] = await Promise.all([
  runFollowUps({ live: true }),
  runMarketingRecurring({ live: true }),
]);
```

Both read the registry at the same instant. Marketing sent its emails and recorded them. The
follow-up pass — slower, still holding the copy it read *before* any of that — wrote its version over
the top. The stamps were gone. An hour later every client read as "never mailed", so every client was
mailed again. The 12-email cap never bit for the same reason: it counts the same vanished stamps.

Reproduced against a real Postgres before changing anything, because a theory about a race is worth
nothing until it is one:

```
before: after three hourly ticks the cadence gate sees 0 recorded send(s)
after : after three hourly ticks the cadence gate sees 3 recorded send(s)
```

### What changed

- **`updateAccountsRegistry(mutate)`** — read, change, write, with the row `SELECT … FOR UPDATE`d for
  the length of it. A concurrent writer waits instead of reading the same "before".
- **`mergeAccountsRegistry(touched, accounts)`** for the long passes. The follow-up runner works for
  minutes; it now writes back only the clients it touched, onto whatever the registry says at the
  end, instead of its stale copy of all of them.
- **The marketing pass claims before it sends.** One locked write stamps every client the run is about
  to mail, re-checking each against the freshest record first. That also picks which way it fails:
  if the function is killed half way through sending — a timeout, a deploy, a provider outage — the
  clients it did not reach are recorded as done and wait for the next window. **A missed check-in is
  a small thing; the other way round is what this entry is about.**
- The cron runs the two passes **one at a time**, marketing first. No longer what correctness rests
  on, but there was never anything to gain from overlapping them.
- The same treatment for the public **unsubscribe** action and the TIN autofill: a client opting out
  mid-send must not be erased by the run that just mailed them.

### The rule has a name and a test now

`isDueForCheckIn(sent, now, config)` — the cadence and the cap in one place, with the cases pinned:
never-mailed, an hour later, 29 days, 30 days, the twelfth send, and an unreadable stamp (which means
**do not send** — a record we cannot date is still evidence that something went out, and treating it
as "never mailed" is how one bad row becomes an hourly email).

### For the owner

The switch is off, and off is genuinely off: the send gate reads
`config.enabled && !config.dryRun`, and the config lives in its own row that none of this touches —
nothing has gone out since it was turned off. Once this deploys it is safe to turn back on; the first
run will find every client's last send recorded and leave them alone for 30 days.

## 2026-09-14 · The reminder poll stops reading three years of calendar to draw one card

The item parked as "a `Schedule` index" turned out to be two findings, and the index was the smaller
of them.

### The query had only one end

`/api/calendar/reminders` is polled by every visible tab, once a minute. It asked for approved events
with a reminder set and `startAt <= now + 3 days` — an upper bound and **no lower one** — so it read
every such event ever recorded, whole rows, and then the loop below kept the handful that can
actually fire.

A non-recurring event fires only while `now <= startAt + 30 min`. Anything that started more than
half an hour ago is already past firing, so the window `expandOccurrences` is given — 36 hours back —
is far wider than the query needs, and now bounds it at both ends.

The columns were wrong too. A `Schedule` row carries the event's details, to-do list, attachments and
its whole comment thread; the reminder shows a title, a time, a place. It now selects the eleven
fields the answer is made of, and builds them directly rather than through `buildScheduleView`, which
exists to draw a schedule CARD — permissions, comments, to-dos — and none of that is rendered here.

Measured on a three-year calendar of 3,000 events (2,443 of them approved with a reminder):

| per poll | before | after |
| --- | --- | --- |
| rows | 1,625 | 14 |
| bytes | **2,100,558** | **2,457** |
| shared buffers | 265 | 12 |

Two megabytes a minute, per visible tab, to decide whether to show a card.

### The index, and the one I would have shipped

The parked idea was an index on `(status, startAt)`. **It would have been pointless.** Once the query
is bounded at both ends, the existing `Schedule_startAt_idx` already serves it: an index scan, seven
buffers, twelve rows examined. Adding `status` would have removed three of them.

The query that *does* need an index is the other one. Recurring events cannot be bounded by date — a
weekly series that began last year still fires this week — so they are fetched by name, and with no
index for that Postgres read the whole table to find six rows:

```
before   Seq Scan, 3,000 rows examined, 375 buffers, 1.298 ms
after    Index Scan,                      2 buffers, 0.064 ms
```

Migration **0054** adds `Schedule(recurrence, status)`. `recurrence` leads because it is the selective
half — nearly every row is null there, and a b-tree indexes nulls, so `IS NOT NULL` becomes a range at
the end of the index instead of a filter over the table. It is declared in `schema.prisma` too, so
Prisma and the database do not drift.

### Verified

Eight events seeded around "now" — one due in ten minutes, one two hours out, one that began twenty
minutes ago, one two hours ago, one **forty hours** ago (the row the new lower bound stops fetching),
one whose attendees do not include the viewer, one still pending approval, and a weekly series whose
next occurrence is fifteen minutes away. Before and after, the route answers with exactly the same
three: the one just begun, the one due soon, and the weekly occurrence.

## 2026-09-14 · The Purchasing workspace stops carrying every purchase chain ever raised

The sibling of yesterday's Completed boxes, and the last unbounded read on that page: every purchase
request ever raised against an order — no status filter, no limit, whole rows — on a page that
refreshes every eight seconds. A finished purchase chain never changes again, and the order's own
page (Phase 4) carries it in full for ever, so the workspace does not have to.

### What is loaded now

1. **Every request still moving**, at any age. Terminal is COMPLETED / REJECTED / CANCELLED; nothing
   else leaves the chain.
2. **Every request of an order that has one.** An order with three finished POs and one in flight
   shows all four, exactly as before — a chain with a hole in it would be worse than a missing chain.
3. Then the newest **25** orders whose purchasing is *entirely* finished, with `?completed=all` —
   and any deep link — loading the lot. Same control, same parameter as the Completed boxes.

Plus one guard that is easy to miss: **a combined PO can span orders**, so a member of a PO on this
page may sit on an order that is not. Each member carries the whole membership (`po.memberPrIds`),
so the gaps are exactly nameable and are fetched. A combined-PO card that quietly dropped a member
would understate what was ordered.

The rule lives in `purchasingOrdersToLoad` with tests, not inline in the page — the risky part is
*which orders load*, and the failure it must never have is a live order paged out with the archive.

### Measured, and honestly

On a fixture of 32 order-linked requests: they are **31,727 bytes** as whole rows, ~991 bytes each.
The index that replaces them — one row per finished order, its id and when it last moved — is **62
bytes** an order.

So the page no longer grows at a kilobyte per finished order; it grows at sixty-two bytes, and the
chains themselves are capped at 25. This fixture is barely above the page size, so the saving *here*
is small; projected onto a workspace with 300 finished orders it is roughly 297 kB per render
becoming 44 kB, and at a thousand, 991 kB becoming 87 kB. Projections, clearly marked as such — what
is measured is the per-row cost and the shape of the growth.

### What changes on screen

The tab counts now describe what is on the page: with 30 finished orders and 25 loaded, Budgeted
reads 45 rather than 49, and the control below says *"Show all 30 finished orders — the 25 most
recent are loaded"*. Pressing it restores both.

Verified on a fixture built to catch the three ways this could go wrong — 30 finished orders, one
order carrying both a live and a finished request, and a combined PO spanning the newest and the
oldest seeded order. The live order shows its finished sibling; the combined PO shows both members
(which is what pulls the oldest order back onto the page, 26 orders loaded rather than 25); and with
`?completed=all` the page is exactly what it was. Across four pages and seven roles the only
differences anywhere are those two tab counts and the new control.

## 2026-09-13 · The three Completed boxes stop shipping the whole archive every eight seconds

Purchasing's *Completed department POs*, Requisitions' *Completed requisitions* and the settled
*Completed cash vouchers* are archives: finished, collapsed by default, and read perhaps once a
week. All three were sending every row they had ever held into the page — with each PO's lines,
chain log, reconciliation, returns and check photos — on every render.

And these are the three pages carrying `<AutoRefresh seconds={8}>`. So it was not one page load. It
was the entire archive, every eight seconds, for every open tab, to draw a collapsed bar that says
how many there are.

### What a page load carries now

The newest **25**, plus a `count()` so the bar can say *"25 of 62"* instead of pretending 25 is all
of them. Measured on a 62-row archive: **73,771 bytes of finished purchase requests per render
became 30,305** — but the size of the saving is not the point. The old read grew with the business
for ever; this one does not grow at all.

| /requisitions, per render | before | after |
| --- | --- | --- |
| `PurchaseRequest` rows | 85 | 49 |
| rendered text in the box | 81,070 chars | 32,755 |

### "Show all" is a link, not a fetch

`?completed=all` re-renders the same server component with the limit lifted. That is not laziness:
these rows are built with the viewer's roles, the names behind each step, the voucher numbers and
the supplier terms folded in, and a second builder inside a "load more" action would be a second
copy of that context to keep in step — the exact shape of the permission bug in CLAUDE.md. There is
one builder. The page already refreshes on a timer, so an expanded archive refreshes with it.

It loads the REST, not the next 25, because each box sits under a search box that filters what the
page loaded. A half-loaded list behind a search box answers *"no matches"* when it means *"not here
yet"* — so when anything is unloaded, the empty state says **"among the ones loaded"** and the
control is right there.

### Two things that must not fall off the end

- **A completed row that isn't really finished.** A COMPLETED purchase request still carrying an
  unresolved supplier return stays in the tabs with its buttons live. Those are fetched in full,
  whatever the page limit, by the only condition SQL can test — *it has returns* — and the
  unresolved ones are unioned back in. Which also makes the box's total exact: COMPLETED, less the
  ones still in the tabs.
- **A notification that deep-links to an old row.** `?req=` / `?id=` counts as "show all", so a
  notification never lands on an empty box. Verified against the oldest row in a 62-row archive:
  the box opens, the card is there.

### Verified

Four pages across seven roles, before and after on the same 62-row archive: the ONLY difference
anywhere is the bar — `COMPLETED DEPARTMENT POS (62)` → `(25 OF 62)`. With `?completed=all` the box
is byte-identical to what it was. Role-harness grid unchanged. On an install with fewer than 25
completed rows, nothing changes at all: the count reads the same and the control does not render.

## 2026-09-13 · `include` was fetching whole orders to print a quote number

Five reads, on four screens, that asked Prisma for a RELATION and got every column of it. The
column that matters is the one three pull requests have just been spent keeping off the wire:
`classification` rides along on any whole-row load of a `Quotation`, and nothing here opens it.

| projection | bytes per row |
| --- | --- |
| whole `Quotation` row | **12,027** |
| what the quotations list shows | **169** |
| what a purchase request needs of its order (number + date) | **66** |
| whole `Customer` row | 134 |
| the company name | 34 |
| whole `Inquiry` row | 228 |
| the `customerId` | 39 |

### What changed

- **My Dashboard**, twice — every open purchase request was loading its linked order whole, plus
  the entire `Inquiry` and the entire `Customer`, to show a quote number and a company.
- **My Dashboard**, the quotations-awaiting-approval task — a hundred rows, whole, for six fields.
  `classification` stays here: these are drafts, so the slimmed map (which covers confirmed orders)
  does not reach them, and `payableTotal` reads the mark-up and VAT-exempt total out of it.
- **The quotations list** — fifty whole quotations a page, each with a whole `Customer` and the
  preparer's whole `User` row, mapped immediately onto ten fields. 601 kB a page became 8.5 kB.
- **The Purchasing workspace** — whole orders, whole customers, and every column of every line item
  including `unitPrice` and `lineTotal`, which that screen has no business showing. It reads three
  item fields.
- **The inquiries list** — the customer and the creator, whole, for a company and a name.

### Measured, same rows, same data

Running both projections against the same fixture: the quotations list's read costs **77 shared
buffers before and 6 after** for its 21 rows — the difference is Postgres no longer going to TOAST
for a column nobody reads. The same measurement through the page put it at 42 → 10.

### Verified

Six pages across seven roles, captured before and after on the same seed: **identical**, down to the
same 130,750 bytes. The role-harness grid is unchanged. The only difference is the familiar
tie-order reshuffle of orders sharing a `createdAt`, which moves between seeds and not between code
versions.

### Left alone

`follow-ups` loads whole customers too, but it genuinely shows the company, contact name, email and
phone — narrowing it would save the quotation columns only, on a page nobody sits on. Not worth the
diff.

## 2026-09-13 · The departmental P&L stops reading every quotation, and every line item, to book one month

The eighth and last reader of the whole `classification` column — and the one I had written off as
needing a different approach, on the grounds that its gate isn't `isSaleConfirmed`.

**It is.** Both reports gate on `saleRecognitionDate`, and that function *begins* with
`isSaleConfirmed`, returning null when it fails. The gate was one level down, not absent. So the same
`sale.po` necessary condition the other seven use is safe here too: no PO, no recognition date,
nothing booked.

### The line items were the bigger half

`classification` was the reason to look, but the P&L reads something the other seven do not: every
line item of every quotation, with `specsSnapshot` — the full fan/duct selection per line. It was
loading all of them, for every draft and rejected quote in the database, to book the handful of
sales recognised inside a one-month window.

So the read is now three steps: the columns; the slimmed `classification` alongside them; then the
line items of **only the sales that actually landed in the window**. The third step is not a new
round trip — Prisma was already issuing it as a relation load, with an `IN` list of every quotation
id. It just has a shorter list now.

### Measured on September 2026, both reports together

| | before | after |
| --- | --- | --- |
| `QuotationItem` rows | 230 | 36 |
| `Quotation` rows carrying `classification` | 42 × 12,711 B | 38 × 429 B |
| on the wire (classification + lines) | ~624 kB | ~30 kB |

A narrow window is the normal case — the card opens on the current month — and the narrower the
window, the more of those 230 line-item rows were being read to be thrown away.

### Verified by diffing the reports themselves, not the screen

A harness-only route (never committed) calls `getDepartmentPnl` and `getPnlDetail` over
2000-01-01 → 2099-12-31 and returns both as JSON. Captured on the same seed before and after,
17 booked sales and 102 sale lines: **every figure identical** — department splits, output and input
VAT, mark-up income, client discounts, the per-line COGS and department shares, the pricing audit.

The only two differing bytes in 29,656 are `detail.expenses[0..1].del.id` — cuids the seed generates
fresh on each boot, in the expenses section, which this change does not touch.

### The invariant now has a name in the test suite

`pending-approvals.test.ts` pinned "if it is confirmed, it carries a PO" for seven readers. The P&L
never says `isSaleConfirmed`, so it gets its own assertion in the same file: *if the P&L can date it,
it carries a PO*. The day `saleRecognitionDate` learns to date a sale some other way, the filter
would start dropping revenue out of a financial report — and that is precisely the failure nothing
else would catch.

## 2026-09-13 · The other six readers of every confirmed order stop shipping the revision history

The subtraction in the entry below was applied to the approver alarm alone. The same `classification` column
is read whole by six more screens — My Dashboard, the Management Dashboard and its finance-monitor
twin, receivables, commissions and production status — every one of them scanning every confirmed
order, and every one of them opening only `sale` and `workflow`.

### One read of the column, shared, instead of one per card

The obvious move was to rewrite six `findMany`s as raw SQL, as the alarm's was. Three of them carry
`Decimal` money that Prisma maps, and four carry relation includes; putting all of that at risk for
a saving that lives in ONE column is a bad trade. So each reader keeps its Prisma query exactly as
it was, **minus `classification`**, and `lib/slim-classification` fetches the slimmed column
alongside it:

- it takes no arguments and applies the same `sale.po` filter every caller already uses, so it runs
  **in parallel** with the reader's own query instead of waiting on a list of ids;
- it is memoised per request, so My Dashboard — which draws four of these cards — pays once;
- `withSlimClassification` puts the column back on each row, so the loops below read exactly what
  they read before, including `payableTotal(q)`, which reaches into it for the VAT-exempt total.

### Measured on My Dashboard, per render

| | before | after |
| --- | --- | --- |
| statements carrying `classification` | 3 × 19 rows | 1 × 19 rows |
| `classification` per order | 12,711 B | 429 B |
| `classification` on the wire | ~724 kB | ~8 kB |
| Postgres shared buffers | 1,230 | 1,070 |

The extra statement was the risk — a fourth round trip to save bytes on three. It does not cost
what it saves: each reader's own query drops from 410 buffers to 220 once it stops detoasting the
column, so the total falls too.

### The blacklist is pinned by name now

`vatExemptTotal` and `pricing` are read off the ROW, by `payableTotal` and `netOfVat`, not through
`sale` or `workflow` — the easiest two keys to subtract by accident. Nothing would have failed
loudly: a VAT-exempt order would simply have been over-valued by 12%. `slim-classification.test.ts`
asserts every key the readers open is absent from the subtraction list, and pins the ₱10,107.14 that
distinguishes a kept `vatExemptTotal` from a dropped one.

### Verified by rendering the whole app twice

35 screens — five pages × seven roles — captured from the running app before and after, on the same
seed. **Every line identical**, including the ₱622,358.40 receivables figure the cash position and
the Management Dashboard have to agree on, and the harness's role grid byte-for-byte the same.

The only difference between the two sweeps is the order of orders sharing a `createdAt` — eight of
the fixture's nineteen share `2026-08-01 00:00:00`, and `orderBy: createdAt desc` leaves ties to
Postgres. It reshuffles between seeds, not between code versions: two sweeps of the same running
server came back identical. Worth remembering, because that instability is real and still there.

### Not done, and deliberately

The departmental P&L (`management/pnl-actions`) reads every quotation's `classification` whole, with
its line items, unfiltered. It is the eighth reader and the last one left, but it is a report rather
than a card on a page that re-renders on a timer — and it is the only one whose gate is not
`isSaleConfirmed`, so it needs its own look rather than this pattern applied on sight.

## 2026-09-13 · The approver alarm stops shipping every revision of every order

The top query by bytes for three rounds running: ~6,953 calls a day, 198 rows each. The filter and
the column list were already as tight as Prisma can express, so what was left was the payload —
and it turned out most of it was never read.

### `classification` is nine things in a trench coat

One JSONB column carries the sale, the workflow, and a pile of history. The alarm opens exactly
two of them: `sale`, to confirm the order, and `workflow`, to find the pending step.

The heaviest thing it does NOT open is **`revisions`** — every time a quotation is revised the
builder appends a full snapshot, including `fullLines`, which its own type calls *"full per-line
content (incl. specs) for an exact restore"*. An order revised three times carries three complete
copies of its line items, and the alarm was shipping all of them, seven thousand times a day, to
read a stage name. Alongside it: `saleDocReads`, `depositSlipReads`, `slipValidations`,
`workflowResets` and the revision-restore records.

**None of the seven confirmed-order readers mentions any of those keys.** Checked, one file at a
time, before touching anything.

Postgres can subtract them: `classification - ARRAY[...]` on a `jsonb` column removes keys and
leaves the rest untouched. That matters more than selecting a slice would — a key added to
`classification` tomorrow still arrives, so the loop cannot start missing something because nobody
updated a list.

### Measured on a fixture built to be representative

The harness's confirmed orders had **zero line items**, so the first measurement of this was
worthless — the seeded revision snapshots were empty shells and the "saving" was an artefact. The
same trap as the Materials feed with nothing in it. Six realistic lines per order and three
revisions each, and the payload is:

| per order | |
| --- | --- |
| full `classification` | **14 kB** |
| minus the nine unread keys | **429 bytes** |

**97% of what the alarm's heaviest column carried, it never looked at.**

### The first shape was worse, and only measuring showed it

The obvious version folded the customer and the line items into one query with a lateral
`json_agg` — one round trip where Prisma made four, and rows per poll fell 146 → 22. It also cost
**three times the Postgres IO**: 299 shared buffers against 223 for fetching the items separately.

So the items are fetched separately and grouped here. Fewer round trips is not worth tripling the
IO on the app's most-called query: the goal is bytes on the wire, and the wire does not care how
many statements produced them.

Two more shapes were measured and rejected on the numbers. Extracting the two keys the loop reads
(`classification->'sale'`, `->'workflow'`) costs **181** buffers against **147** for subtracting the
nine, and lands within eleven bytes of the same wire size — subtracting is both cheaper and safer.

### The honest trade

| | before | after |
| --- | --- | --- |
| wire bytes per order | 14 kB | **429 bytes** |
| rows per poll | 146 | 142 |
| Postgres buffers | ~155 | ~223 |

Buffer IO is up about 1.4×, because subtracting keys means detoasting the blob and rebuilding it
rather than streaming it as stored. That is the deal: **a 97% cut in the payload that dominates
egress, for ~1.4× the IO on that query.** Supabase bills egress, and we are 3.4× over the
allowance, so it is the right way round — but it is a trade, not a free win, and worth watching if
compute starts to feel it.

### Equivalence

The alarm's output was captured for all seven roles before and after: **the same fifteen entries**.

The order differed, which is worth recording because it was not a regression. Eight seeded orders
share a `createdAt`, and `ORDER BY createdAt DESC` alone lets Postgres return tied rows in any
order — so the alarm's list could reshuffle between polls. Prisma had exactly the same instability;
comparing two implementations is what made it visible. `id` now breaks the tie, and three
consecutive polls come back identical, order included.

545 tests pass; lint and build clean. No migration.

## 2026-09-13 · Asking who you are once per request instead of four times

Round five, on a clean window at last: the 11 September counters were reset, and the 12 September
egress bar came in at **27.4 GB against 11 September's 54.9 GB — halved.** (The 44.7 GB I reported
for 11 September was a partial day; the completed bar was 54.9.)

Halved is not solved: ~28 GB/day is ~840 GB a month against 250 GB included. This is the next
two-thirds of what remains.

### The cheapest large saving in the app

`getCurrentUser()` was not memoised, and it has **293 call sites**. Answering *"who is this?"* costs
**six queries**: `supabase.auth.getUser()` has GoTrue read `sessions`, `users`, `identities`,
`mfa_factors` and `mfa_amr_claims`, and then this reads our own `User` row. A layout, its page, its
components and any action they trigger each asked independently.

The counters agreed: **111,448 auth validations in 33 hours** — about 81,000 a day, ~7.8 GB of
buffer traffic, to answer a question whose answer cannot change inside one request.

`cache()` also went on the two whole-table reads still left after the storefront work —
`getProducts()` (1,041 rows a call) and `listStockItemsWithAvailability()` (1,046) — which the ERP
pages were each calling two to five times per render.

### Measured per request, before and after

| page | `getCurrentUser` | `Product` | `StockItem` |
| --- | --- | --- | --- |
| `/requisitions` | 4.0 → **1.0** | 2.6 → **1.0** | 3.6 → **1.0** |
| `/purchasing` | 3.8 → **1.0** | 2.6 → **1.0** | 4.8 → **2.0** |
| `/orders` | 3.8 → **1.0** | — | — |
| `/commissions` | 4.0 → **1.0** | — | — |
| `/my-dashboard` | 1.8 → **1.0** | — | 1.4 → **1.0** |

Every page now asks once. In production each of those saved calls is **six** queries, not one — the
harness short-circuits GoTrue for impersonation, so what it can measure is the call count, and the
auth multiplier rides on top.

On Requisitions the stock read drops 2.6 calls × 1,046 rows ≈ **2,700 rows per page view**, and the
product read 1.6 × 1,041 ≈ **1,700**.

### The capability grid, because this is the root of every permission check

`getCurrentUser` is what `isAdmin`, `canApprove` and every workflow-role check are built on, so
CLAUDE.md's rule applies: run the role harness before a PR that touches permissions. It was run on
both sides and the grids **diff to nothing** — not one cell moved, for any of the seven roles.

### The harness told me I had broken it, which is the point

The boot failed with *"auth.ts has moved — update the harness patch anchor."* The harness patches
`getCurrentUser` in its throwaway copy to impersonate by cookie, and anchors on the function's exact
text, which `cache()` changed. It refuses to run rather than skipping the patch — the right
choice, because a silently unapplied patch would leave every probe unauthenticated and print an
empty capability grid as though that were the truth.

The anchor now accepts **both** shapes. That is not only tidiness: stashing the change to measure a
baseline is exactly when the harness is needed, and a single-shape anchor breaks precisely then.

545 tests pass; lint and build clean. No migration.

## 2026-09-12 · The storefront asks the inventory for four rows, not a thousand

Asked whether to trade stock freshness for a page cache, the answer turned out to be **neither** —
and checking the two facts that decide it changed my own advice twice.

### The freshness objection was weaker than I said

`placeOrder` prices the cart and creates a `StoreOrder`. It never reserves or decrements stock —
"Order reserved" on the confirmation page is copy, not a `StockReservation`. So the badge is
**advisory already**: two shoppers can order the last unit seconds apart today, with a perfectly
live badge. Caching would change the size of that window, not introduce the failure.

### And `revalidate` was not the big lever I called it

ISR caches per PATH. A crawler walking fifty distinct product pages once gets fifty misses whatever
the interval; it only helps repeat views of the same URL. Against the broad crawl `sitemap.ts`
invites, it buys much less than I implied.

### The middle path I offered was aimed at the smaller half

From the owner's own `pg_stat_statements`, `listStockItemsWithAvailability` ran 140,315 times for
143,733,693 rows — **~1,024 rows per call** — and the listed catalogue is a few dozen items. So the
inventory read dominates a store page view, and "cache the catalogue, keep stock live" would have
left the expensive half untouched.

### What was actually wrong

`stockForCatalogueMany` read **every active stock row**, then `matchRows` picked out the few
belonging to listed products in JavaScript. But that match is `canon(sku) === canon(modelCode)`,
falling back to `canon(name)` — **equality on a canonical form**, which Postgres can do.

The read is now narrowed to the rows that can match, canonicalised identically in SQL (lowercase
FIRST, then strip everything outside `[a-z0-9]`). The JS matcher still runs, still decides, and its
preference for a code match over a name match is untouched. Nothing is cached and nothing goes
stale.

### The invariant, and why it is worth a test

The narrowed set must be a **superset** of everything `matchRows` could have chosen. A row that
would have matched but is not fetched makes the product look *untracked* — and untracked is
deliberately treated as **sellable**. The failure mode is a sold-out item offered for sale, with
nothing thrown and nothing logged.

So `stockMatchKeys` is exported and asserted: every row `matchRows` accepts has a canonical sku or
name among the keys; blank codes contribute no key (an empty `sku` column must not match every
product without a model code); keys are deduplicated; and the code-over-name preference is pinned so
the narrowing cannot be blamed later for behaviour that predates it.

### Measured on a deliberately awkward fixture

Eight active stock rows against 24 listed products, matching only after canonicalisation — a
space-separated sku (`SKU STORE 1`), a slash-separated one (`sku/store/2`) at **zero** quantity, a
name-only match, the same code in two locations, and one unrelated row:

| | rows the SQL fetched | `/store` stock rows per request | availability shown |
| --- | --- | --- | --- |
| before | all 8 active | **11.2** | In · Out · In · In |
| after | **the 4 that can match** | **4.0** | **identical** |

`store-fan-2` reading *Out of stock* is the discriminating case: it only matches through
`sku/store/2`, so the canonical comparison is doing real work. `store-fan-1` matches two locations
and still sums to 10, because the predicate fetches both.

### Two measurements thrown away first

The stock fixture was wiped by the harness reseed, so the first run compared nothing — every product
read "In stock" because all of them were untracked. And scraping the rendered page for an
availability figure returned `available: null` from the *related products* list rather than the
product itself. Neither was reported; the fixture was re-seeded after boot and the figures above
come from `pg_stat_statements` and the page's own Availability field.

`force-dynamic` is deliberately still untouched.

545 tests pass; lint and build clean. No migration.

## 2026-09-12 · The storefront stops reading the whole catalogue four times to draw one page

The two store fixes that needed no decision. The third — swapping `force-dynamic` for a short
`revalidate` — is untouched: it trades stock-level freshness and wants the owner's number.

### What was happening

`store/layout.tsx` wraps every `/store/**` route and called `listStoreProducts()` — every listed
catalogue item with its `storePhotos` JSON and a `priceList` join, **plus** `stockForCatalogueMany`,
which reads the whole active `StockItem` table and a `StockReservation` groupBy. Nothing in the
store path was memoised, so each route paid for it again: the page for its grid, `generateMetadata`
before that, and `storeProductBySlug`'s no-explicit-slug fallback on top.

It is a public, uncached (`force-dynamic`) site that `robots.ts` opens to every crawler and whose
sitemap lists every product page. So those repeats were being paid for traffic nobody here
generates.

### Two changes

**`cache()` on the three store reads** — `listStoreProducts`, `storeProductBySlug`, `getStoreTheme`.
Per-request memoisation, no behaviour change. The write paths were checked for the read-then-write
trap that `buildCommissionsFresh` exists for in #518: the storefront's only writer is
`setStoreTheme`, which never reads the theme back, so there is nothing to strand.

**`storeNavCategories()`** — the layout needs a label, a slug and a count. Those come from `family`
and `storeCategory`, two plain columns. It no longer touches `priceList`, `storePhotos` or the
inventory at all.

### Measured, 10 requests per page, on a 24-product shop

Rows leaving Postgres per request:

| page | catalogue | prices | stock |
| --- | --- | --- | --- |
| `/store` | 48 → 48 | 48 → **24** | 8.1 → **3.0** |
| `/store/c/<cat>` | 72 → **48** | 72 → **24** | 11.1 → **3.0** |
| `/store/p/<slug>` | 50 → **49** | 50 → **25** | 18.3 → **6.0** |
| `/store/cart` | 24 → 24 | 24 → **0** | 5.7 → **0** |

The **prices** column is the clearest reading: it halves or thirds because the expensive catalogue
read now happens **once** per request instead of two or three times.

Catalogue rows look unchanged on `/store` and `/cart`, and that is the measurement being honest
rather than flattering: the layout still reads 24 rows — but two narrow columns now instead of
twelve wide ones and a JSON blob. **20 kB → 402 bytes**, measured on the same 24 products. On the
cart and checkout, which have no product grid at all, the full read and the entire inventory read
are simply gone.

### An equivalence test, because the nav is now built a second way

`storeNavCategories` must produce exactly what `storeCategories(await listStoreProducts())`
produced. The grouping is extracted as a pure `navCategoriesFrom` and asserted against the original
over the same fixture — including that a whitespace-only `storeCategory` falls back to the family
label rather than creating a blank-slugged category, and that a trimmed override folds together
with an untrimmed one.

### A measurement thrown away

The first attempt counted log lines per request and produced nonsense — `/store` appearing to get
*worse*, and one row showing 4,761 statements. Dev-mode compilation, streamed work landing after
the response, and two different harness boots swamped the signal. Counting `pg_stat_statements`
rows across ten identical requests, resetting between pages, is what produced the table above; the
first numbers were not reported.

540 tests pass; lint and build clean. No migration.

## 2026-09-12 · Three moments for a commission: prepared, payable, released

The tick box and "Mark paid" sat in the same cell disagreeing — the tick waited for the release
day, the button did not. Put to the owner, both halves came back changed:

> *"Enable Mark Paid at least 5 days before the release date."*
> *"Ticks open as soon as a commission is approved — proceed with this."*

Which is not one rule but **three**, deliberately kept apart:

| | opens | predicate |
| --- | --- | --- |
| **prepare a voucher** | the moment it is approved | `isVoucherable` |
| **hand over the money** | 5 days before release | `canMarkPaid` |
| **counts as released** | the release day itself | `isPayable` |

They nest — `isPayable ⊂ canMarkPaid ⊂ isVoucherable` — and a test asserts that ordering across four
dates rather than trusting three separate definitions to stay consistent.

### Opening the ticks meant opening the voucher, or the answer was a no-op

The voucher's universe was `isPayable`. Leaving it there while the ticks opened on approval would
have offered rows the voucher then silently dropped, and a tick that does nothing is worse than a
tick that is not there. So the voucher now draws on every approved, unpaid commission.

Two consequences, both handled rather than discovered later:

- **The "Ready for payout" panel now sends its own keys.** Its link used to carry no selection and
  mean "everything payable"; against a wider universe that would quietly have totalled money the
  panel does not show.
- **A voucher that contains money not yet due says so on its face** — *"Prepared in advance — 4 of 4
  commissions on this voucher are not released until Sep 15, 2026"* — and the selection bar says it
  before you print. Preparing ahead is allowed; being unaware of it is not.

The five-day window is enforced in the **server action**, not only on the button. The button is a
hint; without the server check, rule 4 would hold exactly as long as nobody called the action
directly.

### Measured on today's date

| | before today's change | after |
| --- | --- | --- |
| tick boxes | 9, **all disabled** | **23, all enabled** |
| "Mark paid" offered | 14 | 14 |
| rows showing *"Pay from …"* | — | 5 (`Oct 10, 2026`, `Sep 25, 2026`) |

Sep-15 releases are payable today because 15 − 5 = 10 September; Oct-15 releases are not, and say
`Pay from Oct 10, 2026`. Three consecutive payments recorded three different rows, 4 → 5 → 6 → 7.

### A false alarm worth recording, because it cost an hour

Mid-verification, "Mark paid" appeared to stop writing: eleven paid rows before, eleven after,
three times running, with no error on screen and a `200` from the action. It looked like a
regression in the five-day guard.

It was not, and the tell was in the data rather than the code: the written row said
`salespersonName: "Willy Ho"` on an **override**, while the Sales Head was Elena Cruz. The override
payout lookup carries a deliberate guard —

```ts
const mine = rec && rec.salespersonId === d.salespersonId ? rec : undefined;
```

— so a new head never inherits the previous head's "paid" marks. My own fixture had left override
payout rows belonging to an earlier head; the guard correctly refused to credit them to Elena, and
the rows kept showing as unpaid. Clearing the stale rows made three clicks record three payments.

The attribution was settled by stashing the change and re-testing the baseline (9 → 10, working)
rather than by reading the diff again — which is the only reason it was not reported as a bug in
someone else's code.

536 tests pass; lint and build clean. No migration.

## 2026-09-12 · Tick the commissions that go on one cash voucher

The owner: *"If sales personnel or sales head were able to meet the qualifications to receive
commission, put a tick box in the row of mark paid so we can generate a single cash voucher. For
sales head put a check box in sales override to generate a single voucher either sales head meet
the qualifications or not."*

The voucher was already one-per-salesperson, but all-or-nothing: it totalled **everything** that
person was owed. A tick box in the row makes the set a choice.

### The whole risk is in one line

Ticks reach the voucher as keys in a URL, which makes this the only place a browser gets a say in
what the company pays out. The obvious implementation — build the voucher's lines from the keys —
would let anyone who can edit a URL pay themselves any sum, and it would pass a happy-path test.

So `voucherDeals(payable, keys)` is a **filter over what the server already computed**, never a
list of lines:

```ts
if (wanted.size === 0) return payable;          // no ticks = everything, as before
return payable.filter((d) => wanted.has(dealKey(d)));
```

A key naming a commission that is unapproved, already paid, not yet released, or owed to someone
else matches nothing, and no key can carry an amount. Seven tests pin it, including that appending
a bogus key changes neither the lines nor the total. Six of the seven fail against a mutant that
ignores the selection.

**Verified in a browser too**: appending `,order-GHOST-base` to a real voucher URL left it at one
line and ₱26,785.71, unchanged.

### The override needed no special case, and that IS the answer

An override row exists because somebody **else's** month cleared ₱1,000,000, so it never depended on
the Sales Head's own target. Ticking one therefore works "either sales head meet the qualifications
or not" because nothing in that path ever asked.

Proved rather than asserted. The harness had no Sales Head at all, so the fixture was built: Elena
Cruz as `sales_head` with **no sales of her own** — she qualifies for nothing — and the two real
salespeople as `override_source`. Her 10 override rows ticked, produced **one** voucher of
**₱11,846.44** with ten `override on …` lines.

### What the owner will see today, and why it is not a bug

`SALES_START_YMD` is 2026-08-01, so the earliest release rule 4 permits is **15 September**. On 12
September nothing in the company is payable yet, and the harness agrees: **9 tick boxes, 0 enabled,
9 disabled**, each with the date it opens —

> *Releases Oct 15, 2026 — not on a voucher until then*

A row with no box at all would be indistinguishable from a broken feature on the very card the
owner screenshotted, which is why the disabled state exists and says when it opens.

### An inconsistency this surfaced

**"Mark paid" is still offered on all 9 of those rows.** It gates on `approved`; the tick box gates
on *released*. #517 date-gated `isPayable` but left the button alone, so the same cell now offers
"not until 15 Oct" beside "pay it now". The tick box follows the voucher, which is the conservative
half — but the two should agree, and which way is the owner's call, not mine.

530 tests pass; lint and build clean. No migration.

## 2026-09-11 · The quotation builder asks before it fetches

The last page in the app still refreshing on a plain timer. I had set it aside as needing its own
look, because it is an editing surface rather than a list — and the look turned up two things worth
recording.

### What a builder render actually costs

**133 queries.** The quotation and its lines, the templates, and **every active catalogue item**
with its `specs` JSON and a price lookup each. On the bare 8-second default that ran 450 times an
hour per open tab — and the harness has an empty `CatalogueItem` table, so production pays more
than 133.

### The comment that said this page must not be refreshed

The autosave carries a deliberate `{ revalidate: false }` and explains itself:

> *Auto-save skips revalidation so the route the user is editing isn't refreshed mid-edit (which
> would re-run mount effects and reset fields like the header units).*

Someone hit a real bug there. But the page also carried a bare `<AutoRefresh />` refreshing that
same route every eight seconds regardless — so either the protection was incomplete and editors
were silently losing fields, or the hazard does not apply to this path.

**It does not, and that was checked rather than argued.** `router.refresh()` re-renders server
components without remounting, so the builder's `useState` — including the lazily-initialised
`units` the comment names — is untouched. A value typed into a field was verified in a browser to
survive four consecutive refreshes. No live bug; the `revalidate: false` remains correct for the
action path, which is a different thing.

### The measurement corrected the reasoning

I expected `watch` to save nothing while someone types, on the grounds that the autosave writes the
quotation and moves the token. That is wrong, and the browser said so:

| 26 seconds of… | change polls | page rebuilds |
| --- | --- | --- |
| **reading** | 4 | **0** |
| **editing** | 3 | **1** |
| *(plain timer, either case)* | — | *4* |

The autosave fires four seconds after the **last** edit, so a burst of typing is one write, one
token move, one refresh — not one per tick. The comment in the code was rewritten to say what was
measured rather than what I predicted.

The edit survived the refresh in this run too.

It watches the existing `orders` scope rather than a new one: the builder is built from templates,
catalogue and settings that only an admin changes, plus the one table that actually moves under it.

523 tests pass; lint and build clean. No migration.

## 2026-09-11 · The order page asks before it fetches, and stops pulling supplier prices it never shows

The two frozen-file items from the round-four survey, done with the owner's approval for these
specific changes. Both are data-fetching only: no step, gate, actor or stage progression moves.

### The fastest refresh in the app was the only one not asking first

`orders/[id]` carried a bare `<AutoRefresh />` — the 8-second default, with no `watch`. Every eight
seconds, per open tab, it rebuilt the entire order: the workflow and its stamps, the department job
orders, the MRFs and their stock availability, the Phase 4 purchasing chain and the commission.
450 rebuilds an hour, of which perhaps a handful returned anything different.

It now watches a new `order-detail` scope. **Four tables**, because an order page is not built from
one: almost everything lives in `Quotation.classification`, but the Phase 4 chain is
`PurchaseRequest` rows and the MRF panels show live availability, which moves on `StockAction` and
on a direct `StockItem` edit. Leaving any out would freeze one panel of a page whose whole purpose
is showing several departments what the others just did.

### The order page was pulling every supplier's price to spell a product's name

`getProducts()` returns each product's `suppliers` JSON — every supplier, price and lead time — and
line 150 mapped it down to `{id, sku, name, unit}` on the very next line. The page names products;
it never prices them. `getProductOptions()` selects those four columns and nothing else.

**The saving is on the Postgres → app hop, not the browser payload.** The rendered page carries
**zero** `supplierId` either way — it was already narrowed before being sent to the client. What
was being paid for was the column leaving the database, which is the Shared Pooler egress Supabase
bills at 99.1%. The page did not shrink, and should not have.

### Proved before and after, on the same data

Sixteen renders — four orders (including a delivered one and a live production one) × four roles
(Admin, Warehouse, Purchaser, Engineer):

| | result |
| --- | --- |
| visible text, all 16 | **identical** once seeded timestamps are normalised |
| `productOptions` in the RSC payload | **identical** — 14 name+unit pairs, matching all 14 active products |

The first pass reported four pages differing; the differences were `7:38 PM` against `7:35 PM` on a
fixture the harness re-seeds at each boot — two harness boots, not two behaviours.

**And the watch does not cost anyone their update.** With the page open and nothing happening:

| | change polls | page rebuilds |
| --- | --- | --- |
| idle, 30s | 3 | **0** |
| after a write to the order | 3 | **1**, within one poll |

Every order-workflow write goes through `prisma.quotation.update`, so `@updatedAt` moves on all of
them; the one `$executeRaw` in the codebase is an advisory lock, not a write. A second viewer still
sees a colleague's action within eight seconds — the difference is that they no longer pay for the
other 449 rebuilds an hour.

523 tests pass; lint and build clean. No migration.

## 2026-09-11 · The Management Dashboard asks before it fetches, and reminders stop polling an invisible tab

Two of the three remaining non-frozen items from the round-four survey. Both remove queries rather
than making them cheaper, and neither needs a migration.

### The Management Dashboard was the last list page on a plain timer

`<AutoRefresh seconds={60} />`, no `watch` — so 60 full renders an hour per open tab, each one
rebuilding the P&L, the receivables, the vouchers, the stock alerts and the commissions whether or
not a single row had moved. It is the widest read in the app, and it was the only list page still
paying for every tick.

It now watches a new `management` scope. The 60-second interval stays: with `watch` the tick is a
**93-byte** question and the rebuild happens only when the answer changes.

The scope is six counters, and one of them is new. `stockItems` is watched **directly** rather
than through `stockActions`, because not every change writes a movement: an admin editing an
item's reorder level, name or unit on the Inventory page writes only the StockItem, and the
low-stock card is built from exactly those fields. Watching the movements alone would have left
that card stale until something unrelated happened to move.

`User` is deliberately left out — the page reads it only for names beside figures, and a renamed
member of staff showing their old name until the next order moves is not a stale dashboard.

### The index I proposed was aimed at the wrong thing

The survey found two `Schedule` queries with **493,155 calls returning zero rows**, and the
obvious reading was a missing index. It was not. `CalendarReminders` polls every 60 seconds and —
unlike `AutoRefresh`, and unlike the approver alarm after #511 — **never paused while the tab was
hidden**. Two tabs left open were asking twice a minute around the clock, for ever.

An index would have made a pointless question cheaper to answer. The poll now stops while the tab
is hidden, and checks **immediately** on return, so a reminder that fell due while you were away is
on screen when you get back rather than up to a minute later.

It pauses rather than slows, which is the opposite of what #511 did to the approver alarm — and
for the reason that decided that one. The alarm is a siren whose whole job is to reach someone
looking at a different tab, so it may only slow down. This is a stack of cards in the corner of
*this* page: while the tab is hidden there is nothing for it to draw on.

### Measured in a browser, not reasoned about

**Management, idle for 130 seconds with the page open:**

| | per two 60s ticks |
| --- | --- |
| `/api/changes` polls | 2 |
| change-token aggregates | 12 (6 per poll) |
| **full page rebuilds** | **0** |

The token was also checked directly: identical on two consecutive reads with nothing happening,
and moving in exactly the `stockItems` position — and nowhere else — after a direct
`update "StockItem" set "updatedAt" = now()`. An unknown scope still answers `"?"`, so a page
asking for one this deployment has not got falls back to the timer instead of being handed
someone else's token.

**Reminders:**

| phase | polls |
| --- | --- |
| visible, 130s | 3 (load + 2 ticks) |
| **hidden, 130s** | **0** |
| on return | 1, within 3s |

The first attempt at that test used Playwright's `bringToFront()` and reported "2 polls while
hidden" — headless Chromium keeps every page `visible`, so the branch was never exercised. Driving
`document.hidden` directly is what actually tests the code.

### Not done, and why

`getProductOptions()` — a narrow `{id, sku, name, unit}` read to replace `getProducts()` where the
supplier JSON is fetched and discarded — is **not** in this change. Its two real beneficiaries are
`orders/[id]/page.tsx:150`, which is a frozen file, and the MRF print sheet, which is Materials
territory. Shipping a helper whose only safe caller is none at all is worse than not shipping it;
it waits for the owner's word on the frozen file.

523 tests pass; lint and build clean. No migration.

## 2026-09-11 · My Dashboard stops reading every quotation six times to draw one page

Round four of the egress work. Supabase egress on 11 September — the first day after the earlier
fixes — was **44.74 GB**, against 250 GB included for the month. The earlier merges were real, but
they took the top off a much larger number.

### Two thirds of the ranking was a graveyard

`pg_stat_statements` had not been reset since **19 June**, so its 84-day totals were mostly
*pre-fix* traffic. The top of the list proved it:

| # | pct | what it actually is | status |
| --- | --- | --- | --- |
| 1 | 24.9% (11 TB) | `/orders` as it stood before #495 | **dead since 4 Sep** |
| 4 | 3.4% (1,475 GB) | `pending-approvals.ts` + `my-dashboard.ts`, before #508 | **dead since 10 Sep** |
| 5 | 2.6% (1,133 GB) | `production-status.ts` | **live** |

Rows 1 and 4 were identified by diffing `71a3fec^` and `75a8a78^` — both are
`include: {...}, orderBy: { createdAt: "desc" }` with no `where`, which Prisma emits as
`WHERE 1=1`. Row 4 was two byte-identical call sites sharing one fingerprint, the same collision
as last round. **28.3% of the ranking was traffic that no longer exists**, which is exactly what
a stale `stats_reset` buys you.

### What was actually live, measured instead of inferred

The app was run against a Postgres with `log_min_duration_statement = 0` and the SQL read back.
One render of My Dashboard issued **six unfiltered whole-table `Quotation` scans**:

- **4× `buildCommissions`** — the approvals feed, the payout tile, the finance-monitor cards and
  the page itself each call it, and nothing memoises it. Four identical reads of every quotation,
  `classification` and all, to draw one page.
- **2× `getProductionStatus`** — unfiltered, for the handful of orders still on the shop floor.

### The fix, and the trap inside it

Both now carry the same **necessary-condition** filter the other five confirmed-order queries
use: `isSaleConfirmed` returns false without a PO, so `classification -> sale -> po` cannot drop a
row the loop would have kept. The real gate still runs, untouched, on everything returned.

`buildCommissions` is memoised with `cache()`, keyed on the **salesperson id, never on `opts`** —
`cache()` compares arguments by identity, so four callers passing four `{}` literals would miss
every time, which is the bug being fixed.

The trap: **a server action and the re-render `revalidatePath` triggers are one request**, so they
share one cache scope. `payDealCommission` reads the view, marks a commission paid, then
re-renders `/commissions` — and would have been handed its own pre-write answer. The row would
still say *unpaid* until someone refreshed by hand, and the button would look broken. So write
paths call `buildCommissionsFresh`, which never populates the memo; the render after them finds it
empty and reads fresh. **A test asserts this against the source**, because nothing else would
catch it — not the compiler, not the build, only the screen, occasionally. It was confirmed to
fail on a deliberate regression before being kept.

### Proved on the harness

| | unfiltered whole-table scans | `buildCommissions` reads |
| --- | --- | --- |
| **before** | **6** | **4** |
| **after** | **0** | **2** |

`getProductionStatus` is still read once per dashboard — the memo dedupes it across the two
dashboards, not within one — but it is filtered now.

Equivalence was checked by reverting and re-rendering on the same data: `/commissions`,
`/my-dashboard`, `/dashboard` and `/management` produce **identical money figures in identical
order** (210, 86, 21 and 68 of them), and the production card's rows match exactly.

### One claim withdrawn before it was acted on

An earlier reading had `/management` firing **64 `Product` and 100 `StockItem` queries per
render**. It was wrong: Next.js streams, so work lands after the response and the line-number
buckets swept the tail into the last page measured. An **isolated** `/management` render is 328
statements with **zero** of either. There is no such N+1.

523 tests pass; lint and build clean. No migration.

## 2026-09-11 · A commission is payable only once its release day arrives

The owner, on a ₱9,586.15 voucher offered on 11 September: *"Desiree Enigo 9586.15 Cash Voucher commission is
August+September commission. August sales commission should be released on September, September sales should be
released on October. Check all sales and rectify."*

### The rule was already right; the payout list ignored it

`releaseDateFor` has always computed rule 4 correctly — a deal's own next 15th/30th, floored at the 15th of the
month after its sales month. An August sale releases 15 September; a September sale releases 15 October. The
page even printed those dates, row by row.

What it did not do was **use** them:

```ts
export const isPayable = (d) => d.approved && !d.paid;
```

Approved and unpaid, and nothing about today. So a commission joined *Ready for payout* the instant it was
earned, months before it was due, and one voucher swept up August and September together — under a heading that
said *"from Sep 15"*, over rows the same page had dated *"Release Oct 15"*.

`isPayable(d, todayYMD)` now adds the one missing clause. **`todayYMD` is required, not defaulted**: a default
would let a caller forget and go on paying early with nothing to notice, which is precisely the failure being
fixed. The compiler found all eight call sites.

### Two things deliberately NOT date-gated

- **`nextPayoutYMD`** answers *"when is the next release"*, so it still reports a date that has not arrived.
  Gating it would blank the field exactly when it has something to say.
- **`earned` / `unpaid`** are unchanged. The money is earned; it is the *release* that waits.

### The money had to stay visible

Enforcing the date alone would have made ₱84,471.41 vanish from the page with no explanation, which is its own
kind of wrong. A **Pending release** tile now carries it, with the date it unlocks — and `isPending` is written
as the exact complement of `isPayable`, with a test asserting the two partition every approved, unpaid deal.

### Proved by reverting it, on the harness's own data

| | Payable now | Pending release |
| --- | --- | --- |
| **before** | **₱84,471.41** · 9 approved, unpaid | *(no such tile)* |
| **after** | **₱0.00** · 0 released on or before today | **₱84,471.41** · 9 earned · next 2026-09-15 |

Today is 11 September, and the next release is the 15th — so *"payable now"* is correctly nothing at all. Four
days from now August's share moves across on its own.

Seven new tests walk the owner's scenario by date: on 11 Sep neither is ready; on 15 Sep August is ready and
September is **not**; on 15 Oct September joins it. 521 pass; lint and build clean. No migration.
## 2026-09-11 · Settled cash vouchers get their own completed table

The owner: *"Settled Cash Voucher should have a completed Cash Voucher Table same as Purchasing Tab Completed
Department POs."*

Two pages already do exactly this — Purchasing collapses finished department POs, Requisitions collapses
finished requisitions — and both say the same thing in their comments: a completed row **leaves the tabs
entirely** for the box at the foot. Cash Requests now does the third.

### SETTLED becomes its own bucket

Rather than filter settled rows out at the point of render, `cashBucket("SETTLED")` now returns `"completed"`.
That keeps one answer to "where does this row live", and it makes the tabs honest: **Budgeted is now exactly
what is still in flight** — `CASH_RELEASED · DISBURSED · RECEIVED · LIQUIDATED` — rather than a number that grows
for ever as vouchers finish.

It also tidies yesterday's loose end. The cancel and reject rules are phrased in tabs, and SETTLED sat in
Budgeted while being the one Budgeted status neither rule allowed. Now the Payment Approver's cancel window IS
the Budgeted tab, exactly, and a test asserts that equality rather than repeating the list.

### Teal, and deliberately so

The box is **teal**. Its two twins are indigo on Purchasing and green on Requisitions, and the existing comment
explains why they differ: collapsed, all three are a single bar of near-identical text with a near-identical
count, on pages that look alike — the colour is what tells you which box, and which page, you are on. That is
now a rule of three, noted in all of them.

It obeys the same search box as the tabs above it, and opens itself when a notification deep-links to a settled
voucher — otherwise the link would land on a row hidden inside a collapsed box.

### On the running app

| | |
| --- | --- |
| tab counts | `Pending 0 · Approved 1 · Budgeted 1 · Rejected 0 · Cancelled 0 · All 2` — the settled one has left |
| the box | **COMPLETED CASH VOUCHERS (1)**, collapsed by default |
| settled voucher in the Budgeted list | no |
| settled voucher inside the box | yes, with its Settled badge and Print voucher |

Every other harness probe is identical to the run before this change.

Nine tests now cover the buckets and the two permission grids. 514 pass; lint and build clean. No migration.
## 2026-09-11 · Cancelling a cash request in the Approved tab, and rejecting one in Budgeted

The owner, two instructions:

> *"In Cash Requests Approved Tab, add an option to cancel for accounting role.
> In cash requests Budgeted Tab, add an option to cancel and reject for admin/payment approver role."*

### The rules are phrased in tabs, so they are written in tabs

`cashBucket` moved out of the list component and into `lib/cash-request`, beside the two new rules. The owner's
instructions name the tabs; a rule that disagrees with the tab it names is a rule in the wrong place, and two
definitions of "Approved" would eventually drift apart.

| | Pending | **Approved** | **Budgeted** |
| --- | --- | --- | --- |
| admin | cancel | cancel | cancel · **reject** |
| the requestor | cancel | cancel (SUBMITTED only) | — |
| **Accounting** | — | **cancel** | — |
| **Payment Approver** | — | — | **cancel · reject** |

**Reject is not the existing chain step.** `reject` already sits at VOUCHER_READY and is the ordinary *"no,
don't pay this"*. The new one is the exception that comes after: the voucher was approved, the cash left the
drawer, and somebody with standing has to unwind it. That is why its reason is **required** rather than optional
— a reversal with no stated cause is the one thing an auditor cannot work with — and why it is appended to the
request's note rather than replacing it.

**Both stop at SETTLED.** `isCashCancellable` already excluded it and that exclusion is kept: a settled request
has been liquidated and reconciled, so withdrawing it would unpick a closed set of books rather than call off a
payment. Worth flagging, because SETTLED rows do sit in the Budgeted tab — if the owner wants them reversible
too, that is a different and larger decision, and the admin rollback already reopens one.

### Two false alarms, both mine, both from the measurement

This is the part worth keeping.

**The harness probe reported every cell false — against working code.** The cash-requests list is
client-rendered, so the buttons never reach the HTML a scraper sees. It now reads the server's own answer out of
the RSC payload, which needed two fixes of its own: the payload carries each request TWICE (the raw database row
first, which has no permissions on it), and it is escaped, sometimes twice. An unbounded search also answers with
the FOLLOWING request's flag, so it is bounded at the next `"number":`.

**Then the browser check reported the Payment Approver could cancel a SETTLED request.** It could not. The test
sliced a fixed 900 characters after the request number, and the admin's card carries extra controls that pad it
past the next card while Rey Gil's does not — so for him alone the window reached the following row's buttons.
Bounded at the next request, it agrees with the rule.

Twice in one change the measurement was wrong and the code was right. Both would have been "obvious" bugs to go
and fix.

### On the running app

Driven in a real browser, per role and per tab:

| | Approved · Cancel | Budgeted · Cancel | Budgeted · Reject | Settled |
| --- | --- | --- | --- | --- |
| **Admin Ana** | ✓ | ✓ | ✓ | — |
| **Rey Gil** (Payment Approver) | — | ✓ | ✓ | — |
| **Michelle Cotura** (Accounting) | ✓ | — | — | — |
| Allan Ramos (Purchaser) | cannot see the rows | | | |

The harness grid now agrees with the browser cell for cell, and every other probe is identical to the run before
this change. The table had **no cash-request fixtures at all** until now, so every one of these permissions was
untestable here.

Seven new tests assert the whole grid — every role against every status — plus the tab definitions themselves.
512 pass; lint and build clean. No migration.
## 2026-09-11 · The Cash position fields keep the caret

The owner: *"I have to type 1 character then left click alternately in Cash position editable fields."*

One line caused it. `Field` — the label-plus-input row for Cash in Bank, Cash on Hand and Expected Collections —
was **declared inside `CashPositionPanel`**, so every render produced a brand-new function and therefore a
brand-new component *type*. React compares types by identity: a new type is not an update, it is an unmount and
a remount. Typing a character sets state, state re-renders, the input is destroyed and rebuilt, and the caret
goes with it. Hence one character per click.

Nothing about the markup was wrong, which is exactly why it reads as a mystery rather than a bug. `Field` and
`Row` now live at module scope, where they cannot be redefined.

### Proved by putting it back

Same page, same data, typing with no click between characters:

| | what landed | caret held |
| --- | --- | --- |
| **before** | *nothing* — all three fields | no |
| **after** | `833945.42` · `1250.75` · `99000` | yes |

### …and the class is now a build failure

A defect invisible to typecheck, lint, tests and the build deserves better than being fixed once.
`react/no-unstable-nested-components` is on as an **error**, and it immediately found two more — `SortTh` and
`Stat` in the check register. Neither takes typing, so neither was reported, but both were being thrown away and
rebuilt on every render, and `SortTh` wraps a button whose focus a keyboard user would lose on every sort. Both
hoisted; the register still sorts, still flips on a second click, still keeps the caret in its search box.

A scan for the same shape across every `.tsx` found nothing else: the three other hits were a dynamically
imported `ExcelJS` and a `Stat` whose nearest `<Input>` was thirty lines away and outside it.

505 tests pass; lint and build clean. No migration.
## 2026-09-11 · The article decides the supplier; the remark is ignored

The owner, after I reported I could not reproduce it: *"in requisitions, the system should read the details of
Articles/Description only, remarks should not be included. If the details are articles/description+remarks,
supplier do not show. If articles/description only then the supplier shows."*

They were right and my previous fuzzing was too gentle. **The remark only breaks the match when the catalogue
holds a near-identical sibling and the remark happens to name it** — which a real parts list does constantly and
my test catalogue did not:

> `INDUCTION MOTOR 2 HP, 1PH, 4 POLE (replace the 1 HP unit)`

matched the **1 HP** product. The matcher's cross-model guard asks that every code in the product's name appear
in the line; "1" and "hp" both did — put there by the remark. Wrong product, therefore wrong supplier, or none
at all when the sibling's supplier differs. Yesterday's 296 combinations all passed because every remark I
invented was *about* the item rather than about another one.

### The rule, implemented as stated

`matchKey` now reads the **article**, not the whole line:

1. **An exact name, tried on every candidate** — a product genuinely called "MOTOR (3-PHASE)" keeps its own row.
   Peeling must never beat a real name.
2. **Fuzzy on the article alone**, remark removed. The owner's rule, and the answer nearly always.
3. **Fuzzy on the whole line**, last — only reachable when the article matched nothing, so it can still rescue
   odd historic data without ever overruling step 2.

It reuses `itemNameCandidates`, the peeling written for the SKU bug (#506) — the same defect, one lookup further
on. One definition of "the item without its remark" rather than two that can drift.

### …and the purchasing page stops asking a different question

`suppliersForItem` there ran its own exact-then-substring lookup — a **different algorithm** from the `matchKey`
the PO form uses, so a line could be offered a supplier in one place and not the other. It now calls the same
function. One answer to "who carries this line".

### Proved by reverting it

Not asserted — measured, on the same page with the same data, with the 1 HP deliberately given a supplier that
is NOT in the registry so a wrong match is visible rather than silent:

| | product matched | supplier box |
| --- | --- | --- |
| **before** | 1 HP — wrong | nothing offered, nothing filled |
| **after** | 2 HP — right | *Showing 1 supplier* · **HARNESS STEEL CORP** prefilled |

Giving the two motors the SAME supplier — the obvious fixture — would have passed either way and proved
nothing. That is worth remembering: a fixture where the bug is invisible is not a test.

Five new cases pin the rule, including the sibling clash and the bracketed product name that must not be peeled.
505 tests pass; lint and build clean. No migration.
## 2026-09-11 · The PO form says WHY it has no supplier to suggest

The owner: *"error in requisitions when requestor put a label in remarks, supplier cannot be detected in
purchasing."*

### I could not reproduce the remark breaking it

It looked like a re-run of the SKU bug (#506), where a remark glued onto the item name broke a lookup keyed on
that name. It is not, and the evidence is worth keeping so nobody spends the afternoon on it again:

- **On the running app**, two department requisitions for the same catalogued product — one with the remark
  *"(for the front office)"*, one without — behave **identically**: both narrow the list to one supplier and
  auto-fill it.
- **Both lookups were fuzzed** against 8 product names × ~20 remark shapes (numbers, sizes, dates, model codes
  that belong to a *different* product, `N/A`, `x2`): **296 combinations, zero wrong matches.** `matchKey`
  tokenises and guards on model codes, so trailing text in parentheses simply adds tokens it ignores.

### What was actually wrong: two silent states that look the same

Building the fixture is what found it. The supplier box comes up empty for two unrelated reasons, fixed in two
different places, and the form told you apart from neither:

| | what you saw | what was wrong |
| --- | --- | --- |
| No supplier saved on the product | the full list, **and no message at all** | nobody has said who sells it |
| Saved supplier not in the registry | *"Showing 0 suppliers that carry these products"* | the company was never registered |

The second is the sharper failure. My own first fixture hit it — I pointed a product at `GOLDEN PACIFIC INC`
while the registry only held `HARNESS STEEL CORP`, and the screen said *"Showing 0 suppliers"*, which is a
description of the symptom and not one word about the cause. I read it as the reported bug for a while. Anyone
would.

Both now say what to do, and the second **names the company** — the one fact that turns "detection is broken"
into "add GOLDEN PACIFIC INC to the supplier list":

> GOLDEN PACIFIC INC carries these products but isn't in the supplier list — add it under Admin › Suppliers, or
> type a company here.

> No supplier is saved for these items yet, so every supplier is listed. Set one on the Products page and it
> will be suggested here next time.

Nothing is role-gated: every role that reaches the PO form sees the same explanation, which is the owner's
*"reflect the rectification available to all roles using the requisitions and purchasing."*

### The harness could not have caught any of this

Its products carried **no suppliers at all**, so supplier detection was untestable — "0 suppliers" there meant
"the fixture is empty", and a real regression would have looked exactly the same. The seed now gives every
catalogued product a registered supplier, plus four requisitions covering the whole matrix: plain, with a
remark, uncatalogued, and saved-but-unregistered.

500 tests pass; lint and build clean. No migration.

**Still open:** if a specific item and remark really does fail, the exact text of both would settle it in
minutes — none of the shapes tried here does.
## 2026-09-11 · A check discrepancy can be answered, not just reported

The owner, on a check whose three figures all disagreed: *"add an option for admin/payment approver to approve
or edit the discrepancy."*

Until now the warning was a dead end. It said what disagreed — peso box ₱14,886.07, words ₱14,814.07, PO net
₱14,866.07 — offered **Re-read**, and if the photo read the same way twice there was nothing else to do. The
check sat flagged for ever, and the register went on quoting a figure somebody knew was wrong.

Two answers, both for an admin or the Payment Approver.

### Approve — it stops being a question, and says who answered

The owner's ruling on what approval should look like was explicit: the warning **becomes** *"approved by X"*,
everywhere — not that it disappears. So the words stay, the triangle turns into a tick, and the line reads:

> ✓ Nothing tallies: the peso box reads ₱14,886.07, the words read ₱14,814.07, and this PO's net is ₱14,866.07.
> **Approved by Admin Ana on Sep 11, 2026**

A disagreement about money that vanishes when somebody clicks a button is worse than one that nags. It shows the
same way on Check Monitoring, and on the downloaded register.

**An approval records WHICH issues it covered.** That is the part worth insisting on: signing off *"nothing
tallies"* today must not silently wave through a duplicate check number recorded on another PO next week. The
new issue shows amber beside the approved one. `CheckIssueApproval.keys` is what makes that work, and
`unapproveCheckDiscrepancy` withdraws one given in error.

### Edit — the three figures a read produces, in one form

Amount, check number and clearing date together, pre-filled with what the check currently says, because most
corrections change one of the three and retyping the other two is how a good figure gets broken. Only a CHANGED
field is written, so saving an untouched form stamps nothing.

Each correction keeps what the reading claimed (`was ₱14,814.07`), for the same reason the date's has always
done: correcting a misread is not pretending the AI never said it. `effectiveCheckAmount` / `effectiveCheckNo`
join `effectiveClearingYMD` as the single place anything quotes a check from — and a corrected check number
stays findable by **both** numbers, since somebody will search for what a message said yesterday.

The date goes through the existing `dateFix` rather than a second channel. Two competing corrected dates would
be a worse bug than the one being fixed. Check Monitoring's own **Fix date** control is untouched — it writes
the same field, and removing a working control the owner uses daily was not part of the ask.

### The bug that only the screen could show

With everything passing, the card still printed **₱14,814.07** under a register that already said ₱14,866.07 —
one check, two figures, the exact failure the accessors exist to prevent. The summary line was still reading
`read.amount` directly. Tests did not catch it and could not have: they assert the accessors, and this was a
caller that never used them.

### On the running app

| | sees warning | sees who approved | Approve | Edit figures |
| --- | --- | --- | --- | --- |
| **Admin Ana** | ✓ | ✓ | ✓ | ✓ |
| **Rey Gil** (Payment Approver) | ✓ | ✓ | ✓ | ✓ |
| **Michelle Cotura** (Accounting) | ✓ | ✓ | — | — |
| Allan Ramos (Purchaser) | ✓ | ✓ | — | — |

Accounting keeps the whole story and gets no buttons: they attach and read checks, but signing off a
disagreement about how much one is for is a decision about money.

Driven in a real browser end to end — approve, then correct ₱14,814.07 → ₱14,866.07 — and Check Monitoring
followed: corrected amount, *corrected by Admin Ana*, *discrepancy approved by Admin Ana*.

The harness probe reads the server's own answer out of the RSC payload rather than hunting for button labels.
This row lives behind the client-rendered **Budgeted** tab, so the buttons never reach the HTML a scraper sees —
probing their text would have printed a column of falses that look like a permission bug and are not, which is
the same trap that tab already sets elsewhere in the file.

14 new tests, 500 pass. No migration — it all lives in the check's existing JSON.
## 2026-09-10 · The approver alarm slows down while you are not looking

The owner: *"Slowdown 30s to 2 mins."*

The alarm is mounted in the app-wide layout, so it polls from every page for every signed-in user — and it never
stopped. A tab left open overnight went on asking twice a minute until morning, for sixteen hours in which
nobody could possibly hear it.

**It still does not pause.** That distinction is the whole design. `AutoRefresh` pauses while hidden because a
stale screen nobody is looking at costs nothing; this is a *siren*, and its entire purpose is to reach someone
who is looking at a different tab. Pausing it would silence it exactly when it is needed. Slowing it is the
compromise the owner chose: an approval that lands while you are away now rings within two minutes instead of
thirty seconds.

Coming back to the tab checks **immediately**, rather than serving out whatever is left of a two-minute sleep —
otherwise returning to the page could have felt slower than before.

That meant replacing the fixed `setInterval` with a self-scheduling timeout, since the gap now varies.

### Measured in a browser, because a cadence is not something to read off the source

Playwright overrides `document.hidden`, counts real requests to `/api/pending-approvals`, and watches the clock:

| | polls | expected |
| --- | --- | --- |
| 70s on screen | 3 | 2–3 (30s cadence, unchanged) |
| 150s hidden | 2 | 1–2 (120s cadence) |
| returning to the tab | 1 | 1, immediate |

The extra poll in the hidden window is the 30-second timer that was already scheduled when the tab went away;
every one after it is two minutes apart.

For a tab forgotten overnight that is 1,920 polls down to 480 — and since each is now 845 kB rather than 12 MB,
the two fixes compound: what was ~23 GB of overnight egress per abandoned tab is now about 0.4 GB.

486 tests pass; lint and build clean. No migration.
## 2026-09-10 · My Dashboard's half of the alarm query (owner-approved, frozen file)

The other half of the fingerprint. `my-dashboard.ts:213` was the **byte-identical** Prisma call the approver
alarm used, so the two shared one `pg_stat_statements` entry — 531 million rows over 584,734 calls — and fixing
the alarm alone left this half still running at the same 12 MB per render.

Same fix, third and fourth time: the `sale.po` **necessary condition** in SQL, and a `select` of exactly the
fields the loop reads (`items` narrowed to the three that `isStockOnlyOrder`, `isBoughtInOnlyOrder` and
`isDuctHardwareStockOnly` take; `total` / `discountPct` / `vatMode` for `payableTotal(q)` further down).

`src/lib/my-dashboard.ts` is frozen — **the Phase 3 Materials feed is built from this exact query** — so this
was done only after the owner approved it, and verified harder than the rest.

### Proved by swapping the query underneath a real dashboard

Not by reasoning about it. `git stash` puts the old query back, the whole payload is dumped for every user, the
new query goes back, and the two are diffed:

| | users | pending | materialsFeed |
| --- | --- | --- | --- |
| old (unfiltered) | 14 | 227 | 35 |
| new (narrowed) | 14 | 227 | 35 |
| | | **byte-identical** | |

The first run of this came back identical across **137,707 bytes** of dashboard JSON — but with
`materialsFeed: 0`, because the harness seed has no MRFs. An equivalence test that never exercises the frozen
path proves nothing about it, so five MRFs were seeded onto a confirmed order — one in each state
(`requested`, `issued`, `partial`, `completed`, `purchasing`) — and the diff re-run. **35 material notes, still
byte-identical.**

Separately: of the 21 quotations, 19 are confirmed orders the loop could keep, and the new query fetches
exactly 19. **Nothing reachable is dropped.**

The role harness came back identical to the pre-change run, and 486 tests, lint and build are clean. No
migration.
## 2026-09-10 · The Management Dashboard's twin, and a correction to what the alarm fix bought

Round three. It began with a mechanical sweep instead of my judgement, which is how it found both the next fix
and a mistake in the last report.

### 171 findMany calls, sorted by what they fail to narrow

A script reads each call's argument object — balancing braces, so a relation's `where` is not mistaken for the
call's own — and asks two questions: does it narrow the ROWS, and does it narrow the COLUMNS.

| | |
| --- | --- |
| every row **and** every column | **6** |
| every row, narrowed columns | 33 |
| a whole table in some way | 88 of 171 |

(The first version of the script flagged all 171, because collapsing nested braces ate the outer object too. A
sweep that indicts everything has found nothing.)

### The fix: `management/page.tsx` is a literal twin of `finance-monitor`

Same variable names, same comment, same `isSaleConfirmed` gate — and the same two unnarrowed reads: every
quotation's `classification`, and every active `StockItem` as a whole row for a list of names and quantities. It
gets the identical pair of narrowings, already proved twice.

Rendered on the running app for two roles: **200, tiles intact, Receivables ₱622,358.40** — the same figure the
finance-monitor equivalence check and the cash position PDF produce, computed independently by this page.

### The correction: rank 1 was never the alarm alone

`my-dashboard.ts:213` is not merely similar to the approver alarm's old query. It is the **byte-identical Prisma
call**:

```ts
prisma.quotation.findMany({
  include: { inquiry: { include: { customer: true } }, items: true },
  orderBy: { createdAt: "desc" },
})
```

Identical text means one `pg_stat_statements` fingerprint. So rank 1's 584,734 calls were the alarm **and** My
Dashboard summed, and attributing all of them — and all 78 GB/day — to the alarm was wrong.

The alarm is still almost certainly the larger share: it polls every 30 seconds from *every* page, while My
Dashboard re-renders only when someone is on it and its watch token moves. But the split is unknown, the
remainder is still being paid at the same 12 MB per render, and the 11 Sep bar will therefore measure the
alarm's share only, not the range I quoted.

`src/lib/my-dashboard.ts` is frozen — the Phase 3 Materials feed is built from this very query — so it waits for
the owner. The change would be the one already proved: the `sale.po` necessary condition, and `items` narrowed
to three fields. The loop at line 218 opens with `isSaleConfirmed`, exactly as the alarm's did.

### Still standing

`sales-summary.ts:94`, `sales-report.ts:70` and `inherited-workflow-scan.ts:85` read every quotation. Each needs
its own gate checked before the `sale.po` filter can be called safe there — it is only sound where
`isSaleConfirmed` is the gate, and I am not assuming that a fourth time.

486 tests pass; lint and build clean. No migration.
## 2026-09-10 · My Dashboard stops reading every quotation's workflow to add up money

Second round on the egress bill. The owner picked **#2 — `getProducts()`** off my list, and following it led
somewhere much more expensive.

### Ranking by rows was the wrong lens, and it cost me a target

My shortlist came from `pg_stat_statements` ordered by **rows shipped**. That put Product at #2 — 403 million
rows, 430,613 calls. But a row is not a unit of cost: a Quotation carries the entire order workflow as JSON and
weighs about 10 kB; a Product is a few hundred bytes. Re-reckoned in **bytes**, Product is worth perhaps
1–2 GB/day, and its real fix — caching the catalogue across requests — would have meant a new `unstable_cache`
pattern and an invalidation obligation at fourteen write sites, for about 1% of the bill. Bad trade.

The same re-reckoning pointed at rank 3, and rank 3 is `finance-monitor`.

### The same query, on the app's home page

`getFinanceMonitor()` runs on **My Dashboard**, which re-renders whenever any of the four tables it watches
moves — with seven people working, that is often. It was fetching **every quotation's `classification`**, the
whole order workflow, to find the couple of hundred that are confirmed orders:

```ts
prisma.quotation.findMany({          // no `where` at all
  select: { id, classification, total, discountPct, vatMode, quoteNumber, inquiry: {...} },
})
```

and, beside it, every active `StockItem` as a **whole row** to build a list of names and quantities.

`receivables.ts` — read by the Cash position under the check register and by the Management Dashboard — had the
same shape and the same missing `where`.

### The fix is the one already proved on the alarm

All three loops open with `isSaleConfirmed`, which returns false unless the sale carries a PO. So the same
**necessary condition** goes to Postgres — `classification -> sale -> po is not null` — and cannot drop a
quotation the loop would have kept. The gates themselves are untouched and still run on everything that comes
back. That filter was verified against real Postgres across all eight shapes a sale can take when the alarm was
fixed; this reuses it rather than inventing a second one.

Plus two honest `select`s: `StockItem` down to the five fields `lowStock` reads, and `getProducts` down to the
seven fields `ProductRow` has always returned — the three it dropped were being fetched and discarded by its own
mapping on every call.

### Nothing on a screen moved

Old query beside new, on real data:

```
 same  receivables outstanding                     old 622358.4 / new 622358.4
 same  every PO-bearing quotation still fetched    0 missing
 same  finance-monitor figures                     outstanding 622358.4 · billed 8722358.4
 same  getProducts output                          11 products
```

₱622,358.40 is the same Receivables figure that printed on the cash position two days ago. And the role harness
— every role, every screen — came back **byte-identical to the pre-change run**.

486 tests pass; lint and build clean. No migration.

### What it saves, measured — and where my estimate was wrong

I guessed 35 GB/day from row weights. Measured on production it is about **8 GB/day**. I was optimistic by
roughly four times, and the reason is worth writing down.

| per render | now | after |
| --- | --- | --- |
| finance monitor (quotations) | 3,250 kB | **1,097 kB** |
| low-stock rows | 341 kB | **74 kB** |
| **My Dashboard total** | **3,591 kB** | **1,171 kB** |

A 67% cut — but the row count falls from 1,200 to 191, which is 16%. **Bytes do not follow rows here, and they
fall the other way**: the 191 survivors are precisely the confirmed orders, and a confirmed order is the one
carrying a full order workflow in its `classification`. 16% of the rows, 34% of the bytes. Every quotation the
filter removes was a cheap one.

So: ~7.3 GB/day from the finance monitor, ~0.9 GB/day from the stock rows, and a smaller unmeasured amount from
receivables, whose query does not appear in the top 25 at all.

Twice now I have mis-ranked this work by reasoning from row counts — first putting Product second, then
over-valuing this fix fourfold. The lesson is the same both times: **measure the bytes, never infer them.**
## 2026-09-10 · The approver alarm stops reading the whole database every 30 seconds

The owner, looking at a Supabase bill: *"are we successful in lowering the cost?"*

Half. The 4 Sep work halved the daily egress — ~385 GB/day before it, ~190 GB/day after, holding across four
working days — but 190 GB/day is still 24× the included allowance, and I could only account for about 5 GB of
it by reading code. So I stopped guessing and asked Postgres.

### Asking the right question

The Supabase usage page breaks egress down by type. **99.9% was "Shared Pooler"** — rows travelling from
Postgres to the app. Storage was 319 MB against 442 GB. Every file theory I had was wrong, and the storefront
(one listed product, one photo) never mattered at all.

`pg_stat_statements` had been keeping the tally since 19 June. Ranked by rows shipped, the giveaway was not the
top line but the whole column:

| rows/call | 908 · 936 · 914 · 960 · 1023 · 6290 · 7722 · 8164 |
| --- | --- |

Nothing there is fetching a record. Each one is fetching an entire table and filtering it in JavaScript.

### The single biggest consumer in the database

`ApproverAlarm` is mounted in the app-wide layout, so it runs on every page for every signed-in user, polling
`/api/pending-approvals` every 30 seconds. Each poll ran:

```ts
prisma.quotation.findMany({
  include: { inquiry: { include: { customer: true } }, items: true },
  orderBy: { createdAt: "desc" },
})
```

No `where`, no `select`, no `take`. Every quotation ever written, every inquiry, every customer and **every
quotation item in the database** — then a loop threw nearly all of it away.

Postgres had it at **531 million rows over 584,734 calls and 9.1 hours of execution**, plus a further ~620
million rows in the QuotationItem relation load. That relation appears as a dozen separate entries in the stats
because Prisma's `IN (...)` list changes length with the number of parents, so each length fingerprints
differently — which is exactly why no single line looked alarming.

584,734 calls ÷ 83 days = 7,045 a day. At one poll per 30 seconds that is seven people for eight hours. The team.

### Two changes, neither of which moves the gate

**A necessary condition, asked in SQL.** `isSaleConfirmed` returns false immediately unless the sale carries a
PO, so a row without `sale.po` can never survive the loop. Filtering on it in the query cannot drop an order the
loop would have kept. It is deliberately *necessary* rather than *sufficient* — a JSON-null PO and a sale with
no arrangement still come back, and are still rejected below by the untouched gate.

I checked that rather than assuming it, against real Postgres, across all eight shapes a sale can take:

| | JS gate | SQL filter | |
| --- | --- | --- | --- |
| terms + PO | true | true | exact |
| cash + PO + payment | true | true | exact |
| cash + PO, no payment | false | true | superset (safe) |
| terms, PO JSON null | false | true | superset (safe) |
| terms, no PO key | false | false | exact |
| no sale / no arrangement / no classification | false | false | exact |

No row where the gate says yes and the filter says no. That is the only failure that would have mattered.

**`select` instead of the full row.** Only the seven fields the loop reads; `items` narrows to the three that
`isStockOnlyOrder` and `isDuctHardwareStockOnly` actually take, and the customer to its `company`.

### The alarm rings for exactly the same people, about exactly the same orders

I ran the old function — the unfiltered query with the loop copied verbatim — beside the new one for **all 14
users**, and diffed the output:

```
 Michelle Cotura | old 13 | new 13 | identical
 Sam Sales       | old  1 | new  1 | identical
 Elena Cruz      | old  1 | new  1 | identical
 …11 others      | old  0 | new  0 | identical

 IDENTICAL for all 14 users
```

And `pending-approvals.test.ts` now pins the invariant the filter leans on: a confirmed sale always carries a
PO. If `isSaleConfirmed` is ever relaxed, that test fails next to the reason — otherwise the filter would begin
silently dropping orders from the alarm, and an approver would simply never be told.

486 tests pass. No migration.

### What it saves, measured on production

Per poll, from the live database:

| | quotations | items | bytes |
| --- | --- | --- | --- |
| **before** | 1,200 | 8,487 | **12 MB** |
| **after** | 191 | 372 | **845 kB** |

A 93% cut. At 7,045 polls a day that is **84.5 GB/day → 5.9 GB/day — about 78 GB/day off a 190 GB/day bill**,
or roughly 40% of everything the app was spending, from one query.

Worth recording that I had estimated this at 15–20% from the code alone and was well under. The 1,200 rows are
every quotation ever written; only 191 are confirmed orders, and those carry 372 items between them against
8,487 in the table — unconfirmed multi-line quotes are most of the weight, and none of them could ever have rung
an alarm.

### Not done, deliberately

The alarm never pauses on a hidden tab, so a forgotten one polls all night. `AutoRefresh` does pause — but the
alarm is a *siren*, whose whole purpose is to reach someone looking at another tab. Slowing or pausing it is a
behaviour change for the owner to make, not a performance tweak, so it stays as it is and is flagged instead.

## 2026-09-08 · Downloading the register is the two who sign for money

The owner, answering the question I left open yesterday: *"admin/payment approver can download. accounting role
has mo capability to download."*

I had put the cash position on the file **under the same rule as the screen** — admin and Payment Approver get
the ten lines, Accounting gets the register and no bank balance — and said so, in case they meant the other
thing. They meant something narrower still: Accounting does not get the **file** at all.

So there is now a third rule, `canDownloadCheckRegister`, beside `canAttachCheck` in `voucher-check.ts`:

| | see Check monitoring | download it | see the cash position |
| --- | --- | --- | --- |
| **Admin** | ✓ | ✓ | ✓ |
| **Payment Approver** | ✓ | ✓ | ✓ |
| **Accounting** | ✓ | — | — |
| everyone else | — | — | — |

Three columns, three functions. `canDownloadCheckRegister` and `canSeeCashPosition` would answer identically
today and are still separate on purpose: one is *may this person hold a copy of the register*, the other *may
this person see the bank balance*. Every widening of the check rules so far has been about Accounting, and one
shared function is how the next one drags the other along without anybody noticing.

### The routes are the rule; the buttons are only manners

Hiding the two links would have left `/checks/xlsx` and `/checks/pdf` answering to anyone who typed the URL —
the exact shape of every permission bug that has reached the owner. Both routes now 403 unless the rule says
yes, and the page simply stops offering a button that would 403. Absent rather than greyed out: a disabled
button nobody may ever press is a standing question, and this one is settled.

### On the running app

The harness asks the ROUTES now, not just the page — a new `dl-xlsx` / `dl-pdf` probe, where a non-200 makes
every cell false, so `served` means exactly *this role got the file*:

| | Excel button | PDF button | `/checks/xlsx` | `/checks/pdf` |
| --- | --- | --- | --- | --- |
| **Admin Ana** | ✓ | ✓ | 200 · 8,615 B | 200 · 6,414 B |
| **Rey Gil** (Payment Approver) | ✓ | ✓ | 200 · 8,614 B | 200 · 6,414 B |
| **Michelle Cotura** (Accounting) | — | — | **403** | **403** |
| Allan Ramos (Purchaser) | — | — | **403** | **403** |

Michelle's Check monitoring page is otherwise untouched — 19 upcoming, ₱180,292.39 still to clear, the search
box, the grouping, the `unconfirmed` notice, all of it. She works the register; she does not carry it out. Rey
Gil's PDF still comes out whole, cash block and all: Outstanding Check 50,210.75 · Available Bank Balance
**+49,789.25** · Available Funds **+672,147.65** · Funding Shortfall **+491,855.26**.

Seven new tests — the whole grid at once, so the Accounting cell is asserted rather than merely absent, plus one
that pins `canAttachCheck` and `canDownloadCheckRegister` apart. 477 pass.

## 2026-09-08 · The cash position goes on the file too

The owner: *"include cash position in the printed or downloaded file."*

I had left it out on purpose, and said so — two days earlier the same panel became an admin / Payment Approver
thing (*"do not show to accounting role or any one not given the authority"*), and a download carrying it would
have handed the bank balance to Accounting by the back door.

So it goes on the file **under the same rule as the screen**. `canSeeCashPosition` decides in both routes exactly
as it does on the page: an admin and the Payment Approver get the ten lines; Accounting gets the register and no
bank balance. That is the only reading of the two instructions that does not undo one with the other.

### The figures are the WHOLE register's, and the sheet says so

This is the trap. The download carries whatever the screen was filtered to — but Outstanding Check and Accounts
Payable are facts about **every** open check, so they are built from `checkWatchSummary(rows)` over the
unfiltered register. A search box that moved the bank balance would be alarming and wrong.

Confirmed on the running app: with a search and without, the block is identical to the centavo.

And because a printed cash position is read away from the app, by somebody who cannot click anything to find
out, the sheet explains itself:

> Outstanding Check and Accounts Payable come from the whole register, not the rows above; Receivables from the
> Management Dashboard. Cash in Bank, Cash on Hand and Expected Collections were entered by hand — last by
> Reyjellan Gil on 2026-09-08.

The three hand-entered lines are named because a stale one is the only way this can be quietly wrong.

### One list of lines, three places

`cashPositionLines()` is the panel's ten rows in the panel's order, read by the spreadsheet and the PDF alike —
a printed sheet and a screen that disagree about a bank balance is the worst kind of difference, quotable and
wrong. The signed figures keep the owner's *"+ or - indicator"*, with a true minus sign.

### On the running app

| | Excel | PDF |
| --- | --- | --- |
| **Admin** | cash block ✓ | cash block ✓ |
| **Payment Approver** | cash block ✓ | cash block ✓ |
| **Accounting** | register only | register only |

Downloaded and read back: Cash in Bank 100,000.00 · Available Bank Balance **+49,789.25** · Receivables
622,358.40 · Available Funds **+672,147.65** · Accounts Payable 180,292.39 · Funding Shortfall **+491,855.26** —
and 100,000 − 50,210.75 and 672,147.65 − 180,292.39 both come out right. Accounting's workbook has no CASH
POSITION row at all; their PDF is 2,196 bytes against the admin's 3,743.

Four new tests, 470 pass.
## 2026-09-08 · The check register, downloadable — as Excel and as PDF

The owner, on Check monitoring: *"add an option to download in excel file and pdf file."*

### It downloads the register you are LOOKING at

Not "all checks". By the time somebody wants a file they have already picked a tab, searched it, sorted it and
grouped it, and that arrangement is the thing they want on paper. So the table puts its view state in the query
string and both routes rebuild it through `buildCheckRegisterView` — the same search, sort and group functions
the screen itself uses. Two implementations of "sorted by clearing date" would drift the first time either was
touched.

Every file says what it is, in its own header and in the PDF's page footer:

> Checks still to clear · 17 rows · sorted by Amount descending · grouped by Company · matching "harness" · as of
> 2026-09-08

The search terms are in there deliberately. A printed page that silently omits half the register is worse than
one that admits what it left out.

### One row shape, two formats

`check-register-export.ts` flattens a row once, and both the spreadsheet and the PDF read it — otherwise the two
drift into disagreeing about the same register, which is the sort of difference nobody notices until it is
quoted at somebody. The columns are the screen's own, minus the Actions column (a button is not a fact) and the
photo link (a dead link the moment it leaves the app).

**Amount stays a NUMBER in Excel**, which is the whole reason for offering a spreadsheet rather than only a PDF.
The notes the screen prints *under* the date — moved from, date corrected by, unconfirmed — have nowhere to go
in a fixed grid, so they join Remarks, where they read as sentences.

### What is NOT in it

The **Cash position** panel. That is the bank balance, and two days ago it became an admin / Payment Approver
thing; a download carrying it would have handed it to Accounting by the back door. The harness grid shows the
shape of that: Accounting gets both buttons, no panel, and no figures in the payload.

| | page | Excel · PDF | cash panel | figures sent |
| --- | --- | --- | --- | --- |
| **Admin** | ✓ | ✓ | ✓ | ✓ |
| **Payment Approver** | ✓ | ✓ | ✓ | ✓ |
| **Accounting** | ✓ | ✓ | — | — |
| Purchaser, Warehouse, Sales, Engineer | — | — | — | — |

The routes enforce it themselves rather than trusting the missing button: **403** for the Purchaser and Sales,
**200** for the three the page is open to.

### The PDF found a bad row

Rendered and read back, the register printed **`not-a-date`** in the Date Paid/Cleared column — a deliberately
hostile fixture carrying a garbage clearing date. It is not information, and printing it just moves the
confusion onto paper, so a date cell now holds a real calendar day or nothing at all.

Downloaded from the running app and read back: 19 rows by default; `?q=harness&sort=amount&dir=desc&group=company`
gives 17 rows in company groups with subtotals, largest first. The PDF comes out as two landscape pages, grouped
by clearing month with subtotals and a total.

Thirteen new tests, 466 pass.
## 2026-09-07 · "Already recorded on another purchase order" — asked per PO, and it says which

The owner, on PO-AFBM20260000609: *"check the error Check No. 0000486718 is already recorded on another
purchase order."*

### The question was asked of the wrong thing

The test compared this purchase-request ROW against every other row. But `purchase-batch.ts` says it plainly:

> *every member PurchaseRequest carries the SAME `po` JSON (with the combined lines and one PO number)*

A **combined PO is several rows and one purchase order.** Each of those rows renders its own check control on the
order page, so a check attached from two of them is one check, on one PO, sitting on two rows — and the old test
reported it as a duplicate of itself. It also counted **cancelled and rejected** requests, where no money ever
moved: a PO cancelled and re-raised with the same check is one payment, and being told otherwise sends somebody
hunting for a second one.

The unit is now the purchase order: its batch id, else its PO number, else the row's own id for a request with
no PO yet.

### And the message could not be checked

*"…is already recorded on another purchase order"* names nothing, so there was no way to go and look — which is
exactly what the owner asked to do. It now reads:

> Check No. 0000486718 is also recorded on **PO-AFBM20260000610**. One of the two is the wrong photo, unless this
> check really did pay both.

Named, and not phrased as a verdict: one check paying two POs is unusual, not impossible, and the screen should
not tell somebody they are wrong about their own payment.

### Verified against real rows, through the query the route runs

Seeded into the database and read back with the route's own `findMany`:

- a **combined PO** whose check sits on two member rows, plus a **cancelled** PO that once carried the same
  check → **no warning**. Under the old rule both fired.
- the same, plus a genuine second live PO → **`["PO-AFBM20260000777"]`**, named.

Ten new tests, 453 pass.

### Worth knowing

The issue is computed and STORED at the moment of reading — deliberately, since it needs every other PO's
numbers. So a warning already stored on a check keeps its old wording, and its old verdict, until somebody
presses **Re-read** on that check. For PO-AFBM20260000609 that is the way to find out what this now says.
## 2026-09-07 · A remark stopped hiding the item's code

The owner: *"when user make an input in the remarks, it shows no SKU, although the item is stored in inventory
and products tab."*

### The remark is glued onto the item name

A requisition line is **composed, not stored**. `mrfItemLine` writes `"<qty> <unit> · <description>
(<remark>)"`, and `poLineFromPRItem` reads it back by splitting on `" · "` — so the owner's row

> `6 pc · VIBRATION ISOLATOR - 80kg SPRING ELEMENT ONLY (Spring Vibration Isolator · Foot Mounted · Rated
> capacity 80 kg)`

arrives at the code lookup as the item name **plus the remark they typed**, brackets and all. Matched exactly
against the catalogue, as an identifier must be, that is not a product — so no code. Type no remark and the same
item finds its code immediately, which is exactly what the owner saw.

### Peel the brackets, but only after trying the name

`skuFor` now tries the name as given, and only then the same name with a trailing `(…)` peeled off, up to twice.

The order is the whole point. A product whose REAL name ends in brackets — `ANCHOR BOLT (GALVANISED)`, sitting
in a catalogue that also holds `ANCHOR BOLT` — is found by the exact match first and keeps its own code, instead
of being peeled into its neighbour's. Peeling is the fallback, never the first answer, and an item nobody
stocks still shows nothing rather than borrowing a code off a stem it happens to share.

### The probe found a bug I had put in the fixture

Adding the owner's item to the harness turned the `uncoded` column false: `CUTTING DISC 4in`, the fixture's only
item with no code anywhere, had quietly acquired one. Two mistakes of mine, one on top of the other — I had
added it to the product seed in the SKU work, and the seed's cleanup deleted by NAME (`HARNESS %`) while the
rows are created with a `harness-prd-` ID, so taking it back out of the list left the row in the database. The
sweep goes by ID now, and says why.

That column existing at all is why this was caught: "shows nothing for an item with no code" and "shows nothing
because the lookup is broken" are the same picture, and only a coded row beside it tells them apart.

### On the running app

`10 pc · GI SHEET 24GA` **SKU 10002** · `2 pc · CUTTING DISC 4in` · `1 pc · SOMETHING TYPED BY HAND` ·
`6 pc · VIBRATION ISOLATOR - 80kg SPRING ELEMENT ONLY (Spring Vibration Isolator · Foot Mounted · Rated
capacity 80 kg)` **SKU PRD10005** — for every role that can open the page.

Five new tests, 443 pass.
## 2026-09-07 · Articles / Description is a dropdown now, for everyone

The owner: *"In requisitions, disallow editing in articles/description to all roles including the purchaser
role. In MRF, disallow editing in articles/description to all roles including the purchaser role. Let all roles
choose from drop down only."*

### The rule was right; the affordance was wrong

The cell was already selection-only in intent — you typed into it, and on blur free text was quietly undone.
But a box you can type in is an invitation, and *"it snaps back when you look away"* is not something a person
discovers, it is something that happens to them.

So the value now has no text input at all. The cell is a **button** reading *Choose a product*; the only way to
fill it is to choose. Typing is still how you FIND something — the search box lives **inside** the open menu,
where what you type filters the list and can never become the answer. Clearing a row is a choice in the menu
too, or a row picked by mistake could never be taken back.

No role is exempt. The Purchaser was named because they are the one who could most plausibly be trusted to type
an item; the point is that the catalogue is the only source of item names, whoever is at the keyboard.

### Two holes closed while we were here

**The empty-catalogue escape hatch.** With no products the field used to fall back to a plain free-text input —
the one remaining way to type an item, and it opened exactly when the catalogue failed to load, which is when a
typo is least likely to be noticed. It now stays shut and says *"No products in the catalogue · Add products in
Products first."*

**The server took whatever it was handed.** Both forms refused an unknown item, but that is the browser's
opinion; `raiseMaterialRequest` and `createDepartmentRequisition` never checked. They do now, through one shared
function so the button and the server cannot disagree about whether a row is valid — matched on the name,
exactly, ignoring case and stray whitespace. When the catalogue itself is empty nothing is refused, deliberately:
a database hiccup must not turn into "no item is valid" and refuse every requisition in the company.

### Verified in a real browser, as the role the owner named

As the **Purchaser**, on both screens: the cell is a `BUTTON`, typing `SOMETHING MADE UP` goes into the search
box and the cell still reads *Choose a product* — the list answers *"No product matches…"*. Searching `GI SHEET`
and clicking the match commits it, and it survives the blur that used to be where free text died. Across every
role that can open either form — admin, Purchaser, Payment Approver, Warehouse, Sales — the count of typable
description cells is **0** and the count of dropdowns is 3.

The harness had no Products at all, so the picker was rendering its empty state and any probe of it would have
been measuring the wrong screen. It seeds a catalogue now.

Seven new tests, 438 pass.

### Worth knowing

A product that is later **deactivated** will block submission of a row that names it, since the catalogue only
lists active products. That is the rule working, but it is a new way for an old draft to be refused.
## 2026-09-07 · Three AI reads per row, and as many rows as you like

The owner, on an order's *Payments Collected* rows: *"in AI reading, allow unlimited number of rows but limit
to 3 reads per row. In the first picture, 1st to 3rd row the AI reading is allowed but after the 4th row it
message that it exceeded the AI reading."*

### The allowance was counting the wrong thing

Every reader in the app began with a budget belonging to the **order** — one number, spent by whichever row was
read first. So four payments could read three of them and the fourth was told it had exhausted its allowance,
having never been read at all. Exactly the shape fixed for the check photos in #501, still in place here.

A try is a read, and an **attachment** has three of them. Rows are unlimited: attach a fifth payment and it
arrives with its own three.

Three surfaces ran the same wrong rule, and all three now share one module (`src/lib/ai/read-allowance.ts`):

| | was | is |
| --- | --- | --- |
| Payments Collected (order) | `depositSlipReadCount`, per order | `depositSlipReads`, per proof path |
| Payments (counter sale) | `slipReads` Int, per sale | `slipReadCounts` JSON, per proof path |
| Closing documents | `saleDocReadCount`, per order | `saleDocReadCounts`, per document path |

The counters are keyed by **storage path**, which is what the `slipValidations` and `saleDocReads` *stamps*
beside them were already keyed by — only the count was ever the odd one out.

The old per-order totals are left where they lie and **ignored**. Carrying one across would mean spending a
whole order's tally on whichever row happens to be read next, charging that row for reads it never had.

### What it says when a row does run out

The old message read *"AI read limit reached (3 of 3) used for this order"*, which is what made this look like a
whole-order lock. It now names the row and says the others are fine: *"This payment proof has already been read
3 times — that is the limit per attachment. … Every other row still has its own 3."* The closing-documents
banner moved onto the individual document for the same reason, and **Allow 3 more** now unlocks that one
document rather than the whole order.

### Verified against the running app

Seeded the owner's four rows with the first one spent, and — crucially — the superseded per-order counter set to
**9**, well past the limit, which under the old rule refused everything:

- Accounting and the preparer → **429** on the spent row only; rows 2, 3 and 4 all pass the gate
- admin → through on every row, spent or not
- closing documents: the same, with the Payment Approver as the override
- counter sale: the same, and its old per-sale `slipReads: 9` ignored

### Migration 0053 — and a deploy that is safe either way

`CounterSale.slipReadCounts jsonb not null default '{}'`. Code deploys on push and the migration is run by hand
afterwards, so in that window the new column does not exist. The counter-sale read catches that, falls back to
the old per-sale Int and keeps the OLD behaviour — including the old wording, so it does not promise other rows
an allowance they do not have yet. Tested by dropping the column out from under the running app: no error, the
pre-0053 answer, and per-row again the moment it is restored.

Twelve new tests, 431 pass.

## 2026-09-07 · The cash position is the two who sign for money

The owner, pointing at the panel under the check register: *"show this part to admin and payment approver only.
Do not show to accounting role or any one not given the authority."*

It had been shown to everyone who could open Check monitoring — which includes **Accounting**, because they
attach and read the checks and need the schedule. The panel underneath is a different thing: the bank balance,
what the company can still fund, and how far short it is.

### Not hidden — never sent

The figures are not fetched at all for someone who may not see them. Rendering the panel and hiding it would
still ship the bank balance to their browser in the page payload, where "hidden" means nothing; so
`getCashPosition()` and the Receivables lookup only run once the rule has said yes.

### Two rules, not one

- **`canSeeCashPosition`** — admin or Payment Approver.
- **`canEditCashPosition`** — admin alone, *unchanged*. The owner widened who is SHOWN the panel; typing in a
  bank balance nothing in the system can check against a bank is a different act from reading one. Kept as its
  own function so widening the view cannot quietly widen the keyboard, with a test asserting nobody can type a
  figure they are not even shown.

Both are deliberately separate from `canAttachCheck`, which governs the page. The two agreed about the admin and
the Payment Approver to start with, and **every** previous widening of the check rules has been about
Accounting — sharing one function would have dragged this panel along with the next one.

The server action was on `assertCheckAdmin` ("only an admin can clear a check or move its clearing date"), which
happened to give the right answer for the wrong reason. It now asks `canEditCashPosition` directly.

### The grid, and then the screen

| | opens Check monitoring | sees the panel | types the figures | figures sent to the browser |
| --- | --- | --- | --- | --- |
| **Admin** | ✓ | ✓ | ✓ | ✓ |
| **Payment Approver** | ✓ | ✓ | — | ✓ |
| **Accounting** | ✓ | — | — | **—** |
| Purchaser, Warehouse, Sales, Engineer | — | — | — | — |

That last column is the point, and it is read off the WHOLE response rather than the rendered text. It has to be
TRUE for the two who may see the panel as well as false for Accounting — otherwise the check would pass on a
page that sent nobody anything.

Confirmed on the running app: Accounting's Check monitoring is intact — register, tabs, totals, every check
control they had — with no panel and no figures anywhere in the response. The Payment Approver gets the whole
panel and no Edit button.

Seven new tests, 419 pass.

## 2026-09-06 · The item code, beside the item — and nowhere near the supplier

The owner, on a Fans & Blower requisition: *"Show the sku number at the right side of the item. Show it in mrf,
requisition, PO or anywhere it can show. Show it to all roles that is allowed access. Do not show the sku to
downloaded excel or csv file for submission to supplier."*

### There was no code to print

Every one of those documents keeps its items as **free text**. A PO line is `{ description, qty, unit,
unitPrice }`; a requisition line is a string like `"10 pc · GI SHEET 24GA"`. The identity is lost at the very
first hop — the product picker's `onPick` keeps `p.name` and drops the id and the SKU — and everything
downstream re-matches on that name.

So the code is **looked up**, by name, from the catalogue the screen already loaded: `StockItem.sku` (the
warehouse's scan code, `10002`) first, `Product.sku` (`PRD10044`) second. Stock wins where an item is in both:
they are different series, and a person reading an MRF line is on their way to a shelf.

**Exact names only.** There are five fuzzy description-matchers in this codebase already, and none of them
belongs here: a code is an identifier, and `SKU 10002` printed against the wrong item is worse than no code at
all. An item nobody stocks shows **nothing** — not "SKU —", which would train the eye past the real ones.

### Why the supplier's copy is safe by construction

The obvious implementation — append the code to the description — would have put it on the supplier's document,
because the printed PO and the workbook both emit `line.description` verbatim. Keeping it as a **separate
element** means there is nothing to strip and no filter for anyone to forget. `POLine` has no field for a code
and `coercePurchaseOrder` drops what it does not name, so one cannot be smuggled onto a PO either.

Proved on the running app rather than argued: the actual downloaded **647 KB .xlsx** contains no "sku" and no
"10002" in any part of the archive — the only item string in it is `GI SHEET 24GA` — and the printed PO's HTML
has no "SKU" anywhere.

### Where it shows, and to whom

Order page **Phase 4** item lines (the owner's screenshot), the **Phase 3 MRF** table, the **printable MRF** —
which gets a proper *Item code* column, being the copy somebody carries to a shelf — the MRF **triage** and
**stock-match** panels, the **requisitions** list, the in-app **PO line** tables on a combined PO, and the
**reconciliation** lines. The stock pickers' dropdowns now name the code too, so the right item is easier to
pick in the first place.

No new permission. The code is an identifier on a document the reader is already allowed to open, so anyone who
can see the line sees its code. On the actual screen, per role:

| | coded item | stocked, no code | not in the catalogue |
| --- | --- | --- | --- |
| Admin, Warehouse, Purchaser, Payment Approver, Accounting | **SKU 10002** | — | — |
| Sales, Engineer | *(the Purchasing page has always been closed to them)* | | |

The harness fixture carries all three cases on one requisition side by side, because a code appearing on the
first and nowhere else is the whole assertion. The probe took two tries: anchored on the item name alone it
passed on the PO LINE table further up the same page, which legitimately shows a code — while the item list it
was meant to be checking showed nothing.

Nine new tests, 412 pass.

## 2026-09-05 · Three AI reads per attachment, not three per purchase order

The owner: *"In AI reading allow 3 tries in every row or every attachment. Update and check all roles that is
allowed to 3 tries AI reading. Admin/payment approved still allowed unlimited number of tries."*

### What the old allowance actually did

It was the PURCHASE ORDER's, and it counted **photos that had been read** rather than reads. Two wrong things at
once:

- a PO paid by two checks spent its budget on the first photo, and the second could not be read by the person
  who had just attached it;
- and one photo could be re-read for ever, because re-reading replaced the read instead of adding one.

A try is now a read, and a **photo** is what has three of them (`readCount`, persisted on the check doc).

Two deliberate exemptions, both invisible unless written down:

- **A failed read costs nothing.** It produced no answer to be tempted by, and a run of server errors must not
  lock the one person who can fix the record out of trying again. Verified: three failed attempts left
  `readCount=1` where it was, with the failure noted on the check.
- **An admin's read costs nobody.** Their counter is written even though it does not move — a doc whose count is
  explicitly `0` is one an admin read and nobody else has. Without that zero, the "read but never counted"
  fallback would have charged the next person for it.

### Every role, on the actual screen

The harness carries one PO with **two photos on it**: `SPENT.jpg` at three reads and `LEFT2.jpg` at one. Page-
wide, *"is there a Re-read button"* answers yes for that PO whatever is broken — so each probe is anchored to
its own photo's file name.

| | spent photo | photo with 2 left |
| --- | --- | --- |
| **Admin**, **Payment Approver** | *Re-read* | *Re-read* |
| **Accounting** | *Read 3 times — check it against the photo, or ask an admin / the Payment Approver* | *Re-read · 2 left* |
| Purchaser, Warehouse, Sales, Engineer | — | — |

The last row is not new: reading a check has always been Accounting / Payment Approver / admin. It is in the
table because "no button" and "no permission" look identical, and only the grid tells them apart.

The button also **goes** rather than sitting there dead, and the count only appears once it has cost something —
"3 tries left" on every untouched row is noise.

### …and the server, which is the part that matters

The UI hiding a button is not a limit. Posted directly at `/api/ai/read-check` on the running app:

- Accounting → `SPENT.jpg` → **429**, *"This check has been read 3 times (3 allowed per attachment)…"*
- Accounting → `LEFT2.jpg` → past the limit (fails later, on the harness having no real file) — the second photo
  is unaffected by the first
- Admin and Payment Approver → `SPENT.jpg` → past the limit, three reads or not
- Purchaser → **403** before any of it — the role gate still comes first

Eleven new tests, 402 pass.

## 2026-09-05 · The check's date comes off the boxes or not at all, and a misread can be corrected

The owner, with PO-AFBM20260000630 and its check side by side: *"Error in reading date. It should be October
17, 2026."*

### Where July came from

`clearingFromDateBoxes` is arithmetic. `"10172026"` cannot come out of it as anything but 17 October — so a
check dated `1 0 1 7 2 0 2 6` that reached the register as **July never went through it**. It came out of the
fallback: when the model could not transcribe the eight boxes, its own written date stood in, flagged
*unconfirmed* and then presented as the clearing date anyway.

That fallback is gone. The boxes, or **no date at all** — which the register already knows how to say, and which
this module's own rule has always demanded: *an undated check is called undated, never assumed.* The model's
guess is kept in a warning, named as a guess, and used for nothing. The prompt now says so too: `dateDigits` is
the only field that counts, and a check whose digits it leaves null gets no clearing date.

### Moving a date and correcting one are opposite acts

Both were one button, and the register could not tell them apart:

- **Move date** — the check is dated 12 July and the supplier is being asked to hold it. History. The row says
  *"moved from Jul 12, 2026"* for as long as the check exists.
- **Fix date** — the check was ALWAYS dated 17 October and the reading was wrong. Nothing moved.

Having corrected the date with the only tool there was, the owner was left looking at a reschedule that never
happened, in amber, underneath the date they had just fixed. So **Fix date** is now its own button (**Set date**
on a check that has no date yet), writing a `dateFix` that beats the read and loses to a genuine reschedule. The
misread is kept on the record — correcting it is not pretending the AI never said it — and the row reads *"date
corrected by Admin Ana"* in grey, because a settled date is not a warning.

A correction survives a re-read, deliberately: if the model comes back with a third answer, the eyes win.

### Verified on the running app

The harness grew the owner's row exactly — right down to *"Oct 17, 2026 · in 42 days · moved from Jul 12,
2026 · Correct date"*. Pressing **Fix date** in a real browser turned that line into *"date corrected by Admin
Ana"*, and the Purchasing card stopped quoting July: *"clears Oct 17, 2026 (date corrected)"*. The undated path
too: a check with no date reads *"— · no date · No clearing date read"* and offers **Set date**; after it, *"Oct
17, 2026 · in 42 days"* — and the Form of Payment turns itself from Check to **PDC**, the date now being past
the PO's.

Admin only, unchanged: Accounting sees the corrected row and no button.

Nine new tests, 396 pass.

## 2026-09-05 · A delivered order leaves the Production Status list

The owner, on the Production Status card: *"Once item is delivered remove it from the list."*

The card listed every department job order that was not stamped **finished** on any order past *JO released* —
with no upper bound. A department that finished the work but never pressed the button kept its row for good, so
an order the client already had sat in **Late Production** accruing "37d overdue" beside orders still on the
shop floor. Seven late rows, and no way to tell which were real.

Delivery is the fact that settles it. A deadline for goods that have gone out is not a deadline any more, and a
list that shows it teaches the eye to skip the ones that matter. So the watch window now **closes at
`delivered`** — the job order's own status is no longer the only way off the list.

Both delivery modes land on the same stage, so one gate covers both: the single-batch flow stamps `delivered`,
and a multiple-batch order reaches it only once EVERY item has been delivered. A **part-delivered** order
therefore stays on the list, which is right — production still owes the rest.

Nothing else moved. The stage progression, who acts and the gating are untouched; this is the dashboard
deciding what to show.

### Verified on the running app, not just in tests

The harness now carries **two orders with identical job orders** — nothing ever stamped finished, Duct already
overdue — differing only in stage. All seven roles: the card renders, the live order is listed, the delivered
one is not. Then the negative control, on the same running server: flip that order's stage back to `producing`
and its three rows reappear (*Late Production (2)*); flip it to `delivered` and they go (*Late Production (1)*).

The probe took two tries to become honest. Page-wide, "is the quote number on this dashboard" said the
delivered order was still there for Sales, Accounting and the Engineer — they were reading it in **Pending Your
Action** ("Approve POD"), a different card doing its job. A generous window after the card's subtitle ran into
the same card. A row ends `<quote number> due <Mon D>`, which nothing else on the page does; that shape is the
anchor.

Six new tests, 387 pass.

## 2026-09-05 · A counter sale says which half of it moved stock, and a purchase gets a deadline

Two things from the owner: *"Counter sales transaction — item doesn't deduct on inventory record"* and *"Add due
date of purchase… Show job order deadline at the right side of order number."*

### The counter sale was not failing to deduct

`completeCounterSale` issues stock for every line, and `applyStockChange` writes both the movement and the new
on-hand. Read them end to end and there is no bug.

The trap is the FORM. The item picker **defaults to "Ad-hoc / Not In Inventory"**, with the Description box
right beside it — so typing the item's name instead of picking it from the Item list produces a line that sells
the goods and never touches the warehouse. Correct for a genuine ad-hoc item, invisible for a mis-keyed one.
The only hint was a grey "(ad-hoc)" after the fact.

So the silence goes:

- **Before it happens.** Complete Sale stops and names them — *"2 lines are not linked to an inventory item, so
  completing this sale will NOT deduct them from stock: Courier charge, Custom bracket. Complete anyway?"*
- **On the sale.** An amber note listing them, worded for the tense: *will not deduct* on a draft, *did not
  deduct* on a completed one. Each line now reads **· not in inventory** rather than a grey "(ad-hoc)".

### The due date of purchase

`PurchaseRequest.purchaseDueAt` (migration 0052), set by the three the owner named — **Purchaser, Payment
Approver, admin**. Accounting is not among them: they handle the voucher and the check, not when the buying
happens. Everyone who can see the PO can READ the date; only those three see a control.

Deliberately carries no status window. A date can be corrected without unwinding anything, and a purchase that
has slipped its date needs a new one more than a finished one needs protecting.

It reads louder as the day approaches — *Buy by* → *Buy today* → **Overdue** in red — and then **goes quiet the
moment the goods are bought** (*"Bought · was due…"*). A screen that keeps a purchased item red teaches people
to ignore red.

### Every department's deadline, beside the order number

Asked which of an order's four possible job-order deadlines to show, the owner chose **all of them**: a purchase
can be feeding any of them, and the purchasing screen cannot know which. Earliest first, a department with no
date left out rather than shown blank, and a date already past in red.

Verified on the running app: **Duct Sep 1, 2026** (red) · Fans & Blower Oct 20, 2026 · Accessories Oct 25,
2026 — Motor Controller absent, having no date. And per role, on the actual screen: admin, Purchaser and Payment
Approver can change the purchase date; Accounting and Warehouse see *"Overdue — Aug 20, 2026"* and no control.

The harness grew an order behind the purchases — a customer, inquiry, template and quotation carrying job-order
deadlines — because the order header cannot be probed without one.

Twelve new tests, 381 pass.

## 2026-09-04 · A date nobody confirmed stops looking like one that was

Owner, on a check plainly reading `1 0 1 7 2 0 2 6`: *"error in reading check 10 17 2026 is october 17, 2026."*
The register showed **Jul 17, 2026 · 49 days ago**, in red, overdue.

Not a month/day swap — a different month entirely, and the fix from this morning could not have produced it.
That fix builds the date from the eight DATE-box digits. This date never came from them.

### The gap the fix left behind

`clearingYMD: fromBoxes ?? modelDate`. When the boxes cannot be transcribed, the model's own written date stands
**unchecked** — the exact thing that proved unreliable — and nothing on screen said so. Two ways in, identical
on screen:

- a read taken before the digits were transcribed at all (everything read before today), and
- a read where the model did not transcribe them and its own answer stood by default.

A register of fifty rows, any of which might be wrong, and no way to tell which.

### So the register says which

`dateVerified` on every row, computed live so it covers reads already on file:

| the date came from | verified |
| --- | --- |
| the check's own eight DATE boxes | ✓ |
| a person — rescheduled, or recorded as cleared | ✓ |
| the model's written answer, unchecked | **✗** |
| stored digits that CONTRADICT the stored date | **✗** |

Unverified rows carry an italic *unconfirmed* under the date, and a banner counts them: *"4 of these clearing
dates were never confirmed against the check's own date boxes — they are marked unconfirmed below. Open the PO
and press Re-read to settle each one against the photo."* That is the number a person needs: how much of the
register to go and check.

A human-set date counts as confirmed. Someone who moved a date or recorded a clearing looked at the check; the
boxes have nothing to add.

The PO card says the same thing at the moment of reading, so a new read that could not make the boxes out
declares itself rather than presenting a guess as a fact.

### And the prompt stopped inviting it

The old wording — *"if the date is not in eight boxes… set dateDigits to null"* — offered null as an easy out.
It now says to fill the digits in whenever the date is visible at all, and that a date given without them is
recorded as unconfirmed and has to be checked by hand.

Verified on the running app with a row seeded in exactly the owner's state — Jul 17, 49 days ago, no digits
behind it. It shows *unconfirmed*; the rows whose dates came from their boxes show nothing.

Six new tests, 369 pass. The role harness reports no permission moved.

## 2026-09-04 · The pages are fast again, and ask before they fetch

Owner, after the intervals were slowed to stop a $512 egress bill: *"is there a way we can restore the previous
refresh rate while not consuming so much GB?"*

Yes — because **the refresh rate was never the problem.** Refetching everything when nothing has changed is. At
eight seconds a page refreshes 450 times an hour, of which perhaps five return different data; `/orders` was
paying 3.2 MB for each of the other 445.

So a tick is now a QUESTION, not an answer. `AutoRefresh` takes a `watch` scope and polls `/api/changes`, which
returns `max(updatedAt)` and a row count per table — **24 bytes** — and only calls `router.refresh()` when that
moves.

| | before | after |
| --- | --- | --- |
| Checks for updates | every 8s | every 8s |
| Cost of a check | 3.2 MB | **24 bytes** |
| Full refresh | every 8s regardless | only when something changed |
| A colleague's change appears | up to 8s later | **within 8s** |

It is *faster* than the plain timer, not a compromise: a change shows up one poll after it is made rather than
whenever the next scheduled render happens to land. `/orders`, `/purchasing`, `/checks`, `/requisitions`,
`/cash-requests` and `/my-dashboard` are all back to 8 seconds; `/calendar` to 30.

### Measured on the running app

- **30 idle seconds: 3 polls, 72 bytes total, zero page refreshes.** The same 30 seconds before this cost about
  four full renders — 12 MB.
- One quotation touched → **exactly one** refresh, inside 8 seconds.
- 20 quiet seconds after → zero.

### It has to fail OPEN

A watcher that silently stopped refreshing would leave someone staring at a stale screen believing it live —
worse than refreshing too often. Three ways it can go wrong, all verified in a browser to fall back to the plain
timer: the server cannot compute a token (`"?"`, which no real token can equal), the poll returns 500, and the
poll never answers at all. Each gave 3 refreshes in 26 seconds — the old behaviour, exactly.

`count` is in the token beside `max(updatedAt)` because a DELETE moves no timestamp: without it, a row could
vanish from the database and stay on every screen until something unrelated changed.

### One migration

`0051_quotation_updated_at` — every other table already had an `updatedAt`; Quotation was the one that did not.
Indexed, so `max()` stays a lookup rather than a scan.

**`/management` deliberately keeps a plain 60s timer.** It reads counter sales, commissions and half a dozen
other tables, and a scope that misses one would leave that panel stale without anyone noticing. A watcher is
only safe where its scope is honest.

Seven new tests, 363 pass. The role harness reports no permission moved.

## 2026-09-04 · /orders was 2.1 TB a month

Measured on the owner's own database, after a $512 Supabase egress bill and an outage that took every page down
at once:

| page | refresh | rows | per refresh | GB/month |
| --- | --- | --- | --- | --- |
| **`/orders`** | **8s** | **1,142** | **3,177 kB** | **2,108** |
| `/purchasing` | 8s | 58 | 92 kB | 61 |
| `/purchasing` (dept) | 8s | 56 | 42 kB | 28 |
| `/management` register | 30s | 605 | 82 kB | 15 |
| `/checks` register | 60s | 605 | 82 kB | 7 |

`AutoRefresh` defaults to **8 seconds** — 450 full server renders an hour, per open tab, each re-running the
page's queries. Nine pages took that default, including the two heaviest. `/orders` alone accounted for 95% of
the projection, and the figure is understated: `pg_column_size` counted only the Quotation rows, while the page
also joined in each one's inquiry, customer, preparer and items.

At six tabs over eight hours that is ~2.2 TB a month, against a bill implying ~5.7 TB — the right order of
magnitude once more tabs, longer hours and the uncounted joins are allowed for. **The estimate and the invoice
agree**, and the same query rate against Micro compute is what took the app down.

### The interval is a bill

The list pages come off the default; the two DETAIL pages keep it. That line is deliberate: an order or a
quotation being built is a single-record read where someone is genuinely waiting on a colleague's button, while
a list page re-reads a whole table to show numbers that change a few times a day.

`/orders` 120s · `/purchasing` 120s · `/my-dashboard`, `/requisitions`, `/cash-requests`, `/management`,
`/checks` 60s · `/calendar` 300s. The component already refreshes the instant a tab regains focus and pauses
while it is hidden, so nothing feels staler than it did.

`/orders` alone: **2,108 GB → ~140 GB** a month.

### …and so is a SELECT

`/orders` has no `WHERE` clause because "is this a confirmed sale" lives inside the `classification` JSON, so
every quotation is read and filtered in memory. That is survivable. Reading every COLUMN of every one is not.

It now selects only what the list renders — dropping `terms` and `notes` (long per-quotation text),
`headerUnits`, the template/approver keys, and the whole `User` and `Customer` rows behind `preparedBy` and
`customer`, of which the page uses one field each. `classification` stays; it carries the sale record and the
order workflow the list is built from.

**Proved identical**: the rendered list before and after is byte-for-byte the same — 17 orders, ₱11,822,358.40
value, ₱11,460,000.00 collected, ₱362,358.40 outstanding.

The remaining, larger win is left alone deliberately: filtering confirmed sales in SQL rather than in memory
would cut 1,142 rows to the few dozen that are orders, but it decides WHICH orders the list shows, and that is
Phase 1. It needs the owner's word.

356 tests pass; the role harness reports no permission moved.

## 2026-09-04 · A failing page stops being a white screen

Owner, on production `/checks`: *"error in aeroerp"* — Next's bare fallback, *"Application error: a server-side
exception has occurred… Digest: 4118784689"*. No heading, no navigation, no way back but the browser's Back
button, and nothing to act on.

### What it was NOT

Worth writing down, because the obvious suspects were all cleared:

- **Not a code change.** The last commit to touch `/checks` was #492, and the owner used the page successfully
  after it (their fifty-one-row screenshot carries the *For Payment* wording it introduced). #493 and #494 do
  not touch that path, and the search/sort work was not deployed.
- **Not a data shape.** A production build was stood up against a seeded database and attacked with eight
  malformed purchase orders — `po` as a string, null `lines`, a `lines` array containing null, a date reading
  "N/A", a missing supplier, non-numeric prices, `1e400`, and a check doc whose read has a junk date, a
  reschedule to "garbage" and `issues` as a string. The register rendered all thirteen rows: no crash, no
  "Invalid Date", no "NaN".

So the cause is in their environment or their data and is not visible from here. What IS fixable is that it
told them nothing.

### The floor under every page

`src/app/(app)/error.tsx` — the app had **no error boundary anywhere**, so any server-side failure on any screen
produced that same white page. Now a failure keeps the shell: the nav still works, the rest of the app is still
reachable, the page can be retried without a reload, and the digest is presented as the thing to quote rather
than as an epitaph.

**Verified by forcing a real failure** in a production build and loading it in a browser — which mattered,
because `curl` shows only `<html id="__next_error__">`: on a server-component error Next serves a minimal shell
and the boundary renders after hydration. Testing it the quick way would have "proved" it did not work.

### Two smaller things found on the way

- `loadCheckRegister` reads every purchase order in the system, including ones whose JSON predates the current
  shape. One unreadable PO now drops its own row and logs, instead of taking fifty good ones down with it.
- `formatDate` had no invalid-date guard, though `formatDateTime` beside it always had one. It rendered the
  literal words **"Invalid Date"** into a table cell; it now reads "—", like every other missing date.

356 tests pass.

## 2026-09-04 · The register gets a search box, sortable columns and grouping

Owner, once the register passed fifty rows: *"add a search bar, sort and group by ascending and descending.
Make the default arrangement by clearing date, top most is the soonest to clear."*

### The default is unchanged, and now it is written down

`DEFAULT_CHECK_SORT` is clearing date, ascending — the soonest at the top, which is what the register already
did. It is a named constant with a test on it now, so sorting cannot quietly change what a fresh page shows.

### Sort

Every column but Remarks (free text with no order worth having) is a header you can click; click again to turn
it round, and only the ACTIVE column shows an arrow — an arrow on every header is an arrow nobody reads. A new
column starts ascending, except **Amount**, which starts biggest-first because that is the question being asked.

Two rules a table this shape needs, both pinned:

- **A row with nothing to sort by sinks, in both directions.** An undated check and a PO whose check is not yet
  written have no day; floating them to the top of a descending sort would bury the dated rows the screen
  exists to watch.
- **Ties break on the PO number**, so the order is repeatable rather than whatever the input happened to be.

Check numbers sort by the digits that identify them, so padding never decides the order, and money sorts as
money — "2,836.94" before "28,344.64" only if these are numbers.

### Search

One box, every term must match: *"tozen 486731"* is one check, not every TOZEN row plus every 486731 row. It
matches company, PO number, check number **padded or not** (`0000486726` and `486726` find the same row),
amount with or without its commas, status, remarks, dates and who cleared it. A count and a total sit under the
box, and a search that finds nothing says *"Nothing in Upcoming matches …"* rather than "no checks are waiting
to clear" — the second sends someone hunting a bug that is not there.

### Group

None (default) · Company · Status · Clearing month, each group headed with its count and **what it is worth**.
Groups appear in the order their first row does, so grouping never fights the sort: group by company on a
register sorted by clearing date and the company clearing soonest is still on top.

Verified by driving the real page: default order soonest-first with the undated row last, reversed on a second
click, Amount opening biggest-first, `486903` finding its padded check, the no-match line, and grouping by
company showing 3 checks · ₱45,192.86. The sort arrow was escaping into the next column — a flex arrow will not
wrap with the words beside it — so it is inline now, and the header boxes were measured to prove it.

Nineteen new tests, 356 pass.

## 2026-09-04 · Accounting can attach a check to a completed PO — but not delete one

Owner, asked after the harness showed Accounting stopped where the admin and the Payment Approver were not:
**"Attach only, not delete."**

Putting the right photo on a finished PO is a correction. Taking the only copy off one is the destructive half,
and it stays with the two people who sign for the money.

| on a COMPLETED PO | attach | re-read | delete |
| --- | --- | --- | --- |
| **Accounting** | **✓** | **✓** | **✗** |
| Payment Approver | ✓ | ✓ | ✓ |
| admin | ✓ | ✓ | ✓ |
| anyone else | ✗ | ✗ | ✗ |

While the PO is live, Accounting keeps all three, as they always have.

### Deleting stops following attaching

The two rules had been the same expression twice, which was fine while they agreed and would have quietly
carried Accounting along the moment they did not. `checkRemovableAt` now states its own case, with the reason
in the comment — the one cell where the two differ is the whole point of it being a separate function.

The span in which a check exists at all — signed, not thrown away — is now one named `signedSpan` that both
rules start from, so widening either can never reach Pending, Approved, Rejected or Cancelled. A test walks
**three powers × four actors × every status**, and a second one pins the single cell that differs.

Verified on the real screen: Michelle Cotura (Accounting) now has the button on a completed PO; the Purchaser
still sees the badge alone; Warehouse sees neither.

Five new tests, 337 pass.

## 2026-09-04 · The role harness gains Accounting, and a check probe

Owner: *"accounting role cannot upload check. Check other allowed role if same error shows."*

The cast had no **Accounting** user — admin, Warehouse, Purchaser, Payment Approver, Sales and Engineer, but
not the role that attaches the check, prepares the voucher and reconciles it. Every check screen was a blind
spot, and the question could not be answered by the tool built to answer exactly this.

Michelle Cotura joins the cast, and a `check` probe seeds a terms supplier with two POs — one Budgeted, one
COMPLETED — and reads the controls **anchored to each PO number**. Page-wide, "is there an Attach button
anywhere" cannot tell *blocked on the completed one* from *blocked everywhere*, and those are different bugs.

| on a COMPLETED PO | sees badge | can attach |
| --- | --- | --- |
| Admin Ana | ✓ | **✓** |
| Rey Gil (Payment Approver) | ✓ | **✓** |
| Michelle Cotura (Accounting) | ✓ | ✗ |
| Allan Ramos (Purchaser) | ✓ | ✗ |
| Willy Ho (Warehouse) | ✗ | ✗ |

So the answer to *"check other allowed role"* is **no** — the other two allowed roles can attach. Accounting is
stopped by the owner's own first ruling (*"uploading is disabled"* on completed), not by a fault.

### Two seeding traps, written down

Both produced tables of falses that read as permission bugs and were not:

- A **replenishment** PR renders in its own list, which carries no check control at all. The PO has to be a
  department requisition (or order-linked) to reach `PurchasingChain`.
- The PO-approved stamp is **`approve_po`**, not `po_approved`. Without it a department requisition sits in the
  *pending* bucket whatever its status, and every check control vanishes.

The Budgeted PO's row lives behind a client-rendered TAB, so a scraper never sees it; probing it would print a
column of falses that mean nothing. It is seeded anyway, for clicking through with `--keep`, and the omission
is written down rather than left to be rediscovered.

335 tests unchanged — this commit adds no product code.

## 2026-09-04 · An admin or the Payment Approver can attach a check to a completed PO

Owner: *"allow admin and payment approver to attach copy of check."* Asked after deleting a wrongly-read photo
off a completed PO and finding no way to put the right one back.

That closes the loop opened over the last hour — the same PO, one control at a time:

| | attach | re-read | delete |
| --- | --- | --- | --- |
| **Accounting**, PO live (Budgeted) | ✓ | ✓ | ✓ |
| **Accounting**, PO completed | ✗ | ✗ | ✗ |
| **Payment Approver**, PO completed | **✓** | **✓** | **✓** |
| **admin**, PO completed | **✓** | ✓ | ✓ |

Accounting is exactly where the owner first put them: *"attaching check must be active only on purchasing
budgeted tab… uploading is disabled [on completed]."* A test asserts that whole sentence still holds.

### The early end does not move, for anyone

Pending, Approved, Rejected and Cancelled stay shut even for an admin — no check has been signed yet, or ever
will be, so a button there could only record a payment that does not exist. Asserted separately, because it is
the kind of thing a "let the admin do everything" reading would quietly take with it.

### One table instead of three rules

The three powers had grown three near-identical gates, each widened on a different day. They now share a
`CheckActor` ({ admin, paymentApprover }), and one test walks **three powers × three actors × every status** in
a single loop. Any future change to one cell has to be read against the rest — which is the whole point of the
capability-grid rule in CLAUDE.md.

Enforced on the SERVER: `attachVoucherCheck` resolves the actor itself rather than trusting the button's
absence.

Three new tests, 335 pass. Role harness run over every screen: no permission moved.

## 2026-09-04 · An admin can delete a check photo

Owner, on a completed PO whose check had been read wrongly: *"add an option to delete the uploaded file."*

The trash icon was missing because deleting followed the ATTACH window, which closes at COMPLETED. So a wrong
photo on a finished PO was permanent — a worse record than no photo at all, since it reads as evidence.

`checkRemovableAt` matches the re-read decision made an hour earlier: **an admin may delete at any stage**,
everyone else keeps exactly the attach window.

| | attach | re-read | **delete** |
| --- | --- | --- | --- |
| Accounting · Payment Approver · admin, PO live | ✓ | ✓ | ✓ |
| Accounting · Payment Approver, PO completed | ✗ | ✗ | ✗ |
| **Admin, PO completed** | ✗ | ✓ | **✓** |

**Attaching stays shut**, and a test says so for every status: replacing a photo on a completed PO is a
different power from removing a wrong one, and the owner's *"uploading is disabled"* ruling is untouched.

`checkRemovableAt` is kept as its own function rather than an alias of `checkReadableAt`, though the two agree
today — re-reading is harmless and deleting destroys the only copy of what was attached, so they must be free
to diverge without one silently dragging the other along.

Enforced on the SERVER, not by hiding the icon: `removeVoucherCheck` checks the same rule, because a rule the UI
alone enforces is the exact shape of bug the capability-grid note in CLAUDE.md was written about.

Four new tests, 332 pass. Role harness run over every screen: no permission moved.

## 2026-09-04 · A PO on the register before its check is written

Owner: *"september 3 and september 4 PO not showing in check monitoring."*

Nothing was hiding them. The register had no date filter, no status filter and no slicing — it listed **one row
per attached check photo**, so a PO nobody had photographed had no row to be shown. Asked, the owner chose to
list those too, as **"Check not attached"**.

### The *For Payment* row

A PO past *Voucher & Check Signed*, to a supplier who gives us terms, with no photo attached, now appears with
its PO date, supplier, PO number and the PO's **NET** — what the check will be written for. And nothing it
cannot honestly claim: no check number, no clearing date, no photo link. Its status reads **For Payment**,
which is the owner's own word for it — their register's legend is `Pending · For Payment · Check Clearing ·
Finished`, and three of those four now appear on this screen.

It counts where it should and nowhere else:

| | included? | |
| --- | --- | --- |
| **Accounts Payable** | ✓ | the money is owed |
| **Outstanding Check** | ✗ | nothing can clear until a check exists |
| overdue / needs attention | ✗ | there is no date to be late for |
| the admin's task feed | ✗ | nothing to confirm or reschedule |

Attaching the photo replaces the row rather than adding a second one — asserted, because two rows for one PO
would double it in Accounts Payable.

### One loader, three screens

The Check Monitoring page, the Management Dashboard tile and My Dashboard's overdue-check task each built this
list themselves. A tile reading "7" beside a register listing twelve is the kind of disagreement nobody can
debug from the outside, so the query, the supplier-terms lookup and the row builder moved into
`loadCheckRegister` — once. Whether *For Payment* rows appear is now part of that shared answer, not a per-page
choice.

Five new tests, 330 pass. The role harness was run over every screen: no permission moved.

## 2026-09-04 · An admin may re-read a check at any stage

Owner, asked after two TKL checks were found stranded: *"Admin may re-read anytime."*

Reading a check moves no money and advances no step — it fills in what the photo already says. It had been
sharing the ATTACH window anyway, so a check whose read failed before its PO completed could never be read at
all. `checkReadableAt` splits the two:

| | attach / remove | run the AI read |
| --- | --- | --- |
| Accounting · Payment Approver · admin, PO live (Budgeted) | ✓ | ✓ |
| Accounting · Payment Approver, PO **completed** | ✗ | ✗ |
| **Admin, PO completed** | ✗ | **✓** |

Attaching and removing are untouched — the owner's earlier ruling (*"attaching check must be active only on
purchasing budgeted tab"*) still holds exactly as written.

The rule is asserted for **every status at once**, and separately at the row builder — because the rule being
right and the button being wired to it are two different things, and it was the second kind that stranded these
checks. The role harness was run over every screen: no other permission moved.

Five new tests, 325 pass.

## 2026-09-04 · A failed read now leaves a note behind

Owner: *"AI check reading not functioning please check."* — two TKL Steel checks reading **"Check number not
read"**, with no Re-read link on either row.

### What the screen was actually saying

The reconcile panel on those cards renders its *record* variant, so the card is not read-only — the viewer is an
admin with every other button live. The check controls are missing for one reason only: `checkAttachableAt`
returns false, and of the whole Budgeted bucket it excludes exactly one status. **Those two POs are COMPLETED.**

So the sequence was: check attached while the PO was open → the read failed or was never run → the PO completed
→ the Re-read button went with it. The reading feature is not broken in general; these two checks are stranded.

### Two defects, one visible

**A failed read left nothing behind.** The error was handed to the browser and died the moment the page moved
on, so "Check number not read" meant both *the AI couldn't* and *nobody pressed the button* — and after the PO
completed there was no way to tell which, or to try again and find out.

`readError` is now stored on the check itself — the message, when, and who tried — and shown in amber under the
file: *"Last read failed: The AI key was rejected (tried by Michelle Cotura)."* A successful read erases it.
Where the PO has completed and the button is gone, the card says so plainly rather than leaving a permanent
"not read" nobody on that screen can act on.

**The second defect is the gate itself**, and it is the owner's call: reading a check moves no money and changes
no stage — it only fills in what the photo already says — but it currently shares the *attach* window, so a
check that failed to read before its PO completed can never be read at all. Asked, not assumed: Phase 4 is
frozen and this is who-may-act.

One new test, 320 pass.

## 2026-09-04 · A check that tallies now says so

Owner: *"If it tallies, show a message that it tally."*

The three-way tally only ever spoke when something was wrong. Silence meant two different things — *the figure,
the words and the PO's net all agree* and *nobody has looked at this yet* — and those are precisely the two a
person releasing money needs to tell apart.

So when all three agree the card now says, in green beside a tick:

> **Tallies — the check's figure, its amount in words and this PO's net are all ₱2,081.25.**

`checkAmountAgreed` is built on **the same comparison** that raises the warnings, not a second one written to
match. A green line that could contradict the amber line above it would be worse than no green line at all, and
a test walks six figure/words/net combinations asserting that exactly one of the two ever appears.

It stays quiet where there is nothing to confirm: a half-read check, a PO with no net to compare against, or a
read stored before the three figures were kept apart. Confirming a check nobody actually checked is the one
failure this feature must not have.

The PO's net is passed into the control from both places it renders — the order page's purchasing chain and the
combined-PO card — so the third figure is the same one printed beside it on screen.

Three new tests, 319 pass.

**The green line appears on checks read from now on.** A check already on file has no separate figure and words
recorded, so press Re-read to get one.

## 2026-09-04 · Three numbers, one diagnosis — the check's figure, its words, and the PO's net

Owner: *"look at the check peso amount, word amount and PO net. All must tally. If not tallied, inform the user
of the problem and cause."*

Three numbers that should all be the same number: the **peso box**, the **PESOS line**, and the PO's **net**.
They were being compared in two separate tests that each reported half a story — *"Check is for X but this PO's
net is Y"* and *"the amount in words doesn't match the figure"* — so a card could show both and name neither
cause.

`checkAmountTally` now looks at all three together, because **which pair disagrees is the diagnosis**. The same
three numbers mean four different things, and each one calls for a different action:

| box | words | net | what the card now says |
| --- | --- | --- | --- |
| = | = | = | nothing |
| = | = | ≠ | *"The check agrees with itself, so the amount written is not this PO's — either it was written for the wrong amount, or this photo belongs to a different PO."* |
| ≠ | = | = | *"Cause: the figure on the check is wrong, or was misread. The written amount governs on a check, so ₱X was used."* |
| = | ≠ | = | *"Cause: the amount in words is wrong, or was misread. **A bank pays the WORDS** — if the check really says ₱Y, it must be voided and rewritten."* |
| ≠ | ≠ | ≠ | *"Nothing tallies… the check disagrees with itself AND with the PO. Re-read the photo first; if it reads the same, the check itself is wrong."* |

Row four is the one worth having built this for. The figure looks right, the PO looks right, and it is the
easiest of all of these to wave through — but the bank pays the written line, so the supplier gets the wrong
money and nobody finds out until it clears.

Where two of the numbers are **the same digits in a different order**, the message says so and points at
Re-read: that is what a misread looks like, and it is not a trip to the bank.

### Half a check is never a clean bill

If only one of the two amounts could be read, the card says which one was missing rather than silently
comparing the survivor to the PO and calling it agreement.

### The three are now stored apart

`amountFigures` (the peso box) and `amountFromWords` (the PESOS line as a number) are both kept, with `amount` —
the figure the register and the cash position quote — being the words where they parse. Reads stored before
this keep the checks they can support; nothing on file needed changing.

One issue is raised, never a pile: the card keys its warnings by kind, and two amount warnings would collide.
Fifteen new tests, 316 pass.

## 2026-09-04 · The amount comes off the PESOS line, not the peso box

Owner, on a TOZEN PO: *"please check. Error in AI reading, Check and Net Amount is tally."*

The check was for **₱2,081.25** and was read as **₱2,018.25** — the same digits, two of them swapped. The card
then reported *"Check is for ₱2,018.25 but this PO's net is ₱2,081.25"*, accusing a check that was perfectly
correct.

### A transposition is invisible, so stop reading the number

A photo of `2,081.25` can come back as `2,018.25` and nothing about the result looks wrong — no odd digit, no
implausible total, nothing for a confidence score to catch. The words cannot fail that way: **EIGHTY-ONE** and
**EIGHTEEN** are not a transposition of each other.

So `pesoAmountFromWords` reads the PESOS line back as a number, and that is what the amount is taken from. The
peso box is kept as `amountFigures` **only when the two disagreed** — its presence *is* the disagreement.

The law had already settled this. Negotiable Instruments Law (Act 2031, sec. 17(c)): where the sum is written
in both words and figures and the two differ, **the sum in words is the sum payable**. The check itself has
always said so; we were reading the wrong half of it.

The parser returns null on any word it does not recognise, rather than a partial total — a half-parsed amount
is the one answer worse than none. It takes the line as checks actually print it: hyphens, "PESOS", the
house-style "ONLY", asterisk filler, and a `25/100`, `00/100` or `NO/100` tail. A round-trip test drives every
amount our voucher speller can produce back through it, so the two can never drift apart.

### Two warnings that now say something useful

- **Figures vs words:** *"The peso box reads ₱2,018.25 but the words say ₱2,081.25. The written amount governs
  on a check, so ₱2,081.25 was used."* Previously this only ever said the two "don't match".
- **Amount vs PO net:** when the two are *the same digits in a different order*, the warning says so and points
  at Re-read — because a misread and a wrong payment call for different actions, and only one of them is a trip
  to the bank.

The prompt was tightened to match: read the peso box one digit at a time, left to right, and don't "recognise"
a familiar-looking number and write it from memory.

Ten new tests, 310 pass. **The TOZEN check on file still carries the old figure — press Re-read.**

## 2026-09-04 · 10-04-2026 is October 4th — the check date stops being a judgement call

Owner: *"date error in check reading. When reading check date, 10-04-2026 means October 4, 2026. Update the AI
check reading feature."*

A check to TOZEN Philippines dated **10-04-2026** was read as **April 10, 2026** — five and a half months early.
The register duly reported it *"Overdue — 147 days ago"*, which is how a quiet misread becomes a loud wrong
answer.

### The real fix is not a better prompt

The prompt already said MM-DD-YYYY. Its only example was `1 0 - 1 7 - 2 0 2 6`, where 17 cannot be a month —
so it never taught the case that actually matters. Asked for *a date*, a model will weigh which number "looks
more like a day", and on `10 04` it has nothing to weigh.

So the model is no longer asked for the date at all. It transcribes the **eight digits sitting in the boxes**
(`dateDigits`), and `clearingFromDateBoxes` assembles the date here, where MM DD YYYY is a rule rather than a
judgement. The check itself agrees: the guide letters `M M  D D  Y Y Y Y` are printed under the boxes.

- `10042026` → **2026-10-04**, every time.
- The boxes win. The model's own written-out date only stands if there were no boxes to read (a hand-written
  date), and a disagreement between the two is recorded as a warning on the read.
- A date nobody can defend returns null rather than a guess: month 13, the 31st of February, seven digits
  where eight were expected, a year outside 2000–2100.

### The prompt still got harder

Three worked examples now, all ambiguous — `1 0 0 4 2 0 2 6` is 4 October, `0 3 1 1 2 0 2 6` is 11 March,
`1 0 1 7 2 0 2 6` is 17 October — plus a rule that names the failure mode: *if you find yourself reasoning
about which number looks more like a day, stop; the box order decides.*

`dateBoxes` is stored on the read alongside the date, so a future disagreement can be settled by looking at
what was actually transcribed. Older reads have it null and are untouched.

Six new tests pin the order, the ambiguous pairs, leap days and every refusal. 301 pass. **The TOZEN check
already on file still carries the old date — press Re-read on it once this deploys.**

## 2026-09-04 · Funding Shortfall changes direction, and signed figures get their colour

Owner: *"Correct computation should be, Available funds less accounts payables = funding shortfall. Put a + or -
indicator, green highlight for positive number and red highlight for negative number."*

### The direction flip

`Available Funds − Accounts Payable`, in that order — the reverse of the original rule 8. **Positive is now
good**: money left over once every issued check is honoured. Negative is the gap still to be funded.

The field was renamed with it, `deficit` → `fundingShortfall`. Keeping the old name would have left a *deficit*
of **+379,531** meaning a surplus, which is the kind of name that outlives the person who understood it.

### Signed figures, coloured by sign

A `signed` mode on the row: a leading **+** or **−** (a true minus sign, not a hyphen, with the amount itself
unsigned so the two never read as "₱-−123"), green above zero, red below.

Applied to the four figures that can genuinely go either way — Available Bank Balance, Available Cash Balance,
Available Funds and Funding Shortfall. The rows that can only ever be positive (Cash in Bank, Receivables,
Accounts Payable, Outstanding Check) are left plain: a "+" on every line teaches the eye to stop seeing it.

Verified on the running app, reading the computed background colour off each row:

| | | |
| --- | --- | --- |
| Available Bank Balance | **−₱11,000.00** | red |
| Available Cash Balance | **+₱411,358.40** | green |
| Available Funds | **+₱411,358.40** | green |
| Funding Shortfall | **+₱379,531.03** | green |

411,358.40 − 31,827.37 = 379,531.03 — the new direction, in the new colour.

## 2026-09-04 · Cash / Gcash / Checking becomes Expected Collections

Owner: *"Rename Cash/Gcash/Checking to Expected Collections."*

A label change only — in the read view, the edit form and the footer note. The **stored key stays
`cashGcashChecking`**, so figures already saved are not orphaned by the rename; a comment on the field says so,
because a key that no longer matches its label is exactly the sort of thing that looks like a bug later.

The panel now reads: Outstanding Check · Cash in Bank · Available Bank Balance · Cash on Hand · Receivables ·
**Expected Collections** · Available Cash Balance · Available Funds · Accounts Payable · Funding Shortfall.
Verified on screen, with the old wording gone from the page entirely.

## 2026-09-04 · The duplicate row name is resolved

Owner: *"Rename 4. Available Cash Balance to Available Bank Balance."*

Two rows had briefly shared the name *Available Cash Balance* — the bank-only line (Cash in Bank − Outstanding
Check) and the all-in line — after the owner's earlier *"Change the name only"*. The bank-only one is now
**Available Bank Balance**, which is also what it measures.

The panel reads, top to bottom: Outstanding Check · Cash in Bank · **Available Bank Balance** · Cash on Hand ·
Receivables · Cash/Gcash/Checking · **Available Cash Balance** · Available Funds · Accounts Payable · Funding
Shortfall. Verified on screen — exactly **one** row now carries each name.

## 2026-09-04 · The cash position takes the owner's accounting names, and Receivables becomes a link

Ten changes, given as a numbered list against a screenshot.

### The renames

| was | is |
| --- | --- |
| Total First Priority | **Outstanding Check** |
| COB | **Cash in Bank** |
| Remaining COB | **Available Cash Balance** |
| COH | **Cash on Hand** |
| Collectibles | **Receivables** |
| Remaining Cash | **Available Cash Balance** |
| Dispensable Cash | **Available Funds** |
| Total Payables | **Accounts Payable** |
| Deficit | **Funding Shortfall** |

Items 4 and 7 both landed on *Available Cash Balance* — the bank-only line (Cash in Bank − Outstanding Check)
and the all-in line, which differ whenever Cash on Hand or Receivables is non-zero. Asked which was meant, the
owner answered **"Change the name only"**, so both rows keep the name and **no row was removed**. Recorded here
because two rows sharing a label is the sort of thing a later reader will assume is a bug.

### Receivables stopped being typed and started being linked

*"link and show the amount from Receivables in Management dashboard."*

The dashboard computes its figure inside a loop that also builds a dozen other things, so **the rule** — not the
loop — moved into `src/lib/receivables.ts`, and both callers use it:

- `countsAsReceivable()` — confirmed sales only (deliberately not `inquiry.status === "WON"`, because a
  quotation revision reopens the inquiry and would drop a confirmed, already-paid order), and the go-live floor.
- `receivableOf()` — value, collected, balance.

The Management Dashboard's loop now calls both instead of inlining them, so the tile and the panel are the same
arithmetic over the same query. Verified live: the panel reads **₱422,358.40** and the tile reads **₱422,358.40**.

`collectibles` survives on the stored record but is ignored — a test pins that a stale hand-typed 999,999 does
not get added on top of the linked figure.

### The date picker had no room to be a date picker

Squeezed into the ~100px Actions column, the native control was cut off and its value read *"10/17/202…"*. The
form now opens as **its own full-width row beneath the check**, which is also why it is not a popover: the table
sits in an `overflow-x-auto` wrapper that would clip one.

Measured: the date field is now **180×36px** with its calendar button intact, the reason field 695px, and the
table still has **0px** of horizontal overflow with the form open.

## 2026-09-03 · The check register fits on the screen, and the check number opens its photo

Owner: *"Fit the details in the table. To be able to view all detail I have to scroll left and right. Make the
check number clickable. Once clicked it will show the image of the check."*

### The number opens the photo

The check number is now a link to `/api/purchase-uploads/view` for the photo it was read from — the quickest way
to check the system against the paper. **Linked even when the number could not be read**, where the row says
*not read*: that is precisely the moment someone wants to look at the image.

### Why ten columns would not fit, and what actually fixed it

`min-w-[1240px]` was the wrong tool. The table was `auto`-layout, so the columns took whatever their content
wanted and pushed past the container regardless of the minimum — the Actions column alone could not go below its
two buttons.

Now it is `table-fixed` with an explicit `<colgroup>`: **every column is a fixed pixel width except Company**,
which absorbs whatever is left. The supplier name is the only genuinely variable value, so it is the one that
should flex; everything else has a knowable floor (a date, a peso amount, two buttons).

Getting there took three passes, each measured rather than eyeballed:

| | |
| --- | --- |
| percentages | Actions squeezed below its buttons → still 8px over |
| fixed px, generous | fixed columns summed to 990 of a 1086px container, leaving Company 96px, which broke *POWERLIN / K MERCHAN / DISE* mid-word |
| fixed px, trimmed to 862 | Company gets ~224px and wraps at word boundaries |

The action buttons stack vertically and the inline date/reason form fills the column rather than assuming a wide
one.

Measured at three viewports with the real screenshot data — 1920, 1536 and 1280 — **0px of horizontal overflow
at each**, with the page itself never scrolling sideways either. `overflow-x-auto` stays as the graceful
fallback for a phone.

### A harness habit worth writing down

The first two measurements were identical (8px) no matter the viewport, which is what tipped me off: the harness
**tar-copies the working tree at boot**, so edits made afterwards are not in the running copy. Every width change
needs a reboot before it can be measured, and a constant that refuses to move across viewports means you are
measuring the previous build.

## 2026-09-03 · No more advance notice — only a check that failed to clear

Owner, asked whether "disregard the 3 day notice" meant dropping the feature or just my explanation:
*"What I mean is do not notify the admin for checks that will soon clear."*

So the **notification** goes; the **on-screen states stay**. That split a distinction the code had been
conflating — one function was deciding both what to colour amber and who to poke.

| | |
| --- | --- |
| `needsAttention(state)` | a **display** rule: overdue, today, or within 3 days draw amber |
| `notifiesAdmin(state)` | a **notification** rule: **overdue only** |

A check that is merely approaching — today's included — is already on the register and inside First Priority on
the cash panel, which is where the owner is looking anyway. A check that *should* have cleared and did not is
the exception worth interrupting someone for, and it is the only one that now raises a My Dashboard task
(*"Check has not cleared — confirm it, or move the date"*).

`CHECK_NOTICE_DAYS = 3` survives, but purely as the *Clearing soon* badge threshold, and its comment now says so
— it began as the owner's notification rule and outlived it.

A test pins the two apart permanently: whatever `notifiesAdmin` covers must be a **strict subset** of what
`needsAttention` colours. Amber is a glance; a task is a poke, and the two must not drift back together.

Verified in the harness with four checks — one overdue, one clearing today, one in two days, one far off. My
Dashboard raised **exactly one** notice, naming the overdue check; the today and two-day checks appear nowhere
on it. The register still shows all three states.

## 2026-09-03 · The cash position under the check register

The owner's eight rules, given with a screenshot of the sheet they keep them on:

> *1. Total First Priority is the total check amount for clearing based on the current date, if not cleared it
> will stay in this row · 2. COB is Cash on Bank, I will manually input the detail · 3. Remaining COB is COB −
> Total First Priority · 4. COH is Cash on Hand, Collectibles, Cash/Gcash/Checking, I will manually input the
> detail · 5. Remaining Cash is the total of Remaining COB, COH, Collectibles, Cash/Gcash/Checking · 6.
> Dispensable Cash is same as Remaining Cash · 7. Total Payables is the total amount of checks issued · 8.
> Deficit is Total payables − Dispensable cash.*

A panel under the register on `/checks`, laid out as their ten rows. **Four figures are typed in** (rules 2 and
4) because nothing in the system knows a bank balance. **The other six are derived**, and the two that come from
the checks — First Priority and Total Payables — are the register's own totals, so the panel cannot disagree
with the table it sits under.

### The two rules that needed a decision

**Rule 1 — "based on the current date".** First Priority counts every uncleared check whose clearing date has
**arrived**: today or earlier. Deliberately NOT the same set as the 3-day notice — that warns ahead of time,
this is money the bank can take today. And *"if not cleared it will stay in this row"* is exactly right: an
overdue check is more urgent, not less, so it keeps counting until someone confirms the bank took it.

**Rule 7 — "the total amount of checks issued".** Read as checks issued **and not yet cleared**. A cleared check
is no longer payable, and counting it would put money that has already left the account into a deficit meant to
show what is still owed. Stated here because it is an interpretation, not a quotation.

### Verified on the owner's own numbers

Seeded four checks totalling their figures exactly, then typed their COB into the panel:

| | |
| --- | --- |
| TOTAL FIRST PRIORITY | ₱22,538.94 |
| COB | ₱121,658.12 |
| **Remaining COB** | **₱99,119.18** |
| COH · Collectibles · Cash/Gcash/Checking | ₱0.00 |
| Remaining Cash · Dispensable Cash | ₱99,119.18 |
| Total Payables | ₱1,712,027.87 |
| **Deficit** | **₱1,612,908.69** |

Every line matches their sheet. `cash-position.test.ts` pins the same figures, plus the cases the screenshot
cannot show: a negative Remaining COB when the bank cannot cover what clears today, a surplus reported as a
negative deficit rather than hidden, and the three cash lines actually reaching Remaining Cash.

Editing is **admin only**, like clearing a check — these decide whether the company is reported as short, and
nothing can check them against a bank. Accounting and the Payment Approver see the panel read-only.

## 2026-09-03 · Ten digits is the check number

Owner: *"In the training we have done. I trained the AI to read 10 digit check number. In the file I sent you is
6 digit check number with 0000 before the first number. We will be using the 10 digit check number from now on."*

Their hand-kept register abbreviates to the six significant digits (`486625`); the check itself reads
`0000486625`. The system was storing and showing **whatever the reader returned**, so a dropped-zeros read would
have sat in the column next to a full one and looked like two different formats — or worse, like two different
checks.

### Canonical on the way out, tolerant on the way in

`formatCheckNo()` pads a plain run of fewer than ten digits to ten. Every place the number is shown now goes
through it: the monitoring table, the PO row, the "Read check No. …" confirmation, the duplicate warning, and
the My Dashboard notice.

Padding applies **only** to a plain run of digits shorter than ten. Anything longer, or carrying punctuation, is
left exactly as it came — `01053-313-0` is a BRSTN, not a check number, and padding an ill-fitting value into
looking correct is how a misread stops looking like one.

The raw read is **not** rewritten in storage. What the AI returned stays as the record of what it saw; the
canonical form is a display concern. The duplicate test was already immune either way — `normalizeCheckNo`
drops leading zeros before comparing, so `486625` and `0000486625` have always been the same check to it.

`checkNumbers()` now feeds the Purchasing search box **both** forms, because whoever is holding the printed
check types ten digits and whoever is reading the register types six, and both have to find the same PO.

The reader's prompt now states the count outright — *"It is TEN DIGITS INCLUDING LEADING ZEROS … six
significant digits padded with zeros. Return all ten"* — rather than only showing an example and hoping.

Verified in the harness with one check stored short and one stored canonical: both render `0000486625` /
`0000486624`, and each PO is found by either form typed into the search box, with no cross-matching.

### An environment trap worth recording

The harness came up with **every cell in every grid `false`** — its own "the server, not the policy" signal. The
cause was not the code: a `next build` had left a `.next/` in the working tree, the harness tar-copies that
tree, and the copied build was missing `routes-manifest.json`, so every page 500'd. `rm -rf .next` before
booting the harness, not just `rm -rf /var/tmp/aq-role-harness`.

## 2026-09-03 · The check screen takes the owner's own register columns

The sample workbook arrived encrypted; with the password it opened as **two different files**. The first,
`AFBM Sales and Expenses_AeroERP.xlsx`, is the 2023–2025 sales & expenses ledger — eleven sheets of P&L by
business line, and **no check data at all** (its only "check" matches are the words *"for double checking"* in
a remarks column). The second, `…2026 for AeroERP2.xlsx`, is the real one: a single **Purchase Orders** sheet,
108 rows, which is the check register kept by hand today.

### The table now reads like the register

| the register | the screen |
| --- | --- |
| Date · Company · Purchase Order Number · Check No. · Amount · Date Paid/Cleared · Form of Payment · Status · Remarks | the same nine, in the same order |

Three columns were added to match it: the **PO date** (which the screen had not shown at all), **Form of
Payment**, and **Remarks**. Form of Payment is *derived*, not assumed — `clearingYMD > poDate` means **PDC**.
All 42 rows of the register read PDC, so assuming it would have been right today and silently wrong the first
time a current-dated check was issued. Remarks carries what the system actually knows: why a date was moved, or
the note left when it cleared.

### Their status words, kept — with the urgency they don't carry

The register's legend defines four: `Pending · For Payment · Check Clearing · Finished`. The Status column now
shows **Check Clearing** / **Finished** in their wording, with the urgency badge underneath, because *"Check
Clearing"* is equally true of a check due next month and one three days overdue — and the whole point of the
tile is telling those apart.

### A gap the register revealed, left open deliberately

Of the register's 44 data rows, **13 are `For Payment` and carry no check number**: a PO that is due to be paid
where no check has been written yet. This screen cannot show them — a row exists here *because a check exists*.
That is a payables question rather than a check one, and inventing an answer to it was not the ask. Raised with
the owner rather than guessed at.

Verified against the register's own Powerlink rows: PO-AFBM2026000473 / check 486625 / ₱263,081.89 / Aug 22
reads *"Check Clearing · Overdue — not cleared · 12 days ago"*; a check moved from Sep 1 to Oct 9 shows *"moved
from Sep 1, 2026"* with **insufficient funds** in Remarks; the cleared one shows *"Finished · by Admin Ana"* on
the Cleared tab.

## 2026-09-03 · Check monitoring — every issued check, watched to the day it clears

Owner: *"In admin Management Dashboard at the right side and in row with Unpaid Commissions, add a tile named
'Check Monitoring'. Purpose … is to monitor the checks clearing date, notify the admin at least 3 days before
clearing. Move the cleared check to a separate tab once check is cleared. If in case the check cannot be
cleared because of lack of funds, admin has the option to move the check date to other date."*

Built on the clearing date the AI already reads off the face of each check (`read.clearingYMD`), so nothing new
has to be typed for a check to start being watched.

### Three decisions worth stating

**"Cleared" is recorded by a person, never inferred from the date.** A due date passing proves nothing — only
the bank knows whether a check cleared. So a check does not move itself to the Cleared tab on its due date; it
sits in **Overdue — not cleared** until someone says otherwise. That is the state that most deserves to be
visible.

**A moved date is appended, not overwritten.** `reschedules[]` keeps every move with its reason and who made
it, and the date printed on the check is never touched. A check put off three times is a supplier put off three
times, and that is exactly the thing worth being able to see later. The row shows *"moved from Sep 1, 2026 ·
insufficient funds"* under the new date.

**An undated check is called undated.** A photo with glare over the date box yields no clearing date, and
inventing one would put a real payment on a day nobody agreed to. Those rows sort last and say *"No clearing
date read"* rather than pretending.

### Who sees it, and who may act — different on purpose

| | see the schedule | clear / move a date |
| --- | --- | --- |
| Admin | ✓ | **✓** |
| Accounting, Payment Approver | ✓ | ✗ |
| everyone else | ✗ | ✗ |

**Admin only** for both actions, the owner's answer when asked directly. Deliberately NOT the attach audience:
attaching a photo records what happened, while clearing a check and moving its date are decisions about money
leaving the bank. Accounting and the Payment Approver still see the schedule, because they are the ones who
attach and read the checks.

Also deliberately **not** gated on `checkAttachableAt`. A check clears long after its PO is finished — usually
when the PO is already COMPLETED — so the window that governs attaching a photo would have made it impossible
to ever clear one.

### A duplicate key TypeScript caught, and CLAUDE.md predicted

Adding the nav entry, I wrote `accounting: { show: ["/checks"] }` as a new key in `NAV_OVERRIDES` — where
`accounting` **already had** `{ hide: ["/products"], show: ["/requisitions", "/dashboard"] }`. A second key
silently replaces the first, so Accounting would have got the Checks tab and quietly lost Requisitions, the
Sales Dashboard, and the hiding of Products. `TS1117` caught it only because both keys sat in the same object
literal; in two spreads it would have shipped. Merged into the existing entry instead.

### Verified in the harness, seven checks seeded

Tile reads **"CHECK MONITORING · 20 · 1 overdue · ₱338,755.81"**, sixth in a four-column grid — the row below,
immediately right of Unpaid Commissions, as asked. Rows render **Sep 1 / 2 days ago** (overdue), **Sep 3 /
today**, **Sep 6 / in 3 days** (the notice boundary — three days out is *inside* it, per *"at least 3 days"*).
Moving the overdue one to 5 Oct took it to *Scheduled* with its reason on the row; marking one cleared moved it
Upcoming 20 → 19, Cleared 1 → 2, showing *"cleared Sep 3, 2026 · by Admin Ana"*; undoing it put it back. My
Dashboard raised exactly three notices for the admin (overdue, today, in 3 days) and **none** for the Payment
Approver — an alert nobody can act on is not an alert.

**Still outstanding:** the owner's sample layout, `AFBM Sales and Expenses_AeroERP.xlsx`, is password-protected
(`CDFV2 Encrypted`) and could not be read — they are re-uploading it unprotected. The table's columns are a
sensible default until then and may need reshaping to match it.
## 2026-09-03 · The "blank" supplier rows were not blank — I misread a scrolled table

Owner: *"clear them out"* — acting on my own observation that the supplier directory held blank rows.

**There was nothing to clear, and the observation was wrong.** Recorded here because acting on it would have
deleted live data.

The screenshot I read it from was **scrolled horizontally**: its leftmost visible column was *Address*, not
*Company Name*. Company, Contact Person, Contact Number and Email were off-screen to the left. What I called
"blank rows" were rows blank from Address onward — with names I could not see.

Two things then confirmed it, both by reading the code rather than the picture:

- **`coerceOne` returns `null` for a blank company.** A nameless row never reaches the UI, the PO supplier
  picker, or `getSuppliers()` at all — so it cannot be one of the rows on screen. (Nor can one be created:
  the import skips a row with no company, the add form's button stays disabled, `saveSupplier` validates it,
  and `rememberSupplier` returns early on a blank. Any left in storage are inert and are dropped from the JSON
  by the next supplier save.)
- **`rememberSupplier` writes exactly that shape.** Every time a purchaser issues a PO to a new supplier it
  creates a record with the company name (plus attention/address if the PO carried them) and *nothing else*.
  Dashes across Address, TIN, ZIP, Bank, Account and Remarks is the normal, expected look of a supplier the
  system learned from a PO.

So those rows are the suppliers real POs were issued to. Deleting them would have taken the directory with it.

A cleanup was written and **reverted** — `isNamelessSupplier` / `isUnusableSupplierName` extending
`removeInvalidSuppliers`. It was dead code by construction: `removeInvalidSuppliers` reads through
`getSuppliers()`, which coerces, so a nameless row is never in the list it filters.

What survives is the test: a supplier with a name and nothing else must round-trip intact, a nameless row is
dropped on read, and `isPricedSupplierName` flags only genuine import junk. It exists so the next person to
look at a sideways-scrolled table and see dashes does not do what I nearly did.

## 2026-09-03 · A check can only be attached while the PO is Budgeted

Owner: *"attaching check must be active only on purchasing budgeted tab. Hide or disable check uploading in
pending, approved, cancelled and rejected. Checks can always be viewed in completed department PO but uploading
is disabled."*

### Why this is a rule about STATUS, not about tabs

Two of the owner's clauses can't both be satisfied by a tab-based rule:

- **Budgeted** is `statusBucket === "approved" && status >= VOUCHER_SIGNED` — and **COMPLETED is in it.** The PO
  in the owner's screenshot was a completed one showing *Add check* and *Re-read*.
- The **Completed department PO** section is not a tab at all, so no tab rule reaches it.
- And the **All** tab shows every status at once, so a tab rule has no answer there either.

So `checkAttachableAt(status, ctx)` is a window on the PO's own status — the Budgeted bucket **less COMPLETED**:

| where the PO is | attach / re-read / remove | view the check |
| --- | --- | --- |
| Pending, Approved *(before the check is signed)* | ✗ | — |
| Rejected, Cancelled | ✗ | — |
| **VOUCHER_SIGNED → PLANT_APPROVED** *(Budgeted)* | **✓** | ✓ |
| COMPLETED — Budgeted tab, All, or the Completed section | ✗ | ✓ |

The tabs are a filter over statuses, so a status rule reproduces the owner's list exactly and stays right in the
two places a tab rule couldn't reach. The test asserts it against a **copy of the workspace's own
`displayBucket`**, walking every status in `PR_MAIN_ORDER` plus REJECTED and CANCELLED, so the rule and the tab
it is named after cannot drift apart.

### Hidden AND refused

The controls disappear; the check, its number, the payee/amount/clearing line and any amber mismatch all stay —
*"checks can always be viewed"*. But the button being gone is not the rule. `attachVoucherCheck`,
`removeVoucherCheck` and `/api/ai/read-check` each re-check the window server-side and answer in words
(*"This purchase order is completed — its check can be viewed but no longer changed."*). A rule enforced only by
hiding a button is precisely the failure CLAUDE.md's capability-grid note was written about: *"left allowed by
the server to upload a catalogue file with no button to do it."*

Re-reading is gated with attaching, not with viewing, because a read WRITES its result onto the PO.

### One judgement call, stated

A completed PO that never got its check **keeps its amber badge** — the gap is real and belongs on the record —
but it no longer raises the *Attach the check photo* task on My Dashboard. A task nobody can clear is how a
"Pending Your Action" list stops being read. (An admin who genuinely needs to add one can roll the PO back.)

## 2026-09-03 · "ONLY" is how our checks close the line

Owner: *"per 00/100 we use the words 'only' in check."*

Already handled — `normWords` has stripped `ONLY` since the words comparison was written, so this needed no
behaviour change. Checked against every form a hand or a printer produces it in, rather than assumed:

| words on the check | ₱2,180.00 |
| --- | --- |
| `TWO THOUSAND ONE HUNDRED EIGHTY PESOS ONLY` | ✓ |
| `TWO THOUSAND ONE HUNDRED EIGHTY ONLY` | ✓ |
| `Two Thousand One Hundred Eighty Pesos Only` | ✓ |
| `TWO THOUSAND ONE HUNDRED EIGHTY PESOS ONLY.` | ✓ |
| `** TWO THOUSAND ONE HUNDRED EIGHTY PESOS ONLY **` | ✓ |
| `TWO THOUSAND ONE HUNDRED EIGHTY AND 00/100` | ✓ |

All eight forms are now pinned as tests, so the house style can't be normalised away by a later tidy-up of that
regex.

**"ONLY" closes the line; it never excuses centavos that are actually there.** A check for ₱2,160.54 whose
words read "…SIXTY PESOS ONLY" is genuinely wrong and is still flagged — that case is pinned alongside.

The reader's prompt now names the convention too, so the model returns the line **verbatim** instead of quietly
converting "PESOS ONLY" into "AND 00/100". The comparison treats the two as equal either way, but what gets
stored should be what the check actually says.

## 2026-09-03 · The check equals the PO's NET — confirmed, and a round amount stopped reading as a mismatch

Owner: *"amount in PO and amount in check should be same."*

Asked which of the two figures the PO card shows — their TOZEN PO reads **"₱2,180.00 · Net ₱2,160.54"**, the
difference being the 1% EWT we withhold and remit ourselves — the owner confirmed: **the Net.**

That is what `checkIssues()` already compared against, so the rule needed no change. It is now written down at
the parameter, with the reason: where a supplier is EWT-capable the check is written for the remainder and the
supplier gets a BIR 2307 for the difference; where they are not, net and gross are the same number, so NET is
the correct comparison either way. The figure comes from the same `poTotals(po).net` the card prints, so the
number a check is judged against is always the number on screen beside it.

Pinned as a test against those exact figures — ₱2,160.54 passes, the same check written for ₱2,180.00 is
flagged.

### The test that pinned it found a real bug

Writing the gross case needed the amount in words, and the words comparison rejected it:

```
pesoAmountInWords(2180) === "TWO THOUSAND ONE HUNDRED EIGHTY"      // no tail
a real check                "TWO THOUSAND ONE HUNDRED EIGHTY AND 00/100"
```

A check **always** writes the centavo tail — `AND 00/100`, `AND NO/100` — because a blank there is where a
fraud gets written in. Our speller stops at the peso. So **every check for a round peso amount** — which is
most of them — would have been reported as disagreeing with its own figure, on a warning line the owner is
meant to trust.

`normWords` now drops a ZERO tail from either side (`AND 00/100`, `AND NO/100`, `AND 0/100`) and keeps a
non-zero one, since `AND 54/100` is part of the amount. Tested both ways: 54/100 must still match 54/100 and
must not match 45/100 or 00/100.

The mismatch line also reads in pesos now — *"Check is for ₱20,827.37 but this PO's net is ₱2,160.54"* rather
than bare decimals.

## 2026-09-03 · The AI reads the check, and the check number finds the PO

Owner, with a photo of a real check to practise on:

> *"1. show check number below attach check button and make the number searchable using search bar.
> 2. This is a check reading practice, train the AI reading feature to read the uploaded check —
> a. Account No. is 003718007033 · b. Account name is Aerovent Fans and Blowers Manufacturing ·
> c. Check No. is 0000486722 · d. Pay to the order of is the supplier's name · e. Date 10-17-2026 is the date
> of check clearing · f. Pesos sign is the amount in number · g. Pesos line is the amount in words."*

Pass 2, on the photos pass 1 started collecting. **"Train" here means prompt, not fine-tune** — the seven
rulings above ARE the training, written into `src/app/api/ai/read-check/route.ts` field by field, and pinned
in `voucher-check.test.ts` against that exact check.

### Two of the seven rulings carry real weight

**(e) The DATE box is the CLEARING date, not the issue date.** Terms suppliers here are paid by PDC, so the
date printed on the check is weeks or months ahead. Read as an issue date it would put every payment in the
wrong month — so the prompt says so twice, and says a future date is normal and must be read as printed.

**(f) and (g) are read INDEPENDENTLY and never reconciled by the model.** A check carries its own cross-check
on its face: the figure in the peso box and the words on the PESOS line say the same thing twice. If the model
is allowed to make one agree with the other, that check is destroyed and a misread digit comes back as a
confident wrong answer. The prompt forbids it; the system compares the two itself with our own
`pesoAmountInWords`, so a disagreement surfaces as a warning instead of a silent error.

### The read is cross-examined, not trusted

`checkIssues()` — pure, whole-table test — takes what the AI returned and argues with it:

| | |
| --- | --- |
| **(b) account name** | must be **us**. A check drawn on someone else's account attached to our PO is the wrong photo, or worse |
| **(d) payee** | must be this PO's supplier |
| **(f) amount** | must be the PO's **net** (gross less EWT) — what the check is actually written for |
| **(g) words** | must spell the figure |
| **(c) check number** | must not already be recorded on another PO |
| confidence | below 0.7 says so rather than pretending |

Every finding is **reported, never enforced** — the same ruling as pass 1: required, but not a gate. A misread
photo must not be able to stop a supplier being paid.

Two normalisation bugs the practice check found on its own:

- `sameCompany` compared **"AEROVENT FANS & BLOWERS MANUFACTURING"** (config) against **"AEROVENT FANS AND
  BLOWERS MANUFACTURING"** (the bank's print) and said *not us* — so **every one of our own checks** would
  have been flagged as drawn on a stranger's account. `&` now becomes `AND` before punctuation is stripped.
  While there: only the legal form (INC / CORP / CO / LTD) is dropped, not "TRADING" or "ENTERPRISES", which
  are what tell two suppliers apart.
- Our speller hyphenates — `TWENTY-SEVEN` — and the check does not. Without ignoring that, a correct check
  reads as a mismatch.

### Where the number shows, and how it is found

The check number now sits **under the Attach check button**, with the payee, the amount and the clearing date
beneath it, and any disagreement in amber under that. It is **searchable in the Purchasing search box**
alongside the PO number, in every section — combined POs, order groups, department requisitions,
replenishments and the Completed list. `textMatch` already ignores separators, so typing `486722` finds
`0000486722`; the duplicate test goes further and drops leading zeros, because the padding is a printed field
width, not part of the number.

Uploading runs the read immediately — a number nobody has to type is the entire point — but the file is
**attached first and read second**, so a failed read (no API key, no credit, a bad photo) leaves the photo in
place with a *Read check* button rather than losing it. `AI_CHECK_READ_LIMIT = 3` per PO, with the Admin and
the **Payment Approver** exempt: they authorise the money, so they are never locked out of looking at it.

## 2026-09-03 · A photo of the check, on the PO it paid for

Owner: *"I would like accounting role to attach or upload picture of check in this location (right side of Print
PO & 2307 button) for future reference."* — and, on the two questions that followed:

> *"Should attaching a check be required before 'Voucher & Check Signed'? — **It is required, but not a gate.**
> Admin should be notified if not attached. **Check is required for suppliers that give terms to us.**"*
>
> *"Who can upload? — **Accounting, Payment Approver and Admin.**"*

Pass 1 of two. This one collects the photos; the AI reading of them comes next, and cannot be built first — a
prompt that reads a check can only be tuned against real checks, which is what this ships to gather.

### "Required, but not a gate"

Nothing here refuses a step. The only consequence of a missing check is an amber **Check not attached** badge on
the PO row and a *Attach the check photo* task in My Dashboard for the admin, Accounting and the Payment
Approver. A gate would stop a supplier being paid because nobody had taken a photo yet, which is a worse failure
than the one it prevents.

### Which POs are chased

Two conditions, both the owner's, in `src/lib/voucher-check.ts`:

| | |
| --- | --- |
| the supplier **gives us terms** | we pay them later, by check — a cash purchase has no check to photograph |
| the PO has reached **Voucher & Check Signed** | before that there is nothing to photograph, and a flag nobody can clear is a flag everybody learns to ignore |

**"Gives us terms" is a flag on the SUPPLIER**, not a reading of the PO's payment-terms remark. That remark is
free text — *"30 days upon delivery"*, *"Payment via Cash / GCASH / Online banking"*, *"50% DP, 50% on
delivery"* — and guessing from it is how you end up silently right most of the time and wrong on the deals that
matter. Whether a supplier gives us terms is a fact about the supplier, so it is stored as one: a **Gives Terms
(yes/no)** column on the admin Suppliers page, in the add form, the row editor, the detail panel, and the
Excel/CSV template both ways.

### A trap in the supplier import, closed on the way in

The header matcher's `remarks` aliases include `"terms"` and `"payment terms"`, with a `contains` fallback. A
`Gives Terms (yes/no)` column contains "terms" — so Remarks would have eaten it, the import would have reported
success, and **every supplier would have read "Cash"** with nothing to show anything had gone wrong. The whole
feature keys off that flag.

So the yes/no columns are now claimed **first** and their indices are off-limits to the free-text search, and
`terms` gets a deliberately narrow `contains` fallback (`"gives terms"`, never a bare `"terms"`, which would
also swallow a genuine *Payment Terms* remark column). The matcher moved out of the client component into
`src/lib/suppliers.ts` as `mapSupplierHeaders` so it could be asserted at all — `suppliers.test.ts` pins our own
template, the trap, and the *Payment Terms*-is-still-Remarks case that the fix must not break.

### Where it lives

`PurchaseRequest.voucherCheckDocs` (migration `0050`, an ADD COLUMN — no table, so no RLS block). On a combined
PO the file rides on the **anchor** request, which is right: one check is written per PO, not per member
request. The dashboard notification groups by batch id and reports the anchor, so a four-request combined PO
asks once, not four times.

The control sits to the right of *Print PO & 2307* in both places that button appears — the combined-PO card in
Purchasing and the individual chain row — because a single-request PO is the common case and a flag nobody can
clear from the screen they are looking at is not a reminder, it is noise.

`voucher-check.test.ts` asserts the upload permission for every role at once, including the three who are
closest to the money and still may not attach one (Purchaser, Plant Manager, Logistics Head), and walks the
whole status chain for both a terms and a cash supplier.

**Not done, deliberately — pass 2:** `/api/ai/read-check`, reading payee / amount in figures *and* words /
check number / date / bank off the photo and validating them against the PO's supplier and net amount, with
duplicate-check-number detection. It gets built once there are real photos to tune it against.

## 2026-09-03 · JayR Basal could not see his own commission — three gates, one wrong assumption

Owner: *"show commissions tile at the right side of orders tile for JayR Basal, it should be same as other sales
role."*

JayR is an **ENGINEER** who holds *Sales Head* and *2nd Quality Inspector* and is ticked *Credit as salesperson*.
He earns the 0.25% override. Every gate between him and it was keyed on `role === "SALES"`:

| | |
| --- | --- |
| the **nav** | his 2nd-QC role hides `/commissions`, so the tab was gone |
| the **page** | `canView = canSeeAll \|\| role === "SALES"` → *"You don't have access to sales commissions"* |
| the **tile** | `seesCommissions = … \|\| role === "SALES"` → never rendered |

Three separate inline gates, each individually reasonable, all making the same wrong assumption: **that earning a
commission and having the SALES base role are the same thing.** They aren't — that is the entire point of the
*Credit as salesperson* flag and of the Sales Head role, which earns an override without selling anything.

### The rule now lives in one place, with a grid

`src/lib/commission-access.ts` — `earnsCommission()` and `commissionAccess()`, pure functions over
(admin, base role, workflow roles, salesPersonnel). Exactly the shape `catalogue-access.ts` took after the same
class of bug, and for the same reason: inline gates are what made the blast radius invisible.

`commission-access.test.ts` asserts every role at once, JayR's exact combination included — Engineer + Sales Head
+ 2nd QC + credited — alongside the people who must stay out (a plain Engineer, a Warehouseman, a 2nd QC on its
own). Two invariants ride along: someone who only *earns* never gains `canSeeAll`, and **holding a hiding role
never removes access someone has earned**.

The nav gets one override, `sales_head: { show: ["/commissions"] }`, because a role's `show` beats another role's
`hide` — the Sales Head keeps the page their own payout lives on whatever else they hold.

### A real bug the harness turned up on the way

Standing a harness Engineer up in JayR's shape, the tile read **₱0.00** — and it should not have. The override's
payout record was being matched by **deal alone**, not by who is owed:

```ts
const rec = payout.get(`q:${d.refId}:override`);   // whose override?
```

So when the Sales Head seat changed hands, the new head inherited the previous head's *paid* marks and was shown
zero for money they were genuinely owed. Now the record must also match `salespersonId`. With the fix the same
viewer reads **₱11,160.73 · 7 approved**.

That would not have surfaced from the owner's request at all — it needed a second Sales Head to exist, which only
happened because the harness had one already.

**A limitation left standing, deliberately:** `Commission` is unique on `(quotationId, kind)`, so only ONE
override payout row can exist per order. If a head changes seats *and* the new head is then paid, that upsert
overwrites the record that the previous head was paid. Fixing it properly means `(quotationId, kind,
salespersonId)` and another migration; with one Sales Head at a time it cannot bite, so it is written down rather
than shipped unasked.

### Checked as JayR's exact shape

Nav shows Commissions · tile reads **₱11,160.73 · 7 approved · release Sep 15** · the page opens and shows **only
his own two override cards** (₱4,464.29 + ₱6,696.44 = the tile) · no payout panel · the cash-voucher URL **404s**
for him, because a salesperson must not print their own voucher.

The role harness reports the same capability table as before.

## 2026-09-02 · One cash voucher per salesperson, not one per order

Owner: *"voucher creation for release of commission is per sales personnel. Total every approved inquiry and make a
single cash voucher per sales personnel."*

Until now the only way to release a commission was **Mark paid**, one order at a time. A salesperson owed four
August deals and a September one got five clicks and no document. Money leaves the company as a voucher, so the
system now produces one.

### A sibling of the purchasing voucher, not a change to it

`purchase-voucher.ts` is Phase 4 and frozen, and it pays *suppliers*. `commission-voucher.ts` pays *staff*. They
share exactly one thing: the **system voucher counter** (`cash_request_counter`, admin-set), so every cash voucher
the company issues — purchasing, cash request or commission — draws from one sequence and two vouchers can never
carry the same number. Maps and registries are separate. The printed sheet is the same layout: red auto-number,
Paid to, PARTICULAR / AMOUNT grid, amount in words, three signatories.

### What makes a voucher's identity

Not the salesperson — the salesperson **plus the exact set of commissions covered**. A voucher printed today and
another printed next month, after two more clients have settled, describe different money and take different
numbers. That is why the deal keys are in the selection key.

Which also means the number shown on the payout panel disappears when the set changes: a voucher printed before a
sixth client paid no longer describes what is owed, and saying "No. 0000501" against a different total would be
worse than saying nothing.

### Viewing is free; printing claims

Same rule as the purchasing voucher, and worth restating because it is the part that silently burns numbers if
got wrong. Verified: **three views left the counter at 501** and the sheet read *"(assigned when printed)"*;
printing took it to 502; **reprinting reused 0000501 and did not advance it.**

### Checked end to end

Willy Ho, Sales Head, owed six overrides spanning three release months and two source salespeople:

```
No. 0000501   Paid to: Willy Ho
  DES-PAID-AUG03  · 0.25% override on Sam Sales  · rel. Sep 15, 2026     1,339.29
  DES-PAID-AUG28  · 0.25% override on Sam Sales  · rel. Sep 15, 2026     1,339.29
  SEED-A-700K     · 0.25% override on Sam Sales  · rel. Sep 15, 2026     1,562.50
  DES-PAID-SEP20  · 0.25% override on Sam Sales  · rel. Sep 30, 2026       892.86
  DES-PAID-OCT02  · 0.25% override on Sam Sales  · rel. Oct 15, 2026       892.86
  SEED-D-TERMS-2M · 0.25% override on Admin Ana  · rel. Oct 15, 2026     4,464.29
                                              TOTAL Php                 10,491.09
  "TEN THOUSAND FOUR HUNDRED NINETY-ONE AND 09/100 PESOS"
```

One voucher, six commissions, three months. Each line names the order, the client, the rate it was earned at and
the date it was released on, so the total is auditable back to the individual rows below it.

**Mark voucher paid** then wrote all six payout records in one action — 1 override row before, 7 after — Willy
dropped off the payout panel, and the Paid-out tile moved by exactly ₱10,491.09. The set is recomputed server-side
at the moment of settlement, so what gets paid is what is owed then, never a stale list posted from a browser.

### One thing caught by looking

The panel was rendering for **Sales** viewers too, with a "Cash voucher" button that 404s for them — the voucher
page is Accounting / Payment Approver / admin. The panel is now gated to the same audience; a salesperson still
sees their own totals on the month cards and the dashboard tile. Confirmed: Sales sees no panel, and opening
another rep's voucher URL directly returns **404**.

No migration — the registry is an AppSetting, like the purchasing one.

## 2026-09-02 · The override becomes an allow-list — named people, not "everyone who qualifies"

Owner: *"JayR Basal can have a 0.25% cut from Desiree Enigo, Kurt Calucin, May-Ann Asong sales. We will add more
sales if needed"* and *"JayR Basal do not have 0.25% cut from Flor Gil sales."*

The override shipped yesterday paid on **every** qualifying salesperson. It now pays only on the ones named — and
"we will add more sales if needed" is the requirement that decided the design: this had to be something the owner
can change without a deployment.

### A second role, on a screen that already exists

`override_source` — chip label **"Counts toward override"** — sits beside *Sales Head* in Admin → Workflow roles.
Tick a salesperson, the Sales Head earns 0.25% of their qualifying months; untick them and it stops. No new screen,
no new table, no migration; the roles manager renders a chip per role straight from `WORKFLOW_ROLES`.

### Empty means nobody, and it says so

The list is an **allow-list**, so an empty one earns the Sales Head nothing. That is the safe direction: defaulting
to "everyone" would quietly pay an override on exactly the person the owner just excluded, and nobody would see it.

But a silent zero looks like a bug, so when a Sales Head is assigned and nobody is ticked, the Commissions page
shows an amber banner naming the setting and linking to it. It disappears the moment someone is ticked.

### Checked on screen

Willy Ho as Sales Head (he sells nothing himself), Sam Sales and Admin Ana ticked, **Rey Gil deliberately not**:

| | |
| --- | --- |
| nobody ticked | banner shown, **no override cards at all** |
| Sam + Ana ticked | override cards of **₱6,696.44** (6 rows, all "sold by Sam Sales") and **₱4,464.29** ("sold by Admin Ana") |
| Rey Gil, not ticked | his August still **Qualified**, still earns **his own ₱30,900** at 1.5% — and contributes **zero** override rows |

That last row is the whole point: being off the list costs the salesperson nothing. It only means their months do
not feed the Sales Head.

Five new tests, named for the owner's people, including the one that matters — Flor Gil qualifies, is paid her own
1.5%, and appears nowhere in the head's override.

## 2026-09-02 · "Notify Client — Order Ready" refused an order it had just ticked green

Owner: *"error when notify client is pressed"* — order AFBM00003247J, a bought-in office pick-up, all three Phase 2
steps ✓, button enabled, and a wall of Next.js boilerplate underneath it.

**Approved by the owner before editing** (Phase 2 is frozen).

### One rule, two spellings, and they had drifted

| | The test it used |
| --- | --- |
| the ✓ ticks and the enabled button (`page.tsx:866`) | `isDeptRequisition(pr)` — `kind === "department"` **or `mrfId != null`** |
| the server (`actions.ts:1358`) | `kind: "department"` |

An **MRF-escalated** purchase request is created with `mrfId` set and **no `kind`**, so it takes the schema default
`"order"`. It satisfies the button and is invisible to the server. On an order whose goods were bought through an
MRF-raised request rather than the auto-filed bought-in one, every tick goes green and the server says no.

Reproduced before touching anything: a department requisition parked at `APPROVED` plus an MRF request at
`PURCHASED` → three ✓, button enabled, `Error: The Purchaser must buy the goods before notifying the client.` at
`actions.ts:1360`, order still at `released`. Exactly the owner's screenshot.

The fix is not "add `mrfId` to the query" but to stop having two spellings of one rule. `DEPT_REQUISITION_WHERE`
now sits directly beneath `isDeptRequisition` in `lib/purchasing.ts`, and `purchasing.test.ts` asserts **both**
against the same truth table — including the MRF row, which is the assertion that would have failed while they
were out of step. The shape is pinned too: a third condition added to one side and not the other fails the test.

### Next.js was eating every explanation

The action said *"The Purchaser must buy the goods before notifying the client."* The user saw *"An error occurred
in the Server Components render. The specific message is omitted in production builds…"* — because **Next.js
replaces anything thrown inside a server action in production**. The sentence that would have let the owner
diagnose this in ten seconds never left the server.

`notifyClientBoughtInOrder` now **returns** its refusals (`{ error }`) instead of throwing them, and the panel
renders what comes back. The `catch` stays for genuine crashes, which can still only arrive that way.

Verified by forcing a refusal — advancing the order between the render and the click — and reading the screen:
**"The order isn't awaiting client notification."** Not boilerplate.

**This applies to every server action in the app, not just this one.** Every `throw new Error("…")` in
`orders/actions.ts` and its siblings is invisible in production today. Converting them all is a bigger job; this
entry is the note that it is worth doing.

### Checked

The MRF-purchased order now advances to *Awaiting final payment* with no error; a genuine refusal shows its own
sentence; 187 tests pass; the role harness reports the same capability table as before.

### One thing found and deliberately left

`page.tsx:820` casts `pr.items as string[]` unchecked and hands it to `withSpecDetail`. A purchase request whose
`items` JSON is not an array of strings crashes the **whole order page** with `v.toLowerCase is not a function` —
I hit it with a malformed fixture while building the repro, not with real data. It is one bad row away from taking
an order page down, and it is outside what the owner approved here.

## 2026-09-02 · The books open on 1 August 2026, and the Sales Head's override answers to nobody's target but the rep's

Two rulings from the owner, one confirming behaviour and one changing it.

### 1. The override does not depend on the Sales Head's own target

*"If incase JayR Basal was not able to meet the 1 million pesos target, Basal will still get the 0.25% cut from
every sales role who meet the target."*

Already true, and true for a structural reason worth naming: `withOverrides` reads **only the source rep's**
month (`g.qualifies`) and never the head's. There is no code path in which the head's own selling could gate it.
That is now said in a comment where the condition lives, on the page, and in three tests — the strongest being
the one that asserts the override is **numerically identical** whether the head sold ₱0 or ₱5,000,000 that month.

Proven on the running app in the bluntest available way: **Willy Ho, who has sold nothing at all**, was made
Sales Head and earned ₱11,846.44 across 10 August rows and ₱4,464.29 in September — with no card of his own,
because he has no sales of his own.

### 2. Commissions start on 1 August 2026 — hidden, not deleted

*"Show Sales order from August 1, 2026 onwards only and get and show the sales commission from that date onwards.
Hide but do not delete all sales transactions and sales commissions before August 1, 2026."*

`SALES_START_YMD` drops any sale recognised (rule 2) before that Manila day.

**The placement is the whole point.** The filter runs *before* grouping, not after. Dropping the deals afterwards
would leave a July sale counting toward a month's ₱1,000,000 target while contributing no commission — a target
met on money the books are not supposed to see. Verified with a seeded July month of **₱2.8M, fully paid**: it
would have qualified handsomely, and it produces exactly **zero rows**. A ₱500k deal dated **31 July** is gone
too; the boundary is inclusive of 1 August and nothing else.

Nothing is deleted. Pre-August sales, and any `Commission` payout rows already written against them, sit
untouched; move the date back and they reappear.

### Scoped to commissions on purpose

The owner chose this over the wider options. A July order still in production, awaiting delivery or awaiting
final payment stays fully visible and workable on Orders, the WON report and the P&L — only its *commission* is
out of scope. Hiding it everywhere would have taken in-flight July work away from production and collections,
which is a different and much worse thing than closing the commission books.

This reverses an earlier judgement call recorded in this log — that commissions should never be date-gated,
because "a commission is money someone earned, not an alert to be silenced". That reasoning was about the *alert
go-live* gate and still holds for it; this is a deliberate opening balance for the commission scheme, set by the
owner, and it is a separate constant precisely so the two cannot be confused.

Six new tests (180 in the suite).

## 2026-09-02 · The Sales Head's 0.25% override — and the unique constraint that said one sale owes one person

Owner: *"For JayR Basal, add 0.25% from each sales who were able to meet the target. Commission Amount will be net
of VAT."* Two rulings confirmed alongside it: the 0.25% is **on top of** the rep's 1.5% (the rep's payout is
untouched; the company pays 1.75% on an overridden sale), and it is earned on **other** people's sales only — the
head still takes 1.5% on anything they sell themselves, with no override stacked on it.

### A role, not a name

`sales_head` is a workflow role, assignable in Admin like every other. A name in the code breaks the day JayR
changes seat, and there is already a screen for handing out roles.

### ⚠️ Migration 0049 must be run in Supabase

`Commission.quotationId` was **UNIQUE** — one payout record per order. That was true right up until this rule:
an overridden sale owes **two** people. Uniqueness moves to `(quotationId, kind)`, with `kind` being `base` (the
rep's 1.5%) or `override` (the head's 0.25%); same for counter sales. Existing rows default to `base`.

Two knock-on details worth knowing:

- Dropping a single-column `@unique` turns Prisma's relation from 1:1 into 1:many, so `Quotation.commission`
  became `commissions`. Prisma refused to generate until that was fixed — a good error.
- Prisma had created those uniques as **indexes**, not constraints. The migration drops both spellings
  (`alter table … drop constraint if exists` *and* `drop index if exists`), which is what made it apply cleanly.

**Until the migration is run the override cannot be paid out** — the row has nowhere to go. Everything else keeps
working.

### Where the override is computed, and why a Sales Head's query is not narrowed

A rep's page narrows the quotation query to `preparedById`, so no other rep's deals are ever loaded. **That cannot
be done for a Sales Head**: their 0.25% is derived from other people's qualifying months, so those deals have to
be present. That is the point of the role rather than a leak — but it is a deliberate exception, so it is one
named `scopeToRep`, with the narrowing still applied to everyone else, and the non-head months filtered back out
before the view leaves the function.

One override row is created per **approved** base deal. That single condition carries both halves of the owner's
rule — the source month cleared ₱1,000,000, and the client has fully paid — and it makes the override release on
exactly the same date as the commission it rides on.

### The override is a separate card, not extra rows on the head's own

Rule 1's quota is about what a person **sold**. An override row is somebody else's order, so counting it toward
the head's own ₱1M would be wrong, and showing "₱1,000,000 short" on a card made entirely of other people's sales
would be nonsense. So groups are keyed `person × month × kind`, an override card carries `monthGross` 0 and no
quota badge, and each row names who sold it.

### Checked on live-shaped data

Rey Gil made Sales Head, with his own qualifying August (₱2.18M) alongside Sam Sales' (₱3.5M) and Admin Ana's
short one (₱810k):

| Card | What it shows |
| --- | --- |
| Rey Gil · August | his own 4 sales at **1.5%** → ₱30,900 — **no override on his own** |
| Rey Gil · **Sales Head override** · August | 6 rows at **0.25%**, each "sold by Sam Sales" → ₱6,696.44 |
| Rey Gil · **Sales Head override** · September | ₱4,464.29 = 0.25% of Admin Ana's ₱1,785,714.29 terms deal |
| Admin Ana · August (₱190k short) | contributes **nothing** to the override |
| Sam Sales · August | earned **₱40,178.56 — unchanged**; the override took nothing from him |

Release dates on every override row match the rep's row exactly (15 Sep, 30 Sep, 15 Oct).

And the constraint change, proven end to end: order **2941J** now carries two payout records — ₱4,017.86 to Sam
Sales at 1.5% and ₱669.64 to Rey Gil at 0.25% — marked paid independently, which the old schema could not store.

Nine new tests; the role harness reports the same capability table as before.

*(The harness's own guard earned its keep on the way: a stale `.next` in its worktree made every page 500, and it
printed "Every page refused — that is the server, not the policy" instead of a table of false negatives.)*

## 2026-09-02 · The release calendar, pinned month-shape by month-shape

Owner: *"commission release is 15th and 30th of the month. If there is 31st in the month, pay on 30th. If there is
no 30th, let us say 29th or 28th, pay on 29th or 28th whichever is applicable."*

`payoutDateFor` already did exactly this — `min(30, last day of the month)` is that whole sentence — so nothing
changed in behaviour. What changed is that it is now **asserted**, because the test that appeared to cover it did
not.

### The test that looked like it covered this, and didn't

*"rolls to the 30th from the 16th onward"* used **September**, a 30-day month. In a 30-day month the 30th is both
"the 30th" and "the last day", so the test passed under either rule and proved neither. The 31-day case — the one
the owner just named — was never asserted at all.

The release days are now a table over every shape a month can have:

| Month | Releases |
| --- | --- |
| January, August (31 days) | 15th and **30th** — never the 31st |
| April, September (30 days) | 15th and 30th |
| February | 15th and **28th** |
| February, leap year | 15th and **29th** |

Each row checks the 1st and 15th land on the 15th, the 16th and the release day itself land on the second release,
and that the second release is never past the 30th nor past the month's own end.

### The one case the wording doesn't reach: money that arrives on the 31st

Both of that month's releases have already gone by, so it catches the next cycle — 31 Oct → 15 Nov. The 30th
cannot pay out cash that had not arrived by the 30th. Called out in its own test rather than left as a surprise.

The page now says the same thing out loud: *"A month with 31 days releases on the 30th; February on the 28th (29th
in a leap year)."*

## 2026-09-02 · A month's commissions cannot be released inside that month

Owner, on Desiree Enigo's August card: *"Desiree meet the target on August 2026, commission release start should be
September 15, 2026 onwards until every client who purchased in August 2026 has paid. Amount will automatically add
in every month Desiree meet the target."*

Her card was showing releases dated **Aug 11, Aug 15, Aug 30** — inside the very month being earned.

### The defect was a missing floor, not a wrong calculation

`payoutDateFor` only ever looked at one thing: the day the client's money landed. Paid 3 August → next release
15 August. Correct in isolation, wrong in context — **because rule 1's ₱1,000,000 target is a fact about a
finished month.** On 15 August the August total is still being added to. Paying against it is paying against a
number that isn't final.

So each deal's release is now the **later** of two dates:

```
release = max( next 15th/30th after full payment ,  15th of the month AFTER the sales month )
```

Desiree's August, worked through — the floor holds the early payers and the trickle carries the rest:

| Client paid in full | Release |
| --- | --- |
| 3 August | **15 September** ← floor |
| 28 August | **15 September** ← floor |
| 20 September | 30 September |
| 2 October | 15 October |

That is *"September 15 onwards until every client who purchased in August has paid"*, exactly.

### It does not disturb the original example

The owner's first worked example — *"full payment on September 1, 2026 → commission payment September 15, 2026"* —
gives the same answer under both readings (own = 15 Sept, floor = 15 Sept). It was always consistent with the
floor; nothing in the earlier rules had to be re-decided.

### Why the floor is the 15th of the next month, not the month's own last release

A 30-day sales month would otherwise release on its own 30th — the final day of the month it is earned in — while
a 31-day month waited for the 15th. Same rule, different answer depending on the calendar. The floor is
`firstReleaseForMonth`, uniformly the 15th of the following month, so August, September and February all behave
the same way.

### Checked on screen

Four deals in one qualifying August, clients settling on 3 Aug, 28 Aug, 20 Sept and 2 Oct, produced exactly the
table above. The month footer reads **"Next release Sep 15, 2026"**, and a previously-seeded deal that used to say
*Release Aug 30* now says *Release Sep 15*. Six new tests pin it, including the invariant that no release ever
falls inside its own sales month whatever that month's length.

Commissions already **paid** keep their record — a payout is history, not a recalculation.

## 2026-09-02 · A Commissions tile on My Dashboard, showing each salesperson only their own

Owner: *"In sales Role Dashboard, put a tile at the right side of the orders tile, name the tile as Commissions.
Commissions will appear only to specific sales. For example, JayR Basal sales record and commissions will appear
only to JayR Basal account."*

### The privacy rule is in the query, not the render

The tile asks `buildCommissions({ salespersonId: user.id })` for a salesperson, so the engine's quotation query
carries `where: { preparedById }` and **no other rep's deals are ever loaded**. That is deliberate: filtering a
full list after the fact would put every salesperson's earnings in the same server response, one bug away from
being rendered. Accounting, the Payment Approver and admins — who already manage payouts — get the unfiltered
figure, the same number as the Management Dashboard's tile.

Verified as three different people on the same data:

| Viewer | Tile |
| --- | --- |
| Sam Sales (SALES) | **₱4,017.86** · 1 approved — his own, and only his |
| Rey Gil (Payment Approver) | **₱61,703.57** · 6 approved — the whole figure |
| Admin Ana | **₱61,703.57** · 6 approved |

Sam's commissions page likewise shows one card, his own August. The only other name on it is *"Paid · Admin Ana"* —
who released the money, not another rep's earnings.

### Three things the first attempt got wrong, all caught by looking

**1. The tile vanished for the very people it was for.** The tile row renders on
`data.byArea.length > 0 || manualReconCard` — a salesperson with nothing pending has an empty `byArea`, so the
whole row, and with it the new tile, silently disappeared. It only showed up because the harness's Sam Sales had
no pending tasks. `data.commissions` is now part of that condition.

**2. It truncated its own figure to "₱4,0…".** The row is `lg:grid-cols-7`, sized for a one- or two-digit count;
a peso amount does not fit in ~150px. The tile is `col-span-2`.

**3. Two tiles labelled COMMISSIONS, side by side, with different numbers.** Admin and Accounting already have a
task-area tile counting *"Mark commission paid"* actions. Next to a money tile of the same name it reads as a
bug — and the numbers legitimately differ, because the task feed passes the go-live / notification-baseline gate
and the money deliberately does not. The task area is now **Commission payouts**, which is also what its rows say.

### A release date in the past is not a promise

Both tiles said *"release Jul 15"* for a date two months gone. The earliest pending release usually IS past — that
is what makes it pending. Both now read **"due since Jul 15"** once the date has passed.

The role harness reports the same capability table as before.

## 2026-09-02 · VAT on the commission base: the rule written down, and the mode that isn't what it says

Owner: *"if order is VAT inclusive, deduct vat amount to sales commission. If order is VAT Exclusive or Zero Rated
do not deduct VAT amount to sales commission."*

Three of the four VAT presentations already behaved that way — `netOfVat` deducts via
`vatModeChargesOutputVat`, the same predicate the P&L and the Sales Summary use. **The fourth is a trap worth
naming.**

### "VAT exclusive (+12%)" is labelled exclusive and behaves inclusive

The quotation offers four options, three of which begin with the words *VAT exclusive*:

| Option | What the client pays | Contains VAT? |
| --- | --- | --- |
| VAT inclusive | the entered price | **yes** |
| VAT exclusive **(+12%)** | net **+ 12% on top** | **yes** |
| VAT exclusive (÷1.12) | the net; no VAT line | no |
| VAT exclusive zero rated | the entered price | no |

Read by its label, "+12%" falls under *VAT Exclusive* and would take no deduction. Read by what it does, it is
VAT inclusive with the VAT shown on its own line — the 12% goes to BIR either way. **Owner's call: it deducts.**
Paying 1.5% of that 12% would be paying commission on the government's share, and would make two identical deals
pay differently for a presentation choice.

That ruling is now written into `netOfVat`'s doc comment with the reasoning and an explicit *"do not swap it for a
name check on EXCLUSIVE"* — because the next reader will see three options starting with the same two words and
will be tempted.

### Asserted as a table, not four scattered tests

`sales-commission.test.ts` now walks all four modes in one loop, checking the base, whether VAT moved, and the
resulting commission. Widening or narrowing the rule moves a cell rather than leaving a case untested. The point
of the distinction, in one number: on a ₱1,120,000 invoice it is the difference between ₱16,800 and ₱15,000.

### Said out loud on the screens

A VAT-exclusive deal's base equals its gross, and a column repeating the same figure reads as a bug. So the
column is now **Commission base** (not "Net of VAT"), each row is stamped **LESS VAT** or **NO VAT CHARGED**, and
rule 6 on the page spells out the exception. The order page's Phase 6 card says the same thing about its own order.

### Checked on screen, one order per mode

Four ₱560,000 orders for one salesperson, one in each mode:

| Order | Gross | Base | 1.5% |
| --- | --- | --- | --- |
| VAT inclusive | ₱560,000 | ₱500,000 · less VAT | ₱7,500 |
| VAT exclusive (+12%) | ₱560,000 | ₱500,000 · less VAT | ₱7,500 |
| VAT exclusive (÷1.12) | ₱500,000 | ₱500,000 · no VAT charged | ₱7,500 |
| VAT exclusive zero rated | ₱560,000 | ₱560,000 · no VAT charged | ₱8,400 |

The three VAT-bearing modes land on the same ₱500,000 base for the same underlying deal — the invariant that says
the rule is right. Zero-rated keeps its full ₱560,000, which is the point of being zero-rated.

The role harness reports the same capability table as before: no screen moved.

## 2026-09-02 · Commissions by salesperson and month, and the six rules that decide them

The Management Dashboard's **Unpaid commissions** tile read **₱0.00**. It linked to `/commissions`, which listed
every closed order flat — no month, no quota, no sense of who had earned anything. The owner set out the rules the
company actually pays on, and this makes the system enforce them.

### The rules, and where each one lives

They are quoted verbatim at the top of the one new file, `src/lib/sales-commission.ts`, because a rule that is
paraphrased is a rule that drifts:

| # | Rule | How it is implemented |
| --- | --- | --- |
| 1 | more than ₱1M within the month | the salesperson's **month total, gross** — a quota on the group, not the order |
| 2 | down payment in the month (non-terms) / PO in the month (terms) | `saleRecognitionDate` — it already encoded exactly this split; no new date logic was written |
| 3 | fully paid, regardless of date | collected ≥ payable, dated by the **last** payment |
| 4 | released every 15th and 30th | the first release **on or after** full payment |
| 5 | automatically approve | clearing 1–3 *is* the approval — there is no button |
| 6 | 1.5% of gross sales less VAT | `netOfVat` then 1.5% |

Two of the six are per-month and four are per-deal. That is the whole reason the page is grouped **salesperson ×
month** rather than listed flat: rule 1 can only be answered by a group, rule 3 only by a deal.

**Two judgement calls the owner made**, recorded here so they are not re-litigated: the ₱1M is the **month's
total** (three ₱600k deals qualify; one ₱600k deal does not), and it is measured on **gross**, even though the
1.5% is paid on the net. So ₱1.05M gross qualifies and pays 1.5% of ₱937.5k.

### Entitlement is computed; the table only records the payout

The `Commission` row used to be the answer: written when the order closed, at 1.5% of **gross**, stamped with the
**close** month. Every one of those three is wrong under the new rules — the close month is not the sales month,
and a deal can be payable long before it closes.

So the row stopped being the source of truth. `buildCommissions()` recomputes entitlement from the confirmed sales
themselves — the same source the WON report and the P&L read — and the table is joined in for one field: whether
the money went out. `payDealCommission` upserts that row **at payout**, with the recomputed figures, so a revised
or late-paid deal can never pay yesterday's amount.

Four surfaces read that one engine now, and therefore cannot disagree: the Commissions page, the Management tile,
the finance-monitor card, and My Dashboard's "Mark commission paid" task. The last two were quietly wrong in a way
worth naming — they listed **every unpaid `Commission` row**, which exists from the moment an order closes, so
they offered Accounting deals nobody was allowed to pay yet.

### Rule 5 reaches the order page too

Phase 6's first step was *"Approve Commission Amount"*, signed by the Payment Approver. Under rule 5 there is
nothing to approve, so the step shows **"approved automatically — the rules are met"** and the flow opens on
*Prepare Commission Voucher*. The voucher, the budget release and the payout are untouched — still human, still
Accounting and the Payment Approver. The server gate moved with it: `uploadCommissionVoucher` now asks the engine,
not `wf.commission.approvedAt`, so the button and the action can't disagree.

The card's figures moved to match: **1.5% of sales less VAT** (with the base shown beside it) instead of 1.5% of
gross, and rule 4's release date instead of a flat "15 days after the sales month".

### One de-duplication, worth doing while here

`fileDocuments` carried an inline copy of `ensureCommissionRow`; the multi-batch close called the helper. Two
copies of the same computation, one of which would have been fixed and the other left behind — the single-batch
close now calls the helper too.

### Checked in the running app, not just typechecked

Seeded into the role harness and read off the screen:

- Sam Sales, August: ₱700k (last payment 1 Sept) + ₱500k still owing = **₱1.2M, Qualified**. The paid one earns
  **₱9,375** = 1.5% of ₱625,000, released **15 Sept**. The other reads *awaiting full payment, ₱400,000 outstanding*
  — and still counts toward the quota.
- Admin Ana, August: one ₱800k deal, **fully paid** — *₱190,000 short of ₱1,000,000*, earns **nothing**. The page
  still shows the date it *would* have released, so the shortfall is legible rather than mysterious.
- Admin Ana, September: a **terms** client, ₱2M, dated *PO submitted* 2 Sept, paid 20 Sept → **₱26,785.71**,
  released **30 Sept**.
- **Mark paid** on a deal with no `Commission` row: created one, recorded ₱9,375 on base ₱625,000 for month
  `2026-08`, and moved Payable ₱36,160.71 → ₱26,785.71 and Paid ₱0 → ₱9,375.
- The Management tile now reads **₱36,160.71 · 2 approved · release Sep 15** — the same figure as the page it links to.

21 tests pin the rules (`src/lib/sales-commission.test.ts`), including the ones a calendar gets wrong: the 31st of
a long month rolls to the next 15th, December rolls into January, and February's second release is the 28th (29th
in 2028) because it has no 30th.

### One thing deliberately not done

The go-live alert gate is **not** applied to commissions. It exists to silence a pre-launch backlog of *alerts*;
a commission is money someone earned, and hiding it because the deal predates the launch date would quietly
under-pay them.

## 2026-09-01 · The rating-power check, run: no unit error anywhere, two real defects

The owner ran `scripts/sql/rating-power-check.sql` against the live catalogue and sent the output: **295 models,
38,210 rating rows.** The verdict, and the three things worth acting on.

### The conversion is right. Nothing needs multiplying by 0.7457

Three independent lines say so.

**Direct.** `AV1225CEB` reads **0.682** live. A correctly-converted copy of the *same 219 printed cells*, loaded
into a throwaway database from `CEB Catalog SISW only.xlsx`, read **0.677**. Same data, same answer — and the
mis-converted copy read 0.505. The one model whose printed sheet is in the repository checks out exactly.

**Family consistency.** A conversion missed on some models but not others would blow a family's spread past
1.34×. It does not. Every family with eight or more members sits between **1.12× and 1.36×**:

| family | models | min | median | max | spread |
| --- | --- | --- | --- | --- | --- |
| CEB | 20 | 0.662 | 0.753 | 0.771 | 1.16× |
| DIDWCEB | 20 | 0.626 | 0.724 | 0.750 | 1.20× |
| CIEB | 17 | 0.482 | 0.552 | 0.575 | 1.19× |
| HPB | 17 | 0.690 | 0.814 | 0.814 | 1.18× |
| CMB | 15 | 0.570 | 0.632 | 0.638 | 1.12× |
| PRV · EWF · FAWF | 8 each | — | — | — | 1.19× · 1.18× · 1.17× |

Too tight to contain a mix of kW and BHP.

**The arithmetic filter is a trap, and worth naming.** Asking "which models land in 0.70–0.80 when multiplied by
1.34?" returns **63 candidates** — because 0.55 × 1.34 = 0.74, so anything near the middle of the distribution
qualifies. Nearly all of them sit *at or above* their own family median (AV3650CIEB reads 0.552 against a family
median of 0.552). Absolute thresholds cannot answer this question; **only the comparison to a model's own
siblings can.**

### The low readings are size, not error

Efficiency climbs with wheel size, monotonically at the small end of every family:

```
DIDWCFAB   900:0.38  1050:0.38  1225:0.52  1350:0.57  1500:0.57  1650:0.57
VAF       1200:0.49  1600:0.64  1800:0.66  2200:0.66  2400:0.65  2800:0.65
CMA       1281:0.53  1562:0.53  1912:0.62  2262:0.68  2612:0.68  2962:0.68
```

The eight models that read below 80% of their family median are, without exception, the **smallest sizes in that
family** — and ×1.34 does not lift them into family range anyway (0.377 → 0.506 against a median of 0.581). Small
fans really are less efficient. Not a defect.

### Two real defects, and one question

**1. `AV3650DIDWCFAB` — impossible, and off by a factor of two.** Peak 1.182: more air power out than shaft power
in. Against its family median of 0.581 that is **2.03×** — the signature of a halved power or a doubled airflow,
not a unit slip (a unit slip is 1.34×). 106 rows. This one is wrong and is being quoted from.

**2. `AV8075CEB` — imported twice.** 444 rating rows where **every** sibling in its group has exactly 222 — a
clean 2.00×. Duplicated rows do not move the efficiency check (the same numbers are simply present twice), so
nothing else would ever have noticed. `AV2400FAWFDD` (51 rows vs a family median of 29) and `AV3000FAWFDD` (48)
are looser candidates that may just have larger printed tables.

### The third-party question, answered from the code

The 37 low-reading models raised a question: *is motor sizing even applied to them?* The selector picks one of
**four** rules from a model's `specs`, and only the last divides by 0.75:

| rule | chosen when | motor comes from |
| --- | --- | --- |
| **fixed-speed** | `specs.fixedSpeed = true` | **nothing is sized** — `selectFixedSpeed` reads the unit's nameplate watts from `specs.power_w`, ignores the rating rows' power entirely, and returns `motorHp: 0` ("integral motor — rated in watts") |
| catalogue motor table | `specs.motorTable` | the MOTOR HP / MAX BHP column |
| catalogue row | `specs.propeller` + `specs.rows` | the MOTOR HP printed on the selected row |
| **BHP ÷ 0.75** | everything else | the AFBM rule |

So **if those models are `fixedSpeed`, their odd power column is harmless**: nothing sizes a motor from it, and
the watts shown come from a different field. Query 4 in `scripts/sql/rating-power-check.sql` prints which rule
each model falls under, which settles it in one look — and is worth reading beside query 1 generally, since a
model whose power column looks strange may be one the selector never sizes a motor from.

**3. The 37 third-party models** — `17CUG`, `12CGB15`, `12NSB`, `GSC`, `CK200` and the rest — read **0.107–0.591**,
far below any Aerovent family, and ×1.34 does not rescue them (0.107 → 0.143). That is the signature of
**electrical input watts** rather than shaft power: divide air power by a small motor's *input* and 10–25% is
exactly what you get. A different quantity, not a bad conversion. Worth the owner's word on whether motor sizing
(`BHP ÷ 0.75`) is applied to those at all — on an input-watts figure it would oversize.

`HPB` peaking at 0.813–0.814 is at the top of the believable band for static efficiency; an airfoil
high-pressure wheel can reach it and the family is tight, so it is noted rather than flagged.

### Two more queries

`scripts/sql/rating-power-check.sql` gains a **duplicate-rating-row detector** (rows vs distinct rpm/airflow/SP —
it finds `AV8075CEB`-shaped problems that the efficiency check is blind to) and a **single-model inspector** that
prints cfm / SP / rpm / kW / **BHP** / efficiency for one model, so its rows can be read straight against the
printed catalogue page. Both tested against a seeded database.
## 2026-09-01 · A query for the rating-power check, and the 0.75 HP ruling

Three answers from the owner. Two closed with a comment and a test; one turned into a tool.

### "Please explain more" — the rating-power check, now a query you can run

The worry: **`power_kw` is imported verbatim.** `src/lib/import/csv.ts` stores whatever the CSV says and nothing
in the repository converts BHP to kW, so a catalogue whose **BHP column was loaded straight into `power_kw`**
overstates every absorbed figure by `1 ÷ 0.7457 = 1.34×` — one to two motor frames, on every quote for that model.

Physics gives a free test, needing no reference to the printed catalogue:

```
air power a fan delivers = (m³/hr ÷ 3600) × Pa       [watts]
fan static efficiency    = air power ÷ absorbed power
```

If `power_kw` holds BHP, the absorbed figure is 1.34× too big, so **every efficiency reads 0.7457× too small**.
A backward-inclined wheel peaks around 0.70–0.80; the same data mis-imported peaks near 0.50–0.60.

`scripts/sql/rating-power-check.sql` prints, per model, the peak efficiency **as stored** beside what it would be
**if the column were BHP** — read the two and keep the believable one. Proved by loading 219 real 1225CEB cells
into a throwaway database twice, once each way:

| modelCode | rows | peak as stored | peak if BHP was copied |
| --- | --- | --- | --- |
| AV1225CEB-**BAD** (BHP → `power_kw`) | 219 | **0.505** ← too low for a BI wheel | **0.677** ← believable |
| AV1225CEB-**GOOD** (BHP × 0.7457) | 219 | **0.677** ← believable | 0.908 ← near-impossible |

The two columns swap places. Whichever row shows a believable peak in "as stored" is fine; a model that only
looks believable in the other column never had its conversion done. A peak above 1.0 is flagged outright — more
air power out than shaft power in.

The threshold is deliberately left to the eye rather than hard-coded: a forward-curve wheel legitimately peaks
lower than a backward-inclined one, so a fixed cutoff would cry wolf on CFAB.

### "yes, move to 1HP" — no 0.75 HP size

Put to the owner that the absence of 0.75 HP from `MOTOR_HP_LIST` is what sends 0.60 BHP (÷0.75 = 0.80) to a
**1 HP** motor. Answer: keep it that way. The 0.5 → 1 jump is now written at the list as the rule, and pinned:
`MOTOR_HP_LIST` contains no 0.75, `suggestMotorHp(0.6) === 1`, `suggestMotorHp(0.3) === 0.5`. Adding 0.75 later
would silently undo the ruling; now it fails a test first.

### 8-pole

Dropped at the owner's instruction. Not to be raised again until they do.

### "1 kw = 1.34 HP" — confirmed, and pinned

The owner confirmed the conversion the check is built on. It is what the code already uses:
`KW_PER_HP = 0.745699872`, so `kwToHp(1) = 1.3410`. Now stated in that direction in `units.test.ts`
(`1 kW → 1.34 HP`, `1.34 HP → 1 kW`) rather than only as `1 HP → 0.7457 kW`, because 1.34 is the number the
rating-power mistake hides behind: a BHP column loaded into `power_kw` overstates every absorbed figure by
exactly this factor.
## 2026-09-01 · The propeller catalogues: the Motor HP column is a fraction, and the reader could not read it

- **Owner:** *"catalog for ewf/ewfdd/prv/prvdd is in github… Look at the Motor HP column for motor HP to install."*

The engine already does exactly that — `selectPropellerRow` ends `const motorHp = chosen.hp`, straight off the
row, no ÷0.75 and no service factor. The problem was that the row never got that far.

### 422 printed rows, 1 of them readable

The four catalogues print **Motor HP as a fraction** — `1/4`, `1/3`, `1/2`, `3/4`, `1 1/2`, `7 1/2` — and print
the **Blade Angle** (and even the static-pressure column headers) as text. `selectPropellerRow` accepted a value
only when `typeof v === "number"`, so:

| | rows | usable as printed | usable once read properly |
| --- | --- | --- | --- |
| EWF · 8 sheets | 125 | 0 | 45 |
| EWFDD · WPD Direct Drive | 37 | **1** | 33 |
| PRV / PRVDD · 34 sheets | 260 | 0 | 144 |
| **all four** | **422** | **1** | **222** |

A row with an unreadable `hp` or `a` is skipped **silently**. Skip every row and `selectPropellerRow` returns
null, and a model that returns null is simply absent from the results — no error, no warning, nothing to notice.
Four whole product families could vanish from the selector and the only symptom would be that nobody ever quoted
one. (The 422→222 gap is mostly the documented **≤40° blade-angle rule**, which is untouched.)

### `catalogueNum`

One exported reader that takes a number written the way a catalogue writes it: `"1 1/2"` → 1.5, `"3/4"` → 0.75,
`"16"` → 16, a real number through untouched, and `null` for anything it cannot read — so a genuinely bad row is
still dropped. Applied to the propeller row table (`hp`, `a`, `rpm`, `bhp`) and to the catalogue `motorTable`
pairs, where a `"1/2"` HP entry would otherwise have reached `hpToKw()` as `NaN`.

**No selection rule changed.** The ≤40° blade angle, the rpm ceiling, "smallest motor that meets the duty", the
AFBM ÷0.75 for non-propeller fans, and the service-factor divisor the owner asked to keep are all exactly as they
were. This is only about being able to read the sheet.

### Proved against the owner's own file

`propeller-catalogue.test.ts` parses `EWF Catalog.xlsx` column for column and runs three duties through
`3600EWF`. It skips itself if the file isn't in the repo root, so moving the upload cannot break the suite.

| duty | selected row (as printed) | motor installed | BHP ÷ 0.75 would have said |
| --- | --- | --- | --- |
| 12000 cfm @ 0.125" | 35°, 757 rpm, 1.09 BHP | **1 HP** | 1.5 HP |
| 15000 cfm @ 0.125" | 35°, 954 rpm, 2.19 BHP | **2 HP** | 3 HP |
| 19000 cfm @ 0.125" | 35°, 1092 rpm, 3.26 BHP | **3 HP** | 5 HP |

**The owner signed these three off — *"this is the correct one"*** — so the test asserts them outright: blade
angle, rpm, BHP and installed motor, duty by duty. They are no longer a loose "the motor is some printed value"
invariant but a reference case with the owner's name on it, and any change that moves one of these nine numbers
has to be justified against that.

Every pick is a printed row, and the Motor HP column is a **frame size smaller** than the ÷0.75 rule every time —
which is the whole reason these families read their motor from the catalogue.

### The blade-angle rules, now stated rather than incidental

Asked directly and answered:

- *"if blade angle is more than 40 degrees, do not include in selection"* — already the rule
  (`if (angle > 40 || rpm > rpmCeiling) continue;`), and already held by two tests: one picks the 30°/3 HP row
  over a 45°/7.5 HP row that also meets the duty, one excludes the size entirely when only a 45° row could
  deliver. Across the four catalogues this bars **111 rows**. No change.
- *"should a row with no stated blade angle be selectable, or stay excluded?"* → **exclude.** Also already the
  behaviour — but only **incidentally**, as a side effect of `"—"` failing to parse. The 40 such rows sit on the
  EWF Level-1 sheets (13 of 21 on 2400EWF, 27 of 44 on 3000EWF); both sheets keep usable ≤40° rows either way.

The second one is now written down as a **rule** and pinned by a test: a row whose only failing is a missing
angle is not selected even when it alone meets the duty, and the same row with a 30° angle is. Without that, a
future improvement to `catalogueNum` — teaching it to read a dash, say — would quietly put 40 unquotable rows
back into the selector, and nothing would have objected.
## 2026-09-01 · The service factor stays in motor selection — a change made, then reverted on the owner's word

- **Owner's ruling, in two parts:** *"EWF / EWFDD / PRV / PRVDD do not follow such 0.75 division factor.
  Disregard service factor in motor selection. Some motors do not have SF or 1.0 SF only."*
  Then, shown what that would actually change: *"do not change this part. Follow the previous rule set."*

The first half confirmed existing behaviour — a propeller fan carrying a catalogue `motorTable` reads its motor
straight from the MOTOR HP / MAX BHP column and never touches ÷0.75. Nothing to do.

The second half looked like an instruction to remove the one place a service factor still sized a motor. It was
removed, the owner was shown the consequence in figures, and the owner reverted it. **This section exists so the
rule is not re-derived and "fixed" a third time.**

### The rule, as it stands and is to remain

Past the largest entry in a propeller fan's catalogue motor table, the fallback is:

```
motorAtLeastHp(bhp / serviceFactor)   // serviceFactor = 1.15
```

Dividing by the service factor sizes the motor on the assumption it may absorb 1.15× its nameplate continuously,
which is what a motor rated SF 1.15 is for. Removing the division makes the fallback pick a **larger** motor —
a fan absorbing **1.1 BHP** past its table would move from **1 HP** (1.1 ÷ 1.15 = 0.96) to **1.5 HP**. The owner
does not want that: **keep the divisor.**

`serviceFactor` therefore stays as it is — a `SelectionOptions` input, a `SelectionResult` field, and the divisor
in that one fallback. It is worth knowing that nothing in the app reads the result field today; it is carried for
display and for callers.

### Unchanged, and worth restating

- The AFBM **÷0.75** rule sizes every non-propeller fan (CEB and the rest).
- A propeller fan with a motor table reads its motor from the catalogue column — no ÷0.75.
- The full chain: catalogue cell → density correction (cancels at standard air) → kW→HP → round to 2 dp →
  **÷0.75** (non-propeller) *or* the catalogue motor column (propeller) → round **up** to `MOTOR_HP_LIST`.

## 2026-09-01 · The real CEB catalogue, checked against the selection engine

The owner uploaded **`CEB Catalog SISW only.xlsx`** so the motor-sizing question could be settled against real data
instead of the suite's synthetic fixture. No code changed — this is the arithmetic, recorded because its
conclusion points at the data pipeline rather than at the engine.

### The catalogue is sound

21 models, **4,826** (CFM × SP) cells carrying RPM and BHP. Fan static efficiency, computed cell by cell as
`(CFM × in.w.g. ÷ 6356) ÷ BHP`:

| | min | median | p95 | max | impossible (>100%) |
| --- | --- | --- | --- | --- | --- |
| 1225CEB … 982CEB, all cells | 7.5% | **69.7%** | 76.6% | **77.0%** | **0** |

A peak near 77% is right for a backward-inclined wheel, and not one cell claims more work out than in. Contrast
the suite's synthetic fixture, which claims 987 W drawn to move 185 W of air — 19% — beside an efficiency column
reading 0.72. **That fixture, not the engine, was the "motor too big" in the earlier table.**

### The engine reads it exactly

Real 1225CEB grid, belt drive, four duties. The engine's absorbed BHP matches the catalogue cell to the last
printed digit:

| duty | catalogue cell | engine, `power_kw = BHP × 0.7457` | engine, BHP typed into `power_kw` |
| --- | --- | --- | --- |
| 1720 cfm @ 1" SP | 1988 rpm, **0.60 BHP** | **0.60 BHP → 1 HP** | 0.80 BHP → 1.5 HP |
| 2064 cfm @ 1" SP | 2245 rpm, **0.86 BHP** | **0.86 BHP → 1.5 HP** | 1.15 BHP → 2 HP |
| 2580 cfm @ 2" SP | 2921 rpm, **1.89 BHP** | **1.89 BHP → 3 HP** | 2.53 BHP → 5 HP |
| 1204 cfm @ 1.5" SP | 1816 rpm, **0.45 BHP** | **0.45 BHP → 1 HP** | 0.60 BHP → 1 HP |

No inflation anywhere in the selection path.

### The one way the motor still comes out too big

**Nothing in this repository converts BHP to kW on import.** `src/lib/import/csv.ts` stores `power_kw` verbatim,
and a search for a conversion in the import path returns nothing — the CSV must already be in kW. A catalogue
whose **BHP column was loaded straight into `power_kw`** inflates every absorbed figure by **1 ÷ 0.7457 = 1.34×**,
which is one to two motor frames: 1 → 1.5 HP, 1.5 → 2 HP, 3 → **5** HP.

**The check on live data:** take any stored rating row and compare `power_kw ÷ 0.7457` with the BHP printed in the
catalogue for that CFM/SP cell. Equal → the import is right. About 34% high → the conversion was skipped.

### A second, smaller thing

`MOTOR_HP_LIST` runs `0.5, 1, 1.5, 2, 3, 5, …` — there is **no 0.75 HP**. The AFBM rule is BHP ÷ 0.75 rounded up,
so 0.60 BHP asks for 0.80 HP and has to take a **1 HP** motor. If AFBM stocks 0.75 HP, adding it to the list
would land 0.75 HP there. A commercial decision, so flagged rather than changed.

Confirmed while looking: the 1.15 service factor is **display-only** for non-propeller fans (`void serviceFactor`)
— it is *not* applied on top of ÷0.75, so there is no double margin.
## 2026-09-01 · A 2-pole fan is now a request, never the selector's own idea

- **Owner's rule:** *"2 pole should show only when the user specifies 2 pole. If not specified, default is 4 pole.
  First row is wrong sizing up while 2nd row is correct but the motor is too big… It should be at least less than
  1HP or 747 watts."*

### What the selector was doing

`selectDirectDrive` walked the whole band list (6, 4, 2) and returned the **first band that met the flow**. Order
was preference, and 2-pole sat at the end of it as a silent fallback. So a duty the 4-pole band missed by **1.3%**
was answered by doubling the speed:

| duty | selected | delivered | absorbed |
| --- | --- | --- | --- |
| 2000 m³/hr @ 350 Pa — **before** | 2-pole, 3590 rpm | **7353 m³/hr** (3.7× asked) | **10.00 kW** |
| 2000 m³/hr @ 350 Pa — **after** | **4-pole, 1750 rpm** | **2000 m³/hr** (exact) | 1.00 kW |

Two changes get there, and both were needed.

### 1. The pole is chosen, not guessed

`SelectionOptions.motorPole` carries the request. Unset, a CEBDD selection runs on the **4-pole band alone**
(`DEFAULT_DIRECT_DRIVE_POLE`); a 2-pole is only ever offered when it is asked for. If the requested pole is one
the fan can't run, the size is excluded rather than quietly substituted.

The narrowing applies **only to the standard `DIRECT_DRIVE_BANDS`**. A model carrying its own bands
(`specs.directBands`) or running at fixed rated speeds (`fixedSpeedDirect`, e.g. EWFDD) turns at speeds the fan
itself is rated for — there is no pole to choose there, and defaulting those to 4 would simply make such a model
unselectable. An explicit request is still honoured everywhere.

Exposed as **Motor pole** on the Fan Selector (shown only for Direct drive): *Default (4-pole)* / 2 / 4 / 6, and
as `motorPole` on `/api/selection`. The public store selector inherits the 4-pole default without changing.

### 2. A band is raised before it is abandoned

`directDriveBand` already had a rule, in its own words, that a band should be raised toward its `maxRpm` rather
than jumping a pole "for a small shortfall" — but that rule lived **only in the rpm-grid branch**. A model with a
single rated curve took the fan-law fallback, which judged the band at its nominal speed and nowhere else. At the
4-pole nominal (1745 rpm) the fixture delivers 1974 m³/hr against 2000 asked, so the band was thrown away. Both
paths now share one `at(rpm)` reader and the same search. This is what makes the 4-pole answer land on 2000
m³/hr exactly instead of 26 short.

With 2-pole no longer reachable by accident, the concern that parked this fix last time is gone: the duty the
suite excludes (2000 m³/hr @ 2100 Pa) is unreachable on the 4-pole band and stays excluded.

### 3. "The motor is too big" — the engine is right, the fixture isn't

Worth being exact, because it changes where to look. Same curve, same duty, two power columns:

| rating data | absorbed | motor | air-power floor |
| --- | --- | --- | --- |
| the suite's synthetic fixture | 987 W | **2 HP / 1490 W** | 185 W |
| the same curve, `power_kw` = air power ÷ efficiency | **267 W** | **0.5 HP / 370 W** | 185 W |

The fixture claims a fan drawing 987 W to move 185 W of air — **19% efficient** — on a rating row whose own
`efficiency` column says **0.72**. Its power numbers were invented for interpolation tests. Fed physically
consistent data, the engine sizes **0.5 HP (370 W)**, comfortably under the owner's 1 HP / 747 W.

So the sizing rule (absorbed → BHP ÷ 0.75 → next standard motor) is not the problem. **`power_kw` comes straight
from the catalogue rating points** and is only scaled by the fan laws — if a real model's power column is wrong,
its quoted motor will be wrong no matter what the selector does. That is a data check on the owner's side, and
it is the one thing here I cannot verify from this repository: it holds no fan catalogue.

### The suite is green for the first time

`selectFan — direct drive (CEBDD): SP + pole priority` had been failing on `main` throughout this session. It
passes, along with three new tests pinning the rule: no escalation to 2-pole unasked, the 2-pole band on request,
the 4-pole band raised within itself rather than abandoned, and an unavailable pole excluding the size.
**123 passed, 0 failed.**
## 2026-09-01 · The Engineer gets Inventory; Accounting and the Engineer lose the requisition form

Two rulings from the owner on the open flag list, and one diagnosis parked for their decision.

### "allow inventory to engineer role"

The last of the nav-offers/page-refuses pairs the capability grid found on its first run. `visibleNav` has always
listed **Inventory** for an `ENGINEER`; `inventoryAccess` then refused them, which also stranded the unit cost,
stock value and the Labels / Reorder links they were already cleared to see.

`canView` gains the Engineer and **nothing else moves** — no manage, transfer, create, delete, propose-edit,
price-set, file-transfer or scan. Exactly one grid cell changed, the grid was updated in the same commit as
CLAUDE.md requires, and a named regression test pins it. On the real screen:

| | open | cost | value | import | edit |
| --- | --- | --- | --- | --- | --- |
| Inventory · Elena Cruz (ENGINEER) | **true** | true | true | false | false |

### "Accounting and Engineer are not allowed to make a requisition"

The other half of the same shape, resolved the other way. Both were listed in the page's `officeRaiser`, so both
were offered the whole New-requisition form; `createDepartmentRequisition` then refused the Submit with *"You
don't have access to raise a requisition."* **The server was right and the page was wrong**, so the page moved to
match the server rather than the reverse. Verified by loading the page as each: refused, no form.

Any future change here needs the matching change in that action, or the two drift apart again — the comment on
each side now says so.

### Parked for the owner: a CEBDD direct-drive selection defect worth a look

The pre-existing failing test (`selectFan — direct drive (CEBDD)` expects a 4-pole, gets 2) is not a stale
expectation. Measured against the test's own fixture:

| duty | selects | delivers | motor |
| --- | --- | --- | --- |
| 2000 m³/hr @ **350 Pa** | **2-pole, 3590 rpm** | **7353 m³/hr** (3.7× the request) | **10.00 kW** |
| 1900 m³/hr @ 350 Pa | 4-pole, 1745 rpm | 1974 m³/hr | 0.99 kW |

**Cause.** `directDriveBand` has a rule, in its own words, that a band should be raised toward its `maxRpm`
rather than jumping a pole "for a small shortfall". That rule lives **only in the rpm-grid branch**. A model with
a single rated curve takes the fan-law fallback, which evaluates the band at its nominal speed and nowhere else.
At the 4-pole nominal (1745 rpm) the fixture delivers 1974 m³/hr against a requested 2000 — **1.3% short** — so
the band is discarded and 2-pole wins. 4-pole at 1840 rpm would have delivered ~2337 m³/hr on about 1.2 kW.
Power goes with the cube of speed, so jumping a pole band is never a small matter.

**Not applied.** The fix (hoist the raise-within-band search so both data paths share it) is written and passes
the 4-pole test, but it also makes a duty the suite currently expects to be *excluded* — 2000 m³/hr @ 2100 Pa —
selectable at 3766 rpm, inside the 2-pole band's 3780 limit. That is arguably correct, and arguably a fan nobody
should quote. Changing which duties the selection engine will accept is a commercial decision, so it waits for
the owner's word rather than riding along with two permission changes.

Also noted for that decision: `DIRECT_DRIVE_BANDS` carries **6, 4 and 2 pole** — the owner's *"CEBDD is either 2
pole, 4 pole, 6 pole or 8 pole"* says an **8-pole** band is missing. Adding one would change which motor wins on
low-pressure duties, so it is the same decision.
## 2026-08-31 · Stock labels: the barcode printed across the next label

- **Owner's report:** *"overlapping bar code and qr code for printing"* — on Stock labels, each card's Code 128
  ran out of its own box and over its neighbour, with the QR landing on top of the barcode beside it.

### The label was always too small for what was drawn on it

Both codes are generated at a **natural** size and injected as raw SVG. A Code 128 of an 8-character item code
(`CAT00001`) is ~143 modules; at `moduleWidth: 1.8` that is **241px** — already wider than a label card in the
4-up grid, which measures **203px**. Add a 75px QR beside it and the row needed 320px in a 203px box. Nothing
clipped it, so it simply drew over the next label. On paper it was the same story: a 231px A4 column against a
241px barcode.

So this was never a spacing tweak — the artwork did not fit and never had.

### Scaled to the card, and stacked so the bars stay thick

- Both SVGs now scale to their container. They carry a `viewBox`, so `width:100%; height:auto` re-fits them
  exactly.
- The barcode is **stacked above** the QR instead of sharing its row. That is not cosmetic: it gives the barcode
  the full card width. Sharing the row would leave it ~160px ≈ **0.30mm per module**, at the ragged edge of what
  a scanner reads.
- The QR is **capped** at 80px rather than stretched — a QR reads fine small, and a full-width one wastes label.
- The card gets `overflow-hidden` and `min-w-0`, so nothing can bleed into a neighbour again whatever is drawn.
- Printing drops to **3-up** (`print:grid-cols-3`). At 4-up an A4 column is ~180px and squeezes the bars to
  ~0.33mm — readable, with no margin for a tired printer or a scuffed label.

### The subtlety that made the first attempt fail

The first fix put `[&>svg]:w-full` on a wrapper *around* the div the SVG was injected into. `[&>svg]` is a
**direct-child** selector, so it matched nothing and the barcode kept its natural width — the page looked
untouched. Caught by measuring rather than by looking: the check compares each `<svg>`'s bounding box against its
card's and prints the spill.

### Verified by measuring, on screen and on A4

| | card | barcode | overflowing SVGs |
| --- | --- | --- | --- |
| screen 4-up, before | 203px | **241px** | **7** |
| screen 4-up, after | 203px | 177px | **0** |
| A4 print 3-up, after | 231px | 205px (**54.2mm**, ~0.38mm per module) | **0** |

Checked with a supplier-barcode label in the set too (`CON000001`, GTIN `4806012345678`), since that label draws
a third code and had the least room of all.
## 2026-08-31 · The two Completed boxes are told apart by colour

- **Owner's instruction:** *"when collapsed make completed requisitions and completed PO different color to easily
  determine the box."*

Collapsed, the two sections were the same grey bar with near-identical text and — on the owner's own screens —
near-identical counts: **Completed department POs (420)** on Purchasing, **Completed requisitions (422)** on
Requisitions. Two pages that already look alike, distinguished only by a word.

| box | page | colour |
| --- | --- | --- |
| **Completed requisitions** | Requisitions | **green** — emerald border / tint / text |
| **Completed department POs** | Purchasing | **indigo** — indigo border / tint / text |

Neither hue collides with something that already means something here: amber is *awaiting approval*, sky and
violet are the alternating order-group cards in Purchasing, red is the brand. Green reads as *finished*, which is
what the box holds.

Both carry a dark variant (`emerald-950/40` / `indigo-950/40` with 200-weight text), checked by toggling the
app's `dark` class rather than assumed — the app switches on a class, not on `prefers-color-scheme`, so a
media-query check would have silently proved nothing. Expanded, the body returns to `bg-card` so the rows inside
read normally and only the frame stays coloured.

Each block carries a comment naming its twin and its colour, so a future restyle of one has to notice the other.
## 2026-08-31 · A Budgeted tab and a Completed section on Requisitions

- **Owner's instruction:** *"In requisitions tab add budgeted tab same as purchasing tab. At the bottom of
  budgeted tab add a completed requisitions same arrangement and behavior as in the purchasing tab. All completed
  requisitions will show in completed requisitions. To be considered completed it must be received and add to
  stock by the warehouse."*

### Budgeted — the same split, by the same rule

`Budgeted` is a display-only split of the `Approved` bucket, lifted verbatim from the Purchasing workspace: once
the voucher & check are **SIGNED** (`VOUCHER_SIGNED` onward) the money is committed, so the request leaves
Approved. Nothing about the chain changes — no status, no step, no gate. Only which pill a row sits under.

### Completed — the last rung, and nowhere else

"Completed" is exactly the owner's definition: `COMPLETED`, which the chain only reaches through the Warehouse's
**Receive & Add Stock** (`PLANT_APPROVED → COMPLETED`). Those rows leave the tabs entirely for a collapsed
**Completed requisitions (n)** section at the bottom of the page — the same `<details>` treatment, count and
search behaviour as *Completed department POs* in Purchasing, and in the same place: below every tab, independent
of which one is selected. So it reads as "the bottom of Budgeted" from where the owner was standing, and a
finished requisition never vanishes from a tab you were last looking at.

They leave the tabs rather than appearing twice, which is what *"all completed requisitions will show in
completed requisitions"* asks for — `All` now means everything still moving.

**One exception, copied from Purchasing:** a completed requisition still carrying an **unresolved supplier
return** stays in the tabs, because the replacement is still being chased and its buttons are still live.

### Verified by running it — one requisition per bucket

Seeded twelve department requisitions across every status and read the tabs in a browser:

| tab | count | what landed there |
| --- | --- | --- |
| Pending | 1 | PAPER CLIPS (`PENDING_APPROVAL`) |
| Approved | 3 | STAPLER (`APPROVED`), MASKING TAPE (`APPROVED` + `approve_po`), PRINTER INK (`VOUCHER_READY`) |
| **Budgeted** | **4** | GRINDING DISC (`VOUCHER_SIGNED`), WELDING ROD (`PURCHASED`), SAFETY GLOVES (`PLANT_APPROVED`), **BELT B-50 — `COMPLETED` but with an open return** |
| Rejected · Cancelled | 1 · 1 | |
| All | 10 | everything still moving |
| **Completed requisitions** | **(2)** | NIHONBOND #18, CUTTING DISC 4in |

Checked as Purchaser, Warehouse and Admin (all ten/two) and as the Payment Approver, who correctly still sees
only what they raised.

### A stray control character, removed in passing

`requisitions-list.tsx` carried a literal **SOH (`\x01`)** byte inside the search separator
(`.join(" \x01 ")`) — the only such byte in the repository, and invisible in every editor. Harmless (it only ever
separated fields for substring matching) but it defeats exact-text edits and searches. The line was being
rewritten anyway; the byte is gone with it.
## 2026-08-31 · Requisitions for the Payment Approver, and the notification they can act on

- **Owner's instruction:** *"enable requisitions for payment approver and check if the notification can be
  approved by payment approver."* Rey Gil, the Payment Approver, was invited by the Requisitions tab and then met
  *"You don't have access to raise department requisitions. Ask an admin for a production-head or purchaser role."*

### Both gates, one commit

The refusal lives in two places, and they have to move together or the form appears and Submit throws:

- `requisitions/page.tsx` — `officeRaiser`, which decides whether the page opens.
- `createDepartmentRequisition` — the server's own Office rule, re-checked on submit.

The Payment Approver now passes both, for their own department (**Office**), like Accounting and the other
office-type raisers. They pick no other department — that stays with the Purchaser, Technical Head, Logistics and
admin.

### The notification can be approved — verified by clicking it

Raised both kinds as Rey Gil and followed each through:

| raised | lands at | whose approval |
| --- | --- | --- |
| `BOND PAPER A4` | **APPROVED** (ordinary Office item — no Plant Manager step) | **Payment Approver** (`approve_po`) |
| `DUCT ANGLE CORNER GA#18` | **PENDING_APPROVAL** (in-house duct hardware) | **Plant Manager** first |

My Dashboard raised *"Purchasing · Requisition · Office — Approve purchase"* for Rey Gil. Clicking the
notification itself landed on `/purchasing?req=…`, on the right card, carrying **Approve Purchase / Reject**.
The click stamped **"Purchase order approved — Rey Gil (Payment Approver)"** and moved it to *"Approved —
awaiting Purchase Order."* So: **yes, the notification is actionable by the Payment Approver.**

The separation holds. On the duct requisition — still `PENDING_APPROVAL` — the Payment Approver gets no Approve
at all, only Cancel (theirs as the requestor); the Plant Manager gets Approve / Reject. The Plant Manager's own
dashboard raised that one, not the other.

### Worth the owner's eye: this lets the Payment Approver approve their own requisition

An ordinary Office requisition starts at `APPROVED`, which is precisely the Payment Approver's `approve_po` step
— so raising one and approving it are the same person's two clicks, with no second party in between. That is
inherent in giving the final approver a requisition form, not a defect in this change, and the trail records both
lines under their name. Flagged, not changed: whether it needs a second signature is the owner's call.

### The harness now watches this page too, and found two more roles in the same state

`/requisitions` joins the probe list (`open` = the page lets you in, `form` = the New-requisition card is
offered). Rey Gil reads `open=true form=true` where the report started with a refusal.

A probe cannot see the server's re-check, so each `form=true` role was submitted by hand — which turned up the
identical bug still live for two others:

| | page | submit |
| --- | --- | --- |
| Accounting (Ana Cruz) | form offered | **"You don't have access to raise a requisition."** |
| Engineer (Elena Cruz) | form offered | **"You don't have access to raise a requisition."** |

Both are in the page's `officeRaiser` list and neither is in the server's Office rule. The fix could go either
way — grant them, or stop offering them the form — and both are a widening/narrowing decision, so they are
reported rather than chosen.
## 2026-08-31 · The Engineer can open the Products tab they were already being offered

- **Owner's instruction:** *"let the engineer allowed by the page."*

The capability grid found this on its first run and it was flagged, not fixed, because widening who may read the
catalogue is the owner's call. It is now theirs: `visibleNav` has always listed **Products** for an `ENGINEER`,
and `productsAccess` then refused them — a tab that led to *"You don't have access to the product list."*

### Read, and only read

`canView` gains the Engineer. Nothing else moves: no per-row **Edit**, no **+ Add product**, no **Import /
Download**, no decisions on the parked-change queue. The two cells that were already true for them —
`showPrices` and `showSuppliers` — stop being stranded behind a page that wouldn't open; an Engineer quotes from
this catalogue and was cleared to see its prices everywhere else already.

Exactly one cell moved in the grid (`canView` / engineer), and the grid was updated in the same commit, as the
rule in CLAUDE.md requires. A named regression test pins the decision: the Engineer opens the page, sees prices
and suppliers, and holds none of the five write capabilities.

### The harness could not look as an Engineer

The role harness had five people in its cast — admin, warehouse, purchaser, payment approver, sales — and no
`ENGINEER`. A base role it cannot look as is a blind spot, and this bug lived in exactly that spot: an Engineer
holds no workflow role, so every rule keyed off one misses them. **Elena Cruz (ENGINEER)** joins the cast
permanently. On the real screens:

| | open | price | import | add |
| --- | --- | --- | --- | --- |
| Products · Elena Cruz | **true** | true | false | false |

No other role's Products row moved.

### Still open, and deliberately not changed

- **Inventory has the identical shape for the same person.** The nav offers `/inventory` to an `ENGINEER` and the
  page refuses them — now shown by the harness (`inv · Elena Cruz · open=false`) rather than inferred. The
  owner's instruction named Products, so Inventory is left alone and reported.
- **A base-role `OTHER` user with no workflow role at all** is still offered the Products tab and still refused.
  The fix there is arguably the other way round — stop offering a tab to someone with no configured role — so it
  stays recorded as current truth in the grid.
## 2026-08-31 · The Plant Manager can see what they are holding up, and the requestor knows who to chase

- **Owner's report:** *"error when purchaser make a requisitions"* — a Purchaser's Office requisition for
  `DUCT ANGLE CORNER GA#18` sitting at Pending, reading *"Awaiting Plant Manager approval."*
- **It wasn't an error.** An Office requisition is normally created already `APPROVED` and goes straight to the
  Purchaser for a PO. The exception is **in-house duct hardware** (Duct Angle corner / TDC Cleat / S-clip /
  C-clip) — stock Fans & Blowers *produces*, so it isn't a purchase at all but a release of Fans's own goods,
  and the Plant Manager authorises that first. The test item hit that rule exactly. Approved by the owner to
  fix the two things around it that were genuinely wrong.

### The approver could not see the thing they were approving

The Requisitions page showed admins and the Purchaser everything, department heads their own department, and
everybody else **only what they raised themselves**. The Plant Manager approves *every* department requisition
and heads *no* department — so they landed in that last bucket and their list came up empty. A requisition
whose note named them as the hold-up was invisible on the page it was raised from.

They were never actually stuck: My Dashboard raised *"Requisition · Office — Approve purchase"* and Purchasing
carried the buttons. But the one page that says "requisitions" showed them nothing, which is a trap, not a route.

They now see the ones **waiting on them** (`PENDING_APPROVAL`) and the ones **they have already decided**
(`decidedById`). The second half matters: without it, approving a requisition made the row vanish from the
approver's own screen. Everyone else's scope is byte-for-byte what it was.

### "Awaiting Plant Manager approval." named nobody

Every other rung of the chain names the person — *"AWAITING APPROVAL · Payment Approver (Rey Gil)"*. The three
pending-approval notes were flat grey text with no name, so the requestor had nobody to chase and no way to
notice the worse case: **that the role is unassigned**, which strands the request silently. All three now render
the same `ApproverHighlight` as the rest of the chain, reading
**"AWAITING APPROVAL · Plant Manager (Pedro Mancia)"** (plus *"— on the order's Materials tab"* on the two
order-linked variants).

### Verified by running it, both before and after

Booted the app on the role harness with a real Plant Manager and raised the owner's exact requisition as the
Purchaser:

| | before | after |
| --- | --- | --- |
| Plant Manager · /requisitions | **row not on the page** | row + **Approve Material Request / Reject** |
| Purchaser · /requisitions | "Awaiting Plant Manager approval." | "AWAITING APPROVAL · Plant Manager (Pedro Mancia)" |
| Warehouse, Sales · /requisitions | not visible | not visible (unchanged) |

Then approved it from that page: the row stayed put under **Approved** and re-pointed itself at
*"AWAITING APPROVAL · Payment Approver (Rey Gil) — process in Purchasing"*. The order-linked MRF variants of the
note were checked on both `/purchasing` and an order page; neither still contains the old flat sentence.
## 2026-08-31 · Payments Collected, with the proof, on a counter sale

- **Owner's request:** *"add 1st picture with details and same behavior to Counter Sales Documents box"* — the order
  page's **Payments Collected** list, moved into the counter sale's **Documents** box.

### What a counter sale could not do

It recorded a payment *method* and a single `amountPaid`, and that was all. There was nowhere to put the GCash
screenshot, the deposit slip or the photo of the check — the evidence a walk-in payment leaves behind. An order has
carried that list for a long time; the counter had the sale but not the proof.

### The same list, the same behaviour

`counter-sale-payments.tsx` is the order panel's payment block at the counter: a row per collection (Down payment /
Full payment / Progress billing / EWT withheld), its amount and date, its **proof** with view / download, the
**read slip** AI button, and a trash button — under **+ Add payment**, teal until a full payment is recorded, and
**Save payments**. Below it sits **Final payment proof (optional)**, in the same row style as the documents it
now shares a card with.

Two behaviours are carried over verbatim because they are the interesting ones:

- **Auto-designate full payment.** The payment that makes the running total tally to the sale total flips from Down
  to Full. It only ever promotes, never demotes — a figure someone already settled on isn't re-labelled behind them.
- **The slip read never overwrites you.** An empty amount is filled from a machine-validated / computer-generated
  slip; a figure you typed is kept and the disagreement is *reported* ("Slip reads ₱X but you entered ₱Y") for
  admin / accounting to settle. Handwritten-only proofs are refused, as on an order.

### What it deliberately does NOT do

**It does not rewrite `amountPaid`.** That figure is booked when the sale completes and it feeds the sales report;
a proof attached a day later must not silently restate the takings. The panel shows both and says so when they
disagree — *"Recorded ₱7,000.00 of ₱10,000.00 · ₱3,000.00 not yet recorded · sale booked ₱10,000.00"* — so a gap is
visible instead of merged away.

### One route, two subjects

`/api/ai/read-deposit-slip` now reads a slip for an order (`quotationId`) **or** a counter sale (`counterSaleId`) —
one prompt, one set of bank-specific rules (BDO cash slips, UnionBank UBPP fees, BIR 2307), so the two never drift
apart. Only three things differ per subject: where the file must live, who may read it, and where the read count is
kept. The 3-read cap applies per sale exactly as it does per order, and admins stay exempt.

### Migration — run this in Supabase SQL

`0048_counter_sale_payments` adds two columns to `CounterSale`: `payments` (jsonb, `'[]'`) and `slipReads`
(integer, `0`). Both are additive with defaults, and the file is idempotent (`ADD COLUMN IF NOT EXISTS`) — but
**the Counter Sales page will not open until it is run**, because Prisma selects the new columns.

### Verified by running it

Applied the migration to a throwaway Postgres, booted the real app on the role harness and drove the panel in a
browser: added a payment, keyed ₱6,000 against a ₱4,000 down payment on a ₱10,000 sale, saved, and read the row
back from the database — the second row had promoted itself to `full`, and `amountPaid` was untouched. The page
opens for Sales, Warehouse, Accounting and the Payment Approver; the Purchaser is still redirected away from
Counter Sales, as before.
## 2026-08-31 · Fix: the job-order eye view showed the template's ghost, not your order

- **Owner's bug report:** *"In orders, when eye view is pressed, drive motor is always 15HP but in Print Job Order
  button, job order is correct. This error exist in all roles at eye view button."*

### It was not the drive motor, and not the roles

The two screenshots gave it away: the preview was headed **AFBM-JO2600055, 6 July 2026** while the row and the
download were **AFBM-JO2600084, 29 August 2026**. The preview was not getting one field wrong — it was showing an
**entirely different job order**, the same one every time, for everybody. "Always 15 HP" was one visible symptom of
a whole ghost form.

### Where the ghost lives

A Fans & Blowers job order is a printable sheet of ~46 formulas over a hidden Source sheet, and Source holds ~19
VLOOKUPs of its own. Every one of those cells ships with a **cached result** in the template — the values that were
on screen when the template was last saved in Excel. The builder writes the new inputs into Source and sets
`fullCalcOnLoad`:

- **Excel** honours that flag, recalculates on open, and the **download has always been right**.
- **LibreOffice**, which renders the eye-view headless, does **not** recalculate OOXML by default. It printed the
  cached values — `AFBM-JO2600055`, 15 HP, belt drive — for every order ever previewed.

`xlsx-to-html.ts` already had the root cause written down and worked around it for **single-reference** formulas
(JO#, date, project), falling back to the cache for composite ones. The motor line is composite —
`TRIM(TEXT(Source!D88,"# ?/?"))&" HP, "&…` — which is exactly why the HP was the field that showed.

### The fix, and where it is NOT

`dropStaleFormulaCaches` in `lib/job-order-response.ts` strips every `<v>` that follows an `<f>`, on **every**
sheet, on the **view path only**. A cell with no cached result cannot be printed from cache, so the renderer has to
compute it.

- **Every sheet**, because the hidden Source sheet caches its VLOOKUPs too: clearing only the printable sheet would
  have recomputed the form from stale intermediate values and looked fixed while still being wrong.
- **View only.** The download opens in Excel, which already recalculates. Changing the file people open in the tool
  it was written for is risk without benefit, and a test asserts it stays byte-for-byte identical.
- **Not in the builder, and not in the templates.** `src/lib/excel/job-order-xlsx.ts` is Phase 2 machinery and the
  templates are binaries; the response layer is document rendering, touches no workflow, and fixes all four JO
  routes plus the standalone tool at once.

### Verified against a real LibreOffice, not inferred

`libreoffice-calc` was installed in the sandbox to reproduce it properly. Converting the builder's own output:

| | JO number | Drive |
| --- | --- | --- |
| before | **2600055** (the ghost) | Belt |
| after | **2600084** (correct) | Direct |

Same builder, same inputs; the only change is the stripped caches.

### Verified — 4 new tests

- The builder's output still carries the ghost, and the view path removes **every** cached result.
- The download is **byte-for-byte unchanged**.
- The HTML preview (what runs when no converter is configured) no longer contains `2600055` and does contain
  `2600084`.
- **All six** Fans & Blowers templates ship the same ghost and all six are cleared — the bug was never about one
  form.

**Known trade-off:** on the HTML fallback, composite formulas now render **empty** instead of stale. A blank field
is visibly incomplete; a stale one reads as authoritative. Where the LibreOffice converter is configured — the
production path — everything computes and nothing is blank.

- Full suite **165 tests, 164 passed, 1 failed** — the pre-existing `selectFan` CEBDD failure on `main`, untouched.
  Typecheck, lint and build clean. No migration.

## 2026-08-31 · An approval record that survives the approval

- **Owner's instruction:** *"build it"* — closing the gap the last entry flagged: the pending card shows a request
  only while it is still waiting, so the completed record of who approved what was visible only in the window
  before it stopped mattering.

### Nothing new is stored

`StockAction` and `ProductChange` rows survive their decision with every timestamp on them. They were simply never
read back once `status` left PENDING. `lib/approval-history.ts` reads them; there is **no migration and no new
column**.

### One record, both screens

Inventory requests and Products changes are the same event seen from two screens, so they are normalised to one
shape and one page at **`/inventory/approvals`**, linked from the header of both. A record split across two
formats is a record people stop reading.

- Each row: the outcome (**Approved** / **Rejected**), which screen, the item, the change, and the trail — who
  raised it in what capacity, then each signature with name and stamp. A rejection carries its reason and who gave
  it.
- Searchable by item, change or person, filterable by screen. Client-side over a loaded page: a record is read by
  looking something up, and a round trip per keystroke buys nothing on a few hundred rows.

### The trail is one component now

`components/approval-trail.tsx` serves the pending card **and** the history, so a request reads identically before
and after it is decided — the same lines in the same order, with *"awaiting approval"* simply becoming a name and a
time. `stockActionSignatures` still decides which steps exist, so a Purchaser's request has no Warehouse line in
the record either: the chain never took that step.

### Access, through the grid

`canViewApprovalHistory` is a new cell in `catalogue-access.ts`, asserted for every role in the grid: the same four
parties who see a request while it waits may read it after — the record names people and quotes prices. Sales are
out. **This is the first feature built with the grid rather than alongside it**, so the nav link and the page
cannot disagree about who may open it.

### Two more harness bugs, found and fixed while using it

The pattern from last time repeats, which is itself the argument for having the thing:

1. **`proc.kill()` killed `npx`, not the server it spawned.** A zombie kept the port and went on serving a worktree
   that had already been deleted, so the next run met *"Internal Server Error"* from an app that no longer existed
   on disk. It now spawns detached and kills the whole process group, and `--keep` cleans up on Ctrl-C.
2. **The seed dated a request AFTER the signatures that approved it.** Harmless to the code, but a record whose
   signatures predate the request reads as nonsense to anyone checking the output — and the output is the point.

The harness also gained a `/inventory/approvals` probe and a decided request to show there: a record you can only
ever see empty proves nothing.

### Verified

- **5 new tests** on the history: the whole trail survives the apply; a step the chain never took is still omitted;
  a rejection keeps its reason and its rejector; product changes sort into the same list newest-first; a **pending**
  request stays out of the record.
- The page seen rendered as the Payment Approver, and probed for all five roles — Sales refused, the other four
  see the record and its signatures.
- **161 tests, 160 passed, 1 failed** — the pre-existing `selectFan` CEBDD failure on `main`, untouched. Typecheck,
  lint and build clean. **No migration.**

## 2026-08-31 · The approval card carries the record: designation, name, date, time

- **Owner's instruction:** *"Put the details of approval such as date, time, designation and name of approver."*
- **No migration and no new data.** `warehouseAt`, `purchaserAt` and `approverAt` have been stamped on every
  sign-off since the chain was built; the card simply never showed them. It printed
  *"Warehouse: Joemel Jamero  Purchaser: Allan Ramos  Final approver: —"* — names with no dates, no designations,
  and a dash for a step that on some chains is never taken at all.

### What the card says now

```
AWAITING · Admin / Payment Approver    Stock adjustment  Receive +6 pc · BELT B-50 (now 4 pc) · delivery
Raised by Willy Ho · Warehouseman · Aug 31, 2026, 10:47 AM
Purchaser · ✓ Allan Ramos · Aug 31, 2026, 10:47 AM
Admin / Payment Approver · awaiting approval
```

- One line per step, **in the order the chain takes them**, each with the office, the person and the stamp.
- **The proposer's own step is the "Raised by" line, not a second entry in the trail.** It used to appear twice —
  "Proposed by Joemel Jamero" and "Warehouse: Joemel Jamero" — which read as though one person had both raised and
  approved the same request.
- A step the chain does not use is **not printed**. `stockActionSignatures()` follows the same rule as
  `nextStockActionSlot`, so a Purchaser's request shows no Warehouse line rather than an empty one waiting for a
  signature that will never be taken. Both read from `proposedRole`, so they cannot disagree.

### Dates

Fixed to `en-PH` / `Asia/Manila`. A locale-dependent format renders differently on the server and in the browser
and would hydrate mismatched; the year is included because an approval record without one is not a record.

### Verified

- 4 new tests on the trail: the Purchaser-then-owner order on a Warehouse request with its timestamp; the
  proposer's own step excluded; **no Warehouse line on any chain**; an unsigned step carrying no name and no time.
- Seen rendered, as the Payment Approver, through `scripts/role-harness.mjs` — the screenshot above is the harness
  paying for itself a second time.
- **155 tests, 154 passed, 1 failed** — the pre-existing `selectFan` CEBDD failure on `main`, untouched. Typecheck,
  lint and build clean.

### One gap this exposes, not closed here

The card lives on the **pending** request. The moment the last signature lands, the request applies and the card
disappears — so the completed record of who approved what, and when, is visible only while it is still waiting.
`ActivityLog` keeps a one-line summary, not the signatures. **An approval history that survives the approval is a
separate piece of work; say the word.**

## 2026-08-31 · A capability grid and a role harness, and the bug they found

- **Owner's question:** *"there is always an instance wherein we repair a feature, while repairing such feature
  other features are broken… Is there a way to avoid this repair, breaking feature and recheck cycle?"* — followed
  by *"do both"* on the two answers.

### Naming the failure honestly

Every permission regression that reached the owner in August was the same species: **a change whose blast radius
was never swept.** Price authority moved to the Payment Approver, and nobody checked whether that role could reach
the pages the authority applies to. The approval chain was built on EDIT, and an ADJUST quietly finished early.
Rule 2 was implemented on a screen where the Purchaser had no button to trigger it.

None of those is catchable by typecheck, lint or the build. All of them are *"can this role see or reach this?"*
The structural cause: `inventory/page.tsx` computed **23** role booleans inline and 52 files read roles directly.
Every change was locally correct; nothing held the whole picture.

### The fix that was already needed — the Payment Approver's missing Import button

`<BulkImport />` sat inside the `canCreate` block on Inventory, with a **download-only copy** outside it. When Add
stock item went admin-only, the Payment Approver kept the copy and silently lost the import — allowed to upload by
the server, with no button to do it. **Two gates for one capability** is what let that happen, so both screens now
render one file-tools row on one flag. Products had the identical shape, latent; it is fixed too.

### 1. The capability grid — `lib/catalogue-access.ts` + its test

The ~30 inline booleans are now two pure functions, and `catalogue-access.test.ts` asserts **every capability for
every role at once**. Read it as the policy. When a rule changes, the failing cells are the blast radius — visible
in milliseconds instead of after eight screens of clicking.

- **It found a live mismatch on its first run**, before it was even finished: an **Engineer** (and a role-less
  OTHER user) is offered the Products tab by `visibleNav` and then refused by the page — the same
  nav-offers/page-refuses shape as the Payment Approver bug. Engineers see prices everywhere else, so this looks
  wrong, but widening who may read the catalogue is the owner's call. **Recorded as the current truth in the table
  with a note, not quietly "fixed".**

### 2. The role harness — `scripts/role-harness.mjs`

Boots the real app on a throwaway copy of the **working tree**, patches `getCurrentUser` **in that copy only** to
read an `e2e_as` cookie, seeds four roles plus the exact "stuck" state, and prints what each role can see and press.
Production code never contains an auth bypass — that is why it is a copy and not an env-gated backdoor.

It confirmed the whole approval chain end-to-end in the real UI: the Warehouse request already approved by the
Purchaser shows **AWAITING · Admin / Payment Approver** to everyone, with **Approve** only for the price owner and
**Reject** for every party.

**Two bugs in the harness itself, both worth recording** because they are the same "verify the thing you think you
are verifying" mistake:

1. It first copied **HEAD**, so it faithfully reproduced a bug already fixed on disk. A pre-commit check must test
   the working tree.
2. A stale server from an earlier run answered the readiness probe, so every cell reported `false` against an app
   that did not contain the change. It now refuses to run against a port it did not open, and always writes
   `/var/tmp/role-harness.log` — a silent harness reporting "everything false" is worse than none.

### The standing rule

`CLAUDE.md` now says: permission changes update the grid in the same commit, role booleans do not go back into page
components, and the harness runs before a PR that touches permissions or screens.

### Verified

- **27 grid assertions**, 151 tests total — **150 passed, 1 failed**: the pre-existing `selectFan` CEBDD failure on
  `main`, untouched. Typecheck, lint and build clean. No migration, and **no behaviour change** beyond the Import
  button: the extraction preserves every rule, which is what the grid proves.

## 2026-08-29 · Fix: the Payment Approver had no access to the page they approve on

- **Owner's bug report:** *"payment approver cannot approve in the inventory, enable the inventory button with all
  data access including price."*
- The screenshot is the whole story: the nav badge says **1** and the page says *"You don't have access to
  inventory. Ask an admin for the Warehouse role."* The badge was counting their work and the page would not let
  them do it.

### Three omissions, one shape

Every one of these is the Payment Approver missing from a list they should always have been on. The server named
them throughout — `requireProductManager`, the approval chain, `canSetCataloguePrice` — so this is the screens
catching up, not a new permission.

1. **`canView` on Inventory** never listed them, so the page refused to open at all. Fixed — they now read the full
   item list.
2. **`PRICE_ROLES` in `price-visibility`** never listed them either, on **both** surfaces. They own the catalogue
   price and give the final approval on every change to one, and the screen would not show them the figure they
   were signing. Unit cost, sell price and the Stock-value tile are all theirs now, on Inventory and Products.
3. **`canManage` on Products** left them able to press **+ Add product** (that button follows the price owner) and
   then unable to edit the product they had just added.

### What they get on Inventory

The item list with every column, the pending cards with **Approve / Reject** on the requests that have reached
them, and per row both **Set price** and **Edit**. Not the stock moves: Reserve, Adjust and the item-list buttons
stay with the Warehouse and the admin. Their own Edit applies immediately — they are the final approver, and the
panel says so.

- **Labels / Reorder stay hidden** from them: `/inventory/labels` and `/inventory/reorder` both deny the Payment
  Approver, so linking there would be a dead end. Say the word if those should open up too.

### Verified

- New test: the Payment Approver **sees** prices and Sales still never do — with a third assertion that the list
  did not widen further (the Warehouse still cannot see a price).
- Full suite **123 passed, 1 failed** — the pre-existing `selectFan` CEBDD failure on `main`, untouched. Typecheck,
  lint and build clean. No migration.

## 2026-08-29 · Fix: a Warehouse request applied itself at the Purchaser's click

- **Owner's bug report:** *"notification does not show in payment approver and admin. Once warehouse raise a
  request, purchaser approves. After purchaser approves it stops and admin/payment approver cannot approve after
  purchaser approves."*

### One cause, both symptoms

The screenshot shows *"test only"* back to a normal row — **applied**, not stuck. The request was a **stock
adjustment** (*Receive +1 pc · test lang*), and ADJUST still ran the old two-party handshake, so the Purchaser's
approval finished it. Everything follows from that: nothing was left to approve, and with nothing left PENDING
there was nothing for the badge or the dashboard to notify the Admin / Payment Approver about. The notification was
not broken — it had nothing to report.

### The scoping call that caused it, named

The chain was built on **EDIT only**, on my reading that *"when propose edit button in inventory … is pressed"*
meant the edit panel. The owner's sequence said *"if warehouse made a **request**"*, and a request is a request
whatever it changes. `nextStockActionSlot` no longer takes `kind` at all — the per-kind shortcuts were exactly what
let a request finish early, so the parameter is gone rather than corrected.

**Now, for every kind — Edit, Adjust, Reserve and Transfer alike:**

| Raised by | Chain |
| --- | --- |
| Warehouse | Purchaser → Admin / Payment Approver |
| Purchaser | Admin / Payment Approver |
| Admin / Payment Approver | applies at once |

`proposedRole` also reads the price owner first for every kind now, not just EDIT; an admin's own request applies
on the spot instead of queueing for two people who would only be signing on their behalf.

### Does this jam the warehouse? No — and here is why

Day-to-day receiving does **not** go through this. The **scan → receive / issue** box is a direct write
(`adjustStock` / `requireStockMover`) and always was. What now needs two signatures is the deliberate per-row
proposal, which is the thing the owner asked to be approved. Worth knowing all the same, because a Reservation
used to apply on the Warehouseman's own click and now waits.

### Screens

- The per-row **Adjust** panel now carries the same chain sentence the Edit panel had — it is a proposal too, and
  said nothing about it before. The note is one string computed on the page (`chainNote`), so all the panels agree.
- The card's third line reads **Final approver**, not "Price approver": it is on every request now, not only the
  ones carrying a price.

### Verified — 2 new tests

- **The regression itself:** a Warehouse ADJUST is still PENDING after the Purchaser approves, **the stock has not
  moved**, and it applies only on the price owner's sign-off.
- A Warehouse **Reservation** is held for the same two signatures and creates no reservation row until the end —
  it used to apply on the spot.
- Full suite **122 passed, 1 failed** — the pre-existing `selectFan` CEBDD failure on `main`, untouched. Typecheck,
  lint and build clean. No migration.

### Rows already in flight

A pending row that had collected both older signatures resolves to *awaiting the Admin / Payment Approver* and
simply waits for the one it was never asked for. Nothing is stranded, and nothing that already applied is undone.

## 2026-08-29 · An item awaiting approval goes to the top of the Inventory list

- **Owner's instruction:** *"move the item for approval at the 1st row of inventory list for warehouse, purchaser,
  payment approver and admin."*
- The screenshot that came with it says why: 1,020 items, and *"test only · Pending"* sitting a thousand rows down
  with its amber AWAITING card attached. The row was doing its job perfectly and nobody would ever scroll to it.

### Pending first, before the chosen sort

The rank is applied **ahead of** the sort key and is **never multiplied by the direction**. Flipping to Descending
must not bury the thing the badge is flashing about — that would be the same bug in a different costume.

- The four roles are `watchesCatalogueApprovals` — the same set the nav badge already counts for, reused rather
  than re-derived, so the list and the badge can never disagree about who is being asked to act. Everyone else
  (Sales, Plant Manager, Accounting, Logistics, the production heads) keeps the plain alphabetical list.
- With **Group by** set, a pending item leads its own group rather than the whole table. That is the only sensible
  reading of "first row" once the table is in sections, and the default is No grouping anyway.

### The list now opens itself when something is waiting

Floating a row to the top achieves nothing while the list is collapsed — and it is, by default, behind *"Item list
(1020) — click to show / hide"*. So the collapse now starts **open** for a viewer with something awaiting, and
stays closed otherwise: a thousand-row table should not greet everybody on arrival.

Above it sits a blinking amber line — *"2 items awaiting approval — shown at the top of the list."* — which is
readable even when the list is shut, and explains why the order looks different from the sort that is selected.

### Verified

- Typecheck, lint and build clean; full suite **121 passed, 1 failed** (the pre-existing `selectFan` CEBDD failure
  on `main`, untouched). **No new test, and worth saying why:** the change is a comparator branch and a banner
  inside a client component, with no server behaviour to pin. This one rests on the build and on reading, not on a
  rendered screenshot — the first thing to eyeball after it deploys.

## 2026-08-29 · The Purchaser gets an Edit button on Inventory

- **Owner's instruction:** *"In Inventory, show edit button to purchaser."* — closing the gap the previous entry
  flagged: rule 2 of the approval sequence (*Purchaser raises it → Admin / Payment Approver*) was implemented and
  tested on Inventory but **unreachable**, because the Purchaser's rows carried no Edit button at all.

### Edit alone, not the whole toolbar

`canProposeEdit` is a new, wider gate than `canManageItems`: **Warehouse, Purchaser or admin**. The Purchaser's row
shows **Edit** and nothing else — Reserve and Adjust stay with the people who hold the stock, and Label with the
people who print them. The distinction the gate draws: **an edit is a request, not a write.** It goes into the
same chain everything else does, so widening who may *ask* costs nothing.

- The server already allowed it — `doProposeStockAction` has named the Purchaser since the chain was built — so
  this is the screen catching up with the rule, not a new permission.

### The panel's note is now computed for the viewer

It used to be a two-way guess in the component (price owner or "everyone else"). With three possible chains it has
to be right for whoever is looking, so the sentence is computed on the page and passed in:

| Viewer | Note |
| --- | --- |
| Admin / Payment Approver | *Applies immediately — you are the final approver for a catalogue price.* |
| Warehouse | *Proposed, not saved — the Purchaser reviews it, then an Admin / the Payment Approver…* |
| Purchaser | *Proposed, not saved — an Admin / the Payment Approver gives the final approval.* |

The order of those tests **mirrors `proposedRole`** in `stock-action-actions` (price owner → Warehouse →
Purchaser), so the panel can never promise a chain the server will not run. Both are commented to say so.

### What the Purchaser sees in the panel

Location, reorder level, category and **unit cost** — `showPrices` includes them. The **selling price** stays
hidden (`showSellPrice` excludes the Purchaser, Warehouse and Accounting) and rides through the proposal unchanged,
so editing an item never silently blanks a figure the editor could not see.

- **Worth a separate look some time:** `loadItems()` ships `sellPrice` to every viewer's browser and the column is
  then hidden in the markup. That predates all of this week's work and is not a hole this change opens, but it is
  the kind of thing the price-visibility rules exist to prevent. Say the word and I will make the server drop it.

### Verified

- No new test: the capability itself is already covered — *"sends the Purchaser's own edit straight to the price
  owner, with no Warehouse step"* proposes as the Purchaser and follows it to APPLIED. What changed here is which
  button is on screen.
- Full suite **121 passed, 1 failed** — the pre-existing `selectFan` CEBDD failure on `main`, untouched. Typecheck,
  lint and build clean. No migration.

## 2026-08-29 · The approval chain depends on who raised the request

- **Owner's clarification** of the earlier instruction:
  1. *"if warehouse made a request in inventory or products, purchaser will approve then admin/payment approver
     makes the final approval"*
  2. *"If purchaser make a request in inventory or products, admin/payment approver will approve/reject. Remove the
     warehouse in approval stage"*

### One function decides the whole chain

`nextStockActionSlot(kind, proposedRole, …)` in `lib/stock-action.ts` returns the single signature an action is
waiting for, or `null` when it is finished. The propose, the approve, the Inventory card and the dashboard task
list all read it, so none of them can invite the wrong person. For an Edit:

| Raised by | Chain |
| --- | --- |
| Warehouse | Purchaser → Admin / Payment Approver |
| Purchaser | Admin / Payment Approver (**no Warehouse step**) |
| Admin / Payment Approver | applies at once — they *are* the final approver |

Adjust and Transfer keep the Warehouse + Purchaser handshake; Reserve still needs the Warehouseman alone. Nothing
about the quantity moves changed.

### Two behaviours that actually moved

- **A price owner's own edit applies immediately.** It used to file itself as a *Warehouseman's* — `p.warehouse` is
  true for an admin, because they stand in for either party when approving — and then queue for two people who
  would only have been signing on their behalf. An EDIT now reads the price owner first. This matches Products,
  where a price owner's save has always written straight through.
- **The order is enforced, not just the count.** The price owner cannot take the final approval before the
  Purchaser has reviewed a Warehouse-raised edit. *"Purchaser will approve **then** admin/payment approver"* is a
  sequence, and a final approver signing first would make the middle step decorative.

### What the screens say now

- The pending card names **one** party — the next signatory — instead of listing every empty slot. A Purchaser's
  edit never needs a Warehouseman, so showing one as "awaiting" was asking for a signature that would never come.
  The Warehouse line is hidden entirely on an Edit that has no Warehouse step, rather than printing a dash.
- **Approve** belongs to the next signatory alone; **Reject** stays with every party at any point, so a price owner
  who can see a bad edit two steps early does not have to wait their turn to stop it.
- The edit panel's button reads **Save edit** for a price owner (with *"Applies immediately — you are the final
  approver"*) and **Propose edit** for everyone else, naming both remaining steps.

### Which combinations are actually reachable — please read

The two rules describe four cases; **two of them cannot happen today**, because of who can edit what:

| Surface | Warehouse | Purchaser |
| --- | --- | --- |
| **Inventory** | raises edits ✔ (`canManageItems` = admin/warehouse) | **no Edit button at all** |
| **Products** | **no access** (`requireProductManager` is purchaser / payment approver / admin) | raises edits ✔ |

So in practice rule 1 runs on **Inventory** and rule 2 on **Products** — which is exactly how the two rules read if
each role raises requests where it can act. Both are implemented and tested. The chain logic handles the other two
cases correctly if you ever grant the access, but note what granting it would cost:

- **Purchaser editing Inventory rows** — a straightforward switch, though it runs against the last few changes,
  which have been *removing* Purchaser buttons from Inventory.
- **Warehouse editing Products** — this one is not free. The product edit panel shows supplier prices, and the
  Warehouse is deliberately not a price viewer (`PRICE_ROLES`). Granting it would expose the catalogue prices that
  list exists to withhold. **Say the word and I will do it, but it is a price-visibility decision, not a UI one.**

### Verified — 3 new tests, 3 rewritten

- The Purchaser's own edit skips the Warehouse: the Warehouseman is turned away by name, the price owner applies it.
- The price owner cannot sign before the Purchaser on a Warehouse-raised edit, and the item does not move.
- The price owner's own edit applies at once.
- Full suite **121 passed, 1 failed** — the pre-existing `selectFan` CEBDD failure on `main`, untouched. Typecheck,
  lint and build clean. **No migration** — `StockAction` already carries all three slots and `proposedRole`.

## 2026-08-29 · The Purchaser loses + Add product and Remove no-supplier items

- **Owner's instruction:** *"hide add product button and remove no-supplier items in products tab for purchaser
  role."*

### A narrower gate, on purpose

Inventory could be done by flipping `canCreateItems` / `canDeleteItems`. Products **cannot**: `canManage` also
carries the per-row **Edit** button, and the Purchaser must keep that — their save is parked for the price owner to
confirm, which is the whole approval flow built two days ago. Flipping `canManage` would have quietly deleted it.

So the two buttons get their own prop, `canAddOrRemoveProducts`, fed the price owner (Admin / Payment Approver).
The distinction it draws: **adding a product and purging the unsourced ones change what the list contains; editing
a row changes what a row says.** The Purchaser keeps the second.

### Hidden AND refused

`requireProductShaper` — the price owner — now guards `createProduct` and `removeUnsourcedProducts`, where
`requireProductManager` (Purchaser / Payment Approver / admin) used to. A button whose action still answers is
theatre.

### A consequence worth naming: CREATE is never parked again

`createProduct` used to park a Purchaser's new product for approval. With the button gone there is nobody who may
add a product but not price one, so it always writes straight through and the park branch went with the guard.
**`approveProductChange` keeps its CREATE arm regardless** — rows parked before this shipped still have to be
applied or rejected rather than stranded in the queue. The queue itself now fills with edits and removals only.

### Still there for the Purchaser — say the word if it should not be

**Delete selected** on Products. It was not in the instruction and it is a different button from the two named, but
it does delete products, so it sits oddly beside them now. On Inventory the equivalent was explicitly removed. One
line either way.

### Verified — 1 new test, 1 rewritten

- The Purchaser's `removeUnsourcedProducts` is refused and the products stay; the Payment Approver's still removes
  them.
- *"parks the Purchaser's new product"* became *"refuses the Purchaser's new product rather than parking it"* —
  and checks that **neither a product nor a queued change** is left behind. Their EDIT is still parked, which the
  test below it and the eight in `product-approval.test.ts` continue to cover.
- Full suite **119 passed, 1 failed** — the pre-existing `selectFan` CEBDD failure on `main`, untouched. Typecheck,
  lint and build clean. No migration.

## 2026-08-29 · The Purchaser loses Add stock item, Merge duplicates and Delete selected

- **Owner's instruction:** *"hide delete selected button, add stock item button, merge duplicates button for
  purchaser role."*

### What changed

- `canCreateItems` and `canDeleteItems` on the Inventory page drop the Purchaser and become **admin only**. That
  takes away all three buttons in one move: *+ Add stock item* and *Merge duplicates* live inside the
  `canCreate` action row, and *Delete selected* is the `canDelete` selection bar — whose tick-boxes go with it, so
  there is no orphan "1 selected" strip and no column of checkboxes that lead nowhere.

### Admin-only, not Warehouse — worth stating

The Purchaser and the admin were the only two holders of these; **the Warehouseman never had them**. So dropping the
Purchaser leaves the admin alone with adding, merging and deleting stock items. That is the literal effect of the
instruction rather than an oversight — but if you meant the Warehouse to pick them up, it is one line. **Say the
word.**

### Hidden AND refused

Both server guards were narrowed to match, not just the screen:

- `requireItemCreator` — Purchaser / Warehouse / admin → **Warehouse / admin** (`createStockItem`,
  `mergeDuplicateStockItems`).
- `requireItemRemover` — Purchaser / admin → **admin** (`removeStockItem`, `removeStockItems`), which is where
  "Clear all" already sat.

A hidden button whose action still answers is theatre, and the next person to wire up a form would silently undo
the rule.

### What the Purchaser keeps

Everything they actually buy with: the scan → receive / issue box (`requireStockMover` still names them — goods
receipt on deliveries), the read-only item list with its prices, the per-row proposals, Requisitions and the whole
Purchasing surface. This removes three list-maintenance buttons, not their job.

### Verified — 2 new tests, 1 rewritten

- The Purchaser's `createStockItem`, `mergeDuplicateStockItems` and `removeStockItems` are all refused **and
  nothing moves** — the item is still there and still active afterwards. The Warehouse can still add; the admin can
  still delete.
- *"creates the item unpriced for the Purchaser"* became *"…for the Warehouse"*: the Purchaser no longer creates
  stock items at all, and the Warehouse is now the non-owner who does, so the point (the item lands, the price does
  not) is carried by the actor who can still reach it.
- Full suite **118 passed, 1 failed** — the pre-existing `selectFan` CEBDD failure on `main`, untouched. Typecheck,
  lint and build clean. No migration.

## 2026-08-29 · A flashing count on Inventory and Products when a change is waiting

- **Owner's instruction:** *"make a flashing notification at the word inventory and products when warehouse or
  purchaser initiate edit in inventory tab or products tab. Show this notification for purchaser, warehouse,
  payment approver and admin role."*
- Both queues were already visible **inside** their own page — the pending card on Products, the amber chip on an
  Inventory row — which is exactly the problem: you had to be on the page to know. The nav badge is the part that
  reaches someone who is somewhere else.

### The badge already existed

`navCounts` in the app layout has driven a blinking red count on Inbound RFQs and Inquiries for a while. This adds
two more entries to it — same component, same blink, on both the sidebar and the mobile menu — so there is no new
badge to get wrong. What is new is `lib/catalogue-approvals.ts`: the counting and the role gate.

- **Inventory** counts **every** pending stock action — Edit, Adjust, Reserve and Transfer alike. It shipped
  counting Edits only, on the reading that *"initiate edit"* meant the edit panel; the owner asked for the rest to
  be included (*"include this in flashing notification"*), and they were right — an adjustment sitting unapproved
  needs someone to look at it just as much, and a badge that ignored it made the Inventory row's amber "Pending"
  chip look like it was flashing about nothing. The badge's label says "stock change", not "edit", for the same
  reason: naming one of the four kinds would be wrong three times out of four.
- **Products** counts pending `ProductChange` rows. Every one is a Purchaser's save — a price owner's own writes
  straight through and never parks.
- A proposer keeps seeing their own change in the count. It is still waiting, and a badge that vanished for the
  person who raised it would read as "done".

### One departure from the four roles, and why

The Warehouse gets the **Inventory** badge but not the **Products** one. The Products pending card shows a
field-by-field diff **including supplier prices**, and the Warehouse is not a price viewer (`PRICE_ROLES` in
`price-visibility`), so that page already withholds the card from them. Badging a tab that will show them nothing is
a dead end; rendering the card instead would leak the very figures that list exists to withhold. They keep the
Inventory badge, where they are a party to the handshake. **Say the word if the Warehouse was meant to see product
prices** — that is a policy change, not a UI one.

- The badge's screen-reader label now follows the tab. It used to say *"3 ready to view"* for every count, which on
  Inventory would have told someone the opposite of the truth.

### Refresh cadence — worth knowing

The count is computed in the app layout, so it updates on navigation, on a page load, and within ~8s on the pages
that already run `AutoRefresh` (My Dashboard, Orders, a quotation). It does **not** tick on a page that has no
auto-refresh; putting `AutoRefresh` in the layout would make every page in the app re-fetch every 8 seconds, which
is a far bigger change than a badge and not one to make quietly.

### Verified — 5 new tests

- Every kind counts (Edit, Adjust, Reserve, Transfer); the Purchaser and the Payment Approver get both counts; the
  Warehouse gets Inventory only; Accounting and a role-less user get nothing; and both clear once decided.
- A missing table counts as **0** rather than throwing — this runs in the layout, so an error here would take every
  page down with it.
- Full suite **116 passed, 1 failed** — the pre-existing `selectFan` CEBDD failure on `main`, untouched. Typecheck,
  lint and build clean. No migration.

## 2026-08-28 · Catalogue spreadsheets belong to the price owner

- **Owner's instruction:** *"only the admin/payment approver can download or upload csv or excel file."*
- A spreadsheet is the catalogue in bulk: an upload writes every price at once, a download carries the whole price
  list out. Same authority as the price itself, so it lives beside it — `canTransferCatalogueFiles()` in
  `lib/price-authority.ts`, a separate name and message from `canSetCataloguePrice` because it is a separate
  question and one may be relaxed later without the other.

### What is now Admin / Payment Approver only

| Surface | Was |
| --- | --- |
| Products → Import from file | Purchaser / Payment Approver / admin |
| Products → Download Excel / CSV | **anyone who could open the page**, view-only roles included |
| Products → Export full product list (CSV) | any non-Sales user, by URL |
| Products → Export catalogue codes (CSV) | any non-Sales user, by URL |
| Inventory → Import from file | Purchaser / Warehouse / admin |
| Inventory → Download Excel / CSV | **anyone who could open the page**, view-only roles included |

- **Enforced on the server, not just hidden.** Both imports return the refusal (a thrown Server Action message is
  redacted in production) and both `/api/` exports answer **403**. A hidden button is not a control — the URL and
  the action can both be called without the screen.
- **The import gate REPLACES the old role guard rather than stacking on it.** `requireItemCreator` (Purchaser /
  Warehouse / admin) and `requireProductManager` (Purchaser / Payment Approver / admin) are each wrong here in a
  different direction — one lets a Purchaser upload prices, the other turns away a Payment Approver who holds no
  second role. Running both would have made the owner's rule unenforceable for a plain Payment Approver, which the
  new tests caught.
- Two now-dead price-stripping passes went with it: the imports used to drop a non-owner's price columns and say so.
  Only the owner reaches that code now, so the file's prices are written as given.

### One honest limitation

The **Download Excel / CSV** buttons build the file in the browser from rows already rendered on the page. Removing
them takes away the convenience, not the data — anyone who can still open Products or Inventory can read what is on
screen. Closing that properly means narrowing who may open the pages at all, which is a different decision and not
one to make silently. Say the word if it was meant.

### Left alone, deliberately

- The **Catalogue backup** (Admin → Catalogue) was already admin-only — stricter than asked, so untouched.
- Every other CSV/Excel in the app: quotations, job orders, purchase orders, sales and expense reports, the
  duplicates and suppliers exports. They carry order and quotation data, not the catalogue price list, and locking a
  Sales user out of their own quotation export is not what was asked. **Say the word if it was.**

### Verified — 3 new tests

- The Purchaser's upload is refused on **both** screens, with the reason, and nothing is written; the Warehouse's is
  refused too; the Payment Approver's lands **with its prices** on both.
- Full suite **111 passed, 1 failed** — the pre-existing `selectFan` CEBDD failure on `main`, untouched. Typecheck,
  lint and build clean. No migration.

## 2026-08-28 · The price owner confirms an Inventory edit and a Products save

- **Owner's instruction:** *"when propose edit button in inventory and save button in products is pressed let the
  admin/payment approver confirms/approves first before allowing to save."*

### ⚠️ Run migration `0047_price_owner_confirmation` in Supabase

Both halves need it (a third sign-off column on `StockAction`, and the new `ProductChange` table). Until it runs,
the Products queue reads as empty and a non-owner's save answers *"The product-approval table isn't set up yet."*
The migration also back-fills the price-owner slot on EDIT stock actions that were already fully approved under the
old two-party rule, so nothing in flight is stranded.

### Inventory — a third signature on "Propose edit"

- `StockAction` gains `approverByName` / `approverAt`. **EDIT only**: it carries the unit cost and selling price, so
  Warehouse + Purchaser is no longer enough. `ADJUST` / `RESERVE` / `TRANSFER` move stock, not money, and are
  untouched — the rule lives in one place, `stockActionComplete()` in `lib/stock-action.ts`.
- **This closes a live hole.** The A+B work reserved the price on `updateStockItemMeta`, but the edit panel does not
  go through it — it proposes a `StockAction`, and that path wrote the cost with two non-owner signatures. A
  Purchaser could set any unit cost by proposing an edit and having the Warehouseman approve it.
- The proposer still fills exactly **one** slot, the one their designation answers for. Filling every slot they
  could sign would let an admin (who holds all three) push a change through alone — the opposite of the control.
- The panel now says so before you click, and the pending card names *Admin / Payment Approver* among the awaiting
  parties and shows the third line. The dashboard task list routes an edit to them once the other two are in.

### Products — Save / Add / Delete are parked, not stripped

- A new `ProductChange` row holds the proposal **whole, prices included**, until an Admin / the Payment Approver
  confirms it. Their own Save still writes straight through — they are the confirmer.
- **A deliberate reversal of one detail from the A+B work.** The supplier-price inputs went read-only there; they
  are editable again. With the whole save now parked, a locked box would leave a Purchaser who
  spots a wrong price with no way to say so — and the price still only reaches the catalogue on the owner's click.
  The rule "only the owner SETS a price" is intact; what changed is that a non-owner may now **propose** one.
- The screen distinguishes *held* from *failed*: a parked save keeps its panel open with an amber line, because a
  save that quietly queues looks exactly like one that worked until someone reopens the row and finds it unchanged.
- The queue sits at the top of Products, visible to everyone who can manage products (the proposer has to see their
  save is waiting, not lost) with Approve / Reject for the owner and **Withdraw** for the proposer. Each row shows a
  field-by-field before → after and a **Price change** flag, so the owner confirms a change, not a name.
- **Scope, said plainly:** the per-product Save / Add / Delete go through the queue. The bulk tools — Delete
  selected, Remove no-supplier items, Clear all, and the CSV/Excel import — do **not**; they are list maintenance
  taken deliberately, and parking hundreds of rows one at a time would make the queue useless. The import still
  drops a non-owner's prices outright, as before.

### Verified — 13 new tests against a real Postgres

- **Inventory (5):** the edit is held after Warehouse + Purchaser and the item does not move; it applies on the
  owner's sign-off and only then; an early click is told who is still missing; a quantity adjustment still applies
  on the old two-party rule; and the owner's own proposal does not skip the other two.
- **Products (8):** a parked change applies **verbatim** (the proposed price included); a rejection leaves the old
  price with the reason on record; the Purchaser cannot approve their own; a change cannot be decided twice; only
  the proposer withdraws their own; a removal is parked too; an approval does not resurrect a product deleted while
  it waited; and the owner's own Add/Save park nothing.
- Two existing price-authority tests were **rewritten, not patched**: the Purchaser's product save used to half-land
  with the price silently dropped, and now waits whole. That is the behaviour change, stated rather than hidden.
- Full suite **108 passed, 1 failed** — the pre-existing `selectFan` CEBDD failure on `main`, untouched. Typecheck,
  lint and build clean. DB-backed suites need `--no-file-parallelism`: they share one database.

## 2026-08-28 · Part B — a PO price off the catalogue needs a reason

- **Owner's instruction, completing A+B:** *"purchaser, warehouse and anyone who can access purchasing tab and
  inventory tab can still access, can view only but cannot edit."* Access is untouched; only the price is reserved.

### View stays, edit goes

- `PRICE_EDIT_ROLES` in `price-visibility.ts` moves from `["purchaser"]` to `["payment_approver"]`, matching the
  server rule in `price-authority.ts`. **`PRICE_ROLES` (viewing) is deliberately unchanged** — the Purchaser and
  everyone else who can open Inventory / Products still sees every price.
- The screens now say so instead of just failing on save: the Products supplier-price inputs go **read-only** with
  *"Prices are set by an Admin or the Payment Approver. You can still add suppliers and codes here."* Inventory
  already threaded `canEditPrices`, so its price edit simply disappears while the price columns stay visible.
- **Not widened:** the Warehouse still cannot *see* prices (`PRICE_ROLES` is purchaser / accounting / engineer /
  admin, by an older deliberate policy — money is hidden from Warehouse, Plant Manager, Logistics). The owner's
  sentence reads as "don't lock people out", not "show Warehouse the money", and quietly widening commercial
  visibility on an ambiguous reading would be the wrong way to be wrong. **Say the word if it was meant.**

### The override

- `POLine` gains an optional `priceOverride { reason, byName, at, catalogue }`. `catalogue` is the figure *at the
  moment of the override*, so the record still makes sense after the catalogue is later corrected.
- **The form** keeps the price read-only, with *different price…* to unlock it, a reason box, and a one-click way
  back to the catalogue figure. Unlocking resets when the supplier changes, because that refills every line and the
  old decision no longer refers to the same number. A saved override arrives already unlocked so its reason shows.
- **The server is the control.** `savePurchaseOrder` rebuilds the catalogue and refuses an unexplained deviation —
  *"BELT B-50 … is priced at 128 but the catalogue says 210. Give a reason…"*. A read-only input is a courtesy; the
  request can be replayed with any price.
- **Never a block on the price itself**, per the owner's choice: a supplier quoting something new on a Friday must
  not stop purchasing. The deviation is recorded and reviewed afterwards.
- **A re-save does not demand the reason again.** An untouched line carries its stored reason forward, and the
  original `byName` / `at` are preserved rather than restamped — otherwise fixing a typo in the remarks would
  rewrite who authorised the price and when.

### One builder, three consumers

- The catalogue build was inline in the Purchasing page and **copied again** by the audit; a third copy for the
  save would have been the drift this codebase keeps getting bitten by. It is now `src/lib/po-price-catalog.ts`,
  used by the save and the audit — the two that must agree.

### Verified — 11 new tests against a real Postgres

- **Catalogue (5):** the chosen supplier's own price; the lowest price when that supplier lists none; the inventory
  unit cost when no supplier price exists; `null` for an uncatalogued product; and 1 HP vs 2 HP motors priced from
  their **own** product.
- **Save gate (6):** the catalogue price saves silently; a different price with **no reason is refused and nothing
  is written**, naming both figures; with a reason it is stored and stamped with the purchaser's name, the time and
  the ₱210 catalogue figure; a re-save keeps the original stamp; an uncatalogued product is left alone; and going
  back to the catalogue price **clears** the override.
- Full suite 71 passed, 24 skipped (the DB-backed suites). Typecheck + lint + build clean. No migration —
  `priceOverride` rides in the existing `PurchaseRequest.po` JSON.
- **Still pre-existing:** the CEBDD `selectFan` failure on `main`.

## 2026-08-28 · The catalogue price belongs to the Admin and the Payment Approver

- **Owner's decision**, answering "is it alright to disallow the purchaser to change price in PO creation?":
  option **A and B together** — A moves who owns the price, B records any deviation at the line. This entry is A.
- **Why A alone would have been theatre.** The Purchaser already owned both catalogue screens: `Products` (admin +
  purchaser) and `Inventory` (admin + warehouse + purchaser). Locking the PO field and saying "change it in
  Products" would have moved the same person to a different tab to type the same number.
- **Only the PRICE FIELDS are reserved**, never the screens — new `src/lib/price-authority.ts`. The Warehouse still
  adjusts quantities; the Purchaser still adds items and products, sets suppliers, codes, units and categories.
  Locking the tabs would have stopped people doing their jobs.
  - Inventory: `unitCost` / `sellPrice` on create, on the meta edit, and in the bulk import.
  - Products: the supplier `price`, on create, on edit and in the import.
- **A non-owner is never refused — the price is simply left alone.** A Purchaser's new item is created *unpriced*
  rather than rejected, and their edit to a name, code or location lands while the price stays as approved. Refusing
  the whole save would have made an approved price a blocker on unrelated work.
- **Neither importer is a way round it.** Both drop the file's prices for a non-owner and **say so in the result** —
  a silently ignored column looks like a broken import, and this codebase has already been bitten by that.
- **A gap the tests caught, not the reading.** `requireProductManager` was admin + purchaser, so the Payment
  Approver **could not open Products at all** — they would have owned a figure they had no way to reach. They are
  now allowed in. Inventory needed no equivalent: `updateStockItemPrices` is already a price-only action, so the
  Payment Approver can set inventory prices without broader inventory rights.
- **7 tests** in `src/lib/price-authority.test.ts`, against a real Postgres (skipped unless `TEST_DATABASE_URL` is
  set). As much about what STAYS possible as what is blocked:
  - the authority admits Admin and Payment Approver, and refuses Purchaser and Warehouse;
  - the Payment Approver sets a supplier price; the Purchaser's price is ignored **but the product is still created**;
  - a Purchaser renaming a product and adding a supplier code keeps both edits while the approved ₱210 stands;
  - the Admin prices a stock item; the Purchaser's item is created with its **quantity and reorder level** intact
    and the price at zero;
  - the Warehouse's category / location / reorder-level edit lands while unit cost and sell price stay as approved.
- Full suite 71 passed, 13 skipped (the DB-backed suites). Typecheck + lint + build clean. No migration.
- **Part B is next**: the PO line price read-only by default, with a "use a different price" override that records
  who, when and why — kept open to the Purchaser, so a supplier's new quote never stops purchasing.

## 2026-08-28 · A new PO line starts at the catalogue price

- **Owner-instructed:** *"when creating PO get the item price in product tab or inventory tab — the price of 2
  sources are same."* Products and Inventory carry the same figure, so either answers the question.
- **The gap was a deliberate refusal.** `catalogReferencePriceFor` filled a new line only when the product had a
  **single unambiguous** price; when several suppliers listed *different* prices it returned `undefined` on the
  reasoning that seeding one supplier's price before the supplier is chosen might seed the wrong one. In practice
  that left the box **blank** — and a blank box gets filled from memory. That is how a PO reaches a price no
  supplier lists.
- **Now it always seeds the catalogue's figure**: the single price when suppliers agree, otherwise the reference
  price (lowest supplier price, else the inventory unit cost). Picking a supplier still force-overwrites with that
  supplier's own price, so the seed can only ever be replaced by something more specific. A real catalogue price
  that a supplier pick refines beats a blank that gets typed over.
- **The catalogue price is now visible on the line.** When a typed price disagrees with the catalogue, the
  catalogue figure appears under the box in amber — click it to apply. Previously a wrong figure was invisible
  until the PO had been approved, printed and vouchered. This is the "warn, don't block" answer to the question
  left open earlier: a negotiated price is legitimate, so it is shown, not prevented.
  - Uses the chosen supplier's price when they list one, else the reference figure — the same rule as the seed.
- **6 more tests** (17 in `po-catalog.test.ts` now): agreeing suppliers seed their common price; **disagreeing
  suppliers now seed rather than blank** — the behaviour change, locked in; no supplier price falls back to the
  inventory unit cost; an uncatalogued product still seeds nothing; a new PO fills every catalogued line; and a
  price already on the line is never overwritten (so a requisition's carried `@price` survives).
- Full suite 71 passed, 6 skipped. Typecheck + lint + build clean. No migration.
- **Still pre-existing:** the CEBDD `selectFan` failure on `main`.

## 2026-08-28 · The price audit stops reporting rounding

- **From the production list**: a VFD at **₱128,785.00** against a listed **₱128,786.15** — ₱1.15 on a ₱128k line —
  and a belt ₱0.60 out. In a list of thirty rows, noise like that hides the rows that matter.
- **Both tests must pass to suppress**: line-total impact under **₱20** *and* under **2%** of the line. Requiring
  both is what stops a tiny per-unit gap being dismissed on a huge quantity — ₱0.10 out on 10,000 pieces is ₱1,000
  and still reports.
- **Six assertions on the real figures** from that list: the VFD (₱1.15), BELT A-28 (₱1.20 line gap) and the IDEC
  switch (₱6, 1.06%) are suppressed; CRS ROD 5" (₱120 gap), STAIN. NUT (₱0.80 → ₱3.20, a 4× price) and the
  10-centavos-on-10,000-pieces case all still report.
- Full suite: 65 passed, 6 skipped. Typecheck + build clean. Read-only; no migration.

### Reading the production list that prompted this

The list the owner sent was produced **before the matcher fix** (`df86d78`, pushed but not yet merged), and it
contains its own proof of the cross-matching:

- **three different G.I. BOLT sizes on one PO** — 5/16 × 1, × 1/2, × 3/4 — all compared against **₱1.40**;
- **three PULLEY sizes** — 7-1/2", 5-1/2", 5" — all compared against **₱432**;
- **four motor ratings** all compared against **₱12,822** or **₱10,440**.

Those separate once the fix lands. Two findings in that list are NOT explained by the matcher and are worth the
owner's eye:

- **ANLY TIMER AH3NC (PO-618)** — PO ₱2,060 against a listed ₱1,030, **exactly double**, on qty 2. That is the
  signature of a line total typed into the unit-price box; the PO totals ₱4,120 for two timers.
- **BELT B-50 (PO-555)** — PO ₱225 against a listed **₱128**. The catalogue said **₱210** when this investigation
  started (PO 615, where the PO carried the ₱128). The product's price appears to have moved since; worth
  confirming which figure is right before correcting anything.

## 2026-08-28 · The product matcher could not tell a 2 HP motor from a 1 HP one

- **Owner-approved**, after the production Data check returned ~35 flagged PO lines and several looked wrong in a
  way that implicated the audit itself.
- **The real defect, and it is not in the audit — it is in the live PO price autofill.** `tokenize` in
  `po-catalog.ts` dropped every token shorter than two characters, which **erased the rating** from a whole family
  of products:

  ```
  INDUCTION MOTOR 2 HP, 1PH, 4 POLE …  → ["induction","motor","hp","1ph","pole","foot","mounted","teco"]
  INDUCTION MOTOR 1.5 HP, 1PH, 4 POLE… → ["induction","motor","hp","1ph","pole","foot","mounted","teco"]
  INDUCTION MOTOR 1 HP, 1PH, 4 POLE …  → ["induction","motor","hp","1ph","pole","foot","mounted","teco"]
  ```

  Three different motors, **identical token sets** — `1.5` split into `1` and `5` and both vanished. The
  cross-model guard written to stop `32CHH` matching `24CDH` had nothing left to guard with, so a 2 HP line matched
  the 1 HP product at ₱12,822. `G.I. BOLT 5/16 X 3/4` likewise matched `… 5/16 X 1`. **`matchKey` is what the PO
  form's autofill uses**, so picking a supplier could pre-fill a motor line with a different rating's price — a far
  better explanation for several flagged rows than anyone mistyping.
- **Fix — two rules, both needed**, and the second only surfaced because the first was tested rather than assumed:
  1. never drop a token carrying a digit;
  2. keep alphanumeric runs and decimals whole. A first attempt split `1ph` into `1` + `ph`, and that stray `1`
     satisfied the 1 HP product's guard, so 2 HP *still* matched 1 HP. Matching `[a-z0-9]+(?:\.\d+)?` keeps `1ph`
     and `1.5` intact and the confusion goes away.
- **11 tests in `src/lib/po-catalog.test.ts`** lock it in: all four motor ratings pick their own product, both bolt
  lengths stay apart, belts and angle bar still match through an order-reference suffix, and **both KDK cassettes**
  — the case the matcher was originally written to protect — still match, so one family cannot be fixed by breaking
  the other.
- **The audit also learned about units.** A PO priced per **piece** against a catalogue price per **box** is not a
  discrepancy, and reporting it as one buried the real ones (BLIND RIVETS ₱0.22 vs ₱170, CRS ROD ₱6,600 vs ₱100).
  New `unit_mismatch` kind with a `pc/pcs/piece/each/unit` alias table, shown separately, sorted last, and offering
  no "would be" figure — called out rather than hidden, since a PO priced in the wrong unit is its own problem.
- **Verified end to end against a real Postgres**, 7 assertions: a 2 HP line at its own correct price is **no longer
  flagged at all** (a whole class of false positive gone); a 2 HP line priced at the 1 HP figure **is** flagged and
  compared against the right product; per-piece vs per-box classifies as a unit mismatch with no correction
  suggested; the inventory-cost signature still fires; unit mismatches sort last.
- Full suite: 65 passed, 6 skipped (the DB-backed inventory tests). Typecheck + lint + build clean. No migration.
- **The earlier production list should be re-read after this deploys** — a good share of those ~35 rows were the
  audit comparing against the wrong product, and will disappear.
- **Still pre-existing and untouched:** `selection.test.ts > selectFan — direct drive (CEBDD) … 4-pole band` fails
  on `main` too.

## 2026-08-28 · Inventory import can rename an item, and a ghost stops blocking it

- **Reported:** re-importing the stock list returned *"Item Code CAT00100 is already used by another item"* on three
  rows, while three others updated fine.
- **Two defects, both certain from the code:**
  1. **Renaming was impossible.** The update path wrote sku, barcode, unit, category, location, reorder level, unit
     cost, sell price and quantity — **never `name`**. So the round trip this panel advertises (Download Excel →
     edit → Import) could change every field except the one people most often fix.
  2. **The guard counted deactivated rows.** It rejected a row whenever *any* item held the code under a different
     name, with **no `active` filter** — yet "Clear all" and "Merge duplicates" only DEACTIVATE, keeping the code.
     A merged-away ghost therefore blocked its own live item permanently. The page in the screenshot shows
     *"Merge duplicates (4)"* and *"Possible duplicate items (5 groups)"*, so ghosts exist in this data.
  Either defect alone produces the reported error.
- **The Item Code now identifies the item.** When exactly one live item holds it, that IS the row's item and its
  name may change. Errors remain for the cases that are genuinely ambiguous, and **name the offender** — the old
  message never said which item was in the way, so it could not be acted on:
  - the code is spread over several live items → *"…is shared by more than one item (“ITEM ONE”, “ITEM TWO”). Merge
    or re-code them first."*
  - the new name already belongs to a different item → *"Renaming Item Code … (currently “…150mmØ SS201”) to “TAKEN
    NAME” clashes with the existing item CAT00300."*
- **A rename must target the row it resolved**, not re-look-up by the new name — that would find nothing and create
  a duplicate under the code that is about to move. The lookup now starts from the resolved id.
- **My first rule was wrong and the tests caught it.** It treated any differing owner as a rival, so the inactive
  ghost still blocked CAT00102 — the very case the change exists to fix. Only *live* items compete for a code now.
- **Six tests, `src/app/(app)/inventory/import-stock-items.test.ts`**, against a real Postgres (skipped unless
  `TEST_DATABASE_URL` is set, so `npm test` stays green without one):
  - renames three items in place — 3 updated, 0 created, no errors, and the 100mm item keeps its **quantity 3** and
    its row identity, so stock and ledger history survive;
  - a deactivated duplicate holding the same code no longer blocks;
  - a code shared by two **live** items is still refused, and the message names both;
  - a rename onto a taken name is refused, naming the current name and the clashing code;
  - re-importing an unedited file changes no values (only `updatedAt` moves — the import rewrites identical values,
    which is pre-existing);
  - a genuinely new item is still created with a generated code.
- Panel copy corrected: it claimed matching was by **name** when the code already took precedence, and never
  mentioned the `sku` column that Download Excel emits — which is what makes the round trip work at all.
- Typecheck + lint + build clean. No migration.
- **Pre-existing failure, untouched:** `selection.test.ts > selectFan — direct drive (CEBDD) … 4-pole band` fails on
  `main` too (expected 2 to be 4). Unrelated to this change; flagging rather than fixing, since it is fan-selection
  logic.

## 2026-08-28 · Correction: the ₱128 did not come from inventory cost

- **My earlier diagnosis was wrong, and the page shipped saying so.** I claimed PO 615's ₱128 came from the seeding
  fallback *"lowest supplier price, else the stock item's unit cost"*, assuming BELT B-50's unit cost was ₱128.
  **It is ₱210** — owner supplied the Inventory screen showing it. Corrected in `src/lib/po-price-audit.ts` and in
  the Data check copy.
- **Re-traced every automatic path, and all of them give ₱210:**
  - the chosen supplier's catalogue price — WINGS lists ₱210;
  - the reference price — `min(supplier prices)` = ₱210;
  - the stock unit cost — ₱210;
  - the description matcher — verified directly: `poLineFromPRItem("2 pcs · BELT B-50 (JO 2600080)")` parses to
    qty 2 / unit `pcs` / description `BELT B-50 (JO 2600080)`, which `matchKey` resolves to the `belt b-50`
    product, returning WINGS ₱210. So auto-fill was working and would have offered ₱210.
  - the embedded `· @<price>` marker — real, and it *does* override the catalogue (it arrives as a pre-filled
    price, and `withCatalogPrices` only fills blanks). But it has exactly **one writer**,
    `autoRaiseBoughtInRequisition`, on the ORDER bought-in path. PO 615 is a **department** requisition (Fans &
    Blower, JO 2600080), which never carries the marker. Ruled out.
- **So the ₱128 was not produced by the catalogue.** It was typed, or filled when the catalogue held a different
  price. Which of those cannot be told apart from the data — nothing records the origin of a line price.
- **The actual defect is the absence of a check, not a bad source.** Once a price is in the box **nothing ever looks
  at it again**: `withCatalogPrices` fills blanks only (it overwrites solely when the supplier is re-picked), and no
  later step — save, approve, print, voucher — compares the line to what the supplier lists. A wrong figure travels
  untouched to a signed voucher. That is why the audit page exists, and its copy now says this rather than the
  inventory-cost story.
- The `inventory_cost` classification is kept — it is a real signal if it ever occurs — but is no longer presented
  as the cause. PO 615 classifies as **`differs`**, which is correct: ₱128 is a price no supplier lists.
- Typecheck + build clean. Still read-only; no migration.
- **Owner's instruction for the fix:** *"Do not stop from seeding in Inventory or Products… Make other way to wire
  the supplier price to PO."* So the seeding stays; what is missing is the PO form showing the supplier's listed
  price against each line and flagging a disagreement before the PO is approved. Phase 4 is frozen — awaiting
  approval of the specific change.

## 2026-08-28 · Data check: PO line prices against the product catalogue

- **Reported:** PO 615 bought BELT B-50 at **₱128** while both of that product's suppliers list **₱210** — 2 pcs
  billed at ₱256 instead of ₱420. Owner asked whether it happened elsewhere.
- **Found the mechanism, in Phase 4's own price seeding.** A PO line's price is filled from the catalogue; when the
  chosen supplier has no saved price the fill drops to the REFERENCE price, defined in
  `src/app/(app)/purchasing/page.tsx` as *"lowest supplier price, else the stock item's **unit cost**"*. That last
  fallback is the trap: **inventory unit cost is a costing figure, not an offer from a supplier**, so a line seeded
  from it goes out at a price nobody quoted. ₱128 is BELT B-50's unit cost; ₱210 is what the suppliers sell it for.
- **New read-only section on Admin → Data check**, `src/lib/po-price-audit.ts`, checking every priced PO line
  against the catalogue and splitting the results, because the two kinds are not equally suspicious:
  - **`inventory_cost`** — the line's price equals the stock unit cost and **no supplier lists that price**. The
    signature of the fallback, and the strongest evidence of a genuinely wrong price. Sorted first.
  - **`differs`** — simply not what the supplier lists now.
- **The audit reuses the seeding logic rather than re-implementing it.** It builds the catalogue exactly as the
  purchasing page does and resolves descriptions through `matchKey` — the same matcher — so the audit and the
  seeding can never disagree about what a product costs, and `BELT B-50 (JO 2600080)` resolves the same way in both.
  `matchKey` gained an `export` keyword; no behaviour changed, and a local copy would have been the thing that
  drifts.
- **A caveat that stays attached to every row**, in the UI as well as the code: **a PO legitimately records the
  price agreed at the time.** A supplier that raised its price later makes a difference *history*, not an error. The
  audit narrows 1000+ lines to a handful worth looking at; it does not decide them.
- **A trap caught by testing rather than reading.** The first version read the stock cost via `fallbackPriceFor`,
  which returns the **reference** price — the lowest *supplier* price whenever the product has one. For BELT B-50
  that is ₱210, so the check compared 210 against 210 and classified the reported line as a plain "differs",
  missing the very signature it was built to find. The unit cost now comes from the inventory map directly.
- **Verified with 13 assertions** against a real Postgres seeded to the reported shape — two suppliers at ₱210, a
  stock item at ₱128, and a neighbouring BELT B-40:
  - flags PO 615, classifies it `inventory_cost`, reports ₱128 vs ₱210, identifies the ₱128 stock cost, and
    computes ₱256 → **₱420**;
  - catches a second item seeded from its own ₱99 unit cost **without confusing it with B-50**;
  - stays silent on the correct price carrying a `(JO …)` suffix, on the second supplier at the same price, and on
    B-40 at its own price;
  - ignores an item absent from the catalogue instead of guessing;
  - sorts `inventory_cost` above `differs`.
- Typecheck + lint + build clean. Read-only; no migration.
- **Not changed — Phase 4 is frozen.** The fallback that causes this is still live. Fixing it (stop seeding a PO
  price from inventory unit cost, or mark such a line as unpriced so the purchaser must enter one) needs the owner's
  approval, as does correcting PO 615's ₱128.

## 2026-08-28 · Duplicated quotations stop inheriting the original's order

- **Owner-approved**, following the production scan: 3 of 1047 quotations affected, in two different shapes.

### The fix — the deny-list becomes an allow-list

- `duplicateQuotationToCustomer` copied the source's whole `classification` and deleted three keys (`sale`,
  `revision`, `revisions`). That list was written **before the order workflow moved into the same blob** and was
  never revisited, so every duplicate inherited `classification.workflow` — the source's stage, approval stamps,
  job orders, MRFs, delivery batches and closing documents. Nothing anywhere resets it, so a won duplicate could
  show as already **closed** having done no work. It also carried `saleDocReads` / `slipValidations` keyed to the
  **source order's files**, plus `followUp`, `sentAt`, `revisedAt`, `revisionRestore` and both AI read counters.
- Now inverted: **nothing crosses unless it is named or provably product-side.** The default is drop, which is what
  makes it safe against the next key someone adds — the exact way this broke.
- The invariant that makes an allow-list possible here: the builder's own classification fields are plain
  **strings**, while every piece of order / sale / document state is an object, array or number. Only two lifecycle
  values are strings (`sentAt`, `revisedAt`) and they are named. `pricing` is carried explicitly.
- Worth recording: `meta.classification` is typed `Record<string, string>` but **the builder never sends it** —
  product data lives per-item in `specsSnapshot`. So that blob is lifecycle state almost end to end, which is why
  an allow-list this small is correct rather than lossy.

### The repair — one write, and the guard is the whole point

- New **Admin → Data check** action: clear a wholly-inherited workflow so the order restarts at Phase 1, and drop
  document reads pointing at another order's files.
- **It refuses unless EVERY dated step predates the quotation.** The scan found two shapes and only one is safe to
  clear:
  - **3276J** — 21 of 21 steps inherited, including duct job orders, proofs and the final payment check. It has
    done none of its own work. Safe to reset.
  - **3020J / 2941J** — 1 of many. They inherited a single `doc_check` and then ran the rest of the workflow
    **legitimately**; both are genuinely closed. Clearing those would destroy weeks of real production and delivery
    records, so the action refuses and the page explains why instead of offering a button.
- The guard is recomputed **from the database inside the action**, never taken from the page, so a stale or edited
  request cannot get past it. Two-step confirm in the UI is a courtesy, not the guard.
- The order's own `sale` — arrangement and payments — is its own and is never touched. Only *foreign* document
  reads are removed; the order's own are kept. Every reset appends to `classification.workflowResets` with who,
  when, how many steps and which source, because a closed order silently returning to Phase 1 would be worse than
  the bug.

### Verified — 28 assertions against a real Postgres

- The allow-list drops all 12 lifecycle keys, keeps `pricing` and a builder string, and a duplicate now opens at
  `payment_review`.
- The scan separates the two shapes (3/3 vs 1/3).
- **The guard refuses the partly-inherited order** — *"2941J did 2 of its own workflow steps, so its workflow is
  not purely inherited"* — and that order is left closed and untouched.
- The wholly-inherited one restarts at `payment_review` while **keeping its own payment record and its own document
  read**; its foreign `slipValidations` is removed entirely; an audit note is written; and the scan afterwards
  reports only the partly-inherited order.
- Typecheck + lint + build clean. No migration.

### Left alone deliberately

- **3020J and 2941J keep their false `doc_check` stamp.** Owner's call, taken on the reasoning that stripping an
  approval from an already-closed order muddies the audit trail more than a wrong name and date does. The page now
  states plainly what those two inherited and that the step was never actually performed for them.

## 2026-08-28 · Data check: how much of an order is inherited, not just that some is

- **The production scan found 3 of 1047 quotations affected**, and they are not the same problem — which the page
  could not show, because it only reported the count of inherited steps, never the total:
  - **3276J** (MALERA, dup of 2892J) — **21** predating stamps including duct job orders, proofs and the final
    payment check, plus a `slipValidations` entry pointing at another order's deposit slip.
  - **3020J** (INOVUS, dup of 2648J) and **2941J** (H&H, dup of 2803J) — **1** predating stamp each, both
    `approvals.doc_check.at`, both dated 3 Aug ~10:05.
- **So the page now prints "N of M recorded steps"** and says which case it is in plain words: *"Every recorded step
  came from the other order — this order has done none of its own"* versus *"The remaining N happened after this
  order was created, so they are its own work."* That one ratio is the whole diagnosis, and it decides the repair:
  a wholly inherited order never ran its workflow and must restart, while an order with one inherited step was
  worked properly and merely started one step ahead. Repairing those two the same way would destroy real work.
- **The production data corrected two of my assumptions**, both harmlessly:
  - The real stamp keys are **snake_case** (`doc_check`, `payment_cleared`, `jo_received`, `client_notified`,
    `final_pay_checked`) — my seed had guessed camelCase. The detector walks the blob for *any* ISO timestamp
    rather than looking up known keys, so it never depended on the naming. That generality is why it worked
    first time against real data.
  - The workflow holds far more dated events than approvals — `jobOrders.duct.issuedAt`, `startedAt`,
    `finishedAt`, `proofs.0.uploadedAt`, `ductJobOrders.0.approvedAt`. All correctly counted.
- **Fixed a copy bug in the singular case**: "1 document read **point** at another order's files" → "points".
- Verified by rendering the page against both shapes seeded from the real numbers: 5-of-5 reports "none of its
  own", 1-of-4 reports "the remaining 3 are its own work".
- Typecheck + lint + build clean. Still read-only; no migration.
- **Outstanding, both awaiting the owner and both frozen-area:** the code fix in `duplicateQuotationToCustomer`
  (invert the deny-list to an allow-list), and the repair of the three orders — which now needs two different
  treatments, not one.

## 2026-08-28 · Admin → Data check: which orders are carrying another order's state

- **The scan is now a page, not a command.** Admin → **Data check** runs it with the credentials the app already
  holds, so answering "is this order really finished, or is it wearing 2892J's stamps?" is a click. The
  command-line form asked the owner to clone the repo, install Node and paste a production database password into a
  terminal — for a question that needs answering once.
- **Nothing on the page can change an order.** It reads and prints; there is no action, no button, no write path.
  That matters because the underlying subject is the frozen order workflow, which is untouched by this change.
- **One detector, two front ends.** The logic moved into `src/lib/inherited-workflow-scan.ts`; the page and
  `scripts/scan-inherited-workflows.ts` both call it, so they cannot drift into disagreeing about what counts as a
  hit. The script is now printing only.
- **Two tests, neither of which can fire on a clean order:**
  - **Time travel** — an approval stamp dated *before the quotation itself existed* cannot be that order's own
    work. This is the decisive one: it needs no knowledge of how the row was created, so it catches inherited state
    from any route, and it still fires on a duplicate that was later worked on legitimately.
  - **Foreign file paths** — `saleDocReads` / `slipValidations` are keyed by storage path, and an order's paths all
    start `sales/<that order's id>/`. Anything else came from another order.
- **Verified by rendering the page itself, in both states**, against a seeded database — not by reading the JSX.
  With the bad row present it reports *"1 order affected"*, names the quote, shows `stage: closed`, lists all seven
  predating stamps and both foreign paths. With the inherited blob removed it flips to *"Clear — No order is
  carrying state from another order."* The four seeded cases also confirm it stays quiet where it should: the
  legitimately-worked source order, a clean order with its own workflow, and an unaffected duplicate are all left
  alone.
- **Still not run against production** — this session has no database credentials, only `.env.example`. The page is
  the delivery mechanism for that.
- **Two small facts worth recording**, both found by hitting them:
  - `WON` is an **Inquiry** status, not a `QuotationStatus` (which is `DRAFT | PENDING_APPROVAL | APPROVED | SENT`).
  - `Customer` has no `createdById`.
- Typecheck + lint + build clean. No migration.
- **The bug itself is still unfixed and the affected order still needs repairing** — both are frozen-area changes
  awaiting the owner's go-ahead. This change only makes the damage visible.

## 2026-08-27 · Catalogue backup: download the lot, edit it, upload it back

- **New on Admin → Catalogue: a "Backup & bulk edit" card** with *Download Excel*, *Download CSV* and *Upload
  Excel / CSV*. The download is the upload format, so a backup is a restore and a spreadsheet edit is a bulk update.
- **Upload reuses the existing catalogue importer** (`/api/admin/import`, type `catalogue`) rather than growing a
  second one. It already validates every row in memory before touching the database, reports failures per row
  without aborting the batch, and matches on `modelCode` — which is what makes a re-upload an *update* instead of a
  pile of duplicates. Nothing is ever deleted by uploading.
- **Export is a new admin-only route** `/api/admin/catalogue/backup?format=csv|xlsx` (`src/lib/catalogue-backup.ts`
  + `src/app/api/admin/catalogue/backup/route.ts`). Deliberately **not** the existing `/api/catalogue/export`, which
  is a short SKU list for pickers and drops price, description and specs — fine for looking things up, useless for
  putting things back.
- **Two things a backup must get right, and neither was free:**
  - **`active` had to survive.** The importer ignored the column, so restoring a backup would have quietly switched
    every disabled item back on. It now reads `active` (`true/yes/y/1` / `false/no/n/0`, case-insensitive).
  - **Excel must not "helpfully" retype model codes.** Every column in the workbook is forced to text (`numFmt
    "@"`), or `25GSC` survives but something like `1E5` comes back as `100000`. The CSV leads with a BOM and uses
    CRLF so Excel opens it as UTF-8 — otherwise `₱` and `Ø` arrive mangled.
- **A real footgun in the shipped feature, found by testing rather than reading, and fixed.** The importer treated a
  *missing column* the same as an *empty cell*, so uploading a three-column sheet of corrected names would have
  silently wiped every description, size and spec on the rows it touched. Missing column now means **leave it
  alone**; a column that is present but blank still clears. `modelCode`, `family` and `name` stay required. This is
  a behaviour change to shared import code and it can only prevent data loss, never cause it — the Import CSV tab
  supplies the full column spec, so its behaviour is unchanged.
- **Verified against a real Postgres, 15 assertions**, on data picked to break naive CSV: embedded commas, escaped
  quotes, a newline *inside* a product name, `₱`/`Ø`/`—`, an inactive item and one with no price row at all.
  - export → wipe the whole catalogue → import → **snapshot identical**;
  - re-upload the same file → 4 updated, 0 inserted, still 4 items, still identical (idempotent);
  - narrow sheet renames without touching description / sizeLabel / specs / price, and does not reactivate the
    disabled item; a present-but-blank cell does clear;
  - bad family, bad `active` and a missing `modelCode` are reported as rows 3, 4, 5 while the good row still lands;
  - the xlsx re-read through the uploader's own path returns every model code as text.
  - (One assertion failed first time and was **my test's fault, not the code's** — Postgres `jsonb` reorders object
    keys, so `{"drive":…,"hp":…}` comes back `{"hp":…,"drive":…}`. Compared as parsed objects, the specs were intact.)
- **Auth is checked twice.** The `/admin` layout guard does not cover `/api/*`, so the route re-checks `isAdmin`
  itself; signed out, middleware turns it away at the edge first (both confirmed, 307 and 403 paths).
- Typecheck + lint + build clean; the only lint warning is the pre-existing `alt-text` pair in `quotation-pdf.tsx`.
  No migration — no schema change, `active` was already on the model.
- **Not done, deliberately:** the xlsx→CSV conversion now exists in three places (the Import CSV tab, the suppliers
  manager, and this card). Folding them into one helper is a refactor of two working screens and belongs in its own
  change, not smuggled into this one.

## 2026-08-27 · The trust band's icon squares grow 20%, and finally match

- **Box `39px` → `47px`, icon `17px` → `20px`** — the requested 20%, on both.
- **"Identical" needed more than a size.** The four squares were the same box all along; what differed was what sat
  inside. They were **text characters** — `⌂ ✓ ⚙ →` — so each glyph came from whatever font the browser substituted
  for that codepoint, arriving at its own weight, size and baseline, and differing again from machine to machine.
  No amount of `text-[17px]` fixes that. They are now `lucide-react` icons drawn on one 24×24 grid at one stroke
  weight (2.25), so the four are identical **by construction** rather than by coincidence.
- **The symbols do not change.** Each key maps to the icon its character was already producing — house, tick, gear,
  arrow — so nothing on the page changes shape, only weight and alignment. (`factory → Home`, `check → Check`,
  `wrench → Settings`, `truck → ArrowRight`, plus `shield`, `support`, `settings` for themes that set them.)
- **The bigger box broke the fourth card, and that was caught by measuring rather than looking.** At 1440 the extra
  8px squeezed "Serving clients across the Philippines" onto two lines and pushed the band from **91px to 114px**.
  Card padding `px-6` → `px-5` gives back exactly the 8px the box took, and all four bodies are back on one line;
  the band settles at **96px**, the 5px being the taller box and nothing else.
- **Checked against `main` at three widths** so the fix was not confused with a pre-existing wrap: 1440 and 1280 are
  one line before and after; **1024 wraps identically in both** (band 133px, three-line bodies) — that is the
  `lg:grid-cols-4` breakpoint being tight at exactly four columns, and it is untouched here.
- Typecheck + lint + build clean. UI-only, no migration, no workflow touched.

## 2026-08-27 · The logo takes the navbar's colour

- **The complaint reproduced, on the scrolled store header.** The sticky header is `bg-white/95` over a
  `backdrop-blur`, so once it slides over the dark hero it composites to **242,243,244** — while the logo's own
  baked-in white stayed **255,255,255**. That 13-level gap is the white rectangle. At the top of the page there is
  nothing dark behind the bar yet, both are 255, and nothing looks wrong — which is why it only shows on scroll.
- **`public/aerovent-logo.jpg` is not a JPEG.** It is a 455×103 **PNG with no alpha** — an opaque white rectangle
  with the artwork sitting on it. It can only ever blend on a surface that is exactly `#ffffff`.
- **Fixed on the logo side, which is what was asked**: the white is keyed out, so the logo's background *is* the
  navbar, in every scroll state and on any future navbar colour. The alternative — forcing the header opaque
  (`bg-white`) — would have papered over it by throwing away the frosted-glass header.
- **The key is feathered and un-premultiplied**, not a hard threshold. Alpha ramps over distance-from-white 3→70, and
  each partial pixel's colour is recovered with `F = (C − (1−a)·255) / a`, so anti-aliased edges carry the right
  colour on *any* background instead of a white halo.
- **Verified it changes nothing on white.** Composited back over `#ffffff` and diffed against the original:
  **mean 0.19, max 3** across 140,595 samples. Every other surface that shows this logo — app sidebar, mobile top
  bar, login / forgot / reset cards, the disabled-role card, the MRF and PO print sheets — is pure white, so all of
  them render as they did. Then measured on the page: scrolled, the logo's background and the bar beside it are both
  **242,243,244**; at the top, both **255,255,255**.
- **The filename stays `/aerovent-logo.jpg`** even though the bytes are a PNG, exactly as before. `src/middleware.ts`
  allowlists that literal filename, so renaming it would 307 signed-out visitors to `/login` and the logo would
  vanish from the storefront and the login page.
- Typecheck + build clean. Asset-only, no code change, no migration, no workflow touched.

## 2026-08-27 · The hero halo grows another 50%

- **`r="130"` → `r="195"`** on the backlight circle behind the propeller — half again what it was, so the light
  spreads well past the blade tips instead of stopping just outside them.
- **This is the size at which the halo stops fitting**, and that needed fixing rather than flagging. An `<svg>` clips
  to its own viewport by default, so at r=195 the glow — still around 10% opaque where it meets the 200×200 box —
  would have been sliced off square, painting a faint **rectangle** into the hero. The svg now carries
  `overflow-visible`, so the light spills past the 340&nbsp;px box and fades out on its own; the hero `<section>`
  (which is `overflow-hidden`) is what finally bounds it.
- Verified on a running store page across the full-width hero, and the applied style probed rather than eyeballed —
  computed `overflow: visible`, glow `r=195`, box still 340×340 — because a Tailwind utility that silently fails to
  compile is exactly the kind of thing that would leave the rectangle in place.
- Nothing else about the artwork changes: blade path, tip bands, decal, hub, collars, AFBM letters, zero sweep, 7s
  anticlockwise spin, reduced-motion guard.
- Typecheck + lint + build clean. UI-only, no migration, no workflow touched.

## 2026-08-27 · The hero propeller's backlight widens

- **The artwork is the five-blade black propeller again**, exactly as it was signed off — same plan-form, matte-black
  gradient, twin tip bands, copper decal, hub, collars, bolt circle, AFBM letters, zero sweep, 7s anticlockwise spin.
- **The one change: the backlight halo is 30% wider.** `r="100"` → `r="130"` on the glow circle behind the rotor. The
  gradient fades to nothing well before its own edge, so nothing visible is clipped by the 200×200 viewBox; the halo
  simply reaches out past the blade tips instead of hugging the hub.
- **Everything explored in between was dropped, on the owner's word.** In order: the six-blade **blue impeller**
  reproduced from the reference photo (`eaf7295`), a six-blade **black** propeller from an intermediate reading of
  *"do not change the propeller blade"* (`db947e2`), and a zero-pitch impeller that was never committed. All
  superseded — *"revert to this design"*, with the original five-blade propeller attached. Both commits stay in the
  branch history as the steps they were; the diff that actually lands against `main` is the four-line halo change
  above.
- **The mock-up at `claude.ai/code/artifact/305c0b4b-2e5d-49a0-90ed-2a17b7196496` documents the abandoned impeller**,
  not what ships. Left as a record.
- Verified on a running store page at the hero's own size. Typecheck + lint + build clean. UI-only, no migration,
  no workflow touched.

## 2026-08-27 · The blue impeller takes the hero

- **The artwork is now the owner's impeller photo**, replacing the black five-blade aircraft propeller: six blue
  stamped-steel paddles at 60°, each on a short neck off a six-arm spider, under a plain domed hub.
- **The blade is reproduced, not restyled** — owner-instructed: *"do not change the appearance or construction of
  the propeller blade in the 1st picture"*. So it is a flat rectangle of near-constant width with generously
  rounded corners, and the real daylight between neighbouring blades is kept. An intermediate pass had tapered the
  paddles into wedges to close those gaps; that was wrong and was undone.
- **Pitch is what makes it a fan.** Each paddle is rotated 21° about its own centre. Drawn square it would be a
  daisy of rectangles; the lean is what the real blade does and what gives the photo its pinwheel read.
- **AFBM lettering is gone**, because the photo carries no markings and painting letters on would change the blade's
  appearance. This is the one open question — the mock-up has a *Paint AFBM on* toggle so the owner can compare and
  say. Everything else about the hero (size, float, 7s anticlockwise spin, reduced-motion guard, and the rule that
  an uploaded flagship hero photo still replaces the artwork) is untouched.
- **Two earlier readings, both superseded.** *"Change the propeller with the propeller from the photo"* first
  produced the impeller; *"do not change the propeller blade"* was then read as keep-the-approved-blade, which gave
  a six-blade **black** propeller (commit `db947e2`). The third message settled it: the blade to leave alone is the
  one in the photo. `db947e2` stays in the branch history as the step it was.
- Verified on a running store page at the hero's own size, and in a before/after mock-up with spin, lettering and
  theme toggles: `claude.ai/code/artifact/305c0b4b-2e5d-49a0-90ed-2a17b7196496`.
- Typecheck + lint + build clean. UI-only, no migration, no workflow touched.

## 2026-08-27 · The hero propeller gains a sixth blade

- **The blade itself does not change.** Owner-instructed, mid-change: *"do not change the appearance or
  construction of the propeller blade"*, then *"maintain the 6 blade construction"*. So the blade count comes from
  the impeller photo and everything else stays the propeller that was already approved — same plan-form path, same
  matte-black gradient, same twin tip bands, same copper decal, same hub, collars and bolt circle, same zero sweep,
  same 7s anticlockwise spin, same reduced-motion guard.
- **The whole diff is two lists**: `ANGLES` `[0, 72, 144, 216, 288]` → `[0, 60, 120, 180, 240, 300]`, and the
  matching `BLADES` entries. A collar is drawn per angle, so the sixth collar comes for free.
- **AFBM still lands on the first four blades.** Four letters over six blades leaves the last two plain, the way the
  fifth was plain before.
- **A first pass went too far and was reverted.** Read literally, "change the propeller with the propeller from the
  photo" meant redrawing the artwork as the blue stamped-steel impeller — six blue paddles, pitched 19°, on a plain
  disc hub. That necessarily replaced the blade, which is exactly what the owner then ruled out. The working tree was
  restored to `origin/main` before anything was committed, so none of it is in history. Mock-up of that abandoned
  direction, kept only as a record: `claude.ai/code/artifact/305c0b4b-2e5d-49a0-90ed-2a17b7196496`.
- Verified on a running store page at the hero's own size, and in a five-vs-six mock-up with spin and lettering
  toggles: `claude.ai/code/artifact/f0d185aa-2430-4d83-a9ac-fe651eba3c6c`.
- Typecheck + lint + build clean. UI-only, no migration, no workflow touched.

## 2026-08-27 · The job order's Project code fills itself

- **Where the earlier EWF came from.** Traced, because it looked like it contradicted the "Project is blank" finding.
  It did not: autofill wrote `""`, and the edit form's Project `<select>` carries an explicit `— select —` empty
  option, so a blank value stays blank and never silently adopts the first entry. **A person picked EWF.** The wiring
  the owner remembered is `resolveTag` in `lib/fan-body-factors.ts` — a complete product-type → fan-code map that
  builds the model code (`AV4800`**`EWF`**`3K3F3T`) and keys the body-cost table. It was simply never used here.
- **The old code scanned the model STRING** against a hardcoded list of six *centrifugal* codes
  (`CFABCAB, CABSISW, CEBCAB, CFAB, CEB, CAB`), so every non-centrifugal job order came out blank.
- **Now it asks `resolveTag`**, the same function the quotation uses, so the job order and the quotation cannot
  disagree about what the unit is.
- **A third bug this exposed.** `DIDWCEB` was not in that list at all, so `AV1225`**`DIDWCEB`**`15K3F2T` matched the
  shorter `CEB` — and **CEB is not an option on the DIDW sheet** (its dropdown is DIDWCEB / DIDWCFAB / CEBCAB /
  CFABCAB). The old code was writing a value that would fail the sheet's own data validation. Now `DIDWCEB` /
  `DIDWCFAB`.
- **Codes no sheet lists.** Seven products carry a code no dropdown offers — JF, SIEB, HPB, CMH, CMA, CMB, CPF. The
  sheet's **base** code is used for those, since it is the only thing an engineer could pick anyway. Owner-confirmed:
  **JF → TAF/VAF sheet, SIEB → CIEB, and HPB / CMH / CMA / CMB / CPF → CEB.** (`CMB` is the third Radial Blower —
  Backplate Paddle Wheel, alongside CMH Paddle Wheel and CMA Ring Paddle Wheel.)
- **Direct drive — corrected by the owner.** A first pass gated the `DD` suffix on `TAG_FACTORS`, which lists only
  `EWFDD`, `FAWFDD`, `PRVDD`, `TAFDD` and `VAFDD`, and concluded `CEBDD` was not real. **It is** — owner-stated:
  direct-drive CEB is CEBDD. That table is a register of pricing *factors*, not of codes, and reading it as the
  latter was over-reaching. `DD` now applies to **every** family, which is also exactly what the edit form does when
  Direct is ticked, so autofill and a hand-edited job order agree.
  - Verified belt vs direct across all 14 families: `CEB→CEBDD`, `CFAB→CFABDD`, `CABSISW→CABSISWDD`,
    `DIDWCEB→DIDWCEBDD`, `CIEB→CIEBDD`, `TAF→TAFDD`, `VAF→VAFDD`, `EWF→EWFDD`, `FAWF→FAWFDD`, `PRV→PRVDD`.
- **One source of truth for the dropdowns.** The six per-template code lists moved from the form component into
  `lib/job-order.ts` (`JO_PROJECT_CODES`, `joProjectCodes`), which the form now imports. The generator could not
  reach them before, and two copies would have drifted.
- **Verified across every fan type — 26 lines, 26 filled, 0 blank**, each with its template beside it, and a
  before/after diff on real centrifugal model codes: five rows byte-identical, and only the two DIDW rows changed —
  the correction above.
- Typecheck + lint + build clean. No migration.

## 2026-08-27 · CANCELLED and REJECTED behave like the terminal states they are

- **Owner-approved.** Both are terminal and both mean *not live*, so anything asking "is there work in flight?" must
  exclude both. They differ in one place only: **re-raising**. A cancellation is a *withdrawal* — nobody judged it,
  so raising again is the normal recovery path. A rejection is an approver's **decision**, and a side effect must not
  overturn it. Owner settled the policy: after a rejection, autofill does **not** raise a fresh one.
- **`autoRaiseBoughtInRequisition` had all three backwards.** The dedupe guard counted anything *not* REJECTED and
  *not* COMPLETED, so:
  | Existing requisition | Was | Now |
  |---|---|---|
  | **CANCELLED** | blocked — re-clearing payment silently created **nothing** | **raises** |
  | **REJECTED** | raised a fresh one, quietly reversing the approver | **blocks** |
  | **COMPLETED** | raised a fresh one — the items were already bought and received | **blocks** |
  The rule collapses to one line: **only a cancellation lets a fresh one be raised** —
  `status: { not: "CANCELLED" }`.
- **The CANCELLED case was the worst of the three**, because it failed *silently*: no duplicate, no error, just
  nothing created.
- **`finance-monitor` made the same slip**, counting CANCELLED requests as pending purchases and inflating the
  figure on the management dashboard. `notIn` now covers all three terminal states.
- **Verified against a real database**, seeding one requisition in **every** `PurchaseRequestStatus` and running the
  old and new predicates side by side — 19 checks:
  - The three rows above changed, and **only** those three.
  - All **14** in-flight states (PENDING_APPROVAL through PLANT_APPROVED) still block, unchanged.
  - No prior requisition at all still raises.
  - Finance monitor: pending 15 → 14, dropping exactly the one CANCELLED row it had been counting.
- Typecheck + lint + build clean. No migration.

## 2026-08-27 · Admin / Payment Approver get an editable Panel Fan job order

- **Request (owner).** On the Panel Fan JO, let the **admin / payment approver** edit the Excel that
  *Print Job Order* produces.
- **It was not the code — the templates ship protected.** Nothing in the route or the builder ever added
  protection. Auditing all six Fans & Blowers templates:
  | Template | Protection |
  |---|---|
  | Centrifugal Blower, DIDW, Inline, Tubeaxial/Vaneaxial | element present but **off** — always been editable |
  | **Panel Fan** | **on** |
  | **Power Roof** | **on** |
  So the owner hit the one they use; **Power Roof has the identical problem** and was fixed with it.
- **And it is password protection.** `sheetProtection` carries an SHA-512 `hashValue` + `saltValue` +
  `spinCount`, and `workbookProtection` adds `lockStructure="1"`. Excel's *Unprotect Sheet* asks for a password
  nobody has, so the recipient could not lift it themselves — this was a hard block, not an inconvenience.
- **Fix.** `buildFansJobOrderWorkbook` takes an `unlock` option that strips `<sheetProtection>` from every worksheet
  and `<workbookProtection>` from the workbook. Because we *write* the file rather than ask Excel to unlock it, the
  password is irrelevant. `lockStructure` goes too — without it the cells are editable but sheets still cannot be
  added, renamed or unhidden.
  - Applied **last**, after the printable sheet has been rewritten, so nothing re-introduces it.
  - Gated in the route: `isAdmin(user) || userHasWorkflowRole(…, "payment_approver")`. **Production still gets the
    locked form**, which is the point of the protection — the printed sheet shouldn't be edited on the floor.
- **Verified against the real templates**, 9 checks: for Panel Fan, Power Roof and Centrifugal Blower the unlocked
  copy has **no** sheet protection and **no** workbook protection, and the production copy's protection state is
  unchanged.
- **Checked the file isn't quietly corrupted** — the risk with hand-edited XML. Reopened through ExcelJS: same two
  sheets, `Source` still hidden, and **312 non-empty cells on both copies**. Identical in structure and content.
- Typecheck + lint + build clean. No migration.

## 2026-08-27 · Autofill: the product type decides the job order, not its category

- **Owner-confirmed pairing.** *Tubeaxial / Vaneaxial* is the **TAF / VAF** template; *Centrifugal Inline Blower* is
  **CIEB**. That is exactly what the old code got wrong.
- **The bug.** `fanJoType` searched `type + " " + category` as **one string**, so a category could outvote the
  product inside it. A **Tubeaxial** or **Vaneaxial** filed under *Tubular Inline Type* matched `"inline"` before
  `"axial"` and came out as a **Centrifugal Inline Blower** — a CIEB sheet issued for a TAF.
- **Fix: precedence, not more keywords.** `joTypeFromText` classifies one string; `fanJoType` asks the **type**
  first and only consults the **category** when the type says nothing (which is what "Customized Jet Fan" under
  *Axial Type* relies on). `axial` is also tested before `inline` so a Tubeaxial keeps its own template wherever
  both words appear.
- **Verified by diffing the mapping before and after** across all 25 fan lines: **exactly two rows changed** —
  Tubular Inline Type → Tubeaxial and → Vaneaxial. Everything else, EWF/FAWF and PRV/PRVDD included, is
  byte-identical. All 25 are now correct.
- **Still open — the JO's `Project` field.** `fanProjectCode` matches the model code against `FAN_PROJECT_CODES`,
  which is *only* the Centrifugal Blower list (`CFABCAB, CABSISW, CEBCAB, CFAB, CEB, CAB`). It was never extended
  when the other five templates arrived, so every non-centrifugal job order gets a **blank** Project.
  - The valid codes already exist, per template, in `src/components/fans-job-order-form.tsx` — taken from each
    template's own data validations: Inline `CIEB`; Panel `EWF, FAWF`; Power Roof `PRV`; Axial
    `TAF, VAF, TAFDD, VAFDD`; DIDW `DIDWCEB, DIDWCFAB, CEBCAB, CFABCAB`.
  - So the fix is to pick the code from **the chosen template's own list**, longest-first, rather than from one
    hardcoded centrifugal list. Not a one-liner: those lists live in a component and would need to move somewhere
    both it and the lib can read. Left for owner approval.
- Typecheck + lint + build clean. No migration.

## 2026-08-27 · Autofill: propeller wall fans get the Panel Fan job order

- **Reported (owner).** On order **2026 - AFBM00002821S** the quotation sells an **Exhaust Wall Fan** (Propeller
  Type / Belt, 48"Ø, model `AV4800EWF3K3F3T`), but *Auto-fill job orders from quotation* produced a
  **Centrifugal Blower** job order.
- **Cause.** `fanJoType` picks a template by searching for keywords in `type + category` —
  `didw → inline → panel → roof → axial` — and falls back to `centrifugal_blower`. There was **no keyword for a
  propeller or wall fan at all**, so those lines dropped to the fallback. Power Roof Ventilator only ever escaped
  because "roof" happens to be in its own name.
- **Swept the whole taxonomy through the real function** rather than reading it — every fan type it offers, with
  both drives. Three mappings were wrong; the reported one was not alone:
  | Category | Type | Was | Should be |
  |---|---|---|---|
  | Propeller Type | Exhaust Wall Fan | Centrifugal Blower | **Panel Fan** |
  | Propeller Type | Fresh Air Wall Fan | Centrifugal Blower | **Panel Fan** |
  | Tubular Inline Type | Tubeaxial / Vaneaxial | Centrifugal Inline Blower | Tubeaxial / Vaneaxial |
- **Fixed the first two, owner-approved** (Phase 2 is frozen; the owner confirmed in-conversation that
  **EWF / EWFDD and FAF / FAFDD all use Panel Fan** and need no template of their own). A propeller in a wall panel
  is a panel fan, and it is the only one of the six templates that fits a 48" propeller.
  - Matched on the **type**, not the category. "Propeller Type" also holds **Power Roof Ventilator**, which must keep
    falling through to Power Roof — so the category must not be the trigger.
  - Bought-in goods are unaffected: `isFan` already excludes the whole `Other Products` category, so
    "Wall Mounted Fan" there never reaches this function.
- **Verified by diffing the mapping before and after** across 25 lines: **exactly four rows changed** — EWF and FAF,
  belt and direct — and every other row, PRV/PRVDD included, is byte-identical.
- **Left alone, unapproved and still open:**
  - **Tubular Inline Type → Tubeaxial / Vaneaxial** still yields Centrifugal Inline Blower. Different flavour of the
    same bug: `"inline"` is tested before `"axial"` *and* the category is folded in with the type, so the category
    "Tubular Inline Type" beats the product type "Tubeaxial".
  - The job order's **Project** field comes out blank for these. `FAN_PROJECT_CODES` lists only centrifugal codes
    (`CFABCAB, CABSISW, CEBCAB, CFAB, CEB, CAB`); `EWF`, `PRV`, `TAF`, `VAF`, `HPB` are all missing despite having
    catalogues of their own.
- Typecheck + lint + build clean. No migration.

## 2026-08-26 · Hero propeller redrawn from the owner's reference photo

- **Request (owner).** A photograph of a five-blade aircraft propeller: *copy this and make it rotate.*
- **What was copied.** Matte black **paddle** blades — a narrow shank that stays slim well past halfway, then flares
  into a broad squared tip with rounded corners — **twin white tip bands**, a **copper maker's decal** at 58% span
  with a small painted index mark below it, and a **polished hub** carrying a retention collar per blade, an
  eight-bolt circle and a centre boss. The shroud, dashed throat ring and mounting bosses of the previous artwork are
  gone; the reference is a bare propeller.
- **The backlight is from the photo and it is load-bearing.** Five near-black blades on a near-black hero would
  vanish. The photo's cool halo behind the hub solves that without inventing anything — and it sits **outside** the
  rotating group, because a lamp behind a propeller does not spin with it.
- **Proportion was the thing that needed measuring, not eyeballing.** A first pass used a hub radius of 27 against a
  tip radius of 86 — 31% of the diameter, which made the hub the subject and the blades an afterthought. The
  reference hub is ~22%; it is now **20** (23%). The blades were re-cut narrower at the same time.
- **Sweep is still 0.00°** — root centre and tip centre both land on x = 100.000, measured off the rendered path.
  The reference blades *look* raked; that is twist and camera angle, not plan-form sweep.
- **AFBM lettered across the blades (owner).** A bold white letter just inboard of the tip bands — **A, F, B, M** on
  blades 1–4. Four letters across five blades, so the **fifth carries none**; that is the request, not an oversight.
  - Each letter sits inside its own blade's rotated group, so it turns with the blade and goes upside down at the
    bottom of the sweep — which is what painted lettering does on a real propeller.
  - The decal and index mark shifted 2 units inboard to make room.
- **Markings are painted on, not floated over.** They live in a `clipPath` of the blade in blade-local space, so one
  definition serves all five, the letters included, and nothing can spill past an edge.
  - Checked in the browser rather than assumed: the font resolves to real **Manrope 800** (not a silent fallback),
    the fill is `rgb(255,255,255)`, and the glyph box spans x 96.2–103.8 against a blade half-width of ~9.9 at that
    radius — comfortably inside the paint.
- **Rotation reversed (owner).** Now **anticlockwise**. Tailwind's `spin` keyframe only counts up to 360°, so the
  direction is set with `reverse` on the animation shorthand rather than by adding a second keyframe.
- **Verified in a browser**, not by reading the markup:
  - Direction measured off the rotor's **live transform matrix**, unwrapped across the ±180° seam: six samples fall
    −63.4° → −110.6°, a net **−47.1°** over ~0.9 s. Negative is anticlockwise, and −47° in 0.9 s confirms the 7 s
    period is untouched.
  - Frames one second apart differ in **7.3%** of the fan's area (it turns), and under
    `prefers-reduced-motion: reduce` two frames differ in **0 px** — so `motion-reduce:animate-none` still beats the
    longer shorthand.
- The preview page's "Highlight what rotates" control was replaced with **"Show one blade"** — with no shroud left,
  almost everything rotates, so the old toggle had nothing to say; isolating one blade lets the plan-form be held
  against the photo.
- Typecheck + lint + build clean. No migration, no workflow change.

## 2026-08-26 · The hero artwork is a rotating five-blade propeller

- **Request (owner).** Make the hero's abstract rotor a rotating **5-blade propeller fan**.
- **New `store/hero-fan.tsx`** — SVG, so it stays crisp at any size and costs no image request. One blade is drawn at
  12 o'clock and the other four are the same path rotated by 72°.
- **Sweep 0°, then a banana blade at the same 0° (owner).** The first cut raked the blade. Owner asked for no
  sweep, then for a **banana** — a crescent — keeping the sweep.
- **Those two only look like they fight.** A blade that curves to one side normally carries its tip round with it,
  which *is* rake. They coexist because **sweep lives in the two end chords, not the curve between them**: root
  (94,75)–(106,75) and tip (94,28)–(106,28) are both square to the radial and centred on x = 100, so the tip sits
  directly above the root. The bow in between is **camber** — a different quantity, and free.
- **A wrong turn worth recording.** Trying to force the ends' *tangents* parallel to the radial as well produced an
  S, not a banana: a curve that leaves straight, bows, and arrives straight. Six candidate blades were rendered side
  by side and every one looked like a worm. A single cubic per edge, with the chords doing the work, is correct.
- **Measured off the rendered path, not asserted** — 6,000 samples:
  | | |
  |---|---|
  | root centre | x = **99.999** |
  | tip centre | x = **100.001** |
  | **sweep** | **0.00°** |
  | camber (the banana) | 21.8 units of bow |
  | radius span | 19.0 – 78.0 (hub 24, throat 82) |
- **One real bug the measurement caught**: the root cap's arc flag bulged it *into* the blade instead of down into
  the hub. It read as 2.4° of phantom sweep until the flag was flipped — a defect no amount of looking at the
  spinning fan would have surfaced.
- **Only the rotor turns.** Blades and hub sit in a `<g>` that spins on a 7-second linear loop; the shroud, its
  dashed throat ring and the four mounting bosses stay put. That is what makes it read as *a fan running* rather than
  the whole assembly being spun.
- **Geometry is bounded by the housing.** Blade root at radius 26 (under the hub, so the join never shows), tip at
  **78** — inside the shroud's 82 throat. The first attempt used a fatter blade reaching past 90: it read as five
  flower petals and the tips cut straight across the shroud. Caught on the first screenshot and re-cut.
- **Respects `prefers-reduced-motion`.** Both the spin and the gentle float now stop. The float is pre-existing and
  had **never** honoured the setting — worth fixing while the file was open, since a permanently drifting hero is
  exactly what that preference exists to switch off.
- **Verified in a browser**, not by reading the markup:
  - Two frames one second apart differ in **16.8 %** of the fan's area — it genuinely turns. Zero would have meant a
    static picture.
  - The frame diff shows change confined to the blades and hub; the shroud ring and bosses register only the float's
    drift, confirming they don't rotate with the rotor.
  - Under `prefers-reduced-motion: reduce` two frames a second apart differ in **0 px** — it holds completely still.
- Unchanged: the artwork is still only the fallback. Set a Hero photo in Admin → Storefront and it replaces this.
- Typecheck + lint + build clean. No migration, no workflow change.

## 2026-08-26 · Text colours are settable on the storefront

- **Request (owner).** Add an option to change the website's text colours. The Look card had five colour pickers and
  every one of them was a **ground or accent** — nothing controlled type.
- **Four fields, not one.** The shop alternates light sections and dark ones (hero, footer, category tiles), and each
  carries full-strength type plus a quieter tier for captions and breadcrumbs. So: **Text**, **Text — muted**,
  **Text on dark**, **Text on dark — muted**. Defaults are the approved design's own values, so an untouched shop is
  unchanged.
- **Button labels are deliberately excluded.** Every remaining `text-white` sits on `bg-[var(--store-accent)]` or
  `bg-[var(--store-ink)]` — a label belongs to its button, not to the page. Setting "Text on dark" to cream recolours
  the hero headline and the footer and leaves *Get a Quote* white on red, which is the only sane behaviour.
- **`--store-steel` was already the muted token** — 42 classes point at it — but it was **pinned in the layout**.
  It now reads from the theme, so those 42 came along for free. Five near-identical hardcoded greys
  (`#536275`, `#526173`, `#6e7d8b`, `#788795`, `#8a96a5`) were folded into it, and nine on-dark greys into the
  on-dark muted token.
- **Two bugs the sweep exposed.**
  - A bulk replace put the product page's `/` and `·` separators — which sit on **white** — into the *on-dark*
    bucket, where the default is a pale grey. They would have been near-invisible. Caught on screenshot; reverted to
    their own neutral, since decorative punctuation isn't type the owner wants to steer.
  - The hero eyebrow was `#e5ebf2`, essentially white, and the first pass demoted it to the *muted* tier — visibly
    dimming the most prominent label on the page. It belongs to full-strength **Text on dark**.
- **Verified against a real storefront** (13 seeded products, throwaway Postgres, Playwright), by pixel-diffing the
  page before and after the change:
  | | differing pixels |
  |---|---|
  | hero, after fixing the eyebrow | 0.25 % |
  | footer | 0.58 % |
  What remains is **one deliberate flattening**: the design carried a dimmer on-dark grey in three places (footer
  prose `#9ba8b8`, hero metric labels `#8998aa`, the hero caption card `#8795a7`) which now share the single muted
  token at `#b9c4d2`. Slightly brighter, better contrast, and inspected side by side before keeping it. Say the word
  and it gets its own tier back.
- Then re-tinted to a deliberately alien palette (green / olive / cream / gold) to prove each field reaches what it
  claims: light headings, light body, dark-section headings and dark-section captions each moved independently, the
  accent stayed red, and the buttons stayed white.
- The editor's live Preview now paints itself in the chosen text colours instead of hardcoded whites.
- Typecheck + lint + build clean. No migration, no workflow change.

## 2026-08-26 · Attach a file for the storefront Logo and Hero photo

- **Request (owner).** Add a file-attach option to the **Logo** and **Hero photo path** fields in
  Admin → Storefront → Look, instead of typing a path.
- **The hint was describing a workaround.** "Upload via a product photo, then paste its path" was literally the only
  way it worked: `/api/store-image` serves a `store/…` object **only if it is a photo of a listed product**
  (`isPublicStorePhoto`) — a deliberate guard so the endpoint can't be used to read the storage bucket. So an image
  uploaded as branding belonged to no product and **404'd for shoppers**; the sole route in was to smuggle it in as
  some listed item's photo.
- **The allowlist now knows about branding.** `publicPhotoPaths` also admits the theme's own `logoUrl` /
  `heroImagePath` when they are `store/…` uploads. Still an allowlist, not an open proxy — only those two exact
  paths, and clearing a field revokes it. Saving the theme drops the cached set, so a just-attached image doesn't
  spend a minute 404ing (which the image route asks browsers to cache, making the wait feel longer than it is).
- **New `ImageField` in the editor** — thumbnail, the path (still hand-editable), **Attach file**, and **Clear**.
  Attaching POSTs to the existing admin `/api/store-uploads` and writes the returned path back into the field.
  Oversized files are caught client-side at 4 MB, because the serverless body cap rejects them with nothing worth
  showing an admin. The thumbnail previews through the **admin** route, which needs no product listed — so a fresh
  upload shows at once and a bad path is obvious here rather than on the live shop.
  - It does **not** reuse the shared `Field`: that renders a `<label>`, and a file picker is itself a `<label>`.
    Nested labels are invalid and make it unpredictable which control a click lands on. Caught on screenshot.
- **Hero accepts what the logo accepts.** It was hardcoded to wrap the value in `/api/store-image?path=`, so a
  public file or a full URL pasted into it silently broke. Both fields now resolve through `themeImageSrc`.
- **Verified.** 9 checks against a real database on the allowlist: logo and hero reachable once attached, an
  unrelated `store/…` path **not** reachable, a path outside `store/` **not** reachable, traversal **not**
  reachable, a public-path logo adding nothing to the allowlist, and clearing a field revoking access. The control
  itself was rendered in a browser and screenshotted.
  - **Not verified end to end:** the upload itself needs Supabase Storage, which no local environment has. The route
    it posts to is the one product photos already use unchanged.
- Typecheck + lint + build clean. No migration, no workflow change.

## 2026-08-26 · MRF prefill matched against the REAL products / inventory catalogue

- **Correction (owner).** On the deployed form every row still came back **unmatched** — "Induction Motor (TECO)"
  in Articles / Description, the whole specification stranded in Remarks. Owner: match the quotation's lines to
  `products.xlsx` / `inventory.xlsx` so **every** row autofills.
- **Root cause: the matcher had never seen the real catalogue.** It was built against a plausible one. The real
  `products.xlsx` (1,014 products, in the repo) names motors like
  `INDUCTION MOTOR 1 HP , 3PH 0.75 KW, 4 POLE, FOOT MOUNTED (TECO)` — and stocks the **same rating twice**, once
  TECO and once HYUNDAI. Three separate things were breaking:
  - `.75KW` tokenised as **75 kW** (the regex ignored a leading dot), so correct products were hard-rejected.
  - `1/2"` split into `1` and `2`, making `5/16"Ø x 1/2"` and `5/16"Ø x 1 1/2"` indistinguishable.
  - Ranking on *matched token count* let a long name win on incidental hits — `PULLEY 3"Ø x 2B BIG HUB` resolved to
    `PULLEY 9 1/2"Ø x 3B x ATLEAST 1/2 MM HUB…`, whose repeated `1/2` scored twice over.
- **Rewritten around what actually distinguishes these products.**
  - **Dimension safety (hard reject).** HP, kW, **phase** and **pole** are each read as the number before the unit
    ("Three Phase" → 3). A product stating a figure the line contradicts is out, whatever it scores — a 1 HP
    *single-phase* motor can never fill a 1 HP *three-phase* line. Silence on a dimension is never a rejection.
  - **Brand safety (hard reject).** Brands are learned from the catalogue — a parenthesised word more than one
    product carries — which finds TECO, HYUNDAI, IDEC. A line naming TECO can no longer be filled with the HYUNDAI
    equivalent, which it otherwise **would have been**: the HYUNDAI name shares more words.
  - **Fit (the ranking).** Harmonic mean of how much of the product name the line accounts for and how much of the
    line the product accounts for, over **distinct** tokens. Both halves are load-bearing: one alone lets long names
    swallow short ones, the other lets a bare `INDUCTION MOTOR` beat the 15 HP three-phase one being described.
  - **It still refuses to guess.** If close-scoring products differ on a dimension the line never states, nothing in
    the quotation picked the winner — its name was merely shorter. That resolves to *unmatched* and the requestor
    chooses. A bare "Induction Motor" with no rating matches nothing, by design.
- **Verified against the real 1,014-product catalogue, not a sample.** Every product name fed back as a quotation
  line:

  | | |
  |---|---|
  | resolved to **itself** | **1,006** |
  | ambiguous → unmatched (safe) | 8 |
  | resolved to a **different** product | **0** |

  The 8 are genuine collisions the tokeniser cannot separate (`1/2"Ø x 1"` vs `1/2"Ø x 1 1/2"`, `5"Ø x 6C` vs
  `6"Ø x 5C`) and fail safe.
- **3236J now fills completely** — five quotation lines → four rows, still 9 units, every one a real product:
  `15 HP`, `1.5 HP` ×2 (separate rows, different remarks), `1 HP` ×4 — all TECO, all 3PH, unit `pc` from the
  catalogue. Each row's Remark still carries that line's own specification for the warehouse.
- Catalogue is tokenised **once** per prefill rather than per line. 13 checks + the full round trip, all passing.
  Typecheck + lint + build clean.

## 2026-08-26 · Office MRF prefills from the WON QUOTATION's line items
- **Correction (owner).** The first pass sourced the prefill from `orderBoughtInLines`, which **combines identical
  products** — right for a PO, wrong here. On **3236J** that collapsed five separate motor lines into one
  `9 unit · Induction Motor (TECO)` row and threw away every rating. Owner: wire the MRF to the won quotation's own
  line items.
- **Split the combining out.** New `orderBoughtInLinesRaw` returns **one entry per quotation line** (name, qty,
  the verbatim description, and the spec values as text); `orderBoughtInLines` is now that plus the existing combine
  step, so **Phase 4 and the PO are byte-for-byte unchanged**. The MRF reads the raw lines.
- **Matching rewritten to use everything the quotation knows.** A catalogue product is a candidate when **every token
  of its name** appears in the line's text (label + description + specs); the most specific candidate wins; a tie is
  genuine ambiguity and resolves to *unmatched*. Tokenising keeps decimals whole — **"1.5" never matches "15"**, which
  is exactly what separates a 1.5 HP motor from a 15 HP one.
- **Verified against all five real 3236J lines** and a catalogue holding 1 / 1.5 / 3 / 15 HP:
  | # | qty | resolves to | from |
  |---|---|---|---|
  | 1 | 1 | INDUCTION MOTOR **15 HP** | "15 Hp, 11 Kw, Three Phase" |
  | 2 | 2 | INDUCTION MOTOR **1.5 HP** | specs — its description never says HP |
  | 3 | 2 | INDUCTION MOTOR **1.5 HP** | "1.5 Hp, 1.1 Kw" — *not* 15 HP |
  | 4 | 2 | INDUCTION MOTOR **1 HP** | "1 Hp, 0.75 Kw" — *not* 1.5 |
  | 5 | 2 | INDUCTION MOTOR **1 HP** | same |
  Total still 9 units, and each row's Remark carries that line's own specification for the warehouse.
- **Identical rows merge (owner).** Two quotation lines that produce the same row — same product, same unit, **same
  remark** — collapse into one with the quantities summed. On 3236J that turns the two 1 HP lines (2 + 2) into a
  single row of 4: **five quotation lines → four MRF rows, still 9 units.**
  - Identity deliberately includes the remark. Items 2 and 3 both resolve to *INDUCTION MOTOR 1.5 HP* but the
    quotation describes them differently ("TEFC, 1.5 Hp, 1.1 Kw" vs "220V, 4 Pole, 90L Frame, TECO Brand") — merging
    those would throw one description away, and the warehouse needs both to know what it's picking. They stay separate.
- 19 checks, all passing — incl. a line with two equally-specific fits left unmatched, an unrelated product not
  matched, an empty catalogue keeping the quotation's wording, identical *unmatched* rows merging on the same rule,
  first-appearance order preserved, and a zero+zero pair staying blank rather than becoming "0".
- Typecheck + lint + build clean.

## 2026-08-26 · Office MRF prefills from the order's own items
- **Request (owner).** On **3236J**, autofill the Office Material Request Form from the order itself, so the requestor
  reviews and presses **Submit request** rather than retyping.
- **The constraint that shapes this.** Articles / Description is **selection-only** (#420): a row whose text isn't an
  exact catalogue product name is rejected and blocks submission. So a prefill is only useful if it resolves to a real
  product — filling in text that looks right and then refuses to submit would be worse than an empty form.
- **New `lib/mrf-suggest.ts`.** Turns the order's bought-in lines into MRF rows, resolved against the catalogue:
  exact name → name with any "(…)" qualifier dropped → containment, **but only when containment finds exactly one
  candidate**. Qty comes from the order; unit from the matched product; the quotation's specification goes in the
  **Remark**, which is free text — the warehouse needs "Foot Mounted · 80 kg" to pick the right item off the shelf,
  and it can't live in the description without breaking the selection-only rule.
- **It deliberately refuses to guess.** 3236J's line reads *Induction Motor (TECO)*. Against a catalogue holding
  several ratings that's **ambiguous**, and silently picking one would put the wrong motor on a real material request.
  Ambiguous lines keep the order's wording, are counted in a red hint, and the existing selection-only check blocks
  submit until the requestor picks the exact item. Resolving it is their call, not a heuristic's.
- **Form behaviour.** Rows seed on mount when Office is the first raisable department (the bought-in case, where it's
  the only one), and on switching to Office **only while the form is untouched** — it can never overwrite typing. A
  **Fill from order** button re-applies it on demand. A line above the table says where the rows came from.
- **8 matcher checks, all passing**: the 3236J line resolving against a single-motor catalogue; the same line left
  unmatched against three ratings; exact name beating containment; qualifier-dropped match; empty catalogue; catalogue
  unit used; zero qty leaving the box blank rather than "0"; and no false positive on an unrelated product.
- Typecheck + lint + build clean.

## 2026-08-26 · Office can raise an MRF in the order workflow
- **Request (owner).** Let **Office** raise a Material Request inside the order workflow, "while still maintaining the
  workflow settings". Owner chose the requestors — **Purchaser, Sales, Engineer, Payment Approver, Admin** — and the
  window: **any time the order is live**.
- **Frozen-area note.** Phase 3 is locked and this *does* change who can act, so it was confirmed in-conversation
  before any edit. Nothing about the existing production gating moved (tests below).
- **Why Office couldn't before.** An MRF's department was typed `ProductionDeptKey`, and `raiseMaterialRequest`
  validated against the four production lines. Office is deliberately *not* a production department: no job order, no
  single head role. Three separate gates blocked it — the dept whitelist, `deptRole()`, and the
  `wf.jobOrders[dept]` + `in_production` requirement.
- **What changed.**
  - `MaterialRequest.dept` widens to `MrfDeptKey` (the four lines **plus** Office).
  - **Office branch in the raise**: gated by the five roles above; skips the job-order requirement; window is
    `released → closed` instead of `in_production → production_finished`. **The production branch is untouched** —
    same roles, same job-order check, same production window.
  - Requestor-side actions (cancel, follow up, confirm receipt) route through one `isMrfRequestorFor` gate.
  - Phase 3 card opens for whoever may raise an Office MRF, and stays visible once an order has any MRF on it —
    a bought-in order reaches neither `in_production` nor a job order, so otherwise an Office MRF could never be seen.
- **One definition of "who is Office".** `isOfficeMrfRequestor` lives in `lib/order-workflow` and takes primitives, so
  the server gate and the My Dashboard feed share it. Two copies of that role list would drift the moment either was
  edited. Sales / Engineer are ACCOUNT roles; Purchaser / Payment Approver stay **workflow roles assigned in
  Admin → Workflow roles**, so who holds them remains a setting — that's the "maintain the workflow settings" part.
- **Bug the compiler caught, worth calling out:** the workflow JSON coercion filtered material requests through the
  *production* dept set. Left alone it would have **silently dropped every Office MRF on the next read**, losing it
  from the order entirely. Widening the type surfaced this and 18 other call sites that assumed a production line.
- **Already correct, verified not broken:** `stockLocationPolicy("office")` lets Office issue from Office *or* Plant
  stock, and `recordDeptStockTransfer` deliberately excludes Office from `VALID_TO_DEPTS` (booking a Fans→Office move
  would double-credit Fans, since the resale already credits it).
- **24 gate checks, all passing**: each of the five Office roles admitted; Warehouse, Logistics, Plant Manager, a
  production head and a plain user all denied; and every production case unchanged — own head yes, another line's head
  no, Sales no, Purchaser no, admin yes.
- Typecheck + lint + build clean.

## 2026-08-26 · Phase 4 spec — extended to every order, and to the PO the supplier gets
- **Report (owner).** Order **3236J** had the same short description as 3032S; asked to check every affected order.
- **Answer: it isn't a per-order data problem.** The generator never carried the spec until today, so **every**
  bought-in requisition ever raised holds only the product name. There's no list to hunt — one systemic cause.
- **So the fix derives the spec on READ, not on write.** New helper `withSpecDetail(items, specs)` folds the
  quotation's specification into the stored lines whenever a purchase request is loaded. Every existing order is
  covered at once, with no data migration and no stored row touched.
- **Two gaps closed vs the first pass** (which only decorated the Phase 4 card):
  1. **The Purchasing workspace** — where the Purchaser actually builds the PO — showed the bare name, so a PO
     prepared there would still have gone to the supplier without the mounting or rated capacity. It now enriches
     once at load, so the cards, the combine picker **and the PO's default lines** all see the same full description.
  2. **The trailing `· @<price>` marker** is anchored to the end of the line, so appending the spec after it would
     have stranded the supplier grid price and stopped the PO auto-filling. The spec is spliced in *before* it.
- **Also hardened:** `specDetailFor` now picks the **longest** matching product name. With "Spring Vibration Isolator"
  and "Spring Vibration Isolator Heavy Duty" on one order, first-match would have given the heavy-duty line the plain
  product's rated capacity.
- **What the fix can't reach:** a PO **already prepared and saved** keeps its own stored line text — rewriting a
  document already sent to a supplier isn't something to do silently. `docs/sql/boughtin-spec-affected-orders.sql` lists exactly
  those requisitions so the Purchaser can re-apply the default lines on each.
- **12 end-to-end checks, all passing**: old line with and without a price, the PO's qty/unit/price/description after
  enrichment, no double-up on a new line, the `to purchase` and `issued from stock` prefixes, unrelated items, empty
  spec lists, longest-name-wins both ways, and the text preview.
- Typecheck + lint + build clean.

## 2026-08-26 · Phase 4 shows the quotation's full specification (display + PO text)
- **Request (owner).** Phase 4 showed only *"6 unit · Accessories Spring Vibration Isolator"* while the quotation maker
  held the full detail (*Foot Mounted*, *Rated capacity 80 kg*). Wire the quotation through so Phase 4 shows what the
  quotation says — checked against order **2026 - AFBM00003032S**.
- **Frozen-area note.** Phase 4 is locked; the owner requested this specific change in-conversation. It is also
  **display + document text only** — no change to who acts, the step order, the gating or the stage progression.
- **Where the detail was lost.** `autoRaiseBoughtInRequisition` built each requisition line from `orderBoughtInLines`,
  which returns only the supplier-facing **name** (`productLabel`). The quotation's multi-line `descriptionSnapshot`
  never left the quotation — so the requisition, the Phase 4 card **and the PO** all had a bare product name. A
  supplier can't ship the right isolator from "Spring Vibration Isolator" alone; it needs the mounting and the rated
  capacity, which is the part that actually mattered here.
- **Fix, in two halves.**
  1. **New requisitions carry the spec.** `orderBoughtInLines` now also returns `detail[]` — the quotation's
     description lines minus anything the name already says (new `productDetailLines`). The generated line becomes
     `6 unit · Accessories Spring Vibration Isolator · Foot Mounted · Rated capacity 80 kg`, kept on **one** line
     because every downstream parser of that string is line-oriented. This flows to the Phase 4 card, the Purchasing
     workspace **and the PO**, whose unit price still auto-fills.
  2. **Existing requisitions are filled in at render.** Order 3032S was raised before this, so its stored line has no
     spec — the order page now hands the quotation's bought-in lines to `PurchasingChain`, which shows any spec line
     the stored item doesn't already contain (`specDetailFor`). No re-raising needed, and a new line that carries its
     own spec never doubles up.
- **De-duplication of combined lines fixed too.** Identical products were merged on `name` alone; the key now includes
  the spec, so two isolators differing only in rated capacity stay on separate lines instead of silently merging.
- **Verified with the real strings from the screenshots:**
  - `productDetailLines` → `["Foot Mounted","Rated capacity 80 kg"]`; 6 cases incl. the WDRV line whose size/material
    is already folded into the name (correctly yields no duplicate detail).
  - `specDetailFor` → fills the old line, returns nothing for the new one, and still matches through the `@price` and
    `To purchase:` prefixes; 6 cases, 0 failures.
  - `poLineFromPRItem` on the longer line → qty `6`, unit `unit`, price `1779.68`, description carrying all three
    parts — the extra `·` separators don't disturb the qty/unit split or the trailing price marker.
- Typecheck + lint + build clean.

## 2026-08-26 · Fan Selector — the visitor picks which model gets quoted
- **Request (owner).** Make the selection results **selectable**, and have **Quote this selection** carry the model the
  visitor picked into the quotation dialog's *Product / Application* field.
- **Selection.** Every result row is now a radio choice: a real `<input type="radio">` in a new first column (so
  keyboard and screen readers work) plus a click target on the whole row. The picked row gets an accent tint and a red
  left bar. A run **starts on the engine's recommendation** — the common case needs no click — and the visitor can move
  off it. Re-running resets the pick to the new recommendation.
- **What reaches Sales.** `Quote this selection` now sends the *picked* row, not the recommended one, and the subject
  line was rewritten to lead with the model code and read the way an engineer quotes:
  `AV4025CEB — 20,000 CFM @ 2.00 in w.g. (555 rpm, 15 HP)` — previously `Fan selection: … 498 Pa`, which buried the
  model behind a prefix and used Pa. The footer bar states which model is about to be quoted so there's no ambiguity
  before the dialog opens, and the button disables when nothing is picked.
- The no-match branch reuses the same helper, so an enquiry with no standard model still carries the duty point.
- The dialog's Product field is narrower than the value; the full string is submitted regardless, and a `title` makes
  it readable on hover.
- **Verified end to end**: picking the last row then quoting put `AV5450CEB — … (787 rpm, 25 HP)` in the field;
  re-picking a different row and re-opening put `AV4450CEB — … (1180 rpm, 40 HP)` — the field tracks the pick.
- Typecheck + lint + build clean.

## 2026-08-26 · Public HVAC Tools page on the storefront
- **Request (owner).** Add **HVAC Tools** to the shop nav between *Why Aerovent* and *Main Website ↗*; clicking it opens
  a page with **Fan Selector, Ductulator, Pulley and Fan Law**, in the storefront's own theme.
- **What's public and what isn't.** The four requested tools only. **Duct Material** (a sheet-metal costing aid) and
  **Job Order** (a production document) stay staff-only — both are internal, and one of them prices metal.
- **Fan Selector runs the real engine, price-free.** It posts to **`/api/public/fan-select`**, the read-only CORS-open
  route built for exactly this page: same selection engine as the staff quotation builder, but the response whitelists
  performance fields only — no price, no body cost, no internal catalogue id. Verified by rendering the page with
  results on screen and asserting the HTML contains **no `₱` anywhere**. The product dropdown is filled from that
  route's own GET discovery endpoint, so a new family reaches the shop with no storefront deploy.
- **One source of truth for the maths.** The other three calculators had their physics inline in the ERP components.
  Extracted to **`lib/hvac/{ductulator,pulley,fan-law,parse}.ts`** (pure functions, no React); the staff tools now call
  those, and the storefront renders the same functions with its own skin. A fix to a formula now reaches both.
  - **Proved the extraction changed nothing**: re-implemented the original inline formulas from git history and diffed
    them against the libs over a sweep of every mode / unit / shape combination — **1016 comparisons, 0 mismatches**.
- **Nav placement that survives a saved theme.** `toolsNavLabel` is its own theme field (default "HVAC Tools", empty
  hides it) rather than a `navLinks` entry — a shop whose nav was saved before this page existed would never have
  contained it. The layout splices it in just before the first external link, so it lands between *Why Aerovent* and
  *Main Website ↗* and stays sensible if the nav is reordered. Also in the footer's Support column and the mobile menu.
- **SEO.** Own title/description/canonical, `BreadcrumbList` + `WebApplication` JSON-LD (free, four named tools), in the
  sitemap, and described in `/llms.txt` — including an explicit note that the selector returns performance only and
  cost questions go to the quotation form.
- **Bug caught by rendering, not by the compiler:** `TOOL_KEYS` was exported from a `"use client"` module and imported
  by the server page. Typecheck and build both passed, but at request time every export of a client module is a client
  *reference*, so `TOOL_KEYS.includes(...)` threw and the page 500'd. Moved the constants to a plain `tools.ts`.
- **Verified end to end**: nav order reads *Shop | Categories | Custom Solutions | Why Aerovent | HVAC Tools | Main
  Website ↗*; selector returns ranked models with a Recommended badge; ductulator 2000 cfm @ 0.1 in.wg/100ft → 18.1″ Ø,
  1123 fpm; pulley 1750 rpm / 4″ / 8″ → 875 rpm, 0.5:1, 1833 fpm; fan law 1000→1200 rpm → 1.2×, 6,000 cfm;
  `?tool=pulley` deep-links; mobile stacks.
- Typecheck + lint + build clean.

## 2026-08-26 · Storefront rebuilt to the approved prototype (payments untouched)
- **Request (owner).** Rebuild `/store` to the **exact appearance and functionality** of the supplied HTML prototype,
  while keeping the HitPay / PayPal payment work already in place.
- **What the prototype is.** Dark engineering hero with an animated rotor stage, condensed uppercase headings
  (**Barlow Condensed**) over **Manrope** body, a red `#E5202B` accent, a four-up trust band, dark category tiles with
  an active red gradient, a searchable/sortable four-column catalogue, a split made-to-order band, an
  article + FAQ block, a dark four-column footer, plus a **cart drawer**, a **quotation dialog** and a **toast**.
- **Built it for real, not as a mock.** The prototype's hard-coded product array is replaced by the live catalogue:
  the server renders **every listed product** into the markup (so crawlers and answer engines still see the whole
  shop) and the new `catalogue-browser.tsx` does category / search / sort **client-side and instantly**.
  - The prototype's demo quote form now posts to the existing public **`/api/rfq`** intake — honeypot and all — so an
    enquiry lands in the same Inbound RFQ queue Sales already works. A product card's "Request quote" prefills the
    product; the dialog links to `/rfq` when drawings need attaching.
  - The cart drawer is server-priced on every change (`priceCartAction`) and its "Proceed to checkout" goes to the
    real `/store/checkout`. **Nothing in the payment path changed** — `placeOrder`, `/api/store/pay`, the HitPay HMAC
    webhook and the PayPal return are byte-for-byte the same; only button shapes on the order page were restyled.
- **Still fully customizable.** `lib/store-theme.ts` grew from 16 fields to ~35 — top bar, logo, nav links, hero
  eyebrow / two-line headline / both CTAs / metrics, the four trust panels, every section's kicker+heading+blurb,
  the made-to-order bullets, the article body, the FAQ, and contact details — all in the same `AppSetting` row
  (**no migration**), all editable in **Admin → Storefront**, all with the prototype's copy as the default. A new
  `safeHref()` keeps a hand-edited link from injecting `javascript:` into the page.
- **SEO / AI SEO kept and extended.** Same JSON-LD, sitemap, robots and `/llms.txt` as before, **plus** the FAQ is now
  published as `FAQPage` structured data and repeated in `llms.txt` — the block an answer engine quotes verbatim.
- **Two bugs caught by actually rendering it** (throwaway Postgres + seeded catalogue + Playwright, not by eye):
  1. Tailwind arbitrary values can't contain bare spaces — `w-[min(1240px,calc(100%-28px))]` is invalid CSS and was
     dropped, so **every section rendered full-bleed** with no gutter. Needs `calc(100%_-_28px)`.
  2. `src/lib` was **not in Tailwind's `content` globs**, so the shared `WRAP` / `DISPLAY` / `KICKER` constants
     generated **no CSS at all** — the markup shipped class names that didn't exist. Added the glob (with a comment
     saying why), which is the general fix for any class string living in `lib/`.
- **Verified end to end** against a seeded 13-product catalogue: live search (4 hits for "curtain"), price sort both
  ways, category filter, quote-dialog prefill, add-to-cart → drawer → checkout carrying the right server-priced total,
  the product page, category page and mobile layout.
- Typecheck + lint + build clean.

## 2026-08-26 · Products import — a multi-supplier row keeps its price (and prices are editable)
- **Bug (owner).** The Products tab showed supplier chips with an empty price placeholder, so the Purchasing tab's
  **Unit Price** never auto-filled — even though `products.xlsx` carries a **Lowest price** column for the row.
- **Root cause — the importer, not the display.** `products.xlsx` packs every supplier for a product into ONE
  `Suppliers` cell (`"TRADE ONE INC.; POWERLINK MERCHANDISE TRADING CORP."`) and puts the figure in the separate
  **Lowest price** column. `parseSupplierCell` only applied that row price when the cell named **exactly one**
  supplier (`parts.length === 1 && rowPrice`). Of the 1015 rows in the file, **410 name two or more suppliers with no
  embedded `₱`** — every one of them imported with **no price at all**, i.e. ~40% of the catalogue was priceless. The
  screenshot's INDUCTION MOTOR 1.5 HP (3 suppliers, Lowest price 21015) was one of them.
- **Fix.** The row-price fallback now applies **regardless of supplier count**. An embedded `₱1,234` in the cell still
  wins per supplier; otherwise every supplier on the row takes the row's price. Approximate for the dearer supplier,
  but a visible, correctable figure beats a blank that blocks PO autofill entirely.
- **Editable in place.** Because a multi-supplier import now gives each supplier the same figure, the product editor's
  supplier chips carry an **inline unit-price input** — correct one supplier without removing and re-adding it. Blank
  clears the price.
- **Purchasing needs no change.** `purchasing/page.tsx` already builds `catalogPrices` from `product.suppliers[].price`
  and a `REF_PRICE_KEY` = lowest supplier price (else the stock item's unit cost), which `withCatalogPrices` /
  `catalogPriceFor` use to fill a PO line's Unit Price (#419). It was starved of data, not broken — **re-import
  `products.xlsx` and the prices appear**.
- **Verified** against all 7 real cell shapes in the file (single/multi, with and without `₱`, thousands separators,
  `&`/apostrophe in names, no-price rows). One data-quality caveat surfaced: a row whose Lowest price is `1` with a
  `₱3130` supplier gives the two unpriced suppliers **₱1** — bad source data, now visible and editable.
- Typecheck + lint + build clean.

## 2026-08-25 · Storefront redesign — premium look, customizable theme, SEO + AI SEO, performance
- **Request (owner).** The first storefront was "simple and not appealing". Wanted a **stunning, premium, elegant**
  shop that is **SEO + AISEO**, **fast loading**, **easy to use**, and **customizable to fit the vibe**.
- **Customizable (the architectural part).** New `lib/store-theme.ts` + **Admin → Storefront**: accent / hover / dark
  ground colours, corner style, product-image fit, announcement bar, hero headline / subhead / CTA / background,
  the three value-prop panels, and all SEO + AI copy. Stored in an `AppSetting` row (**no migration**), emitted as CSS
  custom properties (`--store-accent` …) so Tailwind classes follow it. Saving revalidates `/store` — restyle the shop
  with no deploy. Includes a live hero preview and "Reset to defaults".
- **Design.** Self-hosted **Manrope + Inter** via `next/font` (no runtime request, no layout shift). Sticky blurred
  header with search + category nav + mobile slide-over; dark hero with accent wash and dot-grid; value-prop band;
  category chips; elevated product cards (fixed 4:3 frame, hover lift, stock/made-to-order badges); premium PDP with
  thumbnail gallery, **sticky buy box**, trust rows, spec table and related products; redesigned cart / checkout /
  order pages; rich 4-column footer.
- **SEO.** Per-page `generateMetadata` with canonicals + OpenGraph/Twitter; `sitemap.ts` (home, categories, every
  listed product); `robots.ts` allowing the shop while disallowing the whole signed-in ERP, `/q/` links and
  cart/checkout/order; JSON-LD via `lib/store-seo.ts` — Organization, WebSite + **SearchAction**, Store, **Product with
  Offer/AggregateOffer + availability**, BreadcrumbList, ItemList. Quote-only items deliberately publish **no price**.
- **AI SEO.** New **`/llms.txt`** — a live Markdown brief for answer engines: what the business is, how buying works,
  key pages, and the current catalogue with prices/stock, plus explicit notes ("direct fabricated enquiries to the
  quote form, never quote a price"). Generated from the same catalogue, so an assistant can't state a stale figure.
- **Performance.** `isPublicStorePhoto` was a **DB scan per image request** (the hottest path) → 60s in-process cache;
  image redirects now carry `max-age=600, s-maxage=1800, stale-while-revalidate`. Fixed aspect ratios everywhere (no
  CLS), first grid row eager + `fetchPriority=high`, rest lazy. Store home ships **1.4 kB** of page JS.
- **Bug caught in review:** `/robots.txt`, `/sitemap.xml` and `/llms.txt` were **not** in `PUBLIC_PATHS`, so middleware
  would have redirected every crawler to the login page — silently defeating the entire SEO effort. Added.
- Typecheck + lint + build clean.

## 2026-08-25 · Store — a listed product can be sold whatever its family (price decides, not family)
- **Bug (owner).** Listed the Östberg CK inline duct fans, saved slug/photo/description ("Saved."), but `/store` still
  said *"No products are listed yet."*
- **Root cause.** Östberg CK is family `TUBULAR_INLINE`, which is in `FABRICATED_FAN_FAMILIES` → `isQuoteOnly()` true →
  the admin row rendered the **"Quote-only" badge INSTEAD of the Listed/Draft toggle**, and the edit panel **hid the
  Listed checkbox**. So "Save Listing" stored the cosmetic fields but `storeListed` stayed `false` and the storefront
  (which only reads listed items) showed nothing. There was **no way at all** to put a fabricated-family item on the
  store.
- **The real conflict.** `family` describes the *type* of fan; `isQuoteOnly` was using it to mean *"we fabricate this"*.
  An **Östberg / KDK** inline fan is a TUBULAR_INLINE by type but a **bought-in resale product** commercially — so
  family cannot decide sellability. Only ACCESSORY / SERVICE / OTHER were sellable, blocking every branded fan resold.
- **Change (owner chose: admin decides per item).**
  - Admin: the **Listed/Draft toggle now shows for every product**; the Quote-only badge is kept as *information* (with
    a tooltip) beside it, and the edit panel's "Visible on storefront" checkbox is always available. The variant count
    and both prices are now shown for every family — the price is what decides a cart, so it has to be visible.
  - Storefront: `quoteOnly` is now **"has no catalogue price"**, not "is a fabricated family". A listed item with a
    price gets a cart; without one it shows quote-on-request. Listing stays an explicit admin action, so nothing
    reaches the store by accident.
  - New `StoreProduct.fabricated` (from `isQuoteOnly(family)`) drives WORDING only: an unpriced fabricated fan still
    reads *"Made to order — quoted by specification"*, while any other unpriced item reads *"Price on request"*.
- Typecheck + lint + build clean.

## 2026-08-25 · Unification Phase B5 — stock gate, ERP handoff & order emails
- **Request (owner).** Two decisions taken: a paid order becomes a **counter sale with stock issued by hand** (not
  auto-deducted), and the store **blocks out-of-stock items** rather than accepting the order anyway.
- **Gap this closes.** Before B5 the storefront sold with **no stock check at all** (you could buy what we don't have),
  a paid order sat at `PAID` invisible to the ERP, and **nobody was notified** an order had arrived.
- **Change.**
  - `lib/store-stock.ts` — joins a store product to inventory on the shared **Item Code** (`modelCode` ↔ `sku`, the
    same standard the MRF matcher uses), falling back to exact name. Multi-location rows are **summed**, with the
    fullest row as the issue point. An untracked item is `null` = **sellable** (a drop-shipped resale item mustn't be
    blocked by a missing ledger row); only a *tracked* item at 0 is out of stock.
  - Storefront: `StoreProduct.available` + `inStock()`. Cards and the product page show **Out of stock** (with an
    "Enquire" link to `/rfq`), a low-stock note under 5, and the qty box is capped at what's on hand.
  - `priceCart()` enforces it **server-side** (the gate that matters): an out-of-stock line is dropped, and a line
    asking for more than we hold is **trimmed to what's there** with a reason shown, rather than silently failing.
  - `lib/store-erp.ts` — `handOffStoreOrderToErp`: a PAID order becomes a **DRAFT counter sale**, so a web sale is the
    same record type as a walk-in and flows into sales reports / P&L. **Deliberately DRAFT** — completing a counter sale
    is what issues stock, and that stays a human step, so an oversold or mis-matched line is caught before inventory
    moves. Lines carry `stockItemId` where matched. Customer resolved **by email** (repeat buyers accumulate on one
    client record). Idempotent, with an in-transaction re-check so racing webhooks can't double-create.
    `soldById` uses an `"online-store"` sentinel — it has no FK and gates only "who may discard this draft", so a web
    order's draft is admin-only to discard.
  - `lib/store-notify.ts` — buyer receipt + a new-order alert to Accounting / Logistics / Admins (with a direct link to
    the draft counter sale). Best-effort by design.
  - Both hooked into `markStoreOrderPaid`, and **only on the call that actually flipped the row**, so a duplicate
    webhook can't re-send emails or re-create the sale. Both are wrapped so a failure **never** un-pays a paid order —
    it's logged and the order stays PAID for a human.
- **Verified:** `next build` clean; typecheck + lint clean.

## 2026-08-25 · Unification Phase B4 — storefront payment (HitPay + PayPal)
- **Request (owner).** Online payment via **HitPay** and **PayPal**. Migration `0046` confirmed applied (both tables
  RLS-on).
- **Change.** Hand-rolled fetch clients in the house style (no SDK dependency, like `resend.ts` / `semaphore.ts`);
  contracts verified from published SDK source since gateway docs are egress-blocked.
  - `lib/payments/hitpay.ts` — create / read a payment request (form-encoded, `X-BUSINESS-API-KEY`), and
    `verifyHitpayHmac` (drop `hmac`, sort keys, concat `k+v`, HMAC-SHA256 with the API **salt**, **constant-time**
    compare).
  - `lib/payments/paypal.ts` — Orders v2: OAuth token → create order (intent CAPTURE, `approve` link) → capture.
    An already-captured order (422 `ORDER_ALREADY_CAPTURED`) falls back to reading the order, so a double return is
    harmless.
  - `lib/store-payment.ts` — `markStoreOrderPaid`, the single settle path: **idempotent** (repeat webhooks / reloads),
    **amount-verified** to the centavo against the order row, currency-checked, and applied with a conditional
    `updateMany` on `PENDING_PAYMENT` so two concurrent webhooks can't both settle. A short payment is never accepted —
    it's logged and left pending for a human.
  - Routes `api/store/pay` (browser sends only the order number — the **amount comes from the order row**),
    `api/store/hitpay-webhook` (rejects anything failing HMAC), `api/store/paypal-return` (captures against **our**
    stored `providerRef`, not the query string, so a crafted URL can't attach someone else's payment).
  - Order page gains pay buttons + paid / failed / cancelled states; options only appear for a configured provider.
  - `middleware.ts` — `/api/store/` public (buyers have no session; gateways call server-to-server).
- **Verified:** HMAC unit-tested — genuine callback passes; tampered amount, wrong salt, missing and short `hmac` all
  rejected; key order irrelevant. `next build` registers every route; typecheck + lint clean.
- **Owner action:** set `HITPAY_API_KEY`, `HITPAY_API_SALT`, `PAYPAL_CLIENT_ID`, `PAYPAL_SECRET` (+ optional
  `HITPAY_ENV` / `PAYPAL_ENV`, default **sandbox**) in Vercel. Until then the buttons stay hidden and the order page
  says payment isn't switched on. Point the HitPay webhook at `{appUrl}/api/store/hitpay-webhook`.
- **Next:** B5 — paid order → ERP counter sale + stock deduction.

## 2026-08-25 · Unification Phase B2/B3 — cart, checkout & the store-order model
- **Providers chosen (owner): HitPay + PayPal.** Verified both are integrable from this environment: gateway *docs*
  are egress-blocked (403), but **npm is reachable**, so HitPay's contract was read from a published client's source
  — `POST {base}/payment-requests` (form-encoded, headers `X-BUSINESS-API-KEY` + `X-Requested-With`), base
  `https://api.sandbox.hit-pay.com/v1` / `https://api.hit-pay.com/v1`, response carries the hosted-checkout `url`, and
  the **webhook HMAC** is sorted-key `k+v` concatenation HMAC-SHA256'd with the API salt. PayPal has an official SDK
  (`@paypal/paypal-server-sdk`). Payment itself lands in B4.
- **Change.**
  - **Schema + migration `0046_store_orders`** — `StoreOrder` / `StoreOrderItem` + `StoreOrderStatus`
    (PENDING_PAYMENT / PAID / CANCELLED / FULFILLED). Item rows **snapshot** model code, name and website price, so a
    later catalogue price change never rewrites a placed order. `provider` / `providerRef` / `paidAt` are ready for
    B4; `counterSaleId` for the B5 ERP handoff. Ends with the mandatory enable-RLS block.
  - `lib/store-cart.ts` — the browser stores **only slug + variant + qty**; `priceCart()` re-reads the catalogue and
    recomputes every line server-side, so a tampered or stale cart can't buy at the wrong price. Unlisted / quote-only
    / unpriced lines are dropped with a reason shown to the shopper.
  - `store/cart-store.ts` — localStorage cart over `useSyncExternalStore` (header badge, product page and cart page
    stay in step, including across tabs). `add-to-cart.tsx`, `cart-link.tsx`.
  - Routes `/store/cart`, `/store/checkout`, `/store/order/[orderNumber]` (confirmation, reachable by order number).
  - `store/actions.ts` — `priceCartAction` + `placeOrder`. Public actions, so both re-derive prices server-side;
    `placeOrder` validates the buyer fields and claims a `WEB-#####` number in a transaction.
- **Verified:** `next build` registers every store route; typecheck + lint clean.
- **Next:** B4 payment (HitPay + PayPal + webhooks), B5 paid order → ERP counter sale + stock.
- **Owner action:** apply migration `0046` in Supabase (the build does not run `migrate deploy`).

## 2026-08-25 · Unification Phase B1 — the public storefront (catalogue, categories, product pages)
- **Request (owner).** Proceed with unification + website creation; scope chosen: **full e-commerce** (cart + online
  payment). B1 is the storefront foundation every later slice builds on.
- **Change (all new, nothing existing touched except one middleware line).**
  - `lib/store-catalog.ts` — storefront reads of the SAME `CatalogueItem` records the ERP uses, filtered to
    `storeListed`: slug (explicit or derived), category label + slug, photos, priced **variants** and the DERIVED
    website price (AeroQuote ÷ 0.95). `isQuoteOnly` families carry **no price and no cart**. Also
    `isPublicStorePhoto()` — the gate below.
  - Routes: `/store` (all listed products + category chips), `/store/c/[category]`, `/store/p/[slug]` (photos,
    variants, description; quote-only items route to `/rfq` instead of a price). Shared `layout.tsx` shell +
    `product-card.tsx`, in AeroVent red `#ED1C24`.
  - `api/store-image` — **public** product photo. Deliberately not an open bucket proxy: the path must be under
    `store/` AND be a photo of a **listed** item, so drafts and every other object stay unreachable. The admin
    `api/store-uploads` (upload + draft preview) stays admin-only.
  - `middleware.ts` — `/store` + `/api/store-image` added to `PUBLIC_PATHS` (shoppers aren't signed in).
- **Verified:** `next build` registers all four routes; typecheck + lint clean. (The sandbox build's `/reset-password`
  prerender error is pre-existing — that page needs Supabase env vars, absent here; the build passes once they're set.)
- **Next:** B2 cart + checkout, B3 order model, B4 payment gateway (needs the provider decision — this environment's
  egress blocks gateway docs, so the plan is to read a provider SDK's types from npm, which IS reachable), B5 ERP
  handoff of a paid order.

## 2026-08-25 · Follow-up email — "unlimited" per run stopped at ~25 (same timeout class as the SMS fix)
- **Bug (owner).** **Max emails per run = 0 (unlimited)** but Resend's history shows only ~25 sent per run. Same root
  cause as the SMS fix (#417), which only batched the SMS pass: the **email** pass still sent **one at a time**
  (Resend call + a quote stamp + a registry write each), so the 60s cron function was killed after ~25 — and because
  `lastRunAt` had already been stamped, the rest waited a whole day.
- **Change.**
  - `email/resend.ts` — `sendEmail` retries **429 / 5xx** with a short capped backoff (honours `Retry-After`), so
    concurrent sends survive Resend's per-second rate limit instead of losing the message.
  - `follow-up-runner.ts` — shared `runBatched(items, size, deadline, fn)` helper; the **quote-follow-up**,
    **inquiry check-in** and **SMS** passes now all evaluate first, then send in bounded concurrent batches
    (email 4, SMS 8) under a **45s send budget** (the 60s function ceiling minus headroom), so a run always stops
    cleanly and reports what happened rather than being killed mid-write. Per-run cap semantics unchanged — the cap
    counts what a run *attempts*, and email + inquiry check-ins still share one budget.
  - New `FollowUpRunResult.deferred` — messages that were due and **within** the cap but not attempted because the
    time budget ran out. `api/cron/follow-ups` **skips stamping `lastRunAt` when `deferred > 0`**, so the next hourly
    tick drains the backlog instead of waiting for the next scheduled slot. **Cap throttling never defers**, so a
    domain-warm-up cap (e.g. 24/run) still sends exactly once per scheduled run.
- Typecheck + lint clean. (Resend's batch endpoint would be faster still, but resend.com is blocked from this
  environment so its contract couldn't be verified — this uses only behaviour already exercised in production.)

## 2026-08-25 · Purchasing — bulk delete on the Rejected / Cancelled tabs · FROZEN Phase 4 (owner-approved)
- **Request (owner).** Add a bulk-delete option to the **Rejected** and **Cancelled** purchasing tabs (42 + 5 rows to
  clear one at a time otherwise).
- **Change.**
  - New server action `deletePurchaseRequests(ids)` (`orders/actions.ts`) — **admin only**. Each id is expanded through
    its combined-PO members (as the single delete does), then the set is **re-checked against the DB and filtered to
    `REJECTED` / `CANCELLED`** — a live request can never be deleted even if a stale page sends its id. Returns
    `{ deleted, skipped }`.
  - `purchasing-chain.tsx` — new `allowClosedSelection` prop: closed rows' tick boxes (normally disabled) are re-enabled
    so they can be selected for deletion. `COMPLETED` stays locked.
  - `purchasing-workspace.tsx` — on the Rejected / Cancelled tabs (admin) a bulk bar appears: **Select all / Clear**,
    "N of M selected", and a destructive **Delete selected (N)** with a confirm. Covers order material requests,
    department requisitions and replenishments; the dept/replen chains only switch to the shared (controlled) selection
    on those tabs, so every other tab behaves exactly as before.
  - Known scope: rejected/cancelled **combined-PO cards** keep their existing per-card delete (their tick box lives in
    `CombinedPurchasing`, outside the shared selection).
- Typecheck + lint clean.

## 2026-08-25 · Requisition / MRF — Articles / Description is selection-only · FROZEN Phase 3 (owner-approved)
- **Request (owner).** Users must not be able to free-type into the **Articles / Description** box on the department
  requisition and the Phase 3 Material Request Form — they may type to *search*, but can only **select** an existing
  product.
- **Change.** New shared `components/product-picker.tsx` (`<ProductPicker>`): typing filters the menu, but a value is
  committed **only by picking a match** (click / Enter). On blur an empty box clears the row, an exact product name
  commits, and anything else **snaps back** to the last pick — free text can never be submitted. Keyboard nav
  (↑/↓/Enter/Esc), SKU search, fixed-position menu (table scroll never clips it), and a "no match — add it in Products
  first" hint.
  - `requisitions/requisition-form.tsx` — replaces the `<input list=…>` + `<datalist>`; picking also fills a blank unit.
  - **Frozen Phase 3:** `orders/[id]/material-requests.tsx` — its local `ProductCombobox` (free-text) replaced by the
    shared picker. UI input-validation only: no change to who acts, step order, gating or stage progression.
  - **Escape hatch:** with an empty product catalogue the field stays plain free text (otherwise the forms would be
    unusable before the first import) — mirroring the existing "unknown item" validation, which is likewise only
    enforced when a catalogue exists. The unknown-item guard is kept as a server-side-of-the-form safety net.
- Typecheck + lint clean.

## 2026-08-25 · PO creation — autofill from products / suppliers / inventory data
- **Request (owner).** When the PO line's product is known: one supplier → autofill everything; 2+ suppliers → the
  dropdown shows only those; picking a supplier autofills Company / Attention / Address / EWT / Payment terms
  (suppliers.xlsx); unit price from the supplier price / **Lowest price** (products.xlsx) and **Unit cost**
  (inventory.xlsx).
- **Root cause.** The autofill machinery (carrier filter, single-supplier auto-pick, `pickSupplier`, catalogue prices)
  already existed but was **starved of data**: products.xlsx packs suppliers as one cell — `"NAME ₱price; NAME ₱price"`
  — and the importer took the whole cell as ONE company name → junk "₱-priced" suppliers, no per-supplier price links.
- **Change.**
  - `products/actions.ts` — `parseSupplierCell`: splits on ";", strips a trailing `₱/PHP amount` into the link's
    price (falls back to the row's price column for a single-supplier cell). Merge now drops stale junk-named links
    (`isPricedSupplierName`) and lets the file's price refresh an existing link.
  - `lib/po-catalog.ts` — `REF_PRICE_KEY` pseudo-company inside CatalogPrices: the item's reference price (lowest
    supplier price, else inventory unit cost). `catalogReferencePriceFor` + new `fallbackPriceFor` +
    `withCatalogPrices` use it to fill blank unit prices when the chosen supplier has no saved price (typed prices
    never overwritten).
  - `purchasing/page.tsx` — builds the reference prices server-side (lowest supplier price → stock `unitCost`;
    inventory-only items included), no prop changes needed.
  - `combined-purchasing.tsx` `pickSupplier` — now also autofills **Payment terms** from the supplier's saved remark
    (the order-page panel already did).
- **Owner action:** re-import `products.xlsx` (the parser now handles the raw export), then Admin → Suppliers →
  **Remove invalid (N)** to purge the old junk entries.
- Typecheck + lint clean; parser unit-tested against the real cell formats.

## 2026-08-25 · Public quotation view — AeroVent red branding
- **Request (owner).** The shared client quotation page (`/q/[id]`) rendered in the app's blue theme — change it to
  **AeroVent's standard red**.
- **Change.** Company name, header underline and items-table header now use the brand red `#ED1C24` (the same hex used
  across the JO panels / purchasing chain / approver alarm), table header text white. UI-only.

## 2026-08-25 · Follow-up SMS — full 100-per-run cap actually sends (timeout fix)
- **Bug (owner).** "Max texts per run" is 100 but Semaphore shows **<25 messages per run**. Root cause: the hourly cron
  route (`api/cron/follow-ups`) never set `maxDuration`, so it ran on Vercel's **default ~10s timeout** — and the runner
  sent texts **one at a time** (Semaphore call + a DB stamp each). The function was killed mid-loop after ~20 sends;
  per-quote stamps survive, so each hourly retry sent another small batch.
- **Change.**
  - `api/cron/follow-ups`: `maxDuration = 60` (matches the app's other heavy routes).
  - `follow-up-runner.ts` SMS pass split into **evaluate-then-send**: Phase 1 queues everyone due (cap applied, same
    skip/preview items); Phase 2 sends in **parallel batches of 8** — 100 texts now finish in ~15–20s instead of
    ~2 minutes. Each task still stamps its own quote right after its send, so a crash mid-run never repeats a nudge.
  - Semantics note: cap slots are now claimed at queue time (a failed send consumes its slot for that run).
- Typecheck + lint clean.

## 2026-08-25 · Collection Receipt read — capture the EWT row for the Sales Summary
- **Request (owner).** Also read the **EWT withheld** row of the CR's settlement box (e.g. ₱100.00, the gross-minus-net
  difference) — it autofills the **EWT FP** column of the Sales Summary (Vatable).
- **Change.**
  - `saleDocReadSchema.ewtAmount` + `SaleDocReadStamp.ewtAmount`; the read prompt now extracts the tax-withheld row
    (sanity check: gross − EWT = net cash; null when no withholding is shown, never guessed).
  - The net-of-EWT tally fallback now also accepts the EWT **as read off the receipt** (in addition to the order's
    recorded EWT payment lines).
  - `buildSalesSummary` EWT FP now prefers the EWT read off the CR (cleared read first), falling back to the recorded
    EWT payment lines. `approveSaleDoc` preserves the field.
- Typecheck + lint clean.

## 2026-08-25 · Collection Receipt read — tally the GROSS settlement amount (not net cash)
- **Request (owner, practice reading).** On a Collection Receipt the amount that must tally with the Sales Invoice is
  the **gross settlement amount** in the left "IN SETTLEMENT OF THE FOLLOWING" box (e.g. ₱11,200.00) — the "( PHP )" /
  bottom TOTAL is often the **net cash** after EWT withheld (₱11,100.00 = 11,200 − 100 EWT) and was being flagged as a
  false mismatch.
- **Change (`api/ai/read-sale-doc`).**
  - Prompt: a Collection Receipt's `amount` is the gross settlement amount from the settlement box, never the net cash;
    if both appear and differ, return the gross and note the net in warnings.
  - Server-side safety net: if the read amount is short of the order total by exactly the order's recorded **EWT
    withheld**, it still tallies (`amountMatches` true, with an explanatory note) — covers receipts that only print the
    net cash figure.
- Typecheck + lint clean.

## 2026-08-24 · Sales Summary (Vatable) — Excel / PDF / Email exports (match WON report)
- **Request (owner).** Give the Sales Summary the same export row as the WON Sales Report — add **Excel**, **PDF** and
  **Email** beside **View** / **Print**.
- **Change.**
  - New export routes `reports/sales-summary/xlsx` and `reports/sales-summary/pdf`, plus `emailSalesSummary` in
    `reports/sales-summary/actions.ts` (PDF attached), all built off `buildSalesSummary` so the four surfaces stay in
    sync. New `lib/pdf/sales-summary-pdf.tsx` (landscape, all 9 columns).
  - `summary-controls.tsx` now mirrors the WON panel's control row: From / To → **View · Print · Excel · PDF · Email**,
    with the same collapsible email box (disabled + amber note when email isn't configured). `page.tsx` passes
    `emailReady`.
- Typecheck + lint clean.

## 2026-08-24 · Sales Summary (Vatable) — TIN autofilled from the closing documents
- **Request (owner).** The report's TIN should **autofill from the TIN read on the Sales Invoice / Collection Receipt /
  Delivery Receipt**, not only the hand-entered client TIN.
- **Change.**
  - The closing-doc AI reader now also captures the **buyer's TIN** (`saleDocReadSchema.customerTin`; a new
    `customerTin` on `SaleDocReadStamp`). The prompt is explicit: read the sold-to / customer TIN, NOT the seller's
    pre-printed TIN in the letterhead.
  - On a successful read the client's registry TIN is **autofilled (fill-if-empty)** so the profile shows it, without
    ever overwriting a TIN entered by hand.
  - `buildSalesSummary` now prefers the TIN read off this order's documents (Sales Invoice → Collection Receipt →
    Delivery Receipt, a cleared read first), falling back to the saved client TIN.
- Typecheck + lint clean.

## 2026-08-24 · Sales Summary (Vatable) report + dashboard tiles
- **Request (owner).** A **Sales Summary (Vatable)** tile on **Accounting My Dashboard** and the **Admin Production
  Dashboard** (right side, in the row with Unreconciled Vouchers). Clicking it opens a register in a **new sheet** with
  columns **Date · SI Number · CR · DR · Company · TIN Number · P.O. Amount · EWT FP · Company Address** — same
  view/print/from-to behaviour as the WON Sales Report, **dated by Payment date**.
- **Change.**
  - New `lib/sales-summary.ts` — `buildSalesSummary(from, to)`: one row per **confirmed VATABLE** order (sale confirmed
    and `vatModeChargesOutputVat`), booked on the sale's **payment / recognition date**. SI / CR / DR numbers come from
    the AI reads captured on each closing doc (`classification.saleDocReads`); PO Amount = `payableTotal`, EWT FP =
    `ewtWithheld`; company + address from the customer.
  - New route `reports/sales-summary` — a print-friendly register mirroring the WON report page, with an inline From/To
    picker (`summary-controls.tsx`) and Print (payment-date basis is fixed).
  - **Client TIN** — the `Customer` table has no TIN column, so (like `terms` / marketing flags) it rides in the account
    registry: `AccountData.tin` (`lib/account.ts`), an editable **TIN** field on the client profile
    (`customer-header.tsx` + `updateCustomer`), read into the report.
  - **Tile** added to `my-dashboard/page.tsx` `ordersGrid` (after Unreconciled Vouchers), gated for Admin / Accounting /
    Payment Approver, opening the register in a new tab.
- Typecheck + lint clean.

## 2026-08-24 · Closing docs — role-based AI read / approve (SI / OR / DR) · FROZEN Phase 5
- **Request (owner).** Accounting must always **AI-read** the Sales Invoice / Collection Receipt (OR) / Delivery
  Receipt, with the **3-read limit** — on error show the message, on success notify success; after 3 errors **lock +
  escalate**. **Admin / Payment Approver** upload → AI reads → they can **approve** the upload (override) and **allow
  more** reads. Applies to **both** the Sale & payment panel and the order's Phase 5 closing-docs.
- **Change.**
  - New shared client `quotations/[id]/sale-doc-reader.tsx` — per closing-doc slot: **auto-reads** a freshly uploaded
    file, shows ✓ success / ✗ error inline, tracks the per-order 3-read limit, and for Admin / Payment Approver renders
    **Approve upload** (accept regardless of the AI result) and **Allow 3 more reads**.
  - `lib/sale.ts` — `SaleDocReadStamp.approved` + `isSaleDocCleared`. Server actions `approveSaleDoc` /
    `resetSaleDocReadLimit` (Admin / Payment Approver only) in `quotations/actions.ts`.
  - `sale-panel.tsx` (non-frozen) now renders `<SaleDocReader>` per SI/OR/DR slot (replaces the inline #405 read UI).
  - **Frozen Phase 5:** `close-documents.tsx` + `fulfillment-actions.tsx` thread the reader context (reads / count /
    unlimited / order amount / currency) so the same reader appears on the order's closing-documents step. Owner-approved.
- Typecheck + lint clean.

## 2026-08-24 · Suppliers — one-click purge of "priced" junk suppliers
- **Bug (owner).** After the raw `products.xlsx` (export shape) was imported, its `Suppliers` cell values
  (`RITE PRODUCTS INC. ₱8078.02`, `A ₱1; B ₱2`) became **supplier company names** — so a PO offered a priced duplicate
  supplier and the directory filled with ~1 junk entry per product row.
- **Change (`admin/suppliers`, not frozen).** New admin action `removeInvalidSuppliersAction` + a **"Remove invalid (N)"**
  button on the Suppliers page. It deletes every supplier whose name contains a peso sign or semicolon (a real name never
  does) from **both** the directory and every product's supplier links, so POs stop offering the priced duplicate.
  Helper `isPricedSupplierName` / `removeInvalidSuppliers` in `lib/suppliers.ts`. Typecheck + lint clean.

## 2026-08-24 · Inventory import — reuse a cleared item; migration 0045 must be applied
- **Bug (owner).** Inventory bulk import failed rows with `Unique constraint failed on the fields: (sku)`. Two causes:
  1. **Migration `0045_stock_multi_location` was never applied to the DB.** The Vercel build runs `prisma generate &&
     next build` only — migrations are applied by hand (`npx prisma migrate deploy` / Supabase SQL, per README). So the
     DB still has the single-column `sku` unique index; the client expects `(sku, location)`. Same-code rows fail. **The
     owner must run the `0045` SQL in Supabase.**
  2. Like products, "Clear all" only deactivates stock items (they keep the unique code), and the importer matched only
     ACTIVE items by name+location → it tried to create, hitting the code's unique constraint.
- **Change (`inventory/actions.ts`, not frozen).** The importer now matches an existing item by name + location
  **including inactive** (prefers active), and **reactivates** it — and when the file gives a location but the only
  existing row is unassigned (no location), it **adopts** that row and sets the location, instead of creating a clashing
  new one. Re-importing reuses rows instead of failing/duplicating. Typecheck + lint clean.
- **Action still required:** apply migration `0045` to the database for the two-location items to save.
- **Follow-up (after 0045 applied).** With the composite key live, updates then failed with
  `Unique constraint failed on the fields: (sku, location)` — the importer matched an item by name+location but a
  leftover duplicate row (from earlier failed imports) already owned that `(sku, location)`. Fixed: the importer now
  picks the row that **already owns `(sku, location)` first** (updating it is a no-op on those fields, so it can't
  collide), then falls back to same-name-at-location, then adopt-unassigned. Re-importing no longer collides; leftover
  same-name duplicates can be cleaned with the location-aware merge tool.

## 2026-08-24 · Products import — reuse a cleared product by its code (no duplicates)
- **Bug (owner).** Re-importing the product list first failed every row ("could not be imported"), then — after the
  diagnostic below — created a **duplicate** of every product. Root cause: **"Clear all" only deactivates**
  (`active:false`) products, which keep their unique Item Code; the import matched existing products by *active* name
  only, so it never found the deactivated ones, and their code was already taken.
- **Change (`products/actions.ts`, not frozen).**
  - Import now matches an existing product by the file's **Item Code first (regardless of active state)**, else by
    active name — and **reactivates** it on import. Re-importing (even after a Clear all) reuses the same product and
    its code instead of creating a duplicate. The create path only runs for a genuinely new item, and a file code is
    only auto-generated when blank (an owned code always matches above, so no unique-constraint failure).
  - The per-row catch now appends the actual error detail, so any real failure is diagnosable instead of a blanket
    "could not be imported".
- Typecheck + lint clean.

## 2026-08-24 · Multi-location stock — Phase 2 (issue-from-stock location routing) · FROZEN Phase 3/4
- **Request (owner, explicit).** When issuing materials from stock: **Fans & Blower / Duct / Accessories** deduct from
  the **Plant Warehouse**; **Motor Controller / Office** may **choose** Plant or Office (**default Office**). Owner
  confirmed the location names (Plant Warehouse / Office), to include requisitions (the Office path), and the Office
  default. This modifies the frozen Phase 3 (MRF) / Phase 4 (requisition) stock pickers — approved in-conversation.
- **Design.** The issue/release actions already deduct from a `stockItemId` the picker supplies, so the routing is done
  by **which location row the picker selects**, backed by a server guard. New shared lib `src/lib/stock-location.ts`:
  `stockLocationPolicy(dept)` (plant-only vs choose), `pickIssueRow(rows, dept, chosen)` (used by client + server so
  they agree), and `isLocationAllowedForDept` (server guard). Single-location items are unaffected (one row → picked
  for every dept).
- **Change.**
  - Stock lists now carry `location`: `orders/[id]/page.tsx`, `lib/inventory.ts` `listStockItemsWithAvailability`, and
    the `StockOpt` types. Each MRF/requisition passes its **dept** to the pickers (`ReqRow.dept`,
    `PurchaseChainRow.dept`).
  - Pickers route by dept: `mrf-stock-check.tsx` + `requisition-stock-check.tsx` (per-line issue, with a Plant/Office
    select for choose-depts, default Office), `mrf-triage-panel.tsx` (bulk process) and `stock-match-panel.tsx` (release)
    default the match to the policy location and label each option with its location.
  - Server guards (defense-in-depth) in `orders/actions.ts`: `issueMrfLineFromStock` / `issueRequisitionLineFromStock`
    reject a plant-only dept pointed at Office stock; `processMaterialRequest` treats a disallowed-location pick as 0
    available → routes it to purchasing. (The purchased-materials release path is not guarded — it releases whatever was
    received into stock.)
- **Not changed:** order-level "release from stock" keeps its behaviour (no requesting dept → prefers Plant). No schema
  change (Phase 1 already added multi-location). Typecheck + lint clean; the only failing test is the pre-existing,
  unrelated `selection.test.ts`.

## 2026-08-24 · Multi-location stock — Phase 1 (same SKU in more than one location)
- **Request (owner).** Track the same item / SKU in more than one location (e.g. Plant Warehouse + Office). Owner chose
  **Phase 1 only** (non-frozen): allow the same SKU per location, fix the importer so a second-location row is added
  rather than merged, and leave the **frozen Phase 3 / MRF** stock-deduction untouched (to be approved separately).
- **Change (model + inventory import/CRUD only; no MRF / Phase 3 code touched).**
  - `prisma/schema.prisma` — `StockItem`: `sku` / `barcode` are no longer unique on their own; uniqueness is now the
    pair **`@@unique([sku, location])`** and **`@@unique([barcode, location])`**. Migration `0045_stock_multi_location`
    drops `StockItem_sku_key` / `StockItem_barcode_key` and creates the composite indexes (existing one-per-SKU rows
    satisfy them unchanged; Postgres keeps NULLs distinct).
  - Importer (`inventory/actions.ts`) matches an existing item by **name + location** (falls back to name-only when a
    row has no location), so the same item in a different location becomes its **own row** instead of overwriting the
    first. SKU / barcode clash checks now reject only a *different-named* item (import) or the same code *at the same
    location* (create / edit).
  - Duplicate detection + `mergeDuplicateStockItems` now key on **name + location**, so an item stocked in two
    locations is not flagged / merged as an accidental duplicate.
  - Aggregate stock value already sums across all rows, so it stays correct with per-location rows.
- **Not done (deferred, needs owner approval):** location-aware MRF/requisition deduction (which location to issue
  from). The frozen MRF still matches whichever stock row it finds by name/SKU. Typecheck + lint clean.

## 2026-08-24 · Closing documents — AI read + verify + capture doc number (Sales Invoice / Collection Receipt / Delivery Receipt)
- **Request (owner).** Enable AI reading on the **Sales Invoice**, **Collection Receipt** and **Delivery Receipt** of a
  **VAT-inclusive / zero-rated** sale — read the document, **verify** its amount against the order total, and **capture
  its serial number** so the same document can't be re-used on another order. **Admin / Payment Approver override** the
  3-read limit.
- **Change (additive; no Phase 5 workflow logic touched).**
  - New reader route `src/app/api/ai/read-sale-doc/route.ts` — reads the document, extracts the **serial number**, **date**
    and **total**, checks the amount against the order total (advisory), and scans other quotes for the same number on a
    same-kind document (**duplicate guard**). Persists a `SaleDocReadStamp` per file on `classification.saleDocReads`
    (sibling of `sale`, so it survives `recordSale`) plus a per-order `saleDocReadCount`. Capped at
    `AI_SALE_DOC_READ_LIMIT = 3`; **Admin / Payment Approver are unlimited** and their reads don't consume the budget.
  - `src/lib/sale.ts` — `AI_READABLE_SALE_DOC_KEYS`, `SaleDocReadStamp`, `saleDocReadsFromClassification`,
    `normalizeDocNumber`. `src/lib/ai/schemas.ts` — `saleDocReadSchema`. `src/lib/ai/limits.ts` — the new limit.
  - `sale-panel.tsx` — a **"read"** button (ScanLine) beside each Sales Invoice / Collection Receipt / Delivery Receipt
    file, with an inline ✓/⚠ status (captured No., amount-vs-order check, duplicate flag). Shown to the sale editor,
    Accounting, and Admin / Payment Approver; the reader appears only for VAT-inclusive / zero-rated deals.
  - Verify + duplicate flags are **advisory** (shown at read time) — the frozen Save/close-documents gates are unchanged.
- Typecheck + lint clean.

## 2026-08-20 · Job Order "eye view" — optional pixel-perfect PDF via a LibreOffice converter
- **Request (owner).** Proceed with the server-side converter for a PDF that matches the Excel template exactly.
- **Change (opt-in, feature-flagged; display path only).**
  - New `src/lib/xlsx-pdf.ts` `convertXlsxToPdf(buffer, filename)` — POSTs the built .xlsx to an external
    **Gotenberg-compatible LibreOffice** converter (`XLSX_PDF_CONVERTER_URL`, the full convert endpoint) and returns
    the PDF bytes; returns `null` (→ HTML-preview fallback) when unset, non-PDF, timed out (25 s), or failed.
  - `joXlsxResponse` (all four JO eye views) now: on `?view=1`, if the converter is configured, serve the
    **pixel-perfect PDF inline**; otherwise the improved HTML preview. `?download=1` still returns the raw .xlsx.
  - `.env.example` + README document the var and a self-host Gotenberg recipe. Vercel can't run LibreOffice, so the
    converter is a separate container (Railway/Render/Fly/VPS); self-host so JO documents stay in-house.
- Zero behaviour change until the owner deploys a converter and sets the env var. Typecheck + lint clean.

## 2026-08-20 · Job Order "eye view" — show the logo, trim blanks, add Print / Save as PDF
- **Request (owner).** The "eye" preview of a Job Order (the `?view=1` HTML render of the JO .xlsx) looked bare — no
  company logo and a big empty grid. Owner wanted a **PDF**. A true xlsx→PDF isn't possible on the host (only
  `@react-pdf/renderer`; no LibreOffice / headless browser), so the practical route: a faithful preview + one-click
  Save-as-PDF.
- **Change (`xlsx-to-html.ts`, shared preview renderer — not frozen; display only).**
  - Renders the workbook's **embedded images** (the template's logo / reference diagrams) as a banner above the grid —
    ExcelJS exposes them via `getImages()` / `getImage()` (verified: each fans template carries the logo PNG).
  - **Trims** the leading/trailing all-empty rows and trailing all-empty columns (the printable templates carry many
    blank spacer/header cells), so the preview shows the form, not a sea of blank cells. Merges are clamped to the
    trimmed range.
  - Adds print CSS (`@media print` hides the toolbar, `@page` margins) and a **Print / Save as PDF** button next to
    Download — so the eye view yields a clean PDF with the logo via the browser's Save-as-PDF.
- Applies to every JO type's preview (fans / duct / accessories / motor) and any other .xlsx preview. The JO .xlsx file
  itself is unchanged (download/print in Excel was always correct). Typecheck + lint clean.

## 2026-08-20 · Orders list — Purchaser sees Job Order numbers instead of Value/Collected/Balance
- **Request (owner).** For the **Purchaser** role, drop the Value / Collected / Balance columns on the Orders list and
  replace them with a single **Job Orders** column — the Engineer-generated JO numbers, all in one column, each
  clickable and opening the JO workflow.
- **Change (orders list, not frozen).** `orders/page.tsx` now derives each order's JO numbers per department (fans /
  duct / accessories / motor) via the existing formatters (`formatJoNumber`, `formatDuctJoNumber`,
  `formatAccessoriesJoNumber`, `formatMotorControllerJoNumber`) and passes an `isPurchaser` flag (holds the purchaser
  role, non-admin). In `orders-table.tsx`, the Purchaser view collapses the three money columns into one **Job Orders**
  column whose numbers are `Link`s to `/orders/<id>` (the JO workflow / Phase 2). Everyone else's view is unchanged;
  admins keep the full financial columns. colSpans adjust (10 → 8).
- Typecheck + lint clean.

## 2026-08-19 · WON report — book counter sales on completion (reconcile with the dashboard)
- **Bug (owner-reported).** "Sales this month" (dashboard) and the WON report grand total didn't tally — off by exactly
  the **uncleared** post-dated counter sales. Cause: the report's **Payment-date** basis dropped uncleared counter
  sales, while the dashboard booked every completed one.
- **Fix.** A completed counter sale is now **recognised (booked at full value) on completion on BOTH report bases** —
  never dropped for an uncleared post-dated check — with its unpaid amount showing in Collected/Balance, exactly like a
  confirmed quotation row that carries an outstanding balance. The report grand total now reconciles with the
  dashboard's "Sales this month".
- Typecheck + lint clean.

## 2026-08-19 · Counter sales now count in the Sales dashboard, Won & WON report
- **Bug (owner-reported).** Completed **Counter Sales** (walk-in cash sales) weren't adding up in the Sales dashboard,
  the Won tile, or the WON sales report. Cause: those aggregations only read `quotation` / `inquiry` — the separate
  `CounterSale` table was never included.
- **Fix (sales reporting, not frozen; owner-approved treatment).** A **completed** counter sale now books its full
  amount, credited to its **salesperson** (else the recorder), dated by **completion**:
  - **Sales dashboard** (`sales-dashboard-body.tsx`): folded into `salesMTD` (total sales this month), the
    per-salesperson map + top-salesperson-of-month, and the **Won** count (so counter sales lift the Won tile and win
    rate, per owner's choice). Quote-activity charts (daily/30-day quoted value, top *quoted* customers) stay
    quotation-only by design.
  - **WON sales report** (`sales-report.ts`): completed counter sales appear as rows (source "Counter Sale", credited
    to the salesperson). "Quotation-date" basis dates them by completion; "Payment-date" basis by clearing (an
    uncleared post-dated sale isn't booked as paid yet — mirrors orders). Row shape unchanged, so the view / xlsx /
    pdf / email exports all render them.
- Typecheck + lint clean.

## 2026-08-19 · Office stock transfer — flashing "next approver" badge on each card
- **Request (owner).** Replace the card's "Requested by …" header with the **name + designation of the next
  approver**, using the same **flashing** badge as the order flow.
- **Change (inventory office-transfer UI, not frozen).** Reused the order flow's `ApproverHighlight` (the blinking
  amber "Awaiting approval · <role> <names>" badge). New `nextOfficeTransferApprover(status, dir, salesNames)` maps the
  office chain to who acts next — REQUESTED→Plant Manager, APPROVED→Warehouse, RELEASED→Logistics,
  DELIVERING→Sales / Purchaser (null once RECEIVED / CANCELLED). The page resolves assigned names via
  `getApproverDirectory()` (+ base-role Sales users) and passes `nextApprover` per transfer; `OfficeTransferRow` shows
  the flashing badge while active, falling back to the plain "Requested by" once done. The requester + time stay
  visible in the timeline pill below, so nothing is lost.
- Typecheck + lint clean.

## 2026-08-19 · Office stock transfer — Purchaser can confirm "Office received"
- **Request (owner).** Authorize the **Purchaser** to press **Office Received** on an office stock transfer (was
  Sales / admin only).
- **Change (inventory office-transfer, not frozen).** `receiveOfficeTransfer` now also accepts the **purchaser**
  workflow role (`isAdmin || SALES || purchaser`), and the order page passes `canReceive = viewerIsSales ||
  viewerIsPurchaser`, so the button shows for the Purchaser. The "awaiting" hint now reads "Sales or Purchaser".
- Typecheck + lint clean.

## 2026-08-19 · Inventory — read-only view for Sales (no unit cost)
- **Request (owner).** Let the **Sales** role see Inventory, but **not the unit price** (supplier cost).
- **Change (permissions/UI, not frozen).** Sales now pass `canView` on the Inventory page and get the **Inventory** nav
  link. Their view is fully **read-only**: no add / import / edit / adjust / transfer / labels / reorder, and the
  **Stock transfers** panel is hidden. `canViewPrices` already returns false for Sales, so **unit cost, stock value
  and the value tile stay hidden**; `showSellPrice` stays true, so Sales see name / SKU / on-hand / available /
  **selling price** / status — the same read-only shape the Plant Manager already gets. Header copy adjusts for Sales.
- Typecheck + lint clean.

## 2026-08-19 · Stock labels — print the supplier barcode alongside the Item Code
- **Request (owner).** Show a **Barcode / SKU pair** on the printed labels.
- **Change (inventory UI, not frozen, display only).** Each stock label already prints Code 128 + QR of the **Item
  Code (SKU)**; when an item has an external **supplier barcode (GTIN)**, the label now also prints a second, labelled
  Code 128 for it — on the `/inventory/labels` sheet and in the per-row Label popover. `LabelItem.barcode` is optional,
  so the Products label page (no external barcode) is unaffected.
- Typecheck + lint clean.

## 2026-08-19 · Inventory — external barcode (GTIN) field on stock items
- **Request (owner).** Add a barcode/GTIN field, separate from the internal SKU, for the future retail/e-commerce
  layer and for scanning a supplier's printed barcode. (The internal Code128/QR labels already encode the SKU.)
- **Change (inventory, not frozen).**
  - Schema: `StockItem.barcode String? @unique` + **migration `0044_stock_barcode`** (additive `ADD COLUMN IF NOT
    EXISTS` + unique index + the standard enable-RLS block).
  - `createStockItem` + the New-item form take an optional **Supplier barcode**; `updateStockItemMeta` and the bulk
    importer (`barcode`/`gtin`/`upc`/`ean` column) can set it. All reject a barcode already used by another item.
  - The inventory **scan box** now resolves a scanned code by **barcode** as well as SKU/id/name — so scanning a
    supplier's GTIN jumps to / receives / issues the item. Export gains a `Barcode` column (round-trips via import).
- **⚠ Deploy note.** This adds a DB column, so migration `0044` MUST be applied to production **before** this code
  deploys (Prisma selects the column on every StockItem query — an unmigrated DB would 500, like the `storeListed`
  incident). Run the migration SQL in Supabase first, then merge. Kept **unmerged** pending that.
- Typecheck + lint clean.

## 2026-08-19 · Inventory — settable Item Code (SKU) + catalogue-code export (enables the matcher)
- **Context.** The stock matcher now keys on the SKU, but SKUs were **auto-generated numbers** with no way to set
  them — so the matcher was inert. This makes the Item Code settable and gives a reference export to drive re-labeling.
- **Editable Item Code (not frozen — inventory).**
  - `createStockItem` / the "New stock item" form take an optional **Item Code / SKU** (blank still auto-generates the
    next serial, so nothing changes for existing flows). `updateStockItemMeta` can also change it. Both normalise to
    UPPERCASE and reject a code already used by another item.
  - `importStockItems` reads an `sku` / `item code` / `code` column: it sets each matched item's code (match by name),
    or uses it on create. The inventory export already emits an `SKU` column, so **export → fill codes → re-import**
    is a clean bulk re-labeling round-trip.
- **Catalogue-code export.** New `GET /api/catalogue/export` streams a CSV of active `CatalogueItem`s
  (`sku,name,family,size,unit,store_listed`) — the worksheet of canonical Item Codes + standard names. A **"Export
  catalogue codes (CSV)"** link on the Products page (management roles only) downloads it; its headers match the
  inventory importer so it can be filled and re-imported directly. Non-sensitive (codes + names only).
- Typecheck + lint clean.

## 2026-08-19 · Stock matching — match a quoted line to stock by Item Code / SKU first
- **Request (owner, approved — touches frozen Phase 3).** Availability was decided purely by **fuzzy name text**, so a
  quoted item whose description differs from the inventory item's name (e.g. "Induction Motor (TECO)" vs "TECO 1HP
  4-Pole Motor") was reported **not available** even when the stock existed. Implements the permanent fix behind the new
  **Item Listing Standard**: match on the shared **Item Code / SKU** first.
- **Change (additive, backward-compatible).**
  - `lib/inventory.ts` `listStockItemsWithAvailability` now also returns `sku`.
  - The order page's stock-items query (`orders/[id]/page.tsx`) selects + carries `sku` through to the panels (parents
    pass the object wholesale, so no other call sites change).
  - `stock-match-panel.tsx` `StockOpt` gains an optional `sku`, and `autoMatchId` gets a **top tier**: if a stock
    item's SKU (canonicalised, length ≥ 4) appears in the line text, that's an exact identity and outranks every fuzzy
    name score (the longest matching SKU wins). Length-gated so a short code can't collide inside an unrelated word.
- **Effect.** When both the quote line and the inventory item carry the same Item Code (the Standard's rule), stock is
  found regardless of wording. When no SKU is present the behaviour is exactly as before — nothing regresses.
- Does not change who acts / step order / gating / stage progression — matching accuracy only. Typecheck + lint clean.
  (Left unmerged for owner review, per the frozen-area rule.)

## 2026-08-19 · Fan selector — disable "Run selection" until the product selection resolves a catalogue
- **Request (owner).** For KDK **Wall Mounted Fan**, pressing "Run selection" with the **Series** still unset returned
  an irrelevant mixed list (CFAB/CIEB/…). Proper behaviour: the button can't be pressed until a Series is chosen.
- **Cause.** A Wall Mounted Fan with no Series makes `selectionTag` resolve to an **empty tag**, so `/api/selection`'s
  `catalogueWhere` returns `{}` and queries **every** catalogue at once.
- **Fix (quotation builder, not frozen).** New `selectionBlockedReason(specs)` — returns a reason (e.g. *"Select a
  series first."*) when `selectionTag` is empty, else null. The "Run selection" button is now **disabled** in that
  state (with the reason as a tooltip + a hint line beneath it), and `runLineSelection` bails early as a programmatic
  backstop. Every product that already resolved a real tag is unaffected. Typecheck + lint clean.

## 2026-08-19 · Deploy — revert `migrate deploy` in the build (it blocked all deploys); fix schema via SQL
- **Root cause (production outage).** The fan-selector hardening surfaced the real error:
  *"The column `CatalogueItem.storeListed` does not exist in the current database."* Phase A (PR #368) added the store
  columns to the Prisma schema + migration `0043`, but the DB migration was **never applied**.
- **First attempt (reverted).** Adding `prisma migrate deploy` to the build command **failed the Vercel build**
  (`… exited with 1`) — the production DB's Prisma migration history doesn't reconcile with `migrate deploy` (tables
  0001–0042 exist but aren't cleanly recorded), so it errored and, via `&&`, **blocked every deploy**. Reverted the
  build command back to `prisma generate && next build` so deploys work again.
- **Actual fix.** Apply migration `0043` directly (it's additive + idempotent) via the Supabase SQL editor / manual
  `prisma migrate deploy` — creates the missing `storeListed` / `storeSlug` / … columns and the selector recovers.
  README updated to flag the manual migration step. (A proper fix for auto-migrations would first baseline the DB's
  migration history; deferred.)

## 2026-08-19 · Fan selector — never crash on an empty response ("Unexpected end of JSON input")
- **Bug (owner-reported).** Running the fan selector on KDK products showed **"Failed to execute 'json' on 'Response':
  Unexpected end of JSON input."** Cause: when `/api/selection` returns a **500 with an empty body** (an uncaught
  throw in the route handler yields no body), the client called `res.json()` **before** checking `res.ok`, so the
  empty-body parse error masked the real HTTP status — the user never saw what actually failed.
- **Fix (server).** Wrapped the catalogue query + `selectFans` in a try/catch that always returns a **JSON** body
  (`{ error }`, 500) and logs the failure server-side. The endpoint can no longer return an empty body.
- **Fix (client).** All three callers (`quotation-builder.tsx`, `tools/selection-tool.tsx`,
  `inquiries/[id]/inquiry-workspace.tsx`) now read the body as **text first**, parse defensively, and check `res.ok`,
  surfacing the real error (or `HTTP <status>`) instead of the opaque JSON-parse message.
- Not a frozen area (quotation/selection, upstream of the order workflow). Typecheck + lint clean.

## 2026-08-19 · Stock transfers — searchable item picker on "Request transfer to Office"
- **Request.** The item picker was a plain `<select>` of all stock options; hard to find an item in a long list.
- **Change (inventory UI, not frozen).** New `ItemPicker` combobox in `stock-transfers.tsx`: a text input that filters
  stock options by **name / location** as you type, with a click-to-select dropdown (shows availability + unit, caps at
  50 results). Replaces the `<select>` in the Request-to-Office form; each row uses its own picker. Value/onChange
  unchanged, so submit logic is untouched.
- Typecheck + lint clean.

## 2026-08-19 · Revert the bought-in / Office requisition changes + order-page stock view (user-error concern)
- **Request (owner).** The concern that started these — "a bought-in motor in stock still asks for a PO" — was a
  **user error**: the motor is genuinely **bought-in**, so raising a PO is correct. Owner asked to "return the settings
  before I raise this concern." Reverted the five follow-on changes (A–E) and returned to the pre-concern state.
- **Reverted:** the order-page read-only stock view (#368's `showStockCheck` on the Phase 4 card only — the rest of
  Phase A unification stays); the full-item-spec requisition remark (#369); the direct-bought-in `hideApproval`/`mrfNo`
  unstick (#370); the `requisitionNeedsPlantApproval` skip-Plant-Manager rework (#371); and the single-stage
  approval + matching badge (#372). `requisitionNeedsPlantApproval` / `needsPlantApproval` are gone; `effectiveStepRole`
  is back to its `isDepartment` flag. Bought-in / Office requisitions behave exactly as they did before the concern.
- Kept: the searchable stock-transfer item picker (independent) and all of Phase A unification. Typecheck + lint clean.

## 2026-08-19 · Unification Phase A2/A3 — Store products admin (manage listing on the catalogue record)
- **Goal.** The mockup's "Products" screen: manage each catalogue item's storefront listing on the same record that
  drives the ERP; derived website price shown read-only; fabricated fans = quote-only.
- **New Admin → Store products** (`/admin/products`): server page loads active catalogue items (+ latest active price
  per variant → representative AeroQuote price → derived website price) and renders `StoreProductsManager` (client).
  Filters (All / Listed / Draft / Quote-only), a per-row **Listed/Draft** quick toggle, and an inline editor for
  **slug, category, description, photos**. Added the tab to the admin nav.
- **Server actions** (`admin/actions.ts`): `saveStoreListing` (validates, ensures a unique slug — a listed item always
  gets one, derived from the model code if blank) and `setStoreListed` (quick toggle). Both admin-gated.
- **Photos**: new admin-only `src/app/api/store-uploads/route.ts` (POST upload under `store/…` via `uploadToStorage`,
  GET signed-URL preview) — mirrors the marketing-uploads pattern. The editor uploads, previews, and removes photos;
  paths are saved into `storePhotos`.
- **A3 folded in**: website price is derived (÷ 0.95) and read-only; `isQuoteOnly()` marks fabricated fans with a
  Quote-only badge and no list toggle / price.
- Typecheck + lint clean. (No DB in sandbox — the 0043 migration + these screens exercise on deploy.)

## 2026-08-19 · Unification Phase A1 — store fields on the catalogue item (foundation)
- **Goal.** Start store ⇄ ERP unification: one catalogue record drives both the ERP/AeroQuote and the storefront.
- **Schema + migration `0043_catalogue_store_fields`.** Additive, optional columns on `CatalogueItem`: `storeListed`
  (default false — off the store until set), `storeSlug` (unique, nullable), `storeCategory`, `storeDescription`,
  `storePhotos` (JSONB `[]`). Website price stays DERIVED (round(AeroQuote / 0.95)), never stored. RLS block kept per
  convention.
- **New `src/lib/store-product.ts`** — `storeFieldsOf()` reader, `deriveStoreSlug()`, `storeCategoryLabel()`,
  `coerceStorePhotos()`, and `isQuoteOnly()` (fabricated fans = quote-only, mirroring the price-list exclusion set).
- Nothing wired to UI yet (that's A2, the Products admin). `prisma generate` + typecheck + lint clean. Migration
  applies on deploy (no DB in this sandbox).

## 2026-08-19 · Email — split multi-address recipient fields (fix Resend 422)
- **Bug.** A client record can hold several emails in one field (e.g. "a@x.com ; b@y.com ; c@z.com"). The mailer passed
  that whole string as one recipient, so Resend rejected it: `422 validation_error — Invalid to field`. That client's
  email (marketing/follow-up/etc.) silently failed to send.
- **Fix (central, non-frozen).** New `splitRecipients()` in `src/lib/email/resend.ts` splits `to` on `; , \n`, trims,
  and keeps address-looking tokens; `sendEmail` now sends the resulting **array** (throws a clear error if none are
  valid, instead of a cryptic 422). Fixes every sender at once — marketing, follow-ups, thank-you, RFQ.
- A single or "Name <email>" address passes through unchanged; a record with 3 addresses now emails all three.
- Typecheck + lint clean; verified the exact failing input now yields a valid 3-address array.

## 2026-08-19 · Job Orders — make "More Details" an editable per-row field (Duct, Accessories, Motor)
- **Request (owner-approved, frozen Phase 2 area).** The "More Details" column (added blank earlier) is now an
  **editable field the JO creator types per row**, saved with the JO and printed into that column.
- **Data model** — added `moreDetails: string` to `DuctSegment`, `MotorControllerLine`, `AccessoryLine` (+ their
  `EMPTY_*` blanks and coercion, so old JOs load with an empty value). Accessories keeps its existing per-line `note`
  (feeds the remarks box); `moreDetails` is distinct and feeds the column.
- **Editors** — a "More details" text input per row in `duct-job-order-panel.tsx`,
  `motor-controller-job-order-panel.tsx`, `accessories-job-order-panel.tsx`.
- **Save actions** — `ductSegmentSchema` / `accLineSchema` / `mcLineSchema` gain `moreDetails`, carried through each
  save mapping. `job-order-autogen.ts` sets it to "" on auto-generated motor/accessory lines.
- **Print** — the three xlsx exporters now write `moreDetails` into the More Details cell (col 8 duct, col 7 acc/motor)
  instead of a blank.
- Typecheck + lint clean; smoke test confirmed a typed value lands in the correct printed column for all three.

## 2026-08-19 · Job Orders — add a blank "More Details" column (Duct, Accessories, Motor Controller)
- **Request (owner-approved, frozen Phase 2 area).** Add a right-most **"More Details"** column to the printed job
  orders — a blank column the engineer fills in by hand — sized the same as each sheet's main dimensions/description
  column.
- `src/lib/excel/duct-job-order-xlsx.ts` — new column H (width 32, = the dimensions column); `LAST` G→H, header +
  blank cells, header/signature/date merges widened to the new edge.
- `src/lib/excel/accessories-job-order-xlsx.ts` — new column G (width 34, = Dimensions); `LAST` F→G, date value merged
  to the edge.
- `src/lib/excel/motor-controller-job-order-xlsx.ts` — new column G (width 34, = the method column); `LAST` F→G, date
  value merged to the edge.
- The new column is left-aligned + wrapping and blank on every row (no data source — a write-in field).
- Typecheck + lint clean; smoke-built all three workbooks (incl. a reducer row) with no ExcelJS merge errors.

## 2026-08-19 · Duct Job Order — label sizes in the quotation's real unit (was hardcoded "mm")
- **Bug.** The Duct JO printed every segment size as **"mm"** (`formatSegmentDimensions` hardcoded the unit), but the
  numbers are carried straight from the quotation, which enters duct sizes in **inches**. So a 14-inch duct printed as
  "14 x 14 x 44 mm" — right number, wrong unit — mismatching the quotation's "14 in x 14 in".
- **Fix (owner-approved this conversation — frozen Phase 2 area).** Carry the quotation's size unit onto the job order
  instead of hardcoding one:
  - `src/lib/duct-job-order.ts` — added `unit` to `DuctSegment` (+ `EMPTY_DUCT_SEGMENT`, coercion falls back to
    "inches" so historical inch JOs read correctly). New `ductUnitLabel()` ("inches"→"in", mm, cm); `formatSegmentDimensions`
    now uses it. This flows to both the on-screen preview and the **xlsx export** (both call the same helper).
  - `src/lib/job-order-autogen.ts` — both duct-segment builders set `unit: str(s.sizeUnit) || "inches"`.
  - `src/app/(app)/orders/actions.ts` — `ductSegmentSchema` gains `unit` (default "inches") and the save carries it.
  - `duct-job-order-panel.tsx` — the "Length (mm)" edit labels now show the segment's actual unit.
- No numbers changed — only the unit label; inch quotes now print "in", mm/cm quotes print their own unit.
- Typecheck + lint clean.

## 2026-08-19 · Follow-up "Max emails per run" — allow no limit (0 = unlimited)
- **Goal.** The 100 email/run throttle was a genuine hard ceiling; the owner wants to be able to remove it and send
  every due client in one run.
- **`src/lib/follow-up-settings.ts`** — dropped the `Math.min(..., 100)` clamp on `maxPerRun`; now **0 = no limit** and
  any positive value throttles (invalid falls back to the safe default 100, not unlimited). Split the constants:
  `FOLLOW_UP_DEFAULT_PER_RUN = 100` (email default) vs `FOLLOW_UP_MAX_PER_RUN = 100` (**SMS** ceiling, kept — Semaphore
  bills per text, so unlimited SMS was deliberately NOT enabled).
- **`src/lib/follow-up-runner.ts`** — `sendCap` treats `maxPerRun <= 0` as `POSITIVE_INFINITY` (send all due).
- **UI** — email input min changed `1 → 0`, removed `max={100}`; helper text documents `0 = no limit` with a
  deliverability/Resend-quota caution. The "Follow-ups due" live banner now shows "no per-run limit" when set to 0.
  SMS "max texts per run" stays capped at 100.
- Typecheck + lint clean. (Follow-up/email is not a frozen area — frozen = Order Phases 1–5 only.)

## 2026-08-17 · Public Fan Selector API (for the online store's HVAC Tools page)
- **Goal.** The store's HVAC Tools page needs a real "Fan Selector" that sizes an AeroVent fan/blower for a visitor's
  duty — **performance shown, prices NOT** (the standing rule).
- **New route `src/app/api/public/fan-select/route.ts`** — an unauthenticated, CORS-open (`*`) POST endpoint that runs
  the **same selection engine** the staff quotation builder uses (`selectFans` in `src/lib/selection`). It is
  performance-only by construction: `SelectionResult` carries **no price field** (prices live in a separate price map
  applied only inside the app), and `toPublicResult()` is a second guard that whitelists exactly the performance
  fields exposed (model, size, rpm, motor HP/kW/pole, blade angle, delivered airflow, static pressure, BHP/kW,
  efficiency, outlet velocity, confidence, warnings) — never the internal catalogue id or any cost.
  - Takes `{ airflow, airflowUnit(cfm|m3hr), staticPressure, pressureUnit(inwg|pa), tag? }`; units resolved via
    `lib/requirement.toDutyPoint` (same as the staff route).
  - Only the curated families in `PUBLIC_FAMILIES` are reachable (CEB/CFAB/CIEB/DIDW, EWF/FAWF/PRV belt+direct,
    TAF/VAF). An unknown tag is rejected; blank tag sweeps the centrifugal flagships. Propeller/roof families default
    to 0.5" w.g. when no SP is given (matches the staff route). Direct-only families fix the drive server-side.
  - Returns the recommended pick centred in a ±3-size window (same UX as the internal selector). `GET` returns the
    family + unit lists for discovery. `OPTIONS` handles the CORS preflight.
- **`middleware.ts`:** added `/api/public/` to `PUBLIC_PATHS` so the store (no login cookies, cross-origin) can reach
  it. Scope is deliberately broad-but-safe: read-only public data APIs only.
- **Store embed:** `hvac-tools-embed.html` gains a **Fan Selector** tab (now the flagship first tab) that POSTs to the
  API and renders the ranked selections with a RECOMMENDED badge + confidence, and a "Request a Quotation" CTA. No
  price is ever shown.
- Typecheck + lint clean. (Selection engine is **not** a frozen area — only Order Phases 1–5 are.)

## 2026-08-17 · Marketing images — the actual root cause: auth middleware (make route public)
- **The real reason images never showed.** DevTools Network revealed every `<img>` request to
  `/api/marketing-image/…` was being **302'd to `/login?next=…`** and failing (`ERR_BLOCKED`). The route was **not in
  `middleware.ts`'s `PUBLIC_PATHS` allowlist**, so the auth middleware gated it. A logged-in browser opening the URL
  directly passed (cookies present) — which is why direct opens always worked — but an embedded `<img>` (the
  `about:srcdoc` preview iframe, and recipients' mail-client image proxies) sends **no login cookies**, so it was
  redirected to the login page. The request never reached the route; none of the URL/streaming changes could matter.
- **Fix:** add `/api/marketing-image` to `PUBLIC_PATHS` (same as `/api/marketing-track`, `/unsubscribe`, `/rfq`). Safe
  — the route is already HMAC-token-checked and scoped to `marketing/` only.
- The three prior changes remain correct and necessary (on-domain URL, path form to dodge `&amp;`, streaming bytes to
  dodge the cross-origin redirect); this allowlist entry is what finally lets mail clients reach it.
- Typecheck + lint clean.

## 2026-08-17 · Marketing images — stream bytes instead of redirecting
- **Follow-up.** With the path-URL fix, opening an image URL directly worked (302 → signed Supabase URL → image),
  but the image still rendered **broken when embedded** — in the in-app live preview *and* mail clients. Cause: an
  embedded `<img>` (mail-client image proxy / sandboxed preview iframe) doesn't reliably follow a **cross-origin 302**
  redirect, even though direct navigation does. (No CSP involved — confirmed none in the app.)
- **Fix:** the proxy route now **streams the image bytes back directly** (a same-origin `200` with the image body +
  `Content-Type` + long `Cache-Control`) instead of 302-redirecting to Supabase. New `downloadBytes()` in
  `storage.ts`; the route downloads via the service client and returns the bytes. The raw signed URL never leaves the
  server. Token scheme / path-URL shape unchanged.
- Typecheck + lint clean; `next build` compiles (pre-existing `/reset-password` prerender error only).

## 2026-08-17 · Marketing images — fix broken images (query `&` → path URL)
- **Follow-up to the entry below.** The first version put the token in a query string
  (`/api/marketing-image?p=<path>&t=<token>`). In the email HTML the `&` is (correctly) escaped to `&amp;`, but
  mail clients then parse the second param as **`amp;t`** — so `t` arrives empty, the token check fails, and every
  image 404s ("Not found"). Confirmed live: the same URL with a literal `&` loaded the image fine.
- **Fix:** the token + path now live in the URL **path** — `…/api/marketing-image/<token>/<storage-path>` — so there's
  no `&` to escape. Route moved to `src/app/api/marketing-image/[token]/[...path]/route.ts`; `marketingImageUrl()`
  builds the path form. Token scheme / redirect-to-signed-URL behaviour unchanged.
- Typecheck + lint clean; `next build` compiles (pre-existing `/reset-password` prerender error only).

## 2026-08-17 · Marketing emails — serve images from our sending domain (deliverability)
- **Owner report:** Resend's "Needs attention" insight flagged **"Host images on the sending domain"** — campaign
  emails embedded raw Supabase Storage URLs (`…supabase.co/storage/v1/object/sign/…`), which Gmail treats as a mild
  spam signal since they don't match the sending domain (`aeroventfbm.shop`).
- **Change:** campaign image `<img src>`s now point at our own domain instead of `supabase.co`.
  - New `src/lib/marketing-image-link.ts` — `marketingImageUrl(path)` builds `{appUrl}/api/marketing-image?p=<path>&t=<token>`,
    where `t` is an HMAC of the storage path (same scheme as the RFQ / unsubscribe links; permanent, so links keep
    working for emails opened weeks later).
  - New public route `src/app/api/marketing-image/route.ts` — verifies the token (only the `marketing/` scope is
    reachable, token unforgeable) and **302-redirects to a freshly-signed, short-lived (1 h) Supabase URL**. Gmail's
    image proxy follows the redirect, so images still load — but from our domain — and the raw signed URL never
    appears in the email HTML.
  - `resolveCampaignImageUrls()` (`marketing-runner.ts`) now emits `marketingImageUrl(p)` instead of
    `longLivedImageUrl(p)` (the ~3-yr Supabase signed URL). Now synchronous; the three call sites drop their `await`.
- Since the app runs on `quote.aeroventfbm.shop` — a **subdomain** of the `aeroventfbm.shop` sending domain — this
  fully satisfies Resend's "sending domain or a subdomain" rule. No env changes needed. (Only the rich campaign
  builder embeds Storage images; the plain follow-up emails are unaffected.)
- Typecheck + lint clean; `next build` compiles (only the pre-existing `/reset-password` prerender error, from the
  build sandbox lacking Supabase env, remains — unrelated).

## 2026-08-14 · Website price list export (for the online store)
- **Owner request:** get Name + price of all products **except fabricated Fans & Blowers** from AeroQuote, with a
  website price = AeroQuote price ÷ 0.95 (rounded to nearest ₱1) to cover the 5% online processing fee.
- **Change:** new `src/lib/website-price-list.ts` — queries active catalogue items with `family NOT IN`
  {AXIAL, CENTRIFUGAL, PROPELLER, TUBULAR_INLINE, CABINET} (the fabricated fan/blower families), takes the latest
  active price per variant, and computes `websiteSellingPrice = round(basePrice / 0.95)`. Admin CSV route
  `GET /api/admin/website-price-list` (columns: Category, Model Code, Name, Variant, UoM, AeroQuote Selling Price,
  Website Selling Price) + a **Download website price list (CSV)** button on Admin → Import.
- (Data lives in the live Supabase DB, unreachable from the build sandbox — so this is delivered as an in-app
  export the owner runs against real data.) Typecheck + lint clean; `next build` compiles.

## 2026-08-14 · Marketing builder — remove "personalized for …" label
- **Owner request:** remove the "personalized for <company>" text next to the Live preview header.
- **Change (`campaign-builder.tsx`):** dropped that `<span>` from the preview header. UI-only; typecheck + lint clean.

## 2026-08-14 · Assigned RFQ → salesperson notification + RFQ files become inquiry docs
- **Owner request:** when an RFQ is assigned to a salesperson, they should get a notification in the Inquiries tab,
  and the RFQ file(s) should be viewable / printable / downloadable.
- **Files onto the inquiry (`createInquiryFromInbound`):** web-form attachments now carry a Storage `path`
  (`InboundAttachment.path`, set by `/api/rfq`). On conversion each is **copied** into the inquiry's own storage
  (`inquiries/<id>/…`, owner-scoped access) and recorded under the **RFQ / BOQ** document slot — so they render in
  the existing inquiry doc viewer with **eye-view / download** (and print via the opened file). External email-only
  links stay as note links. (Older queue items without a `path` fall back to note links.)
- **Notification (`src/lib/inquiry-notifications.ts`, AppSetting-backed, no migration):** assigning to someone
  other than the converter drops a per-user note. Surfaces as: a **blinking count** on the **Inquiries** nav tab
  (`navCounts["/inquiries"]`) and an **amber banner** on the Inquiries list ("N new RFQs assigned to you — client ·
  assigned by X · Open →"). Opening the inquiry **clears** that user's note.
- Typecheck + lint clean; `next build` compiles.

## 2026-08-14 · Inbound RFQs — fix misleading "not wired up / stays empty" banner
- **Owner report:** the amber banner said the queue "stays empty" until the Resend webhook is set — misleading,
  since the `/rfq` web form already feeds the queue (RFQs were arriving; several handled).
- **Change (`review-queue.tsx`):** reworded to an informational (sky) note — the website **Request a Quotation**
  form (`/rfq`) already feeds this queue; `INBOUND_WEBHOOK_SECRET` + the Resend inbound webhook are only needed to
  **also** capture RFQs sent as email replies. Copy-only. Typecheck + lint clean.

## 2026-08-14 · Inbound RFQs — assign the converted inquiry to a salesperson
- **Owner request:** add an option to assign an inbound RFQ to anyone in sales.
- **Change:** each pending inbound-RFQ card now has an **"Assign to"** dropdown (default "Me (whoever converts)",
  plus every salesperson from `getSalespeople()` — all SALES-role users + sales-flagged engineers). On **Create
  inquiry** the chosen salesperson becomes the inquiry's owner (`createdById`), so it lands in their pipeline and
  credits them in the sales reports; with no pick it stays owned by the converter (unchanged behaviour).
- **Server (`createInquiryFromInbound`):** takes an optional `assigneeId`, validated against the salesperson list
  (rejects anything else), sets `createdById` accordingly, and records `assignedToName` on the queue item; the
  Handled view now shows "assigned to <name> · by <converter>". `getSalespeople` wired into the page.
- Typecheck + lint clean; `next build` compiles.

## 2026-08-14 · Unsubscribe page — fix literal "You&rsquo;ve" heading
- **Owner report:** the confirmation heading showed the raw entity `You&rsquo;ve been unsubscribed`.
- **Cause:** the `shell()` **title** is a plain JS string, which React renders as text without decoding HTML
  entities (unlike the `<p>` JSX children, where `&rsquo;` decodes) — so the entity printed literally.
- **Fix (`unsubscribe/page.tsx`):** used the actual `’` character in the title string. Typecheck + lint clean.

## 2026-08-14 · RFQ ack email — plain-text emails (clear Resend link-domain insight)
- **Owner note:** Resend's "Needs attention" insight flagged the body `mailto:` links (@aeroventfbm.com) as not
  matching the sending domain (@aeroventfbm.shop) — a spam-filter heuristic (email still delivered fine).
- **Change (`api/rfq/route.ts`):** dropped the `mailto:` anchors on Info/Technical + Sales in the ack email; the
  addresses now render as plain text (still visible/copyable, and most clients auto-linkify). Reply-To (a header,
  not a body link) is unchanged. Clears the only body-link mismatch. Typecheck + lint clean.

## 2026-08-14 · RFQ ack email — full contact block
- **Owner request:** include the complete contact details in the acknowledgement email.
- **Change (`api/rfq/route.ts`):** the "We've received your request" email footer now lists all lines —
  Landline (02) 85619413; Smart 0928-948-0600 / 0999-664-9997; Globe 0927-325-8887 / 0954-429-8999; Info/Technical
  info@aeroventfbm.com; Sales sales@aeroventfbm.com (emails are mailto links) — in both the HTML and plain-text
  bodies. Matches the `/rfq` page footer. Typecheck + lint clean.

## 2026-08-14 · RFQ — "Submit Request" + email & SMS acknowledgement to the client
- **Owner request:** rename the button to **"Submit Request"**, and on submit notify the client (email **and** SMS)
  that we received their inquiry.
- **Button** (`rfq-form.tsx`): "Submit request" → "Submit Request".
- **Acknowledgement (`api/rfq/route.ts`):** after the RFQ is safely queued, best-effort send:
  - **Email** via Resend (from the configured follow-up sender, reply-to sales@aeroventfbm.com) — "We've received
    your request" with a short branded body + contact details.
  - **SMS** via Semaphore — only when the phone normalizes to a PH mobile (`normalizePhMobile`): a one-line
    acknowledgement.
  Both are wrapped in try/catch and only run when their channel is configured (`emailConfigured` / `smsConfigured`),
  so a send failure (or missing key) never fails the submission. Typecheck + lint clean; `next build` compiles.

## 2026-08-14 · RFQ form — fix multi-file add (only one file stuck)
- **Owner report:** on `/rfq`, only a single file could be attached — adding more didn't work.
- **Root cause (`rfq-form.tsx`):** `addFiles` read the live `FileList` **inside** the `setPicked` updater, but the
  input was reset (`value = ""`) right after queuing the update — clearing that same `FileList` before the deferred
  updater ran, so subsequent picks added nothing. Side-effects (`createObjectURL`, id counter) also lived inside the
  updater (double-invoked under StrictMode).
- **Fix:** snapshot `Array.from(list)` up front, reset the input, then compute the additions (dedupe vs the current
  files + within the batch, enforce the 10-file / 15 MB / 40 MB caps) **outside** the updater, and commit with a pure
  `setPicked((prev) => [...prev, ...additions])`. Multi-select in one dialog and adding across several picks both
  work now. Typecheck + lint clean; `next build` compiles.

## 2026-08-14 · Inbound RFQs — blinking count badge on the nav + RFQ page contact details
- **Owner request:** show a number + blinking highlight on the **Inbound RFQs** sidebar item when RFQs are waiting,
  and put the real contact numbers / emails on the `/rfq` page footer.
- **Nav badge:** added a `navCounts` prop to `AppNav` + `MobileNav`; the app layout counts **pending** inbound-RFQ
  queue items (for ADMIN / SALES / ENGINEER — who see the tab) and passes `{"/inbound-rfq": n}`. When n > 0 the item
  shows a **blinking red pill with the number** (`animate-approver-blink`, "99+" cap); it takes priority over the
  existing amber activity dot. Zero → no badge.
- **RFQ footer (`/rfq`):** replaced the single email/landline line with the full block — Landline (02) 85619413;
  Smart 0928-948-0600 / 0999-664-9997; Globe 0927-325-8887 / 0954-429-8999; Info/Technical info@aeroventfbm.com;
  Sales sales@aeroventfbm.com (emails are mailto links). Typecheck + lint clean; `next build` compiles.

## 2026-08-14 · RFQ form — accumulate multiple files with per-file preview + remove
- **Owner request:** on the public /rfq form, let the client add multiple files and preview each ("eye view").
- **Problem:** the native file input **replaces** its selection each pick, so a client couldn't build up several
  files, and there was no way to view or drop an individual one.
- **Change (`rfq-form.tsx`):** files are now held in React state. A **"Choose files" / "Add more files"** button
  appends across picks (dedupes by name+size, resets the input so the same file can be re-added after removal). Each
  file shows a row with an **image thumbnail** (or a file icon), name + size, an **eye button** that opens a preview
  in a new tab (object URL), and an **✕ remove**. Client-side limits mirror the server (10 files, 15 MB each, 40 MB
  total) with friendly inline errors, and a running "N files · X MB total" line. On submit the files are appended to
  the FormData from state (not the input). Object URLs are revoked on remove/unmount. Typecheck + lint clean;
  `next build` compiles.

## 2026-08-14 · Public RFQ intake page — marketing CTA → client uploads their RFQ
- **Owner request:** make the email-marketing CTA point to a page where the client can upload their RFQ. (The
  Inquiries tab is behind login — external clients can't reach it — so this needed a public page.)
- **New public page `/rfq`** (`src/app/rfq/page.tsx` + `rfq-form.tsx`): a branded, no-login "Request a Quotation"
  form — company, contact, email, phone, message, and multi-file upload (PDF / images / Excel / Word / CAD / ZIP).
- **New public API `POST /api/rfq`** (`src/app/api/rfq/route.ts`): validates + stores files in the private bucket
  (`rfq-uploads/…`) and drops a **pending item into the existing Inbound RFQ queue** (`addInboundItem`) — the same
  place emailed RFQs land, so Sales reviews it and clicks the existing **"Turn into an inquiry"**. No auto-inquiry.
  Guards: honeypot field, per-IP rate limit (5 / 10 min), file type + 15 MB/file + 40 MB/submission + 10-file caps.
- **Attachments** served staff-only via `GET /api/rfq-uploads/view` (auth-checked, `rfq-uploads/` paths only).
- **Middleware:** whitelisted `/rfq` + `/api/rfq`; tightened the public-path matcher to a path-segment boundary so
  `/api/rfq` does **not** also expose the staff-only `/api/rfq-uploads/view`.
- **Per-client prefill (`src/lib/rfq-link.ts`):** each recipient's CTA carries `?c=&t=` (HMAC token, same scheme as
  unsubscribe) — applied **only** when the CTA points at `/rfq` (`appendRfqPrefill`, wired into `buildCampaignEmail`
  HTML + text and the runner's live/preview/A-B/scheduled sends), so the form pre-fills their details and attributes
  the RFQ to their client record. Token/id are never appended to any other CTA URL.
- **Default CTA** for new campaigns now points at `{appUrl}/rfq` (was the website). Typecheck + lint clean;
  `next build` compiles. NOTE: set the existing campaign's CTA link to `https://<app-domain>/rfq`, and ensure
  `NEXT_PUBLIC_APP_URL` is the real domain so tokens/links resolve.

## 2026-08-14 · Duplicate clients — export a report (Excel/CSV) before deleting
- **Owner request:** after importing 1,000+ clients, check for duplicate emails and **report to an Excel file
  first, before deleting**.
- **Change:** the Admin → Duplicate clients page already groups by normalized email (and company/person/phone);
  added a **Download Excel report** + **Download CSV** button (`duplicates-export.tsx`) that exports the
  currently-listed duplicate groups. Columns: Group #, the shared value (e.g. the email), Company, Contact name,
  Email, Phone, Inquiries, Salesperson(s), Client ID — one row per client record, blank line between groups, bold
  header + auto-filter. **Read-only** — nothing is deleted/merged; it's the review step before using the existing
  per-record Delete / Merge. Excel lazy-loads `exceljs`; client-side Blob download. Typecheck + lint clean;
  `next build` compiles.

## 2026-08-14 · Bulk import — download a ready-to-fill template (Excel or CSV)
- **Owner request:** on the Admin → Import page, add a way to download a template file to fill in.
- **Change (`admin/import/page.tsx`):** added **Download Excel template** and **Download CSV template** buttons next
  to "Load sample into editor". Each builds a header-row + one-example-row file for the currently-selected data type
  (Catalogue / Pricelist / Rating points / Clients), so e.g. the Clients template ships the exact
  `company, contactName, email, phone, address, notes` headers. CSV downloads the spec sample verbatim; Excel
  lazy-loads `exceljs` (same lib the reader uses), parses the sample with a small RFC-4180 CSV parser, bolds the
  header row and sizes the columns. Client-side Blob download; no server route. Typecheck + lint clean; `next build`
  compiles.

## 2026-08-14 · Purchasing — split (multi-supplier) kept the child's approval (frozen Phase 4)
- **Owner report (frozen Phase 4):** splitting an approved requisition across two suppliers sent one PO to
  Accounting correctly, but the **other split-off list dropped back to Pending** — re-demanding the Payment
  Approver's purchase approval even though the requisition was already approved.
- **Root cause (`splitPurchaseRequest`):** the new child request was created with `status: APPROVED` but **none of
  the approval stamps** — no `chainLog` (which carries `approve_po`) and no `decidedBy…`. For a material/MRF
  requisition, `statusBucket` treats `APPROVED` **without** `approve_po` as **"pending"** (`purchasing.ts:63`), so
  the child fell back into the Pending bucket while its sibling (which kept the PO + `approve_po`) proceeded.
- **Fix:** the split now carries the parent's approval onto the child — `decidedById/decidedByName/decidedAt/
  decisionNote` and the `chainLog` (with `approve_po`). Splitting is only ever allowed once the purchase is
  approved (the guard blocks it while pending), so this stamp always exists on the parent; the child now stays at
  **"Approved — awaiting its own PO"**, the Purchaser prepares the second supplier's PO, and it flows to Accounting
  like the first. Typecheck + lint clean; `next build` compiles & type-validates.

## 2026-08-13 · Receipt reader — VIS Industrial + Trade One sales invoices
- **Owner lessons (2 sales invoices):** VIS Industrial Corp. (No. 119839 → 20,320.00) and Trade One Incorporated
  (No. 000964 → 116,178.00). Both confirm the standing rule — the **VAT-inclusive gross** ("Total Sales (VAT
  Inclusive)" / "Total Amount Due") is the reconciliation **Actual**.
- **Change (`api/ai/read-receipt` + `read-cash-receipt`):** added both suppliers to the booklet list; added worked
  serials **119839** and leading-zero **000964**; and added them to the "no/blank withholding line → Total Amount
  Due = gross" examples — Trade One explicitly shows "Less: Withholding Tax **0.00**" so its Total Amount Due
  116,178.00 is the gross. Prompt-only; typecheck + lint clean.

## 2026-08-13 · Receipt reader — book the printed invoice date, not the payment due date
- **Owner correction:** for Rite Products (and any PDC / post-dated-check invoice), use the **printed invoice
  "Date" 05/28/2026**, NOT the "Payment Due Date" 06/12/2026. Reverses the PDC exception added earlier today.
- **Change (`api/ai/read-receipt` + `read-cash-receipt`):** replaced the "PDC → use Payment Due Date" exception
  with an explicit rule to **always use the printed invoice date**, never a "Payment Due Date" / "Payment
  Term"/"PDC" date or "Delivery Date" (worked Rite example: Date 05/28/2026 with Payment Due Date 06/12/2026 → use
  05/28/2026). Prompt-only; typecheck + lint clean.

## 2026-08-13 · Receipt reader — 5 more suppliers, alphanumeric serial, handwritten PAID/EWT trap
- **Owner lessons (5 sales invoices):** Topphand Enterprises (No. 14037 → 48,000.00), Tozen Philippines
  (SI000003966 → Amount Due 11,212.00), Rite Products (37966 → 8,078.02), Metal Exponents (100580 → 68,845.00),
  Taian (Subic) Electric (012047 → 35,620.00). All confirm the standing rule: the **VAT-inclusive gross** ("Total
  Sales (VAT Inclusive)" / "Total Amount Due" / "Amount Due") goes into the reconciliation **Actual** column.
- **New — alphanumeric invoice serials:** Tozen's SAP serial is **"SI000003966"** (2 letters + 9 digits). Broadened
  the invoice-number rule from "4–8 digits" to a **4–9-char serial that may carry a letter prefix**, keeping every
  leading zero AND any letters; added Tozen serial-reading to the SAP/"SUPPLIER SALES INVOICE" section (it read the
  amount but never the No.) and dropped the "digits only" schema note. New worked serials: 14037, 37966, 100580, 012047.
- **New trap (c) — handwritten "PAID – CASH – ₱… / EWT ₱…":** Metal Exponents stamps the net-of-withholding CASH
  (68,230.00 = 68,845.00 − 614.69 EWT) by hand; the reader must still use the **printed VAT-inclusive Total Amount
  Due 68,845.00**, not the handwritten paid figure. (A "Less 2% COD Discount" already baked into 68,845.00 stays.)
- **Reinforced the withholding trap** with Rite Products (8,078.02 not 8,005.89 after "Less: Withholding Tax 72.13"),
  and the "no/blank withholding line → Total Amount Due = gross" case with Topphand (48,000.00) and Taian (35,620.00).
- **Tozen date:** use the invoice **"Date" (07/17/2026), not the Delivery Date** (already in the SAP section; added
  the worked value). **PDC exception:** for a post-dated-check invoice with a "Payment Due Date" (e.g. Rite "PDC 15
  DAYS / 06/12/2026"), book the due date as the receipt date.
- Both readers (`api/ai/read-receipt` + `read-cash-receipt`) updated in parallel. Prompt-only; typecheck + lint clean.

## 2026-08-13 · Dashboard — "Sales this month" now reconciles with the WON sales report
- **Owner report ("this are not tally"):** the "Sales this month" KPI (₱2,785,603.32) didn't match the WON
  sales report's GRAND TOTAL Value (₱2,626,932.12) — a ₱158,671.20 gap.
- **Root cause:** both use the same value basis (`payableTotal`) and the same confirmed-sale filter, but different
  *dates*. The dashboard booked each sale on `saleDate` (soldAt-first), while the P&L and the WON report book on
  `saleRecognitionDate` (PO date for Terms clients, else first payment date). A sale marked sold in one month but
  paid / PO-dated in another landed in different months on each screen. The dashboard's 6-month `createdAt` query
  window also dropped this-month sales sitting on older quotes.
- **Fix (`dashboard/sales-dashboard-body.tsx`):** the sales loop now dates each confirmed sale by
  `saleRecognitionDate` (new `saleBookDate` helper delegating to `@/lib/department-pnl`), the exact basis the WON
  report and P&L use. Widened the `quotation.findMany` scan from "last 6 months" to **all quotations** (matching
  the report, which iterates every quotation) so a sale recognised this month on an older quote still counts; the
  windowed charts (14-day bars, 30-day line/customers, 6-month trend) already self-limit by date so they're
  unaffected. Removed the now-unused `since6mo`.
- **Note:** `buildSalesReport` doesn't apply the test-mode cutoff while the dashboard does, so the two reconcile
  when test mode is off (no cutoff). Typecheck + lint clean; `next build` compiles & type-validates.

## 2026-08-13 · Purchasing — replenishments follow the full PO workflow
- **Owner report (frozen Phase 4):** a replenishment (stock top-up) skipped the PO — it jumped from Approved
  straight to "Voucher & Check Prepared". Once approved, the Purchaser should make a PO and it should follow the
  same chain as every other request.
- **Server** (`advancePurchaseRequest`): dropped the `pr.kind !== "replenishment"` exemption from the voucher
  PO-gate, so the voucher now waits for a PO for replenishments too (like every kind).
- **Rendering:** replenishments now render through the **same `PurchasingChain`** as department requisitions —
  giving them the Create-PO button, PO panel, voucher/cash chain, reconciliation, and receive. `page.tsx` builds
  `replenRows` via `buildPurchaseChainRow` (was a minimal row) and a parallel `replenScan` list. The dedicated
  **"Scan to receive"** quick box is kept (owner asked): `replenishment-list.tsx` now exports a small
  `ReplenishmentScanBar` rendered above the chain; the old `ReplenishmentList`/`PRCard` is gone.
- **Label** (`purchasing-chain.tsx`): removed the `kind !== "replenishment"` exclusion from `requisitionAwaitingPO`
  so an approved-but-PO-less replenishment reads "Approved — awaiting Purchase Order".
- `savePurchaseOrder` / `canPreparePO` already work for non-dept requests, so the Purchaser can create the PO at
  APPROVED. Typecheck + lint clean; `next build` compiles & type-validates.

## 2026-08-13 · Receipt reader — more suppliers, Collection Receipts, 7-digit No., EWT rule confirmed
- **Owner lessons (5 receipts):** Alloymaster, Ideal Controls (7-digit No. 0001877), International Spring, JSL
  Electric (all sales invoices → VAT-inclusive gross into Actual), and DJC-Serv (a **Collection Receipt**).
- **EWT contradiction resolved:** TKL/DJC said use the gross (before withholding); JSL cited the after-withholding
  total. Owner confirmed **always the VAT-inclusive gross (before EWT)** — the prompt already did this; added JSL
  (16,295 not 16,149.51) as a second worked example next to TKL.
- **Prompt updates (`api/ai/read-receipt` + `read-cash-receipt`):** cover "CHARGE SALES INVOICE"; added the new
  supplier examples; broadened the invoice No. to **4–8 digits, keep leading zeros** (e.g. 0001877); added the
  "4-17-26" date format; and added a **COLLECTION / ACKNOWLEDGEMENT RECEIPT** section (DJC-Serv): read the red
  serial + date, and gross the "TOTAL PAYMENT" (net of 1% EWT) back up — receiptTotal = TOTAL PAYMENT × 1.12 ÷
  1.11 (× 1.12 ÷ 1.10 for 2% services), worked example 23,785.71 → 24,000.00, with a verify warning.
- Prompt-only; typecheck + lint clean.

## 2026-08-13 · Receipt reader — VAT-inclusive gross (withholding-tax trap) + cash reader
- **Owner lesson (TKL Steel invoice):** the Actual should be **"Total Sales (VAT Inclusive)" = 12,840.00**, NOT
  the final "Total Amount Due" 12,725.36 — that has "Less: Withholding Tax 11.64" subtracted, and EWT is a
  creditable tax remitted to BIR (2307), not a cost reduction. Also: read invoice No. 954314 and date 12-Aug-26.
- **Amount rule reworked (`api/ai/read-receipt`):** the booklet-invoice amount now anchors on the **VAT-inclusive
  gross** ("Total Sales (VAT Inclusive)" = VATable + VAT = Σ body AMOUNT column). Two explicit traps: (a) don't
  use the mid "Amount Net of VAT" (VAT-exclusive); (b) don't use a "Total Amount Due" with "Less: Withholding
  Tax" subtracted — use the VAT-inclusive gross (worked TKL example). Added TKL Steel + "Invoice No." / 12-Aug-26
  formats to the examples.
- **Cash-liquidation reader (`api/ai/read-cash-receipt`):** added the same PH SALES-INVOICE BOOKLET section
  (handwritten/printed, invoice No., date, lines, VAT-inclusive-gross with the same two traps) so the cash
  reconciliation autofills from these invoices too.
- Prompt-only; typecheck + lint clean.

## 2026-08-13 · Inquiries & Quotations — search by client email
- **Owner request:** allow searching by email address in the Inquiries and Quotations tabs.
- **Change:** added `customer.email` (insensitive `contains`) to the search `OR` in both list queries —
  `inquiries/page.tsx` and `quotations/page.tsx` (via `inquiry.customer.email`). Updated both search-box
  placeholders to mention "email". Existing customer/quote#/sales/status/source matching is unchanged.
- Typecheck + lint clean.

## 2026-08-13 · Receipt reader — cover printed booklets (Golden Pacific) + the net-of-VAT trap
- **Owner lesson:** a printed Golden Pacific sales invoice — 5-digit "No." (top-right), typed date
  (August 11, 2026), row 2 · ASAHI UCF208-24 · 750 · 1,500, and TOTAL AMT. DUE 1,500 → Actual.
- **Prompt refinement (`api/ai/read-receipt`):** generalised the booklet-invoice section from "handwritten" to
  **handwritten OR pre-printed** (Wings *and* Golden Pacific; columns QUANTITY | ARTICLES/DESCRIPTION | UNIT
  PRICE | AMOUNT). The invoice "No." may be red **or** black (4–6 digits); the date may be handwritten M/D/YY or
  typed in full. Key fix: use the **grand-total** row ("TOTAL AMOUNT DUE" / "TOTAL AMT. DUE", VAT-inclusive) and
  explicitly DON'T use the mid "AMOUNT DUE" / "Amount Net of VAT" line — on a VAT-inclusive PH invoice that's the
  net figure (e.g. 1,339.29 + 12% VAT 160.71 = 1,500.00 payable). Ignore Less-VAT / Withholding / VATable /
  Zero-rated / VAT-Amount rows.
- Invoice-number capture, dedup and display were already in place (#333); this is a reader-quality prompt-only
  change. Typecheck + lint clean.

## 2026-08-13 · Receipt reader — handwritten sales invoices + invoice-number dedup
- **Owner lesson:** the voucher-reconciliation AI reader must read a handwritten PH "sales invoice" booklet
  (e.g. Wings Commercial): (1) the red pre-printed serial "No." → invoice number; (2) the "Date" (M/D/YY);
  (3) the QTY / DESCRIPTION / UNIT PRICE / AMOUNT body rows; (4) "TOTAL AMOUNT DUE" → the Actual column
  (VAT-inclusive); (5) don't reuse the same sales-invoice number across different POs/vouchers.
- **Prompt (`api/ai/read-receipt`):** added a HANDWRITTEN / BOOKLET SALES INVOICE section to the SYSTEM prompt
  (read the red "No.", the handwritten date, the body columns, and use TOTAL AMOUNT DUE as the VAT-inclusive
  amount so the line actuals sum to it; handwritten figures on a *supplier* invoice are official — unlike bank
  slips). Added `invoiceNumber` to `receiptReadSchema` and the userPrompt JSON shape.
- **Dedup:** after a read, the route checks other purchase requests' reconciliations for the same
  `invoiceNumber` (Prisma JSON-path filter) and, if found, prepends a warning naming the other PO(s).
- **Store + show:** `Reconciliation` gains `invoiceNumber` (coerced); `recordReconciliation` persists it
  (preserving any prior); `PurchaseReconcileView`/`buildReconcileView` expose it; the reconcile panel captures
  the read number, passes it through, shows "SI No. …" in the header and in the AI read summary (with the date).
- Scope: purchase voucher-reconciliation reader only (the cash-liquidation reader is untouched). Display/reader
  quality + validation — non-workflow. Typecheck + lint clean; `next build` compiles & type-validates.

## 2026-08-13 · PO Summary — show the received-into-stock date
- **Owner request:** in the Purchase Orders — Summary card, show the date the Warehouseman received the item
  (pressed "Receive & Add to Stock"); visible to Purchaser, Admin and Payment Approver.
- **Change (display-only, non-workflow):** `PoSummaryRow` gains `receivedAt` / `receivedByName`; `my-dashboard.ts`
  populates them from the PurchaseRequest's `receivedAt` / `receivedByName` (the `receive` step), taking the most
  recent member receipt for a combined PO. The card (`my-dashboard/page.tsx`) shows a green
  "Received <date> · <name>" line when received. The card already renders for Admin / Payment Approver /
  Accounting / Purchaser, so no gating change was needed.
- Typecheck + lint clean; `next build` compiles & type-validates.

## 2026-08-13 · Purchasing — Create-PO & Split only after approval (hidden while pending)
- **Owner request (frozen Phase 4, explicit approval):** hide the "Create Purchase Order" and "Split
  (multi-supplier)" buttons while a request is in the **pending** tab; show them only once approved (in the
  **approved** tab). Apply to all roles and tabs.
- **Row** (`buildPurchaseChainRow`): new `canPreparePO` = `status === "APPROVED" && statusBucket(...) ===
  "approved"` — i.e. approved and out of the pending bucket (a dept MRF needs the Approver's `approve_po`).
- **Chain UI** (`purchasing-chain.tsx`): the **Create Purchase Order** button and the **Split (multi-supplier)**
  control now render only when `r.canPreparePO`; while pending they're hidden (Create-PO falls back to the
  "No purchase order yet." text). Read-only surfaces already hid them.
- **Server guards** (defense-in-depth, consistency): `savePurchaseOrder` and `splitPurchaseRequest` now refuse
  while the request is in the pending bucket (was: only `PENDING_APPROVAL`), so a dept MRF awaiting `approve_po`
  can't get a PO / be split until purchase-approved. Split still also blocks once past APPROVED.
- Typecheck + lint clean; `next build` compiles & type-validates.

## 2026-08-13 · Purchasing — Purchaser can reject a pending request
- **Owner request (frozen Phase 4, explicit approval):** add a Reject button for the Purchaser on pending
  purchasing requests (so they can turn away something they can't source), alongside the approving role's
  Approve/Reject.
- **Permission** (`advancePurchaseRequest`): the Purchaser is now allowed on the `reject` / `reject_po` steps in
  addition to the step's approving role (Payment Approver / Plant Manager) and admin.
- **Honest trail:** rejections now stamp the acting role. `reject` writes `chainLog.reject = {byName, at, role}`
  and `reject_po`/`approve_po` carry `role` too; `coerceChainLog` reads it and `buildPurchaseTrail` prefers it,
  so a Purchaser reject shows "(Purchaser)" — not the default approver designation. Backward-compatible
  (historical entries with no role fall back to the step's default title).
- **Row + UI:** `buildPurchaseChainRow` exposes `canPurchaserReject` (Purchaser role && the request is in the
  **pending** bucket — PENDING_APPROVAL, or a dept MRF Plant-Manager-approved but not yet purchase-approved).
  `purchasing-chain.tsx` renders a confirmed **Reject** button on the interactive chain for that case, picking
  `reject` (pending) or `reject_po` (approved-awaiting-purchase-approval), and de-duped against the approving
  role's own reject when the viewer holds both. Read-only surfaces (order page, requisitions) are unaffected.
- Typecheck + lint clean; `next build` compiles & type-validates.

## 2026-08-13 · Purchasing — approve first, PO after (flip the PO-before-approval gate)
- **Owner request (explicit approval to change the frozen Phase 4):** a pending purchase request must NOT
  require the Purchaser to create the PO first; approval happens while pending (no PO), and only once approved
  does the Purchaser make the PO. Apply across every flow, role and tab. Clarified: no second sign-off on the
  finished PO; keep today's "lock at approval" edit rule.
- **Core gate** (`orders/actions.ts` `advancePurchaseRequest`): `needsPo` reduced to **`stepKey === "voucher"`**
  — approve / reject / approve_po / reject_po no longer require a PO; the PO must exist by the voucher step.
- **`savePurchaseOrder`**: creating the first PO is always allowed post-approval (the old `isPoApproved` lock now
  only blocks *editing an existing* PO); a PO can no longer be prepared while the request is still
  `PENDING_APPROVAL` (must be approved first) — for every kind, not just dept.
- **Bulk approve** (`purchasing-workspace.tsx` `forwardStep`): only the voucher step waits on a PO.
- **Chain UI** (`purchasing-chain.tsx`): the "Create the Purchase Order first" hint + button-hide now apply to
  the **voucher** step only, so approval buttons show without a PO. Status labels reworked for the new order —
  dept MRF `APPROVED && !poApproved` → "Plant Manager approved — awaiting purchase approval"; any
  `APPROVED && !po` (post-approval) → "Approved — awaiting Purchase Order". Added `kind` to the chain row to
  exclude replenishments.
- **Order MRF badge** (`material-requests.tsx`): same reordering (awaiting-purchase-approval before awaiting-PO).
- **Dashboard** (`my-dashboard.ts`): the Purchaser's "Prepare Purchase Order" task now fires only once fully
  approved (`poApproved || !isDept`), so the Approver's `approve_po` task surfaces first.
- **Combined PO** (`createCombinedPO` + `purchasing/page.tsx` combinable + workspace `showBuilder`): combine
  **approved** PO-less requests (was pending), so batching also happens after approval — the combine builder now
  lives on the **Approved** tab.
- Updated the now-outdated `purchasing.ts` doc comments. `statusBucket` unchanged (still holds a dept MRF in
  Pending until `approve_po`). Typecheck + lint clean; `next build` compiles & type-validates.

## 2026-08-13 · Email marketing — recipient breakdown & A/B subject testing
- **Owner request:** add a per-campaign recipient breakdown (who opened / clicked) and A/B subject testing.
- **Recipient breakdown:** `resolveContacts(ids)` in `lib/marketing.ts` (customerId → company/contact/email).
  The results table became a client `campaign-results.tsx` — click a campaign row to expand **Opened** and
  **Clicked** contact lists. The page resolves all opener/clicker ids once and passes a contacts map down.
- **A/B subject testing:** new `AbTest` store (`marketing_abtests`) + CRUD in `marketing-store.ts`. Refactored
  the runner: extracted `deliverCampaign(recipients…)` as the shared send core (direct / scheduled / A/B all use
  it); `sendCampaign` is now a thin audience→deliver wrapper. `startAbTest` shuffles the audience, sends subject
  A and subject B to two halves of a test slice now (each its own tracked send record), and stores the tested
  ids + a `decideAt`. `runAbTests` (hourly cron, next to `runScheduledCampaigns`) picks the higher **open-rate**
  variant after the window and sends the winning subject to everyone not in the test slice.
- **UI:** builder gains an “A/B test the subject” toggle (Subject B, test-slice %, decide-after hours, Start).
  `campaign-activity.tsx` gains an **A/B subject tests** panel (per-variant opens, winner, remainder, cancel
  while testing) alongside the scheduled list and the drill-down results.
- **Actions:** `startAbTestAction`, `cancelAbTestAction`, `listAbTestsAction`; contacts resolved in `page.tsx`.
- Typecheck + lint clean; `next build` compiles & type-validates (unrelated `/reset-password` prerender needs
  Supabase env absent in the sandbox).

## 2026-08-13 · Email marketing — saved templates, scheduling & open/click tracking
- **Owner request:** add all three follow-ons to the campaign builder.
- **New `src/lib/marketing-store.ts`:** three AppSetting JSON stores (no schema change) + CRUD —
  `SavedCampaign` templates (`marketing_campaign_library`), `ScheduledCampaign` jobs (`marketing_scheduled`),
  `CampaignSendRecord` analytics (`marketing_sends`, capped 100). Best-effort `recordCampaignEvent` de-dupes
  open/click per recipient (a click implies an open).
- **Saved templates:** `upsert/delete/duplicate` helpers + actions; builder gets a library toolbar (load from a
  dropdown, Save as new / Update / Duplicate / Delete). The working draft is unchanged.
- **Schedule for later:** `addScheduledCampaign`/`cancelScheduledCampaign` + `scheduleCampaignAction`;
  `runScheduledCampaigns` in the runner fires due jobs; wired into the hourly cron **before** the follow-up
  schedule gate (so a scheduled campaign fires on its own timestamp regardless of the recurring-nudge schedule).
  Builder has a datetime-local + "Schedule send"; the activity panel lists upcoming/past with Cancel.
- **Open/click tracking:** `buildCampaignEmail` now embeds a 1×1 open pixel and wraps the CTA in a click
  redirect (`tracking` ctx, omitted for preview/test). New public `/api/marketing-track` route (gif for opens,
  validated redirect for clicks) records into the send record; added to middleware `PUBLIC_PATHS`.
  `sendCampaign` mints a `sendId`, personalizes tracking per recipient, and writes a `CampaignSendRecord`.
- **Results view:** new `campaign-activity.tsx` (scheduled list + delivered-campaign table with sent / opens
  (%) / clicks (%)) + `cancel-scheduled-button.tsx`; wired into `page.tsx`. Opens noted as approximate.
- Typecheck + lint clean; `next build` compiles & type-validates (unrelated `/reset-password` prerender fails
  only for lack of Supabase env in the sandbox). Both new routes are force-dynamic.

## 2026-08-13 · Email marketing — customizable campaign builder
- **Owner request:** a customizable email-marketing campaign with structured, editable "rows": sender name,
  benefit-focused subject, preheader, personalized greeting, opening hook, value prop, relevant products,
  benefits (not specs), visuals, social proof, one primary CTA, contact info, footer, unsubscribe. Bulk-send to
  selected clients; new Marketing page; uploaded images.
- **Approach:** extended the existing (basic) `/marketing` feature into a full section-based builder. Every
  section is optional (blank ⇒ dropped). Draft persists in an `AppSetting` (`marketing_campaign_draft`), no
  schema change.
- **New `src/lib/marketing-campaign.ts`:** `CampaignDraft` / `CampaignProduct` / `CampaignImage` types,
  `defaultCampaignDraft` (pre-filled from the request's examples + `COMPANY`), `normalize/get/setCampaignDraft`,
  `campaignImagePaths`, personalization tokens (`{firstName}`/`{contactName}`/`{company}` plus `[First Name]`
  bracket aliases) via `applyCampaignTokens`, and `buildCampaignEmail(draft, ctx)` → responsive, table-based,
  email-client-safe HTML + plain-text (hero image, greeting, hook, value prop, product cards, benefit bullets,
  gallery, social proof, CTA button, contact, dark footer, preheader span).
- **One-click unsubscribe:** `src/lib/marketing-unsubscribe.ts` (HMAC token under `CRON_SECRET`), public
  `/unsubscribe` page (confirm button → POST, so link prefetch can't opt anyone out) that sets the same
  `optOutFollowUp` flag campaigns/follow-ups already honour; `/unsubscribe` added to middleware `PUBLIC_PATHS`.
  Each email embeds a per-recipient unsubscribe link.
- **Images:** `/api/marketing-uploads` route (marketer-gated upload + signed-URL GET, `marketing/` scope) and
  `longLivedImageUrl` in `storage.ts` (~3-yr signed URLs embedded at send time, since recipients' mail clients
  fetch images unauthenticated later). Bucket stays private.
- **Runner (`marketing-runner.ts`):** `renderCampaignPreview` (personalizes for a sample client),
  `sendCampaign` (bulk to `list`/`all`, per-recipient personalization + unsubscribe link, opt-outs skipped,
  300/run cap, logs to the account conversation history), `sendCampaignTest` (one `[TEST]` copy). `senderFrom`
  now takes the campaign's sender-name override.
- **Actions (`marketing/actions.ts`):** `saveCampaignDraftAction`, `previewCampaignBuilderAction`,
  `previewCampaignRecipientsAction`, `sendCampaignBuilderAction`, `sendCampaignTestAction` (Zod-validated,
  `assertMarketer`). Removed the old free-text campaign actions (superseded).
- **UI:** new `campaign-builder.tsx` (client) — editor for every row (products & images add/remove, benefits as
  lines, image upload, token hints) with a **debounced live preview** rendered server-side into an iframe,
  test-send, audience selector + recipient count, and Send. `marketing-workspace.tsx` trimmed to the recurring
  check-in card; `page.tsx` renders the builder + recurring.
- Typecheck + lint clean; `next build` compiles & type-validates (the sandbox's unrelated `/reset-password`
  prerender fails only because no Supabase env is present here). `/unsubscribe` is force-dynamic.

## 2026-08-12 · Cash liquidation — admin per-line: delete a row + clear "Reconciled by hand"
- **Owner request:** (1) add a delete-row option to the admin per-line tally editor; (2) once an admin has
  tallied a voucher, remove it from the "Reconciled by hand" card.
- **Delete row (`cash-liquidation-panel.tsx`):** the admin "Edit per-line tally" table gets a trash-icon
  column — `removeAdminRow(i)` drops a line (disabled when only one line remains; server also enforces ≥1).
  Saving persists the reduced line set through the existing `adminEditCashLiquidationLines` (which recomputes
  `actualSpent`), so the P&L / tally follow automatically.
- **Clear from Reconciled-by-hand:** new `adminTally?: CashStamp` on `CashLiquidation`
  (`lib/cash-request.ts`, incl. coercion). `adminEditCashLiquidationLines` now stamps
  `adminTally = { byName, role: "Admin", at }` on save. `getManualReconciliations` (`lib/manual-reconciliations.ts`)
  excludes any cash liquidation carrying `adminTally` — an admin is an authorised manual-tally role, so once
  they've corrected it the voucher drops off the oversight card (its count decrements). The original
  `recordedByName/Role` is preserved, so the panel's "Liquidated by …" line is unchanged.
- Updated the admin-panel help note and the module doc comment. Typecheck + lint clean.

## 2026-08-12 · P&L books the actual liquidated spend (per-line edits flow through)
- **Owner request:** once the liquidation is edited per line, it should also reflect in the P&L.
- **Finding:** the P&L (`management/pnl-actions.ts`) booked every released cash voucher at `cr.amount` (the
  *released* figure), never the liquidated spend — so per-line edits (and any change-returned / overspend) never
  moved the P&L.
- **Change:** new `cashExpenseBooked(released, liquidation)` in `lib/cash-request.ts` — returns the **actual
  spend** (Σ line actuals) once liquidated, else the released amount; the released figure itself is untouched
  (still the liquidation's tally denominator). Applied at all three P&L cash-voucher sites (dept expense totals,
  Expenses report, expense records) and the Management-dashboard **Cash vouchers** mirror card
  (`lib/finance-monitor.ts`). Admin per-line edits already revalidate `/management`, so the P&L updates on save.
- **Effect:** for any liquidated voucher where spend differed from what was released, the P&L now books the
  real spend (correct expense). Balanced liquidations (spent == released) are unchanged. Updated the admin
  "Edit (admin)" note in `cash-request-list.tsx` to say the total is the *released* figure and the P&L uses the
  actual spend once liquidated.
- Typecheck + lint clean.

## 2026-08-12 · Cash liquidation — admin per-line tally edit (Planned + Actual)
- **Owner request:** add an option to edit the liquidation per line so it can be tallied — for a request whose
  total balances but whose per-line breakdown is off (and where the existing per-line editor is hidden because
  the request is already Settled).
- **Change (server, `cash-requests/actions.ts`):** new admin-only `adminEditCashLiquidationLines(id, lines)` —
  rewrites the liquidation's per-line `{description, budgetAmount, actualAmount}`, recomputes `actualSpent` from
  the edited actuals, and drops the receipt-verified (`aiVerified`) claim since the figures are now hand-typed.
  **Leaves the request at its current stage** (a Settled request stays Settled — in-place correction, not a
  re-liquidation). Revalidates `/cash-requests` + `/management`.
- **UI (`cash-liquidation-panel.tsx`):** admins get an **"Edit per-line tally (admin)"** button on any recorded
  liquidation (including Settled). Opens an editor with **Planned + Actual** inputs per line, a live per-line
  Diff and an overall released-vs-spent tally, and a "Save per-line tally" action. Non-admins are unaffected.
- Typecheck + lint clean.

## 2026-08-12 · Thank-you (Won/Lost) — "Send test" SMS in admin
- **Owner request:** add a "send test SMS" option to the Won and Lost thank-you editors so the SMS details /
  appearance can be checked before real sends (mirrors the "Send test email" from #321).
- **Change:** new `sendTestThankYouSmsAction({ outcome, toNumber, sms })` in `admin/actions.ts` — mirrors
  `sendTestSmsAction`: assertAdmin, requires SEMAPHORE_API_KEY, validates the PH mobile via `normalizePhMobile`,
  builds the message via `buildThankYouSms` with sample tokens (Sample Client Corporation / TEST-0001 /
  ₱125,000 / quote.appUrl/q/sample-quote), prefixes with a "[TEST WON/LOST]" notice, sends via Semaphore, and
  returns the account balance (`SmsTestResult`). Uses the **form's current SMS copy** so unsaved edits test.
- **UI (`admin/thank-you-setting.tsx`):** each side editor (Won / Lost) now has a "Send a test SMS" row — a
  tel input (placeholder `09171234567`) + "Send test SMS" button + success/error message showing the balance.
  `ThankYouSetting` gains `onTestSms`; wired in `admin/page.tsx`.
- Typecheck + lint clean.

## 2026-08-12 · Thank-you (Won/Lost) — "Send test" email in admin
- **Owner request:** add a "send test email" option to the Won and Lost thank-you editors so the appearance
  can be checked before real sends.
- **Change:** new `sendTestThankYouAction(outcome, toEmail, subject, body)` in `admin/actions.ts` — mirrors
  `sendTestFollowUpAction`: assertAdmin, requires RESEND key + FOLLOW_UP_FROM_EMAIL, builds the email via
  `buildThankYouEmail` with sample tokens (Sample Client Corporation / TEST-0001 / ₱125,000 /
  quote.appUrl/q/sample-quote), prefixes subject/body with a "[TEST WON/LOST thank-you]" notice, sends via
  Resend. Uses the **form's current copy** so unsaved edits can be tested.
- **UI (`admin/thank-you-setting.tsx`):** each side editor (Won / Lost) now has a "Send a test email" row —
  email input (defaults to the admin's email) + "Send test" button + success/error message. `ThankYouSetting`
  gains `onTest` + `defaultTestEmail`; wired in `admin/page.tsx`.
- Typecheck + lint clean.

## 2026-08-11 · Cash requests — Accounting can raise for any department
- **Owner request:** give Accounting access to all departments in the Cash Requests tab.
- **Finding:** Accounting already *sees* all departments' requests (it's a `finance` role → `where: {}`). The
  gap was the **department picker on the cash-request form** — Accounting was locked to its own department.
- **Change:** added `accounting` to the "pick any of the 5 departments" group in both the page
  (`cash-requests/page.tsx` `plantMgrDepts`) and the server enforcement (`cash-requests/actions.ts`
  `canPickAnyDept`), so Accounting can now raise/tag a cash request for any department (UI + server aligned).
- Typecheck + lint clean.

## 2026-08-11 · "Lost" tickbox on the quotation header
- **Owner request:** add a tick box on the quotation page; when ticked the quotation is recorded as LOST,
  follow-up email/SMS stop, but the lost thank-you is still sent.
- **How it works:** reuses the existing `markInquiryLost` / `reopenInquiry` actions (#315). Marking LOST sets
  the inquiry status → the follow-up runner already excludes WON/LOST (so nudges stop) and `markInquiryLost`
  fires the one-shot lost thank-you. Unticking reopens to SENT.
- **UI:** new `quotations/[id]/lost-quotation-toggle.tsx` (`LostQuotationToggle`) — a checkbox in the quotation
  header next to the status badge, with a confirm; optimistic + `router.refresh()`; hidden once the order is
  paid (Won). Added `inquiryId` + `inquiryStatus` to the builder `Quote` type and passed them from
  `quotations/[id]/page.tsx`.
- Typecheck + lint clean; build compiles.

## 2026-08-11 · Reorder + Purchaser Stock alerts — default to Low stock first
- **Owner follow-up:** show LOW-status items before OUT by default (Reorder list + purchaser Stock alerts card).
- **Reorder (`reorder-list.tsx`):** default Sort is now **Status, ascending** with `statusRank` Low=0/Out=1, so
  Low items lead, then Out. (Stock level / name / etc. still selectable.)
- **Stock alerts card (`low-stock.ts`):** `getLowStock()` now sorts Low (qty>0) before Out (qty<=0), name order
  kept within each — so the purchaser card's top rows are the Low items.
- Typecheck + lint clean.

## 2026-08-11 · Reorder page — search + sort + group + asc/desc (default: lowest stock first)
- **Owner request:** add a search bar, sort, group, and ascend/descend to the Reorder "Needs reordering"
  list; make the "low" selection the default view.
- **Change (`inventory/reorder/reorder-list.tsx`):** added client-side controls over the Needs list —
  **Search** (item name or category), **Sort** (Stock level / Item name / Reorder level / Status / Category),
  **Asc/Desc** toggle, **Group** (None / Category / Status). Default **Sort = Stock level, ascending** so the
  lowest / out-of-stock items surface first ("low selection as default"). Grouped view renders group-header
  rows in the same table; header count shows "N of TOTAL" when filtered. Bulk actions still act over all rows.
- Typecheck + lint clean.

## 2026-08-11 · Purchaser My Dashboard — stock cards (Low/out-of-stock count + Stock alerts list)
- **Owner request:** add the "Low / out of stock" count tile and the "Stock alerts" list to the Purchaser
  role's My Dashboard.
- **`src/lib/low-stock.ts`:** `getLowStock()` — active stock at/below reorder level (or zero), mirroring the
  finance-monitor computation (same `active:true` + alert-go-live scoping) so all dashboards agree.
- **`my-dashboard/stock-alerts-cards.tsx`:** presentational `StockAlertsCards` — a count tile (n +
  "needs reorder", PackageX, links to /inventory/reorder) + a "Stock alerts" list (top 7 items with Out/Low
  badges, "+N more"). Matches the finance-monitor styling.
- **Wiring (`my-dashboard/page.tsx`):** shown to the Purchaser (and admin) in the general branch, gated
  `isPurchaser && !finance` so Accounting (who already gets stock alerts via the finance-monitor row) doesn't
  double up. Rendered right after the count grid. Typecheck + lint clean.

## 2026-08-11 · Thank-you messages for Won / Lost clients (email + SMS, auto-send)
- **Owner request:** add an option to attach a thank-you message for won and lost clients. Chosen:
  **auto-send** on the Won/Lost transition, **Email + SMS**.
- **Config (`src/lib/thank-you.ts`):** `ThankYouConfig` (won/lost each: enabled + email subject/body + SMS)
  + shared `dryRun`, stored in AppSetting `thank_you_settings` (defaults OFF + dry-run ON, like follow-ups).
  Placeholders `{contactName}{company}{quoteNumber}{total}{salesName}{quoteUrl}`. `sendThankYou(inquiryId,
  outcome)` — one-shot, best-effort, NON-throwing: respects the per-client `optOutFollowUp`, idempotent via a
  new `accounts[cid].thankYou["<inquiryId>:won|lost"]` stamp, gated by dry-run + Resend/Semaphore config, logs
  a ConversationEntry. Email uses a branded shell; SMS via Semaphore.
- **Idempotency store:** added `thankYou?: Record<string,string>` to `AccountData` + preserved it in
  `parseAccounts` (registry coercion drops unknown fields).
- **Won hook:** `quotations/actions.ts` — after the sale flow sets inquiry WON (both the convert-to-sale toggle
  and record-sale), `await sendThankYou(inquiryId, "won")`. Non-blocking side-effect; no workflow change.
- **Lost setter (new):** there was NO UI to mark an inquiry LOST (`setInquiryStatus` was dead code). Added
  `markInquiryLost` / `reopenInquiry` actions (`inquiries/actions.ts`; lost fires the lost thank-you) and an
  `InquiryStatusControl` client component (Mark as lost / Reopen) beside the status badge on the inquiry page.
- **Admin UI:** `admin/thank-you-setting.tsx` card (won + lost editors, enable toggles, dry-run, placeholder
  chips, SMS segment counter) + `saveThankYouAction` (assertAdmin) + rendered on `/admin`.
- Typecheck + lint clean; production build compiles.

# Work log

A running record of completed work and open follow-ups, so a fresh Claude Code
session (which always starts with no memory of past sessions) can catch up fast
and we never redo something that's already done.

**How to use it**
- Newest entry on top.
- One block per task: what changed, why, the PR, and anything still pending.
- At the end of a task, say "log it" (or Claude adds an entry as part of finishing)
  and commit the change together with the work.
- A SessionStart hook prints the top of this file automatically at the start of
  every session — see `.claude/hooks/session-start.sh`.

---

## 2026-08-10 · Restore Accounting's reconciliation permission (revert #304/#305 gating)
- **Owner request:** restore the previous permission given to Accounting for reconciliation.
- **Change:** reverted the manual-tally gating added in #304 (Approver/Admin-only) and #305 (balance-aware)
  by restoring `src/app/(app)/orders/actions.ts` (`recordReconciliation`) and
  `src/app/(app)/purchasing/purchase-reconcile-panel.tsx` to their pre-#304 (0663e57) versions — the only
  commits that had touched them. Server gate is back to **admin OR purchaser/accounting/payment_approver**
  (no balance restriction, no `reconcileTotals` gate); panel `canManualRecord = hasAiRead || limitReached ||
  canApprove` (AI-read-first, with the original messages). Accounting can again record a manual tally
  regardless of balance.
- **Untouched:** the "Reconciled by hand" card and all its filters (#307–#313) and the collapsible Expenses
  card (#311) stay as-is. Typecheck + lint clean.

## 2026-08-10 · "Reconciled by hand" — apply the approved-discrepancy exclusion to CASH too
- **Owner-reported:** cash voucher 0000867 was liquidated by the requestor, its discrepancy approved and
  settled by Admin, yet it still showed. **Cause:** the approved-discrepancy exclusion was only in the PO
  loop; the CashRequest loop never checked the liquidation's `approval`.
- **Fix (`manual-reconciliations.ts`):** in the cash loop, also `continue` when `liquidation.approval` exists
  (`CashLiquidation` carries the same `approval`/`settled` stamps as PO reconciliation). Now an approved cash
  discrepancy drops off too.

## 2026-08-10 · "Reconciled by hand" — also exclude approved discrepancies (Approver or Admin)
- **Owner request:** drop from the list any reconciliation whose discrepancy has been approved. First
  scoped to Admin-approved; owner then extended it to **Payment Approver too**.
- **Change (`manual-reconciliations.ts`):** skip a PO row when `reconciliation.approval` exists (the
  discrepancy was authorised by the Payment Approver or an Admin → handled). Live filter, applies to future
  ones automatically. (Note: the 14 that remained were all Accounting/Requestor with no Admin-only approval;
  broadening to any approval is what actually reduces the count.)

## 2026-08-10 · "Reconciled by hand" — exclude Admin / Payment Approver tallies
- **Owner request:** the list should not include items tallied by an Admin or the Payment Approver (they're
  the authorised manual-tally roles for unbalanced records) — surface only hand-tallies by everyone else.
- **Change (`manual-reconciliations.ts`):** skip any row whose `recordedRole` ∈ {"Admin", "Payment Approver"}
  in both the PurchaseRequest-reconciliation and CashRequest-liquidation loops. The count reflects the
  filtered list. Typecheck + lint clean.

## 2026-08-10 · "Reconciled by hand" — include cash vouchers + deep-link to the item
- **Owner request:** the card should include **all** hand-tallied items (POs, requisitions, cash vouchers),
  and each row should open **that item in its own tab**: a PO → Purchasing tab on that PO; a cash voucher →
  Cash Requests tab on that voucher.
- **Data (`manual-reconciliations.ts`):** now scans **both** sources — `PurchaseRequest.reconciliation`
  (kind `PO` / `Requisition` via `isDeptRequisition`) **and** `CashRequest.liquidation` (kind `Cash`), each
  filtered to recorded + `aiVerified !== true`. Unified `ManualReconRow { kind, ref, title, amount,
  recordedLabel, href }`, newest-first.
- **Deep-links (existing highlight mechanisms):** PO/requisition → `/purchasing?req=<prId>` (opens the tab,
  scrolls to `req-<id>`, pulses the ring); cash → `/cash-requests?id=<crId>` (opens the tab, scrolls to
  `cr-<id>`, highlights).
- **Card:** kind badge (PO/Requisition/Cash) per row; rows are `next/link` to the deep-link target. Typecheck
  + lint clean.

## 2026-08-10 · "Reconciled by hand" — single-row tile, working PO link (404 fix)
- **Owner follow-ups:** (1) AI-first flow confirmed (AI reads + autofills; unbalanced → only Admin/Approver
  manual tally) — already the behavior, no change. (2) Put the tile on the **same row** as the other count
  cards. (3) The list link **404'd**.
- **Single row:** `ManualReconcileCard` now returns a Fragment — the tile is a **grid cell** (rendered inside
  the count grid, so it's the 6th tile on one row) and the expanded list is **`col-span-full`** beneath the
  row. `page.tsx` renders `{manualReconCard}` inside the grid and the grid shows when byArea OR the card has
  content.
- **404 fix:** `/purchasing/po/{prId}` has no page — only `/view` + `/xlsx` route handlers. Link now targets
  `/purchasing/po/{prId}/view` (the PO HTML doc), opened in a new tab via a real `<a target="_blank">`. Same
  bug fixed on the **management Cash Vouchers card** (PO rows → `window.open(.../view)`; cash rows keep
  `router.push`). Typecheck + lint clean.

## 2026-08-10 · "Reconciled by hand" card + restrict manual reconcile to Approver/Admin (Phase 4, owner-approved)
- **Owner request (Production Dashboard):** add a count of vouchers reconciled by hand (typed figures, not
  AI-verified against the receipt); clicking the card expands the list inline. Also: **disallow Accounting
  from reconciling manually**, and stamp name/designation/date/time on a manual tally.
- **Count card (display-only):** `src/lib/manual-reconciliations.ts` `getManualReconciliations()` — PRs whose
  reconciliation `isReconciled` + `aiVerified !== true` + has `recordedAt` (i.e. typed by hand). Returns PO
  no., supplier, amount, and "Name (Designation) · date time". New client tile
  `my-dashboard/manual-reconcile-card.tsx` (matches the stat-tile look; click → **expand inline** list, rows
  link to the PO). Wired into `my-dashboard/page.tsx` after the count grid, shown to Admin / Payment Approver /
  Accounting. Frozen Phase 3 MRF feed untouched (separate lib + card).
- **Gating (frozen Phase 4, owner-approved) — balance-aware (refined per owner):** a **manual** tally
  (`aiVerified !== true`) that **balances** may be recorded by anyone allowed to record (incl. Accounting &
  Purchaser); an **unbalanced** manual tally (a discrepancy) is restricted to the **Payment Approver or an
  admin**. `recordReconciliation` computes `reconcileTotals(lines, vatMode).status` and throws only when
  `manual && !balanced && !approver/admin`. Panel `purchase-reconcile-panel.tsx`:
  `canManualRecord = canApprove || admin || previewBalanced` (previewBalanced from `balanceTolerance`); the
  Record button + hint enforce the discrepancy restriction live as figures are typed. AI receipt-read path
  (`aiVerified=true`) unaffected.
- **Name/designation/date/time** were already captured (`recordedByName`/`recordedRole`/`recordedAt`) and shown
  ("Reconciled by …"); now also surfaced in the new card. Typecheck + lint clean; app compiles.

## 2026-08-10 · Receipt-reading reference doc (Petron + S.I.# duplicate rule)
- **Owner supplied** a Petron fuel Sales Invoice as "training for future reference": Total = number right
  of `TOTAL`; refill date = `Date:` row (NOT the bottom "Date Issued" accreditation/PTU dates); sales
  invoice no. = `S.I.#` row; same `S.I.#` = the same receipt being re-uploaded.
- **Action (owner chose "document only"):** wrote `docs/receipt-reading.md` capturing the Petron reading
  rules, the date trap, and the desired **S.I.# duplicate-block** (reject reusing an S.I.# across
  reconciliations/liquidations — owner wants it on **both** readers when built).
- **Not implemented:** neither `read-receipt` (PO reconcile) nor `read-cash-receipt` (cash liquidation)
  extracts the S.I.# or dedups today; that's a **frozen Phase 4** change needing owner approval. Doc only —
  no code/workflow change.

## 2026-08-10 · Management Cash Vouchers card — collapsible, clickable rows, real status (owner-approved)
- **Owner request:** make the Cash Vouchers card collapsible + rows clickable, and show the real status
  (Settled / Liquidated / etc.) instead of a generic "Cash voucher" badge.
- **Change:** extracted the management page's inline card into a client component
  `management/cash-vouchers-card.tsx` (`CashVouchersCard` + `CashVoucherView`). It's **collapsible**
  (default collapsed; header shows "N not tallied · M awaiting · K cash · ₱total"), **rows are clickable**
  (router.push → cash rows open `/cash-requests/{id}/voucher`, PO rows `/purchasing/po/{prId}`), and cash
  rows show a **status badge** (SETTLED→success, LIQUIDATED→default, else secondary) with a short label
  (Released / Handed over / Received / Liquidated / Settled). The page now builds `CashVoucherView[]`
  (adds `id` to the cash query) and renders the component.
- Display-only enhancement to the frozen Phase 4 reporting surface (owner-approved) — no workflow change.
  Typecheck + lint clean.

## 2026-08-10 · Management Cash Vouchers card — include released cash-request vouchers (Phase 4, owner-approved)
- **Owner-reported:** the Management **"Cash Vouchers"** card said "No cash vouchers printed yet" while
  the Expenses report listed cash vouchers (0000845–0852, Office expenses).
- **Cause:** the card only read `getPrintedVouchers()` (PO-based vouchers printed from Purchasing);
  those Office vouchers are **released cash requests** (`cashRequest`), a different source.
- **Change (owner picked option C, explicitly approved in-conversation — this is a FROZEN Phase 4
  cash-voucher/management-tally surface):** `getFinanceMonitor` now also includes released cash-request
  vouchers. `VoucherRow` gains `kind: "po" | "cash"`. PO rows keep the exact tally/mismatch/reconcile
  logic; cash rows (released statuses CASH_RELEASED/DISBURSED/RECEIVED/LIQUIDATED/SETTLED, same go-live
  `createdAt` scope as the P&L) show `approvedTotal = total` and a neutral **"Cash voucher"** badge.
  Card header count now reads "(N not tallied · M awaiting · K cash)"; the mismatch detail line is
  PO-only. Merged list sorted by printedAt desc.
- Typecheck + lint clean. Only the voucher *reporting* surface changed — no change to who acts, gating,
  step order, stage progression, or how vouchers are created/printed.

## 2026-08-10 · My Dashboard — fix amount mismatch (show payable, not gross)
- **Owner-reported:** an order showed a different price on **My Dashboard → Pending Your Action**
  (₱1,333,114.72) vs the **order page** header (₱1,106,961.33).
- **Cause:** the dashboard feed used the raw `quote.total` (gross, pre-discount) while the order page,
  orders list, and quotation page all use `payableTotal(quote)` (after discount + VAT mode). The
  dashboard was the lone outlier.
- **Fix (display-only):** `src/lib/my-dashboard.ts` now uses `payableTotal(...)` for both the **Orders**
  pending-action feed and the **Quotations awaiting approval** feed. No change to who acts, gating, step
  order or stage progression — **non-workflow display fix** (both queries already `include` the full
  quotation, so `total/discountPct/vatMode/classification` are available). Typecheck + lint clean.

## 2026-08-10 · Follow-ups — SMS reach indicator ("X of Y clients have a valid mobile")
- **Owner request:** show how many follow-up clients the SMS channel can actually reach.
- **`src/lib/sms-reach.ts`:** `getSmsReach()` — over the SMS universe (distinct clients with an open,
  non-won/lost SENT quote), counts how many have a valid mobile via the **same** `normalizePhMobile`
  the sender uses, so it reflects exactly who a live run would text. Returns `{ total, withMobile }`.
- **Admin UI:** the SMS section shows **"Reach: X of Y follow-up clients have a valid mobile number (NN%)"**
  under the sender/balance line, noting the remainder are skipped automatically (or "No open sent quotes
  to text yet." when empty). Wired via a `smsReach` prop from the admin page.
- Typecheck + lint clean. **Non-workflow (CRM) — no order-workflow / P&L change.**

## 2026-08-10 · Follow-ups — per-nudge SMS messages (like the per-nudge emails)
- **Owner request:** custom SMS text per nudge, same as the email per-nudge templates.
- **Change:** SMS setting `smsTemplate` (single string) → **`smsTemplates: string[]`** (one per nudge).
  Normalize migrates any legacy single value into slot 1. New `smsTemplateForNudge(list, n)` +
  `DEFAULT_FOLLOWUP_SMS_TEMPLATES` (3 defaults) in `follow-up-sms.ts`; runner picks the message for
  each nudge. Blank row → that nudge's built-in default.
- **Admin UI:** SMS section now shows **one message box per nudge** (count follows Max nudges) with a
  per-row char/credit hint, and the **Send test SMS** gained a **nudge picker** so you can preview each
  nudge's text. `saveFollowUpSmsAction` takes `smsTemplates`; `sendTestSmsAction(number, nudge)`.
- Typecheck + lint clean. **Non-workflow (CRM) — no order-workflow / P&L change.**
- Note: still blocked on Semaphore **sender-name approval** (AEROVENTFAN pending) before any live send —
  the "No active sender name found" error is external to the app.

## 2026-08-10 · Follow-ups — SMS channel via Semaphore (independent of email)
- **Owner request:** add SMS follow-ups through Semaphore (semaphore.co). Owner chose **"SMS only /
  separate channel"** — leave the email flow untouched, run SMS as its own independent channel to any
  due client who has a phone number.
- **Client (`src/lib/sms/semaphore.ts`):** HTTP wrapper over Semaphore v4 — `smsConfigured()`,
  `sendSms()`, `normalizePhMobile()` (→ `09XXXXXXXXX`, handles +63/63/9 forms, rejects non-mobiles),
  `getSemaphoreBalance()`. Reads `SEMAPHORE_API_KEY`; optional `SEMAPHORE_SENDER_NAME` (config).
- **Message (`src/lib/follow-up-sms.ts`):** single editable template (not per-nudge — SMS is short),
  `buildFollowUpSms()`, `DEFAULT_FOLLOWUP_SMS`, same `{placeholders}` as email (+ `{quoteUrl}`),
  `smsSegments()`.
- **Runner:** new **independent SMS pass** in `runFollowUps` — same cadence engine, but tracked in a
  separate `classification.followUp.smsSent` array (via new `smsNudgesSentFrom` / `lastSmsAtFrom`), own
  `smsEnabled` + `smsDryRun` + `smsMaxPerRun` gate, records channel "SMS" on the quote + conversation
  history. Result gains `smsDue/smsSent/smsPreviewed/smsSkipped`; `RunItem` gains `channel`. Email path
  is unchanged.
- **Settings:** `smsEnabled` (OFF), `smsDryRun` (ON), `smsMaxPerRun` (24), `smsTemplate` + normalize.
- **Admin UI:** new **"SMS follow-up (Semaphore)"** section — sender + credit-balance display, editable
  message, per-run cap, enable + dry-run switches, live/off banner, and a **Send test SMS** to any
  number (`sendTestSmsAction`), plus `saveFollowUpSmsAction`. Preview run now shows SMS due/would-text.
- Opt-out reuses `optOutFollowUp`. `.env.example` documented. Typecheck + lint clean.
  **Non-workflow (CRM) — no order-workflow / P&L change.** Needs a Semaphore account + `SEMAPHORE_API_KEY`
  in Vercel to actually text; starts OFF + dry-run for safe testing.

## 2026-08-09 · Follow-ups — configurable send schedule (daily at hour / every N hours)
- **Owner request:** a time picker to control when auto follow-ups send — per day at a chosen time, or
  every N hours.
- **Cron:** `vercel.json` cron changed from daily (`0 1 * * *`) to **hourly** (`0 * * * *`). The route
  (`api/cron/follow-ups`) now gates each hourly fire with `shouldRunScheduler(settings, now)` + a stored
  `lastRunAt`, so it only sends on the chosen schedule; `?force=1` bypasses the gate for manual runs.
  ⚠️ **Hourly cron needs a Vercel plan that allows it (Pro);** on Hobby the cron is once/day so only the
  daily mode fires (a failed build from an unsupported schedule doesn't affect the live site — revert
  the one line to `0 1 * * *`).
- **Settings (`follow-up-settings.ts`):** `scheduleMode` (`daily`|`interval`), `sendHour` (0–23 Manila,
  default 9), `intervalHours` (1–24, default 24), internal `lastRunAt`. Helpers `shouldRunScheduler`,
  `scheduleLabel`, `hourLabel`.
- **UI:** admin **"Send schedule"** section (Once a day at <hour> / Every N hours) + `saveFollowUpScheduleAction`
  (merges over current). The `/follow-ups` live banner now shows the real schedule via `scheduleLabel`.
- Typecheck + lint clean. **Non-workflow (CRM/email) — no order-workflow / P&L change.**

## 2026-08-09 · Follow-ups due — live-status banner (was hardcoded "Dry run")
- **Owner-reported:** turned Automatic ON / Dry-run OFF in Admin, but the Follow-ups page still showed
  a hardcoded **"Dry run — nothing is sent automatically"** notice — misleading.
- **Fix:** `/follow-ups` page now computes the real status (`enabled && !dryRun && Resend configured`)
  and shows a green **"Live sending is ON — daily ~9:00 AM Manila, up to {maxPerRun}/run"** banner when
  live, or an accurate off/not-connected message otherwise. Typecheck + lint clean. **UI only — no
  workflow / P&L change.** (Send-time configurability tracked separately.)

## 2026-08-09 · Follow-ups — plain email format (land in Primary, not Promotions)
- **Owner-reported:** the follow-up landed in Gmail's **Promotions** tab.
- **Cause:** the big styled "View your quotation" CTA button + heavy HTML read as marketing.
- **Fix (owner chose "plain & personal"):** in `follow-up-email.ts`, replaced the colored button with a
  plain inline text link ("You can view your quotation here: <url>"), dropped the `<hr>`, and reduced the
  signature/wrapper styling (no button, no `<em>`, minimal inline CSS) so it reads like a 1-to-1 email —
  the strongest lever for Primary placement. Applied to both the quote follow-up and inquiry check-in.
  **Subjects/messages left to the owner** (their custom templates untouched). Typecheck + lint clean.
  **Email format only — no workflow / P&L change.**

## 2026-08-09 · Follow-ups — test email to any address (warm-up different inboxes)
- **Owner need:** the "Send test email" button always went to the admin's own account; they want to
  send test follow-ups to other mailboxes to warm up the domain.
- **Added:** `sendTestFollowUpAction(nudge, toEmail?)` now accepts a recipient (validated with
  `z.string().email()`), defaulting to the admin's own address; reply-to stays the admin. Admin card
  got an **email input** next to the nudge picker (prefilled with the admin's email via new
  `defaultTestEmail` prop; `admin/page.tsx` passes `getCurrentUser().email`); button relabeled
  "Send test email". Still admin-only, still bypasses the client list. Typecheck + lint clean.
  **Non-workflow admin utility — no order-workflow / P&L change.**

## 2026-08-09 · Follow-ups — backlog "campaign" (start whole backlog today, no cascade)
- **Owner need:** kick off follow-ups for the whole ~625 open-sent-quote backlog *today* (24/day via
  the per-run cap), not just the handful that happen to cross a cadence day.
- **Engine (`follow-up.ts`):** `evaluateFollowUp` gains `campaignStartAt` + `lastSentAt`. First nudge is
  due at `max(sentAt + offsets[0], campaignStart)` — so old quotes all become due on the start day while
  fresh quotes still wait their offset. **Subsequent** nudges are spaced by the cadence interval from the
  **last actual send** (`lastSentAt`) instead of from the quote date — so a client reached late in a
  throttled backlog is never hit with several nudges at once. Fully backward-compatible when both are
  absent. New helper `lastNudgeAtFrom()`.
- **Setting:** `campaignStartAt` (ISO or null) on `FollowUpConfig`. Admin action
  `setFollowUpCampaignAction(start)` sets it to start-of-today / clears it; `saveFollowUpSettingsAction`
  now merges over current so it isn't wiped by a cadence save.
- **Wiring:** runner + `/follow-ups` page pass `campaignStartAt` + per-quote `lastSentAt`. Admin card
  gets a **"Backlog follow-up campaign"** Start/Stop control with status (`follow-up-setting.tsx`,
  `page.tsx`).
- **Usage:** Start campaign + Max emails per run 24 + enable sending → the backlog goes out 24/day
  (no-email clients skipped), each client's later nudges spaced from their own first send.
- Typecheck + lint clean; unrelated pre-existing `selection.test.ts` fan-motorPole failure only.
  **Non-workflow (CRM/email) — no order-workflow / P&L change.**

## 2026-08-09 · Follow-ups due — search / group / sort toolbar (matches other lists)
- **Owner request:** add search, group, sort (asc/desc) to the Follow-ups due list, same look &
  behavior as the other tables.
- **Added** to `due-table.tsx` the same toolbar pattern as `orders-table.tsx`: a **search** box (client /
  contact / email / phone / quote no. / sales, separator-insensitive quote match), **Group by**
  (Client / Sales / Nudge) with group-header rows, **Sort by** (Days waiting / Sent date / Amount /
  Client / Nudge / Sales) and an **Asc/Desc** toggle; "N shown" count and an empty-state row. Selection
  + "Send to selected" still work (select-all now targets the filtered rows). Page passes numeric
  `amount` + `sentMs` for sorting (`page.tsx`). Typecheck + lint clean. **Non-workflow — no
  order-workflow / P&L change.**

## 2026-08-09 · Follow-ups — hand-pick recipients ("Send to selected" warm-up)
- **Owner need:** choose exactly which clients to email (not just an oldest-first batch) to warm up the
  new sending domain gradually.
- **Added:** `runFollowUps` now accepts `onlyQuoteIds` (restrict the send to specific quotes; skips the
  inquiry pass + ignores the per-run cap) and `ignoreEnabledDryRun` (manual send bypasses the
  scheduler's on/off + dry-run, still needs Resend keys). New admin-only action
  `sendSelectedFollowUpsAction` (`follow-ups/actions.ts`). The **Follow-ups due** page table is now a
  client component (`due-table.tsx`) with **checkboxes + "Send to selected (N)"** for admins (email-less
  rows disabled; confirm before sending; shows sent/skipped/errors); non-admins keep the read-only list.
  Typecheck + lint clean. **Non-workflow — no order-workflow / P&L change.**

## 2026-08-09 · Follow-ups — new email closing & signature
- **Owner request:** replace the follow-up email's closing/sign-off with the new wording — closing
  "Thank you for giving Aerovent Fans and Blowers Manufacturing the opportunity to submit our
  proposal. We look forward to assisting you on this or any future project.", sign-off **Best regards,**,
  then name / **Aerovent Fans and Blowers Manufacturing** / *Engineering Superior Airflow Solutions*.
- **Scope guard:** `COMPANY.closing/signoff/signatory` are shared with the **quotation PDF / XLSX** and
  marketing, so those were **not** touched. Instead added **local** `EMAIL_*` constants +
  `emailSignatureText/Html()` helpers in `follow-up-email.ts` and used them in **both** the quote
  follow-up and the inquiry check-in builders. Quote/marketing documents unchanged. Typecheck + lint
  clean. **Email copy only — no workflow / P&L change.**

## 2026-08-09 · Follow-ups — "Max emails per run" throttle (warm-up / batch size)
- **Owner need:** with ~48 clients due, send only a batch (e.g. 24) per run instead of all at once —
  a domain warm-up control.
- **Added:** `maxPerRun` to `FollowUpConfig` (`follow-up-settings.ts`, default 100 = the hard ceiling,
  `FOLLOW_UP_MAX_PER_RUN`). The runner (`follow-up-runner.ts`) now caps sends at `settings.maxPerRun`
  (quote follow-ups + inquiry check-ins share the budget) instead of the old hardcoded 100; oldest due
  first, the rest stay due for the next run. Admin cadence card gets a **"Max emails per run"** input
  + warm-up note (`follow-up-setting.tsx`); schema + wiring updated (`admin/actions.ts`, `page.tsx`).
  Typecheck + lint clean. **Non-workflow — no order-workflow / P&L change.**

## 2026-08-09 · Follow-ups — fix duplicate greeting (message owns the greeting)
- **Owner-reported:** the sent email showed **"Dear <name>," twice** — the shell auto-added a greeting
  and the admin's custom message *also* began with its own greeting.
- **Fix:** removed the auto **"Dear …,"** from the branded shell in `buildFollowUpEmail` (text + html);
  the greeting is now part of the editable message. Added `Dear {contactName},` to the three
  `DEFAULT_FOLLOWUP_TEMPLATES` so un-customized nudges still greet. Updated the editor helper text
  (`follow-up-templates-setting.tsx`) to say include your own greeting; the button / signature /
  opt-out stay automatic. Typecheck + lint clean. **Email copy only — no workflow / P&L change.**

## 2026-08-09 · Follow-ups — editable per-nudge email content (Admin)
- **Owner request:** give each follow-up nudge its own wording (same branded design), editable in
  Admin.
- **Design:** the branded shell (greeting → body → **View your quotation** button → signature →
  opt-out) is generated automatically; only the **subject + message body per nudge** are editable, so
  every nudge stays visually consistent while the copy escalates (reminder → value → gentle urgency).
- **Added:**
  - `FollowUpTemplate` type, `DEFAULT_FOLLOWUP_TEMPLATES` (3 escalating), `templateForNudge()`,
    `FOLLOWUP_PLACEHOLDERS`, and a token substituter in `follow-up-email.ts`; `buildFollowUpEmail`
    now renders a per-nudge `template` (falls back to defaults — backward compatible).
  - `follow-up-templates.ts` — AppSetting persistence (`follow_up_templates`, no migration), defaults
    when unset.
  - Runner (`follow-up-runner.ts`) loads the templates and passes the right one per nudge.
  - Admin editor `follow-up-templates-setting.tsx` (+ `saveFollowUpTemplatesAction`) — one subject +
    message box per nudge (count follows Max nudges), with the placeholder list
    (`{contactName} {company} {quoteNumber} {projectName} {total} {validUntil} {salesName}`).
  - The "Send test email to me" button got a **Preview nudge #** picker so each nudge's design can be
    emailed to the admin; `sendTestFollowUpAction(nudge)` uses that nudge's template.
- Typecheck + lint clean. **Non-workflow (marketing email content) — no order-workflow / P&L change.**

## 2026-08-09 · Follow-ups — "Send test email to me" button (safe deliverability check)
- **Owner need:** verify the automated follow-up email (formatting + does it inbox on the new
  `aeroventfbm.shop` domain) **without** enabling live sending or emailing any client.
- **Added:** `sendTestFollowUpAction` (admin-only) in `admin/actions.ts` — builds the real
  `buildFollowUpEmail` template with representative sample data, prefixes the subject with `[TEST]`
  + a "sent only to you" note, and sends via Resend **to the logged-in admin's own address only**.
  Ignores the enabled/dry-run switches (never touches a client) but still requires the Resend key +
  sender to be set (clear error otherwise). Wired a **"Send test email to me"** button into the
  Admin follow-up card (`follow-up-setting.tsx`, `admin/page.tsx`). Typecheck + lint clean.
  **Non-workflow admin utility — no order-workflow / P&L change.**

## 2026-08-09 · All order workflows tested & locked — approval required for any workflow change
- **Owner sign-off:** all five phases' workflows have been tested end-to-end and are now
  considered verified/locked. Going forward, change a workflow **only** when the owner explicitly
  approves that specific change in the conversation — applies to every phase equally.
- **What counts as a workflow change (needs approval):** who acts on a step, the step order, the
  gating/role checks, or the stage progression. UI-only / copy / label tweaks are still fine.
- **Recorded in `CLAUDE.md`** (frozen-area intro) so every future session honors it. Doc only.

## 2026-08-09 · Pick-up approval button — POD → POP ("Proof of Pick up")
- **Owner request:** on pick-up orders the approval button read **"Approve POD - Successful Pick Up"**,
  but POD = *Proof of Delivery* — wrong for a pick up. Relabel the acronym to **POP** (*Proof of Pick
  up*) everywhere it refers to a pick up; delivery buttons stay **POD**.
- **Changed (pick-up branches only):** the single-flow `delivered` button + helper text
  (`fulfillment-actions.tsx` plant-pickup branch, `pickup-pod-form.tsx` office-pickup),
  the `pendingStep` "Waiting for" action for pick up (`order-workflow.ts`), the three multi-batch
  pick-up step labels (`delivery-multibatch.ts` — office / plant / bought-in pickup; the delivery
  variant keeps "Approve POD — successful delivery"), and the multi-batch panel's gate hint
  (`multi-batch-panel.tsx`). Delivery-mode labels untouched. Typecheck + lint clean. **Label only —
  no workflow / P&L change.**

## 2026-08-09 · Multi-batch delivery — 1st Quality Inspector can run the quality test
- **Owner-reported:** on a produced order in **multiple-batch delivery** (AFBM00003006R), the
  **"Quality Tested-Passed"** button was missing for a user assigned **1st Quality Inspector**;
  a refresh didn't help.
- **Root cause:** the per-batch quality-test step (`qa_tested`) in `delivery-multibatch.ts` was gated
  to **`technical_head` only**, whereas the single-batch `canQaTest` allows **Technical Head OR 1st
  Quality Inspector**. So a 1st QI could test a single-batch order but not a multi-batch one.
- **Fix:** `MBStepDef` gained an optional **`altRoles`** list (+ `mbStepRoles()` helper). The produced
  `qa_tested` step in `MULTIBATCH_STEPS` and `MULTIBATCH_PLANT_PICKUP_STEPS` now carries
  `altRoles: ["quality_inspector"]`; the from-stock variants (Warehouse test) explicitly strip it. The
  order page's `canAct` (`orders/[id]/page.tsx`) and the `advanceMultiBatch` server action
  (`orders/actions.ts`) now allow the actor if they hold **any** of the step's roles, and the
  "Waiting on …" label lists both. Bought-in / office-pickup (2nd QI) / stock (Warehouse) variants
  unchanged. Typecheck + lint clean. **No P&L change — workflow role gate only.**

## 2026-08-09 · Notifications — deep-link order / cash / schedule / commission alarms
- **Owner-requested follow-up (#1 + #2 from the purchasing fix):** make every remaining
  notification land on the pending action, not a generic list.
- **#1 Orders:** the 16 order-category `logActivity` hrefs now append **`#pending`** (`orders/actions.ts`),
  and the "Waiting for" status card got `id="pending"` + `scroll-mt-24` (`orders/[id]/page.tsx`), so
  order notifications scroll straight to the current action/approver.
- **#2 Cash / Schedule / Commission** (each page previously had no deep-link):
  - **Cash** (`?id=<id>`): `cash-requests/page.tsx` reads it; `cash-request-list.tsx` defaults to the
    **All** tab, scrolls to & highlights the row (`cr-<id>`). Hrefs → `/cash-requests?id=<id>`:
    `cash.request.submit` (now captures the created id) + `cash.<step>` (`cash-requests/actions.ts`)
    and the dashboard cash task (`my-dashboard.ts`).
  - **Schedule** (`?event=<id>`): `calendar/page.tsx` reads it; `schedule-calendar.tsx` opens that
    event's **detail drawer** on load (via `detailKey`), so the approver lands on the Approve action
    regardless of the calendar view. Hrefs → `/calendar?event=<id>`: `schedule.create` (captures id) +
    `schedule.<decision>` (`schedule-actions.ts`) and the dashboard schedule task.
  - **Commission** (`#commission-<id>`): `commissions/page.tsx` rows got `id` + `scroll-mt-24` +
    `:target` highlight. The dashboard commission task previously linked to the *source doc* (order /
    counter-sale) though "Mark paid" is on the Commissions page — now `/commissions#commission-<id>`,
    and `commission.paid/unpaid` (`commissions/actions.ts`) too.
- **Requisitions:** intentionally skipped — no notification/feed points at `/requisitions` (dept
  requisitions surface in the Purchasing tab, already deep-linked). Typecheck + lint clean. **No P&L
  / workflow change.**

## 2026-08-09 · Notifications — deep-link purchasing alarms to the exact request
- **Owner-reported:** clicking a notification doesn't land on the pending action, especially in the
  Purchasing tab. **Audit** (read-only agent) confirmed every `logActivity` has an href (all
  clickable), so the problem is **generic/wrong targets**: purchase notifications went to the
  **order page** (read-only — the purchaser acts in `/purchasing`) or a bare **`/purchasing`** list,
  and `/purchasing` had **no deep-link support** at all.
- **Fix (purchasing — the reported bug):**
  - `/purchasing` now accepts **`?req=<prId>`**: `purchasing/page.tsx` reads it; `purchasing-workspace.tsx`
    finds the request's bucket, **opens that tab** (or the Completed section), **scrolls to** the card
    and **pulses a highlight ring** (clears after 4s). Anchors added: `id="req-<id>"` on each
    `PurchasingChain` row (`orders/[id]/purchasing-chain.tsx`) and each combined-PO card
    (`combined-purchasing.tsx`), both accepting a `highlightId`.
  - Hrefs repointed to `/purchasing?req=<id>`: the `purchase.<step>`, `purchase.split` and supplier-
    return `logActivity` calls (`orders/actions.ts`) and the My Dashboard purchasing feeds
    (`my-dashboard.ts`): Prepare PO, purchase task (`pr:`), returns feed/task, PO summary row.
  - Typecheck + lint clean. **No P&L / workflow logic changed.**
- **Still generic (audit findings, not yet fixed — offered as follow-ups):** activity-bell **order**
  notifications land at the top of the order page (no `#phase-N` anchor; the My Dashboard order feed
  already anchors); **cash / schedule / commission / requisitions** pages have no deep-link support,
  so those feeds land on an unfiltered list.

## 2026-08-09 · Revision restore — re-point a quote to an earlier revision (Sales → Engineer/Admin)
- **Owner-requested:** a client sometimes settles on an earlier revision (e.g. buy on rev 1 after
  rev 2/3 exist). Owner chose: **re-point** the live quote back to that revision, **keep the same
  number**, **stay APPROVED** (rev was approved before), and **keep the other revisions**. Flow:
  **Sales requests → Engineer/Admin approves**, recording approver **name / position / date-time**.
- **How it works:** `approveRevisionRestore` snapshots the current (superseded) version first (so
  nothing is lost), drops the target from history (it becomes live), rebuilds the live line items
  from the target snapshot, sets `revision = targetRev`, keeps status, and appends an approval log
  entry. So restoring rev 1 leaves history = rev 0/2/3, current = rev 1. Next **Revise** numbers as
  **max-ever + 1** (so re-pointing never collides). `requestRevisionRestore` /
  `cancelRevisionRestore` manage the pending request.
- **Snapshot enrichment:** `reviseQuotation` now stores each revision's **full per-line content**
  (`fullLines`, incl. specsSnapshot) + vatMode/discountPct, so restores are exact **going forward**.
  Revisions snapshotted before this change have summary only → restore rebuilds descriptions / qty /
  prices but not detailed specs; the UI **warns** ("saved before full specs were stored").
- **Files:** `quotations/actions.ts` (helper `buildRevSnapshot`, `REVISION_SELECT`, 3 new actions,
  max+1 numbering); `quotations/[id]/revision-restore.tsx` (new UI: request select + approve/cancel
  banner + approvals audit log); wired into `quotation-builder.tsx` (revision-history card) and
  `quotations/[id]/page.tsx` (pass pending request + log). Restore controls hidden once the order is
  in production. `QuotationItem` has no inbound FKs, so delete/recreate is safe. Typecheck + lint
  clean. **No P&L math changed** (totals restored from each revision's own snapshot).

## 2026-08-08 · Fulfilment selector — show to every role (grayed-out for non-setters)
- **Owner-requested:** the Phase 2 fulfilment control (Delivery / Office pick up / Plant pick up)
  was hidden from roles that can't change it (and, on a default delivery order, hidden entirely) —
  a non-setter saw nothing. Show the button row to **every** role: interactive for those who may
  change it, **grayed-out (disabled, read-only)** for everyone else, consistently across all order
  workflows (produced / from-stock / bought-in).
- **Fix (display/gating only — no P&L, no auth change):**
  - `page.tsx`: dropped the `(canSetMode || mode !== "delivery")` gate so the fulfilment control
    always renders in the Phase 2 card.
  - `fulfillment-mode-selector.tsx`: removed the read-only text-tag branch; the button row now
    renders for all, with each button `disabled` when the viewer can't set it (or the mode isn't
    available for the order). The current mode stays highlighted (dimmed primary when read-only),
    others grayed; a "View only" hint + a tooltip name who may change it. Clicking is a no-op for
    non-setters and the server action was already gated (Sales / Engineer / Payment Approver /
    admin). One component ⇒ consistent across every workflow & role. Typecheck + lint clean.

## 2026-08-08 · Bought-in "Prepare & process the PO" — drop Technical Head from approvers
- **Owner-requested:** the Phase 4 "Prepare & process the Purchase Order" step (bought-in `released`
  stage) listed **Purchaser + Technical Head** as approvers, but `savePurchaseOrder` is **Purchaser /
  admin only** — the Technical Head has no action there. Remove it.
- **Fix:** `pendingStep` bought-in `released` branch now returns `roles: ["purchaser"]` (was
  `["purchaser", "technical_head"]`) in `src/lib/order-workflow.ts`. This drives the order-page
  APPROVERS line, the alarms and the dashboard "waiting for", so all now show only the Purchaser —
  matching who can actually act. **No P&L / authorization change** (the server gate was already
  Purchaser/admin). Typecheck + lint clean.

## 2026-08-08 · PO price matcher — format-tolerant (word order / separators / model code)
- **Owner-requested (chose option 3):** a PO line "KDK Ceiling Cassette · 32CHH" didn't match a
  catalogue product named "CEILING CASSETTE - KDK - 32CHH", so the Avesco price didn't auto-fill.
  Make the matcher tolerant of word order / separators, keyed on the model code, without renaming.
- **Fix:** rewrote `matchKey` in `src/lib/po-catalog.ts` (used by `catalogPriceFor`,
  `catalogReferencePriceFor`, `suppliersForDescription`). Now: exact canon match → **model-code
  match** (word-order/separator tolerant, and a code match always outranks a generic/substring
  match so the specific variant wins) → generic/substring fallback. **Cross-model guard:** every
  model/part-code token of a product name must appear in the line, so "…32CHH" never matches a line
  for "…24CDH", and the line may still carry extra tokens (qty / "@price" / order-ref suffix).
  Validated with 14 cases (KDK 32CHH/24CDH/25NFB hit their own price; 32XYZ→none; suffix tolerated;
  "24" vs "24CDH" never cross; specific beats generic; legacy substring like "GI BOLT" preserved).
- **Note:** the PO price still comes from the **Products** catalogue (not inventory stock items),
  so the KDK item must exist as a Product with an Avesco price — but its Product name can now be in
  the inventory format and still match. **No P&L touched.** Typecheck + lint clean.

## 2026-08-08 · Purchasing tab — "Completed" section for finished department POs
- **Owner-reported:** a completed department PO (e.g. PO-AFBM20260000531, Fans & Blower · TKL STEEL
  CORP) showed in the Expenses records but not in the Purchasing tab. Cause: the Expenses report
  lists any non-cancelled PO with cash released, but the Purchasing tab pulls department requests
  with `status: { notIn: ["COMPLETED"] }` — so a fully-received (COMPLETED) standalone department
  requisition dropped off (it only stayed if it had an unresolved supplier return).
- **Fix (owner-approved; Phase 4):** added a collapsed **"Completed department POs"** section at the
  bottom of the Purchasing tab. `purchasing/page.tsx` now also builds `completedDeptRows` = completed
  standalone department requisitions (kind=department, no quotationId) **without** an open return
  (those with an open return stay in the active list, as before). `purchasing-workspace.tsx` renders
  them in a `<details>` block via the existing `PurchasingChain` (view / print / reconcile only — a
  COMPLETED chain has no forward steps), searchable, independent of the top tab filter. Order-linked
  bought-in POs already appear under their order group, so they're unaffected. **No P&L / workflow
  logic changed.** Typecheck + lint clean.

## 2026-08-08 · Bought-to-Supplier workflow — verified vs owner spec + message consistency
- **Owner-requested:** update the Bought-to-Supplier (bought-in) workflow (Delivery + Office Pick
  Up) for consistency across all roles' notifications / alarms / messages. **No P&L touched.**
- **Audit result:** the implemented flow already matches the owner's 40-step spec end-to-end —
  Phase 4 cash-voucher chain (steps 9–19: Approve Purchase → Voucher & Check Prepared → Signed →
  Cash Released → Give to Purchaser → Confirm → Give to Logistics & Distribute → Logistics Confirm
  → Item Bought → Check & Approve), Phase 5 (final payment → **Transferred to Office** → Sales
  **Quality & Quantity Checked** → **Save Documents & Approve Delivery** → Mark Delivered / **Approve
  POD - Successful Pick Up** for office pickup which is one combined Sales step via
  `approvePickupDelivery` → surrender → confirm → **File Documents-Close Order**), and Phase 6
  commission (Approve Amount → Prepare Voucher → Approve Voucher → Release Budget → Mark Received →
  Upload Signed Voucher). `confirmFinalPayment` lands bought-in at `qa_plant_checked`, so both
  delivery & office pickup run transfer → Sales QC → prepare docs. Sequence, roles & button labels
  all align; **no functional change needed.**
- **Fixed (label consistency only):** the "notify client" button read **"Notify client – order
  ready"** on the bought-in Phase 2 panel but **"Notify Client - Order Ready"** on the produced
  path → aligned both (`bought-in-production.tsx`). The delivery POD button read **"Approve
  POD-Successful Delivery"** (no spaces) while its own waiting-for banner and the pick-up variant use
  the spaced form → aligned to **"Approve POD - Successful Delivery"** (`fulfillment-actions.tsx`).
  Typecheck + lint clean.

## 2026-08-08 · PO form — auto-fill Avesco when a KDK product is on the line
- **Owner-requested:** KDK products (e.g. KDK Ceiling Cassette) are always sourced from **Avesco**,
  so a new Purchase Order that carries a KDK item should auto-fill the supplier with Avesco's details
  from the Suppliers list — mirroring the existing Wind Driven Roof Ventilator → JOEL LATERO SHOP
  rule.
- **Fix:** `purchase-order-panel.tsx` — added a `KDK_SUPPLIER = "AVESCO"` / `isKdkLine` (`/\bkdk\b/i`)
  brand rule to the new-PO auto-populate effect. When a line is a KDK product and no supplier is set
  yet, it finds the saved Avesco record (name contains "avesco") and `pickSupplier`s it, so company,
  Attention (contact), Address, EWT flag & remarks fill in — and the unit price fills from Avesco's
  catalogue price if set up. Falls back to just the name if Avesco isn't in the Suppliers list. Runs
  before the single-carrier fallback, so KDK always resolves to Avesco. Consistent with the WDRV
  precedent (which likewise lives only in the per-order PO panel, not the combined-PO form).
  **No P&L / purchasing workflow change.** Typecheck + lint clean.

## 2026-08-08 · Admin override — roll-back labels match the order's actual workflow
- **Owner-requested:** the "Admin override" roll-back panel read with the generic produced-delivery
  wording regardless of the order's fulfilment mode / sourcing (e.g. a plant pick up showed
  "Transferred to office" / "Sales 2nd QC & quantity passed" / "Delivered"; a from-stock order
  showed "Payment cleared & JO created" though it has no job order).
- **Fix (display-only — labels & which stages are offered; rollback actions unchanged, they key off
  stage/approval keys not labels):** the roll-back **approval list** and **stage dropdown** now use
  mode-aware labels driven by `stockOnly` / `boughtInOnly` / `plantPick` / `officePickup`:
  - `payment_cleared` → "Payment cleared" (from-stock / bought-in, no JO) vs "Payment cleared & JO created".
  - `client_notified` → "Released from stock & client notified" (from-stock).
  - `qa_transferred` → "Delivery form made" (plant pick up) vs "Transferred to office".
  - `qa_sales_checked` → "Delivery approved" (plant) / "Quality & quantity checked" (bought-in) vs "Sales 2nd QC & quantity passed".
  - `delivered` / `delivery_confirmed` → "Picked up" / "Pick up confirmed" for pick-up modes.
  - `released` stage → "For stock release" / "For purchasing" / "For JO creation".
  - Non-produced orders (from-stock / bought-in) no longer offer the production stages
    (`in_production` / `jo_received` / `producing` / `production_finished`) as roll-back targets.
  - `orders/[id]/page.tsx` only. Typecheck + lint clean. **No P&L touched.**

## 2026-08-08 · Documents — full two-way mirror between quotation & order tabs
- **Owner-requested:** whatever document is on the quotations tab must reflect on the orders-tab
  workflow and vice versa. Storage was already shared (`sale.docs` in the quote JSON), but the
  **display** was one-directional: several order-workflow documents never surfaced back on the
  quotation tab (and two didn't show in the order's own read-only Documents list).
- **Fix (display-only — no workflow/gate/role/P&L change):**
  - `sale-document-list.tsx` (order read-only): now also lists **Billing statement**
    (`billing_statement`) and the plant pick up **Delivery form** (`delivery_form`).
  - Quotation `page.tsx`: renders the same `SaleDocumentList` so **every** order document (PO,
    closing docs, unsigned delivery docs, plant delivery form, billing statement, final payment,
    proof of delivery) is visible/downloadable on the quotation tab too.
  - `batch-document-list.tsx` (quotation per-batch mirror): now also shows each batch's **Proof of
    delivery** (`b.pod`) and plant **Delivery form**.
  - Client-restricted (shop-floor) users are already blocked from the quotation page, so no viewer
    gains new document access. Typecheck + lint clean.

## 2026-08-08 · Fulfilment-mode selector — broaden who can change it
- **Owner-requested:** the Phase 2 fulfilment selector (Delivery / Office pick up / Plant pick up)
  should be pressable by **Sales, Admin, Payment Approver or Engineer** — previously only the admin
  or the order's own preparer (salesperson) could change it.
- **Fix:** `canSetMode` (order page) is now `adminViewer || ((isSalesViewer || payment_approver) &&
  pickupWindowOpen)` — i.e. Sales/Engineer/Payment Approver within the Phase 2 window, admin any
  time. The `setFulfillmentMode` server action gate matches: `isAdmin || isSalesActor ||
  canEnableBatchDelivery` (= Sales / Engineer / Payment Approver / admin). Same role set already
  used by the multiple-batch toggle, so the two are consistent. The Phase-2-window guard for
  non-admins is unchanged. **No P&L touched.** Typecheck + lint clean.

## 2026-08-08 · From-stock DELIVERY release → 3-step (Warehouse → Plant Manager → Sales)
- **Owner-requested:** revise the from-stock **Delivery** release choreography. It was a 2-step
  flow (Plant Manager "Release from Stock" → Sales "Release from Stock & Notify Client", PR #259).
  New spec: **(9)** the **Warehouse** presses **"Release From Stock"** → **(10)** the **Plant
  Manager** approves and presses **"Quality & Quantity Approved"** → **(11)** **Sales** informs the
  client and presses **"Release from Stock & Notify Client"**. Delivery's release now mirrors plant
  pick up's (Warehouse releases → Plant Manager approves) plus a Sales-notify tail before Phase 5.
- **Changes:** `pendingStep` delivery/stockOnly branch now steps Warehouse `stock_released` →
  Plant Manager `stock_release_approved` → Sales `client_notified` (`order-workflow.ts`).
  `releaseOrderFromStock` releaser for delivery = Warehouse (was Plant Manager); `confirmStockRelease`
  is now the Plant Manager approval for both delivery & plant pick up (plant advances to Phase 5,
  delivery stamps `stock_release_approved` and waits); new `notifyStockReleaseClient` = the Sales
  client-notify that advances a delivery order to Phase 5 (`orders/actions.ts`). `stock-release.tsx`
  renders the 3rd stage for delivery; `page.tsx` perms: `canReleaseStock` = Warehouse (non-office),
  `canConfirmRelease` = Plant Manager, new `canNotifyRelease` = Sales. Office pick up (1-step) and
  plant pick up (2-step) unchanged. **No P&L touched.** Typecheck + lint clean.

## 2026-08-08 · From-stock release picker — show the full variant + auto-match from the quotation
- **Owner-requested:** in the stock-release matcher, an Office-supplied line (e.g. "AlphaAir Duct
  Canvass Connector · Silicone · Per meter") showed only "AlphaAir Duct Canvass Connector" — the
  **material (Silicone) was dropped**, and the line wasn't auto-matched to a stock item.
- **Fix:** `orderStockLines` (Office-supplied branch) now names the line from the salesperson's full
  **descriptionSnapshot** (flattened, brand-prefixed when missing) instead of `productLabel`
  (brand+type+model). So the release line shows the full variant, mirroring the quotation, and the
  fuller name lets the picker's auto-matcher (`autoMatchId`, substring/token match) select the
  correct stock item automatically. **No P&L math changed** — `orderStockLines` only feeds the
  release-picker display/matching (`isStockOnlyOrder` only checks its count). `department-pnl.ts`.
  Typecheck + lint clean.

## 2026-08-08 · Fix: server error uploading the final-payment proof (perms mismatch)
- **Bug:** uploading the Final payment proof (or Billing statement / closing docs) failed with the
  masked production error "An error occurred in the Server Components render…". Cause: the order
  card shows the upload affordance to any **sales viewer** (`canEditCloseDocs = canFile ||
  isSalesViewer`, which includes the SALES/ENGINEER roles), but the server gate `loadForCloseDoc`
  only allowed **admin / preparer / accounting** for those keys — so a Sales/Engineer who isn't the
  order's preparer saw the button and got a (production-masked) server rejection.
- **Fix:** `loadForCloseDoc` now also allows the sales side (`user.role === "SALES" || "ENGINEER"`)
  to attach any close-doc key **except** the Warehouseman's `delivery_form` — matching the UI's
  upload affordance. `orders/actions.ts`. Typecheck + lint clean.

## 2026-08-08 · Workflow consistency sweep — messages / banners / designations / trail
- **Owner-requested:** make every message, notification and alarm consistent across the whole
  sourcing × fulfilment matrix. Audited via 3 parallel review agents (single-batch text,
  multi-batch tables, notifications/designations/stale wording).
- **Real content fix:** the Plant-Manager quality-check step told **plant-pickup** orders their
  goods "are transferred to the office" — corrected to "released for pick up at the plant"
  (`fulfillment-actions.tsx`).
- **Designations + audit trail now mode-aware** (`orders/[id]/page.tsx`): `APPROVAL_DESIGNATION`
  and the `fTrail` labels reused the same stage keys with the wrong role for plant/office pickup.
  Now: office-pickup `qa_tested` → 2nd Quality Inspector; plant-pickup `qa_transferred` →
  Warehouse ("Delivery form made"), `qa_sales_checked` → Plant Manager ("Delivery approved"),
  `delivered` → Warehouse; from-stock plant-pickup `client_notified` → Plant Manager; pickup
  `delivered`/`delivery_confirmed` trail rows say "Picked up" / "Pick up confirmed".
- **Banner ↔ button alignment** (`order-workflow.ts`): the qaPlantCheck "waiting for" banner is
  now "Quality & Quantity Approved" on both paths (matches the button); the stock-release and
  `delivered` banners match the button casing/wording; from-stock quality-test wording
  consistently says "quality & quantity".
- **Multi-batch table casing** (`delivery-multibatch.ts`): step labels Title-cased to match the
  single-batch buttons (Transferred to Office, Quality & Quantity Approved/Re-Checked/Checked);
  bought-in office-pickup delivered label aligned to "Approve POD — successful pick up".
- **Stale comments/docstrings** refreshed (office pickup = from-stock **or bought-in**;
  `engineerApprovesStock` marked vestigial; stock-release button casing standardised).
- P&L untouched. Typecheck + lint clean. (Low-value cosmetic items — a couple of `done`-string
  and coarse orders-list stage labels — left as-is.)

## 2026-08-08 · Bought-in (Bought to Supplier) workflows — Delivery + Office pick up
- **Owner-requested (frozen Phase 5, owner-approved):** the bought-in Phase 5 is shorter than
  produced/from-stock — a bought-in order has **no plant quality steps**. After Final Payment
  Confirmed it goes straight to **Transferred to Office (Logistics) → Quality & Quantity Checked
  (Sales) → Save Documents & Approve Delivery → …**. Also **enables Office pick up** for bought-in
  orders (previously from-stock only).
- **Skip mechanism:** `confirmFinalPayment` lands a **bought-in** order on `qa_plant_checked`
  (instead of `final_pay_cleared`), skipping the quality-test + plant-QC stages; the normal
  `qa_plant_checked → Transfer → qa_transferred → Sales QC` path then runs. Works for both bought-in
  **delivery** and **office pick up** (office pickup's `qa_tested` shortcut is naturally bypassed).
- **Labels:** the Sales QC button/step reads **"Quality & Quantity Checked"** (not "Re-Checked")
  for bought-in; `pendingStep` `qa_transferred` action + the fulfilment trail label are bought-in
  aware; the `qa_plant_checked` stage label shows **"For transfer to office"** for bought-in
  (it's a transient pre-transfer landing). Step-7 button kept "Documents Checked" (owner: leave as is).
- **Office pick up for bought-in:** `availableModes` adds `office_pickup` for `boughtInOnly`;
  `setFulfillmentMode` / `setOfficePickup` guards widened. Phase 2 stays the bought-in PO flow
  (BoughtInProduction); Phase 5 uses the office-pickup tail (Sales uploads proof of pick up / surrenders).
- **Multi-batch:** new `MULTIBATCH_BOUGHTIN_STEPS` (delivery — drops qa_tested/qa_plant_checked) and
  `MULTIBATCH_BOUGHTIN_PICKUP_STEPS` (office pickup). `mbSteps`/`mbStepDef`/`mbProgress` take a
  `boughtInOnly` flag, threaded through `advanceMultiBatch`, the order page batch views and the My
  Dashboard multi-batch feed.
- **Where:** `order-workflow.ts`, `delivery-multibatch.ts`, `my-dashboard.ts`, `orders/actions.ts`,
  `orders/[id]/page.tsx`, `orders/[id]/fulfillment-actions.tsx`, `orders/page.tsx`. **P&L untouched.**
  Typecheck + lint clean.

## 2026-08-08 · From-stock Phase-2 release — role/order by fulfilment mode + billing upload
- **Owner-requested (frozen Phase 2, owner-approved):** the from-stock stock-release
  choreography now differs by fulfilment mode (the plant and office are far apart, so who
  releases differs). Replaces the old single "PM approves → Warehouse releases → auto-notify".
  - **Delivery:** Plant Manager **Release from Stock** → Sales **Release from Stock & Notify Client**.
  - **Office pick up:** Sales **Release from stock & notify client** (one step — was the Engineer).
  - **Plant pick up:** Warehouse **Release From Stock** → Plant Manager **Quality & Quantity Approved**.
- **New `stock_released` stamp** marks the physical release (inventory deducted). Two actions:
  `releaseOrderFromStock` (step 1 — matches lines + deducts; role by mode; office pickup also
  stamps `client_notified` and advances) and new `confirmStockRelease` (step 2 — delivery: Sales
  → `client_notified`; plant: PM → `stock_release_approved` + `client_notified`; both → Phase 5).
  Replaces `approveStockRelease`. `pendingStep` released/stockOnly rewritten for the 3 modes'
  two-step flow; `StockRelease` UI rewritten (mode-driven labels/roles/awaiting text); order-page
  perms `canReleaseStock` (step 1) + `canConfirmRelease` (step 2) by mode.
- **Billing statement (optional):** new `BillingStatement` upload link (clone of the final-payment
  proof), shown at the final-payment stage (`final_pay_review`/`final_pay_checked`); doc key
  `billing_statement` added to `CLOSE_DOC_KEYS`. Accounting attaches it after release, before final
  payment — same appearance/behaviour as the previous upload links.
- **Notifications/alarms/messages** all derive from `pendingStep`, so the orders-list banner, order
  "waiting for" card, approver alarm and My Dashboard feed update for every role automatically.
  **P&L untouched** per instruction. Payment-cleared button label kept as "Clear payment & release
  from stock" (owner: use that label). Typecheck + lint clean.
- **Still owner-pending:** the produced (Centrifugal/Axial) and bought-items workflows — to be
  uploaded later.

## 2026-08-08 · From-stock plant pick up — Warehouse runs the quality test
- **Owner-requested (frozen Phase 5, owner-approved):** extends the from-stock "Warehouse runs
  the quality & quantity test" rule (#257, delivery) to the **plant pick up** fulfilment mode.
  For a from-stock order (F&B on-hand, e.g. angle corner) collected at the plant, step "Quality
  Tested-Passed" is done by the **Warehouse**; the Plant Manager still approves and the
  Warehouseman still makes the delivery form. **Produced** plant-pickup orders keep Technical
  Head / QI on the quality test (unchanged — the produced workflow is still owner-pending).
- **Where:** `pendingStep` (final_pay_cleared: from-stock — delivery OR plant pickup — → Warehouse
  before the produced plant-pickup Tech-Head/QI branch); `qaTest` action (`fromStock = stockOnly
  && !pickup`, so plant pickup from-stock authorises the Warehouse); order-page `canQaTest` perm;
  new `MULTIBATCH_PLANT_STOCK_STEPS` (plant-pickup steps with `qa_tested` role = warehouse) +
  `mbSteps` returns it for plant_pickup + stockOnly. The FulfillmentActions copy/awaiting
  (via the existing `fromStock` prop) and the `qa_tested` sign-off designation already keyed off
  `stockOnly`, so they cover plant pickup automatically. Typecheck + lint clean.
- **Pending / flagged to owner:** the rest of the three from-stock specs (Delivery / Office pickup
  / Plant pickup) already match the app **except** the Phase-2 stock-release wording (steps 8–10),
  which differs across the specs and from the current two-step flow (Payment Cleared → Plant
  Manager "Approve stock release" → Warehouse "Release from stock" → auto-notify). Awaiting owner
  confirmation before touching frozen Phase 2. **P&L untouched** per instruction.

## 2026-08-08 · From-stock (F&B on-hand) delivery — Warehouse runs the quality test
- **Owner-requested (frozen Phase 5, owner-approved):** for an order fulfilled from Fans &
  Blowers on-hand **stock** (e.g. angle corner), the Phase 5 quality & quantity test (step 15,
  "Quality Tested-Passed") is done by the **Warehouse**; the **Plant Manager** then approves
  (step 16, "Quality & Quantity Approved") and **Logistics** transfers to the office (step 17,
  "Transferred to Office"). Applies to **single-batch and multi-batch delivery**.
- **The gap:** the code lumped from-stock with bought-in as "noProd" and routed both to the
  Office-side actors (Logistics/Sales/Payment Approver). A from-stock item is physically at the
  plant, so it now joins the produced-order path (Plant Manager QC, Logistics transfer) — but
  with the **Warehouse** doing the initial quality test instead of the Technical Head/QI. Only a
  **bought-in** order (never at the plant) keeps the Office-side QA.
- **Single-batch:** `pendingStep` now splits `boughtInOnly = boughtIn && !stockOnly`; from-stock
  → Warehouse test then Plant Manager. `qaTest` / `qaPlantCheck` actions authorise accordingly
  (new `orderSourcingFlags`, replacing `isNoProductionOrder`). Order-page `perms`
  (`canQaTest`/`canQaPlant`), the `FulfillmentActions` copy + "awaiting" roles (new `fromStock`
  prop), the `qa_tested` sign-off designation (→ Warehouse), and the `qa_plant_checked` stage
  label all updated.
- **Multi-batch:** new `MULTIBATCH_STOCK_STEPS` (delivery steps with `qa_tested` role =
  `warehouse`); `mbSteps`/`mbStepDef`/`mbProgress` take an optional `stockOnly`. Threaded through
  `advanceMultiBatch` (auth + progress), the order page's batch views, and the My Dashboard
  multi-batch feed. Produced & bought-in orders and office/plant pick up are unchanged.
- **Where:** `lib/order-workflow.ts`, `lib/delivery-multibatch.ts`, `lib/my-dashboard.ts`,
  `orders/actions.ts`, `orders/[id]/page.tsx`, `orders/[id]/fulfillment-actions.tsx`,
  `orders/page.tsx`. Typecheck + lint clean.

## 2026-08-08 · Zero-rated — Certificate of VAT Exempt/Zero Rated upload
- **Owner-requested:** a zero-rated sale also requires a **Certificate of VAT Exempt/Zero
  Rated**; add an upload slot with the same behaviour as the other closing attachments.
- **New doc key `vat_zero_cert`** (`VAT_ZERO_CERT_DOC` in `sale.ts`). It's appended (required)
  only for zero-rated. Threaded a `zeroRated` flag through the closing-doc helpers —
  `afterPaymentDocTypes`, `plantDocTypes`, `closeDocsState`, `plantCloseState` all take an
  optional `zeroRated` (default false); when set they add the certificate slot and the close
  gate requires it. NOT added to `deliveryUnsignedDocTypes` (the cert has no unsigned pre-
  delivery variant — it's a closing attachment).
- **Plumbed `zeroRated = quote.vatMode === "ZERO_RATED"`** from the order page + quotation
  page/builder down through `CloseDocuments`, `SaleDocumentList`, `FulfillmentActions`,
  `MultiBatchPanel`, `SalePanel`, `BatchDocumentList`. Server gates use it too: `fileDocuments`
  close gate and the multi-batch `delivery_docs` gate in `orders/actions.ts`. Added
  `vat_zero_cert` to `CLOSE_DOC_KEYS` + `MB_DOC_KEYS` so uploads are accepted; Accounting/Sales/
  admin attach it like the other closing docs (no special role gate).
- **Counter sales:** `counterDocSlots` adds the certificate (required) for `ZERO_RATED`;
  `addCounterSaleDoc` already validates against the slot list so the upload is accepted; detail-
  page doc caption updated.
- **Where:** `lib/sale.ts`, `lib/counter-sale.ts`, `orders/actions.ts`, `orders/[id]/`
  (`page.tsx`, `close-documents.tsx`, `fulfillment-actions.tsx`, `multi-batch-panel.tsx`,
  `sale-document-list.tsx`), `quotations/[id]/` (`page.tsx`, `quotation-builder.tsx`,
  `sale-panel.tsx`, `batch-document-list.tsx`), `counter-sales/[id]/page.tsx`. Typecheck + lint
  clean.

## 2026-08-08 · Counter-sale zero-rated + Fans head can't release stock
- **Two owner-requested changes:**
- **(1) Counter sales gains the zero-rated VAT mode** (parity with the quotation builder).
  `CounterSaleVatMode` adds `ZERO_RATED`; new `coerceCounterVatMode` + `COUNTER_VAT_LABEL`
  helpers. Totals: like EXCLUSIVE, the entered price IS the total, 0% VAT (`counterTotals`
  else branch already handled it). Docs (`counterDocSlots`): zero-rated hands over **Sales
  Invoice + Collection Receipt + Delivery Receipt + EWT (BIR 2307)** — same SI/CR/DR as
  inclusive, but the BIR 2307 (EWT) is **not optional** for zero-rated. Dropdown option added
  to the create form and the admin-edit; detail + list badges and the doc description line use
  the new label. Actions coerce all three modes. **Management P&L:** a zero-rated counter sale
  charges **no output VAT** (both `cs.vatMode !== "EXCLUSIVE"` output-VAT checks → `=== "INCLUSIVE"`).
  Files: `lib/counter-sale.ts`, `counter-sales/actions.ts`, `counter-sale-form.tsx`,
  `counter-sale-admin-edit.tsx`, `counter-sales/[id]/page.tsx`, `counter-sales/page.tsx`,
  `management/pnl-actions.ts`.
- **(2) Fans & Blowers head can no longer release from stock** (owner-approved, frozen Phase 2).
  Items manufactured by Fans & Blowers are released from stock by the **Warehouse only** (the
  Fans & Blowers head has no authority). Removed `prod_head_fans` from: the "Release from stock"
  approvers banner (`order-workflow.ts` pendingStep), the release authorization
  (`STOCK_RELEASE_ROLES` in `orders/actions.ts` + its error text), and the UI gate
  (`canReleaseStock` in `orders/[id]/page.tsx`). Updated the user-facing "Awaiting the
  Warehouse to release the stock" wording in `stock-release.tsx`. Plant-Manager/Engineer
  approval step is unchanged. Typecheck + lint clean.

## 2026-08-08 · New VAT presentation — "VAT exclusive zero rated"
- **Owner-requested:** add a 4th VAT presentation to the quotation builder, **VAT
  exclusive zero rated** — the total is the **same figure as VAT inclusive** (the entered
  price IS the total) but the sale is **zero-rated: 0% output VAT** (usually 1% EWT
  withheld). Its closing documents are **Sales Invoice, Collection Receipt, Delivery
  Receipt and EWT** (= BIR 2307).
- **Stored `vatMode = "ZERO_RATED"`** (the column is a free String, default INCLUSIVE — no
  migration). Centralised the mode semantics in `quote.ts`:
  - `vatDisplayBasisIsGross(mode)` → INCLUSIVE & ZERO_RATED show the entered (gross) price
    as the base; the exclusive modes strip VAT (÷1.12).
  - `vatModeAddsVat(mode)` → only EXCLUSIVE_PLUS adds 12% on top.
  - `vatModeChargesOutputVat(mode)` → INCLUSIVE & EXCLUSIVE_PLUS charge output VAT;
    EXCLUSIVE & ZERO_RATED do not.
  - `payableTotal` uses `vatDisplayBasisIsGross` → a zero-rated quote's deal value equals the
    entered price (matches VAT inclusive). Everything computing the deal value flows through
    `payableTotal` (WON amount, dashboards, sales report, customers, finance monitor).
- **Documents:** no Phase-5 change needed — the closing-doc derivation is `vatMode !==
  "EXCLUSIVE"`, so ZERO_RATED already gets the full VAT set (Sales Invoice, Collection
  Receipt, Delivery Receipt, BIR 2307/EWT). Exactly what zero-rated requires.
- **Presentation:** builder dropdown option + totals ("NET AMOUNT (VAT zero-rated)"); the
  quotation **PDF** and **Excel** show the gross figure with a "VAT zero-rated" net label and
  no VAT line; PDF/Excel routes + `quotations/[id]/page.tsx` pass the mode through.
- **Management P&L:** zero-rated books **no output VAT**; because it has no VAT to strip, the
  **full line price is department revenue** (new `saleLineNet` — `lineNetOf` still ÷1.12 for
  the other modes). `markupDiscountNet` / `pnl-detail` use the gross display basis for
  ZERO_RATED (but don't strip VAT from the mark-up/discount, since there is none). New
  `VAT_MODE_LABEL` entry "Zero-rated".
- **Where:** `quote.ts` (helpers + `payableTotal`); `quotation-builder.tsx`, `pdf/quotation-
  pdf.tsx`, `excel/quotation-xlsx.ts` (presentation); `pnl-actions.ts`, `pnl-detail.tsx`
  (output VAT + revenue basis); `quotations/actions.ts` (zod enum), `quotations/[id]/page.tsx`
  + the pdf/excel routes (passthrough). Typecheck + lint clean.
- **Out of scope / flagged:** counter-sales keeps its 2-option INCLUSIVE|EXCLUSIVE model —
  zero-rated wasn't added there (separate channel). Say the word to extend it.

## 2026-08-08 · Closing documents — VAT-appropriate labels everywhere
- **Owner-requested:** the closing-document upload slots should be named by the tax
  treatment (matching the counter-sales taxonomy), and consistently across every place
  they appear (order Phase 5, quotation Sale panel, delivery-docs prep, multi-batch,
  plant pick up):
  - **VAT-inclusive** → **Delivery Receipt** + **Collection Receipt** (plus Sales Invoice
    & BIR 2307).
  - **VAT-exclusive** → **Delivery Form** + **Acknowledgement Form**.
- **Centralised in `sale.ts`:** new `collectionReceiptLabel(vat)` / `deliveryDocLabel(vat)`
  and a `vatLabel()` remapper. `afterPaymentDocTypes` and `deliveryUnsignedDocTypes` now
  relabel the `or_cr_af` slot ("Collection Receipt"/"Acknowledgement Form") and the delivery
  slot (`delivery_receipt`/`unsigned_dr` → "Delivery Receipt"/"Delivery Form") by VAT.
  **Doc keys are unchanged**, so existing uploads stay valid — only the display labels move.
  Every consumer already renders `t.label` from these helpers, so the change propagates
  everywhere with no per-file edits.
- **Plant pick up reconciled:** `plantDocTypes(false)` (VAT-exclusive) now pairs the
  Warehouseman's **delivery form** with an **Acknowledgement Form** (`or_cr_af`) slot — this
  revises the earlier "delivery form alone is enough" so VAT-exclusive plant matches the
  general VAT-exclusive rule (Delivery Form + Acknowledgement Form). VAT-inclusive plant
  relabelled to Collection Receipt + Delivery Receipt. Flagged to owner.
- **Also:** `fulfillment-actions.tsx` plant "Make the delivery form" caption no longer says
  "Delivery Receipt" (VAT-inclusive-specific) — now "prepares and attaches the delivery form".
- **Where:** `sale.ts` (label helpers + `afterPaymentDocTypes`/`deliveryUnsignedDocTypes`/
  `plantDocTypes`); `fulfillment-actions.tsx` (caption). Typecheck + lint clean.

## 2026-08-07 · Plant pick up — VAT-aware documents (delivery form vs closing docs)
- **Owner-requested:** for plant pick up the **Warehouseman's delivery form** is a distinct
  document. **VAT-exclusive** → the delivery form alone is enough to close. **VAT-inclusive**
  → Accounting also makes the Sales Invoice, OR/CR/AF and Delivery Receipt.
- **New `delivery_form` doc slot** (Warehouseman) — the "Make the delivery form" step now
  attaches `delivery_form` (was reusing `delivery_receipt`). `plantDocTypes(vatInclusive)` /
  `plantCloseState(...)` in `sale.ts` encode the requirement (delivery form always; SI/OR/DR
  only for VAT-inclusive; no BIR 2307 per owner).
- **Where:** `sale.ts` (`plantDocTypes`/`plantCloseState`); `actions.ts` (`CLOSE_DOC_KEYS` +
  `MB_DOC_KEYS` gain `delivery_form`; `qaTransfer` requires the delivery form; `fileDocuments`
  + the multi-batch `delivery_docs` gate use the plant/VAT requirement; `loadForCloseDoc`
  lets the Warehouseman attach `delivery_form`); `close-documents.tsx` (plant-aware slots +
  gate — VAT-exclusive shows no accounting slots, closes on the delivery form); `plant-doc-
  step.tsx` (form kind → `delivery_form`); `fulfillment-actions.tsx` + `multi-batch-panel.tsx`
  (plant/VAT doc slots). Typecheck + lint clean.
- **Multi-batch note:** the WH attaches the batch's delivery documents at the make-form step
  (bundled); for VAT-inclusive that includes SI/OR/DR (can split to Accounting later).

## 2026-08-07 · Plant pick up — multi-batch (PR 3 of 3)
- **Feature (owner-approved, frozen Phase 5 multi-batch):** plant pick up can be collected
  in multiple batches; each batch repeats the plant Phase-5 sequence. Reuses the multi-batch
  engine with a plant step variant, alongside delivery and office-pickup variants.
- **`MULTIBATCH_PLANT_PICKUP_STEPS`** (per batch): notify client → payment checked → payment
  confirmed → quality tested (Tech Head/QI) → Plant Manager "Quality & Quantity Approved" →
  **Warehouseman "Make the delivery form"** (`delivery_docs`) → **Plant Manager "Approve
  delivery"** (`delivery_approved`) → **Warehouseman "Upload proof of pick up & mark picked
  up"** (`delivered`) → **Sales "Approve POD"** (`delivery_confirmed`) → Accounting "Confirm
  documents received" → "File documents — batch picked up".
- **Engine generalised:** `mbSteps`/`mbStepDef`/`mbProgress` now take a `MBMode`
  (`delivery | office_pickup | plant_pickup`) instead of an `officePickup` boolean; all
  callers pass `wf.fulfillmentMode`. `advanceMultiBatch` uses the mode. The Warehouseman may
  attach the batch's delivery documents + proof of pick up (`saveMultiBatchDoc` /
  `saveMultiBatchPod` / `removeMultiBatchPod`). `setMultiBatchPickup` now works for any
  pick-up mode. The "Multi-batch pick up" toggle + multi-mode card + `MultiBatchPanel`
  relabelling now cover plant pickup (`isPickupMode = office || plant`).
- **Known simplification:** in multi-batch the "Make the delivery form" step bundles the
  batch's delivery documents (SI/OR/DR), whereas single-batch splits DR-at-make-form from
  SI/OR-at-close. Functional; can refine if the owner wants the split per batch.
- Typecheck + lint clean.

## 2026-08-07 · Plant pick up — single-batch Phase 5 + 3-way selector (PR 2 of 3)
- **Feature (owner-approved, frozen Phase 2/5):** adds the **plant pick up** handover mode
  (client collects at the plant). Per `docs/plant-pickup-design.md` + owner confirmations:
  delivery form = the Delivery Receipt (Warehouseman attaches it), Make-form and
  Approve-delivery are two steps, and from-stock plant pickup uses the same QA roles as
  produced.
- **3-way selector** replaces the old office-pickup on/off toggle on the Phase 2 card:
  **Delivery · Office pick up · Plant pick up** (`FulfillmentModeSelector` +
  `setFulfillmentMode`). Options gated by contents: office pick up = from-stock; plant pick
  up = not bought-in-only. Admin can change any time; a non-admin only before the order
  leaves Phase 2.
- **Plant pick up Phase 5 (single-batch)** — mapped onto existing stages with plant labels/
  roles: QA test (Tech Head/QI) `qa_tested` → Plant Manager "Quality & Quantity Approved"
  `qa_plant_checked` → **Warehouseman "Make the delivery form"** (attach DR) `qa_transferred`
  → **Plant Manager "Approve Delivery"** `qa_sales_checked` → **Warehouseman "Upload form +
  proof of pick up"** `delivered` → **Sales "Approve POD – Successful Pick Up"**
  `delivery_confirmed` → **Accounting "Confirm Documents Received"** (skips surrender)
  `docs_received` → File. All gated on `fulfillmentMode === "plant_pickup"`.
- **Where:** `order-workflow.ts` (`pendingStep` plant branches + `plantPickup` arg; 4 callers
  updated), `actions.ts` (`qaTest`/`qaPlantCheck`/`qaTransfer`/`qaSalesCheck`/`markDelivered`/
  `confirmDocsReceived` plant branches; `loadForCloseDoc` allows Warehouseman for DR/POD; new
  `setFulfillmentMode`), `page.tsx` (plant-aware perms; the selector; header badge shows the
  mode), `fulfillment-actions.tsx` (plant Phase-5 UI), new `plant-doc-step.tsx` +
  `fulfillment-mode-selector.tsx`. The old `office-pickup-toggle.tsx` is now unused.
- **Notes:** typecheck + lint clean; the build compiles (the only failure is prerendering an
  unrelated Supabase-env page). Plant **multi-batch** is PR 3. Single-batch plant pickup on a
  from-stock order still uses the normal two-step stock release in Phase 2 (fine).

## 2026-08-07 · Fulfilment mode — enum refactor (plant pickup PR 1 of 3)
- **Refactor (no behaviour change), per `docs/plant-pickup-design.md`:** introduced
  `wf.fulfillmentMode: "delivery" | "office_pickup" | "plant_pickup"` as the source of
  truth for the handover mode, in preparation for adding **plant pick up**.
  - `src/lib/order-workflow.ts` — new `FulfillmentMode` type + `fulfillmentMode` field on
    `OrderWorkflow`; coerce reads the stored enum, falling back to the legacy `officePickup`
    boolean (so pre-enum orders keep working). `officePickup` is now **derived**
    (`=== "office_pickup"`) so all existing office-pickup call sites read unchanged.
  - `src/app/(app)/orders/actions.ts` — `setOfficePickup` now writes `fulfillmentMode`
    instead of the boolean.
- **Zero behaviour change** — legacy data coerces identically; the ~30 `wf.officePickup`
  reads still work via the derived field. Sets up PR 2 (plant single-batch + 3-way selector)
  and PR 3 (plant multi-batch).

## 2026-08-07 · Office pickup — toggle label reads "On - Office pick up / Off - Delivery"
- **Owner-requested:** the Phase 2 `OfficePickupToggle` label now reads
  **"On - Office pick up / Off - Delivery"** (was "Office pick up"/"Office pick up?"), so
  both toggle positions are self-explanatory. The header badge and the read-only tag keep
  saying "Office pick up" — they're status indicators shown only when pickup is on, where
  an on/off legend would be meaningless.
- **Also removed** the now-redundant caption "Client collects at the office instead of
  delivery." from the Phase 2 toggle box (the toggle label already says it).
- **Where:** `src/app/(app)/orders/[id]/office-pickup-toggle.tsx`,
  `src/app/(app)/orders/[id]/page.tsx`.

## 2026-08-07 · Office pickup — multi-batch pick up (client collects in batches)
- **Feature (owner-requested, frozen Phase 5 multi-batch):** an office-pickup order can be
  picked up in **multiple batches**; each batch repeats the pickup Phase-5 sequence (the
  owner's steps 12–19). Reuses the existing multi-batch **delivery** engine with a pickup
  step variant — the normal multi-batch delivery flow is unchanged (all gated on
  `wf.officePickup`).
- **Per-batch pickup sequence** (`MULTIBATCH_PICKUP_STEPS`): notify client (batch ready
  for pick up) → payment checked (collects partial payment) → payment confirmed → quality
  tested (**2nd Quality Inspector**) → save documents & approve pick up (Accounting) →
  **Approve POD — successful pick up** (**Sales**; uploads the proof of pick up + approves
  in one combined step, matching the single-pickup flow) → documents surrendered
  (**Sales**) → confirm documents received (Accounting) → file documents — batch picked up
  (Accounting). **Skips** the delivery-only plant-QC → transfer → Sales-2nd-QC. Shares step
  KEYS with the delivery list; the combined POD+approve step reuses the `delivered` key so
  the POD gate, delivered-qty tracking and close trigger work unchanged.
- **Toggle** (`MultiBatchPickupToggle` + `setMultiBatchPickup`): a single "Multi-batch pick
  up" toggle. **Admin** can turn it on/off any time; a **non-admin** (salesperson) can turn
  it ON but **not off** — once on, only an admin can turn it off (enforced server-side).
  Turning on sets `batchDeliveryEnabled` + `deliveryMode: "multi"`.
- **Where:**
  - `src/lib/delivery-multibatch.ts` — `MULTIBATCH_PICKUP_STEPS`; `mbSteps(officePickup)`;
    `mbStepDef`/`mbProgress` gained an `officePickup` arg.
  - `src/app/(app)/orders/actions.ts` — `advanceMultiBatch` passes `wf.officePickup`;
    `saveMultiBatchPod`/`removeMultiBatchPod` allow **Sales** for pickup; new
    `setMultiBatchPickup`.
  - `src/lib/my-dashboard.ts` — batch `mbProgress` passes `wf.officePickup`.
  - `src/app/(app)/orders/[id]/page.tsx` — batch step-views use `mbSteps(officePickup)`;
    the pickup toggle card + pickup-aware multi-mode card; `MultiBatchPanel` gets
    `officePickup`.
  - `src/app/(app)/orders/[id]/multi-batch-panel.tsx` — `officePickup` prop relabels
    "delivery" → "pick up".
  - `src/app/(app)/orders/[id]/multi-batch-pickup-toggle.tsx` — NEW.
- **Combined per-batch POD step (owner-requested):** the proof-of-pick-up upload and the
  POD approval are now **one** Sales step per batch (the `delivered` step relabeled
  "Approve POD — successful pick up"; the separate `delivery_confirmed` step was dropped
  from the pickup list) — matching the single-pickup flow. No other engine change needed.

## 2026-08-07 · Inquiries list — show the WON amount
- **Owner-requested:** the Inquiries list now shows the **won amount** under the status
  badge for any inquiry with a confirmed (won) quotation. Amount = sum of
  `payableTotal(q)` over the inquiry's confirmed quotations — the **same basis as the WON
  sales report** (`isSaleConfirmed(saleFromClassification(...))`), so the two reconcile.
- **Where:** `src/app/(app)/inquiries/page.tsx` (query now selects each quotation's
  `total/discountPct/vatMode/currency/classification`; computes `wonAmount` + `currency`
  per row) and `src/app/(app)/inquiries/inquiries-table.tsx` (renders the amount in
  emerald under the badge when `wonAmount > 0`).

## 2026-08-07 · Office pickup — "Pick Up" button wording in Phase 5
- **Owner-requested label change (pickup only):**
  - "Save Documents & Approve Delivery" → **"Save Documents & Approve Pick Up"**
    (`DeliveryDocsForm` gained an `officePickup` prop; passed through from
    `fulfillment-actions.tsx`; the normal delivery flow keeps "…Approve Delivery").
  - "Approve POD - Successful Delivery" → **"Approve POD - Successful Pick Up"**
    (`PickupPodForm` is pickup-only, changed directly — button + enable hint).

## 2026-08-07 · Office pickup — one-step "Release from Stock and Notify Client"
- **Feature (owner-requested, frozen Phase 2 stock-release):** when the **Office pick up**
  flag is on, the from-stock Phase-2 panel collapses the normal two steps (Plant
  Manager/Engineer **approve** → Warehouse **release**) into a **single** action:
  **"Release from Stock and Notify Client"**, pressed by the Plant Manager / Engineer
  (in-house duct hardware only) / admin. It picks the stock item(s), deducts inventory,
  and advances straight to final payment (client notified) — then Accounting issues the
  billing statement (skippable) and the client makes the final payment as before.
- **Gated on `officePickup`** — the normal from-stock flow keeps its two steps unchanged.
- **Refinements (owner-requested):**
  - The pickup release is the **Engineer's** action alone — **not** the Plant Manager.
    `releaseOrderFromStock` (pickup branch) gates on Engineer / admin only; `pendingStep`
    returns `{ roles: [], engineer: true }` so the "waiting for" banner, My Dashboard,
    the orders list and the approver alarm all show **Engineer** only; the panel wording
    is "Awaiting the Engineer to release from stock and notify the client"; the
    Phase-2 approve gate (`canApprove`) drops Plant Manager for pickup.
  - **Toggle-lock policy:** an **admin** can flip Office pick up on/off at any time; a
    **non-admin** (salesperson) can set it only while the order is still in Phase 2
    (`stageIndex(wf.stage) <= "released"`), after which it locks for them (they see the
    read-only tag). `canSetPickup` = `stockOnly && (admin || (preparer && pickupWindowOpen))`.
  - **Normal (non-pickup) from-stock release is now Plant-Manager-only** — the mirror of
    the pickup rule, so the two workflows partition cleanly: **Engineer → office pickup**,
    **Plant Manager → normal from-stock**. This **supersedes #241/#243** (which had let an
    Engineer approve normal from-stock release for duct hardware). `approveStockRelease`
    now gates on Plant Manager / admin only; `pendingStep` drops the `engineer` flag from
    the normal approve step (so the banner / My Dashboard / orders list / alarm show
    **Plant Manager** only); `StockRelease` wording is "Awaiting Plant Manager approval";
    the Phase-2 `canApprove` for non-pickup drops the Engineer. (`isDuctHardwareStockOnly`
    import removed from `actions.ts`; `engineerApprovesStock` is now unused by `pendingStep`
    but still passed by callers.)
- **Where:**
  - `src/app/(app)/orders/actions.ts` — `releaseOrderFromStock` now branches on
    `wf.officePickup`: for pickup it gates on Plant Manager / Engineer(duct-hardware) /
    admin and does NOT require a prior approval stamp; it stamps both
    `stock_release_approved` and `client_notified`. Normal flow still needs the Warehouse
    role + prior approval.
  - `src/lib/order-workflow.ts` — `pendingStep` "released" case returns a single
    "Release from stock & notify client" step for pickup orders.
  - `src/app/(app)/orders/[id]/stock-release.tsx` — `officePickup` prop; single combined
    button that opens the stock picker; shared `release()` helper.
  - `src/app/(app)/orders/[id]/page.tsx` — passes `officePickup` to `StockRelease`.

## 2026-08-07 · Office pickup workflow — STEP 2 built (from-stock, pickup Phase 5)
- **Feature (owner-approved, frozen Phases 1/2/5):** when the **Office pick up** flag is
  on, the order follows a from-stock pickup path. Confirmed with the owner: office pickup
  is **from-stock only** (reuses the existing release-from-stock spine, which already
  skips Phase 2 production and jumps to final payment), and only the **Phase-5 tail**
  differs. The normal (non-pickup) flow is **not modified** — every change gates on
  `wf.officePickup`.
- **Pickup Phase-5 divergences (vs the normal from-stock flow):**
  - QA test performed by the **2nd Quality Inspector** (`quality_inspector_2`) — added to
    the `qaTest` gate + `canQaTest` perm + UI wording when pickup.
  - **Skips** plant-QC → transfer → Sales-2nd-QC: `prepareDeliveryDocs` accepts stage
    `qa_tested` when pickup (→ `delivery_docs_ready`), and the UI shows the delivery-docs
    form straight after the quality test.
  - **Sales** uploads the proof of pick up AND approves in one step — new action
    `approvePickupDelivery` (delivery_docs_ready → delivery_confirmed, requires the pod
    file) + new `PickupPodForm` component (mirrors `DeliveredForm`, Sales-facing).
  - **Sales** surrenders the signed docs (not Logistics): `surrenderDeliveryDocs` gates
    on Sales when pickup.
  - `loadForCloseDoc` now also lets **Sales** attach the `pod` slot (proof of pick up).
  - Confirm-received → file → commission are reused unchanged.
- **Where:**
  - `src/app/(app)/orders/actions.ts` — `setOfficePickup` now rejects non-from-stock
    orders; `qaTest`, `prepareDeliveryDocs`, `surrenderDeliveryDocs`, `loadForCloseDoc`
    gained `officePickup` branches; new `approvePickupDelivery`.
  - `src/lib/order-workflow.ts` — `pendingStep` gained an `officePickup` arg and pickup
    branches for `final_pay_cleared` / `qa_tested` / `delivery_docs_ready` /
    `delivery_confirmed`. All 4 callers (`pending-approvals.ts`, `my-dashboard.ts`,
    orders list `page.tsx`, order `page.tsx`) pass `wf.officePickup`.
  - `src/app/(app)/orders/[id]/page.tsx` — `canSetPickup` now also requires `stockOnly`;
    `canQaTest` includes `quality_inspector_2` for pickup; passes `officePickup` to
    `FulfillmentActions`.
  - `src/app/(app)/orders/[id]/fulfillment-actions.tsx` — `officePickup` prop; pickup
    branches for the QA-test / qa_tested / delivery_docs_ready / delivery_confirmed steps.
  - `src/app/(app)/orders/[id]/pickup-pod-form.tsx` — NEW.
- **Progress bar tidied:** the top stage-progress chips now hide the skipped stages
  (`qa_plant_checked` / `qa_transferred` / `qa_sales_checked` / `delivered`) for a pickup
  order (filtered `ORDER_STAGES` when `officePickup`; done/current computed against the
  filtered list). Normal flow shows all chips as before.
- **Scope note:** office pickup is a **single** fulfilment pass (the correct spec has no
  multi-batch; the multi-batch mention belonged to the discarded plant-pickup paste).

## 2026-08-07 · "Office pick up" flag on Phase 2 (step 1 of 2 — flag + tag only)
- **Feature (owner-requested):** an **Office pick up** toggle on the Phase 2 card marks
  an order as collected by the client at the office instead of delivered. **Step 1
  only** (per owner): this **persists the flag and shows a tag** — it does **NOT** yet
  change any Phase 5 delivery logic. Non-destructive / reversible.
- **Where:**
  - `src/lib/order-workflow.ts` — `OrderWorkflow` gained `officePickup?: boolean`,
    coerced from the stored `wf` blob (mirrors `batchDeliveryEnabled`).
  - `src/app/(app)/orders/actions.ts` — new `setOfficePickup(quotationId, enabled)`
    server action, gated on `canManageMultiDelivery` (order's salesperson or admin).
  - `src/app/(app)/orders/[id]/office-pickup-toggle.tsx` — new client toggle
    (mirrors `batch-delivery-toggle.tsx`, `Store` icon).
  - `src/app/(app)/orders/[id]/page.tsx` — derives `officePickup` / `canSetPickup`;
    renders an amber "Office pick up" badge in the order header and a toggle/tag box at
    the top of the Phase 2 card (toggle for Sales/admin, read-only tag for others).
- **Note on frozen areas:** the Phase 2 card is a frozen area — the owner explicitly
  approved adding this checkbox in-conversation. Only additive UI + a new flag were
  added; no existing Phase 2 job-order logic was changed.
- **STEP 2 — office-pickup Phase-5 variant: DONE** (see the next entry below).

## 2026-08-07 · Approval alarm + dashboard now deep-link to the pending phase
- **Feature (owner-requested):** Tapping the flashing "Approval needed" pop-up now
  navigates straight to the order, scrolled to the pending phase card — instead of
  just silencing. My Dashboard's pending order tasks link to the same phase anchor.
- **Behaviour (per owner):** the pop-up auto-jumps to a single order (the most recent
  of those waiting) via a "Go to order {code}" button; other waiting orders are noted
  ("+N more — see My Dashboard"). A separate "Dismiss" button (and tapping outside /
  any key) silences without navigating.
- **Where:**
  - `src/lib/order-workflow.ts` — new `phaseAnchor(stage)` → "phase-1|2|5" (order
    stages only ever sit in Phase 1/2/5).
  - `src/lib/pending-approvals.ts` — `PendingApproval` gained `anchor`; the API
    (`/api/pending-approvals`) passes it through.
  - `src/components/approver-alarm.tsx` — navigation on tap (useRouter), Escape /
    backdrop = dismiss, card tap doesn't dismiss.
  - `src/app/(app)/orders/[id]/page.tsx` — `id="phase-1|2|5"` + `scroll-mt-24` on the
    Phase 1 / 2 / 5 cards (anchor targets; frozen cards, presentational only).
  - `src/lib/my-dashboard.ts` — order task `href` now includes `#phase-N`.
- **Notes:** hash-scroll uses the app's existing pattern (e.g. `/inventory#inv-items`).
  Multi-batch Phase 5 orders fall back to the top of the order page (no separate anchor).
- **Pending:** none.

## 2026-08-07 · Engineer stock-release approval limited to duct hardware (refines #241)
- **Change (owner-approved, frozen Phase 2):** #241 let an Engineer approve ANY from-stock
  release. Per owner, restrict that: an Engineer may approve only when every from-stock line
  is in-house duct hardware — **Duct Angle corner, TDC Cleat, S-clip, C-clip**. If the order
  has any Office-supplied resale stock (AlphaAir, Vent Cap), only the Plant Manager (or admin)
  may approve. Plant Manager/admin still approve everything.
- **New helper:** `isDuctHardwareStockOnly(items)` in `src/lib/department-pnl.ts` — true when
  all from-stock lines classify as `isDuctHardware` (reuses the existing classifiers).
- **Where:** server gate `approveStockRelease` (`actions.ts`) now loads items first and gates
  the Engineer on `isDuctHardwareStockOnly` (clear error otherwise); UI `canApprove` +
  `engineerEligible` wording on the Phase 2 card (`page.tsx`, `stock-release.tsx`); and
  `pendingStep(wf, stockOnly, engineerApprovesStock)` gained a 3rd flag so the `engineer`
  approver flag (banner / dashboard / alarm) is set only for duct-hardware-only orders. All
  four `pendingStep` callers updated (`orders/[id]/page.tsx`, `orders/page.tsx`,
  `my-dashboard.ts`, `pending-approvals.ts`).
- **Pending:** none.

## 2026-08-07 · "Waiting for" for from-stock orders now routes to Warehouse, not the PO step
- **Bug:** On a from-stock order, the Phase 2 "WAITING FOR / APPROVERS" banner (and the
  order-list hint, My Dashboard tasks, and approval alarms) showed "Prepare & process the
  Purchase Order — Purchaser / Technical Head". A from-stock order has no PO; it's released
  from stock by the Warehouse. So the wrong roles were shown and alarmed.
- **Cause:** `pendingStep(wf)` in `src/lib/order-workflow.ts` only saw job-order content;
  a from-stock order has none, so it was treated as bought-in (the PO path). It couldn't
  tell stock-only from bought-in because that distinction lives in the quotation lines.
- **Fix (owner-approved, touches frozen Phase 1/2 routing — display only, no stage/gate
  change):** `pendingStep(wf, stockOnly)` gained an optional flag. For a stock-only order at
  the `released` stage it now returns: not-yet-approved → "Approve stock release" (Plant
  Manager or Engineer), approved → "Release from stock" (Warehouse / Fans & Blowers head).
  Added an `engineer` flag to `PendingStep` (mirrors `sales`). All four callers pass the
  flag and honour the engineer owner: `orders/[id]/page.tsx`, `orders/page.tsx`,
  `src/lib/my-dashboard.ts`, `src/lib/pending-approvals.ts` (the last two now include
  quotation `items` to detect stock-only).
- **Pending:** none.

## 2026-08-07 · Phase 2 stock-release: Engineer can approve too (alongside Plant Manager)
- **Change (owner-approved, frozen Phase 2):** The "For stock release" approval gate
  on a from-stock order now accepts the **Engineer** base role in addition to the
  Plant Manager (and admin). Requested explicitly by the owner.
- **Where:** server gate `approveStockRelease` in `src/app/(app)/orders/actions.ts`
  (added `user.role === "ENGINEER"`), UI gate `canApprove` in
  `src/app/(app)/orders/[id]/page.tsx`, and the wording in
  `src/app/(app)/orders/[id]/stock-release.tsx` ("Awaiting Plant Manager or Engineer
  approval…").
- **Note:** "Engineer" is a base app role (SALES/ENGINEER/ADMIN), not a workflow role —
  hence `user.role === "ENGINEER"`, not a `WorkflowRoleKey` check.
- **Pending:** none.

## 2026-08-07 · Purchasing draft-PO no longer wiped by auto-refresh — PR #239 (merged)
- **Bug:** In the Purchaser role, building a combined PO could lose everything
  typed (lines, quantities, prices, ticked requests, supplier/EWT details) the
  moment a notification arrived.
- **Cause:** The draft lived only in React state. The Purchasing page auto-refreshes
  every 8s and on window focus; when another user acted on a pending request (the
  event that fires the notification), it dropped out of the recomputed list, which
  unmounted the draft form. No server-side deletion was involved.
- **Fix:** Snapshot the selected requests into state when the build starts and drive
  the form from that snapshot; keep the builder mounted while building; keep the
  combine workspace mounted on the builder tab even when the pending list momentarily
  empties. Files: `src/app/(app)/purchasing/combined-purchasing.tsx`,
  `src/app/(app)/purchasing/purchasing-workspace.tsx` (frozen Phase 4 — changed only
  to fix the reported bug).
- **Pending:** Optional follow-up — pause the auto-refresh while a PO form is open,
  so the list can't shift under an active edit at all.

## 2026-08-07 · Purchaser can delete stock items — PR #238 (merged)
- Added a delete control for stock items in the Purchaser role.
- **Pending:** none.
