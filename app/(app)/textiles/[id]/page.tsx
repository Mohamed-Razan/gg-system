import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { computeInvestment, investmentInclude, saleSummary, OWNER_PCT, INVESTOR_PCT } from "@/lib/calc";
import { dateStr, lkr, num } from "@/lib/format";
import { StatusBadge } from "@/app/StatusBadge";
import { ActionForm } from "@/app/ActionForm";
import { ConfirmButton } from "@/app/ConfirmButton";
import { DeleteButton } from "@/app/DeleteButton";
import { CashEntryForm } from "@/app/CashEntryForm";
import { Progress, Section, Stat, SubHeading } from "@/app/ui";
import {
  addCashEntry, addCost, addSalePayment, closeInvestment, deleteCashEntry,
  deleteCost, deleteInvestment, deleteSale, deleteSalePayment,
  reopenInvestment, updateTextileInvestment, updateTextileItem, addTextileItem, deleteTextileItem,
} from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function InvestmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await db.investment.findUnique({
    where: { id },
    include: {
      ...investmentInclude,
      items: { orderBy: { createdAt: "asc" } },
      costs: { orderBy: { date: "asc" } },
      sales: { orderBy: [{ date: "desc" }, { createdAt: "desc" }], include: { lines: true, payments: { orderBy: { date: "asc" } } } },
      cashEntries: { orderBy: { date: "asc" } },
    },
  });
  if (!inv || inv.kind !== "TEXTILE") notFound();
  const c = computeInvestment(inv);
  const closed = inv.status === "CLOSED";
  const itemName = new Map(inv.items.map((i) => [i.id, i.code ? `${i.code} ${i.name}` : i.name]));
  const today = new Date().toISOString().slice(0, 10);
  const canSell = !closed && inv.items.length > 0;

  return (
    <div className="space-y-6">
      <Link href="/textiles" className="no-print inline-block text-sm text-choc-500 hover:underline">← Textiles</Link>

      {/* Header */}
      <div className="card bg-linear-to-br from-white to-choc-50">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-extrabold tracking-tight text-choc-900 sm:text-3xl">{inv.code}</h1>
              <StatusBadge status={inv.status} />
            </div>
            <p className="mt-1 text-sm text-choc-600">
              Investor: <b className="text-choc-900">{inv.investorName}</b>{inv.investorCode && <span className="text-choc-500"> ({inv.investorCode})</span>}
            </p>
            {inv.description && <p className="mt-0.5 text-sm text-choc-500">{inv.description}</p>}
          </div>
          <div className="no-print grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {canSell && (
              <Link href={`/textiles/${inv.id}/sales/new`} className="btn-primary col-span-2 sm:col-span-1">+ Add Sale</Link>
            )}
            <Link href={`/textiles/${inv.id}/statement`} className="btn-secondary"><span className="sm:hidden">Statement</span><span className="hidden sm:inline">Investor statement</span></Link>
            {closed ? (
              <ConfirmButton action={reopenInvestment.bind(null, inv.id)} label="Reopen" message="Reopen this investment?" className="btn-secondary w-full" />
            ) : (
              <ConfirmButton action={closeInvestment.bind(null, inv.id)} label="Close manually" message="Close this investment now (remaining stock is written off)?" className="btn-secondary w-full" />
            )}
          </div>
        </div>
      </div>

      {/* Profit summary */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Total cost" value={lkr(c.totalCost)} sub={`Purchase ${lkr(inv.purchaseCost)} + extras ${lkr(c.extraCosts)}`} accent="bg-choc-400" />
        <Stat label="Total sales" value={lkr(c.revenue)} sub={`${num(c.remainingPieces)} of ${num(c.totalPieces)} pcs left`} accent="bg-amber-400" />
        <Stat label={closed ? "Total profit (final)" : "Net so far"} value={lkr(c.profit)} tone={c.profit >= 0 ? "good" : "bad"} sub={`Profit on sold stock: ${lkr(c.profitOnSold)}`} />
        <Stat
          label={`Investor profit ${INVESTOR_PCT * 100}%`}
          value={closed ? lkr(c.investorShare) : "—"}
          tone={closed ? (c.investorShare >= 0 ? "good" : "bad") : undefined}
          sub={closed ? `Owner ${OWNER_PCT * 100}%: ${lkr(c.ownerShare)}` : "Shown when the investment is closed"}
          accent="bg-choc-300"
        />
        <Stat label="Investment amount" value={lkr(c.investmentBalance)} sub={`Received ${lkr(c.investmentReceived)} − paid back ${lkr(c.investorPaidTotal)}`} accent="bg-choc-600" />
        <Stat label="Cash balance" value={lkr(c.cashBalance)} tone={c.cashBalance >= 0 ? "good" : "bad"} sub="All cash in − all cash out" />
        <Stat label="Outstanding credit" value={lkr(c.receivable)} tone={c.receivable > 0 ? "bad" : undefined} sub={`Collected so far: ${lkr(c.salesCollected)}`} accent="bg-orange-400" className="col-span-2 lg:col-span-1" />
      </div>

      {/* Stock */}
      <Section
        title="Items & stock"
        hint="Cost per piece = purchase price per piece + clearance cost per piece + other costs spread by pieces. The manual total purchase cost is not used here."
      >
        {c.items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-choc-200 py-8 text-center text-sm text-choc-400">No items added yet</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {c.items.map((i) => (
              <div key={i.id} className="rounded-2xl border border-choc-100 bg-choc-50/50 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-base font-bold text-choc-900">{i.code && <span className="mr-1.5 text-choc-500">{i.code}</span>}{i.name}</div>
                    <div className="text-xs text-choc-500">Clearance {lkr(i.clearancePerPiece)} / pc</div>
                  </div>
                  <span className={`badge ${i.remaining === 0 ? "bg-red-100 text-red-700" : "bg-green-100 text-green-800"}`}>
                    {num(i.remaining)} left
                  </span>
                </div>

                <div className="mt-3">
                  <div className="mb-1 flex justify-between text-xs text-choc-500">
                    <span>Sold {num(i.sold)}</span>
                    <span>Bought {num(i.quantity)}</span>
                  </div>
                  <Progress value={i.sold} max={i.quantity} tone={i.remaining === 0 ? "bg-red-400" : "bg-green-500"} />
                </div>

                <div className="mt-4 rounded-xl bg-white p-3 text-center shadow-sm">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-choc-400">Cost per piece</div>
                  <div className="text-xl font-extrabold tabular-nums text-choc-800">{lkr(i.costPerPiece)}</div>
                  <div className="mt-0.5 text-xs text-choc-500 tabular-nums">
                    {lkr(i.purchasePerPiece)} purchase + {lkr(i.clearancePerPiece)} clearance + {lkr(i.extraPerPiece - i.clearancePerPiece)} other
                  </div>
                </div>

                <dl className="mt-3 flex justify-between text-sm">
                  <div><dt className="text-[11px] uppercase text-choc-400">Unit price</dt><dd className="font-semibold tabular-nums">{lkr(i.unitPrice)}</dd></div>
                  <div className="text-right"><dt className="text-[11px] uppercase text-choc-400">Sales value</dt><dd className="font-semibold tabular-nums">{lkr(i.revenue)}</dd></div>
                </dl>

                <details className="no-print mt-3 border-t border-choc-100 pt-3">
                  <summary className="cursor-pointer text-sm font-medium text-choc-600">Edit</summary>
                  <ActionForm action={updateTextileItem.bind(null, inv.id, i.id)} submitLabel="Save" className="mt-3 grid grid-cols-2 gap-3">
                    <label className="col-span-2 block"><span className="field-label">Name</span><input name="name" defaultValue={i.name} required className="input mt-1" /></label>
                    <label className="block"><span className="field-label">Quantity</span><input name="quantity" type="number" inputMode="numeric" defaultValue={i.quantity} required className="input mt-1" /></label>
                    <label className="block"><span className="field-label">Price (LKR)</span><input name="unitPrice" type="number" inputMode="decimal" step="any" defaultValue={i.unitPrice} required className="input mt-1" /></label>
                    <label className="col-span-2 block"><span className="field-label">Clearance cost / piece (LKR)</span><input name="clearancePerPiece" type="number" inputMode="decimal" step="any" defaultValue={i.clearancePerPiece} required className="input mt-1" /></label>
                  </ActionForm>
                  {i.sold === 0 && <div className="mt-3"><DeleteButton action={deleteTextileItem.bind(null, inv.id, i.id)} label="Delete item" message={`Delete ${i.name}?`} /></div>}
                </details>
              </div>
            ))}
          </div>
        )}

        <div className="no-print mt-5 border-t border-choc-100 pt-4">
          <SubHeading>Add item <span className="font-normal text-choc-400">· code is generated automatically ({inv.investorCode}01, {inv.investorCode}02 …)</span></SubHeading>
          <ActionForm action={addTextileItem.bind(null, inv.id)} submitLabel="Add item" resetOnSuccess className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <label className="col-span-2 block lg:col-span-1"><span className="field-label">Name</span><input name="name" placeholder="e.g. Polo Long sleeve t shirt" required className="input mt-1" /></label>
            <label className="block"><span className="field-label">Quantity</span><input name="quantity" type="number" inputMode="numeric" required className="input mt-1" /></label>
            <label className="block"><span className="field-label">Price / piece (LKR)</span><input name="unitPrice" type="number" inputMode="decimal" step="any" required className="input mt-1" /></label>
            <label className="col-span-2 block lg:col-span-1"><span className="field-label">Clearance cost / piece (LKR)</span><input name="clearancePerPiece" type="number" inputMode="decimal" step="any" required className="input mt-1" /></label>
          </ActionForm>
        </div>
      </Section>

      {/* Costs */}
      <Section title="Costs">
        <ActionForm action={updateTextileInvestment.bind(null, inv.id)} submitLabel="Save costs & details" className="no-print grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="field-label">Total purchase cost (LKR) — entered manually</span>
            <input name="purchaseCost" type="number" inputMode="decimal" step="any" defaultValue={inv.purchaseCost} required className="input mt-1" />
          </label>
          <label className="block">
            <span className="field-label">Clearance cost (LKR) — calculated from the items</span>
            <input type="text" value={lkr(c.clearanceCost)} readOnly disabled aria-readonly="true" className="input mt-1 cursor-not-allowed bg-choc-50 text-choc-600" />
          </label>
          <label className="block">
            <span className="field-label">Agreement code</span>
            <input name="code" defaultValue={inv.code} required className="input mt-1 uppercase" />
          </label>
          <label className="block">
            <span className="field-label">Investor name</span>
            <input name="investorName" defaultValue={inv.investorName} required className="input mt-1" />
          </label>
          <label className="block">
            <span className="field-label">Investor code</span>
            <input name="investorCode" defaultValue={inv.investorCode} required className="input mt-1 uppercase" />
          </label>
          <label className="block sm:col-span-2">
            <span className="field-label">Description</span>
            <textarea name="description" defaultValue={inv.description} rows={2} className="input mt-1" />
          </label>
        </ActionForm>

        <div className="mt-5">
          <div className="row-item">
            <div><div className="text-sm font-medium">Clearance</div><div className="text-xs text-choc-400">Σ quantity × clearance cost per piece</div></div>
            <div className="text-sm font-semibold tabular-nums">{lkr(c.clearanceCost)}</div>
          </div>
          {inv.costs.map((k) => (
            <div key={k.id} className="row-item">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge bg-choc-100 text-choc-700 capitalize">{k.type.toLowerCase()}</span>
                  <span className="text-sm">{k.description || "—"}</span>
                </div>
                <div className="mt-0.5 text-xs text-choc-400">{dateStr(k.date)}</div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-semibold tabular-nums">{lkr(k.amount)}</span>
                <span className="no-print"><DeleteButton action={deleteCost.bind(null, inv.id, k.id)} label="Delete" message="Delete this cost?" /></span>
              </div>
            </div>
          ))}
          <div className="flex justify-between border-t-2 border-choc-200 pt-3 text-sm font-bold">
            <span>Total extra costs</span>
            <span className="tabular-nums">{lkr(c.extraCosts)}</span>
          </div>
        </div>

        <div className="no-print mt-5 border-t border-choc-100 pt-4">
          <SubHeading>Add other cost</SubHeading>
          <ActionForm action={addCost.bind(null, inv.id)} submitLabel="Add cost" resetOnSuccess className="grid gap-3 sm:grid-cols-3">
            <label className="block"><span className="field-label">Type</span>
              <select name="type" className="input mt-1"><option value="TRANSPORTATION">Transportation</option><option value="PROMOTION">Promotion</option><option value="OTHER">Other</option></select>
            </label>
            <label className="block"><span className="field-label">Description</span><input name="description" className="input mt-1" /></label>
            <label className="block"><span className="field-label">Amount (LKR)</span><input name="amount" type="number" inputMode="decimal" step="any" required className="input mt-1" /></label>
          </ActionForm>
        </div>
      </Section>

      {/* Sales */}
      <Section title="Sales" action={canSell ? <Link href={`/textiles/${inv.id}/sales/new`} className="btn-primary no-print">+ Add Sale</Link> : undefined}>
        {inv.sales.length === 0 ? (
          <div className="rounded-xl border border-dashed border-choc-200 py-8 text-center text-sm text-choc-400">No sales yet</div>
        ) : (
          <div className="space-y-4">
            {inv.sales.map((s) => {
              const sm = saleSummary(s);
              const typeLabel = s.type === "CASH" ? "Cash" : s.type === "CREDIT" ? "Credit" : "Partial credit";
              const typeColor = s.type === "CASH" ? "bg-emerald-100 text-emerald-800" : s.type === "CREDIT" ? "bg-orange-100 text-orange-800" : "bg-sky-100 text-sky-800";
              const payLabel = sm.status === "PAID" ? "Paid" : sm.status === "UNPAID" ? "Unpaid" : "Partly paid";
              const payColor = sm.status === "PAID" ? "bg-green-600" : sm.status === "UNPAID" ? "bg-red-600" : "bg-amber-500";
              return (
                <div key={s.id} className="rounded-2xl border border-choc-100 p-4 shadow-sm">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-[1fr_auto]">
                    <div className="min-w-0">
                      <div className="truncate text-base font-bold text-choc-900">{s.buyerName}</div>
                      <div className="text-xs text-choc-400">{dateStr(s.date)}</div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className={`badge ${typeColor}`}>{typeLabel}</span>
                        <span className={`badge text-white ${payColor}`}>{payLabel}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] uppercase text-choc-400">Total</div>
                      <div className="whitespace-nowrap text-lg font-extrabold tabular-nums text-choc-900">{lkr(sm.total)}</div>
                    </div>

                    <div className="col-span-2 sm:col-span-1">
                      <ul className="space-y-0.5 text-sm text-choc-600">
                        {s.lines.map((l) => (
                          <li key={l.id} className="flex items-baseline justify-between gap-3">
                            <span>{itemName.get(l.itemId)} × {num(l.quantity)} @ {lkr(l.unitPrice)}</span>
                            <span className="shrink-0 font-medium tabular-nums">{lkr(l.quantity * l.unitPrice)}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 rounded-xl bg-choc-50 px-3 py-2 text-sm">
                        <span>Received <b className="tabular-nums text-green-700">{lkr(sm.paid)}</b></span>
                        <span>Balance due <b className={`tabular-nums ${sm.balance > 0 ? "text-red-700" : "text-choc-400"}`}>{lkr(sm.balance)}</b></span>
                      </div>
                      {s.payments.length > 0 && (
                        <ul className="mt-2 space-y-1 text-xs text-choc-500">
                          {s.payments.map((p) => (
                            <li key={p.id} className="flex items-center gap-2">
                              <span>{dateStr(p.date)} · {lkr(p.amount)}{p.note ? ` · ${p.note}` : ""}</span>
                              <span className="no-print"><DeleteButton action={deleteSalePayment.bind(null, inv.id, p.id)} label="✕" message="Remove this payment?" className="cursor-pointer px-1 text-red-600" /></span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="no-print col-span-2 flex flex-wrap gap-2 sm:col-span-1 sm:col-start-2 sm:row-start-2 sm:row-span-1 sm:flex-col sm:items-stretch">
                      <DeleteButton action={deleteSale.bind(null, inv.id, s.id)} label="Delete" message="Delete this sale? Stock will be restored." />
                      <a href={`/textiles/${inv.id}/sales/${s.id}/invoice`} download className="btn-secondary btn-sm">Download invoice</a>
                    </div>
                  </div>

                  {sm.balance > 0 && (
                    <details className="no-print mt-3 border-t border-choc-100 pt-3">
                      <summary className="cursor-pointer text-sm font-semibold text-choc-600">+ Add payment received</summary>
                      <ActionForm action={addSalePayment.bind(null, inv.id, s.id)} submitLabel="Save payment" resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-3">
                        <label className="block"><span className="field-label">Amount (max {sm.balance.toFixed(2)})</span><input name="amount" type="number" inputMode="decimal" step="any" max={sm.balance} required className="input mt-1" /></label>
                        <label className="block"><span className="field-label">Date</span><input name="date" type="date" defaultValue={today} required className="input mt-1" /></label>
                        <label className="block"><span className="field-label">Note (optional)</span><input name="note" className="input mt-1" /></label>
                      </ActionForm>
                    </details>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Section>

      {/* Cash in / cash out ledger */}
      <Section title="Cash in / cash out & balance">
        <div className="mb-5 grid gap-4 md:grid-cols-2">
          <div className="panel">
            <dl className="space-y-1.5 text-sm">
              <Line label="+ Cash in – from investor" value={lkr(c.investorCashInTotal)} />
              <Line label="+ Cash in – sales" value={lkr(c.cashInSales)} />
              {c.cashInOther > 0 && <Line label="+ Cash in – other (older entries)" value={lkr(c.cashInOther)} />}
              <Line label="− Cash out – to investor" value={lkr(c.investorPaidTotal)} />
              <Line label="− Cash out – cost" value={lkr(c.cashOutCost)} />
              {c.cashOutOther > 0 && <Line label="− Cash out – other (older entries)" value={lkr(c.cashOutOther)} />}
              <div className="mt-2 flex justify-between border-t border-choc-200 pt-2 text-base font-bold">
                <dt>Final balance</dt>
                <dd className={`tabular-nums ${c.cashBalance >= 0 ? "text-green-700" : "text-red-700"}`}>{lkr(c.cashBalance)}</dd>
              </div>
            </dl>
          </div>
          <div className="panel">
            <dl className="space-y-1.5 text-sm">
              <Line label="Investment received (cash in from investor)" value={lkr(c.investmentReceived)} />
              <Line label="− Paid back to investor (cash out)" value={lkr(c.investorPaidTotal)} />
              <div className="mt-2 flex justify-between gap-3 border-t border-choc-200 pt-2 text-base font-bold">
                <dt>Investment amount (remaining)</dt>
                <dd className="shrink-0 whitespace-nowrap tabular-nums">{lkr(c.investmentBalance)}</dd>
              </div>
            </dl>
          </div>
        </div>

        {inv.cashEntries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-choc-200 py-6 text-center text-sm text-choc-400">No entries yet</div>
        ) : (
          <div>
            {inv.cashEntries.map((e) => {
              const isIn = e.direction === "IN";
              const label = isIn
                ? `Cash in · ${e.purpose === "INVESTOR" ? "from investor" : e.purpose === "SALES" ? "sales" : "other"}`
                : `Cash out · ${e.purpose === "INVESTOR" ? "to investor" : e.purpose === "COST" ? "cost" : "other"}`;
              return (
                <div key={e.id} className="row-item">
                  <div className="min-w-0">
                    <span className={`badge ${isIn ? "bg-green-100 text-green-800" : "bg-red-100 text-red-700"}`}>{label}</span>
                    <div className="mt-1 text-sm text-choc-700">{e.description || <span className="text-choc-300">No description</span>}</div>
                    <div className="text-xs text-choc-400">{dateStr(e.date)}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className={`text-sm font-bold tabular-nums ${isIn ? "text-green-700" : "text-red-700"}`}>{isIn ? "+" : "−"} {lkr(e.amount)}</span>
                    <span className="no-print"><DeleteButton action={deleteCashEntry.bind(null, inv.id, e.id)} label="Delete" message="Delete this entry?" /></span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="no-print mt-5 max-w-2xl border-t border-choc-100 pt-4">
          <SubHeading>Add entry</SubHeading>
          <CashEntryForm action={addCashEntry.bind(null, inv.id)} today={today} />
        </div>
        <p className="hint mt-4">
          Record the investor&apos;s money as <b>Cash in – from investor</b> (each instalment separately); it adds to the investment amount, and <b>Cash out – to investor</b> reduces it. Cash in/out is for your own tracking only: it never changes
          the costs, profit or the 80/20 split (profit = total sales − total cost).
        </p>
      </Section>

      <div className="no-print pt-2">
        <DeleteButton action={deleteInvestment.bind(null, inv.id)} label="Delete investment" message={`Permanently delete ${inv.code} with all its data?`} />
      </div>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-choc-700">{label}</dt>
      <dd className="shrink-0 tabular-nums">{value}</dd>
    </div>
  );
}
