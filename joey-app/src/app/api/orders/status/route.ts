import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Status of orders saved on a shopper's device ("Your orders"), like the RMS shop.
 * Takes order ids (random UUIDs only the buyer's device holds) and returns just id + status,
 * so nothing personal is exposed.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as { ids?: unknown } | null;
    const ids = Array.isArray(body?.ids)
      ? [...new Set(body.ids.filter((id): id is string => typeof id === "string" && UUID.test(id)))].slice(0, 30)
      : [];
    if (ids.length === 0) return NextResponse.json([]);

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );
    const { data, error } = await supabase.from("orders").select("id, status").in("id", ids);
    if (error) {
      console.error("Order status lookup failed:", error.message);
      return NextResponse.json({ error: "Could not load order status." }, { status: 500 });
    }
    return NextResponse.json((data || []).map((row) => ({ id: row.id, status: row.status })));
  } catch (err) {
    console.error("Order status error:", err);
    return NextResponse.json({ error: "Could not load order status." }, { status: 500 });
  }
}
