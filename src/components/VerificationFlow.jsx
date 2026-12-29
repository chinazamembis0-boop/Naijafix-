import { useState, useEffect } from 'react'
import {
  DashboardCard,
  SectionHeader,
  VerificationCard,
  DocPreview,
  LoadingState,
} from './DashboardUI.jsx'
import {
  loadCustomerVerification,
  submitCustomerVerification,
  resubmitCustomerVerification,
  loadProviderVerification,
} from '../lib/profileUtils.js'

function VerificationFlow({ user, onBack, type = 'customer' }) {
  const [verification, setVerification] = useState(null)
  const [docPreview, setDocPreview] = useState('')
  const [docName, setDocName] = useState('')
  const [docFile, setDocFile] = useState(null)
  const [resubmitPreview, setResubmitPreview] = useState('')
  const [resubmitName, setResubmitName] = useState('')
  const [resubmitFile, setResubmitFile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const load = async () => {
      if (!user?.user_id) {
        setLoading(false)
        return
      }
      const { data } =
        type === 'customer'
          ? await loadCustomerVerification(user.user_id)
          : await loadProviderVerification(user.user_id)
      setVerification(data || null)
      setLoading(false)
    }
    load()
  }, [user, type])

  const handleDocSelect = (event, setPreview, setName, setFile, clearOther) => {
    const file = event.target.files?.[0]
    if (!file) return
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
    if (!allowedTypes.includes(file.type)) {
      alert('Please select a JPG, PNG, WEBP, or PDF file.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      alert('File must be smaller than 5MB.')
      return
    }
    if (clearOther) clearOther()
    const url = URL.createObjectURL(file)
    setPreview(url)
    setName(file.name)
    setFile(file)
    event.target.value = ''
  }

  const clearPreview = (setPreview, setName, setFile) => {
    setPreview('')
    setName('')
    setFile(null)
  }

  const submit = async () => {
    if (!docFile || !user?.user_id) return
    setSubmitting(true)
    try {
      const result =
        type === 'customer'
          ? await submitCustomerVerification(user.user_id, docFile)
          : null
      if (!result) throw new Error('Provider verification is handled by admin review')
      if (result.error) throw result.error
      setVerification(result.data)
      setDocPreview('')
      setDocName('')
      setDocFile(null)
    } catch (error) {
      alert('Could not submit verification: ' + error.message)
    }
    setSubmitting(false)
  }

  const resubmit = async () => {
    if (!resubmitFile || !user?.user_id || !verification?.id) return
    setSubmitting(true)
    try {
      const result = await resubmitCustomerVerification(verification.id, user.user_id, resubmitFile)
      if (result.error) throw result.error
      setVerification(result.data)
      setResubmitPreview('')
      setResubmitName('')
      setResubmitFile(null)
    } catch (error) {
      alert('Could not resubmit verification: ' + error.message)
    }
    setSubmitting(false)
  }

  if (loading) {
    return <LoadingState text="Loading verification..." />
  }

  const isPending = verification?.status === 'pending'
  const isApproved = verification?.status === 'approved'
  const isRejected = verification?.status === 'rejected'
  const notSubmitted = verification?.status === 'not-submitted' || !verification

  return (
    <div className="dash-shell-main" style={{ minHeight: '100vh', background: 'var(--nf-bg)' }}>
      <div className="dash-topbar">
        <div className="dash-topbar-left">
          <button className="dash-back-link" onClick={onBack}>← Back</button>
          <h2 className="dash-topbar-name">Identity verification</h2>
        </div>
      </div>
      <main className="dash-shell-content">
        <DashboardCard>
          <SectionHeader label="VERIFICATION" title={`${type === 'customer' ? 'Customer' : 'Provider'} identity verification`} />
          <VerificationCard verification={verification} type={type} />

          {notSubmitted && (
            <div style={{ marginTop: 16 }}>
              <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 12 }}>
                Verify your identity to build trust and confidence on Ewizzy.
              </p>
              <label className="dash-btn dash-btn-outline dash-btn-full" style={{ margin: 0 }}>
                Upload ID document
                <input
                  type="file"
                  accept="image/*,.pdf"
                  hidden
                  disabled={submitting}
                  onChange={(e) =>
                    handleDocSelect(e, setDocPreview, setDocName, setDocFile)
                  }
                />
              </label>
              {docPreview && (
                <div style={{ marginTop: 12 }}>
                  <DocPreview url={docPreview} name={docName} onClear={() => clearPreview(setDocPreview, setDocName, setDocFile)} />
                  <button
                    className="dash-btn dash-btn-primary dash-btn-full"
                    onClick={submit}
                    disabled={submitting}
                  >
                    {submitting ? 'Submitting...' : 'Submit verification'}
                  </button>
                </div>
              )}
            </div>
          )}

          {isPending && (
            <div style={{ marginTop: 16, textAlign: 'center', color: 'var(--nf-text-muted)' }}>
              <p>Your verification is under review. We will notify you once a decision is made.</p>
            </div>
          )}

          {isRejected && (
            <div style={{ marginTop: 16 }}>
              <p style={{ fontSize: 13, color: '#dc2626', marginBottom: 8 }}>
                Your verification was rejected.
              </p>
              {verification?.rejection_reason && (
                <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 12 }}>
                  Reason: {verification.rejection_reason}
                </p>
              )}
              <label className="dash-btn dash-btn-primary dash-btn-full" style={{ margin: 0 }}>
                Upload new document
                <input
                  type="file"
                  accept="image/*,.pdf"
                  hidden
                  disabled={submitting}
                  onChange={(e) =>
                    handleDocSelect(e, setResubmitPreview, setResubmitName, setResubmitFile)
                  }
                />
              </label>
              {resubmitPreview && (
                <div style={{ marginTop: 12 }}>
                  <DocPreview url={resubmitPreview} name={resubmitName} onClear={() => clearPreview(setResubmitPreview, setResubmitName, setResubmitFile)} />
                  <button
                    className="dash-btn dash-btn-primary dash-btn-full"
                    onClick={resubmit}
                    disabled={submitting}
                  >
                    {submitting ? 'Submitting...' : 'Submit new verification'}
                  </button>
                </div>
              )}
            </div>
          )}

          {isApproved && (
            <div style={{ marginTop: 16, textAlign: 'center', color: '#16a34a' }}>
              <p>✓ Your identity has been verified.</p>
            </div>
          )}
        </DashboardCard>
      </main>
    </div>
  )
}

export { VerificationFlow }
