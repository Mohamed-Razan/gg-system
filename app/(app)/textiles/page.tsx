import Link from "next/link";
import { db } from "@/lib/db";
import { computeInvestment, investmentInclude } from "@/lib/calc";
import { lkr, num } from "@/lib/format";
import { StatusBadge } from "@/app/StatusBadge";
import { Progress, Stat } from "@/app/ui";

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { q = "", status = "" } = await searchParams;
  const all = await db.investment.findMany({
    where: { kind: "TEXTILE" },
    orderBy: { createdAt: "desc" },
    include: investmentInclude,
  });
  const rows = all.map((inv) => ({ inv, c: computeInvestment(inv) }));

  const closed = rows.filter((r) => r.inv.status === "CLOSED");
  const totals = {
    invested: rows.reduce((s, r) => s + r.c.totalCost, 0),
    revenue: rows.reduce((s, r) => s + r.c.revenue, 0),
    owner: closed.reduce((s, r) => s + r.c.ownerShare, 0),
    investor: closed.reduce((s, r) => s + r.c.investorShare, 0),
    profit: closed.reduce((s, r) => s + r.c.profit, 0),
  };

  const needle = q.trim().toLowerCase();
  const filtered = rows.filter(
    (r) =>
      (!status || r.inv.status === status) &&
      (!needle || r.inv.code.toLowerCase().includes(needle) || r.inv.investorName.toLowerCase().includes(needle) || r.inv.investorCode.toLowerCase().includes(needle)),
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-choc-900 sm:text-3xl">Textiles</h1>
          <p className="text-sm text-choc-500">{rows.length} investment{rows.length === 1 ? "" : "s"} · {closed.length} closed</p>
        </div>
        <Link href="/textiles/new" className="btn-primary inline-flex">+ New Investment</Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <Stat label="Total cost" value={lkr(totals.invested)} sub="all investments" accent="bg-choc-400" />
        <Stat label="Total sales" value={lkr(totals.revenue)} accent="bg-amber-400" />
        <Stat label="Profit (closed)" value={lkr(totals.profit)} tone={closed.length ? (totals.profit >= 0 ? "good" : "bad") : undefined} sub={`${closed.length} closed`} />
        <Stat label="Owner 80%" value={lkr(totals.owner)} sub="closed investments" accent="bg-choc-600" />
        <Stat label="Investor 20%" value={lkr(totals.investor)} sub="closed investments" accent="bg-choc-300" className="col-span-2 lg:col-span-1" />
      </div>

      <form className="no-print flex flex-col gap-2 sm:flex-row">
        <input name="q" defaultValue={q} placeholder="Search code, investor or investor code" className="input sm:max-w-xs" />
        <select name="status" defaultValue={status} className="input sm:max-w-[11rem]">
          <option value="">All statuses</option>
          <option value="OPEN">Open</option>
          <option value="CLOSED">Closed</option>
        </select>
        <button className="btn-secondary">Filter</button>
      </form>

      {filtered.length === 0 ? (
        <div className="card py-12 text-center text-choc-400">No investments found</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(({ inv, c }) => {
            const sold = c.totalPieces - c.remainingPieces;
            return (
              <Link
                key={inv.id}
                href={`/textiles/${inv.id}`}
                className="card group block transition hover:-translate-y-0.5 hover:border-choc-300 hover:shadow-lg"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-lg font-extrabold text-choc-800 group-hover:text-choc-600">{inv.code}</div>
                    <div className="truncate text-sm text-choc-500">{inv.investorName}{inv.investorCode ? ` · ${inv.investorCode}` : ""}</div>
                  </div>
                  <StatusBadge status={inv.status} />
                </div>

                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-xs text-choc-500">
                    <span>Stock sold</span>
                    <span className="tabular-nums">{num(sold)} / {num(c.totalPieces)} pcs</span>
                  </div>
                  <Progress value={sold} max={c.totalPieces} tone={inv.status === "CLOSED" ? "bg-red-400" : "bg-green-500"} />
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                  <div><dt className="text-[11px] uppercase text-choc-400">Cost</dt><dd className="font-semibold tabular-nums">{lkr(c.totalCost)}</dd></div>
                  <div><dt className="text-[11px] uppercase text-choc-400">Sales</dt><dd className="font-semibold tabular-nums">{lkr(c.revenue)}</dd></div>
                  <div><dt className="text-[11px] uppercase text-choc-400">{inv.status === "CLOSED" ? "Profit" : "Net so far"}</dt><dd className={`font-semibold tabular-nums ${c.profit >= 0 ? "text-green-700" : "text-red-700"}`}>{lkr(c.profit)}</dd></div>
                  <div><dt className="text-[11px] uppercase text-choc-400">Investor 20%</dt><dd className="font-semibold tabular-nums">{inv.status === "CLOSED" ? lkr(c.investorShare) : <span className="text-choc-300">—</span>}</dd></div>
                </dl>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
