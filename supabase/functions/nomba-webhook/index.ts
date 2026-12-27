// NaijaFix Phase 2B-2 Step 3: Nomba TEST-mode webhook receiver.
// Server-side only. Validates HMAC-SHA256 signature using the Nomba
// signature key, verifies the transaction server-side, and updates
// payment state through the protected confirm_nomba_payment() RPC.
// Never trusts amount/status blindly from the webhook payload.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const WEBHOOK_SECRET = Deno.env.get('NOMBA_WEBHOOK_SECRET')
const NOMBA_BASE_URL = Deno.env.get('NOMBA_BASE_URL') || 'https://api.nomba.com'

async function getNombaAccessToken(): Promise<string> {
  const clientId = Deno.env.get('NOMBA_CLIENT_ID')
  const clientSecret = Deno.env.get('NOMBA_CLIENT_SECRET')
  const accountId = Deno.env.get('NOMBA_ACCOUNT_ID')
  if (!clientId || !clientSecret || !accountId) {
    throw new Error('Nomba credentials are not configured')
  }

  const tokenRes = await fetch(`${NOMBA_BASE_URL}/v1/auth/token/issue`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'accountId': accountId,
    },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
    }),
  })

  if (!tokenRes.ok) {
    const errBody = await tokenRes.text()
    throw new Error(`Nomba token request failed: ${tokenRes.status} ${errBody}`)
  }

  const tokenData = await tokenRes.json()
  if (tokenData?.code !== '00') {
    throw new Error(`Nomba token request failed: ${tokenData?.description || tokenData?.code || 'unknown error'}`)
  }
  const accessToken = tokenData?.data?.access_token
  if (!accessToken) {
    throw new Error('Nomba token response missing access_token')
  }
  return accessToken
}

async function hmacSha256Base64(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message))
  return btoa(String.fromCharCode(...new Uint8Array(sig)))
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  const signature = req.headers.get('nomba-signature') || req.headers.get('nomba-sig-value')
  const timestamp = req.headers.get('nomba-timestamp')
  if (!signature || !timestamp) {
    return new Response('Missing signature headers', { status: 401 })
  }

  if (!WEBHOOK_SECRET) {
    return new Response('Webhook secret not configured', { status: 500 })
  }

  const rawBody = await req.text()

  let event
  try { event = JSON.parse(rawBody) } catch {
    return new Response('Invalid JSON', { status: 400 })
  }

  // Nomba signs a canonical nine-field string, NOT the raw body, using the
  // nomba-timestamp header. See Webhook docs -> "Webhook signature verification":
  //   {event_type}:{requestId}:{merchant.userId}:{merchant.walletId}:
  //   {transaction.transactionId}:{transaction.type}:{transaction.time}:
  //   {transaction.responseCode}:{nomba-timestamp}
  // with responseCode "null" normalised to "". HMAC-SHA256 -> Base64, and the
  // comparison is case-insensitive. Invalid signatures are rejected.
  const merchant = event?.data?.merchant || {}
  const transaction = event?.data?.transaction || {}
  const rawResponseCode = transaction?.responseCode
  const transactionResponseCode = rawResponseCode === 'null' ? '' : (rawResponseCode ?? '')

  const canonicalPayload = [
    event?.event_type || event?.event || '',
    event?.requestId ?? '',
    merchant?.userId ?? '',
    merchant?.walletId ?? '',
    transaction?.transactionId ?? '',
    transaction?.type ?? '',
    transaction?.time ?? '',
    transactionResponseCode,
    timestamp,
  ].join(':')

  const expected = await hmacSha256Base64(canonicalPayload, WEBHOOK_SECRET)
  if (expected.toLowerCase() !== String(signature).trim().toLowerCase()) {
    return new Response('Invalid signature', { status: 401 })
  }

  const eventType = event?.event_type || event?.event
  const data = event?.data || event
  // Defect 3: inspect the documented payload locations for the transaction
  // reference: data.order.orderReference, data.order.orderId,
  // data.transaction.transactionId, data.transaction.merchantTxRef.
  const candidateRefs = [
    data?.order?.orderReference,
    data?.order?.orderId,
    data?.transaction?.transactionId,
    data?.transaction?.merchantTxRef,
  ].filter((ref) => typeof ref === 'string' && ref.trim() !== '')

  if (candidateRefs.length === 0) {
    return new Response('OK: no reference', { status: 200 })
  }

  // Deduplicate while preserving order.
  const uniqueRefs = [...new Set(candidateRefs)]
  // Placeholder; resolved to the stored reference below.
  let nombaReference = uniqueRefs[0]

  const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}')
  const serviceKey =
    secretKeys.default ||
    secretKeys.SUPABASE_SERVICE_KEY ||
    Deno.env.get('EWIZZY_SERVICE_ROLE_KEY') ||
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ||
    Deno.env.get('SUPABASE_SERVICE_KEY') ||
    ''
  if (!serviceKey) {
    return new Response('Server-side credentials are not configured', { status: 500 })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    serviceKey
  )

  const { data: payment, error: paymentError } = await supabase
    .from('payments')
    .select('id, booking_id, customer_user_id, amount, currency, status, nomba_reference, food_order_id, entity_type')
    .in('nomba_reference', uniqueRefs)
    .maybeSingle()

  if (paymentError || !payment) {
    return new Response('OK: unknown reference', { status: 200 })
  }

  // Use the canonical STORED reference for all downstream handling (audit +
  // server-side re-verification), never the raw webhook candidate alone.
  nombaReference = payment.nomba_reference

  let foodOrder: any = null
  if (payment.food_order_id) {
    const { data } = await supabase
      .from('food_orders')
      .select('id, customer_user_id, payment_status, total, restaurant_id')
      .eq('id', payment.food_order_id)
      .maybeSingle()
    foodOrder = data
  }

  if (payment.status === 'authorized' || payment.status === 'released' || payment.status === 'refunded') {
    return new Response('OK: already advanced', { status: 200 })
  }

  // Defect 5: idempotency. If this (reference, event_type) was already
  // recorded/processed, ack without reprocessing or re-confirming. The audit
  // row is inserted AFTER successful processing (below) so a failed
  // verification never leaves an orphan "processed" record.
  const { data: existingEvent, error: existingErr } = await supabase
    .from('nomba_webhooks')
    .select('id')
    .eq('nomba_reference', nombaReference)
    .eq('event_type', eventType)
    .maybeSingle()

  if (existingErr) {
    // Could not determine state -> do not falsely ack; signal for retry.
    return new Response('ERROR: duplicate check failed', { status: 500 })
  }
  if (existingEvent) {
    return new Response('OK: already processed', { status: 200 })
  }

  if (eventType === 'payment_success' || eventType === 'charge.success' || eventType === 'transaction.success') {
    if (payment.status === 'failed') {
      // failed -> authorized is not an allowed transition. A late success on an
      // already-failed payment cannot be applied; ack without confirming to
      // avoid a retry storm (no double-confirm).
      return new Response('OK: already failed (terminal)', { status: 200 })
    }

    const accessToken = await getNombaAccessToken()
    const accountId = Deno.env.get('NOMBA_ACCOUNT_ID')!

    // Defect 4: server-side re-verification via Nomba's documented endpoint.
    // Never confirm based on the webhook notification alone.
    const verifyRes = await fetch(
      `${NOMBA_BASE_URL}/v1/transactions/accounts/single?orderReference=${encodeURIComponent(nombaReference)}`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'accountId': accountId,
        },
      }
    )
    const verifyData = await verifyRes.json()

    // 3. Response code must be exactly "00".
    if (!verifyRes.ok || verifyData?.code !== '00' || !verifyData?.data) {
      return new Response('OK: verification failed', { status: 200 })
    }
    const tx = verifyData.data

    // 4/5. Read the correct fields and match the verified reference against
    // the stored payment reference (onlineCheckoutOrderId/Reference, etc.).
    const txReference =
      tx?.onlineCheckoutOrderReference ||
      tx?.onlineCheckoutOrderId ||
      tx?.orderReference ||
      tx?.orderId
    if (txReference !== nombaReference) {
      return new Response('OK: verification failed', { status: 200 })
    }

    // 6. Compare amounts numerically (API may return "202.8" vs 202.80).
    const expectedAmount = foodOrder ? Number(foodOrder.total) : Number(payment.amount)
    const txAmount = Number(tx?.amount ?? tx?.onlineCheckoutAmount ?? tx?.transactionAmount)
    if (!Number.isFinite(txAmount) || Math.abs(txAmount - expectedAmount) > 0.001) {
      return new Response('OK: amount mismatch', { status: 200 })
    }

    // 7. Validate currency.
    const txCurrency = tx?.currency || tx?.onlineCheckoutCurrency
    if (txCurrency && txCurrency !== (payment.currency || 'NGN')) {
      return new Response('OK: currency mismatch', { status: 200 })
    }

    // 8. Only confirm when the verified status is SUCCESS; otherwise reject
    //    (do not mark a pending/processing payment as failed here).
    if ((tx?.status || '').toUpperCase() !== 'SUCCESS') {
      return new Response('OK: verification failed', { status: 200 })
    }

    // 10. Confirm only after all checks passed. Check the RPC result: a
    //     confirmation error must NOT be acked as success (it did not commit;
    //     the RPC is atomic, so a retry can safely reprocess).
    if (foodOrder) {
      if (payment.status === 'authorized' || payment.status === 'released' || payment.status === 'refunded') {
        // already handled above
      } else {
        await supabase.from('payments').update({ status: 'authorized', authorized_at: new Date().toISOString(), captured_at: new Date().toISOString() }).eq('id', payment.id).eq('status', 'pending')
        await supabase.from('food_orders').update({ payment_status: 'paid', updated_at: new Date().toISOString() }).eq('id', foodOrder.id)

        const { data: restaurant } = await supabase.from('restaurants').select('owner_user_id').eq('id', foodOrder.restaurant_id).maybeSingle()
        await supabase.rpc('create_notification', { p_user_id: payment.customer_user_id, p_type: 'payment', p_title: 'Payment confirmed', p_message: `Your food order payment was confirmed.` })
        if (restaurant?.owner_user_id) {
          await supabase.rpc('create_notification', { p_user_id: restaurant.owner_user_id, p_type: 'payment', p_title: 'Order paid', p_message: `A customer payment was confirmed for order ${foodOrder.id}.` })
        }
      }
    } else {
      const { error: confirmError } = await supabase.rpc('confirm_nomba_payment', {
        p_booking_id: payment.booking_id,
        p_nomba_reference: nombaReference,
        p_authorized: true,
      })
      if (confirmError) {
        return new Response('ERROR: confirmation failed', { status: 500 })
      }
    }

    // Defect 5: record the audit row AFTER successful processing so a failed
    // verification never leaves an orphan "processed" record. A 23505 unique
    // violation means a concurrent duplicate already recorded it; the
    // confirmation RPC is idempotent so no double-confirm occurs.
    const { error: insertErr } = await supabase.from('nomba_webhooks').insert({
      payment_id: payment.id,
      nomba_reference,
      event_type: eventType,
      signature_valid: true,
      payload: event,
    })
    if (insertErr && insertErr.code !== '23505') {
      // Real DB error: do not falsely ack as fully processed; signal retry.
      return new Response('ERROR: audit insert failed', { status: 500 })
    }
    return new Response('OK', { status: 200 })
  }

  if (eventType === 'payment_failed' || eventType === 'charge.failed' || eventType === 'transaction.failed') {
    if (payment.status === 'failed') {
      // Already failed; do not re-confirm (failed -> failed is not an allowed
      // transition). Ack to avoid a retry storm on duplicate failures.
      return new Response('OK: already failed', { status: 200 })
    }

    if (foodOrder) {
      await supabase.from('payments').update({ status: 'failed' }).eq('id', payment.id).eq('status', 'pending')
      await supabase.from('food_orders').update({ payment_status: 'failed', updated_at: new Date().toISOString() }).eq('id', foodOrder.id)
    } else {
      const { error: confirmErr } = await supabase.rpc('confirm_nomba_payment', {
        p_booking_id: payment.booking_id,
        p_nomba_reference: nombaReference,
        p_authorized: false,
      })
      if (confirmErr) {
        return new Response('ERROR: failure confirmation failed', { status: 500 })
      }
    }

    // Defect 5: record the audit row after processing (non-throwing on a
    // concurrent duplicate; the unique constraint is preserved).
    const { error: insertErr } = await supabase.from('nomba_webhooks').insert({
      payment_id: payment.id,
      nomba_reference,
      event_type: eventType,
      signature_valid: true,
      payload: event,
    })
    if (insertErr && insertErr.code !== '23505') {
      return new Response('ERROR: audit insert failed', { status: 500 })
    }
    return new Response('OK', { status: 200 })
  }

  return new Response('OK: unhandled event', { status: 200 })
}
)
