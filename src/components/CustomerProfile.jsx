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
import { PhotoGallery } from './PhotoGallery.jsx'
import {
  uploadCoverPhoto,
  removeCoverPhoto,
  loadCustomerPhotos,
  uploadCustomerPhoto,
  updateCustomerPhoto,
  deleteCustomerPhoto,
  reorderCustomerPhotos,
} from '../lib/profileUtils.js'
import { uploadImage, validateImageFile, refreshSignedUrl } from '../lib/mediaUtils.js'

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
  const [coverUrl, setCoverUrl] = useState('')
  const [coverLoading, setCoverLoading] = useState(false)
  const [modalImage, setModalImage] = useState('')
  const [galleryPhotos, setGalleryPhotos] = useState([])
  const [galleryLoading, setGalleryLoading] = useState(false)
  const [galleryUploading, setGalleryUploading] = useState(false)

  const avatarPathRef = useRef('')
  const coverPathRef = useRef('')
  const galleryPhotosRef = useRef([])
  const lastRefreshRef = useRef(0)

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
      avatarPathRef.current = data?.avatar_url || ''
      coverPathRef.current = data?.cover_image_url || ''
      if (data?.avatar_url) {
        try {
          setAvatarUrl(await getProfilePhotoUrl(STORAGE_BUCKETS.profilePhotos, data.avatar_url))
        } catch {
          setAvatarUrl('')
        }
      }
      if (data?.cover_image_url) {
        try {
          setCoverUrl(await getProfilePhotoUrl(STORAGE_BUCKETS.profilePhotos, data.cover_image_url))
        } catch {
          setCoverUrl('')
        }
      }
      setLoading(false)
    }
    loadProfileData()
  }, [user])

  // Load gallery photos
  useEffect(() => {
    const loadGallery = async () => {
      if (!user?.user_id) return
      setGalleryLoading(true)
      const { data } = await loadCustomerPhotos(user.user_id)
      setGalleryPhotos(data || [])
      galleryPhotosRef.current = data || []
      setGalleryLoading(false)
    }
    loadGallery()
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
        // Graceful failure - keep existing URL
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
      galleryPhotosRef.current.map(async (photo) => {
        try {
          const newUrl = await refreshSignedUrl(STORAGE_BUCKETS.profilePhotos, photo.image_url)
          return { ...photo, signedUrl: newUrl }
        } catch {
          return photo
        }
      })
    )
    setGalleryPhotos(refreshed)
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

  const handleCoverUpload = async (file) => {
    if (!file) return
    const validation = validateImageFile(file)
    if (!validation.ok) {
      alert(validation.error)
      return
    }
    setCoverLoading(true)
    const { data, error } = await uploadCoverPhoto(user.user_id, file)
    if (error) {
      alert('Could not upload cover photo: ' + error.message)
    } else {
      setCoverUrl(data?.cover_signed_url || '')
      setProfile((current) => ({ ...current, cover_image_url: data?.cover_image_url }))
    }
    setCoverLoading(false)
  }

  const handleCoverRemove = async () => {
    setCoverLoading(true)
    const { error } = await removeCoverPhoto(user.user_id)
    if (error) {
      alert('Could not remove cover photo: ' + error.message)
    } else {
      setCoverUrl('')
      setProfile((current) => ({ ...current, cover_image_url: null }))
    }
    setCoverLoading(false)
  }

  const handleGalleryUpload = async (file) => {
    if (!file) return
    const validation = validateImageFile(file)
    if (!validation.ok) {
      alert(validation.error)
      return
    }
    setGalleryUploading(true)
    const { data, error } = await uploadCustomerPhoto(user.user_id, file, '', false)
    if (error) {
      alert('Could not upload photo: ' + error.message)
    } else {
      setGalleryPhotos((current) => [...current, data])
    }
    setGalleryUploading(false)
  }

  const handleGalleryDelete = async (photo) => {
    if (!window.confirm('Delete this photo?')) return
    const { error } = await deleteCustomerPhoto(photo.id, user.user_id, photo.image_url)
    if (error) {
      alert('Could not delete photo: ' + error.message)
    } else {
      setGalleryPhotos((current) => current.filter((p) => p.id !== photo.id))
    }
  }

  const handleGalleryToggle = async (photo) => {
    const { data, error } = await updateCustomerPhoto(photo.id, user.user_id, { is_public: !photo.is_public })
    if (error) {
      alert('Could not update visibility: ' + error.message)
    } else {
      setGalleryPhotos((current) =>
        current.map((p) => (p.id === photo.id ? { ...p, is_public: !photo.is_public } : p))
      )
    }
  }

  const handleGalleryReorder = async (orderedIds) => {
    await reorderCustomerPhotos(user.user_id, orderedIds)
    // Reload to get updated sort order
    const { data } = await loadCustomerPhotos(user.user_id)
    setGalleryPhotos(data || [])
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
              {avatarUrl ? (
                <img src={avatarUrl} alt="Profile" style={{ cursor: 'pointer' }} onClick={() => setModalImage(avatarUrl)} />
              ) : displayName.charAt(0).toUpperCase()}
            </div>
            <div className="dash-profile-info">
              <h3>{displayName}</h3>
              <p>{displayEmail}</p>
              <p>📞 {displayPhone}</p>
              <p style={{ textTransform: 'capitalize' }}>{getRoleLabel(displayRole)} account</p>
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
              {avatarUrl ? <img src={avatarUrl} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'pointer' }} onClick={() => setModalImage(avatarUrl)} /> : <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: 32 }}>{displayName.charAt(0).toUpperCase()}</div>}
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

        {/* Photo Gallery */}
        <SectionHeader label="GALLERY" title="My photos" />
        <DashboardCard>
          <PhotoGallery
            photos={galleryPhotos}
            onUpload={handleGalleryUpload}
            onDelete={handleGalleryDelete}
            onToggleVisibility={handleGalleryToggle}
            onReorder={handleGalleryReorder}
            uploading={galleryUploading}
            editable={true}
            columns={3}
          />
          {galleryLoading && <LoadingState text="Loading photos..." />}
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
      {modalImage && (
        <ImageModal url={modalImage} onClose={() => setModalImage('')} />
      )}
    </div>
  )
}

export { CustomerProfile, OsmAttribution }
