"use client";

export function ConfirmButton({
  action,
  label,
  message,
  className = "btn-danger",
}: {
  action: () => Promise<void>;
  label: string;
  message: string;
  className?: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      <button className={`${className} w-full`}>{label}</button>
    </form>
  );
}
