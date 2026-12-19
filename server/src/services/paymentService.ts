import crypto from 'node:crypto';
import { env } from '../config/env.js';

export interface QuotationPartItem {
  name: string;
  sku?: string;
  quantity: number;
  unit_price: number;
  is_original: boolean;
}

export function computeQuotationTotals(params: {
  partsItems: QuotationPartItem[];
  labourCharge: number;
  taxRate?: number; // e.g. 0.18 GST
  regionalMedianTotal?: number;
  suspiciousMultiplier?: number;
}) {
  const partsTotal = params.partsItems.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const labour = Math.max(0, params.labourCharge);
  const subtotal = partsTotal + labour;
  const taxAmount = Math.round(subtotal * (params.taxRate ?? 0.18) * 100) / 100;
  const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;

  const mult = params.suspiciousMultiplier ?? 2.0;
  const suspiciousPriceFlag =
    typeof params.regionalMedianTotal === 'number' &&
    params.regionalMedianTotal > 0 &&
    totalAmount > params.regionalMedianTotal * mult;

  return {
    parts_total: Math.round(partsTotal * 100) / 100,
    labour_charge: Math.round(labour * 100) / 100,
    tax_amount: taxAmount,
    total_amount: totalAmount,
    suspicious_price_flag: suspiciousPriceFlag,
  };
}

export function verifyRazorpayPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret?: string;
}): boolean {
  const secret = params.secret ?? env.RAZORPAY_KEY_SECRET;
  if (!secret || !params.signature) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(params.signature, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signature: string;
  secret?: string;
}): boolean {
  const secret = params.secret ?? env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !params.signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(params.rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(params.signature, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function createGatewayOrder(params: {
  amountInr: number;
  receipt: string;
}): Promise<{ gateway: 'razorpay' | 'sandbox_demo'; gatewayOrderId: string }> {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    return {
      gateway: 'sandbox_demo',
      gatewayOrderId: `order_sandbox_${crypto.randomBytes(6).toString('hex')}`,
    };
  }

  const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(params.amountInr * 100),
      currency: 'INR',
      receipt: params.receipt.slice(0, 40),
    }),
  });

  if (!res.ok) {
    throw new Error(`Payment gateway order creation failed (${res.status})`);
  }

  const data = (await res.json()) as { id: string };
  return { gateway: 'razorpay', gatewayOrderId: data.id };
}
