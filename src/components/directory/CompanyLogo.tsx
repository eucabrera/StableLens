"use client";
/* eslint-disable @next/next/no-img-element -- remote logos from CoinGecko; next/image would need a loader config for them. */

import { useEffect, useRef, useState } from "react";

/** Logo, or a monogram when there is none or it fails to load. */
export function CompanyLogo({ name, logoUrl, size = 40 }: { name: string; logoUrl: string | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // An image that failed before hydration never fires onError: check once mounted.
  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  }, []);
  const style = { width: size, height: size };
  if (logoUrl && !failed) {
    return (
      <img
        ref={img}
        src={logoUrl}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        onError={() => setFailed(true)}
        style={style}
        className="shrink-0 rounded-full bg-surface-2 object-contain"
      />
    );
  }
  const initials = name
    .replace(/\(.*?\)/g, "")
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden="true"
      style={{ ...style, fontSize: size * 0.38 }}
      className="flex shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 font-semibold tracking-tight text-muted"
    >
      {initials}
    </span>
  );
}
