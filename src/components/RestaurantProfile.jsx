import { useState, useEffect, Suspense } from 'react'
import { supabase, getSignedStorageUrl, uploadPrivateFile } from '../supabase.js'
import {
  DashboardCard,
  StatusBadge,
  EmptyState,
  LoadingState,
  SectionHeader,
  DashboardShell,
  TopBar,
} from './DashboardUI.jsx'
import { Logo } from './Logo.jsx'
import { STORAGE_BUCKETS, NIGERIAN_STATES, LOCATION_COUNTRIES, formatReadablePlace, getRoleLabel, getRoleIcon, buildLocationLabel } from '../lib/profileTypes.js'
import {
  loadRestaurantProfile,
  getProfilePhotoUrl,
  requestBrowserLocation,
} from '../lib/profileUtils.js'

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

function RestaurantProfile({ user, onBack, onLogout, setPage }) {
  const [restaurant, setRestaurant] = useState(null)
  const [loading, setLoading] = useState(true)
  const [logoUrl, setLogoUrl] = useState('')
  const [coverImageUrl, setCoverImageUrl] = useState('')
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [uploadingCover, setUploadingCover] = useState(false)

  const RESTAURANT_IMAGE_BUCKET = 'restaurant-images'

  useEffect(() => {
    const loadRestaurant = async () => {
      if (!user?.user_id) {
        setLoading(false)
        return
      }
      const { data, error } = await loadRestaurantProfile(user.user_id)
      if (error) {
        console.error('Failed to load restaurant:', error)
      } else {
        setRestaurant(data || null)
        if (data?.logo_url) {
          try {
            setLogoUrl(await getProfilePhotoUrl(RESTAURANT_IMAGE_BUCKET, data.logo_url))
          } catch {
            setLogoUrl('')
          }
        }
        if (data?.cover_image_url) {
          try {
            setCoverImageUrl(await getProfilePhotoUrl(RESTAURANT_IMAGE_BUCKET, data.cover_image_url))
          } catch {
            setCoverImageUrl('')
          }
        }
      }
      setLoading(false)
    }
    loadRestaurant()
  }, [user])

  const handleLogoUpload = async (event) => {
    const file = event.target.files?.[0]
    if (!file || !user?.user_id || !restaurant) return
    setUploadingLogo(true)
    try {
      const path = await uploadPrivateFile(RESTAURANT_IMAGE_BUCKET, user.user_id, file)
      const { error } = await supabase
        .from('restaurants')
        .update({ logo_url: path })
        .eq('id', restaurant.id)
      if (error) throw error
      setLogoUrl(await getProfilePhotoUrl(RESTAURANT_IMAGE_BUCKET, path))
      setRestaurant((current) => ({ ...current, logo_url: path }))
    } catch (error) {
      console.error('Failed to upload logo:', error)
      alert('Failed to upload logo: ' + error.message)
    }
    setUploadingLogo(false)
  }

  const removeLogo = async () => {
    if (!restaurant) return
    setUploadingLogo(true)
    const { error } = await supabase
      .from('restaurants')
      .update({ logo_url: null })
      .eq('id', restaurant.id)
    if (error) {
      console.error('Failed to remove logo:', error)
      alert('Could not remove logo: ' + error.message)
    } else {
      setLogoUrl('')
      setRestaurant((current) => ({ ...current, logo_url: null }))
    }
    setUploadingLogo(false)
  }

  const handleCoverUpload = async (event) => {
    const file = event.target.files?.[0]
    if (!file || !user?.user_id || !restaurant) return
    setUploadingCover(true)
    try {
      const path = await uploadPrivateFile(RESTAURANT_IMAGE_BUCKET, user.user_id, file)
      const { error } = await supabase
        .from('restaurants')
        .update({ cover_image_url: path })
        .eq('id', restaurant.id)
      if (error) throw error
      setCoverImageUrl(await getProfilePhotoUrl(RESTAURANT_IMAGE_BUCKET, path))
      setRestaurant((current) => ({ ...current, cover_image_url: path }))
    } catch (error) {
      console.error('Failed to upload cover image:', error)
      alert('Failed to upload cover image: ' + error.message)
    }
    setUploadingCover(false)
  }

  const removeCover = async () => {
    if (!restaurant) return
    setUploadingCover(true)
    const { error } = await supabase
      .from('restaurants')
      .update({ cover_image_url: null })
      .eq('id', restaurant.id)
    if (error) {
      console.error('Failed to remove cover image:', error)
      alert('Could not remove cover image: ' + error.message)
    } else {
      setCoverImageUrl('')
      setRestaurant((current) => ({ ...current, cover_image_url: null }))
    }
    setUploadingCover(false)
  }

  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editAddress, setEditAddress] = useState('')
  const [editCity, setEditCity] = useState('')
  const [editCuisine, setEditCuisine] = useState('')
  const [editDeliveryFee, setEditDeliveryFee] = useState('')
  const [editEstimatedDeliveryMinutes, setEditEstimatedDeliveryMinutes] = useState('')
  const [saving, setSaving] = useState(false)

  const startEditing = () => {
    setEditName(restaurant?.name || '')
    setEditDescription(restaurant?.description || '')
    setEditPhone(restaurant?.phone || '')
    setEditEmail(restaurant?.email || '')
    setEditAddress(restaurant?.address || '')
    setEditCity(restaurant?.city || '')
    setEditCuisine(restaurant?.cuisine || '')
    setEditDeliveryFee(restaurant?.delivery_fee?.toString() || '')
    setEditEstimatedDeliveryMinutes(restaurant?.estimated_delivery_minutes?.toString() || '')
    setEditing(true)
  }

  const saveRestaurantProfile = async () => {
    if (!editName.trim() || !editCuisine.trim() || !editPhone.trim()) {
      alert('Please fill in all required fields.')
      return
    }
    setSaving(true)
    const { error } = await supabase
      .from('restaurants')
      .update({
        name: editName.trim(),
        description: editDescription.trim() || null,
        phone: editPhone.trim(),
        email: editEmail.trim() || null,
        address: editAddress.trim() || null,
        city: editCity.trim() || null,
        cuisine: editCuisine.trim(),
        delivery_fee: Number(editDeliveryFee) || 0,
        estimated_delivery_minutes: Number(editEstimatedDeliveryMinutes) || 30,
      })
      .eq('id', restaurant.id)
    if (error) {
      console.error('Failed to update restaurant:', error)
      alert('Could not update restaurant: ' + error.message)
    } else {
      setRestaurant((current) => ({
        ...current,
        name: editName.trim(),
        description: editDescription.trim() || null,
        phone: editPhone.trim(),
        email: editEmail.trim() || null,
        address: editAddress.trim() || null,
        city: editCity.trim() || null,
        cuisine: editCuisine.trim(),
        delivery_fee: Number(editDeliveryFee) || 0,
        estimated_delivery_minutes: Number(editEstimatedDeliveryMinutes) || 30,
      }))
      alert('Restaurant profile updated successfully.')
      setEditing(false)
    }
    setSaving(false)
  }

  const displayName = restaurant?.name || 'Restaurant'
  const displayPhone = restaurant?.phone || 'Not provided'
  const displayEmail = restaurant?.email || 'Not provided'

  return (
    <div className="dash-shell-main" style={{ minHeight: '100vh', background: 'var(--nf-bg)' }}>
      <div className="dash-topbar">
        <div className="dash-topbar-left">
          <button className="dash-back-link" onClick={onBack}>← Back</button>
          <h2 className="dash-topbar-name" style={{ marginTop: 8 }}>Restaurant Profile</h2>
        </div>
      </div>
      <main className="dash-shell-content">
        <DashboardCard>
          <div className="dash-profile-header">
            <div className="dash-profile-avatar">
              {logoUrl ? <img src={logoUrl} alt="Restaurant" /> : displayName.charAt(0).toUpperCase()}
            </div>
            <div className="dash-profile-info">
              <h3>{displayName}</h3>
              <p>{restaurant?.cuisine || 'Cuisine'}</p>
              <p>📞 {displayPhone}</p>
              <p>{displayEmail}</p>
              <span className={`dash-status-badge dash-status-${restaurant?.is_open ? 'accepted' : 'pending'}`}>
                {restaurant?.is_open ? 'Open' : 'Closed'}
              </span>
            </div>
          </div>
        </DashboardCard>
        {loading ? (
          <LoadingState text="Loading restaurant profile..." />
        ) : editing ? (
          <DashboardCard>
            <div className="dash-form-group">
              <label className="dash-form-label">Restaurant name</label>
              <input className="dash-form-input" value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div className="dash-form-group">
              <label className="dash-form-label">Cuisine</label>
              <input className="dash-form-input" value={editCuisine} onChange={(e) => setEditCuisine(e.target.value)} />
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
              <textarea className="dash-form-textarea" value={editDescription} onChange={(e) => setEditDescription(e.target.value)} placeholder="Describe your restaurant..." />
            </div>
            <div className="dash-form-group">
              <label className="dash-form-label">Address</label>
              <input className="dash-form-input" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
            </div>
            <div className="dash-form-group">
              <label className="dash-form-label">City</label>
              <input className="dash-form-input" value={editCity} onChange={(e) => setEditCity(e.target.value)} />
            </div>
            <div className="dash-form-group">
              <label className="dash-form-label">Delivery fee (₦)</label>
              <input className="dash-form-input" type="number" value={editDeliveryFee} onChange={(e) => setEditDeliveryFee(e.target.value)} />
            </div>
            <div className="dash-form-group">
              <label className="dash-form-label">Estimated delivery (minutes)</label>
              <input className="dash-form-input" type="number" value={editEstimatedDeliveryMinutes} onChange={(e) => setEditEstimatedDeliveryMinutes(e.target.value)} />
            </div>
            <div className="dash-btn-group">
              <button className="dash-btn dash-btn-primary" onClick={saveRestaurantProfile} disabled={saving}>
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
              <span className="dash-profile-field-label">Restaurant name</span>
              <span className="dash-profile-field-value">{displayName}</span>
            </div>
            <div className="dash-profile-field">
              <span className="dash-profile-field-label">Cuisine</span>
              <span className="dash-profile-field-value">{restaurant?.cuisine || 'Not set'}</span>
            </div>
            <div className="dash-profile-field">
              <span className="dash-profile-field-label">Phone</span>
              <span className="dash-profile-field-value">{displayPhone}</span>
            </div>
            <div className="dash-profile-field">
              <span className="dash-profile-field-label">Email</span>
              <span className="dash-profile-field-value">{displayEmail}</span>
            </div>
            {restaurant?.description && (
              <div className="dash-profile-field">
                <span className="dash-profile-field-label">Description</span>
                <span className="dash-profile-field-value">{restaurant.description}</span>
              </div>
            )}
            {restaurant?.address && (
              <div className="dash-profile-field">
                <span className="dash-profile-field-label">Address</span>
                <span className="dash-profile-field-value">{restaurant.address}</span>
              </div>
            )}
            {restaurant?.city && (
              <div className="dash-profile-field">
                <span className="dash-profile-field-label">City</span>
                <span className="dash-profile-field-value">{restaurant.city}</span>
              </div>
            )}
            <div className="dash-profile-field">
              <span className="dash-profile-field-label">Delivery fee</span>
              <span className="dash-profile-field-value">₦{restaurant?.delivery_fee ?? 0}</span>
            </div>
            <div className="dash-profile-field">
              <span className="dash-profile-field-label">Est. delivery</span>
              <span className="dash-profile-field-value">{restaurant?.estimated_delivery_minutes ?? 30} min</span>
            </div>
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
              {uploadingLogo ? 'Uploading...' : 'Upload logo'}
              <input type="file" accept="image/*" hidden disabled={uploadingLogo} onChange={handleLogoUpload} />
            </label>
            {logoUrl && (
              <button type="button" className="dash-btn dash-btn-danger dash-btn-full" onClick={removeLogo} disabled={uploadingLogo}>
                Remove logo
              </button>
            )}
            <label className="dash-btn dash-btn-outline dash-btn-full" style={{ margin: '12px 0 0' }}>
              {uploadingCover ? 'Uploading...' : 'Upload cover image'}
              <input type="file" accept="image/*" hidden disabled={uploadingCover} onChange={handleCoverUpload} />
            </label>
            {coverImageUrl && (
              <button type="button" className="dash-btn dash-btn-danger dash-btn-full" onClick={removeCover} disabled={uploadingCover}>
                Remove cover
              </button>
            )}
          </div>
        </DashboardCard>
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

export { RestaurantProfile, OsmAttribution }
