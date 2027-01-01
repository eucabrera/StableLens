export function DirectoryHeader({ subtitle }: { subtitle?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-3xl font-bold tracking-tight">Directory</h1>
      <p className="min-h-5 max-w-3xl text-sm text-muted">{subtitle}</p>
    </div>
  );
}

export function DirectoryUnavailable() {
  return (
    <p className="rounded-lg border border-line bg-surface p-6 text-muted">
      The directory is unavailable right now. Please try again in a few minutes.
    </p>
  );
}
