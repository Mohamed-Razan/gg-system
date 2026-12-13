import { BrandLogo } from "@/app/Brand";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { computeInvestment, investmentInclude, INVESTOR_PCT, OWNER_PCT } from "@/lib/calc";
import { dateStr, lkr, num } from "@/lib/format";
import { PrintButton } from "@/app/(app)/investments/[id]/statement/PrintButton";

export const dynamic = "force-dynamic";

export default async function Statement({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await db.investment.findUnique({
    where: { id },
    include: investmentInclude,
  });
  if (!inv || inv.kind !== "TEXTILE") notFound();
  const c = computeInvestment(inv);
  const closed = inv.status === "CLOSED";

  const row = (label: string, value: string, strong = false) => (
    <div className={`flex justify-between gap-4 py-2 text-sm ${strong ? "border-t border-choc-200 font-bold" : "border-b border-choc-100"}`}>
      <dt>{label}</dt>
      <dd className="shrink-0 tabular-nums">{value}</dd>
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="no-print flex items-center justify-between">
        <Link href={`/textiles/${id}`} className="text-sm text-choc-500 hover:underline">← Back</Link>
        <PrintButton />
      </div>

      <div className="card space-y-6">
        <div className="flex items-center gap-4">
          <BrandLogo brand="STREETFIT" className="h-14 w-auto shrink-0 rounded-lg sm:h-16" />
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight text-choc-900 sm:text-2xl">Investor Statement</h1>
            <p className="text-sm text-choc-600">Agreement <b>{inv.code}</b> · Investor <b>{inv.investorName}</b>{inv.investorCode && <> (<b>{inv.investorCode}</b>)</>}</p>
            <p className="text-xs text-choc-500">
              {closed ? "Closed (final)" : "Open (provisional)"}
              {inv.closedAt && ` · closed ${dateStr(inv.closedAt)}`}
            </p>
          </div>
        </div>
        {inv.description && <p className="text-sm text-choc-500">{inv.description}</p>}

        <dl>
          {row("Investment amount received", lkr(c.investmentReceived))}
          {c.investorPaidTotal > 0 && row("Paid back to investor", lkr(c.investorPaidTotal))}
          {c.investorPaidTotal > 0 && row("Investment amount remaining", lkr(c.investmentBalance), true)}
          {row("Purchase cost", lkr(inv.purchaseCost))}
          {row("Clearance cost", lkr(c.clearanceCost))}
          {inv.costs.map((k) => (
            <div key={k.id}>{row(`${k.type[0]}${k.type.slice(1).toLowerCase()}${k.description ? ` – ${k.description}` : ""}`, lkr(k.amount))}</div>
          ))}
          {row("Total cost", lkr(c.totalCost), true)}
          {row("Total sales", lkr(c.revenue), true)}
          {row("Profit", lkr(c.profit), true)}
          {row(`Owner share (${OWNER_PCT * 100}%)`, closed ? lkr(c.ownerShare) : "— (when closed)")}
          {row(`Investor profit (${INVESTOR_PCT * 100}%)`, closed ? lkr(c.investorShare) : "— (when closed)", true)}
        </dl>

        <div>
          <h2 className="mb-2 font-bold text-choc-900">Stock</h2>
          <div className="overflow-x-auto rounded-xl border border-choc-100">
            <table className="w-full min-w-[480px] text-sm">
              <thead className="bg-choc-50 text-left text-xs uppercase text-choc-500">
                <tr>
                  {["Code", "Item", "Bought", "Sold", "Left", "Cost/pc"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {c.items.map((i) => (
                  <tr key={i.id} className="border-t border-choc-100">
                    <td className="px-3 py-2 tabular-nums">{i.code}</td>
                    <td className="px-3 py-2 font-medium">{i.name}</td>
                    <td className="px-3 py-2 tabular-nums">{num(i.quantity)}</td>
                    <td className="px-3 py-2 tabular-nums">{num(i.sold)}</td>
                    <td className="px-3 py-2 tabular-nums">{num(i.remaining)}</td>
                    <td className="px-3 py-2 tabular-nums">{lkr(i.costPerPiece)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
