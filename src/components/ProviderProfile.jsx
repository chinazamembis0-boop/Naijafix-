import { useState, useEffect, useCallback, useRef, Suspense } from 'react'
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
  ImageModal,
} from './DashboardUI.jsx'
import { Logo } from './Logo.jsx'
import { STORAGE_BUCKETS, NIGERIAN_STATES, LOCATION_COUNTRIES, formatReadablePlace, getRoleLabel, getRoleIcon, buildLocationLabel } from '../lib/profileTypes.js'
import {
  loadProviderProfile,
  updateProviderProfile,
  uploadProfilePhoto,
  removeProfilePhoto,
  loadProviderVerification,
  getProfilePhotoUrl,
  formatVerificationStatus,
} from '../lib/profileUtils.js'
import { requestBrowserLocation } from '../lib/profileUtils.js'
import { PhotoGallery } from './PhotoGallery.jsx'
import { PortfolioEditor } from './PortfolioEditor.jsx'
import {
  uploadCoverPhoto,
  removeCoverPhoto,
  loadProviderWorkSamples,
  uploadProviderWorkSample,
  updateProviderWorkSample,
  deleteProviderWorkSample,
  reorderProviderWorkSamples,
} from '../lib/profileUtils.js'
import { validateImageFile, refreshSignedUrl } from '../lib/mediaUtils.js'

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

function ProviderProfile({ user, onBack, onLogout, setPage }) {
  const [providerProfile, setProviderProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [avatarUrl, setAvatarUrl] = useState('')
  const [photoLoading, setPhotoLoading] = useState(false)
  const [coverUrl, setCoverUrl] = useState('')
  const [coverLoading, setCoverLoading] = useState(false)
  const [modalImage, setModalImage] = useState('')
  const [portfolioSamples, setPortfolioSamples] = useState([])
  const [portfolioLoading, setPortfolioLoading] = useState(false)
  const [portfolioUploading, setPortfolioUploading] = useState(false)
  const [providerVerification, setProviderVerification] = useState(null)

  const avatarPathRef = useRef('')
  const coverPathRef = useRef('')
  const portfolioRef = useRef([])
  const lastRefreshRef = useRef(0)

  useEffect(() => {
    const loadData = async () => {
      if (!user?.user_id) {
        setLoading(false)
        return
      }
      const [providerRes, verificationRes] = await Promise.all([
        loadProviderProfile(user.user_id),
        loadProviderVerification(user.user_id),
      ])
      if (providerRes.error) {
        console.error('Failed to load provider profile:', providerRes.error)
      } else {
        setProviderProfile(providerRes.data || null)
        avatarPathRef.current = providerRes.data?.avatar_url || ''
        coverPathRef.current = providerRes.data?.cover_image_url || ''
        if (providerRes.data?.avatar_url) {
          try {
            setAvatarUrl(await getProfilePhotoUrl(STORAGE_BUCKETS.profilePhotos, providerRes.data.avatar_url))
          } catch {
            setAvatarUrl('')
          }
        }
        if (providerRes.data?.cover_image_url) {
          try {
            setCoverUrl(await getProfilePhotoUrl(STORAGE_BUCKETS.profilePhotos, providerRes.data.cover_image_url))
          } catch {
            setCoverUrl('')
          }
        }
      }
      if (verificationRes.error) {
        console.error('Failed to load provider verification:', verificationRes.error)
      } else {
        setProviderVerification(verificationRes.data || null)
      }
      setLoading(false)
    }
    loadData()
  }, [user])

  // Load portfolio samples
  useEffect(() => {
    const loadPortfolio = async () => {
      if (!user?.user_id) return
      setPortfolioLoading(true)
      const { data } = await loadProviderWorkSamples(user.user_id)
      setPortfolioSamples(data || [])
      portfolioRef.current = data || []
      setPortfolioLoading(false)
    }
    loadPortfolio()
  }, [user])

  // Auto-refresh signed URLs before they expire (1 hour) and when returning to the app
  const refreshAllUrls = useCallback(async () => {
    const now = Date.now()
    if (now - lastRefreshRef.current < 2 * 60 * 1000) return
    lastRefreshRef.current = now

    if (avatarPathRef.current) {
      try {
        const newUrl = await refreshSignedUrl(STORAGE_BUCKETS.profilePhotos, avatarPathRef.current)
        setAvatarUrl(newUrl)
      } catch {
        // Graceful failure
      }
    }

    if (coverPathRef.current) {
      try {
        const newUrl = await refreshSignedUrl(STORAGE_BUCKETS.profilePhotos, coverPathRef.current)
        setCoverUrl(newUrl)
      } catch {
        // Graceful failure
      }
    }

    const refreshed = await Promise.all(
      portfolioRef.current.map(async (sample) => {
        try {
          const newUrl = await refreshSignedUrl(STORAGE_BUCKETS.providerWorkSamples, sample.image_url)
          return { ...sample, signedUrl: newUrl }
        } catch {
          return sample
        }
      })
    )
    setPortfolioSamples(refreshed)
  }, [])

  useEffect(() => {
    const interval = setInterval(refreshAllUrls, 50 * 60 * 1000)

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshAllUrls()
      }
    }

    window.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      clearInterval(interval)
      window.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [refreshAllUrls])

  const updatePhoto = async (file) => {
    if (!file || !user?.user_id) return
    setPhotoLoading(true)
    try {
      const path = await uploadPrivateFile(STORAGE_BUCKETS.profilePhotos, user.user_id, file)
      const { error } = await supabase
        .from('providers')
        .update({ avatar_url: path })
        .eq('user_id', user.user_id)
      if (error) throw error
      setAvatarUrl(await getProfilePhotoUrl(STORAGE_BUCKETS.profilePhotos, path))
      setProviderProfile((current) => ({ ...current, avatar_url: path }))
    } catch (error) {
      console.error('Failed to update profile photo:', error)
      alert('Could not update profile photo: ' + error.message)
    }
    setPhotoLoading(false)
  }

  const removePhoto = async () => {
    setPhotoLoading(true)
    const { error } = await supabase
      .from('providers')
      .update({ avatar_url: null })
      .eq('user_id', user.user_id)
    if (error) {
      console.error('Failed to remove profile photo:', error)
      alert('Could not remove profile photo: ' + error.message)
    } else {
      setAvatarUrl('')
      setProvider((current) => ({ ...current, avatar_url: null }))
    }
    setPhotoLoading(false)
  }

  const handleCoverUpload = async (file) => {
    if (!file) return
    const validation = validateImageFile(file)
    if (!validation.ok) {
      alert(validation.error)
      return
    }
    setCoverLoading(true)
    const { data, error } = await uploadCoverPhoto(user.user_id, file, 'providers', 'cover_image_url')
    if (error) {
      alert('Could not upload cover photo: ' + error.message)
    } else {
      setCoverUrl(data?.cover_signed_url || '')
      setProvider((current) => ({ ...current, cover_image_url: data?.cover_image_url }))
    }
    setCoverLoading(false)
  }

  const handleCoverRemove = async () => {
    setCoverLoading(true)
    const { error } = await removeCoverPhoto(user.user_id, 'providers', 'cover_image_url')
    if (error) {
      alert('Could not remove cover photo: ' + error.message)
    } else {
      setCoverUrl('')
      setProvider((current) => ({ ...current, cover_image_url: null }))
    }
    setCoverLoading(false)
  }

  const handlePortfolioUpload = async (file) => {
    if (!file) return
    const validation = validateImageFile(file)
    if (!validation.ok) {
      alert(validation.error)
      return
    }
    setPortfolioUploading(true)
    const { data, error } = await uploadProviderWorkSample(user.user_id, file, '', '', true)
    if (error) {
      alert('Could not upload work sample: ' + error.message)
    } else {
      setPortfolioSamples((current) => [...current, data])
    }
    setPortfolioUploading(false)
  }

  const handlePortfolioUpdate = async (sampleId, updates) => {
    const { data, error } = await updateProviderWorkSample(sampleId, user.user_id, updates)
    if (error) {
      alert('Could not update work sample: ' + error.message)
    } else {
      setPortfolioSamples((current) =>
        current.map((s) => (s.id === sampleId ? { ...s, ...data } : s))
      )
    }
  }

  const handlePortfolioDelete = async (sample) => {
    if (!window.confirm('Delete this work sample?')) return
    const { error } = await deleteProviderWorkSample(sample.id, user.user_id, sample.image_url)
    if (error) {
      alert('Could not delete work sample: ' + error.message)
    } else {
      setPortfolioSamples((current) => current.filter((s) => s.id !== sample.id))
    }
  }

  const handlePortfolioReorder = async (orderedIds) => {
    await reorderProviderWorkSamples(user.user_id, orderedIds)
    const { data } = await loadProviderWorkSamples(user.user_id)
    setPortfolioSamples(data || [])
  }

  const [editing, setEditing] = useState(false)
  const [editBusinessName, setEditBusinessName] = useState('')
  const [editCategory, setEditCategory] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editLocation, setEditLocation] = useState('')
  const [editLatitude, setEditLatitude] = useState(null)
  const [editLongitude, setEditLongitude] = useState(null)
  const [editCountry, setEditCountry] = useState('')
  const [editState, setEditState] = useState('')
  const [editCity, setEditCity] = useState('')
  const [locating, setLocating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [locationNotice, setLocationNotice] = useState('')

  const startEditing = () => {
    setEditBusinessName(providerProfile?.business_name || '')
    setEditCategory(providerProfile?.category || '')
    setEditPhone(providerProfile?.phone || '')
    setEditEmail(providerProfile?.email || '')
    setEditDescription(providerProfile?.description || '')
    setEditLocation(providerProfile?.location || '')
    setEditLatitude(providerProfile?.latitude || null)
    setEditLongitude(providerProfile?.longitude || null)
    setEditCountry(providerProfile?.country || '')
    setEditState(providerProfile?.state || '')
    setEditCity(providerProfile?.city || '')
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

  const saveProviderProfile = async () => {
    if (!editBusinessName.trim() || !editCategory.trim() || !editPhone.trim()) {
      alert('Please fill in all required fields.')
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
    const { error } = await updateProviderProfile(user.user_id, {
      business_name: editBusinessName.trim(),
      category: editCategory.trim(),
      phone: editPhone.trim(),
      email: editEmail.trim() || null,
      description: editDescription.trim() || null,
      location: editLocation.trim() || null,
      latitude,
      longitude,
      country: editCountry.trim() || null,
      state: editState.trim() || null,
      city: editCity.trim() || null,
      location_updated_at: (latitude != null && longitude != null) ? new Date().toISOString() : null,
    })
    if (error) {
      console.error('Failed to update provider profile:', error)
      alert('Could not update provider profile: ' + error.message)
    } else {
      setProviderProfile((current) => ({
        ...current,
        business_name: editBusinessName.trim(),
        category: editCategory.trim(),
        phone: editPhone.trim(),
        email: editEmail.trim() || null,
        description: editDescription.trim() || null,
        location: editLocation.trim() || null,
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
      alert('Provider profile updated successfully.')
      setEditing(false)
    }
    setSaving(false)
  }

  const displayName = providerProfile?.business_name || user?.name || 'Service Provider'
  const displayEmail = providerProfile?.email || user?.email || 'Not provided'
  const displayPhone = providerProfile?.phone || user?.phone || 'Not provided'

  return (
    <div className="dash-shell-main" style={{ minHeight: '100vh', background: 'var(--nf-bg)' }}>
      <div className="dash-topbar">
        <div className="dash-topbar-left">
          <button className="dash-back-link" onClick={onBack}>← Back</button>
          <h2 className="dash-topbar-name" style={{ marginTop: 8 }}>Provider Profile</h2>
        </div>
      </div>
      <main className="dash-shell-content">
        <DashboardCard>
          <div className="dash-profile-header">
            <div className="dash-profile-avatar">
              {avatarUrl ? <img src={avatarUrl} alt="Profile" style={{ cursor: 'pointer' }} onClick={() => setModalImage(avatarUrl)} /> : displayName.charAt(0).toUpperCase()}
            </div>
            <div className="dash-profile-info">
              <h3>{displayName}</h3>
              <p>{providerProfile?.category || 'Service Provider'}</p>
              <p>📞 {displayPhone}</p>
              <p>{displayEmail}</p>
            </div>
          </div>
        </DashboardCard>

        {/* Cover Photo */}
        <DashboardCard>
          <SectionHeader label="COVER PHOTO" title="Cover photo" />
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: 160,
              borderRadius: 12,
              overflow: 'hidden',
              background: 'linear-gradient(135deg, var(--nf-navy), var(--nf-indigo))',
              marginBottom: 12,
            }}
          >
            {coverUrl ? (
              <img src={coverUrl} alt="Cover" style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'pointer' }} onClick={() => setModalImage(coverUrl)} />
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'rgba(255,255,255,0.6)', fontSize: 14 }}>
                No cover photo
              </div>
            )}
            <div style={{ position: 'absolute', bottom: 8, right: 8, display: 'flex', gap: 6 }}>
              <label className="dash-btn dash-btn-outline dash-btn-sm" style={{ margin: 0, background: 'rgba(255,255,255,0.9)', fontSize: 11 }}>
                {coverLoading ? 'Uploading...' : 'Upload cover'}
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={coverLoading} onChange={(e) => handleCoverUpload(e.target.files?.[0])} />
              </label>
              {coverUrl && (
                <button className="dash-btn dash-btn-danger dash-btn-sm" onClick={handleCoverRemove} disabled={coverLoading} style={{ fontSize: 11 }}>
                  Remove
                </button>
              )}
            </div>
          </div>
        </DashboardCard>

        {/* Profile Photo */}
        <DashboardCard>
          <SectionHeader label="PROFILE PHOTO" title="Profile picture" />
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 12 }}>
            <div style={{ width: 80, height: 80, borderRadius: '50%', overflow: 'hidden', border: '2px solid var(--nf-border)', background: 'var(--nf-bg)', flexShrink: 0 }}>
              {avatarUrl ? <img src={avatarUrl} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: 32 }}>{displayName.charAt(0).toUpperCase()}</div>}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <label className="dash-btn dash-btn-outline dash-btn-sm" style={{ margin: 0 }}>
                {photoLoading ? 'Uploading...' : 'Change photo'}
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={photoLoading} onChange={(e) => updatePhoto(e.target.files?.[0])} />
              </label>
              {avatarUrl && (
                <button className="dash-btn dash-btn-danger dash-btn-sm" onClick={removePhoto} disabled={photoLoading}>
                  Remove
                </button>
              )}
            </div>
          </div>
        </DashboardCard>

        {/* Portfolio */}
        <SectionHeader label="PORTFOLIO" title="Work samples" />
        <DashboardCard>
          <PortfolioEditor
            samples={portfolioSamples}
            onUpload={handlePortfolioUpload}
            onUpdate={handlePortfolioUpdate}
            onDelete={handlePortfolioDelete}
            onReorder={handlePortfolioReorder}
            uploading={portfolioUploading}
          />
          {portfolioLoading && <LoadingState text="Loading portfolio..." />}
        </DashboardCard>

        {loading ? (
          <LoadingState text="Loading provider profile..." />
        ) : editing ? (
          <DashboardCard>
            <div className="dash-form-group">
              <label className="dash-form-label">Business name</label>
              <input className="dash-form-input" value={editBusinessName} onChange={(e) => setEditBusinessName(e.target.value)} />
            </div>
            <div className="dash-form-group">
              <label className="dash-form-label">Category</label>
              <input className="dash-form-input" value={editCategory} onChange={(e) => setEditCategory(e.target.value)} placeholder="e.g. Plumbing, Electrical" />
            </div>
            <div className="dash-form-group">
              <label className="dash-form-label">Phone</label>
              <input className="dash-form-input" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
            </div>
            <div className="dash-form-group">
              <label className="dash-form-label">Email</label>
              <input className="dash-form-input" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="Optional" />
            </div>
            <div className="dash-form-group">
              <label className="dash-form-label">Description</label>
              <textarea className="dash-form-textarea" value={editDescription} onChange={(e) => setEditDescription(e.target.value)} placeholder="Describe your services..." />
            </div>
            <div className="dash-form-group">
              <label className="dash-form-label">Service Location</label>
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
              <OsmAttribution />
            </div>
            <div className="dash-btn-group">
              <button className="dash-btn dash-btn-primary" onClick={saveProviderProfile} disabled={saving}>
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
              <span className="dash-profile-field-label">Business name</span>
              <span className="dash-profile-field-value">{displayName}</span>
            </div>
            <div className="dash-profile-field">
              <span className="dash-profile-field-label">Category</span>
              <span className="dash-profile-field-value">{providerProfile?.category || 'Not set'}</span>
            </div>
            <div className="dash-profile-field">
              <span className="dash-profile-field-label">Phone</span>
              <span className="dash-profile-field-value">{displayPhone}</span>
            </div>
            <div className="dash-profile-field">
              <span className="dash-profile-field-label">Email</span>
              <span className="dash-profile-field-value">{displayEmail}</span>
            </div>
            {providerProfile?.description && (
              <div className="dash-profile-field">
                <span className="dash-profile-field-label">Description</span>
                <span className="dash-profile-field-value">{providerProfile.description}</span>
              </div>
            )}
            {providerProfile?.location && (
              <div className="dash-profile-field">
                <span className="dash-profile-field-label">Service Location</span>
                <span className="dash-profile-field-value">📍 {providerProfile.location}</span>
              </div>
            )}
            {formatReadablePlace(providerProfile) && (
              <>
                <div className="dash-profile-field">
                  <span className="dash-profile-field-label">Area</span>
                  <span className="dash-profile-field-value">🗺️ {formatReadablePlace(providerProfile)}</span>
                </div>
                <OsmAttribution />
              </>
            )}
            {providerProfile?.latitude != null && providerProfile?.longitude != null && (
              <div className="dash-profile-field">
                <span className="dash-profile-field-label">Location status</span>
                <span className="dash-profile-field-value" style={{ color: 'var(--nf-success)' }}>✓ Location saved</span>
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
        <VerificationCard verification={providerVerification} type="provider">
          {providerVerification?.status === 'rejected' && (
            <div style={{ marginTop: 12 }}>
              <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 10 }}>
                Your verification was rejected: {providerVerification.rejection_reason || 'No reason provided.'}
              </p>
            </div>
          )}
          {!providerVerification && (
            <div style={{ marginTop: 12 }}>
              <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 10 }}>
                Submit identity verification to build trust with customers.
              </p>
            </div>
          )}
          {providerVerification?.id_document_url && !providerVerification?.status?.includes('rejected') && (
            <p style={{ marginTop: 8, fontSize: 13, color: 'var(--nf-navy)' }}>✓ Document submitted</p>
          )}
        </VerificationCard>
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
      {modalImage && (
        <ImageModal url={modalImage} onClose={() => setModalImage('')} />
      )}
    </div>
  )
}

export { ProviderProfile, OsmAttribution }
