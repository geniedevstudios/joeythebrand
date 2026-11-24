import { Resend } from "resend";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  processOrderNotificationOutbox,
  type OrderEmailMessage,
  type OrderEmailSendOptions,
  type OrderEmailSender,
} from "./orderWorkflow";

type ResendPayload = Parameters<Resend["emails"]["send"]>[0];
type ResendSendOptions = Parameters<Resend["emails"]["send"]>[1];

/** Resend-backed sender for order notification emails (idempotency key passed through). */
export function createResendOrderSender(): OrderEmailSender {
  return {
    send: (msg: OrderEmailMessage, options?: OrderEmailSendOptions) =>
      new Resend(process.env.RESEND_API_KEY).emails.send(msg as ResendPayload, {
        ...(options?.idempotencyKey ? { idempotencyKey: options.idempotencyKey } : {}),
        // Resend spreads request options into fetch(), so the signal enforces our timeout.
        ...(options?.signal ? { signal: options.signal } : {}),
      } as ResendSendOptions),
  };
}

/**
 * Sends any order emails that are due for a retry (any order, not just the current one).
 * Called in the background after checkout traffic so a failed send goes out within minutes
 * instead of waiting for the once-a-day cron. Never throws.
 */
export async function flushDueOrderEmails(
  supabaseAdmin: SupabaseClient,
  workerLabel: string,
): Promise<void> {
  try {
    const res = await processOrderNotificationOutbox({
      supabaseAdmin,
      emailSender: createResendOrderSender(),
      limit: 10,
      workerId: `${workerLabel}-${crypto.randomUUID().slice(0, 8)}`,
    });
    if (res.claimedCount > 0) {
      console.info(
        `[order-email] background flush (${workerLabel}): sent ${res.sentCount}, failed ${res.failedCount}`,
      );
    }
  } catch (err) {
    console.error(`[order-email] background flush (${workerLabel}) error:`, err);
  }
}
