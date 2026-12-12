import { serviceError } from "@/lib/problem";
import crypto from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import * as React from "react";
import OrderConfirmationEmail from "../emails/OrderConfirmationEmail";
import {
  buildSkuKey,
  getVariantStockStatus,
  resolveProductFulfillmentMode,
  type ProductLike,
} from "./variantUtils";
import { findSizeStockEntry, isSizeAllowedForProduct, normalizeSizeName } from "./wearSizes";
import { qualifiesDhlStreet } from "./dhlAddressQuality";
import { normalizePhone } from "./normalizePhone";
import { garmentWeightKg } from "./shippingWeight";
import type {
  ItemFulfillmentType,
  OrderItem,
  ProductVariant,
} from "./types";

export const DEFAULT_ORDERS_SENDER = "orders@joeythebrand.com";
/** A raw `orders` row from Supabase (snake_case columns; shape varies across migrations). */
export type OrderRow = {
  id: string;
  payment_ref?: string | null;
  total?: number | string | null;
  [column: string]: unknown;
};

/** The `products` columns the order workflow reads. */
interface ProductRow extends ProductLike {
  id: string;
  name: string;
  image?: string | null;
  is_published?: boolean | null;
  wear_tag?: string | null;
  weight_kg?: number | null;
  [column: string]: unknown;
}

export const DEFAULT_ADMIN_ORDERS_URL = "https://admin.joeythebrand.com/orders";
export const PRIMARY_ADMIN_EMAIL = "joeythebrandonline@gmail.com";

export interface OrderEmailMessage {
  from: string;
  to: string | string[];
  subject: string;
  react: React.ReactElement;
  headers?: Record<string, string>;
}

export interface OrderEmailSendOptions {
  idempotencyKey?: string;
  /** Aborts the provider request (per-attempt timeout). */
  signal?: AbortSignal;
}

export interface OrderEmailSendResult {
  data?: { id?: string } | null;
  error?: { message?: string; statusCode?: number | null; name?: string } | null;
  /** Provider response headers (used for Retry-After on 429s). */
  headers?: Record<string, string> | null;
}

export interface OrderEmailSender {
  send(msg: OrderEmailMessage, options?: OrderEmailSendOptions): Promise<OrderEmailSendResult>;
}

export interface PaystackOrderVerifyResult {
  ok: boolean;
  status?: boolean;
  message?: string;
  data?: {
    status?: string;
    reference?: string;
    amount?: number;
    currency?: string;
    metadata?: {
      orderId?: string;
      order_id?: string;
      custom_fields?: Array<{
        variable_name?: string;
        value?: string;
      }>;
    };
  };
}

export type PaystackOrderVerifier = (
  reference: string,
  secretKey: string,
) => Promise<PaystackOrderVerifyResult>;

export const defaultPaystackOrderVerifier: PaystackOrderVerifier = async (
  reference: string,
  secretKey: string,
): Promise<PaystackOrderVerifyResult> => {
  const res = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${secretKey}` },
    },
  );
  const data = (await res.json()) as PaystackOrderVerifyResult;
  return {
    ok: res.ok,
    status: data?.status,
    message: data?.message,
    data: data?.data,
  };
};

export type ShippingRateCalculator = (params: {
  destination: { city: string; postalCode?: string; countryCode: string; addressLine1?: string; region?: string };
  weightKg: number;
}) => Promise<{ price: number }>;

export interface CreateOrderLineRequest {
  productId: string;
  variantId?: string;
  size: string;
  fit?: string;
  quantity: number;
  /**
   * Decision 1 — Partial Stock:
   * When a stock_then_made_to_order SKU has 0 < availableStock < quantity,
   * the customer may explicitly set fulfillmentChoice: "made_to_order" to order
   * the full requested quantity as Made to Order, or adjust quantity to availableStock.
   */
  fulfillmentChoice?: ItemFulfillmentType;
}

export interface CreateOrderInput {
  idempotencyKey?: string;
  /** Signed-in customer, or null for a guest order keyed by email. */
  userId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  phoneCountry?: string;
  shippingDestination: "ghana" | "international";
  shippingOption?: "dhl" | "sales" | null;
  shippingAddress: string;
  destinationDetails?: {
    city: string;
    postalCode?: string;
    region?: string;
    countryCode: string;
    addressLine1?: string;
  };
  promotionCode?: string;
  notes?: string;
  items: CreateOrderLineRequest[];
  reservationTtlSeconds?: number;
}

export interface PartialStockConflictDetail {
  productId: string;
  skuKey: string;
  itemName: string;
  requestedQty: number;
  availableStock: number;
  mtoMaxQtyPerOrder: number;
  leadDays: number;
}

export function getOrdersFromEmail(): string {
  return process.env.RESEND_FROM_EMAIL?.trim() || DEFAULT_ORDERS_SENDER;
}

export function getOrdersAdminEmail(): string {
  return (
    process.env.ORDERS_ADMIN_EMAIL?.trim() ||
    process.env.CONTACT_TO_EMAIL?.trim() ||
    PRIMARY_ADMIN_EMAIL
  );
}

export function getAdminOrdersUrl(): string {
  return process.env.ADMIN_ORDERS_URL?.trim() || DEFAULT_ADMIN_ORDERS_URL;
}

// ── 1) Server-Authoritative Order Creation + Atomic SKU Reservations ─────────

export async function createServerAuthoritativeOrder(params: {
  supabaseAdmin: SupabaseClient;
  input: CreateOrderInput;
  calculateShippingRate?: ShippingRateCalculator;
}): Promise<
  | {
      ok: true;
      status: 200;
      idempotent: boolean;
      order: OrderRow;
      paystackReference: string;
      amountPesewas: number;
    }
  | {
      ok: false;
      status: number;
      code:
        | "INVALID_INPUT"
        | "PRODUCT_NOT_FOUND"
        | "OPTION_UNAVAILABLE"
        | "INSUFFICIENT_STOCK"
        | "PARTIAL_STOCK_CHOICE_REQUIRED"
        | "MTO_LIMIT_EXCEEDED"
        | "PROMO_INVALID"
        | "SHIPPING_ERROR"
        | "SERVER_ERROR";
      error: string;
      partialStockConflicts?: PartialStockConflictDetail[];
      details?: unknown;
    }
> {
  const { supabaseAdmin, input } = params;

  if (
    !input.customerName?.trim() ||
    !input.customerEmail?.trim() ||
    !input.customerPhone?.trim() ||
    !input.shippingAddress?.trim()
  ) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_INPUT",
      error: "Customer contact and shipping address details are required.",
    };
  }

  // Guest orders are keyed by email, so it has to be a real address.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.customerEmail.trim()) || input.customerEmail.trim().length > 254) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_INPUT",
      error: "Enter a valid email address for your order.",
    };
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_INPUT",
      error: "Order must contain at least one item.",
    };
  }

  // 1. Check idempotency key first before doing heavy work
  const cleanIdempotencyKey = input.idempotencyKey?.trim() || "";
  if (cleanIdempotencyKey) {
    const { data: existingOrder } = await supabaseAdmin
      .from("orders")
      .select("*")
      .eq("idempotency_key", cleanIdempotencyKey)
      .maybeSingle();

    if (existingOrder) {
      return {
        ok: true,
        status: 200,
        idempotent: true,
        order: existingOrder,
        paystackReference: existingOrder.payment_ref,
        amountPesewas: Math.round(Number(existingOrder.total) * 100),
      };
    }
  }

  // 2. Fetch authoritative products sorted by ID
  const uniqueProductIds = [
    ...new Set(input.items.map((i) => String(i.productId || "").trim()).filter(Boolean)),
  ].sort();

  const { data: productRows, error: prodErr } = await supabaseAdmin
    .from("products")
    .select("*")
    .in("id", uniqueProductIds);

  if (prodErr || !productRows) {
    return {
      ok: false,
      status: 500,
      code: "SERVER_ERROR",
      error: "Failed to load product catalog for validation.",
    };
  }

  const productMap = new Map<string, ProductRow>();
  for (const row of productRows) {
    productMap.set(row.id, row);
  }

  // 3. Fetch active non-expired reservations for these products
  const nowIso = new Date().toISOString();
  const { data: activeReservations } = await supabaseAdmin
    .from("inventory_reservations")
    .select("sku_key, quantity, status, expires_at")
    .in("product_id", uniqueProductIds)
    .eq("status", "active");

  const reservedBySku = new Map<string, number>();
  for (const r of activeReservations || []) {
    if (r.expires_at && new Date(r.expires_at).getTime() > Date.now()) {
      reservedBySku.set(
        r.sku_key,
        (reservedBySku.get(r.sku_key) || 0) + Number(r.quantity || 0),
      );
    }
  }

  // Aggregate requested quantities per SKU in case the cart has multiple sizes of the same SKU
  const requestedRtwBySku = new Map<string, number>();
  const resolvedOrderItems: OrderItem[] = [];
  const reservationsToCreateMap = new Map<
    string,
    {
      productId: string;
      variantId: string;
      size: string;
      skuKey: string;
      quantity: number;
    }
  >();
  const partialStockConflicts: PartialStockConflictDetail[] = [];

  let subtotal = 0;
  let totalWeightKg = 0;

  for (const reqItem of input.items) {
    const qty = Math.floor(Number(reqItem.quantity || 0));
    if (!Number.isFinite(qty) || qty <= 0) {
      return {
        ok: false,
        status: 400,
        code: "INVALID_INPUT",
        error: "Item quantity must be a positive integer.",
      };
    }

    const pRow = productMap.get(reqItem.productId);
    const isOrderableOnBespoke =
      pRow?.fulfillment_mode === "made_to_order_only" && Boolean(pRow?.show_on_bespoke_page);
    if (!pRow || (pRow.is_published === false && !isOrderableOnBespoke)) {
      return {
        ok: false,
        status: 404,
        code: "PRODUCT_NOT_FOUND",
        error: `Product "${reqItem.productId}" is unavailable or unpublished.`,
      };
    }

    // Resolve the colourway from the authoritative product row
    const variants: ProductVariant[] = Array.isArray(pRow.variants) ? pRow.variants : [];
    const hasColors = variants.some((v) => v.type === "color");

    let matchedColor: ProductVariant | null = null;

    if (hasColors) {
      const targetVarId = reqItem.variantId?.trim() ||
        variants.find((variant) => variant.type === "color" && variant.id === "main-color")?.id ||
        variants.find((variant) => variant.type === "color")?.id;
      matchedColor =
        variants.find((v) => v.type === "color" && v.id === targetVarId) || null;
      if (!matchedColor) {
        return {
          ok: false,
          status: 400,
          code: "OPTION_UNAVAILABLE",
          error: `Selected color variant is not valid for ${pRow.name}.`,
        };
      }
    }

    // Validate size against the chart for this wear tag + fit.
    // Women's Standard uses UK names (or alpha equivalents); Thick uses S–XL.
    const sizes = Array.isArray(pRow.sizes) ? pRow.sizes : [];
    const reqSize = String(reqItem.size || "Standard").trim();
    if (
      normalizeSizeName(reqSize) === "Custom" ||
      sizes.length > 0 ||
      String(pRow.wear_tag || "").toLowerCase() === "womens" ||
      String(reqItem.fit || "") === "Thick"
    ) {
      const allowed = isSizeAllowedForProduct(
        { wear_tag: pRow.wear_tag ?? undefined, sizes },
        reqSize,
        reqItem.fit,
      );
      if (!allowed) {
        return {
          ok: false,
          status: 400,
          code: "OPTION_UNAVAILABLE",
          error: `Size "${reqSize}" is not available for ${pRow.name}.`,
        };
      }
    }

    if (matchedColor?.sizeStock?.length &&
        !findSizeStockEntry(matchedColor.sizeStock, reqSize)) {
      return {
        ok: false,
        status: 400,
        code: "OPTION_UNAVAILABLE",
        error: `Size "${reqSize}" is not available in the selected colour for ${pRow.name}.`,
      };
    }

    // Evaluate Single Inventory Authority for this SKU (colour + size when sizeStock is tracked)
    const skuStatus = getVariantStockStatus(
      pRow,
      matchedColor,
      reqItem.fulfillmentChoice,
      reqSize,
    );

    const activeReserved = reservedBySku.get(skuStatus.skuKey) || 0;
    const alreadyRequestedInCart = requestedRtwBySku.get(skuStatus.skuKey) || 0;
    const availableStock = Math.max(
      0,
      skuStatus.availablePhysicalStock - activeReserved - alreadyRequestedInCart,
    );

    const displayName =
      (matchedColor?.id !== "main-color" && matchedColor?.productNameOverride?.trim()) ||
      pRow.name;

    let itemFulfillmentType: ItemFulfillmentType = "ready_to_wear";

    if (skuStatus.fulfillmentMode === "made_to_order_only") {
      if (qty > skuStatus.mtoMaxQtyPerOrder) {
        return {
          ok: false,
          status: 400,
          code: "MTO_LIMIT_EXCEEDED",
          error: `"${displayName}" has a maximum Made to Order limit of ${skuStatus.mtoMaxQtyPerOrder} per order.`,
        };
      }
      itemFulfillmentType = "made_to_order";
    } else if (skuStatus.fulfillmentMode === "stock_then_made_to_order") {
      if (availableStock <= 0 || reqItem.fulfillmentChoice === "made_to_order") {
        // Either 0 physical stock left (automatic MTO fallback) OR customer explicitly chose MTO
        if (qty > skuStatus.mtoMaxQtyPerOrder) {
          return {
            ok: false,
            status: 400,
            code: "MTO_LIMIT_EXCEEDED",
            error: `"${displayName}" has a maximum Made to Order limit of ${skuStatus.mtoMaxQtyPerOrder} per order.`,
          };
        }
        itemFulfillmentType = "made_to_order";
      } else if (qty > availableStock) {
        // Decision 1 — Partial Stock:
        // 0 < availableStock < qty and customer has NOT explicitly selected Made to Order!
        partialStockConflicts.push({
          productId: pRow.id,
          skuKey: skuStatus.skuKey,
          itemName: displayName,
          requestedQty: qty,
          availableStock,
          mtoMaxQtyPerOrder: skuStatus.mtoMaxQtyPerOrder,
          leadDays: skuStatus.leadDays,
        });
        continue;
      } else {
        itemFulfillmentType = "ready_to_wear";
      }
    } else {
      // stock_only
      if (availableStock < qty) {
        return {
          ok: false,
          status: 409,
          code: "INSUFFICIENT_STOCK",
          error:
            availableStock === 0
              ? `"${displayName}" is currently out of stock.`
              : `Only ${availableStock} unit(s) of "${displayName}" available in stock.`,
          details: {
            productId: pRow.id,
            skuKey: skuStatus.skuKey,
            availableStock,
            requestedQty: qty,
          },
        };
      }
      itemFulfillmentType = "ready_to_wear";
    }

    if (itemFulfillmentType === "ready_to_wear") {
      requestedRtwBySku.set(skuStatus.skuKey, alreadyRequestedInCart + qty);
      const existingRes = reservationsToCreateMap.get(skuStatus.skuKey);
      if (existingRes) {
        existingRes.quantity += qty;
      } else {
        reservationsToCreateMap.set(skuStatus.skuKey, {
          productId: pRow.id,
          variantId: skuStatus.variantId,
          size: skuStatus.sizeKey || reqSize,
          skuKey: skuStatus.skuKey,
          quantity: qty,
        });
      }
    }

    const unitPrice = skuStatus.unitPrice;
    subtotal += unitPrice * qty;
    totalWeightKg += garmentWeightKg(pRow.weight_kg) * qty;

    const itemImage =
      matchedColor?.thumbnailUrl ||
      matchedColor?.images?.[0] ||
      pRow.image ||
      "";

    const isMto = itemFulfillmentType === "made_to_order";

    resolvedOrderItems.push({
      productId: pRow.id,
      variantId: skuStatus.variantId !== "base" ? skuStatus.variantId : undefined,
      skuKey: skuStatus.skuKey,
      name: displayName,
      color: matchedColor && matchedColor.id !== "main-color" ? matchedColor.name : matchedColor?.name || undefined,
      colorHex: matchedColor?.colorHex,
      size: reqSize,
      fit: reqItem.fit?.trim() || undefined,
      wearTag: pRow.wear_tag || "unisex",
      price: unitPrice,
      quantity: qty,
      image: itemImage,
      fulfillmentType: itemFulfillmentType,
      isMadeToOrder: isMto,
      leadDays: isMto ? skuStatus.leadDays : undefined,
      productionStatus: isMto ? "queued" : "not_applicable",
      isBespoke: isMto || undefined,
      bespokeLeadDays: isMto ? skuStatus.leadDays : undefined,
    });
  }

  if (partialStockConflicts.length > 0) {
    const first = partialStockConflicts[0];
    return {
      ok: false,
      status: 409,
      code: "PARTIAL_STOCK_CHOICE_REQUIRED",
      error: `Only ${first.availableStock} unit(s) of "${first.itemName}" are available for immediate Ready to Wear dispatch. Please choose either the remaining ${first.availableStock} Ready to Wear unit(s) or order all ${first.requestedQty} as Made to Order (${first.leadDays} days production).`,
      partialStockConflicts,
    };
  }

  // 4. Server-authoritative Promotion Code validation
  let discount = 0;
  let validatedPromoCode: string | null = null;
  if (input.promotionCode && input.promotionCode.trim()) {
    const codeClean = input.promotionCode.trim().toUpperCase();
    const { data: promoRow } = await supabaseAdmin
      .from("promotion_codes")
      .select("*")
      .ilike("code", codeClean)
      .eq("active", true)
      .maybeSingle();

    if (!promoRow) {
      return {
        ok: false,
        status: 400,
        code: "PROMO_INVALID",
        error: "Invalid or inactive promotion code.",
      };
    }
    if (promoRow.expires_at && new Date(promoRow.expires_at).getTime() < Date.now()) {
      return {
        ok: false,
        status: 400,
        code: "PROMO_INVALID",
        error: "This promotion code has expired.",
      };
    }
    const pct = Number(promoRow.percentage || 0);
    discount = Math.round((subtotal * pct) / 100);
    validatedPromoCode = promoRow.code;
  }

  let customerPhone = input.customerPhone.trim();

  // 5. Requote DHL and store the destination used for the label.
  let shippingCost = 0;
  let shippingAddress = input.shippingAddress.trim();
  const dhlSuffix = /\s*\| DHL\[[^\]]*\](?: \(international\))?$/;
  if (input.shippingOption === "dhl") {
    const normalized = normalizePhone(customerPhone, input.phoneCountry);
    if (!normalized) return { ok: false, status: 400, code: "SHIPPING_ERROR", error: "Enter a valid DHL recipient phone and confirm its phone country, or use the full international number." };
    customerPhone = normalized;
    const city = input.destinationDetails?.city?.trim();
    const postalCode = input.destinationDetails?.postalCode?.trim() || "";
    const countryCode = input.destinationDetails?.countryCode?.trim().toUpperCase();
    const addressLine1 = input.destinationDetails?.addressLine1?.trim();
    const region = input.destinationDetails?.region?.trim();
    const isInternational = input.shippingDestination === "international";
    if (
      !city || /[|\[\]]/.test(city + postalCode) ||
      !countryCode || !/^[A-Z]{2}$/.test(countryCode) ||
      !addressLine1 || (isInternational ? countryCode === "GH" : countryCode !== "GH")
    ) {
      return {
        ok: false,
        status: 400,
        code: "SHIPPING_ERROR",
        error: "Enter a valid DHL delivery address for the selected destination.",
      };
    }

    if (!qualifiesDhlStreet(addressLine1, countryCode, postalCode)) {
      return { ok: false, status: 400, code: "SHIPPING_ERROR", error: "For DHL, enter a street, building or landmark with at least two words, or a valid GhanaPost GPS code." };
    }
    try {
      const calculateRate = params.calculateShippingRate || (await import("./dhl")).getShippingRates;
      const rate = await calculateRate({
        destination: { city, postalCode, countryCode, addressLine1, region },
        weightKg: totalWeightKg,
      });
      if (!Number.isFinite(rate.price) || rate.price <= 0) {
        throw new Error("DHL Express did not return a valid shipping price.");
      }
      shippingCost = Math.round(rate.price * 100) / 100;
      shippingAddress = shippingAddress.replace(dhlSuffix, "");
      const streetField = addressLine1 || region ? `|${encodeURIComponent(addressLine1 ?? "")}` : "";
      const regionField = region ? `|${encodeURIComponent(region)}` : "";
      shippingAddress += ` | DHL[${city}|${postalCode}|${countryCode}${streetField}${regionField}]`;
      if (isInternational) shippingAddress += " (international)";
    } catch (err) {
      const { DhlAddressRejected } = await import("./dhl");
      console.error("DHL rate failed.", err);
      return {
        ok: false,
        status: 400,
        code: "SHIPPING_ERROR",
        error: err instanceof DhlAddressRejected ? err.message : "Delivery could not be priced just now. Please check the address and try again.",
      };
    }
  } else if (dhlSuffix.test(shippingAddress)) {
    return {
      ok: false,
      status: 400,
      code: "SHIPPING_ERROR",
      error: "Choose DHL to place an order with DHL delivery.",
    };
  }

  const amountPesewas = Math.max(0, Math.round((subtotal - discount + shippingCost) * 100));
  const total = amountPesewas / 100;

  const sanitizedFirstItem = (resolvedOrderItems[0]?.name || "ITEM")
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 20)
    .toUpperCase();
  const uniqueSuffix = crypto.randomBytes(4).toString("hex").toUpperCase();
  const paymentRef = `ORDER-${sanitizedFirstItem}-${uniqueSuffix}`;

  const reservationsArray = [...reservationsToCreateMap.values()].sort((a, b) =>
    a.skuKey.localeCompare(b.skuKey),
  );

  // 6. Execute Atomic RPC create_order_with_reservations
  const { data: rpcData, error: rpcErr } = await supabaseAdmin.rpc(
    "create_order_with_reservations",
    {
      p_idempotency_key: cleanIdempotencyKey || null,
      p_user_id: input.userId?.trim() || null,
      p_customer_name: input.customerName.trim(),
      p_customer_email: input.customerEmail.trim(),
      p_customer_phone: customerPhone,
      p_shipping_address: shippingAddress,
      p_items: resolvedOrderItems,
      p_subtotal: subtotal,
      p_discount: discount,
      p_shipping_cost: shippingCost,
      p_total: total,
      p_promotion_code: validatedPromoCode,
      p_notes: input.notes?.trim() || null,
      p_payment_ref: paymentRef,
      p_reservations: reservationsArray,
      p_reservation_ttl_seconds: input.reservationTtlSeconds ?? 900,
    },
  );

  if (rpcErr) {
    const msg = String(rpcErr.message || "");
    if (msg.includes("INSUFFICIENT_STOCK")) {
      return {
        ok: false,
        status: 409,
        code: "INSUFFICIENT_STOCK",
        error: "One or more items in your cart just sold out or are reserved by another shopper.",
      };
    }
    return {
      ok: false,
      status: 500,
      code: "SERVER_ERROR",
      error: msg || "Could not create order.",
    };
  }

  const rpcResult = rpcData as { order?: OrderRow; idempotent?: boolean } | null;
  const createdOrder = rpcResult?.order as OrderRow;
  const finalRef = createdOrder?.payment_ref || paymentRef;
  const finalTotal = Number(createdOrder?.total ?? total);

  return {
    ok: true,
    status: 200,
    idempotent: Boolean(rpcResult?.idempotent),
    order: createdOrder,
    paystackReference: finalRef,
    amountPesewas: Math.round(finalTotal * 100),
  };
}

// ── 2) Shared Payment Verification & Reconciliation (Callback + Webhook) ─────

export async function verifyAndReconcileOrderPayment(params: {
  supabaseAdmin: SupabaseClient;
  emailSender: OrderEmailSender;
  reference: string;
  orderId?: string;
  paystackSecretKey: string;
  verifyPaystack?: PaystackOrderVerifier;
}): Promise<{
  ok: boolean;
  status: number;
  error?: string;
  alreadyPaid?: boolean;
  orderStatus?: string;
  stockConflictFlagged?: boolean;
  order?: OrderRow;
  outboxProcessed?: number;
}> {
  const ref = String(params.reference || "").trim();
  const explicitOrderId = String(params.orderId || "").trim();

  if (!ref) {
    return { ok: false, status: 400, error: "Missing payment reference." };
  }

  // 1. Locate order by id or payment_ref
  let orderRow: OrderRow | null = null;
  if (explicitOrderId) {
    const { data } = await params.supabaseAdmin
      .from("orders")
      .select("*")
      .eq("id", explicitOrderId)
      .maybeSingle();
    orderRow = data;
  } else {
    const { data } = await params.supabaseAdmin
      .from("orders")
      .select("*")
      .eq("payment_ref", ref)
      .maybeSingle();
    orderRow = data;
  }

  if (!orderRow) {
    return { ok: false, status: 404, error: "Order not found." };
  }

  if (orderRow.payment_ref && orderRow.payment_ref.trim() !== "" && orderRow.payment_ref.trim() !== ref) {
    return {
      ok: false,
      status: 400,
      error: "Payment reference does not match the order's assigned reference.",
    };
  }

  // 2. Verify with Paystack server-side
  const verifier = params.verifyPaystack || defaultPaystackOrderVerifier;
  const verifyRes = await verifier(ref, params.paystackSecretKey);
  const tx = verifyRes.data;

  if (!verifyRes.ok || !verifyRes.status || tx?.status !== "success") {
    return {
      ok: false,
      status: 400,
      error: "Payment verification failed.",
    };
  }

  if (tx.currency && String(tx.currency).toUpperCase() !== "GHS") {
    return {
      ok: false,
      status: 400,
      error: `Invalid payment currency (${tx.currency}). Expected GHS.`,
    };
  }

  const expectedPesewas = Math.round(Number(orderRow.total) * 100);
  const verifiedPesewas =
    tx.amount != null ? Number(tx.amount) : expectedPesewas;

  if (verifiedPesewas !== expectedPesewas) {
    return {
      ok: false,
      status: 400,
      error: `Payment amount mismatch. Expected ${expectedPesewas} pesewas, received ${verifiedPesewas}.`,
    };
  }

  const metaOrderId =
    tx.metadata?.orderId?.trim() ||
    tx.metadata?.order_id?.trim() ||
    tx.metadata?.custom_fields?.find((f) => f.variable_name === "order_id")?.value?.trim() ||
    "";

  if (metaOrderId && metaOrderId !== orderRow.id) {
    return {
      ok: false,
      status: 400,
      error: "Payment metadata order_id does not match this order.",
    };
  }

  // 3. Execute atomic database reconciliation (idempotent lock + reservation settlement + outbox insert)
  const adminEmail = getOrdersAdminEmail();
  const { data: recData, error: recErr } = await params.supabaseAdmin.rpc(
    "reconcile_order_payment",
    {
      p_order_id: orderRow.id,
      p_payment_ref: ref,
      p_verified_amount_pesewas: verifiedPesewas,
      p_admin_email: adminEmail,
    },
  );

  if (recErr || !recData) {
    return {
      ok: false,
      status: 500,
      error: serviceError(recErr, "The payment could not be confirmed just now.").message,
    };
  }

  if (!recData.ok) {
    return {
      ok: false,
      status: Number(recData.status || 400),
      error: recData.error || "Order payment reconciliation rejected.",
    };
  }

  // 4. Flush pending outbox notifications (durable: if this fails or crashes, cron/worker retries)
  let outboxProcessed = 0;
  try {
    const flushRes = await processOrderNotificationOutbox({
      supabaseAdmin: params.supabaseAdmin,
      emailSender: params.emailSender,
      orderId: orderRow.id,
      workerId: `reconcile-${orderRow.id.slice(0, 8)}`,
    });
    outboxProcessed = flushRes.sentCount;
  } catch (err) {
    console.error("Outbox immediate flush error (will be retried by outbox worker):", err);
  }

  try {
    const { cancelUnpaidOrderReminder } = await import("./unpaidCheckout");
    await cancelUnpaidOrderReminder({
      supabaseAdmin: params.supabaseAdmin,
      orderId: orderRow.id,
    });
  } catch (err) {
    console.error("Cancel unpaid checkout reminder failed:", err);
  }

  return {
    ok: true,
    status: 200,
    alreadyPaid: Boolean(recData.alreadyPaid),
    orderStatus: recData.orderStatus,
    stockConflictFlagged: Boolean(recData.stockConflictFlagged),
    order: recData.order,
    outboxProcessed,
  };
}

// ── 3) Durable Order Notification Outbox Worker (Atomic Claims + Backoff) ────

/** Delays between in-request attempts. Resend idempotency keys make repeats safe. */
const SEND_RETRY_DELAYS_MS = [1500, 4000];
/** Give up on a single provider request after this long, so a hung call can't eat the function. */
const SEND_TIMEOUT_MS = 15_000;
/** Pause between consecutive sends to stay under Resend's per-second rate limit. */
const SEND_PACING_MS = 650;
/** Longest Retry-After we will wait out inside a request; anything longer is left to the next pass. */
const MAX_INLINE_RETRY_AFTER_MS = 10_000;

/** Errors that will fail the same way on every retry (bad key, sender, payload or quota). */
const NON_RETRYABLE_ERRORS = new Set([
  "missing_api_key",
  "invalid_api_key",
  "restricted_api_key",
  "invalid_from_address",
  "validation_error",
  "invalid_parameter",
  "missing_required_field",
  "invalid_attachment",
  "monthly_quota_exceeded",
  "daily_quota_exceeded",
]);

export class OrderEmailSendError extends Error {
  constructor(
    message: string,
    readonly statusCode: number | null,
    readonly code: string | null,
    /** Seconds the provider asked us to wait (Retry-After), if any. */
    readonly retryAfterSeconds: number,
  ) {
    super(message);
    this.name = "OrderEmailSendError";
  }
}

function retryAfterSeconds(headers: Record<string, string> | null | undefined): number {
  const raw = headers?.["retry-after"] ?? headers?.["Retry-After"];
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sendWithRetry(
  sender: OrderEmailSender,
  msg: OrderEmailMessage,
  options: { idempotencyKey?: string },
  label: string,
): Promise<OrderEmailSendResult> {
  let lastError: OrderEmailSendError | null = null;
  for (let attempt = 0; attempt <= SEND_RETRY_DELAYS_MS.length; attempt++) {
    if (attempt > 0) {
      const waitMs = Math.max(
        SEND_RETRY_DELAYS_MS[attempt - 1],
        (lastError?.retryAfterSeconds ?? 0) * 1000,
      );
      await sleep(waitMs);
    }
    try {
      const res = await sender.send(msg, { ...options, signal: AbortSignal.timeout(SEND_TIMEOUT_MS) });
      if (!res?.error) return res;
      lastError = new OrderEmailSendError(
        res.error.statusCode
          ? `HTTP ${res.error.statusCode} ${res.error.name || ""}: ${res.error.message || "Resend API error"}`.replace(/\s+:/, ":")
          : res.error.message || "Resend API error",
        res.error.statusCode ?? null,
        res.error.name ?? null,
        retryAfterSeconds(res.headers),
      );
    } catch (err) {
      const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
      lastError = new OrderEmailSendError(
        timedOut
          ? `Timed out after ${SEND_TIMEOUT_MS / 1000}s`
          : err instanceof Error
            ? err.message
            : String(err),
        null,
        timedOut ? "timeout" : null,
        0,
      );
    }
    console.error(`[order-email] ${label} attempt ${attempt + 1} failed: ${lastError.message}`);

    if (lastError.code && NON_RETRYABLE_ERRORS.has(lastError.code)) break;
    if (lastError.retryAfterSeconds * 1000 > MAX_INLINE_RETRY_AFTER_MS) break;
  }
  throw lastError ?? new OrderEmailSendError("Unknown email send failure", null, null, 0);
}

/**
 * Backoff before the next worker pass may retry a failed row. Kept short because due rows are
 * flushed on every checkout request (see flushDueOrderEmails), not only by the daily cron.
 */
function outboxBackoffSeconds(attempts: number): number {
  const ladder = [60, 120, 300, 600, 1800];
  return ladder[Math.min(Math.max(0, attempts - 1), ladder.length - 1)];
}

export async function processOrderNotificationOutbox(params: {
  supabaseAdmin: SupabaseClient;
  emailSender: OrderEmailSender;
  orderId?: string;
  limit?: number;
  workerId?: string;
}): Promise<{
  claimedCount: number;
  sentCount: number;
  failedCount: number;
  errors: string[];
}> {
  const workerId = params.workerId || `worker-${crypto.randomUUID().slice(0, 8)}`;
  const { data: claimedRows, error: claimErr } = await params.supabaseAdmin.rpc(
    "claim_order_notification_outbox_batch",
    {
      p_worker_id: workerId,
      p_limit: params.limit ?? 20,
      p_order_id: params.orderId ?? null,
    },
  );

  if (claimErr || !Array.isArray(claimedRows) || claimedRows.length === 0) {
    return { claimedCount: 0, sentCount: 0, failedCount: 0, errors: [] };
  }

  const fromEmail = getOrdersFromEmail();
  const adminOrdersUrl = getAdminOrdersUrl();

  let sentCount = 0;
  let failedCount = 0;
  const errors: string[] = [];

  for (const [index, outboxRow] of claimedRows.entries()) {
    if (index > 0) await sleep(SEND_PACING_MS);
    try {
      const { data: orderData, error: ordErr } = await params.supabaseAdmin
        .from("orders")
        .select("*")
        .eq("id", outboxRow.order_id)
        .maybeSingle();

      if (ordErr || !orderData) {
        throw new Error(`Order ${outboxRow.order_id} not found for outbox item ${outboxRow.id}`);
      }

      const displayOrderId =
        orderData.order_number || String(orderData.id).slice(0, 8).toUpperCase();
      const isAdminEvent = String(outboxRow.event_key).endsWith(":admin");
      const isConflictHold = Boolean(orderData.stock_conflict_flagged);

      const emailProps = {
        customerName: orderData.customer_name || "Customer",
        orderId: displayOrderId,
        items: Array.isArray(orderData.items) ? orderData.items : [],
        subtotal: orderData.subtotal != null ? Number(orderData.subtotal) : undefined,
        discount: Number(orderData.discount || 0),
        shippingCost: orderData.shipping_cost != null ? Number(orderData.shipping_cost) : 0,
        total: Number(orderData.total || 0),
        shippingAddress: orderData.shipping_address || "TBD",
        orderNote: isAdminEvent ? orderData.notes : undefined,
        dateOrdered: orderData.paid_at || orderData.created_at || new Date().toISOString(),
        isAdmin: isAdminEvent,
        adminOrdersUrl,
        stockConflictFlagged: isConflictHold,
      };

      const subject = isAdminEvent
        ? isConflictHold
          ? `ACTION REQUIRED: Order Hold (Stock Conflict) - ${displayOrderId}`
          : `New Order - ${displayOrderId}`
        : `Order Confirmation - ${displayOrderId}`;

      // Deterministic Resend Idempotency-Key per logical outbox record
      const idempotencyKey = `joey-order-outbox-${outboxRow.order_id}-${outboxRow.event_key}`.replace(
        /[^a-zA-Z0-9_-]/g,
        "-",
      );

      const sendRes = await sendWithRetry(
        params.emailSender,
        {
          from: `JOEY The brand <${fromEmail}>`,
          to: outboxRow.recipient,
          subject,
          react: OrderConfirmationEmail(emailProps),
          headers: {
            "X-Entity-Ref-ID": idempotencyKey,
          },
        },
        { idempotencyKey },
        `${outboxRow.event_key} (order ${outboxRow.order_id})`,
      );

      await params.supabaseAdmin
        .from("order_notification_outbox")
        .update({
          status: "sent",
          provider_message_id: sendRes?.data?.id || null,
          locked_until: null,
          // last_error is kept on success so earlier failures stay visible for diagnosis.
          updated_at: new Date().toISOString(),
        })
        .eq("id", outboxRow.id);

      sentCount += 1;
    } catch (err) {
      failedCount += 1;
      const errMsg = err instanceof Error ? err.message : String(err);
      errors.push(`${outboxRow.event_key}: ${errMsg}`);

      const attempts = Number(outboxRow.attempt_count || 1);
      const maxAttempts = Number(outboxRow.max_attempts || 6);
      const exhausted = attempts >= maxAttempts;
      const backoffSeconds = Math.max(
        outboxBackoffSeconds(attempts),
        err instanceof OrderEmailSendError ? Math.ceil(err.retryAfterSeconds) : 0,
      );
      console.error(
        `[order-email] ${outboxRow.event_key} (order ${outboxRow.order_id}) gave up for now` +
          (exhausted ? " — max attempts reached" : ` — next try in ${backoffSeconds}s`) +
          `: ${errMsg}`,
      );
      const nextAttemptIso = new Date(Date.now() + backoffSeconds * 1000).toISOString();

      await params.supabaseAdmin
        .from("order_notification_outbox")
        .update({
          status: exhausted ? "failed" : "pending",
          last_error: errMsg,
          locked_until: null,
          next_attempt_at: nextAttemptIso,
          updated_at: new Date().toISOString(),
        })
        .eq("id", outboxRow.id);
    }
  }

  return {
    claimedCount: claimedRows.length,
    sentCount,
    failedCount,
    errors,
  };
}
