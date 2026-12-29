import { useState, useEffect } from 'react'
import {
  DashboardCard,
  SectionHeader,
  LoadingState,
} from './DashboardUI.jsx'

const STORAGE_KEY = 'naijafix_privacy_settings'

const DEFAULT_PRIVACY = {
  showLocation: false,
  showPhone: false,
  showEmail: false,
  showVerification: true,
  allowMessages: true,
  publicProfile: false,
}

function loadPrivacy() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_PRIVACY }
    return { ...DEFAULT_PRIVACY, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULT_PRIVACY }
  }
}

function savePrivacy(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Silently ignore storage failures
  }
}

function PrivacySharing({ onBack }) {
  const [privacy, setPrivacy] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    setPrivacy(loadPrivacy())
    setLoading(false)
  }, [])

  const toggle = (key) => {
    setPrivacy((current) => {
      const next = { ...current, [key]: !current[key] }
      savePrivacy(next)
      return next
    })
  }

  const save = async () => {
    if (!privacy) return
    setSaving(true)
    setMessage('')
    try {
      savePrivacy(privacy)
      setMessage('Privacy settings saved.')
    } catch (error) {
      setMessage('Could not save: ' + error.message)
    }
    setSaving(false)
  }

  if (loading) {
    return <LoadingState text="Loading privacy settings..." />
  }

  return (
    <div className="dash-shell-main" style={{ minHeight: '100vh', background: 'var(--nf-bg)' }}>
      <div className="dash-topbar">
        <div className="dash-topbar-left">
          <button className="dash-back-link" onClick={onBack}>← Back</button>
          <h2 className="dash-topbar-name">Privacy & sharing</h2>
        </div>
      </div>
      <main className="dash-shell-content">
        <DashboardCard>
          <SectionHeader label="PRIVACY" title="Profile visibility" />
          <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 20 }}>
            Control what information other users can see on your profile.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 0', borderBottom: '1px solid var(--nf-border)' }}>
              <div>
                <div style={{ fontWeight: 600, color: 'var(--nf-navy)' }}>Show my location</div>
                <div style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>Other users can see your saved area.</div>
              </div>
              <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                <input
                  type="checkbox"
                  checked={privacy.showLocation}
                  onChange={() => toggle('showLocation')}
                />
                <span>{privacy.showLocation ? 'Visible' : 'Hidden'}</span>
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 0', borderBottom: '1px solid var(--nf-border)' }}>
              <div>
                <div style={{ fontWeight: 600, color: 'var(--nf-navy)' }}>Show my phone number</div>
                <div style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>Other users can contact you by phone.</div>
              </div>
              <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                <input
                  type="checkbox"
                  checked={privacy.showPhone}
                  onChange={() => toggle('showPhone')}
                />
                <span>{privacy.showPhone ? 'Visible' : 'Hidden'}</span>
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 0', borderBottom: '1px solid var(--nf-border)' }}>
              <div>
                <div style={{ fontWeight: 600, color: 'var(--nf-navy)' }}>Show my email address</div>
                <div style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>Other users can contact you by email.</div>
              </div>
              <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                <input
                  type="checkbox"
                  checked={privacy.showEmail}
                  onChange={() => toggle('showEmail')}
                />
                <span>{privacy.showEmail ? 'Visible' : 'Hidden'}</span>
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 0', borderBottom: '1px solid var(--nf-border)' }}>
              <div>
                <div style={{ fontWeight: 600, color: 'var(--nf-navy)' }}>Show verification status</div>
                <div style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>Display your identity verification badge.</div>
              </div>
              <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                <input
                  type="checkbox"
                  checked={privacy.showVerification}
                  onChange={() => toggle('showVerification')}
                />
                <span>{privacy.showVerification ? 'Visible' : 'Hidden'}</span>
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 0', borderBottom: '1px solid var(--nf-border)' }}>
              <div>
                <div style={{ fontWeight: 600, color: 'var(--nf-navy)' }}>Allow direct messages</div>
                <div style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>Let other users message you from your profile.</div>
              </div>
              <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                <input
                  type="checkbox"
                  checked={privacy.allowMessages}
                  onChange={() => toggle('allowMessages')}
                />
                <span>{privacy.allowMessages ? 'Allowed' : 'Blocked'}</span>
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 0' }}>
              <div>
                <div style={{ fontWeight: 600, color: 'var(--nf-navy)' }}>Public profile</div>
                <div style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>Make your profile visible to non-users via public link.</div>
              </div>
              <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                <input
                  type="checkbox"
                  checked={privacy.publicProfile}
                  onChange={() => toggle('publicProfile')}
                />
                <span>{privacy.publicProfile ? 'Public' : 'Private'}</span>
              </label>
            </div>
          </div>

          <button
            className="dash-btn dash-btn-primary dash-btn-full"
            onClick={save}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save privacy settings'}
          </button>
          {message && (
            <p style={{ fontSize: 13, color: '#16a34a', marginTop: 10 }}>{message}</p>
          )}
        </DashboardCard>
      </main>
    </div>
  )
}

export { PrivacySharing }
