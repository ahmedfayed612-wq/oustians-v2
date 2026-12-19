"use client";

export function RetryButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => location.reload()} className="mt-2 rounded-full bg-white px-6 py-3 font-semibold text-primary">
      {label}
    </button>
  );
}
