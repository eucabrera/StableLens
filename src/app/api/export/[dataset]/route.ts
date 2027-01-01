import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { DATASETS, datasetRows, type Dataset } from "@/lib/tools/datasets";
import { toCsv } from "@/lib/tools/export";

/** Data export for signed-in users: /api/export/{stablecoins|yields|compare}?format=csv|json */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/export/[dataset]">) {
  const { dataset } = await params;
  if (!(DATASETS as readonly string[]).includes(dataset)) return NextResponse.json({ error: "unknown_dataset" }, { status: 404 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const format = request.nextUrl.searchParams.get("format") === "json" ? "json" : "csv";
  let rows;
  try {
    rows = await datasetRows(dataset as Dataset, request.nextUrl.searchParams);
  } catch (err) {
    console.error(`export ${dataset} failed`, err);
    return NextResponse.json({ error: "export_failed" }, { status: 500 });
  }
  const filename = `stablelens-${dataset}-${new Date().toISOString().slice(0, 10)}.${format}`;
  const headers = { "content-disposition": `attachment; filename="${filename}"`, "cache-control": "no-store" };
  if (format === "json") {
    return new NextResponse(JSON.stringify({ dataset, generated_at: new Date().toISOString(), rows }, null, 2), {
      headers: { ...headers, "content-type": "application/json; charset=utf-8" },
    });
  }
  return new NextResponse(toCsv(rows), { headers: { ...headers, "content-type": "text/csv; charset=utf-8" } });
}
