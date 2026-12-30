import { useState, useEffect, Suspense } from 'react'
import { supabase, getSignedStorageUrl, uploadPrivateFile } from '../supabase.js'
import {
  DashboardCard,
  StatusBadge,
  EmptyState,
  LoadingState,
  VerificationCard,
  DocPreview,
  SectionHeader,
  DashboardShell,
  TopBar,
} from './DashboardUI.jsx'
import { Logo } from './Logo.jsx'
import { STORAGE_BUCKETS, NIGERIAN_STATES, LOCATION_COUNTRIES, formatReadablePlace, getRoleLabel, getRoleIcon, buildLocationLabel } from '../lib/profileTypes.js'
import {
  loadProfile,
  updateProfile,
  uploadProfilePhoto,
  removeProfilePhoto,
  loadCustomerVerification,
  submitCustomerVerification,
  resubmitCustomerVerification,
  getProfilePhotoUrl,
  formatVerificationStatus,
} from '../lib/profileUtils.js'
import { requestBrowserLocation } from '../lib/profileUtils.js'

function OsmAttribution() {
  return (
    <p style={{ fontSize: 11, color: 'var(--nf-text-muted)', margin: '6px 0 0' }}>
      Location names ©{' '}
      <a href="https://www.openstreetmap.org/" target="_blank" rel="noopener noreferrer">
        OpenStreetMap
      </a>{' '}
      contributors
    </p>
  )
}

function CustomerProfile({ user, onBack, onLogout, ReportForm, setPage }) {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [avatarUrl, setAvatarUrl] = useState('')
  const [photoLoading, setPhotoLoading] = useState(false)

  useEffect(() => {
    const loadProfileData = async () => {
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
          setAvatarUrl(await getProfilePhotoUrl(STORAGE_BUCKETS.profilePhotos, data.avatar_url))
        } catch {
          setAvatarUrl('')
        }
      }
      setLoading(false)
    }
    loadProfileData()
  }, [user])

  const updatePhoto = async (file) => {
    if (!file || !user?.user_id) return
    setPhotoLoading(true)
    try {
      const result = await uploadProfilePhoto(user.user_id, file)
      if (result.error) throw result.error
      setAvatarUrl(result.data.avatar_signed_url)
      setProfile((current) => ({ ...current, avatar_url: result.data.avatar_url }))
    } catch (error) {
      console.error('Failed to update profile photo:', error)
      alert('Could not update profile photo: ' + error.message)
    }
    setPhotoLoading(false)
  }

  const removePhoto = async () => {
    setPhotoLoading(true)
    const { error } = await removeProfilePhoto(user.user_id)
    if (error) {
      console.error('Failed to remove profile photo:', error)
      alert('Could not remove profile photo: ' + error.message)
    } else {
      setAvatarUrl('')
      setProfile((current) => ({ ...current, avatar_url: null }))
    }
    setPhotoLoading(false)
  }

  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editLocation, setEditLocation] = useState('')
  const [editLatitude, setEditLatitude] = useState(null)
  const [editLongitude, setEditLongitude] = useState(null)
  const [editCountry, setEditCountry] = useState('')
  const [editState, setEditState] = useState('')
  const [editCity, setEditCity] = useState('')
  const [locating, setLocating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [locationNotice, setLocationNotice] = useState('')
  const [customerVerification, setCustomerVerification] = useState(null)
  const [cvDocPreview, setCvDocPreview] = useState('')
  const [cvDocName, setCvDocName] = useState('')
  const [cvDocFile, setCvDocFile] = useState(null)
  const [cvResubmitPreview, setCvResubmitPreview] = useState('')
  const [cvResubmitName, setCvResubmitName] = useState('')
  const [cvResubmitFile, setCvResubmitFile] = useState(null)
  const [cvLoading, setCvLoading] = useState(false)

  const startEditing = () => {
    setEditName(profile?.full_name || '')
    setEditPhone(profile?.phone || '')
    setEditLocation(profile?.location || '')
    setEditLatitude(profile?.latitude || null)
    setEditLongitude(profile?.longitude || null)
    setEditCountry(profile?.country || '')
    setEditState(profile?.state || '')
    setEditCity(profile?.city || '')
    setLocationNotice('')
    setEditing(true)
  }

  const useMyCurrentLocation = () => {
    setLocationNotice('')
    setLocating(true)
    requestBrowserLocation().then((result) => {
      setLocating(false)
      if (!result.ok) {
        setLocationNotice(result.message)
        return
      }
      setEditLatitude(result.latitude)
      setEditLongitude(result.longitude)
      if (result.place) {
        setEditCountry(result.place.country || '')
        setEditState(result.place.state || '')
        setEditCity(result.place.city || '')
        setEditLocation(buildLocationLabel(result.place))
        setLocationNotice('✓ Location updated from your current location')
      } else {
        setLocationNotice(result.message)
      }
    })
  }

  const saveProfile = async () => {
    if (!editName.trim() || !editPhone.trim()) {
      alert('Please fill in all fields.')
      return
    }
    let latitude = null
    let longitude = null
    if (editLatitude !== null && String(editLatitude).trim() !== '') {
      const latNum = Number(editLatitude)
      if (isNaN(latNum) || latNum < -90 || latNum > 90) {
        alert('Latitude must be a number between -90 and 90.')
        return
      }
      latitude = latNum
    }
    if (editLongitude !== null && String(editLongitude).trim() !== '') {
      const lngNum = Number(editLongitude)
      if (isNaN(lngNum) || lngNum < -180 || lngNum > 180) {
        alert('Longitude must be a number between -180 and 180.')
        return
      }
      longitude = lngNum
    }
    setSaving(true)
    const { error } = await updateProfile(user.user_id, {
      full_name: editName.trim(),
      phone: editPhone.trim(),
      location: editLocation.trim(),
      latitude,
      longitude,
      country: editCountry.trim() || null,
      state: editState.trim() || null,
      city: editCity.trim() || null,
      location_updated_at: (latitude != null && longitude != null) ? new Date().toISOString() : null,
    })
    if (error) {
      console.error('Failed to update profile:', error)
      alert('Could not update profile: ' + error.message)
    } else {
      setProfile((current) => ({
        ...current,
        full_name: editName.trim(),
        phone: editPhone.trim(),
        location: editLocation.trim(),
        latitude,
        longitude,
        country: editCountry.trim() || null,
        state: editState.trim() || null,
        city: editCity.trim() || null,
        location_updated_at: (latitude != null && longitude != null) ? new Date().toISOString() : null,
      }))
      if (latitude != null && longitude != null) {
        setLocationNotice('✓ Location saved')
      } else {
        setLocationNotice('')
      }
      alert('Profile updated successfully.')
      setEditing(false)
    }
    setSaving(false)
  }

  useEffect(() => {
    const loadCustomerVerificationData = async () => {
      if (!user?.user_id) {
        setCustomerVerification(null)
        return
      }
      const { data, error } = await loadCustomerVerification(user.user_id)
      if (error) {
        console.error('Failed to load customer verification:', error)
      } else {
        setCustomerVerification(data || null)
      }
    }
    loadCustomerVerificationData()
  }, [user])

  const handleCvDocSelect = (event) => {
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
    if (cvDocPreview) URL.revokeObjectURL(cvDocPreview)
    const objectUrl = URL.createObjectURL(file)
    setCvDocPreview(objectUrl)
    setCvDocName(file.name)
    setCvDocFile(file)
    event.target.value = ''
  }

  const clearCvDoc = () => {
    if (cvDocPreview) URL.revokeObjectURL(cvDocPreview)
    setCvDocPreview('')
    setCvDocName('')
    setCvDocFile(null)
  }

  const handleCvResubmitSelect = (event) => {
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
    if (cvResubmitPreview) URL.revokeObjectURL(cvResubmitPreview)
    const objectUrl = URL.createObjectURL(file)
    setCvResubmitPreview(objectUrl)
    setCvResubmitName(file.name)
    setCvResubmitFile(file)
    event.target.value = ''
  }

  const clearCvResubmit = () => {
    if (cvResubmitPreview) URL.revokeObjectURL(cvResubmitPreview)
    setCvResubmitPreview('')
    setCvResubmitName('')
    setCvResubmitFile(null)
  }

  const submitCustomerVerificationData = async (file) => {
    if (!file || !user?.user_id) return
    setCvLoading(true)
    try {
      const result = await submitCustomerVerification(user.user_id, file)
      if (result.error) throw result.error
      setCustomerVerification(result.data)
      alert('Identity verification submitted successfully.')
    } catch (error) {
      alert('Could not submit verification: ' + error.message)
    }
    setCvLoading(false)
  }

  const resubmitCustomerVerificationData = async (file) => {
    if (!file || !user?.user_id || !customerVerification?.id) return
    setCvLoading(true)
    try {
      const result = await resubmitCustomerVerification(customerVerification.id, user.user_id, file)
      if (result.error) throw result.error
      setCustomerVerification(result.data)
      alert('Identity verification resubmitted successfully.')
    } catch (error) {
      alert('Could not resubmit verification: ' + error.message)
    }
    setCvLoading(false)
  }

  const displayName = profile?.full_name || user?.full_name || user?.name || 'Ewizzy Customer'
  const displayEmail = profile?.email || user?.email || 'Not provided'
  const displayPhone = profile?.phone || user?.phone || 'Not provided'
  const displayRole = profile?.role || user?.role || 'customer'

  return (
    <div className="dash-shell-main" style={{ minHeight: '100vh', background: 'var(--nf-bg)' }}>
      <div className="dash-topbar">
        <div className="dash-topbar-left">
          <button className="dash-back-link" onClick={onBack}>← Back</button>
          <h2 className="dash-topbar-name" style={{ marginTop: 8 }}>My Profile</h2>
        </div>
      </div>
      <main className="dash-shell-content">
        <DashboardCard>
          <div className="dash-profile-header">
            <div className="dash-profile-avatar">
              {avatarUrl ? <img src={avatarUrl} alt="Profile" /> : displayName.charAt(0).toUpperCase()}
            </div>
            <div className="dash-profile-info">
              <h3>{displayName}</h3>
              <p>{displayEmail}</p>
              <p>📞 {displayPhone}</p>
              <p style={{ textTransform: 'capitalize' }}>{getRoleLabel(displayRole)} account</p>
            </div>
          </div>
        </DashboardCard>
        {loading ? (
          <LoadingState text="Loading profile..." />
        ) : editing ? (
          <DashboardCard>
            <div className="dash-form-group">
              <label className="dash-form-label">Full name</label>
              <input className="dash-form-input" value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div className="dash-form-group">
              <label className="dash-form-label">Phone</label>
              <input className="dash-form-input" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
            </div>
            <div className="dash-form-group">
              <label className="dash-form-label">My Location</label>
              <input className="dash-form-input" value={editLocation} onChange={(e) => setEditLocation(e.target.value)} placeholder="e.g. Ikeja, Lagos" />
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                <button type="button" className="dash-btn dash-btn-outline dash-btn-sm" onClick={useMyCurrentLocation} disabled={saving || locating}>
                  {locating ? 'Locating...' : '📍 Use my current location'}
                </button>
              </div>
              {locationNotice && (
                <p style={{ fontSize: 12, color: locationNotice.startsWith('✓') ? '#16a34a' : 'var(--nf-text-muted)', margin: '6px 0 0' }}>
                  {locationNotice}
                </p>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, marginTop: 10 }}>
                <div>
                  <label className="dash-form-label" style={{ fontSize: 11 }}>Country</label>
                  <select className="dash-form-select" value={editCountry} onChange={(e) => setEditCountry(e.target.value)}>
                    <option value="">Select country</option>
                    {LOCATION_COUNTRIES.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="dash-form-label" style={{ fontSize: 11 }}>State</label>
                  <select className="dash-form-select" value={editState} onChange={(e) => setEditState(e.target.value)}>
                    <option value="">Select state</option>
                    {NIGERIAN_STATES.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="dash-form-label" style={{ fontSize: 11 }}>City</label>
                  <input className="dash-form-input" value={editCity} onChange={(e) => setEditCity(e.target.value)} placeholder="e.g. Ikeja" />
                </div>
              </div>
              <p style={{ fontSize: 11, color: 'var(--nf-text-muted)', margin: '6px 0 0' }}>
                Optional. Your saved location helps you discover nearby providers. It is private and never shown publicly.
              </p>
              <OsmAttribution />
            </div>
            <div className="dash-form-group">
              <label className="dash-form-label">Email</label>
              <strong style={{ fontSize: 14 }}>{displayEmail}</strong>
            </div>
            <div className="dash-form-group">
              <label className="dash-form-label">Role</label>
              <strong style={{ fontSize: 14, textTransform: 'capitalize' }}>{getRoleLabel(displayRole)}</strong>
            </div>
            <div className="dash-btn-group">
              <button className="dash-btn dash-btn-primary" onClick={saveProfile} disabled={saving}>
                {saving ? 'Saving...' : 'Save changes'}
              </button>
              <button className="dash-btn dash-btn-outline" onClick={() => setEditing(false)} disabled={saving}>
                Cancel
              </button>
            </div>
          </DashboardCard>
        ) : (
          <DashboardCard>
            <div className="dash-profile-field">
              <span className="dash-profile-field-label">Full name</span>
              <span className="dash-profile-field-value">{displayName}</span>
            </div>
            <div className="dash-profile-field">
              <span className="dash-profile-field-label">Email</span>
              <span className="dash-profile-field-value">{displayEmail}</span>
            </div>
            <div className="dash-profile-field">
              <span className="dash-profile-field-label">Phone</span>
              <span className="dash-profile-field-value">{displayPhone}</span>
            </div>
            <div className="dash-profile-field">
              <span className="dash-profile-field-label">Role</span>
              <span className="dash-profile-field-value" style={{ textTransform: 'capitalize' }}>{getRoleLabel(displayRole)}</span>
            </div>
            {profile?.location && (
              <div className="dash-profile-field">
                <span className="dash-profile-field-label">My Location</span>
                <span className="dash-profile-field-value">📍 {profile.location}</span>
              </div>
            )}
            {formatReadablePlace(profile) && (
              <>
                <div className="dash-profile-field">
                  <span className="dash-profile-field-label">Area</span>
                  <span className="dash-profile-field-value">🗺️ {formatReadablePlace(profile)}</span>
                </div>
                <OsmAttribution />
              </>
            )}
            {profile?.latitude != null && profile?.longitude != null && (
              <div className="dash-profile-field">
                <span className="dash-profile-field-label">Location status</span>
                <span className="dash-profile-field-value" style={{ color: 'var(--nf-success)' }}>✓ Location saved</span>
              </div>
            )}
            {profile?.location_updated_at && (
              <div className="dash-profile-field">
                <span className="dash-profile-field-label">Last updated</span>
                <span className="dash-profile-field-value" style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>
                  {new Date(profile.location_updated_at).toLocaleString()}
                </span>
              </div>
            )}
            <button className="dash-btn dash-btn-outline dash-btn-full" onClick={startEditing}>
              Edit profile
            </button>
          </DashboardCard>
        )}
        <Suspense fallback={null}>
          <div />
        </Suspense>
        <DashboardCard>
          <div className="dash-btn-group" style={{ flexDirection: 'column' }}>
            <label className="dash-btn dash-btn-outline dash-btn-full" style={{ margin: 0 }}>
              {photoLoading ? 'Uploading...' : 'Upload photo'}
              <input type="file" accept="image/*" hidden disabled={photoLoading} onChange={(event) => updatePhoto(event.target.files?.[0])} />
            </label>
            {avatarUrl && (
              <button type="button" className="dash-btn dash-btn-danger dash-btn-full" onClick={removePhoto} disabled={photoLoading}>
                Remove photo
              </button>
            )}
          </div>
        </DashboardCard>
        <SectionHeader label="ID VERIFICATION" title="Identity verification" />
        <VerificationCard verification={customerVerification} type="customer">
          {customerVerification?.status === 'rejected' && (
            <div style={{ marginTop: 12 }}>
              <label className="dash-btn dash-btn-primary dash-btn-full">
                Resubmit Verification
                <input type="file" accept="image/*,.pdf" hidden disabled={cvLoading} onChange={handleCvResubmitSelect} />
              </label>
              {cvResubmitPreview && (
                <DocPreview url={cvResubmitPreview} name={cvResubmitName} onClear={clearCvResubmit} />
              )}
              {cvResubmitFile && (
                <button className="dash-btn dash-btn-primary dash-btn-full" onClick={() => resubmitCustomerVerificationData(cvResubmitFile)} disabled={cvLoading}>
                  {cvLoading ? 'Submitting...' : 'Submit new verification'}
                </button>
              )}
            </div>
          )}
          {!customerVerification && (
            <div style={{ marginTop: 12 }}>
              <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 10 }}>Verify your identity to build trust and confidence on Ewizzy.</p>
              <label className="dash-btn dash-btn-outline dash-btn-full">
                Verify identity
                <input type="file" accept="image/*,.pdf" hidden disabled={cvLoading} onChange={handleCvDocSelect} />
              </label>
            </div>
          )}
          {cvDocPreview && customerVerification?.status !== 'rejected' && (
            <div style={{ marginTop: 12 }}>
              <DocPreview url={cvDocPreview} name={cvDocName} onClear={clearCvDoc} />
              <button className="dash-btn dash-btn-primary dash-btn-full" onClick={() => submitCustomerVerificationData(cvDocFile)} disabled={cvLoading}>
                {cvLoading ? 'Submitting...' : 'Submit verification'}
              </button>
            </div>
          )}
          {customerVerification?.id_document_url && !cvDocPreview && customerVerification?.status !== 'rejected' && (
            <p style={{ marginTop: 8, fontSize: 13, color: 'var(--nf-navy)' }}>✓ Document submitted</p>
          )}
        </VerificationCard>
        {ReportForm && (
          <>
            <SectionHeader label="SUPPORT" title="Help and support" />
            <DashboardCard>
              <ReportForm user={user} />
            </DashboardCard>
          </>
        )}
        <SectionHeader label="ACCOUNT" title="Account settings" />
        <DashboardCard>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
            {setPage && (
              <>
                <button className="dash-btn dash-btn-outline dash-btn-full" onClick={() => setPage('user-settings')}>
                  Settings & preferences
                </button>
                <button className="dash-btn dash-btn-outline dash-btn-full" onClick={() => setPage('account-management')}>
                  Account management
                </button>
                <button className="dash-btn dash-btn-outline dash-btn-full" onClick={() => setPage('privacy-sharing')}>
                  Privacy & sharing
                </button>
                <button className="dash-btn dash-btn-outline dash-btn-full" onClick={() => setPage('profile-completion')}>
                  Profile completion
                </button>
                <button className="dash-btn dash-btn-outline dash-btn-full" onClick={() => setPage('verification-flow')}>
                  Identity verification
                </button>
              </>
            )}
          </div>
        </DashboardCard>
        <button className="dash-btn dash-btn-danger dash-btn-full" onClick={onLogout}>
          Log out
        </button>
      </main>
    </div>
  )
}

export { CustomerProfile, OsmAttribution }
