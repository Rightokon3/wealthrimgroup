// Server-only Flutterwave (v3) helpers: payments, payouts, refunds, balance.
// Never import into a 'use client' file. Uses FLUTTERWAVE_SECRET_KEY.
// NOTE: Flutterwave works in NAIRA (not kobo like Paystack).
const API = 'https://api.flutterwave.com/v3';

// Every call has a time limit, so a bad network can never leave a request hanging forever.
const TIMEOUT_MS = 20000;

async function call(path: string, method: 'GET' | 'POST', body?: any) {
  try {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const json: any = await res.json().catch(() => ({}));
    return { ok: res.ok && json.status === 'success', json, message: json.message as string | undefined, httpStatus: res.status, network: false };
  } catch (e: any) {
    // timed out / no connection: we do NOT know whether Flutterwave received it
    console.error('[flutterwave network]', method, path.split('?')[0], e?.name, e?.message, e?.cause?.code ?? '');
    return { ok: false, json: {} as any, message: 'The network is unstable. Please try again.', httpStatus: 0, network: true };
  }
}

export async function listBanks(): Promise<{ name: string; code: string }[]> {
  const r = await call('/banks/NG', 'GET');
  if (!r.ok) throw new Error(r.message ?? 'Could not load banks');
  const seen = new Set<string>();
  return (r.json.data as any[])
    .filter(b => b.code && !seen.has(b.code) && seen.add(b.code))
    .map(b => ({ name: b.name as string, code: String(b.code) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Looks up the account holder's name. */
export async function resolveAccount(accountNumber: string, bankCode: string): Promise<{ name?: string; message?: string; rateLimited?: boolean }> {
  const r = await call('/accounts/resolve', 'POST', { account_number: accountNumber, account_bank: bankCode });
  if (r.ok && r.json.data?.account_name) return { name: r.json.data.account_name as string };
  console.error('[flutterwave resolve]', r.httpStatus, r.message);
  return { message: r.message, rateLimited: r.httpStatus === 429 || /limit|too many/i.test(r.message ?? '') };
}

/**
 * Sends money to a bank account. (Flutterwave has no "recipient" step: bank code + account number go in directly.)
 * unknown = true means we cannot tell if Flutterwave received it. NEVER treat that as a failure.
 * status: 'NEW' | 'PENDING' | 'SUCCESSFUL' | 'FAILED'
 */
export async function sendTransfer(opts: {
  amountNaira: number; bankCode: string; accountNumber: string; reference: string; reason: string;
}) {
  const r = await call('/transfers', 'POST', {
    account_bank: opts.bankCode,
    account_number: opts.accountNumber,
    amount: opts.amountNaira,
    narration: opts.reason,
    currency: 'NGN',
    reference: opts.reference,
    debit_currency: 'NGN',
  });
  const unknown = r.network || r.httpStatus >= 500;
  return { ok: r.ok, status: (r.json?.data?.status as string | undefined), message: r.message, unknown };
}

export type TransferState = 'success' | 'pending' | 'failed' | 'reversed' | 'not_found' | 'unknown';

/** Asks Flutterwave what really happened to a transfer, by our reference. The source of truth. */
export async function verifyTransfer(reference: string): Promise<TransferState> {
  const r = await call(`/transfers?reference=${encodeURIComponent(reference)}`, 'GET');
  if (r.network || r.httpStatus >= 500) return 'unknown';
  if (!r.ok) return r.httpStatus === 404 ? 'not_found' : 'unknown';
  const list = Array.isArray(r.json.data) ? r.json.data : [];
  const t = list.find((x: any) => x.reference === reference) ?? list[0];
  if (!t) return 'not_found';
  const st = String(t.status ?? '').toUpperCase();
  if (st === 'SUCCESSFUL') return 'success';
  if (st === 'FAILED') return 'failed';
  return 'pending'; // NEW, PENDING, QUEUED...
}

export interface TxResult {
  state: 'success' | 'failed' | 'pending' | 'unknown';
  amountNaira?: number;
  metadata?: any;
  id?: number;
  channel?: string;
  paidAt?: string;
  reason?: string;
}

/** Asks Flutterwave whether a payment (by our tx_ref) really succeeded. Checks status, currency. */
export async function verifyTransaction(reference: string): Promise<TxResult> {
  const r = await call(`/transactions/verify_by_reference?tx_ref=${encodeURIComponent(reference)}`, 'GET');
  if (r.network || r.httpStatus >= 500) return { state: 'unknown' };
  if (!r.ok) {
    // "No transaction was found" = customer has not paid (yet)
    if (r.httpStatus === 400 || r.httpStatus === 404) return { state: 'pending', reason: r.message };
    return { state: 'unknown' };
  }
  const d = r.json.data ?? {};
  const st = String(d.status ?? '').toLowerCase();
  if (st === 'successful' && d.currency === 'NGN') {
    return { state: 'success', amountNaira: Number(d.amount), metadata: d.meta, id: d.id, channel: d.payment_type, paidAt: d.created_at };
  }
  if (st === 'failed' || st === 'cancelled') return { state: 'failed', reason: d.processor_response };
  return { state: 'pending' };
}

/** Creates a Flutterwave hosted payment page (card or bank transfer) for a rider remittance. */
export async function initializePayment(opts: {
  email: string; amountNaira: number; reference: string; callbackUrl: string; metadata: Record<string, any>; name?: string;
}) {
  const r = await call('/payments', 'POST', {
    tx_ref: opts.reference,
    amount: opts.amountNaira,
    currency: 'NGN',
    redirect_url: opts.callbackUrl,
    payment_options: 'card,banktransfer,ussd',
    customer: { email: opts.email, name: opts.name },
    meta: opts.metadata,
    customizations: { title: 'Drovo' },
  });
  if (!r.ok) throw new Error(r.message ?? 'Could not start the payment');
  return r.json.data.link as string;
}

/** Money available for payouts in your Flutterwave account, in naira. */
export async function getFlutterwaveBalance(): Promise<number | null> {
  const r = await call('/balances/NGN', 'GET');
  if (!r.ok) return null;
  return Number(r.json.data?.available_balance ?? 0);
}

// ── Refunds ───────────────────────────────────────────────
export type RefundStatus = 'pending' | 'processing' | 'processed' | 'failed' | 'needs_attention';

/** Turns Flutterwave's wording into the values we store. */
export function normalizeRefundStatus(s?: string | null): RefundStatus {
  const v = (s ?? '').toLowerCase();
  if (v === 'completed' || v === 'processed' || v === 'successful') return 'processed';
  if (v === 'pending' || v === 'processing') return 'processing';
  if (v === 'failed') return 'failed';
  return 'pending';
}

export interface RefundResult { ok: boolean; status?: RefundStatus; refundId?: string; error?: string }

/**
 * Refunds a payment IN FULL. `transaction` is the tx_ref saved on the order
 * (we look up Flutterwave's own transaction id from it).
 */
export async function createFlutterwaveRefund(opts: { transaction: string; reason?: string }): Promise<RefundResult> {
  if (!process.env.FLUTTERWAVE_SECRET_KEY) return { ok: false, error: 'FLUTTERWAVE_SECRET_KEY is not set on the server.' };
  const tx = await verifyTransaction(opts.transaction);
  if (tx.state !== 'success' || !tx.id || tx.amountNaira == null) {
    return { ok: false, error: 'Could not find a successful payment for this order at Flutterwave.' };
  }
  const r = await call(`/transactions/${tx.id}/refund`, 'POST', { amount: tx.amountNaira });
  if (!r.ok) return { ok: false, error: r.message ?? `Flutterwave returned an error (${r.httpStatus}).` };
  return {
    ok: true,
    status: normalizeRefundStatus(r.json.data?.status),
    refundId: r.json.data?.id != null ? String(r.json.data.id) : undefined,
  };
}