import { useState, useEffect } from 'react'
import {
  DashboardCard,
  SectionHeader,
  LoadingState,
} from './DashboardUI.jsx'
import {
  PROFILE_ROLE_LABELS,
  PROFILE_ROLE_ICONS,
  NIGERIAN_STATES,
  LOCATION_COUNTRIES,
  buildLocationLabel,
} from '../lib/profileTypes.js'
import {
  loadProfile,
  uploadProfilePhoto,
  removeProfilePhoto,
  getProfilePhotoUrl,
} from '../lib/profileUtils.js'
import { requestBrowserLocation } from '../lib/profileUtils.js'

const ROLE_STEPS = {
  customer: [
    { id: 'identity', label: 'Your identity', icon: '👤' },
    { id: 'location', label: 'Your location', icon: '📍' },
    { id: 'photo', label: 'Profile photo', icon: '📷' },
    { id: 'complete', label: 'Done', icon: '✅' },
  ],
  provider: [
    { id: 'business', label: 'Business details', icon: '🛠️' },
    { id: 'services', label: 'Services', icon: '🔧' },
    { id: 'location', label: 'Service area', icon: '📍' },
    { id: 'photo', label: 'Profile photo', icon: '📷' },
    { id: 'complete', label: 'Done', icon: '✅' },
  ],
  restaurant: [
    { id: 'business', label: 'Restaurant details', icon: '🏪' },
    { id: 'location', label: 'Location', icon: '📍' },
    { id: 'photo', label: 'Profile photo', icon: '📷' },
    { id: 'complete', label: 'Done', icon: '✅' },
  ],
  admin: [
    { id: 'identity', label: 'Admin profile', icon: '⚙️' },
    { id: 'complete', label: 'Done', icon: '✅' },
  ],
}

function UnifiedOnboarding({ user, onBack, onComplete }) {
  const role = String(user?.role || 'customer').toLowerCase()
  const steps = ROLE_STEPS[role] || ROLE_STEPS.customer
  const [stepIndex, setStepIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState(null)
  const [avatarUrl, setAvatarUrl] = useState('')

  // Form state
  const [formData, setFormData] = useState({})

  useEffect(() => {
    const load = async () => {
      if (!user?.user_id) {
        setLoading(false)
        return
      }
      const { data, error } = await loadProfile(user.user_id)
      if (error) {
        console.error('Failed to load profile:', error)
        setLoading(false)
        return
      }
      setProfile(data)
      if (data?.avatar_url) {
        try {
          setAvatarUrl(await getProfilePhotoUrl('profile-photos', data.avatar_url))
        } catch {
          // Silently ignore photo URL failures
        }
      }
      setFormData({
        full_name: data?.full_name || '',
        phone: data?.phone || '',
        email: data?.email || '',
        location: data?.location || '',
        country: data?.country || '',
        state: data?.state || '',
        city: data?.city || '',
        business_name: data?.business_name || '',
        category: data?.category || '',
        description: data?.description || '',
        name: data?.name || '',
        cuisine: data?.cuisine || '',
        address: data?.address || '',
      })
      setLoading(false)
    }
    load()
  }, [user])

  const currentStep = steps[stepIndex]
  const isLastStep = stepIndex === steps.length - 1

  const nextStep = () => {
    if (stepIndex < steps.length - 1) {
      setStepIndex(stepIndex + 1)
    } else {
      onComplete()
    }
  }

  const prevStep = () => {
    if (stepIndex > 0) {
      setStepIndex(stepIndex - 1)
    }
  }

  const progress = Math.round(((stepIndex + 1) / steps.length) * 100)

  const handlePhotoChange = async (file) => {
    if (!file || !user?.user_id) return
    try {
      const result = await uploadProfilePhoto(user.user_id, file)
      if (result.error) throw result.error
      setAvatarUrl(result.data.avatar_signed_url)
      setFormData((current) => ({ ...current, avatar_url: result.data.avatar_url }))
    } catch (error) {
      alert('Could not upload photo: ' + error.message)
    }
  }

  const handleRemovePhoto = async () => {
    if (!user?.user_id) return
    try {
      await removeProfilePhoto(user.user_id)
      setAvatarUrl('')
      setFormData((current) => ({ ...current, avatar_url: null }))
    } catch (error) {
      alert('Could not remove photo: ' + error.message)
    }
  }

  const handleLocationCapture = async () => {
    try {
      const result = await requestBrowserLocation()
      if (!result.ok) {
        alert(result.message || 'Could not capture location.')
        return
      }
      if (result.place) {
        setFormData((current) => ({
          ...current,
          country: result.place.country || '',
          state: result.place.state || '',
          city: result.place.city || '',
          location: buildLocationLabel(result.place),
        }))
      }
    } catch {
      // Silently ignore location capture failures
    }
  }

  if (loading) {
    return (
      <div className="dash-shell-main" style={{ minHeight: '100vh', background: 'var(--nf-bg)' }}>
        <LoadingState text="Loading onboarding..." />
      </div>
    )
  }

  const displayName = profile?.full_name || user?.full_name || user?.name || 'New user'
  const roleLabel = PROFILE_ROLE_LABELS[role] || role
  const roleIcon = PROFILE_ROLE_ICONS[role] || '👤'

  return (
    <div className="dash-shell-main" style={{ minHeight: '100vh', background: 'var(--nf-bg)' }}>
      <div className="dash-topbar">
        <div className="dash-topbar-left">
          <button className="dash-back-link" onClick={onBack}>← Back</button>
          <h2 className="dash-topbar-name">{roleLabel} setup</h2>
        </div>
      </div>
      <main className="dash-shell-content">
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <span style={{ fontSize: 24 }}>{roleIcon}</span>
            <div>
              <div style={{ fontWeight: 700, color: 'var(--nf-navy)' }}>{displayName}</div>
              <div style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>{roleLabel} account</div>
            </div>
          </div>
          <div style={{ height: 6, background: '#e2e8e4', borderRadius: 3, overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                background: 'var(--nf-primary)',
                width: `${progress}%`,
                borderRadius: 3,
                transition: 'width 0.3s',
              }}
            />
          </div>
          <div style={{ display: 'justify-content', fontSize: 12, color: 'var(--nf-text-muted)', marginTop: 6 }}>
            {progress}% complete
          </div>
        </div>

        <DashboardCard>
          <SectionHeader label="STEP {stepIndex + 1}" title={currentStep.label} />

          {currentStep.id === 'identity' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
              <div>
                <label className="dash-form-label">Full name</label>
                <input
                  className="dash-form-input"
                  value={formData.full_name || ''}
                  onChange={(e) => setFormData((c) => ({ ...c, full_name: e.target.value }))}
                  placeholder="Your full name"
                />
              </div>
              <div>
                <label className="dash-form-label">Phone</label>
                <input
                  className="dash-form-input"
                  type="tel"
                  value={formData.phone || ''}
                  onChange={(e) => setFormData((c) => ({ ...c, phone: e.target.value }))}
                  placeholder="08012345678"
                />
              </div>
              <div>
                <label className="dash-form-label">Email</label>
                <input
                  className="dash-form-input"
                  type="email"
                  value={formData.email || ''}
                  onChange={(e) => setFormData((c) => ({ ...c, email: e.target.value }))}
                  placeholder="you@example.com"
                  readOnly
                />
              </div>
            </div>
          )}

          {currentStep.id === 'business' && role === 'provider' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
              <div>
                <label className="dash-form-label">Business name</label>
                <input
                  className="dash-form-input"
                  value={formData.business_name || ''}
                  onChange={(e) => setFormData((c) => ({ ...c, business_name: e.target.value }))}
                  placeholder="Your business name"
                />
              </div>
              <div>
                <label className="dash-form-label">Category</label>
                <select
                  className="dash-form-select"
                  value={formData.category || ''}
                  onChange={(e) => setFormData((c) => ({ ...c, category: e.target.value }))}
                >
                  <option value="">Select a category</option>
                  <option value="Plumbing">Plumbing</option>
                  <option value="Electrical">Electrical</option>
                  <option value="Cleaning">Cleaning</option>
                  <option value="AC Repair">AC Repair</option>
                  <option value="Generator Repair">Generator Repair</option>
                  <option value="Carpentry">Carpentry</option>
                  <option value="Painting">Painting</option>
                  <option value="Beauty">Beauty</option>
                  <option value="Barbering">Barbering</option>
                  <option value="Handyman">Handyman</option>
                </select>
              </div>
              <div>
                <label className="dash-form-label">Description</label>
                <textarea
                  className="dash-form-input"
                  value={formData.description || ''}
                  onChange={(e) => setFormData((c) => ({ ...c, description: e.target.value }))}
                  placeholder="Tell customers about your services..."
                  rows={3}
                />
              </div>
            </div>
          )}

          {currentStep.id === 'business' && role === 'restaurant' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
              <div>
                <label className="dash-form-label">Restaurant name</label>
                <input
                  className="dash-form-input"
                  value={formData.name || ''}
                  onChange={(e) => setFormData((c) => ({ ...c, name: e.target.value }))}
                  placeholder="Your restaurant name"
                />
              </div>
              <div>
                <label className="dash-form-label">Cuisine</label>
                <input
                  className="dash-form-input"
                  value={formData.cuisine || ''}
                  onChange={(e) => setFormData((c) => ({ ...c, cuisine: e.target.value }))}
                  placeholder="e.g. Nigerian, Chinese, Italian"
                />
              </div>
              <div>
                <label className="dash-form-label">Phone</label>
                <input
                  className="dash-form-input"
                  type="tel"
                  value={formData.phone || ''}
                  onChange={(e) => setFormData((c) => ({ ...c, phone: e.target.value }))}
                  placeholder="08012345678"
                />
              </div>
            </div>
          )}

          {currentStep.id === 'location' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
              <div>
                <label className="dash-form-label">Location</label>
                <input
                  className="dash-form-input"
                  value={formData.location || ''}
                  onChange={(e) => setFormData((c) => ({ ...c, location: e.target.value }))}
                  placeholder="e.g. Ikeja, Lagos"
                />
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="dash-btn dash-btn-outline dash-btn-sm"
                  onClick={handleLocationCapture}
                  disabled={false}
                >
                  📍 Use my current location
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, marginTop: 10 }}>
                <div>
                  <label className="dash-form-label" style={{ fontSize: 11 }}>Country</label>
                  <select
                    className="dash-form-select"
                    value={formData.country || ''}
                    onChange={(e) => setFormData((c) => ({ ...c, country: e.target.value }))}
                  >
                    <option value="">Select country</option>
                    {LOCATION_COUNTRIES.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="dash-form-label" style={{ fontSize: 11 }}>State</label>
                  <select
                    className="dash-form-select"
                    value={formData.state || ''}
                    onChange={(e) => setFormData((c) => ({ ...c, state: e.target.value }))}
                  >
                    <option value="">Select state</option>
                    {NIGERIAN_STATES.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="dash-form-label" style={{ fontSize: 11 }}>City</label>
                  <input
                    className="dash-form-input"
                    value={formData.city || ''}
                    onChange={(e) => setFormData((c) => ({ ...c, city: e.target.value }))}
                    placeholder="e.g. Ikeja"
                  />
                </div>
              </div>
            </div>
          )}

          {currentStep.id === 'photo' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '20px 0' }}>
              <div style={{ width: 120, height: 120, borderRadius: '50%', overflow: 'hidden', border: '2px solid var(--nf-border)', background: 'var(--nf-bg)' }}>
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: 48 }}>
                    {displayName.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <label className="dash-btn dash-btn-outline dash-btn-full" style={{ maxWidth: 200, margin: 0 }}>
                'Upload photo'
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  disabled={false}
                  onChange={(e) => handlePhotoChange(e.target.files?.[0])}
                />
              </label>
              {avatarUrl && (
                <button
                  type="button"
                  className="dash-btn dash-btn-danger dash-btn-full"
                  style={{ maxWidth: 200 }}
                  onClick={handleRemovePhoto}
                  disabled={false}
                >
                  Remove photo
                </button>
              )}
            </div>
          )}

          {currentStep.id === 'complete' && (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <span style={{ fontSize: 48 }}>✅</span>
              <h3 style={{ marginTop: 16, color: 'var(--nf-navy)' }}>Setup complete!</h3>
              <p style={{ color: 'var(--nf-text-muted)' }}>
                Your {roleLabel} profile is ready. You can now start using Ewizzy.
              </p>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24, gap: 12 }}>
            {stepIndex > 0 && (
              <button
                className="dash-btn dash-btn-outline"
                onClick={prevStep}
                  disabled={false}
                >
                  ← Back
              </button>
            )}
            {isLastStep ? (
              <button
                className="dash-btn dash-btn-primary"
                onClick={nextStep}
                disabled={false}
              >
                Finish
              </button>
            ) : (
              <button
                className="dash-btn dash-btn-primary"
                onClick={nextStep}
                disabled={false}
              >
                Next →
              </button>
            )}
          </div>
        </DashboardCard>
      </main>
    </div>
  )
}

export { UnifiedOnboarding }
