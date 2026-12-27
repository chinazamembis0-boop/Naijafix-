const naira = (value) => {
  const amount = Number(value || 0)
  return '₦' + amount.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function paymentProviderLabel(payment) {
  if (!payment) return 'Unknown'
  if (payment.nomba_reference) return 'Nomba'
  if (payment.paystack_reference) return 'Paystack'
  return 'Unknown'
}

export function paymentStatusLabel(status) {
  switch (String(status || '').toLowerCase()) {
    case 'authorized':
    case 'captured':
    case 'released':
      return 'PAID'
    case 'pending':
      return 'PENDING'
    case 'unpaid':
      return 'UNPAID'
    case 'failed':
      return 'FAILED'
    case 'refunded':
      return 'REFUNDED'
    default:
      return String(status || 'UNKNOWN').toUpperCase()
  }
}

export function payoutStatusLabel(status) {
  switch (String(status || '').toLowerCase()) {
    case 'succeeded':
      return 'PAID TO PROVIDER'
    case 'processing':
      return 'PROCESSING'
    case 'pending':
      return 'AWAITING COMPLETION'
    case 'pending_review':
      return 'AWAITING VERIFICATION'
    case 'failed':
      return 'FAILED'
    case 'canceled':
      return 'CANCELED'
    default:
      return String(status || 'NOT RELEASED').toUpperCase()
  }
}

export function paymentDate(payment) {
  const value = payment?.authorized_at || payment?.captured_at || payment?.created_at
  return value ? new Date(value).toLocaleString() : 'N/A'
}

export function PaymentSummary({ payment, payout, showActions = false, onRetryPayout, busy = false }) {
  if (!payment) return null

  const isPaid = ['authorized', 'captured', 'released'].includes(String(payment.status || '').toLowerCase())
  const payoutStatus = String(payout?.status || '').toLowerCase()
  const payoutPending = ['pending', 'processing', 'pending_review'].includes(payoutStatus)
  const payoutFailed = payoutStatus === 'failed'

  return (
    <div
      style={{
        marginTop: 10,
        padding: 12,
        borderRadius: 10,
        background: 'var(--nf-bg, #f6f7f9)',
        border: `1px solid ${isPaid ? '#bbf7d0' : payoutFailed ? '#fecaca' : '#e5e7eb'}`,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <strong>
          {isPaid ? 'Payment received — PAID' : `Payment status: ${paymentStatusLabel(payment.status)}`}
        </strong>
        <span
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: isPaid ? '#166534' : payoutFailed ? '#991b1b' : '#92400e',
          }}
        >
          {isPaid ? 'PAID' : paymentStatusLabel(payment.status)}
        </span>
      </div>

      <p style={{ margin: '8px 0 2px' }}>
        Amount: <strong>{naira(payment.amount)} {payment.currency || 'NGN'}</strong>
      </p>
      <p style={{ margin: '2px 0' }}>
        Provider: <strong>{paymentProviderLabel(payment)}</strong>
      </p>
      <p style={{ margin: '2px 0' }}>
        Transaction reference: <code>{payment.paystack_reference || payment.nomba_reference || 'N/A'}</code>
      </p>
      <p style={{ margin: '2px 0' }}>Payment date: {paymentDate(payment)}</p>
      <p style={{ margin: '2px 0' }}>
        Booking: #{payment.booking_id}
        {payout ? (
          <> • Payout: <strong>{payoutStatusLabel(payout.status)}</strong></>
        ) : (
          <> • Payout: <strong>AWAITING COMPLETION OF WORK</strong></>
        )}
      </p>

      {isPaid && (
        <p style={{ margin: '6px 0 2px', fontSize: 13, color: '#166534' }}>
          {payoutStatus === 'succeeded'
            ? 'Ewizzy has released the provider payout.'
            : payoutPending
              ? 'The payment is held by Ewizzy and is awaiting completion of the work before payout.'
              : 'The payment is held by Ewizzy and will be released after the work is completed and the payout is verified.'}
        </p>
      )}

      {payout?.failure_reason && (
        <p style={{ margin: '6px 0 2px', color: '#991b1b', fontSize: 13 }}>
          Payout issue: {payout.failure_reason}
        </p>
      )}

      {payout?.nomba_transfer_id && (
        <p style={{ margin: '2px 0', fontSize: 12 }}>
          Nomba transfer ID: <code>{payout.nomba_transfer_id}</code>
        </p>
      )}

      {showActions && (payoutStatus === 'failed' || payoutStatus === 'pending_review' || payoutStatus === 'pending') && onRetryPayout && (
        <button
          type="button"
          className="dash-btn dash-btn-outline dash-btn-sm"
          style={{ marginTop: 8 }}
          disabled={busy}
          onClick={() => onRetryPayout(payout)}
       >
          {busy ? 'Processing...' : payoutStatus === 'pending_review' ? 'Retry payout after verification' : 'Retry payout'}
        </button>
      )}
    </div>
  )
}