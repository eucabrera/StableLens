import "server-only";
import { geoEqualEarth, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import countries110m from "world-atlas/countries-110m.json";
import { COUNTRIES } from "@/lib/directory/countries";
import { MAP_HEIGHT, MAP_WIDTH } from "@/lib/directory/map";

/** ISO 3166 numeric codes (as used by world-atlas) of the 27 EU member states. */
const EU = ["040", "056", "100", "191", "196", "203", "208", "233", "246", "250", "276", "300", "348", "372", "380", "428", "440", "442", "470", "528", "616", "620", "642", "703", "705", "724", "752"];

/** Numeric country code → jurisdiction code, for jurisdictions drawn as shapes. */
const NUMERIC: Record<string, string> = {
  "840": "US", "124": "CA", "826": "GB", "392": "JP", "410": "KR", "784": "AE", "036": "AU", "076": "BR", "756": "CH",
  "044": "BS", "156": "CN", "356": "IN", "158": "TW", "764": "TH", "360": "ID", "608": "PH", "566": "NG", "710": "ZA",
  "404": "KE", "032": "AR", "484": "MX", "222": "SV", "682": "SA", "792": "TR", "398": "KZ",
  ...Object.fromEntries(EU.map((n) => [n, "EU"])),
};

/** Too small for the 1:110m shapes: drawn as a dot instead. */
const DOTS = ["HK", "SG", "BM", "BH"];

export interface RegulationMapGeometry {
  width: number;
  height: number;
  /** Every country outline; `code` is the jurisdiction it belongs to, if tracked. */
  shapes: { id: string; name: string; code: string | null; d: string }[];
  dots: { code: string; x: number; y: number }[];
}

let cached: RegulationMapGeometry | null = null;

export function getRegulationMapGeometry(): RegulationMapGeometry {
  if (cached) return cached;
  const topo = countries110m as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const all = feature(topo, topo.objects.countries);
  // Drop Antarctica, then fit the same frame as the directory map.
  const features = all.features.filter((f) => f.id !== "010");
  const projection = geoEqualEarth().fitExtent(
    [
      [0, 0],
      [MAP_WIDTH, MAP_HEIGHT * 1.18],
    ],
    { type: "FeatureCollection", features },
  );
  // Whole units: the map never renders wider than its 960-unit viewBox, and it halves the HTML.
  const path = geoPath(projection).digits(0);
  const shapes = features.map((f, i) => ({
    // A few disputed territories have no ISO id in world-atlas.
    id: f.id === undefined ? `x${i}` : String(f.id),
    name: f.properties?.name ?? "",
    code: NUMERIC[String(f.id)] ?? null,
    d: path(f) ?? "",
  }));
  const dots = DOTS.flatMap((code) => {
    const c = COUNTRIES[code];
    const p = c && projection([c.lon, c.lat]);
    return p ? [{ code, x: Math.round(p[0] * 10) / 10, y: Math.round(p[1] * 10) / 10 }] : [];
  });
  cached = { width: MAP_WIDTH, height: MAP_HEIGHT, shapes, dots };
  return cached;
}
