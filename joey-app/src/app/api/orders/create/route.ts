import { NextResponse, after } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  createServerAuthoritativeOrder,
  type CreateOrderLineRequest,
} from "@/lib/orderWorkflow";
import { mapOrder } from "@/lib/dataStore";
import { scheduleUnpaidOrderReminder } from "@/lib/unpaidCheckout";
import { flushDueOrderEmails } from "@/lib/orderEmailOutbox";

export const runtime = "nodejs";

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

function getSupabaseAnon() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

export async function POST(req: Request) {
  // Checkout traffic doubles as the outbox heartbeat: send any order emails due for a retry.
  after(() => flushDueOrderEmails(getSupabaseAdmin(), "orders-create"));

  try {
    // Guest checkout: no account needed. A valid session, if any, links the order to it.
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : "";
    let userId: string | null = null;
    if (token) {
      const { data: who } = await getSupabaseAnon().auth.getUser(token);
      userId = who?.user?.id ?? null;
    }

    const body = (await req.json()) as {
      idempotencyKey?: string;
      customerName?: string;
      customerEmail?: string;
      customerPhone?: string;
      phoneCountry?: string;
      shippingDestination?: "ghana" | "international";
      shippingOption?: "dhl" | "sales" | null;
      shippingAddress?: string;
      destinationDetails?: {
        city: string;
        postalCode?: string;
        region?: string;
        countryCode: string;
        addressLine1?: string;
      };
      promotionCode?: string;
      notes?: string;
      items?: CreateOrderLineRequest[];
    };

    const result = await createServerAuthoritativeOrder({
      supabaseAdmin: getSupabaseAdmin(),
      input: {
        idempotencyKey: body.idempotencyKey,
        userId,
        customerName: String(body.customerName || "").trim(),
        customerEmail: String(body.customerEmail || "").trim().toLowerCase(),
        customerPhone: String(body.customerPhone || "").trim(),
        phoneCountry: typeof body.phoneCountry === "string" ? body.phoneCountry : undefined,
        shippingDestination:
          body.shippingDestination === "international" ? "international" : "ghana",
        shippingOption: body.shippingOption ?? null,
        shippingAddress: String(body.shippingAddress || "").trim(),
        destinationDetails: body.destinationDetails,
        promotionCode: body.promotionCode,
        notes: body.notes,
        items: Array.isArray(body.items) ? body.items : [],
      },
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.error,
          code: result.code,
          partialStockConflicts: result.partialStockConflicts,
          details: result.details,
        },
        { status: result.status },
      );
    }

    if (!result.idempotent) {
      void scheduleUnpaidOrderReminder({
        supabaseAdmin: getSupabaseAdmin(),
        order: result.order,
      }).catch((err) => {
        console.error("Unpaid checkout reminder schedule failed:", err);
      });
    }

    return NextResponse.json({
      ok: true,
      idempotent: result.idempotent,
      order: mapOrder(result.order),
      paystackReference: result.paystackReference,
      amountPesewas: result.amountPesewas,
    });
  } catch (err) {
    console.error("Request failed.", err);
    return NextResponse.json(
      {
        error: "Your order could not be started. Please try again."
      },
      { status: 500 },
    );
  }
}
