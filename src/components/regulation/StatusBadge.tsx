import { STATUS_FILL, STATUS_HINT, STATUS_LABEL, type RegStatus } from "@/lib/regulation/types";

/** Colour swatch + text label, so status never relies on colour alone. */
export function RegStatusBadge({ status }: { status: RegStatus }) {
  const f = STATUS_FILL[status];
  return (
    <span title={STATUS_HINT[status]} className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium">
      <span aria-hidden="true" className="size-3 shrink-0 rounded-sm" style={{ background: f.color, opacity: f.opacity }} />
      {STATUS_LABEL[status]}
    </span>
  );
}
