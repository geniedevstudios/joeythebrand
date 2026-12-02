import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import BespokeBookingEmail from "@/emails/BespokeBookingEmail";
import {
  handleAdminConsultationAction,
  verifyAdminRequest,
  type EmailMessage,
} from "@/lib/consultationWorkflow";
import { getEmailBaseUrl } from "@/lib/emailAssets";

export const runtime = "nodejs";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Admin-Secret",
};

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


export async function OPTIONS() {
  return new NextResponse(null, { headers: corsHeaders });
}

export async function POST(req: Request) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const supabaseAnon = getSupabaseAnon();

    const auth = await verifyAdminRequest(req, supabaseAdmin, supabaseAnon);
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status, headers: corsHeaders },
      );
    }

    const body = (await req.json()) as {
      id?: string;
      action?: "confirm" | "reschedule" | "cancel";
      scheduledAt?: string;
      proposedDate?: string;
      proposedTime?: string;
      proposedScheduledAt?: string;
      rescheduleNote?: string;
      cancellationReason?: string;
    };

    const id = String(body.id || "").trim();
    if (!id) {
      return NextResponse.json(
        { error: "Missing booking ID" },
        { status: 400, headers: corsHeaders },
      );
    }

    const resend = new Resend(process.env.RESEND_API_KEY);
    const result = await handleAdminConsultationAction({
      supabaseAdmin,
      emailSender: { send: (msg: EmailMessage) => resend.emails.send(msg) },
      renderEmail: (props) => BespokeBookingEmail(props),
      brandFromName: "JOEY The brand",
      baseUrl: getEmailBaseUrl(),
      reschedulePath: "/bespoke/reschedule",
      adminEmail: auth.adminEmail,
      bookingId: id,
      action: body.action || "confirm",
      scheduledAt: body.scheduledAt,
      proposedDate: body.proposedDate,
      proposedTime: body.proposedTime,
      proposedScheduledAt: body.proposedScheduledAt,
      rescheduleNote: body.rescheduleNote,
      cancellationReason: body.cancellationReason,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status, headers: corsHeaders },
      );
    }

    return NextResponse.json(
      { ok: true, booking: result.booking },
      { headers: corsHeaders },
    );
  } catch (err) {
    console.error("Request failed.", err);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500, headers: corsHeaders },
    );
  }
}
