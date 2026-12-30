import { supabase, getSignedStorageUrl, uploadPrivateFile } from '../supabase.js'
import { STORAGE_BUCKETS } from './profileTypes.js'
import { uploadImage, deleteStorageFile } from './mediaUtils.js'

export async function loadProfile(userId) {
  if (!userId) return { data: null, error: null }
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  return { data, error }
}

export async function updateProfile(userId, updates) {
  if (!userId) return { data: null, error: new Error('Missing user_id') }
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('user_id', userId)
    .select('*')
    .maybeSingle()
  return { data, error }
}

export async function uploadProfilePhoto(userId, file) {
  if (!userId || !file) return { data: null, error: new Error('Missing user_id or file') }
  try {
    const path = await uploadPrivateFile(STORAGE_BUCKETS.profilePhotos, userId, file)
    const { data, error } = await supabase
      .from('profiles')
      .update({ avatar_url: path })
      .eq('user_id', userId)
      .select('*')
      .maybeSingle()
    if (error) throw error
    const signedUrl = await getSignedStorageUrl(STORAGE_BUCKETS.profilePhotos, path)
    return { data: { ...data, avatar_signed_url: signedUrl }, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

export async function removeProfilePhoto(userId) {
  if (!userId) return { error: new Error('Missing user_id') }
  const { error } = await supabase
    .from('profiles')
    .update({ avatar_url: null })
    .eq('user_id', userId)
  return { error }
}

export async function loadProviderProfile(userId) {
  if (!userId) return { data: null, error: null }
  const { data, error } = await supabase
    .from('providers')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  return { data, error }
}

export async function uploadCoverPhoto(userId, file, table = 'profiles', column = 'cover_image_url') {
  if (!userId || !file) return { data: null, error: new Error('Missing user_id or file') }
  try {
    const result = await uploadImage(STORAGE_BUCKETS.profilePhotos, userId, file, { compress: true })
    if (result.error) throw result.error
    const { data, error } = await supabase
      .from(table)
      .update({ [column]: result.data.path })
      .eq('user_id', userId)
      .select('*')
      .maybeSingle()
    if (error) throw error
    const signedUrl = await getSignedStorageUrl(STORAGE_BUCKETS.profilePhotos, result.data.path)
    return { data: { ...data, cover_signed_url: signedUrl }, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

export async function removeCoverPhoto(userId, table = 'profiles', column = 'cover_image_url') {
  if (!userId) return { error: new Error('Missing user_id') }
  const { error } = await supabase
    .from(table)
    .update({ [column]: null })
    .eq('user_id', userId)
  return { error }
}

export async function loadCustomerPhotos(customerUserId) {
  if (!customerUserId) return { data: [], error: null }
  const { data, error } = await supabase
    .from('customer_profile_photos')
    .select('*')
    .eq('customer_user_id', customerUserId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })
  if (error) return { data: [], error }
  // Generate signed URLs
  const photos = []
  for (const photo of (data || [])) {
    try {
      const signedUrl = await getSignedStorageUrl(STORAGE_BUCKETS.profilePhotos, photo.image_url)
      photos.push({ ...photo, signedUrl })
    } catch {
      photos.push({ ...photo, signedUrl: '' })
    }
  }
  return { data: photos, error: null }
}

export async function uploadCustomerPhoto(customerUserId, file, caption = '', isPublic = false) {
  if (!customerUserId || !file) return { data: null, error: new Error('Missing user_id or file') }
  try {
    const result = await uploadImage(STORAGE_BUCKETS.profilePhotos, customerUserId, file, { compress: true })
    if (result.error) throw result.error
    const { data, error } = await supabase
      .from('customer_profile_photos')
      .insert({
        customer_user_id: customerUserId,
        image_url: result.data.path,
        caption: caption || null,
        is_public: isPublic,
        sort_order: 0,
      })
      .select('*')
      .single()
    if (error) throw error
    const signedUrl = await getSignedStorageUrl(STORAGE_BUCKETS.profilePhotos, result.data.path)
    return { data: { ...data, signedUrl }, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

export async function updateCustomerPhoto(photoId, customerUserId, updates) {
  if (!photoId || !customerUserId) return { data: null, error: new Error('Missing photo_id or user_id') }
  const { data, error } = await supabase
    .from('customer_profile_photos')
    .update(updates)
    .eq('id', photoId)
    .eq('customer_user_id', customerUserId)
    .select('*')
    .maybeSingle()
  return { data, error }
}

export async function deleteCustomerPhoto(photoId, customerUserId, imagePath) {
  if (!photoId || !customerUserId) return { error: new Error('Missing photo_id or user_id') }
  try {
    // Delete from storage first
    if (imagePath) {
      await deleteStorageFile(STORAGE_BUCKETS.profilePhotos, imagePath)
    }
    // Then delete from database
    const { error } = await supabase
      .from('customer_profile_photos')
      .delete()
      .eq('id', photoId)
      .eq('customer_user_id', customerUserId)
    return { error }
  } catch (error) {
    return { error }
  }
}

export async function reorderCustomerPhotos(customerUserId, photoIds) {
  if (!customerUserId || !photoIds?.length) return { error: new Error('Missing user_id or photo_ids') }
  try {
    for (let i = 0; i < photoIds.length; i++) {
      await supabase
        .from('customer_profile_photos')
        .update({ sort_order: i })
        .eq('id', photoIds[i])
        .eq('customer_user_id', customerUserId)
    }
    return { error: null }
  } catch (error) {
    return { error }
  }
}

export async function loadProviderWorkSamples(providerUserId) {
  if (!providerUserId) return { data: [], error: null }
  const { data, error } = await supabase
    .from('provider_work_samples')
    .select('*')
    .eq('provider_user_id', providerUserId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })
  if (error) return { data: [], error }
  const samples = []
  for (const sample of (data || [])) {
    try {
      const signedUrl = await getSignedStorageUrl(STORAGE_BUCKETS.providerWorkSamples, sample.image_url)
      samples.push({ ...sample, signedUrl })
    } catch {
      samples.push({ ...sample, signedUrl: '' })
    }
  }
  return { data: samples, error: null }
}

export async function uploadProviderWorkSample(providerUserId, file, title = '', description = '', isPublic = true) {
  if (!providerUserId || !file) return { data: null, error: new Error('Missing user_id or file') }
  try {
    const result = await uploadImage(STORAGE_BUCKETS.providerWorkSamples, providerUserId, file, { compress: true })
    if (result.error) throw result.error
    const { data, error } = await supabase
      .from('provider_work_samples')
      .insert({
        provider_user_id: providerUserId,
        image_url: result.data.path,
        title: title || null,
        description: description || null,
        caption: title || null,
        is_public: isPublic,
        sort_order: 0,
      })
      .select('*')
      .single()
    if (error) throw error
    const signedUrl = await getSignedStorageUrl(STORAGE_BUCKETS.providerWorkSamples, result.data.path)
    return { data: { ...data, signedUrl }, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

export async function updateProviderWorkSample(sampleId, providerUserId, updates) {
  if (!sampleId || !providerUserId) return { data: null, error: new Error('Missing sample_id or user_id') }
  const { data, error } = await supabase
    .from('provider_work_samples')
    .update(updates)
    .eq('id', sampleId)
    .eq('provider_user_id', providerUserId)
    .select('*')
    .maybeSingle()
  return { data, error }
}

export async function deleteProviderWorkSample(sampleId, providerUserId, imagePath) {
  if (!sampleId || !providerUserId) return { error: new Error('Missing sample_id or user_id') }
  try {
    if (imagePath) {
      await deleteStorageFile(STORAGE_BUCKETS.providerWorkSamples, imagePath)
    }
    const { error } = await supabase
      .from('provider_work_samples')
      .delete()
      .eq('id', sampleId)
      .eq('provider_user_id', providerUserId)
    return { error }
  } catch (error) {
    return { error }
  }
}

export async function reorderProviderWorkSamples(providerUserId, sampleIds) {
  if (!providerUserId || !sampleIds?.length) return { error: new Error('Missing user_id or sample_ids') }
  try {
    for (let i = 0; i < sampleIds.length; i++) {
      await supabase
        .from('provider_work_samples')
        .update({ sort_order: i })
        .eq('id', sampleIds[i])
        .eq('provider_user_id', providerUserId)
    }
    return { error: null }
  } catch (error) {
    return { error }
  }
}

export async function loadPublicProviderWorkSamples(providerUserId) {
  if (!providerUserId) return { data: [], error: null }
  const { data, error } = await supabase
    .from('provider_work_samples')
    .select('*')
    .eq('provider_user_id', providerUserId)
    .eq('is_public', true)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })
  if (error) return { data: [], error }
  const samples = []
  for (const sample of (data || [])) {
    try {
      const signedUrl = await getSignedStorageUrl(STORAGE_BUCKETS.providerWorkSamples, sample.image_url)
      samples.push({ ...sample, signedUrl })
    } catch {
      samples.push({ ...sample, signedUrl: '' })
    }
  }
  return { data: samples, error: null }
}

export async function updateProviderProfile(userId, updates) {
  if (!userId) return { data: null, error: new Error('Missing user_id') }
  const { data, error } = await supabase
    .from('providers')
    .update(updates)
    .eq('user_id', userId)
    .select('*')
    .maybeSingle()
  return { data, error }
}

export async function loadRestaurantProfile(ownerUserId) {
  if (!ownerUserId) return { data: null, error: null }
  const { data, error } = await supabase
    .from('restaurants')
    .select('*')
    .eq('owner_user_id', ownerUserId)
    .maybeSingle()
  return { data, error }
}

export async function loadCustomerVerification(customerUserId) {
  if (!customerUserId) return { data: null, error: null }
  const { data, error } = await supabase
    .from('customer_verifications')
    .select('*')
    .eq('customer_user_id', customerUserId)
    .order('submitted_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  return { data, error }
}

export async function loadProviderVerification(providerUserId) {
  if (!providerUserId) return { data: null, error: null }
  const { data, error } = await supabase
    .from('provider_verifications')
    .select('*')
    .eq('provider_user_id', providerUserId)
    .order('submitted_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  return { data, error }
}

export async function submitCustomerVerification(userId, file) {
  if (!userId || !file) return { data: null, error: new Error('Missing user_id or file') }
  try {
    const path = await uploadPrivateFile(STORAGE_BUCKETS.customerVerificationDocs, userId, file)
    const { data, error } = await supabase
      .from('customer_verifications')
      .insert({ customer_user_id: userId, id_document_url: path, status: 'pending' })
      .select('*')
      .single()
    if (error) throw error
    return { data, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

export async function resubmitCustomerVerification(verificationId, customerUserId, file) {
  if (!verificationId || !customerUserId || !file) {
    return { data: null, error: new Error('Missing required fields') }
  }
  try {
    const path = await uploadPrivateFile(STORAGE_BUCKETS.customerVerificationDocs, customerUserId, file)
    const { data, error } = await supabase
      .from('customer_verifications')
      .update({
        id_document_url: path,
        status: 'pending',
        rejection_reason: null,
        reviewed_at: null,
        reviewed_by: null,
        resubmitted_at: new Date().toISOString(),
      })
      .eq('id', verificationId)
      .eq('customer_user_id', customerUserId)
      .select('*')
    if (error) throw error
    return { data: data?.[0], error: null }
  } catch (error) {
    return { data: null, error }
  }
}

export async function getProfilePhotoUrl(bucket, path) {
  if (!bucket || !path) return ''
  try {
    return await getSignedStorageUrl(bucket, path)
  } catch {
    return ''
  }
}

export function formatVerificationStatus(status) {
  const labels = {
    pending: 'Pending',
    approved: 'Approved',
    rejected: 'Rejected',
    'not-submitted': 'Not submitted',
  }
  return labels[status] || status
}

const LOCATION_COUNTRIES_UTIL = ['Nigeria']

const NIGERIAN_STATES_UTIL = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue',
  'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'Gombe',
  'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara',
  'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau',
  'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara', 'FCT - Abuja',
]

function readPlaceFromAddress(address) {
  const pick = (...keys) => {
    for (const key of keys) {
      const value = address?.[key]
      if (typeof value === 'string' && value.trim()) return value.trim()
    }
    return ''
  }
  return {
    country: pick('country'),
    state: pick('state', 'region', 'state_district', 'province'),
    city: pick('city', 'town', 'village', 'municipality', 'hamlet', 'suburb', 'county'),
  }
}

function reverseGeocodeCoordinates(latitude, longitude) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return Promise.resolve(null)
  }
  const params = new URLSearchParams({
    format: 'geocodejson',
    lat: String(latitude),
    lon: String(longitude),
    zoom: '10',
    addressdetails: '1',
    accept_language: 'en',
  })
  return fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, {
    headers: { Accept: 'application/json' },
  })
    .then((response) => (response.ok ? response.json() : null))
    .then((payload) => {
      if (!payload || payload.error) return null
      const place = readPlaceFromAddress(payload.address)
      if (!place.country && !place.state && !place.city) return null
      return place
    })
    .catch(() => null)
}

function requestBrowserCoordinates() {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({ ok: false, latitude: null, longitude: null, message: 'Geolocation is not supported by your browser.' })
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = Number(position.coords.latitude)
        const longitude = Number(position.coords.longitude)
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
          resolve({ ok: false, latitude: null, longitude: null, message: 'Your device returned an unusable location. Please try again.' })
          return
        }
        resolve({ ok: true, latitude, longitude, message: '' })
      },
      (error) => {
        let message = 'Could not get your current location. Please allow location permission and try again.'
        if (error?.code === 1) {
          message = 'Location permission was denied. You can continue without it and add your map location later from your dashboard.'
        } else if (error?.code === 2) {
          message = 'Your location is currently unavailable. Please try again in a moment.'
        } else if (error?.code === 3) {
          message = 'Getting your location took too long. Please try again.'
        }
        resolve({ ok: false, latitude: null, longitude: null, message })
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  })
}

export function requestBrowserLocation() {
  return requestBrowserCoordinates().then(async (result) => {
    if (!result.ok) {
      return { ...result, place: null }
    }
    const place = await reverseGeocodeCoordinates(result.latitude, result.longitude)
    return {
      ok: true,
      latitude: result.latitude,
      longitude: result.longitude,
      place,
      message: place ? '' : 'Location captured. We could not work out the area name, so only your map pin was saved.',
    }
  })
}

export { LOCATION_COUNTRIES_UTIL as LOCATION_COUNTRIES, NIGERIAN_STATES_UTIL as NIGERIAN_STATES }

