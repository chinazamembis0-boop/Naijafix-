// Ewizzy: provider payout processor (Nomba bank transfer).
//
// This function is the ONLY place that initiates a real payout. It is called
// after the authoritative customer completion has enqueued a payout row, and
// by an admin reconciliation run for pending/processing payouts.
//
// Safety rules:
//   * provider_payouts.payment_id is unique, so one payment can never produce
//     two payouts or two transfers.
//   * prepare_provider_payout() moves pending -> processing under a row lock,
//     so concurrent callers cannot both start a transfer.
//   * A transfer with a known merchantTxRef is never re-initiated blindly.
//     Pending/processing payouts are requeried through Nomba's transaction
//     endpoint first. Failed/refunded payouts may be retried with the same
//     reference; Nomba's duplicate handling/requery resolves the truth.
//   * The payout and payment are marked succeeded only after Nomba returns a
//     successful terminal status (or a requery confirms SUCCESS).
//   * Failed/pending payouts remain visible and are never treated as paid.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const NOMBA_BASE_URL = Deno.env.get('NOMBA_BASE_URL') || 'https://api.nomba.com'

async function getServiceClient() {
  const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}')
  const serviceKey =
    secretKeys.default ||
    secretKeys.SUPABASE_SERVICE_KEY ||
    Deno.env.get('EWIZZY_SERVICE_ROLE_KEY') ||
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ||
    Deno.env.get('SUPABASE_SERVICE_KEY') ||
    ''

  if (!serviceKey) {
    throw new Error('Server-side credentials are not configured')
  }

  return createClient(Deno.env.get('SUPABASE_URL')!, serviceKey)
}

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

async function nombaRequery(accessToken: string, transactionRef: string): Promise<any> {
  const res = await fetch(
    `${NOMBA_BASE_URL}/v1/transactions/accounts/single?transactionRef=${encodeURIComponent(transactionRef)}`,
    {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'accountId': Deno.env.get('NOMBA_ACCOUNT_ID')!,
      },
    }
  )

  let payload: any = null
  try {
    payload = await res.json()
  } catch {
    payload = null
  }

  return { res, payload }
}

function terminalStatus(payload: any): string {
  return String(payload?.data?.status || payload?.status || '').toUpperCase()
}

function transferId(payload: any): string {
  return payload?.data?.id || payload?.data?.transactionId || ''
}

async function finishPayout(
  service: any,
  payoutId: number,
  status: 'succeeded' | 'failed',
  transferIdValue: string,
  reference: string,
  failureReason: string | null
): Promise<any> {
  const { data, error } = await service.rpc('finish_provider_payout', {
    p_payout_id: payoutId,
    p_status: status,
    p_transfer_id: transferIdValue || null,
    p_reference: reference || null,
    p_failure_reason: failureReason,
  })

  if (error) {
    throw new Error(`Failed to record payout ${status}: ${error.message}`)
  }

  return data
}

async function requeryAndFinish(service: any, payout: any, accessToken: string): Promise<any> {
  const ref = payout.nomba_transfer_id || payout.nomba_reference
  if (!ref) {
    return {
      payout_id: payout.id,
      status: payout.status,
      outcome: 'pending',
      reason: 'payout has no Nomba reference; cannot reconcile',
    }
  }

  const { res, payload } = await nombaRequery(accessToken, ref)
  const status = terminalStatus(payload)

  if (!res.ok || !payload || payload?.code !== '00' || !payload?.data) {
    // Unknown/not-yet-visible. Keep the payout processing; do not initiate a
    // second transfer and do not mark it failed without evidence.
    return {
      payout_id: payout.id,
      status: 'processing',
      outcome: 'pending',
      reason: 'Nomba requery unavailable or transaction not found yet',
    }
  }

  if (status === 'SUCCESS') {
    return finishPayout(service, payout.id, 'succeeded', transferId(payload), ref, null)
  }

  if (status === 'REFUND' || status === 'CANCELLED' || status === 'PAYMENT_FAILED') {
    return finishPayout(
      service,
      payout.id,
      'failed',
      transferId(payload),
      ref,
      `Nomba transfer ${status.toLowerCase()}`
    )
  }

  return {
    payout_id: payout.id,
    status: 'processing',
    outcome: 'pending',
    reason: `Nomba status is ${status || 'UNKNOWN'}`,
  }
}

async function processPayout(service: any, payoutId: number): Promise<any> {
  const { data: prepared, error: prepareError } = await service.rpc('prepare_provider_payout', {
    p_payout_id: payoutId,
  })

  if (prepareError) {
    throw new Error(`Failed to prepare payout: ${prepareError.message}`)
  }

  if (!prepared?.success && !prepared?.payout) {
    return { payout_id: payoutId, status: 'unknown', outcome: 'error', reason: 'prepare failed' }
  }

  if (prepared.action === 'none') {
    return { payout_id: payoutId, status: 'succeeded', outcome: 'already_succeeded' }
  }

  if (prepared.action === 'hold') {
    return {
      payout_id: payoutId,
      status: prepared.payout?.status || 'pending_review',
      outcome: 'held',
      reason: prepared.reason || 'payout is on hold',
    }
  }

  if (prepared.action === 'reconcile') {
    const accessToken = await getNombaAccessToken()
    return requeryAndFinish(service, prepared.payout, accessToken)
  }

  const payout = prepared.payout
  const { data: details, error: detailsError } = await service
    .from('provider_payout_details')
    .select('*')
    .eq('provider_user_id', payout.provider_user_id)
    .eq('is_verified', true)
    .maybeSingle()

  if (detailsError || !details) {
    return finishPayout(
      service,
      payoutId,
      'failed',
      '',
      payout.nomba_reference || '',
      'Provider payout details are missing or not verified by Ewizzy'
    )
  }

  const accessToken = await getNombaAccessToken()
  const reference = payout.nomba_reference || `EWIZZY-PAYOUT-${payout.id}`

  if (!payout.nomba_reference) {
    // Persist the deterministic reference before the call. This is the
    // idempotency key and lets reconciliation requery even if the HTTP call
    // is lost.
    await service.rpc('finish_provider_payout', {
      p_payout_id: payoutId,
      p_status: 'processing',
      p_transfer_id: null,
      p_reference: reference,
      p_failure_reason: null,
    })
  }

  const senderName = Deno.env.get('EWIZZY_SENDER_NAME') || 'Ewizzy'

  let transferRes: Response
  let payload: any = null
  try {
    transferRes = await fetch(`${NOMBA_BASE_URL}/v2/transfers/bank`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'accountId': Deno.env.get('NOMBA_ACCOUNT_ID')!,
      },
      body: JSON.stringify({
        amount: Number(payout.amount),
        accountNumber: details.account_number,
        accountName: details.account_name,
        bankCode: details.bank_code,
        merchantTxRef: reference,
        senderName,
        narration: `Provider payout for booking #${payout.booking_id}`,
      }),
    })
  } catch (error) {
    // The reference is already stored and the payout is processing. Never
    // retry blindly from here; admin reconciliation will requery by reference.
    await service.rpc('finish_provider_payout', {
      p_payout_id: payoutId,
      p_status: 'processing',
      p_transfer_id: null,
      p_reference: reference,
      p_failure_reason: 'Network error while contacting Nomba; awaiting reconciliation',
    })
    return {
      payout_id: payoutId,
      status: 'processing',
      outcome: 'pending',
      reason: 'Network error; reconciliation required',
    }
  }

  try {
    payload = await transferRes.json()
  } catch {
    payload = null
  }

  const status = terminalStatus(payload)
  const code = String(payload?.code || '')

  if (transferRes.ok && ['00', '200', '201'].includes(code) && status === 'SUCCESS') {
    return finishPayout(service, payoutId, 'succeeded', transferId(payload), reference, null)
  }

  if (['REFUND', 'CANCELLED', 'PAYMENT_FAILED'].includes(status)) {
    return finishPayout(
      service,
      payoutId,
      'failed',
      transferId(payload),
      reference,
      `Nomba transfer ${status.toLowerCase()}`
    )
  }

  if (transferRes.ok && ['00', '200', '201'].includes(code) && ['PENDING_BILLING', 'NEW', 'PROCESSING'].includes(status)) {
    const reconciled = await requeryAndFinish(service, { ...payout, nomba_transfer_id: transferId(payload) || null, nomba_reference: reference }, accessToken)
    if (reconciled.outcome === 'pending') {
      await service.rpc('finish_provider_payout', {
        p_payout_id: payoutId,
        p_status: 'processing',
        p_transfer_id: transferId(payload) || null,
        p_reference: reference,
        p_failure_reason: null,
      })
    }
    return reconciled
  }

  if (transferRes.status === 409 || transferRes.status === 400) {
    // Duplicate merchantTxRef or validation error. Resolve via requery before
    // deciding anything; never blindly re-init with a new reference.
    const reconciled = await requeryAndFinish(service, { ...payout, nomba_reference: reference }, accessToken)
    if (reconciled.outcome === 'pending') {
      return finishPayout(
        service,
        payoutId,
        'failed',
        transferId(payload),
        reference,
        `Nomba rejected the transfer (${transferRes.status}): ${JSON.stringify(payload || {}).slice(0, 500)}`
      )
    }
    return reconciled
  }

  // Ambiguous HTTP failure: keep processing with the stored reference so a
  // retry/reconcile requeries instead of initiating a second transfer.
  await service.rpc('finish_provider_payout', {
    p_payout_id: payoutId,
    p_status: 'processing',
    p_transfer_id: transferId(payload) || null,
    p_reference: reference,
    p_failure_reason: `Nomba HTTP ${transferRes.status}; awaiting reconciliation`,
  })

  return {
    payout_id: payoutId,
    status: 'processing',
    outcome: 'pending',
    reason: `Nomba HTTP ${transferRes.status}; reconciliation required`,
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: CORS_HEADERS })
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }

  const supabaseUser = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
  )

  const { data: { user }, error: authError } = await supabaseUser.auth.getUser()
  if (authError || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }

  let body: any = {}
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }

  let service: any
  try {
    service = await getServiceClient()
  } catch (error) {
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }

  const { data: profile } = await service
    .from('profiles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle()

  const isAdmin = profile?.role === 'admin'

  if (body.mode === 'reconcile') {
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      })
    }

    const { data: payouts, error: payoutError } = await service
      .from('provider_payouts')
      .select('id')
      .in('status', ['pending', 'processing'])
      .order('id', { ascending: true })
      .limit(25)

    if (payoutError) {
      return new Response(JSON.stringify({ error: 'Failed to load payouts' }), {
        status: 500,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      })
    }

    const results: any[] = []
    for (const row of payouts || []) {
      try {
        results.push(await processPayout(service, row.id))
      } catch (error) {
        results.push({
          payout_id: row.id,
          status: 'error',
          outcome: 'error',
          reason: (error as Error).message,
        })
      }
    }

    return new Response(JSON.stringify({ success: true, results }), {
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }

  const bookingId = Number(body.booking_id)
  if (!Number.isFinite(bookingId) || bookingId <= 0) {
    return new Response(JSON.stringify({ error: 'booking_id is required' }), {
      status: 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }

  const { data: booking, error: bookingError } = await service
    .from('bookings')
    .select('id, customer_user_id, provider_user_id, status')
    .eq('id', bookingId)
    .maybeSingle()

  if (bookingError || !booking) {
    return new Response(JSON.stringify({ error: 'Booking not found' }), {
      status: 404,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }

  if (!(booking.customer_user_id === user.id ||
        booking.provider_user_id === user.id ||
        isAdmin)) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }

  const { data: payouts, error: payoutError } = await service
    .from('provider_payouts')
    .select('id')
    .eq('booking_id', bookingId)
    .order('id', { ascending: false })
    .limit(1)

  if (payoutError) {
    return new Response(JSON.stringify({ error: 'Failed to load payout' }), {
      status: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }

  if (!payouts || payouts.length === 0) {
    return new Response(JSON.stringify({ error: 'No payout has been queued for this booking' }), {
      status: 404,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }

  try {
    const result = await processPayout(service, payouts[0].id)
    return new Response(JSON.stringify({ success: true, booking_id: bookingId, ...result }), {
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }
})