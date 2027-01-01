export function PageHeader({ title, subtitle }: { title: string; subtitle?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="max-w-3xl text-sm text-muted">{subtitle}</p>}
    </div>
  );
}

export function Unavailable({ what }: { what: string }) {
  return (
    <p className="rounded-lg border border-line bg-surface p-6 text-muted">
      The {what} is unavailable right now. Please try again in a few minutes.
    </p>
  );
}

/** Legal-information disclaimer shown on regulation pages. */
export function NotLegalAdvice({ reviewed }: { reviewed?: string | null }) {
  return (
    <p className="text-xs text-muted">
      Summaries are for information only and are not legal advice. Check the official sources before acting.
      {reviewed && ` Last reviewed ${reviewed}.`}
    </p>
  );
}
