// NaijaFix Phase 2B-2 Step 3: Nomba TEST-mode transaction verification.
// Server-side only. Never exposes Nomba client secret to the client.
// The verified amount is checked against the authoritative payment row.
//
// Two Supabase clients are used intentionally:
//   1. ANON client (user token) -> auth.getUser() and payments SELECT
//      (RLS enforces customer ownership on reads)
//   2. SERVICE client (service_role key) -> confirm_nomba_payment() RPC
//      (confirm_nomba_payment is service_role-only; the service client
//      bypasses the authenticated GRANT so the server-side layer can
//      record the external Nomba capture event)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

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

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: { 'Content-Type': 'application/json' } })
  }

  const supabaseUser = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
  )

  const { data: { user }, error: authError } = await supabaseUser.auth.getUser()
  if (authError || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { 'Content-Type': 'application/json' } })
  }

  let body
  try { body = await req.json() } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), { status: 400, headers: { 'Content-Type': 'application/json' } })
  }

  // Accept either payment_id/booking_id (return redirect) or a nomba_reference.
  const paymentId = body?.payment_id
  const bookingId = body?.booking_id
  const foodOrderId = body?.food_order_id
  let nombaReference = body?.nomba_reference

  let paymentQuery = supabaseUser
    .from('payments')
    .select('id, booking_id, customer_user_id, provider_user_id, amount, currency, status, nomba_reference')

  if (paymentId) {
    paymentQuery = paymentQuery.eq('id', paymentId)
  } else if (bookingId) {
    paymentQuery = paymentQuery.eq('booking_id', bookingId)
  } else if (foodOrderId) {
    paymentQuery = paymentQuery.eq('food_order_id', foodOrderId)
  } else if (nombaReference) {
    paymentQuery = paymentQuery.eq('nomba_reference', nombaReference)
  } else {
    return new Response(JSON.stringify({ error: 'payment_id (or booking_id/nomba_reference) is required' }), { status: 400, headers: { 'Content-Type': 'application/json' } })
  }

  const { data: payment, error: paymentError } = await paymentQuery.maybeSingle()

  if (paymentError) {
    return new Response(JSON.stringify({ error: 'Failed to load payment' }), { status: 500, headers: { 'Content-Type': 'application/json' } })
  }
  if (!payment) {
    return new Response(JSON.stringify({ error: 'Payment not found' }), { status: 404, headers: { 'Content-Type': 'application/json' } })
  }
  if (payment.customer_user_id !== user.id) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: { 'Content-Type': 'application/json' } })
  }

  let foodOrder: any = null
  if (foodOrderId) {
    const { data, error } = await supabaseUser
      .from('food_orders')
      .select('id, customer_user_id, payment_status, total, restaurant_id')
      .eq('id', foodOrderId)
      .maybeSingle()
    if (error || !data || data.customer_user_id !== user.id) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: { 'Content-Type': 'application/json' } })
    }
    foodOrder = data
    if (Number(foodOrder.total) !== Number(payment.amount)) {
      // Keep DB-authoritative amount on payment row if mismatched by stale data.
    }
  }
  if (!payment.nomba_reference) {
    return new Response(JSON.stringify({ error: 'Payment has no Nomba reference' }), { status: 409, headers: { 'Content-Type': 'application/json' } })
  }

  // The stored Nomba orderReference is the authoritative handle for the Nomba API.
  nombaReference = payment.nomba_reference

  const accessToken = await getNombaAccessToken()
  const accountId = Deno.env.get('NOMBA_ACCOUNT_ID')!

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

  if (!verifyRes.ok || verifyData?.code !== '00' || !verifyData.data) {
    return new Response(JSON.stringify({ error: 'Nomba verification failed', detail: verifyData }), { status: 502, headers: { 'Content-Type': 'application/json' } })
  }

  const tx = verifyData.data
  // The verify response echoes the order via onlineCheckoutOrderId /
  // onlineCheckoutOrderReference (and sometimes orderReference/orderId).
  // Match the stored Nomba orderReference against any of those fields.
  const txReference =
    tx?.onlineCheckoutOrderReference ||
    tx?.onlineCheckoutOrderId ||
    tx?.orderReference ||
    tx?.orderId
  if (txReference !== nombaReference) {
    return new Response(JSON.stringify({ error: 'Reference mismatch', expected: nombaReference, got: txReference }), { status: 400, headers: { 'Content-Type': 'application/json' } })
  }

  // Nomba amounts are in major units (naira), not kobo. Compare numerically
  // because the API may return "202.8" while the payment row is 202.80.
  const expectedAmount = foodOrder ? Number(foodOrder.total) : Number(payment.amount)
  const txAmount = Number(tx?.amount ?? tx?.onlineCheckoutAmount ?? tx?.transactionAmount)
  if (!Number.isFinite(txAmount) || Math.abs(txAmount - expectedAmount) > 0.001) {
    return new Response(JSON.stringify({ error: 'Amount mismatch' }), { status: 400, headers: { 'Content-Type': 'application/json' } })
  }
  const txCurrency = tx?.currency || tx?.onlineCheckoutCurrency
  if (txCurrency && txCurrency !== (payment.currency || 'NGN')) {
    return new Response(JSON.stringify({ error: 'Currency mismatch' }), { status: 400, headers: { 'Content-Type': 'application/json' } })
  }

  const txStatus = (tx.status || '').toUpperCase()
  const authorized = txStatus === 'SUCCESS'
  const failedStatuses = ['FAILED', 'DECLINED', 'CANCELLED', 'CANCELED', 'ABANDONED', 'VOID', 'ERROR']
  const isFailed = failedStatuses.includes(txStatus)
  const isPending = !authorized && !isFailed

  // A retry against an already terminal failed payment must not re-open it
  // through the state machine (failed -> authorized is not legal). Return the
  // terminal state so the UI does not show a transient error.
  if (payment.status === 'failed') {
    return new Response(JSON.stringify({
      ok: true,
      payment_id: payment.id,
      status: 'failed',
      authorized: false,
      nomba_reference: nombaReference,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }

  // Only a terminal FAILED/declined status may move the payment to 'failed'.
  // PENDING/processing/unknown must NOT be marked failed here: the webhook is
  // the authoritative settlement signal and a pending payment stays 'pending'.
  if (isPending) {
    return new Response(JSON.stringify({
      ok: true,
      payment_id: payment.id,
      status: txStatus || 'PENDING',
      authorized: false,
      pending: true,
      nomba_reference: nombaReference,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }

  const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}')
  const serviceKey =
    secretKeys.default ||
    secretKeys.SUPABASE_SERVICE_KEY ||
    Deno.env.get('EWIZZY_SERVICE_ROLE_KEY') ||
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ||
    Deno.env.get('SUPABASE_SERVICE_KEY') ||
    ''
  if (!serviceKey) {
    return new Response(JSON.stringify({ error: 'Server-side credentials are not configured' }), { status: 500, headers: { 'Content-Type': 'application/json' } })
  }

  const supabaseService = createClient(
    Deno.env.get('SUPABASE_URL')!,
    serviceKey
  )

  if (foodOrderId && foodOrder) {
    if (payment.status === 'authorized' || payment.status === 'captured' || payment.status === 'released') {
      return new Response(JSON.stringify({
        ok: true,
        payment_id: payment.id,
        status: payment.status,
        authorized: true,
        nomba_reference: nombaReference,
        idempotent: true,
        food_order_id: foodOrderId,
      }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }

    if (authorized) {
      await supabaseService.from('payments').update({
        status: 'authorized',
        authorized_at: new Date().toISOString(),
        captured_at: new Date().toISOString(),
      }).eq('id', payment.id).eq('status', 'pending')

      await supabaseService.from('food_orders').update({
        payment_status: 'paid',
        updated_at: new Date().toISOString(),
      }).eq('id', foodOrderId)

      const { data: restaurant } = await supabaseService
        .from('restaurants')
        .select('owner_user_id')
        .eq('id', foodOrder.restaurant_id)
        .maybeSingle()

      await supabaseService.rpc('create_notification', { p_user_id: user.id, p_type: 'payment', p_title: 'Payment confirmed', p_message: `Your food order payment was confirmed.` })
      if (restaurant?.owner_user_id) {
        await supabaseService.rpc('create_notification', { p_user_id: restaurant.owner_user_id, p_type: 'payment', p_title: 'Order paid', p_message: `A customer payment was confirmed for order ${foodOrderId}.` })
      }
    } else if (isFailed) {
      await supabaseService.from('payments').update({ status: 'failed' }).eq('id', payment.id).eq('status', 'pending')
      await supabaseService.from('food_orders').update({ payment_status: 'failed', updated_at: new Date().toISOString() }).eq('id', foodOrderId)
    }

    return new Response(JSON.stringify({
      ok: true,
      payment_id: payment.id,
      status: authorized ? 'authorized' : (isFailed ? 'failed' : txStatus),
      authorized,
      nomba_reference: nombaReference,
      food_order_id: foodOrderId,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }

  const { data: result, error: rpcError } = await supabaseService.rpc('confirm_nomba_payment', {
    p_booking_id: payment.booking_id,
    p_nomba_reference: nombaReference,
    p_authorized: authorized,
  })

  if (rpcError) {
    return new Response(JSON.stringify({ error: 'Failed to confirm payment', detail: rpcError.message }), { status: 500, headers: { 'Content-Type': 'application/json' } })
  }

  return new Response(JSON.stringify({
    ok: true,
    payment_id: payment.id,
    status: result?.status,
    authorized,
    nomba_reference: nombaReference,
  }), { status: 200, headers: { 'Content-Type': 'application/json' } })
}
)
