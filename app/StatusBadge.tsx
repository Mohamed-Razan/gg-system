export function StatusBadge({ status }: { status: "OPEN" | "CLOSED" }) {
  const open = status === "OPEN";
  return (
    <span className={`badge text-white ${open ? "bg-green-600" : "bg-red-600"}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-white/80" />
      {open ? "Open" : "Closed"}
    </span>
  );
}
