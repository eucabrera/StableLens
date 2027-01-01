import "server-only";
import { geoEqualEarth, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import land110m from "world-atlas/land-110m.json";
import { COUNTRIES } from "./countries";

export const MAP_WIDTH = 960;
export const MAP_HEIGHT = 420;

export interface MapGeometry {
  land: string;
  /** Projected center of every known country, by ISO code. */
  points: Record<string, [number, number]>;
}

let cached: MapGeometry | null = null;

/** Land outline and country centers, projected once per server process. */
export function getMapGeometry(): MapGeometry {
  if (cached) return cached;
  const topo = land110m as unknown as Topology<{ land: GeometryCollection }>;
  const landGeo = feature(topo, topo.objects.land);
  // Fit the inhabited world; Antarctica is cropped by the fit extent.
  const projection = geoEqualEarth().fitExtent(
    [
      [0, 0],
      [MAP_WIDTH, MAP_HEIGHT * 1.18],
    ],
    landGeo,
  );
  const land = geoPath(projection)(landGeo) ?? "";
  const points: Record<string, [number, number]> = {};
  for (const [code, c] of Object.entries(COUNTRIES)) {
    const p = projection([c.lon, c.lat]);
    if (p) points[code] = [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
  }
  cached = { land, points };
  return cached;
}
