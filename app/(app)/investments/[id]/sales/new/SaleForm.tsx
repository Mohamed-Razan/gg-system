"use client";

import { useState, useTransition } from "react";
import { addSale, type SaleTypeInput } from "@/app/actions";
import { lkr } from "@/lib/format";

type Opt = { id: string; name: string; remaining: number };
type Line = { itemId: string; quantity: string; unitPrice: string };

export function SaleForm({ investmentId, options, noun = "chocolate" }: { investmentId: string; options: Opt[]; noun?: string }) {
  const Noun = noun[0].toUpperCase() + noun.slice(1);
  const [buyerName, setBuyerName] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [saleType, setSaleType] = useState<SaleTypeInput>("CASH");
  const [paidAmount, setPaidAmount] = useState("");
  const [lines, setLines] = useState<Line[]>([{ itemId: "", quantity: "", unitPrice: "" }]);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const setLine = (i: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  const total = lines.reduce((t, l) => t + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 0);

  const paid = saleType === "CASH" ? total : saleType === "PARTIAL_CREDIT" ? Number(paidAmount) || 0 : 0;
  const balanceDue = Math.max(0, total - paid);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    start(async () => {
      const res = await addSale(investmentId, {
        buyerName,
        date,
        saleType,
        paidAmount: saleType === "PARTIAL_CREDIT" ? Number(paidAmount) || 0 : 0,
        lines: lines.map((l) => ({ itemId: l.itemId, quantity: Number(l.quantity), unitPrice: Number(l.unitPrice) })),
      });
      if (res?.error) setError(res.error);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5 pb-28 sm:pb-0">
      <div className="card space-y-4">
        <h2 className="section-title">Buyer</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="field-label">Buyer name</span>
            <input value={buyerName} onChange={(e) => setBuyerName(e.target.value)} required className="input mt-1" />
          </label>
          <label className="block">
            <span className="field-label">Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="input mt-1" />
          </label>
          <label className="block">
            <span className="field-label">Type of sale</span>
            <select value={saleType} onChange={(e) => setSaleType(e.target.value as SaleTypeInput)} className="input mt-1">
              <option value="CASH">Cash (paid in full)</option>
              <option value="CREDIT">Credit (pay later)</option>
              <option value="PARTIAL_CREDIT">Partial credit (part paid now)</option>
            </select>
          </label>
          {saleType === "PARTIAL_CREDIT" && (
            <label className="block">
              <span className="field-label">Amount received now (LKR)</span>
              <input type="number" inputMode="decimal" min={0} step="any" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} required className="input mt-1" />
            </label>
          )}
        </div>
      </div>

      <div className="card space-y-3">
        <h2 className="section-title">{Noun}s</h2>
        {lines.map((l, i) => {
          const opt = options.find((o) => o.id === l.itemId);
          const lineTotal = (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0);
          return (
            <div key={i} className="rounded-xl border border-choc-100 bg-choc-50/60 p-3">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-12 md:items-end">
                <label className="col-span-2 block md:col-span-5">
                  <span className="field-label">{Noun}</span>
                  <select value={l.itemId} onChange={(e) => setLine(i, { itemId: e.target.value })} required className="input mt-1">
                    <option value="">Select...</option>
                    {options.map((o) => (
                      <option key={o.id} value={o.id} disabled={o.remaining <= 0}>
                        {o.name} ({o.remaining} left)
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block md:col-span-2">
                  <span className="field-label">Quantity</span>
                  <input type="number" inputMode="numeric" min={1} max={opt?.remaining} value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} required className="input mt-1" />
                </label>
                <label className="block md:col-span-3">
                  <span className="field-label">Price / piece (LKR)</span>
                  <input type="number" inputMode="decimal" min={0} step="any" value={l.unitPrice} onChange={(e) => setLine(i, { unitPrice: e.target.value })} required className="input mt-1" />
                </label>
                <div className="col-span-2 flex items-center justify-between md:col-span-2 md:block md:pb-2 md:text-right">
                  <div className="text-sm font-bold tabular-nums text-choc-800">{lkr(lineTotal)}</div>
                  <button
                    type="button"
                    disabled={lines.length === 1}
                    onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))}
                    className="cursor-pointer text-xs font-medium text-red-600 disabled:opacity-30 md:mt-1"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        <button type="button" onClick={() => setLines((ls) => [...ls, { itemId: "", quantity: "", unitPrice: "" }])} className="btn-secondary w-full sm:w-auto">
          + Add another {noun}
        </button>
      </div>

      {/* Totals bar: sticky above the bottom nav on phones */}
      <div className="fixed inset-x-0 bottom-[calc(3.9rem+env(safe-area-inset-bottom))] z-20 border-t border-choc-200 bg-white/95 px-4 py-3 shadow-[0_-4px_16px_rgba(80,50,30,.08)] backdrop-blur sm:static sm:rounded-2xl sm:border sm:px-6 sm:shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-lg font-extrabold tabular-nums text-choc-900">Total {lkr(total)}</div>
            {saleType !== "CASH" && (
              <div className="text-xs text-choc-600">
                Received now {lkr(paid)} · Balance due <b className="text-red-700">{lkr(balanceDue)}</b>
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            {error && <span className="max-w-[12rem] text-xs text-red-600 sm:max-w-none sm:text-sm">{error}</span>}
            <button disabled={pending} className="btn-primary">{pending ? "Saving..." : "Save sale"}</button>
          </div>
        </div>
      </div>
    </form>
  );
}
