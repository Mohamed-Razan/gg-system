import type { ReactNode } from "react";

export function Stat({
  label,
  value,
  sub,
  tone,
  accent = "bg-choc-300",
  className = "",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "good" | "bad";
  accent?: string;
  className?: string;
}) {
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-choc-100 bg-white p-4 shadow-[0_1px_2px_rgba(80,50,30,.06)] ${className}`}>
      <span className={`absolute inset-x-0 top-0 h-1 ${tone === "good" ? "bg-green-500" : tone === "bad" ? "bg-red-500" : accent}`} />
      <div className="text-[11px] font-semibold uppercase tracking-wide text-choc-500">{label}</div>
      <div
        className={`mt-1 text-base font-bold tabular-nums whitespace-nowrap sm:text-xl ${
          tone === "good" ? "text-green-700" : tone === "bad" ? "text-red-700" : "text-choc-900"
        }`}
      >
        {value}
      </div>
      {sub && <div className="mt-1 text-xs leading-snug text-choc-400">{sub}</div>}
    </div>
  );
}

export function Section({
  title,
  action,
  children,
  hint,
}: {
  title: string;
  action?: ReactNode;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="section-title">{title}</h2>
          {hint && <p className="hint mt-0.5">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function SubHeading({ children }: { children: ReactNode }) {
  return <h3 className="mb-2 text-sm font-semibold text-choc-800">{children}</h3>;
}

export function Progress({ value, max, tone = "bg-choc-500" }: { value: number; max: number; tone?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-choc-100">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
