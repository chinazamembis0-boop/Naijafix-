import { useState, useEffect } from 'react'
import { supabase } from '../supabase.js'
import {
  DashboardCard,
  SectionHeader,
  LoadingState,
} from './DashboardUI.jsx'
import { PROFILE_ROLE_LABELS } from '../lib/profileTypes.js'

function ProfileCompletion({ user, onBack }) {
  const [profile, setProfile] = useState(null)
  const [verification, setVerification] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      if (!user?.user_id) {
        setLoading(false)
        return
      }
      const [profRes, verRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('user_id', user.user_id).maybeSingle(),
        supabase.from('customer_verifications').select('*').eq('customer_user_id', user.user_id).order('submitted_at', { ascending: false }).limit(1).maybeSingle(),
      ])
      setProfile(profRes.data || null)
      setVerification(verRes.data || null)
      setLoading(false)
    }
    load()
  }, [user])

  if (loading) {
    return <LoadingState text="Loading profile..." />
  }

  const role = String(profile?.role || user?.role || 'customer').toLowerCase()
  const roleLabel = PROFILE_ROLE_LABELS[role] || role

  const checks = [
    { id: 'name', label: 'Full name', ok: Boolean(profile?.full_name) },
    { id: 'phone', label: 'Phone number', ok: Boolean(profile?.phone) },
    { id: 'location', label: 'Location', ok: Boolean(profile?.location || profile?.city) },
    { id: 'photo', label: 'Profile photo', ok: Boolean(profile?.avatar_url) },
    { id: 'verification', label: 'Identity verification', ok: verification?.status === 'approved' },
  ]

  const completed = checks.filter((c) => c.ok).length
  const total = checks.length
  const percent = Math.round((completed / total) * 100)

  return (
    <div className="dash-shell-main" style={{ minHeight: '100vh', background: 'var(--nf-bg)' }}>
      <div className="dash-topbar">
        <div className="dash-topbar-left">
          <button className="dash-back-link" onClick={onBack}>← Back</button>
          <h2 className="dash-topbar-name">Profile completion</h2>
        </div>
      </div>
      <main className="dash-shell-content">
        <DashboardCard>
          <SectionHeader label="PROFILE" title={`${roleLabel} profile completeness`} />
          <div style={{ height: 10, background: '#e2e8e4', borderRadius: 5, overflow: 'hidden', marginBottom: 20 }}>
            <div
              style={{
                height: '100%',
                background: percent >= 100 ? '#16a34a' : 'var(--nf-primary)',
                width: `${percent}%`,
                borderRadius: 5,
                transition: 'width 0.3s',
              }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 24 }}>
            <span>{completed} of {total} complete</span>
            <span>{percent}%</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 10 }}>
            {checks.map((check) => (
              <div
                key={check.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 0',
                  borderBottom: '1px solid var(--nf-border)',
                }}
              >
                <span style={{ fontSize: 13, color: 'var(--nf-navy)' }}>{check.label}</span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: check.ok ? '#16a34a' : '#dc2626',
                  }}
                >
                  {check.ok ? '✓ Complete' : '✗ Missing'}
                </span>
              </div>
            ))}
          </div>

          {percent < 100 && (
            <div style={{ marginTop: 20, padding: 16, background: '#fef3c7', borderRadius: 8, border: '1px solid #f59e0b' }}>
              <p style={{ margin: 0, fontSize: 13, color: '#92400e' }}>
                Complete your profile to build trust and get access to more features.
              </p>
            </div>
          )}
          {percent === 100 && (
            <div style={{ marginTop: 20, padding: 16, background: '#d1fae5', borderRadius: 8, border: '1px solid #10b981' }}>
              <p style={{ margin: 0, fontSize: 13, color: '#065f46' }}>
                Your profile is 100% complete. Well done!
              </p>
            </div>
          )}
        </DashboardCard>
      </main>
    </div>
  )
}

export { ProfileCompletion }
