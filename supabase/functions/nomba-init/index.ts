// NaijaFix Phase 2B-2 Step 3: Nomba TEST-mode payment initialization.
// Server-side only. Never exposes Nomba client secret to the client.
// Fetches an OAuth access token, creates a checkout order, stores the
// Nomba reference via the privileged initialize_nomba_reference() RPC.
//
// Amount is read from the database; the client never supplies it.
//
// Two Supabase clients are used intentionally:
//   1. USER client (ANON key + user token) -> auth.getUser(), payments
//      and bookings SELECTs. RLS enforces customer ownership on reads.
//   2. SERVICE client (service-role key) -> initialize_nomba_reference()
//      RPC. This is the ONLY privileged write path; it is service_role-
//      only so a customer cannot forge a Nomba reference.
//
// The payment status stays 'pending'; only confirm_nomba_payment() may
// move it to 'authorized' after server-side Nomba verification.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
}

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
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: CORS_HEADERS })
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
  }

  const supabaseUser = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
  )

  const { data: { user }, error: authError } = await supabaseUser.auth.getUser()
  if (authError || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
  }

  let body
  try { body = await req.json() } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
  }

  const bookingId = body?.booking_id
  const foodOrderId = body?.food_order_id
  const idempotencyKey = body?.idempotency_key
  if ((!bookingId && !foodOrderId) || !idempotencyKey) {
    return new Response(JSON.stringify({ error: 'booking_id or food_order_id and idempotency_key are required' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
  }

  if (foodOrderId) {
    const { data: foodOrder, error: foodOrderError } = await supabaseUser
      .from('food_orders')
      .select('id, customer_user_id, payment_status, status, total')
      .eq('id', foodOrderId)
      .maybeSingle()

    if (foodOrderError || !foodOrder || foodOrder.customer_user_id !== user.id) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
    }
    if (String(foodOrder.payment_status || '').toLowerCase() !== 'pending') {
      return new Response(JSON.stringify({ error: 'Payment already progressed past pending', status: foodOrder.payment_status }), { status: 409, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
    }
    if (String(foodOrder.status || '').toLowerCase() === 'cancelled') {
      return new Response(JSON.stringify({ error: 'Order is cancelled' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
    }

    const amountNgn = Number(foodOrder.total)
    if (!Number.isFinite(amountNgn) || amountNgn <= 0) {
      return new Response(JSON.stringify({ error: 'Invalid payment amount' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
    }

    const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}')
    const serviceKey =
      Deno.env.get('EWIZZY_SERVICE_ROLE_KEY') ||
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ||
      Deno.env.get('SUPABASE_SERVICE_KEY') ||
      secretKeys.default ||
      secretKeys.SUPABASE_SERVICE_KEY ||
      ''
    if (!serviceKey) {
      return new Response(JSON.stringify({ error: 'Server-side credentials are not configured' }), { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
    }

    const supabaseService = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey)

    let payment: any = null
    const { data: existingPayment } = await supabaseService
      .from('payments')
      .select('id, food_order_id, customer_user_id, amount, currency, status, idempotency_key, nomba_reference')
      .eq('food_order_id', foodOrderId)
      .maybeSingle()

    if (existingPayment) {
      if (existingPayment.status !== 'pending') {
        return new Response(JSON.stringify({ error: 'Payment already progressed past pending', status: existingPayment.status }), { status: 409, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
      }
      if (existingPayment.idempotency_key && existingPayment.idempotency_key !== idempotencyKey) {
        return new Response(JSON.stringify({ error: 'Payment already initialized with a different idempotency key', status: existingPayment.status }), { status: 409, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
      }
      payment = existingPayment
    } else {
      const { data: insertedPayment, error: insertError } = await supabaseService
        .from('payments')
        .insert({
          food_order_id: foodOrderId,
          entity_type: 'food_order',
          customer_user_id: user.id,
          provider_user_id: null,
          amount: amountNgn,
          currency: 'NGN',
          status: 'pending',
          idempotency_key: idempotencyKey,
        })
        .select('id, food_order_id, customer_user_id, amount, currency, status, idempotency_key, nomba_reference')
        .single()

      if (insertError) {
        const { data: racedPayment } = await supabaseService
          .from('payments')
          .select('id, food_order_id, customer_user_id, amount, currency, status, idempotency_key, nomba_reference')
          .eq('food_order_id', foodOrderId)
          .maybeSingle()
        if (!racedPayment) {
          let serviceRoleClaim = 'unknown'
          try {
            const parts = String(serviceKey).split('.')
            if (parts.length === 3) {
              const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')))
              serviceRoleClaim = payload?.role || 'missing'
            }
          } catch {
            serviceRoleClaim = 'unreadable'
          }
          console.error('nomba-init food order payment insert failed:', insertError?.message, 'service_role_claim=', serviceRoleClaim)
          return new Response(JSON.stringify({ error: 'Failed to create payment', stage: 'payment_insert', detail: insertError.message, service_role_claim: serviceRoleClaim }), { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
        }
        payment = racedPayment
      } else {
        payment = insertedPayment
      }
    }

    if (!payment || payment.customer_user_id !== user.id) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
    }

    const amountString = amountNgn.toFixed(2)
    const accessToken = await getNombaAccessToken()
    const accountId = Deno.env.get('NOMBA_ACCOUNT_ID')!
    const callbackUrl = `${Deno.env.get('SITE_URL') || ''}/#/payment-return?food_order_id=${foodOrderId}&payment_id=${payment.id}&provider=nomba`

    const checkoutRes = await fetch(`${NOMBA_BASE_URL}/v1/checkout/order`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'accountId': accountId,
      },
      body: JSON.stringify({
        order: {
          amount: amountString,
          currency: payment.currency || 'NGN',
          customerEmail: user.email || `${user.id}@example.com`,
          callbackUrl,
          customerId: user.id,
        orderMetaData: {
          food_order_id: String(foodOrderId),
          payment_id: String(payment.id),
          provider: 'nomba',
        },
        allowedPaymentMethods: ['Card', 'Transfer'],
      },
      }),
    })

    const checkoutData = await checkoutRes.json()
    if (!checkoutRes.ok || checkoutData.code !== '00' || !checkoutData.data) {
      console.error('nomba-init food order checkout failed:', checkoutData?.code || checkoutRes.status)
return new Response(JSON.stringify({ error: 'Nomba checkout initialization failed', stage: 'nomba_checkout', detail: checkoutData }), { status: 502, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
    }

    const { checkoutLink, orderReference: returnedOrderReference } = checkoutData.data

    const { data: result, error: rpcError } = await supabaseService.rpc(
      'initialize_nomba_reference',
      {
        p_payment_id: payment.id,
        p_nomba_reference: returnedOrderReference,
      }
    )

    if (rpcError) {
return new Response(JSON.stringify({ error: 'Failed to store Nomba reference', stage: 'nomba_reference_rpc', detail: rpcError.message }), { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
    }

    return new Response(JSON.stringify({
      ok: true,
      payment_id: result.payment_id,
      nomba_reference: result.nomba_reference,
      checkout_link: checkoutLink,
      order_reference: returnedOrderReference,
      amount_ngn: amountNgn,
      currency: payment.currency,
      status: result.status,
      food_order_id: foodOrderId,
    }), { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
  }

  const { data: payment, error: paymentError } = await supabaseUser
    .from('payments')
    .select('id, booking_id, customer_user_id, provider_user_id, amount, currency, status, idempotency_key, nomba_reference')
    .eq('booking_id', bookingId)
    .eq('idempotency_key', idempotencyKey)
    .maybeSingle()

  if (paymentError) {
    return new Response(JSON.stringify({ error: 'Failed to load payment' }), { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
  }
  if (!payment) {
    return new Response(JSON.stringify({ error: 'No payment initiated for this booking' }), { status: 404, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
  }
  if (payment.customer_user_id !== user.id) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
  }
  if (payment.status !== 'pending') {
    return new Response(JSON.stringify({ error: 'Payment already progressed past pending', status: payment.status }), { status: 409, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
  }

  const { data: booking, error: bookingError } = await supabaseUser
    .from('bookings')
    .select('id, status, customer_user_id, provider_user_id')
    .eq('id', bookingId)
    .maybeSingle()
  if (bookingError || !booking || booking.customer_user_id !== user.id) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
  }
  if (!['accepted', 'provider on the way', 'in progress', 'completed'].includes((booking.status || '').toLowerCase())) {
    return new Response(JSON.stringify({ error: 'Booking is not eligible for payment' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
  }

  const amountNgn = Number(payment.amount)
  if (!Number.isFinite(amountNgn) || amountNgn <= 0) {
    return new Response(JSON.stringify({ error: 'Invalid payment amount' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
  }

  // Nomba expects amount as a string in major currency units (naira, not kobo)
  const amountString = amountNgn.toFixed(2)

  const accessToken = await getNombaAccessToken()
  const accountId = Deno.env.get('NOMBA_ACCOUNT_ID')!

  // The callback URL must identify the payment using values we control
  // (booking_id + payment_id). The Nomba-generated orderReference is only
  // known AFTER the create-order response, so it cannot be embedded here.
  const callbackUrl = `${Deno.env.get('SITE_URL') || ''}/#/payment-return?booking_id=${bookingId}&payment_id=${payment.id}&provider=nomba`

  const checkoutRes = await fetch(`${NOMBA_BASE_URL}/v1/checkout/order`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'accountId': accountId,
    },
    body: JSON.stringify({
      order: {
        amount: amountString,
        currency: payment.currency || 'NGN',
        customerEmail: user.email || `${user.id}@example.com`,
        callbackUrl,
        customerId: user.id,
        orderMetaData: {
          booking_id: String(bookingId),
          payment_id: String(payment.id),
          provider: 'nomba',
        },
        allowedPaymentMethods: ['Card', 'Transfer'],
      },
    }),
  })

  const checkoutData = await checkoutRes.json()
  if (!checkoutRes.ok || checkoutData.code !== '00' || !checkoutData.data) {
    return new Response(JSON.stringify({ error: 'Nomba checkout initialization failed', detail: checkoutData }), { status: 502, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
  }

  const { checkoutLink, orderReference: returnedOrderReference } = checkoutData.data

  // Store the Nomba reference through the privileged service_role-only RPC.
  const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}')
  const serviceKey =
    secretKeys.default ||
    secretKeys.SUPABASE_SERVICE_KEY ||
    Deno.env.get('EWIZZY_SERVICE_ROLE_KEY') ||
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ||
    Deno.env.get('SUPABASE_SERVICE_KEY') ||
    ''
  if (!serviceKey) {
    return new Response(JSON.stringify({ error: 'Server-side credentials are not configured' }), { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
  }

  const supabaseService = createClient(
    Deno.env.get('SUPABASE_URL')!,
    serviceKey
  )

  const { data: result, error: rpcError } = await supabaseService.rpc(
    'initialize_nomba_reference',
    {
      p_payment_id: payment.id,
      p_nomba_reference: returnedOrderReference,
    }
  )

  if (rpcError) {
    console.error('nomba-init food order reference RPC failed:', rpcError?.message)
    return new Response(JSON.stringify({ error: 'Failed to store Nomba reference', detail: rpcError.message }), { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
  }

  return new Response(JSON.stringify({
    ok: true,
    payment_id: result.payment_id,
    nomba_reference: result.nomba_reference,
    checkout_link: checkoutLink,
    order_reference: returnedOrderReference,
    amount_ngn: amountNgn,
    currency: payment.currency,
    status: result.status,
  }), { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })
}
)
