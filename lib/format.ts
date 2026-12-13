export function lkr(n: number): string {
  const v = Number.isFinite(n) ? n : 0;
  return (
    "LKR " +
    v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  );
}

export function num(n: number): string {
  return (Number.isFinite(n) ? n : 0).toLocaleString("en-US");
}

export function dateStr(d: Date | string): string {
  return new Date(d).toISOString().slice(0, 10);
}
