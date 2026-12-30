import { useState, useEffect } from 'react'
import {
  DashboardCard,
  SectionHeader,
  LoadingState,
} from './DashboardUI.jsx'

const STORAGE_KEY = 'naijafix_user_settings'

const DEFAULT_SETTINGS = {
  notifications: {
    bookingUpdates: true,
    promotional: false,
    verificationUpdates: true,
    systemAlerts: true,
  },
  language: 'en',
  theme: 'light',
  emailDigest: false,
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Silently ignore storage failures
  }
}

function UserSettings({ onBack }) {
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    setSettings(loadSettings())
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!settings) return
    if (settings.theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark')
    } else {
      document.documentElement.removeAttribute('data-theme')
    }
  }, [settings?.theme])

  const toggle = (section, key) => {
    setSettings((current) => {
      const next = { ...current, [section]: { ...current[section], [key]: !current[section][key] } }
      saveSettings(next)
      return next
    })
  }

  const setLanguage = (value) => {
    setSettings((current) => {
      const next = { ...current, language: value }
      saveSettings(next)
      return next
    })
  }

  const setTheme = (value) => {
    setSettings((current) => {
      const next = { ...current, theme: value }
      saveSettings(next)
      if (value === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark')
      } else {
        document.documentElement.removeAttribute('data-theme')
      }
      return next
    })
  }

  const save = async () => {
    if (!settings) return
    setSaving(true)
    setMessage('')
    try {
      saveSettings(settings)
      setMessage('Settings saved.')
    } catch (error) {
      setMessage('Could not save settings: ' + error.message)
    }
    setSaving(false)
  }

  if (loading) {
    return (
      <div className="dash-shell-main" style={{ minHeight: '100vh', background: 'var(--nf-bg)' }}>
        <LoadingState text="Loading settings..." />
      </div>
    )
  }

  return (
    <div className="dash-shell-main" style={{ minHeight: '100vh', background: 'var(--nf-bg)' }}>
      <div className="dash-topbar">
        <div className="dash-topbar-left">
          <button className="dash-back-link" onClick={onBack}>← Back</button>
          <h2 className="dash-topbar-name">Settings</h2>
        </div>
      </div>
      <main className="dash-shell-content">
        <DashboardCard>
          <SectionHeader label="PREFERENCES" title="App settings" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
            <div style={{ border: '1px solid var(--nf-border)', borderRadius: 12, padding: 16, background: 'var(--nf-card)' }}>
              <h4 style={{ marginTop: 0, fontSize: 15, color: 'var(--nf-navy)' }}>Notifications</h4>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--nf-border)' }}>
                <span>Booking updates</span>
                <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={settings.notifications.bookingUpdates}
                    onChange={() => toggle('notifications', 'bookingUpdates')}
                  />
                  <span>{settings.notifications.bookingUpdates ? 'On' : 'Off'}</span>
                </label>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--nf-border)' }}>
                <span>Verification updates</span>
                <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={settings.notifications.verificationUpdates}
                    onChange={() => toggle('notifications', 'verificationUpdates')}
                  />
                  <span>{settings.notifications.verificationUpdates ? 'On' : 'Off'}</span>
                </label>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--nf-border)' }}>
                <span>System alerts</span>
                <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={settings.notifications.systemAlerts}
                    onChange={() => toggle('notifications', 'systemAlerts')}
                  />
                  <span>{settings.notifications.systemAlerts ? 'On' : 'Off'}</span>
                </label>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0' }}>
                <span>Promotional emails</span>
                <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={settings.notifications.promotional}
                    onChange={() => toggle('notifications', 'promotional')}
                  />
                  <span>{settings.notifications.promotional ? 'On' : 'Off'}</span>
                </label>
              </div>
            </div>

            <div style={{ border: '1px solid var(--nf-border)', borderRadius: 12, padding: 16, background: 'var(--nf-card)' }}>
              <h4 style={{ marginTop: 0, fontSize: 15, color: 'var(--nf-navy)' }}>Display</h4>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--nf-border)' }}>
                <span>Theme</span>
                <select
                  className="dash-form-select"
                  value={settings.theme}
                  onChange={(e) => setTheme(e.target.value)}
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0' }}>
                <span>Language</span>
                <select
                  className="dash-form-select"
                  value={settings.language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  <option value="en">English</option>
                </select>
              </div>
            </div>

            <div style={{ border: '1px solid var(--nf-border)', borderRadius: 12, padding: 16, background: 'var(--nf-card)' }}>
              <h4 style={{ marginTop: 0, fontSize: 15, color: 'var(--nf-navy)' }}>Email digest</h4>
              <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', margin: '0 0 12px' }}>
                Receive a weekly digest of your bookings and activity by email.
              </p>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0' }}>
                <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={settings.emailDigest}
                    onChange={() => {
                      setSettings((current) => {
                        const next = { ...current, emailDigest: !current.emailDigest }
                        saveSettings(next)
                        return next
                      })
                    }}
                  />
                  <span>{settings.emailDigest ? 'Enabled' : 'Disabled'}</span>
                </label>
              </div>
            </div>

            <button
              className="dash-btn dash-btn-primary dash-btn-full"
              onClick={save}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save settings'}
            </button>
            {message && (
              <p style={{ fontSize: 13, color: '#16a34a', marginTop: 10 }}>{message}</p>
            )}
          </div>
        </DashboardCard>
      </main>
    </div>
  )
}

export { UserSettings }
