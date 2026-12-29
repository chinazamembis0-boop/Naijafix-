import { useState } from 'react'
import { supabase } from '../supabase.js'
import {
  DashboardCard,
  SectionHeader,
} from './DashboardUI.jsx'

function AccountManagement({ onBack, onLogout }) {
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('info')

  const [passwordCurrent, setPasswordCurrent] = useState('')
  const [passwordNew, setPasswordNew] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')

  const [emailNew, setEmailNew] = useState('')

  const showMessage = (text, type = 'info') => {
    setMessage(text)
    setMessageType(type)
    setTimeout(() => setMessage(''), 5000)
  }

  const handleChangePassword = async (event) => {
    event.preventDefault()
    if (!passwordNew || passwordNew.length < 8) {
      showMessage('New password must be at least 8 characters.', 'error')
      return
    }
    if (passwordNew !== passwordConfirm) {
      showMessage('Passwords do not match.', 'error')
      return
    }
    setLoading(true)
    setMessage('')
    try {
      const { error } = await supabase.auth.updateUser({ password: passwordNew })
      if (error) throw error
      showMessage('Password updated successfully.', 'success')
      setPasswordCurrent('')
      setPasswordNew('')
      setPasswordConfirm('')
    } catch (error) {
      showMessage('Could not update password: ' + error.message, 'error')
    }
    setLoading(false)
  }

  const handleChangeEmail = async (event) => {
    event.preventDefault()
    if (!emailNew) {
      showMessage('Please enter a new email address.', 'error')
      return
    }
    setLoading(true)
    setMessage('')
    try {
      const { error } = await supabase.auth.updateUser({ email: emailNew })
      if (error) throw error
      showMessage('Email update requested. Check your inbox to confirm.', 'success')
      setEmailNew('')
    } catch (error) {
      showMessage('Could not update email: ' + error.message, 'error')
    }
    setLoading(false)
  }

  const handleDeleteAccount = async () => {
    if (!window.confirm('Are you sure? This permanently deletes your account and all associated data. This cannot be undone.')) {
      return
    }
    if (!window.confirm('Contact Ewizzy support to request account deletion. We will sign you out now.')) {
      return
    }
    onLogout()
  }

  const color = messageType === 'success' ? '#16a34a' : messageType === 'error' ? '#dc2626' : 'var(--nf-navy)'

  return (
    <div className="dash-shell-main" style={{ minHeight: '100vh', background: 'var(--nf-bg)' }}>
      <div className="dash-topbar">
        <div className="dash-topbar-left">
          <button className="dash-back-link" onClick={onBack}>← Back</button>
          <h2 className="dash-topbar-name">Account</h2>
        </div>
      </div>
      <main className="dash-shell-content">
        {message && (
          <p style={{ fontSize: 13, color, marginBottom: 12, padding: 10, background: messageType === 'error' ? '#fef2f2' : '#f0fdf4', borderRadius: 8, border: `1px solid ${color}` }}>
            {message}
          </p>
        )}

        <DashboardCard>
          <SectionHeader label="ACCOUNT" title="Account management" />
          <p style={{ fontSize: 13, color: 'var(--nf-text-muted)' }}>
            Manage your Ewizzy account security and contact details.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
            <div style={{ border: '1px solid var(--nf-border)', borderRadius: 12, padding: 16, background: 'var(--nf-card)' }}>
              <h4 style={{ marginTop: 0, fontSize: 15, color: 'var(--nf-navy)' }}>Change password</h4>
              <form onSubmit={handleChangePassword}>
                <div style={{ marginBottom: 12 }}>
                  <label className="dash-form-label">Current password</label>
                  <input
                    className="dash-form-input"
                    type="password"
                    value={passwordCurrent}
                    onChange={(e) => setPasswordCurrent(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label className="dash-form-label">New password</label>
                  <input
                    className="dash-form-input"
                    type="password"
                    value={passwordNew}
                    onChange={(e) => setPasswordNew(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label className="dash-form-label">Confirm new password</label>
                  <input
                    className="dash-form-input"
                    type="password"
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>
                <button
                  className="dash-btn dash-btn-primary dash-btn-full"
                  type="submit"
                  disabled={loading}
                >
                  {loading ? 'Updating...' : 'Change password'}
                </button>
              </form>
            </div>

            <div style={{ border: '1px solid var(--nf-border)', borderRadius: 12, padding: 16, background: 'var(--nf-card)' }}>
              <h4 style={{ marginTop: 0, fontSize: 15, color: 'var(--nf-navy)' }}>Change email</h4>
              <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 12 }}>
                A confirmation link will be sent to the new address.
              </p>
              <form onSubmit={handleChangeEmail}>
                <div style={{ marginBottom: 12 }}>
                  <label className="dash-form-label">New email address</label>
                  <input
                    className="dash-form-input"
                    type="email"
                    value={emailNew}
                    onChange={(e) => setEmailNew(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <button
                  className="dash-btn dash-btn-primary dash-btn-full"
                  type="submit"
                  disabled={loading}
                >
                  {loading ? 'Updating...' : 'Change email'}
                </button>
              </form>
            </div>

            <div style={{ border: '1px solid var(--nf-border)', borderRadius: 12, padding: 16, background: 'var(--nf-card)' }}>
              <h4 style={{ marginTop: 0, fontSize: 15, color: 'var(--nf-navy)' }}>Delete account</h4>
              <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 12 }}>
                Permanently delete your Ewizzy account and all associated data. This cannot be undone.
              </p>
              <button
                className="dash-btn dash-btn-danger dash-btn-full"
                onClick={handleDeleteAccount}
                disabled={loading}
              >
                {loading ? 'Deleting...' : 'Delete account'}
              </button>
            </div>

            <button
              className="dash-btn dash-btn-outline dash-btn-full"
              onClick={onLogout}
            >
              Log out
            </button>
          </div>
        </DashboardCard>
      </main>
    </div>
  )
}

export { AccountManagement }
