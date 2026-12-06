import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { notifyAdmins } from '@/lib/notify-admins';
import { settleCustomerPayment } from '@/lib/customerPayment';
import { verifyTransaction, verifyTransfer } from '@/lib/flutterwave';

// Service-role client — webhooks have no user session. Keep the key server-only.
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

/**
 * Flutterwave webhook. Set the URL in Flutterwave dashboard > Settings > Webhooks:
 *   https://YOUR-DOMAIN/api/flutterwave/webhook
 * and put the same "Secret hash" you type there into FLUTTERWAVE_WEBHOOK_SECRET_HASH.
 *
 * We never trust the body: after the hash check we ask Flutterwave's API again
 * (verifyTransaction / verifyTransfer) and act only on THAT answer.
 */
export async function POST(req: NextRequest) {
  const expected = process.env.FLUTTERWAVE_WEBHOOK_SECRET_HASH;
  const hash = req.headers.get('verif-hash');
  if (!expected || !hash || hash !== expected) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let event: any;
  try { event = JSON.parse(await req.text()); } catch { return NextResponse.json({ received: true }); }
  // Flutterwave sends 'event' for v3 webhooks; older ones use 'event.type'
  const type: string = event.event ?? event['event.type'] ?? '';
  const data = event.data ?? event;

  // ── Money received: customer card / bank transfer, or a rider paying cash back ──
  if (type === 'charge.completed') {
    const reference = (data.tx_ref ?? data.txRef) as string | undefined;
    if (!reference) return NextResponse.json({ received: true });

    try {
      const tx = await verifyTransaction(reference);
      if (tx.state === 'unknown') return NextResponse.json({ received: false }, { status: 500 }); // Flutterwave retries
      if (tx.state !== 'success') return NextResponse.json({ received: true });

      const amountNaira = tx.amountNaira ?? 0;

      // Rider paid back cash-on-delivery money
      const meta = tx.metadata ?? {};
      if (meta.type === 'rider_remit' || reference.startsWith('REMIT-')) {
        const userId = meta.user_id as string | undefined;
        if (userId) {
          // The unique index on `reference` makes a repeated webhook harmless.
          await supabaseAdmin.from('wallet_transactions').insert({
            user_id: userId, role: 'rider', type: 'remittance',
            amount: amountNaira, status: 'available',
            description: 'Cash paid back to Drovo', reference,
          });
        }
        return NextResponse.json({ received: true });
      }

      // Customer order payment
      const r = await settleCustomerPayment(reference, amountNaira);
      if (r.result === 'underpaid') {
        await notifyAdmins({
          type: 'payment_underpaid',
          title: 'Customer paid less than the order total',
          body: `Reference ${reference}: paid ₦${Number(r.paidNaira).toLocaleString()}, order total ₦${Number(r.total).toLocaleString()}. The order was NOT marked paid.`,
          audience: 'admins_and_super',
          url: '/admin/orders',
        }).catch(() => {});
      }
      // The order may not be saved yet (phone still busy creating it). Ask Flutterwave to
      // send this again later - the checkout page also confirms it by itself.
      if (r.result === 'no_order' && reference.startsWith('drovo_')) {
        return NextResponse.json({ received: false, retry: true }, { status: 409 });
      }
    } catch (e) {
      console.error('flutterwave charge webhook error:', e);
      return NextResponse.json({ received: false }, { status: 500 });
    }
    return NextResponse.json({ received: true });
  }

  // ── Withdrawal results (money sent to a vendor's / rider's bank) ──
  if (type === 'transfer.completed') {
    const reference = data.reference as string | undefined;
    if (!reference) return NextResponse.json({ received: true });

    const state = await verifyTransfer(reference);
    if (state === 'success') {
      await supabaseAdmin.from('wallet_transactions').update({ status: 'paid' }).eq('reference', reference);
    } else if (state === 'failed' || state === 'reversed') {
      // 'failed' rows are not counted in the balance, so the money returns to the wallet.
      const { data: tx } = await supabaseAdmin.from('wallet_transactions')
        .update({ status: 'failed', description: 'Withdrawal failed. Money returned to your wallet.' })
        .eq('reference', reference).neq('status', 'paid').select('user_id, amount').maybeSingle();
      if (tx) {
        await supabaseAdmin.from('notifications').insert({
          user_id: tx.user_id, type: 'withdrawal_failed', title: 'Withdrawal failed',
          body: `Your withdrawal of ₦${Math.abs(Number(tx.amount)).toLocaleString()} could not be completed. The money is back in your wallet.`,
        });
      }
    } else if (state === 'unknown') {
      return NextResponse.json({ received: false }, { status: 500 });
    }
    return NextResponse.json({ received: true });
  }

  return NextResponse.json({ received: true });
}