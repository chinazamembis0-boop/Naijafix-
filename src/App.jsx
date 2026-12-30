import { useEffect, useState, useRef, useCallback, Suspense, lazy } from 'react'
import { supabase, getSignedStorageUrl, uploadPrivateFile, haversineDistanceKm, formatDistanceKm } from './supabase.js'
import './App.css'
import './components/DashboardUI.css'
import { Logo } from './components/Logo.jsx'
import PhoneAuth from './components/PhoneAuth.jsx'
import { isPhoneAuthHandoffActive } from './phoneAuthHandoff.js'
import { CustomerProfile } from './components/CustomerProfile.jsx'
import {
  SectionHeader,
  StatusBadge,
  EmptyState,
  LoadingState,
  DashboardCard,
  VerificationCard,
  ReportCard,
  DocPreview,
  ImageModal,
  DashboardShell,
  AdminSidebar,
  StatCard,
  StatGrid,
  BookingCard,
  ServiceGrid,
  SearchBar,
  TopBar,
  BottomNav,
} from './components/DashboardUI.jsx'
import { getServiceImage } from './components/ServiceImages.js'
import { PaymentSummary } from './components/PaymentSummary.jsx'
import { getCategoryIllustration } from './components/CategoryImages.js'
import { AdPlacement } from './components/AdBanner.jsx'
import { allServices, serviceCategories } from './components/ServicesData.js'

const FoodMarketplace = lazy(() => import('./components/FoodMarketplace.jsx'))
const FoodCart = lazy(() => import('./components/FoodCart.jsx'))
const FoodCheckout = lazy(() => import('./components/FoodCheckout.jsx'))
const FoodOrderStatus = lazy(() => import('./components/FoodOrderStatus.jsx'))
const FoodOrderHistory = lazy(() => import('./components/FoodOrderHistory.jsx'))
const ViewAllServices = lazy(() => import('./components/ViewAllServices.jsx'))
const RestaurantDashboard = lazy(() => import('./components/RestaurantDashboard.jsx'))
const RiderDashboard = lazy(() => import('./components/RiderDashboard.jsx'))
const ProviderProfile = lazy(() => import('./components/ProviderProfile.jsx'))
const RestaurantProfile = lazy(() => import('./components/RestaurantProfile.jsx'))
const AdminProfile = lazy(() => import('./components/AdminProfile.jsx'))
const ShareableProvider = lazy(() => import('./components/ShareableProvider.jsx'))
const RestaurantSignup = lazy(() => import('./components/RestaurantSignup.jsx'))
const DispatchBooking = lazy(() => import('./components/DispatchBooking.jsx'))
const ImageAdCarousel = lazy(() => import('./components/ImageAdCarousel.jsx'))
const DispatchBookingHistory = lazy(() => import('./components/DispatchBookingHistory.jsx'))
const DispatchOrderStatus = lazy(() => import('./components/DispatchOrderStatus.jsx'))
const TermsOfService = lazy(() => import('./components/PolicyPages.jsx').then(m => ({ default: m.TermsOfService })))
const PrivacyPolicy = lazy(() => import('./components/PolicyPages.jsx').then(m => ({ default: m.PrivacyPolicy })))
const CancellationPolicy = lazy(() => import('./components/PolicyPages.jsx').then(m => ({ default: m.CancellationPolicy })))
const AcceptableUsePolicy = lazy(() => import('./components/PolicyPages.jsx').then(m => ({ default: m.AcceptableUsePolicy })))
const DisputePolicy = lazy(() => import('./components/PolicyPages.jsx').then(m => ({ default: m.DisputePolicy })))
const UserSettings = lazy(() => import('./components/UserSettings.jsx').then(m => ({ default: m.UserSettings })))
const AccountManagement = lazy(() => import('./components/AccountManagement.jsx').then(m => ({ default: m.AccountManagement })))
const UnifiedOnboarding = lazy(() => import('./components/UnifiedOnboarding.jsx').then(m => ({ default: m.UnifiedOnboarding })))
const VerificationFlow = lazy(() => import('./components/VerificationFlow.jsx').then(m => ({ default: m.VerificationFlow })))
const PrivacySharing = lazy(() => import('./components/PrivacySharing.jsx').then(m => ({ default: m.PrivacySharing })))
const ProfileCompletion = lazy(() => import('./components/ProfileCompletion.jsx').then(m => ({ default: m.ProfileCompletion })))

const defaultServices = allServices

const serviceIcons = {
  plumbing: '🔧',
  electrical: '⚡',
  cleaning: '🧹',
  'ac repair': '❄️',
  'generator repair': '🔌',
  'phone repair': '📱',
  'computer repair': '💻',
  carpentry: '🪚',
  painting: '🎨',
  'fashion and tailoring': '👕',
  barbering: '💈',
  beauty: '💇',
  'house building and construction': '🏗️',
  roofing: '🏠',
  'tiling and flooring': '🔲',
  'pop and ceiling': '✨',
  'plastering and screeding': '🧱',
  'welding and fabrication': '⚒️',
  'aluminium and glass': '🪟',
  'furniture making': '🪑',
  'furniture repair': '🔨',
  'interior decoration': '🎨',
  handyman: '🔧',
  'gardening and landscaping': '🌿',
  'fumigation and pest control': '🐛',
  'solar installation': '☀️',
  'solar repair': '🔆',
  'inverter installation': '🔋',
  'cctv installation': '📹',
  'dstv / satellite installation': '📡',
  'borehole services': '💧',
  'water pump repair': '🔧',
  'auto mechanic': '🚗',
  'auto electrical': '⚡',
  'car detailing': '✨',
  'car painting': '🎨',
  'panel beating': '🔨',
  'car battery services': '🔋',
  'driver / chauffeur': '🧑‍✈️',
  'moving and relocation': '📦',
  'dispatch riders': '🏍️',
  'food delivery': '🍱',
  'grocery delivery': '🛒',
  'document delivery': '📄',
  'pickup and drop-off': '📍',
  'laptop repair': '💻',
  'printer repair': '🖨️',
  'tv repair': '📺',
  'wi-fi and internet setup': '📶',
  'network installation': '🌐',
  'web development': '💻',
  'mobile app development': '📱',
  'graphic design': '🎨',
  'video editing': '🎬',
  photography: '📷',
  videography: '🎥',
  'digital marketing': '📈',
  'virtual assistant': '🧑‍💻',
  hairdressing: '💇',
  'braiding / locs': '💇‍♀️',
  'makeup artist': '💄',
  'nail technician': '💅',
  'manicure and pedicure': '💅',
  massage: '💆',
  'fitness trainer': '🏋️',
  'home tutor': '📚',
  'jamb / waec tutor': '📝',
  'primary / secondary tutor': '📖',
  'music teacher': '🎵',
  'language tutor': '🗣️',
  'driving instructor': '🚗',
  'nanny / childcare': '👶',
  'elderly care / caregiver': '🧓',
  'home cook / personal chef': '👨‍🍳',
  'shoe making': '👞',
  'bag making': '👜',
  laundry: '👕',
  'dry cleaning': '🧥',
  catering: '🍽️',
  'small chops': '🥟',
  'cake and baking': '🎂',
  'event planning': '📋',
  'event decoration': '🎊',
  dj: '🎧',
  'mc / compere': '🎤',
  'sound and lighting': '🔊',
  'event photography': '📸',
  'event videography': '🎬',
  'equipment rentals': '🎪',
  'pet grooming': '🐕',
  'pet sitting': '🐾',
  'pet walking': '🐕‍🦺',
  accounting: '📊',
  'tax services': '💰',
  'recruitment services': '🤝',
  'travel / tour services': '✈️',
  'printing services': '🖨️',
  translation: '🌍',
  'professional consulting': '💼',
}

function normalizeCategory(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[-_]/g, ' ')
    .replace(/\s+/g, ' ')
}

function getServiceIcon(service) {
  const category = normalizeCategory(service?.category)
  const name = normalizeCategory(service?.name)

  return serviceIcons[category] || serviceIcons[name] || '🛠️'
}

function dedupeServices(services) {
  const seen = new Set()
  return (services || []).filter((s) => {
    const key = normalizeCategory(s.slug || s.id || s.name)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// Shared by every sign-in path (email password, phone OTP) so a session always
// resolves to the same Ewizzy app user shape. Phone-only accounts legitimately
// have no email, so every field falls back safely instead of assuming one.
async function loadEwizzyProfile(authUser) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', authUser.id)
    .maybeSingle()

  return { profile: data || null, error: error || null }
}

function buildAppUser(profile, authUser, fallbacks = {}) {
  const userId = authUser?.id || fallbacks.userId

  return {
    id: profile.id,
    user_id: userId,
    name: profile.full_name || fallbacks.name || '',
    email: profile.email || authUser?.email || fallbacks.email || '',
    phone: profile.phone || fallbacks.phone || authUser?.phone || '',
    role: String(profile.role || 'customer').trim().toLowerCase(),
    avatar_url: profile.avatar_url || '',
  }
}

function saveLocalAppUser(appUser) {
  localStorage.setItem('naijafixUser', JSON.stringify(appUser))
}

// Single source of truth for reading browser coordinates. Every location UI
// (customer profile, provider dashboard, provider onboarding) goes through
// this helper so the browser prompt, the timeout and the failure messages stay
// identical everywhere. It never throws: callers always get a result object
// they can render, and a failure is never treated as "no coordinates set".
function requestBrowserCoordinates() {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({
        ok: false,
        latitude: null,
        longitude: null,
        message: 'Geolocation is not supported by your browser.',
      })
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = Number(position.coords.latitude)
        const longitude = Number(position.coords.longitude)
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
          resolve({
            ok: false,
            latitude: null,
            longitude: null,
            message: 'Your device returned an unusable location. Please try again.',
          })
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

// True only when a provider row actually carries a usable map position. Used
// to decide whether saved coordinates should ever be shown or written.
function hasSavedCoordinates(record) {
  return (
    record != null &&
    Number.isFinite(Number(record.latitude)) &&
    Number.isFinite(Number(record.longitude))
  )
}

// Nigeria-first list used by the manual location fallback. A provider or
// customer who declines (or cannot use) browser geolocation can still record a
// readable location without any external service. The list starts with Nigeria
// but the select still starts empty, so a location is never recorded that the
// user did not actually pick.
const LOCATION_COUNTRIES = ['Nigeria']

const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue',
  'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'Gombe',
  'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara',
  'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau',
  'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara', 'FCT - Abuja',
]

// Reads a readable place out of a Nominatim `address` object. Different
// countries label the same concept differently, so each field falls back
// through the accepted synonyms. Nothing is ever invented: if a level is
// genuinely absent from the response, the result is an empty string.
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

// Reverse geocodes coordinates into country / state / city using the public
// Nominatim reverse endpoint.
//
// This is an EXTERNAL dependency and is treated as one:
//   - It never throws and never rejects.
//   - It resolves to null on any failure (offline, rate limit, timeout,
//     unexpected payload), so a caller can still save the coordinates.
//   - It never fabricates a value: no response means no place names.
// Coordinates are captured and persisted first; naming them is best effort.
//
// REQUEST PROTECTION
//   Nominatim's public endpoint allows at most 1 request/second. A module-level
//   guard is used rather than React state because two clicks dispatched in the
//   same tick both run before the disabled button has re-rendered — state cannot
//   prevent that, a synchronous flag can. While a request is in flight any
//   further call resolves to null immediately instead of adding another request.
//   A null result is exactly how a geocoding failure is already handled, so the
//   busy path is indistinguishable from "we could not name it": the user's
//   coordinates are still captured and saved, and nothing is ever erased.
let reverseGeocodeInFlight = false

// Successful lookups only, kept in memory for the lifetime of the tab so that
// re-capturing a nearby location does not hit the public endpoint again.
// Keys are rounded to 4 decimal places (~11 m), so two captures a few metres
// apart reuse the same entry.
const REVERSE_GEOCODE_CACHE_LIMIT = 50
const reverseGeocodeCache = new Map()

function reverseGeocodeCacheKey(latitude, longitude) {
  return `${Number(latitude).toFixed(4)},${Number(longitude).toFixed(4)}`
}

function readCachedPlace(latitude, longitude) {
  const cached = reverseGeocodeCache.get(reverseGeocodeCacheKey(latitude, longitude))
  // Hand back a copy so a caller can never mutate the shared entry.
  return cached ? { ...cached } : null
}

function writeCachedPlace(latitude, longitude, place) {
  const key = reverseGeocodeCacheKey(latitude, longitude)
  reverseGeocodeCache.delete(key)
  reverseGeocodeCache.set(key, { ...place })
  // Simple bound: Map preserves insertion order, so the first key is the oldest.
  while (reverseGeocodeCache.size > REVERSE_GEOCODE_CACHE_LIMIT) {
    reverseGeocodeCache.delete(reverseGeocodeCache.keys().next().value)
  }
}

function reverseGeocodeCoordinates(latitude, longitude) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return Promise.resolve(null)
  }

  const cachedPlace = readCachedPlace(latitude, longitude)
  if (cachedPlace) {
    return Promise.resolve(cachedPlace)
  }

  if (reverseGeocodeInFlight) {
    return Promise.resolve(null)
  }
  reverseGeocodeInFlight = true

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timeoutId = setTimeout(() => controller?.abort(), 8000)

  // Only the Accept header is set. User-Agent is a forbidden header name in
  // fetch and cannot be set from a browser; Nominatim identification therefore
  // continues to come from the browser's own Referer, which is left untouched.
  const params = new URLSearchParams({
    format: 'geocodejson',
    lat: String(latitude),
    lon: String(longitude),
    zoom: '10',
    addressdetails: '1',
    accept_language: 'en',
  })

  return fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
    signal: controller?.signal,
    headers: { Accept: 'application/json' },
  })
    .then((response) => (response.ok ? response.json() : null))
    .then((payload) => {
      if (!payload || payload.error) return null
      const place = readPlaceFromAddress(payload.address)
      if (!place.country && !place.state && !place.city) return null
      writeCachedPlace(latitude, longitude, place)
      return place
    })
    .catch(() => null)
    .finally(() => {
      clearTimeout(timeoutId)
      reverseGeocodeInFlight = false
    })
}

// Builds the free-text `location` value from structured place names. Returns
// an empty string when nothing is known so the caller can decide whether to
// write it, rather than replacing an existing value with a blank.
function buildLocationLabel(place, fallbackText) {
  const parts = []
  if (place?.city) parts.push(place.city)
  if (place?.state && place.state !== place.city) parts.push(place.state)
  if (place?.country && place.country !== place.state) parts.push(place.country)
  if (parts.length) return parts.join(', ')
  return typeof fallbackText === 'string' ? fallbackText.trim() : ''
}

// Display helper: renders the structured country / state / city of a profile
// or provider row as one readable line. Returns '' when none of the three are
// stored, so callers can hide the row instead of showing a blank value.
function formatReadablePlace(record) {
  if (!record) return ''
  const parts = []
  const city = typeof record.city === 'string' ? record.city.trim() : ''
  const state = typeof record.state === 'string' ? record.state.trim() : ''
  const country = typeof record.country === 'string' ? record.country.trim() : ''
  if (city) parts.push(city)
  if (state && state !== city) parts.push(state)
  if (country && country !== state && country !== city) parts.push(country)
  return parts.join(', ')
}

// OSM requires that data derived from OpenStreetMap is attributed wherever it
// is shown to a user. The Leaflet map already carries its own attribution, but
// the country / state / city values rendered outside the map come from the same
// source and need their own visible credit. Always rendered inline and visible
// — never hidden behind a tooltip or an extra click.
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

// Combined browser-location flow: coordinates first, then a best-effort
// reverse geocode. `place` is null when naming failed, which is not an error —
// the coordinates remain fully usable and saveable. This is the single entry
// point every location UI uses, so there is exactly one geolocation
// implementation and one geocoding implementation in the app.
function requestBrowserLocation() {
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

function MapView({ providers, onProviderSelect, savedCustomerLocation }) {
  const [userLocation, setUserLocation] = useState(null)
  const [locationError, setLocationError] = useState('')
  const [locating, setLocating] = useState(false)
  const [searchArea, setSearchArea] = useState(false)
  const [searchingArea, setSearchingArea] = useState(false)
  const [searchBounds, setSearchBounds] = useState(null)
  const [MapContainer, setMapContainer] = useState(null)
  const [TileLayer, setTileLayer] = useState(null)
  const [Marker, setMarker] = useState(null)
  const [Popup, setPopup] = useState(null)

  // Leaflet map instance. MapContainer only honours its `center`/`zoom` props
  // on mount, so every later move has to go through the instance itself.
  const mapRef = useRef(null)
  // Synchronous duplicate-request guards. React state is not enough on its own:
  // two taps dispatched in the same tick both run before the button re-renders
  // as disabled.
  const locatingRef = useRef(false)
  const searchingRef = useRef(false)

  useEffect(() => {
    import('react-leaflet').then(({ MapContainer: MC, TileLayer: TL, Marker: MK, Popup: PP }) => {
      setMapContainer(MC)
      setTileLayer(TL)
      setMarker(MK)
      setPopup(PP)
    })
    import('leaflet').then((leaflet) => {
      const L = leaflet.default
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
      })
    })
  }, [])

  // Recentres the map on the device position. Zoom 13 is close enough for a
  // customer to recognise their own area without dropping the surrounding
  // providers out of view.
  const USER_LOCATION_ZOOM = 13

  const focusMapOn = useCallback((lat, lng) => {
    const map = mapRef.current
    if (!map || typeof map.setView !== 'function') return
    map.setView([lat, lng], USER_LOCATION_ZOOM)
  }, [])

  if (!MapContainer) {
    return (
      <div style={{ marginBottom: 16 }}>
        <div style={{ height: 360, borderRadius: 12, overflow: 'hidden', border: '1px solid #e2e8e4', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--nf-bg)' }}>
          <LoadingState text="Loading map..." />
        </div>
      </div>
    )
  }

  const effectiveUserLocation = savedCustomerLocation
    ? { lat: savedCustomerLocation.latitude, lng: savedCustomerLocation.longitude }
    : userLocation

  // Navigates the map to the customer's device position. This is purely a
  // map-navigation feature: it reads the device position through the shared
  // geolocation helper and never writes anything to the customer profile.
  const requestLocation = () => {
    if (locatingRef.current) return
    locatingRef.current = true
    setLocating(true)
    setLocationError('')

    requestBrowserCoordinates().then((result) => {
      locatingRef.current = false
      setLocating(false)

      if (!result.ok) {
        setLocationError(result.message)
        return
      }

      setUserLocation({ lat: result.latitude, lng: result.longitude })
      focusMapOn(result.latitude, result.longitude)
    })
  }

  // Searches the providers inside the map area that is visible right now. This
  // deliberately does NOT move the map and is not a reverse-geocode lookup: it
  // reads the current viewport and re-filters the already-loaded provider list,
  // which the parent page has already narrowed by category, verified-only,
  // emergency, rating and sorting. Those filters therefore stay applied.
  const searchThisArea = () => {
    if (searchingRef.current) return

    const map = mapRef.current
    if (!map || typeof map.getBounds !== 'function') {
      setLocationError('The map is still loading. Please try again in a moment.')
      return
    }

    let nextBounds
    try {
      const bounds = map.getBounds()
      nextBounds = {
        north: bounds.getNorth(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        west: bounds.getWest(),
      }
    } catch {
      setLocationError('Could not read the visible map area. Please try again.')
      return
    }

    searchingRef.current = true
    setSearchingArea(true)
    setLocationError('')

    // Brief settle window so the search reads the viewport the customer is
    // looking at (mid-animation pans are ignored) and so rapid taps collapse
    // into a single search instead of stacking up.
    setTimeout(() => {
      setSearchBounds(nextBounds)
      setSearchArea(true)
      setSearchingArea(false)
      searchingRef.current = false
    }, 250)
  }

  const mappableProviders = providers.filter(
    (p) => typeof p.latitude === 'number' && typeof p.longitude === 'number'
  )

  const getDistanceFromLatLonInKm = (lat1, lon1, lat2, lon2) => {
    const R = 6371
    const dLat = ((lat2 - lat1) * Math.PI) / 180
    const dLon = ((lon2 - lon1) * Math.PI) / 180
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    return R * c
  }

  // Compute the average center of all mappable providers so the map
  // defaults to the actual provider distribution rather than a single
  // hardcoded city. Falls back to a Nigeria-centric center only when no
  // provider coordinates are available.
  const computeProviderCenter = () => {
    if (mappableProviders.length === 0) return null
    let sumLat = 0
    let sumLng = 0
    for (const p of mappableProviders) {
      sumLat += p.latitude
      sumLng += p.longitude
    }
    return { lat: sumLat / mappableProviders.length, lng: sumLng / mappableProviders.length }
  }

  const providerCenter = computeProviderCenter()
  // Abuja, Nigeria — used as a national fallback only when no provider
  // coordinates and no user location are available.
  const NIGERIA_FALLBACK = { lat: 9.082, lng: 8.675 }

  // When an area search has run, keep only the providers whose coordinates fall
  // inside the bounds that were visible at the moment the customer tapped.
  const displayedProviders = searchArea && searchBounds
    ? mappableProviders.filter((p) => {
        const minLat = Math.min(searchBounds.north, searchBounds.south)
        const maxLat = Math.max(searchBounds.north, searchBounds.south)
        const minLng = Math.min(searchBounds.west, searchBounds.east)
        const maxLng = Math.max(searchBounds.west, searchBounds.east)
        return (
          p.latitude >= minLat && p.latitude <= maxLat &&
          p.longitude >= minLng && p.longitude <= maxLng
        )
      })
    : mappableProviders

  const center =
    effectiveUserLocation ||
    providerCenter ||
    NIGERIA_FALLBACK

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
        <button type="button" className="dash-btn dash-btn-outline dash-btn-sm" onClick={requestLocation} disabled={locating}>
          {locating ? 'Locating...' : '📍 Use my location'}
        </button>
        <button type="button" className="dash-btn dash-btn-outline dash-btn-sm" onClick={searchThisArea} disabled={searchingArea}>
          {searchingArea ? 'Searching...' : '🔍 Search this area'}
        </button>
        {locationError && (
          <span style={{ fontSize: 12, color: 'var(--nf-text-muted)', alignSelf: 'center' }}>
            {locationError}
          </span>
        )}
      </div>
      <div style={{ height: 360, borderRadius: 12, overflow: 'hidden', border: '1px solid #e2e8e4' }}>
        <MapContainer ref={mapRef} center={[center.lat, center.lng]} zoom={mappableProviders.length > 0 ? 12 : 6} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {userLocation && (
            <Marker position={[userLocation.lat, userLocation.lng]}>
              <Popup>Your location</Popup>
            </Marker>
          )}
          {displayedProviders.map((provider) => {
            const distance =
              userLocation &&
              getDistanceFromLatLonInKm(
                userLocation.lat,
                userLocation.lng,
                provider.latitude,
                provider.longitude
              )
            return (
              <Marker
                key={provider.id}
                position={[provider.latitude, provider.longitude]}
                eventHandlers={{
                  click: () => onProviderSelect?.(provider),
                }}
              >
                <Popup>
                  <strong>{provider.business_name}</strong>
                  <br />
                  {provider.category}
                  <br />
                  {provider.location}
                  <br />
                  ⭐ {provider.rating ?? 'New'}
                  {distance != null && <br />}
                  {distance != null && <span>{distance.toFixed(1)} km away</span>}
                </Popup>
              </Marker>
            )
          })}
        </MapContainer>
      </div>
      {mappableProviders.length === 0 && (
        <p style={{ fontSize: 12, color: 'var(--nf-text-muted)', marginTop: 6 }}>
          No providers have map coordinates yet. Providers can add locations in their dashboard.
        </p>
      )}
      {searchArea && searchBounds && displayedProviders.length === 0 && (
        <p style={{ fontSize: 12, color: 'var(--nf-text-muted)', marginTop: 6 }}>
          No providers in the area you are viewing. Zoom out or move the map and search again.
        </p>
      )}
    </div>
  )
}

function ReportForm({ user, onComplete, bookingId: initialBookingId = null }) {
  const [category, setCategory] = useState('Service issue')
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')
  const [bookingId, setBookingId] = useState(initialBookingId ? String(initialBookingId) : '')
  const [evidenceFile, setEvidenceFile] = useState(null)
  const [evidencePreview, setEvidencePreview] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [reportedUserId, setReportedUserId] = useState('')
  const [reportableUsers, setReportableUsers] = useState([])
  const [loadingUsers, setLoadingUsers] = useState(false)

  useEffect(() => {
    if (!user?.user_id) return
    let cancelled = false
    if (category === 'Provider issue' || category === 'Customer issue') {
      const fetchUsers = async () => {
        setLoadingUsers(true)
        try {
          if (category === 'Provider issue') {
            const { data } = await supabase
              .from('providers')
              .select('user_id, business_name')
              .order('business_name')
            if (!cancelled) setReportableUsers((data || []).map(p => ({ id: p.user_id, name: p.business_name, type: 'provider' })))
          } else {
            const { data } = await supabase
              .from('profiles')
              .select('user_id, full_name')
              .neq('user_id', user.user_id)
              .order('full_name')
            if (!cancelled) setReportableUsers((data || []).map(p => ({ id: p.user_id, name: p.full_name || 'Unknown', type: 'customer' })))
          }
        } catch (err) {
          console.error('Failed to load reportable users:', err)
          if (!cancelled) setReportableUsers([])
        } finally {
          if (!cancelled) setLoadingUsers(false)
        }
      }
      fetchUsers()
    }
    return () => { cancelled = true }
  }, [category, user?.user_id])

  const resetForm = () => {
    setSubject('')
    setDescription('')
    setBookingId(initialBookingId ? String(initialBookingId) : '')
    setEvidenceFile(null)
    setEvidencePreview('')
    setReportedUserId('')
  }

  const handleEvidenceChange = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setEvidenceFile(file)
    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file)
      setEvidencePreview(url)
    } else {
      setEvidencePreview('')
    }
  }

  const submitReport = async (event) => {
    event.preventDefault()

    if (!user?.user_id || !subject.trim() || !description.trim()) {
      alert('Please complete the report fields.')
      return
    }

    setLoading(true)
    let evidencePath = null
    try {
      if (evidenceFile) {
        evidencePath = await uploadPrivateFile('booking-photos', user.user_id, evidenceFile)
      }
    } catch (uploadError) {
      console.error('Failed to upload evidence:', uploadError)
      alert('Could not upload evidence. You can submit the report without it.')
    }

    const { error } = await supabase.from('support_reports').insert({
      reporter_user_id: user.user_id,
      reporter_role: user.role || 'customer',
      category,
      subject: subject.trim(),
      description: description.trim(),
      status: 'open',
      booking_id: bookingId ? Number(bookingId) : null,
      evidence_path: evidencePath,
      reported_user_id: reportedUserId || null,
    })

    if (error) {
      console.error('Failed to submit report:', error)
      alert('Could not submit report: ' + error.message)
    } else {
      setSubmitted(true)
      resetForm()
      onComplete?.()
    }
    setLoading(false)
  }

  if (submitted) {
    return (
      <div className="empty-box large-empty">
        <span style={{ fontSize: 32 }}>✅</span>
        <h4>Report submitted</h4>
        <p style={{ color: 'var(--nf-text-muted)', fontSize: 13, maxWidth: 320 }}>
          Thank you for reporting this. Our support team will review it and keep you updated.
        </p>
      </div>
    )
  }

  return (
    <form className="request-form" onSubmit={submitReport}>
      <h3>Help and support</h3>
      <select value={category} onChange={(event) => setCategory(event.target.value)}>
        <option>Service issue</option>
        <option>Provider issue</option>
        <option>Customer issue</option>
        <option>Fraud/scam</option>
        <option>Harassment</option>
        <option>Safety concern</option>
        <option>Dispute</option>
        <option>Other</option>
      </select>
      {(category === 'Provider issue' || category === 'Customer issue') && (
        <div style={{ marginBottom: 8 }}>
          <label style={{ display: 'block', fontSize: 13, marginBottom: 4, fontWeight: 500 }}>
            {category === 'Provider issue' ? 'Provider being reported' : 'Customer being reported'}
          </label>
          {loadingUsers ? (
            <div style={{ padding: 8, color: 'var(--nf-text-muted)', fontSize: 13 }}>Loading...</div>
          ) : reportableUsers.length === 0 ? (
            <div style={{ padding: 8, color: 'var(--nf-text-muted)', fontSize: 13 }}>
              No {category === 'Provider issue' ? 'providers' : 'customers'} found
            </div>
          ) : (
            <select
              value={reportedUserId}
              onChange={(event) => setReportedUserId(event.target.value)}
              style={{ width: '100%', padding: '10px 12px', fontSize: 14, borderRadius: 8, border: '1px solid var(--nf-border)', background: 'var(--nf-bg)' }}
            >
              <option value="">Select {category === 'Provider issue' ? 'provider' : 'customer'}</option>
              {reportableUsers.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          )}
        </div>
      )}
      <input
        placeholder="Subject"
        value={subject}
        onChange={(event) => setSubject(event.target.value)}
      />
      <textarea
        placeholder="Describe the problem..."
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        rows={4}
      />
      <input
        type="text"
        placeholder="Booking ID (optional)"
        value={bookingId}
        onChange={(event) => setBookingId(event.target.value)}
      />
      <label className="dash-btn dash-btn-outline dash-btn-full" style={{ cursor: 'pointer', textAlign: 'center' }}>
        <input type="file" accept="image/*" capture="environment" onChange={handleEvidenceChange} style={{ display: 'none' }} />
        📎 {evidenceFile ? evidenceFile.name : 'Add evidence photo (optional)'}
      </label>
      {evidencePreview && (
        <img src={evidencePreview} alt="Evidence preview" style={{ maxWidth: '100%', maxHeight: 160, objectFit: 'cover', borderRadius: 8, marginTop: 8 }} />
      )}
      <button className="primary-full" type="submit" disabled={loading}>
        {loading ? 'Submitting...' : 'Submit report'}
      </button>
    </form>
  )
}

function Home({
  services,
  onLogin,
  onSignup,
  onProviderSignup,
  onRestaurantSignup,
  onService,
  onViewAllServices,
  onFood,
  onDispatch,
  setPage,
}) {
  const [search, setSearch] = useState('')
  const searchText = search.trim().toLowerCase()
  const visibleServices = services.filter((service) =>
    [service.name, service.description, service.category]
      .some((value) =>
        String(value || '').toLowerCase().includes(searchText)
      )
  )

  return (
    <div className="page">
      <header className="navbar">
        <Logo withText />

        <button className="login-button" onClick={onLogin}>
          Log in
        </button>
      </header>

      <main>
        <section className="hero">
          <div className="hero-content">
            <span className="welcome">BUILT FOR EVERYONE 🌍</span>

            <h2>
              Find trusted services <strong>wherever you are.</strong>
            </h2>

            <p>
              Connect with reliable service providers wherever you are
              and get the help you need, when you need it.
            </p>

            <div className="hero-actions">
              <button
                className="primary-button"
                onClick={onSignup}
              >
                Get started
              </button>

              <button
                className="secondary-button"
                onClick={onLogin}
              >
                I'm a customer
              </button>

              <button
                className="secondary-button"
                onClick={onProviderSignup}
              >
                I'm a service provider
              </button>
            </div>

            <div className="home-search">
              <span>🔍</span>
              <input
                type="search"
                placeholder="Search for a service..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />
            </div>
          </div>
        </section>

        {onFood && (
          <section className="section nf-home-food-section">
            <button className="nf-home-food-banner" onClick={onFood}>
              <div className="nf-home-food-banner-content">
                <span className="nf-home-food-icon">🍽️</span>
                <div>
                  <h3>Food & Restaurants</h3>
                  <p>Order from your favorite restaurants</p>
                </div>
                <span className="nf-home-food-arrow">→</span>
              </div>
            </button>
            {onRestaurantSignup && (
              <button
                className="nf-home-food-banner"
                onClick={onRestaurantSignup}
                style={{ marginTop: 10 }}
              >
                <div className="nf-home-food-banner-content">
                  <span className="nf-home-food-icon">🏪</span>
                  <div>
                    <h3>Register Your Restaurant</h3>
                    <p>List your business on Ewizzy and start receiving orders</p>
                  </div>
                  <span className="nf-home-food-arrow">→</span>
                </div>
              </button>
            )}
          </section>
        )}



        <section className="section">
          <div className="section-heading">
            <span className="section-label">CATEGORIES</span>
            <h3>What do you need help with?</h3>
          </div>

          <div className="nf-category-grid">
            {serviceCategories.slice(0, 8).map((category) => {
              const illustration = getCategoryIllustration(category.id)
              return (
                <button
                  className="nf-category-card"
                  key={category.id}
                  onClick={() => onViewAllServices?.(category.id)}
                >
                  {illustration ? (
                    <div className="nf-category-card-image-wrapper">
                      <img
                        src={illustration}
                        alt={category.name}
                        className="nf-category-card-image"
                        loading="lazy"
                      />
                    </div>
                  ) : (
                    <span className="nf-category-card-icon">{category.icon}</span>
                  )}
                  <strong>{category.name}</strong>
                  <span>{category.services.length} services</span>
                </button>
              )
            })}
          </div>

          <button className="nf-view-all-btn" onClick={() => onViewAllServices?.()}>
            View All Services ({services.length} services)
          </button>
        </section>

        <section className="section" style={{ paddingTop: 0 }}>
          <div className="section-heading">
            <span className="section-label">POPULAR</span>

            <h3>Popular services</h3>
          </div>

          <div className="service-grid">
            {visibleServices.slice(0, 8).map((service) => (
              <button
                className="service-card service-card--image"
                key={service.id}
                onClick={() => onService(service)}
              >
                <div className="service-card-image-wrapper">
                  {getServiceImage(service) ? (
                    <img
                      src={getServiceImage(service)}
                      alt={service.name}
                      className="service-card-image"
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                        e.currentTarget.nextSibling.style.display = 'flex'
                      }}
                    />
                  ) : (
                    <div className="service-card-image-fallback" style={{ display: 'flex' }}>
                      {getServiceIcon(service)}
                    </div>
                  )}
                  <div className="service-card-image-fallback" style={{ display: 'none' }}>
                    {getServiceIcon(service)}
                  </div>
                </div>
                <strong>{service.name}</strong>
                <span>
                  {service.description ||
                    'Professional local service'}
                </span>
              </button>
            ))}
          </div>

          {visibleServices.length === 0 && (
            <div className="empty-box">
              <span>🔎</span>
              <h4>No service found</h4>
              <p>Try searching for another service.</p>
            </div>
          )}
        </section>

        <section className="trust-section">
          <div>
            <span>✓</span>
            <strong>Verified providers</strong>
            <p>Find reliable local professionals.</p>
          </div>

          <div>
            <span>⭐</span>
            <strong>Real ratings</strong>
            <p>See ratings from customers.</p>
          </div>

          <div>
            <span>📍</span>
            <strong>Local services</strong>
            <p>Discover providers around your area.</p>
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0 }}>
          <Suspense fallback={null}>
            <ImageAdCarousel />
          </Suspense>
        </section>
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="site-footer-brand">
            <Logo />
            <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--nf-text-muted)', maxWidth: 320 }}>
              Connecting customers with trusted independent service providers across the world.
            </p>
          </div>
          <div className="site-footer-cols">
            <div>
              <h4>Product</h4>
              <a href="#/" data-route="home" onClick={(e) => { e.preventDefault(); setPage('home') }}>Browse services</a>
              <a href="#/providers" data-route="providers" onClick={(e) => { e.preventDefault(); setPage('all-services') }}>Providers</a>
              <a href="#/food" data-route="food" onClick={(e) => { e.preventDefault(); setPage('food') }}>Food delivery</a>
            </div>
            <div>
              <h4>Company</h4>
              <a href="#/terms" data-route="terms" onClick={(e) => { e.preventDefault(); setPage('terms') }}>Terms of Service</a>
              <a href="#/privacy" data-route="privacy" onClick={(e) => { e.preventDefault(); setPage('privacy') }}>Privacy Policy</a>
              <a href="#/cancellation" data-route="cancellation" onClick={(e) => { e.preventDefault(); setPage('cancellation') }}>Cancellation Policy</a>
            </div>
            <div>
              <h4>Support</h4>
              <a href="#/acceptable-use" data-route="acceptable-use" onClick={(e) => { e.preventDefault(); setPage('acceptable-use') }}>Acceptable use</a>
              <a href="#/dispute-policy" data-route="dispute-policy" onClick={(e) => { e.preventDefault(); setPage('dispute-policy') }}>Dispute policy</a>
              <a href="#/support" data-route="support" onClick={(e) => { e.preventDefault(); setPage('dashboard') }}>Help & support</a>
            </div>
          </div>
        </div>
        <div className="site-footer-bottom">
          <span>© {new Date().getFullYear()} Ewizzy. All rights reserved.</span>
          <span>Made in Nigeria 🇳🇬</span>
        </div>
      </footer>
    </div>
  )
}

function Login({ onBack, onSignup, onDashboard, setPage }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [forgotMode, setForgotMode] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const [authMethod, setAuthMethod] = useState('email')

  // Phone login never writes to profiles: the Supabase auth trigger already
  // created the profile at sign-up, so we only load it and route by its role.
  const handlePhoneVerified = async (authUser, { phone }) => {
    const { profile, error: profileError } = await loadEwizzyProfile(authUser)

    if (profileError) {
      console.error('Profile loading failed:', profileError)

      alert(
        'Login successful, but your Ewizzy profile could not be loaded: ' +
          profileError.message
      )

      return
    }

    if (!profile) {
      alert(
        'Login successful, but no Ewizzy profile was found for this account.'
      )

      return
    }

    const appUser = buildAppUser(profile, authUser, { phone })

    saveLocalAppUser(appUser)

    alert('Login successful!')

    onDashboard()
  }

  const handleLogin = async (event) => {
    event.preventDefault()

    const emailTrimmed = email.trim()

    if (!emailTrimmed || !password) {
      alert('Please enter your email address and password.')
      return
    }

    setLoading(true)

    try {
      const authPayload = { email: emailTrimmed, password }

      const { data, error } =
        await supabase.auth.signInWithPassword(authPayload)

      if (error) {
        console.error('Login failed:', error)
        alert('Login failed: ' + error.message)
        setLoading(false)
        return
      }

      const authenticatedUser = data?.user

      if (!authenticatedUser) {
        alert(
          'Login succeeded, but no authenticated user was returned.'
        )
        setLoading(false)
        return
      }

      const { profile, error: profileError } =
        await loadEwizzyProfile(authenticatedUser)

      if (profileError) {
        console.error(
          'Profile loading failed:',
          profileError
        )

        alert(
          'Login successful, but your Ewizzy profile could not be loaded: ' +
            profileError.message
        )

        setLoading(false)
        return
      }

      if (!profile) {
        alert(
          'Login successful, but no Ewizzy profile was found for this account.'
        )

        setLoading(false)
        return
      }

      const appUser = buildAppUser(profile, authenticatedUser, {
        email: emailTrimmed,
      })

      saveLocalAppUser(appUser)

      alert('Login successful!')

      setLoading(false)
      onDashboard()
    } catch (error) {
      console.error('Unexpected login error:', error)

      alert(
        'Something went wrong during login: ' +
          (error?.message || 'Unknown error')
      )

      setLoading(false)
    }
  }

  const handleForgotPassword = async (event) => {
    event.preventDefault()

    const emailTrimmed = email.trim()

    if (!emailTrimmed) {
      alert('Please enter your email address to reset your password.')
      return
    }

    setLoading(true)

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(emailTrimmed, {
        redirectTo: window.location.origin,
      })

      if (error) {
        console.error('Password reset failed:', error)
        alert('Could not send reset email: ' + error.message)
      } else {
        setResetSent(true)
      }
    } catch (error) {
      console.error('Unexpected password reset error:', error)
      alert('Something went wrong: ' + (error?.message || 'Unknown error'))
    }

    setLoading(false)
  }

  if (forgotMode && !resetSent) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <button className="back-link" onClick={() => { setForgotMode(false); setResetSent(false) }}>
            ← Back
          </button>

          <Logo />

          <h2>Reset password</h2>

          <p>
            Enter your email and we will send you a reset link.
          </p>

          <form onSubmit={handleForgotPassword}>
            <label>Email address</label>

            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) =>
                setEmail(event.target.value)
              }
              autoComplete="email"
            />

            <button
              className="primary-full"
              type="submit"
              disabled={loading}
            >
              {loading ? 'Sending...' : 'Send reset link'}
            </button>
          </form>

          <p className="auth-switch">
            Remember your password?

            <button onClick={() => setForgotMode(false)}>
              {' '}
              Log in
            </button>
          </p>
        </div>
      </div>
    )
  }

  if (forgotMode && resetSent) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <button className="back-link" onClick={() => { setForgotMode(false); setResetSent(false) }}>
            ← Back
          </button>

          <Logo />

          <h2>Check your email</h2>

          <p>
            If an account exists for {email || 'that address'}, we sent a password reset link.
          </p>

          <p className="auth-switch">
            Didn’t receive it?

            <button onClick={() => setResetSent(false)}>
              {' '}
              Try again
            </button>
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <button className="back-link" onClick={onBack}>
          ← Back
        </button>

        <Logo />

        <h2>Welcome back</h2>

        <p>
          Log in to find trusted local service providers.
        </p>

        <div className="auth-method-tabs" role="tablist" aria-label="Login method">
          <button
            type="button"
            role="tab"
            aria-selected={authMethod === 'email'}
            className={authMethod === 'email' ? 'active' : ''}
            onClick={() => setAuthMethod('email')}
          >
            Email
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={authMethod === 'phone'}
            className={authMethod === 'phone' ? 'active' : ''}
            onClick={() => setAuthMethod('phone')}
          >
            Phone
          </button>
        </div>

        {authMethod === 'phone' ? (
          <PhoneAuth mode="login" onVerified={handlePhoneVerified} />
        ) : (
          <>
        <form onSubmit={handleLogin}>
          <label>Email address</label>

          <input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) =>
              setEmail(event.target.value)
            }
            autoComplete="email"
          />

          <label>Password</label>

          <div className="password-field">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              value={password}
              onChange={(event) =>
                setPassword(event.target.value)
              }
              autoComplete="current-password"
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                  <line x1="1" y1="1" x2="23" y2="23"></line>
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
              )}
            </button>
          </div>

          <button
            className="primary-full"
            type="submit"
            disabled={loading}
          >
            {loading ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <p className="auth-switch">
          <button onClick={() => { setForgotMode(true); setResetSent(false) }} style={{ background: 'none', border: 'none', color: 'inherit', textDecoration: 'underline', cursor: 'pointer', font: 'inherit' }}>
            Forgot password?
          </button>
        </p>
          </>
        )}

        <p className="auth-switch">
          Don't have an account?

          <button onClick={onSignup}>
            {' '}
            Create account
          </button>
        </p>

        <p className="auth-links">
          <button onClick={() => setPage('terms')}>Terms</button>
          <span>·</span>
          <button onClick={() => setPage('privacy')}>Privacy</button>
          <span>·</span>
          <button onClick={() => setPage('dispute-policy')}>Disputes</button>
        </p>
      </div>
    </div>
  )
}

function Signup({ onBack, onLogin, onDispatchRiderSignup, initialRole = 'customer' }) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: initialRole,
    category: 'General',
  })

  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [authMethod, setAuthMethod] = useState('email')

  const updateForm = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }))
  }

  // Shared by both sign-up methods so the provider/rider fields stay mandatory.
  const validatePhoneSignup = () => {
    if (!form.name.trim()) {
      return 'Please enter your full name before requesting a code.'
    }

    return null
  }

  const handleSignup = async (event) => {
    event.preventDefault()

    const name = form.name.trim()
    const email = form.email.trim()
    const phone = form.phone.trim()
    const password = form.password
    const role = form.role

    if (!name || !email || !password) {
      alert('Please fill in all required fields.')
      return
    }

    if (password.length < 6) {
      alert('Password must be at least 6 characters.')
      return
    }

    setLoading(true)

    try {
      const { data: signUpData, error: signUpError } =
        await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: name,
              phone,
            },
          },
        })

        if (signUpError) {
          console.error('Signup failed:', signUpError)
          alert('Signup failed: ' + signUpError.message)
          setLoading(false)
          return
        }

        const authenticatedUser = signUpData.user

        if (!authenticatedUser?.id) {
          alert(
            'Something went wrong during signup. Please try again.'
          )
          setLoading(false)
          return
        }

const ok = await finishSignup(
  authenticatedUser.id,
  name,
  email,
  phone,
  role,
  form.category,
  { freshAccount: true }
)

        if (ok) {
          alert('Welcome to Ewizzy!')
          if (form.role === 'provider' && form.category === 'Dispatch Riders') {
            onDispatchRiderSignup?.()
            return
          }
          onLogin()
        }
    } catch (error) {
      console.error('Unexpected signup error:', error)

      alert(
        'Something went wrong during signup: ' +
          (error?.message || 'Unknown error')
      )
    }

    setLoading(false)
  }

  const finishSignup = async (
    userId,
    name,
    email,
    phone,
    role,
    category = 'General',
    options = {}
  ) => {
    // freshAccount is only set by the phone sign-up path, where Supabase has
    // just created the auth user. The auth trigger seeds a placeholder profile
    // ('customer' role, placeholder name) before the OTP is verified, so for a
    // genuinely new account the values collected on the form must win.
    // Existing accounts keep everything the profile already had.
    const freshAccount = options.freshAccount === true

    const { data: existingProfile, error: existingProfileError } =
      await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle()

    if (existingProfileError) {
      console.error(
        'Existing profile check failed:',
        existingProfileError
      )

      alert(
        'Account was created, but the Ewizzy profile could not be loaded: ' +
          existingProfileError.message
      )

      return false
    }

    const resolvedName = freshAccount
      ? name || existingProfile?.full_name
      : existingProfile?.full_name || name
    const resolvedEmail = freshAccount
      ? email || existingProfile?.email
      : existingProfile?.email || email
    const resolvedPhone = freshAccount
      ? phone || existingProfile?.phone
      : existingProfile?.phone || phone
    const resolvedRole = freshAccount
      ? role || existingProfile?.role
      : existingProfile?.role || role

    const { data: profile, error: profileError } =
      await supabase
        .from('profiles')
        .upsert(
          {
            user_id: userId,
            full_name: resolvedName,
            email: resolvedEmail ?? null,
            phone: resolvedPhone ?? null,
            role: resolvedRole,
            avatar_url: existingProfile?.avatar_url ?? null,
          },
          { onConflict: 'user_id' }
        )
        .select('*')
        .maybeSingle()

    if (profileError) {
      console.error(
        'Profile creation failed:',
        profileError
      )

      alert(
        'Account was created, but the Ewizzy profile could not be saved: ' +
          profileError.message
      )

      return false
    }

    if (role === 'provider') {
      const { error: providerError } =
        await supabase
          .from('providers')
          .upsert(
            {
              user_id: userId,
              business_name: name,
              category: category || 'General',
              // A phone sign-up has no location field, so it falls back to the
              // same placeholder the email flow uses instead of storing the
              // phone number as a location.
              location: (freshAccount ? '' : phone) || 'Nigeria',
              phone,
              description: '',
              verified: false,
              rating: null,
              avatar_url: null,
              emergency_available: false,
            },
            { onConflict: 'user_id', ignoreDuplicates: true }
          )

      if (providerError) {
        console.error(
          'Provider profile creation failed:',
          providerError
        )

        alert(
          'Account was created, but the provider profile could not be saved: ' +
            providerError.message
        )

        return false
      }
    }

    // A rider account is created by the rider verification form
    // (RiderRegistration / submit_rider_verification), not here. Sign-up
    // only establishes the auth user and the profile role; the rider row,
    // the motorcycle vehicle type and the verification status are all
    // written by submit_rider_verification() so they cannot be set from
    // the browser. Providers who select the Dispatch Riders service are
    // routed into this same verification flow.

    const appUser = buildAppUser(profile, null, {
      userId,
      name,
      email: email || '',
      phone: phone || '',
    })

    saveLocalAppUser(appUser)

    return true
  }

  // Phone sign-up. A brand new account runs through the exact same
  // finishSignup/profile creation path as email sign-up; an account that
  // already exists is simply loaded, so no duplicate profile is created and
  // the existing role is never changed.
  const handlePhoneVerified = async (authUser, { phone, isNewAccount }) => {
    if (!isNewAccount) {
      const { profile, error: profileError } = await loadEwizzyProfile(authUser)

      if (profileError) {
        console.error('Profile loading failed:', profileError)

        alert(
          'You are signed in, but your Ewizzy profile could not be loaded: ' +
            profileError.message
        )

        return
      }

      if (!profile) {
        alert(
          'You are signed in, but no Ewizzy profile was found for this account.'
        )

        return
      }

      saveLocalAppUser(buildAppUser(profile, authUser, { phone }))

      onLogin()
      return
    }

    const name = form.name.trim()

    const ok = await finishSignup(
      authUser.id,
      name,
      null,
      phone,
      form.role,
      form.category,
      { freshAccount: true }
    )

    if (ok) {
      alert('Welcome to Ewizzy!')
      if (form.role === 'provider' && form.category === 'Dispatch Riders') {
        onDispatchRiderSignup?.()
        return
      }
      onLogin()
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <button className="back-link" onClick={onBack}>
          ← Back
        </button>

        <Logo />

        <h2>Create your account</h2>

        <p>
          Join Ewizzy and find trusted services around you.
        </p>

        <div className="auth-method-tabs" role="tablist" aria-label="Sign up method">
          <button
            type="button"
            role="tab"
            aria-selected={authMethod === 'email'}
            className={authMethod === 'email' ? 'active' : ''}
            onClick={() => setAuthMethod('email')}
          >
            Email
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={authMethod === 'phone'}
            className={authMethod === 'phone' ? 'active' : ''}
            onClick={() => setAuthMethod('phone')}
          >
            Phone
          </button>
        </div>

        <label>Full name</label>

        <input
          type="text"
          placeholder="Your full name"
          value={form.name}
          onChange={(event) =>
            updateForm('name', event.target.value)
          }
          autoComplete="name"
        />

        <label>Account type</label>

        <select
          value={form.role}
          onChange={(event) =>
            updateForm('role', event.target.value)
          }
        >
          <option value="customer">Customer</option>
          <option value="provider">Service Provider</option>
        </select>

        {form.role === 'provider' && (
          <>
            <label>Service category</label>

            <select
              value={form.category}
              onChange={(event) =>
                updateForm('category', event.target.value)
              }
            >
              <option value="General">General</option>
              {serviceCategories.map((categoryGroup) => (
                <option key={categoryGroup.id} value={categoryGroup.name}>
                  {categoryGroup.name}
                </option>
              ))}
              {allServices.map((service) => (
                <option key={service.id} value={service.name}>
                  {service.name}
                </option>
              ))}
            </select>
          </>
        )}

        {authMethod === 'phone' ? (
          <PhoneAuth
            mode="signup"
            validateBeforeSend={validatePhoneSignup}
            onVerified={handlePhoneVerified}
          />
        ) : (
          <form onSubmit={handleSignup}>
            <label>Email address</label>

            <input
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(event) =>
                updateForm('email', event.target.value)
              }
              autoComplete="email"
            />

            <label>Phone number (optional)</label>

            <input
              type="tel"
              placeholder="08012345678"
              value={form.phone}
              onChange={(event) =>
                updateForm('phone', event.target.value)
              }
              autoComplete="tel"
            />

            <label>Password</label>

            <div className="password-field">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Create a password"
                value={form.password}
                onChange={(event) =>
                  updateForm('password', event.target.value)
                }
                autoComplete="new-password"
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                    <line x1="1" y1="1" x2="23" y2="23"></line>
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                  </svg>
                )}
              </button>
            </div>

            <button
              className="primary-full"
              type="submit"
              disabled={loading}
            >
              {loading
                ? 'Creating account...'
                : 'Create account'}
            </button>
          </form>
        )}

        <p className="auth-switch">
          Already have an account?

          <button onClick={onLogin}>
            {' '}
            Log in
          </button>
        </p>
      </div>
    </div>
  )
}

function Dashboard({
  user,
  services,
  providers,
  onService,
  onBookings,
  onNotifications,
  onProfile,
  onProvider,
  onProviderDashboard,
  onAdminDashboard,
  onRiderDashboard,
  onRestaurantDashboard,
  onConversations,
  onFavorites,
  onRewards,
  onFood,
  onReviewBooking,
  onLogout,
}) {
  const [search, setSearch] = useState('')
  const [recentBookings, setRecentBookings] = useState([])
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [activityLoading, setActivityLoading] = useState(true)
  const [supportReports, setSupportReports] = useState([])
  const [customerVerification, setCustomerVerification] = useState(null)
  const [dashboardAvatarUrl, setDashboardAvatarUrl] = useState('')
  const [recentReviews, setRecentReviews] = useState([])
  const [favoriteProviders, setFavoriteProviders] = useState([])
  const [customerQuotes, setCustomerQuotes] = useState([])
  const [actingOnQuoteId, setActingOnQuoteId] = useState(null)
  const [savedPlace, setSavedPlace] = useState(null)

  // Loads the customer's own saved location so the dashboard can show it in
  // the same human-readable form used on the profile page.
  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (!user?.user_id) {
        setSavedPlace(null)
        return
      }

      const { data } = await supabase
        .from('profiles')
        .select('location, city, state, country')
        .eq('user_id', user.user_id)
        .maybeSingle()

      if (cancelled) return
      setSavedPlace(data || null)
    }

    run()

    return () => {
      cancelled = true
    }
  }, [user?.user_id])

  const confirmCompletion = async (booking) => {
    if (!booking?.id) return
    const { data, error } = await supabase.rpc(
      'confirm_booking_completion',
      { p_booking_id: booking.id }
    )
    if (error) {
      alert('Could not confirm completion: ' + error.message)
      return
    }
    setRecentBookings((current) =>
      current.map((b) =>
        b.id === booking.id
          ? {
              ...b,
              status: 'Completed',
              completed_at: data?.completed_at || new Date().toISOString(),
              provider_completed_at:
                b.provider_completed_at || booking.provider_completed_at || new Date().toISOString(),
            }
          : b
      )
    )
  }

  const respondToQuote = async (quote, newStatus) => {
    if (!quote?.id) return
    if (String(quote.status || '').toLowerCase() !== 'pending') {
      alert('This quote is no longer pending.')
      return
    }
    setActingOnQuoteId(quote.id)
    const { error } = await supabase
      .from('quotes')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', quote.id)
      .eq('status', 'pending')

    if (error) {
      alert('Could not update quote: ' + error.message)
      setActingOnQuoteId(null)
      return
    }

    setCustomerQuotes((current) =>
      current.map((q) =>
        q.id === quote.id ? { ...q, status: newStatus, updated_at: new Date().toISOString() } : q
      )
    )

    try {
      await supabase.rpc('create_notification', {
        p_user_id: quote.provider_user_id,
        p_type: 'quote',
        p_title: newStatus === 'accepted' ? 'Quote accepted' : 'Quote declined',
        p_message: `Customer ${newStatus === 'accepted' ? 'accepted' : 'declined'} your quote of ₦${Number(quote.amount).toLocaleString()} for booking #${quote.booking_id}.`,
      })
    } catch {
      console.error('Failed to create quote response notification')
    }

    setActingOnQuoteId(null)
  }

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      const avatar = user?.avatar_url
      if (!avatar) {
        setDashboardAvatarUrl('')
        return
      }

      try {
        const url = await getSignedStorageUrl('profile-photos', avatar)
        if (!cancelled) setDashboardAvatarUrl(url)
      } catch {
        if (!cancelled) setDashboardAvatarUrl('')
      }
    }

    run()

    return () => {
      cancelled = true
    }
  }, [user?.avatar_url])

  const loadUnreadNotifications = useCallback(async () => {
    if (!user?.user_id) {
      setUnreadNotifications(0)
      return
    }
    const { count, error } = await supabase
      .from('notifications')
      .select('id', {
        count: 'exact',
        head: true,
      })
      .eq('user_id', user.user_id)
      .eq('is_read', false)
    if (error) {
      console.error('Failed to load unread notifications:', error)
      return
    }
    setUnreadNotifications(count || 0)
  }, [user])

  useEffect(() => {
    const loadActivity = async () => {
      if (!user?.user_id) {
        setRecentBookings([])
        setUnreadNotifications(0)
        setSupportReports([])
        setActivityLoading(false)
        return
      }

      setActivityLoading(true)

      const [bookingsResult, notificationsResult, reportsResult] =
        await Promise.all([
          supabase
            .from('bookings')
            .select('*')
            .eq('customer_user_id', user.user_id)
            .order('created_at', {
              ascending: false,
            })
            .limit(3),
          supabase
            .from('notifications')
            .select('id', {
              count: 'exact',
              head: true,
            })
            .eq('user_id', user.user_id)
            .eq('is_read', false),
          supabase
            .from('support_reports')
            .select('*')
            .eq('reporter_user_id', user.user_id)
            .order('created_at', {
              ascending: false,
            }),
        ])

      if (bookingsResult.error) {
        console.error(
          'Failed to load recent bookings:',
          bookingsResult.error
        )
      } else {
        setRecentBookings(bookingsResult.data || [])
      }

      if (notificationsResult.error) {
        console.error(
          'Failed to load unread notifications:',
          notificationsResult.error
        )
      } else {
        setUnreadNotifications(notificationsResult.count || 0)
      }

      if (reportsResult.error) {
        console.error(
          'Failed to load support reports:',
          reportsResult.error
        )
      } else {
        setSupportReports(reportsResult.data || [])
      }

      const { data: cvData, error: cvError } = await supabase
        .from('customer_verifications')
        .select('*')
        .eq('customer_user_id', user.user_id)
        .order('submitted_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (cvError) {
        console.error('Failed to load customer verification:', cvError)
      } else {
        setCustomerVerification(cvData || null)
      }

      const [reviewsResult, favoritesResult] = await Promise.all([
        supabase
          .from('reviews')
          .select('*')
          .eq('customer_user_id', user.user_id)
          .order('created_at', { ascending: false })
          .limit(5),
        supabase
          .from('favorites')
          .select('provider_user_id')
          .eq('customer_user_id', user.user_id),
      ])

      if (!reviewsResult.error) {
        setRecentReviews(reviewsResult.data || [])
      }

      if (!favoritesResult.error && favoritesResult.data?.length > 0) {
        const providerIds = favoritesResult.data.map((f) => f.provider_user_id)
        const { data: providersData } = await supabase
          .from('providers')
          .select('user_id, business_name, category, rating, verified, location, latitude, longitude')
          .in('user_id', providerIds)
        setFavoriteProviders(providersData || [])
      }

      const { data: customerBookingRows } = await supabase
        .from('bookings')
        .select('id')
        .eq('customer_user_id', user.user_id)
      const customerBookingIds = (customerBookingRows || []).map((b) => b.id)

      if (customerBookingIds.length > 0) {
        const { data: quotesData, error: quotesError } = await supabase
          .from('quotes')
          .select('*')
          .in('booking_id', customerBookingIds)
          .order('created_at', { ascending: false })
        if (!quotesError) {
          setCustomerQuotes(quotesData || [])
        }
      } else {
        setCustomerQuotes([])
      }

      setActivityLoading(false)
    }

    loadActivity()

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadUnreadNotifications()
      }
    }
    const handleFocus = () => {
      loadUnreadNotifications()
    }
    const handlePopstate = () => {
      loadUnreadNotifications()
    }
      document.addEventListener('visibilitychange', handleVisibilityChange)
      window.addEventListener('focus', handleFocus)
      window.addEventListener('popstate', handlePopstate)

      // Realtime subscription so the notification badge updates while the
      // customer dashboard is already mounted.
      const channelName = `dashboard-notifications-${user.user_id}`
      const channel = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${user.user_id}`,
          },
          (payload) => {
            const newNotification = payload.new
            if (!newNotification?.id) return
            if (!newNotification.is_read) {
              setUnreadNotifications((current) => current + 1)
            }
          }
        )
        .subscribe((status) => {
          if (
            status === 'SUBSCRIBED' ||
            status === 'CHANNEL_ERROR' ||
            status === 'TIMED_OUT' ||
            status === 'CLOSED'
          ) {
            console.log('[NaijaFix Realtime] Dashboard notifications subscription:', status)
          }
        })

      return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange)
        window.removeEventListener('focus', handleFocus)
        window.removeEventListener('popstate', handlePopstate)
        supabase.removeChannel(channel)
      }
    }, [user, loadUnreadNotifications])

  const searchText = search.trim().toLowerCase()

  const filteredServices = services.filter((service) => {
    const name = String(
      service.name || ''
    ).toLowerCase()

    const description = String(
      service.description || ''
    ).toLowerCase()

    const category = String(
      service.category || ''
    ).toLowerCase()

    return (
      name.includes(searchText) ||
      description.includes(searchText) ||
      category.includes(searchText)
    )
  })

  const pendingCount = recentBookings.filter(b => String(b.status).toLowerCase() === 'pending').length
  const acceptedCount = recentBookings.filter(b => String(b.status).toLowerCase() === 'accepted').length
  const awaitingConfirmation = recentBookings.filter(
    (b) => b.provider_completed_at
      && String(b.status || '').toLowerCase() !== 'completed'
      && String(b.status || '').toLowerCase() !== 'cancelled'
      && String(b.status || '').toLowerCase() !== 'declined'
  )

  const popularProviders = (providers || [])
    .slice()
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, 6)

  const upcomingBookings = recentBookings.filter(
    (b) => String(b.status || '').toLowerCase() === 'pending' || String(b.status || '').toLowerCase() === 'accepted'
  )

  return (
    <div className="dash-shell-main" style={{ minHeight: '100vh', background: 'var(--nf-bg)' }}>
      <TopBar
        greeting="Ewizzy"
        name={`Welcome back, ${user?.name?.split(' ')[0] || 'there'} 👋`}
        subtitle="What service do you need today?"
        avatarUrl={dashboardAvatarUrl}
        onProfile={onProfile}
        onNotification={onNotifications}
        notificationCount={unreadNotifications}
        actions={
          user?.role === 'admin' ? (
            <button className="dash-btn dash-btn-outline dash-btn-sm" onClick={onAdminDashboard}>⚙️ Admin</button>
          ) : user?.role === 'provider' ? (
            <button className="dash-btn dash-btn-outline dash-btn-sm" onClick={onProviderDashboard}>Provider</button>
          ) : user?.role === 'rider' ? (
            <button className="dash-btn dash-btn-outline dash-btn-sm" onClick={onRiderDashboard}>🏍️ Rider</button>
          ) : user?.role === 'restaurant' ? (
            <button className="dash-btn dash-btn-outline dash-btn-sm" onClick={onRestaurantDashboard}>🏪 Restaurant</button>
          ) : null
        }
      />

      <main className="dash-shell-content" style={{ paddingBottom: 100 }}>
        <DashboardCard>
          <div className="dash-profile-header">
            <div className="dash-profile-avatar">
              {dashboardAvatarUrl ? <img src={dashboardAvatarUrl} alt="Profile" /> : (user?.name?.charAt(0) || 'U').toUpperCase()}
            </div>
            <div className="dash-profile-info">
              <h3>{user?.name || 'Customer'}</h3>
              <p>{user?.email || ''}</p>
              {user?.phone && <p>📞 {user.phone}</p>}
              {formatReadablePlace(savedPlace) && <p>🗺️ {formatReadablePlace(savedPlace)}</p>}
              {formatReadablePlace(savedPlace) && <OsmAttribution />}
              {!formatReadablePlace(savedPlace) && savedPlace?.location && <p>🗺️ {savedPlace.location}</p>}
              {!savedPlace?.location && !formatReadablePlace(savedPlace) && (
                <p style={{ color: 'var(--nf-text-muted)' }}>📍 No location saved yet</p>
              )}
              <p style={{ textTransform: 'capitalize' }}>{user?.role || 'customer'} account</p>
              <StatusBadge status={customerVerification?.status || 'unverified'} />
            </div>
          </div>
          <div className="dash-btn-group">
            <button className="dash-btn dash-btn-outline dash-btn-full" onClick={onProfile}>
              Edit Profile
            </button>
            <button className="dash-btn dash-btn-outline dash-btn-full" onClick={onNotifications}>
              Notifications {unreadNotifications > 0 && `(${unreadNotifications})`}
            </button>
            {onFavorites && (
              <button className="dash-btn dash-btn-outline dash-btn-full" onClick={onFavorites}>
                ❤️ Saved providers
              </button>
            )}
            {onFood && (
              <button className="dash-btn dash-btn-outline dash-btn-full" onClick={onFood}>
                🍽️ Food & Restaurants
              </button>
            )}
            {onRewards && (
              <button className="dash-btn dash-btn-outline dash-btn-full" onClick={onRewards}>
                🎁 Rewards
              </button>
            )}
          </div>
        </DashboardCard>

        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search for a service..."
        />

        <StatGrid>
          <StatCard icon="📅" value={recentBookings.length} label="Total bookings" color="green" />
          <StatCard icon="⏳" value={pendingCount} label="Pending" color="yellow" />
          <StatCard icon="✅" value={acceptedCount} label="Accepted" color="blue" />
          <StatCard icon="📋" value={supportReports.length} label="Reports" color="red" />
        </StatGrid>

        <Suspense fallback={null}>
          <ImageAdCarousel />
        </Suspense>

        <SectionHeader label="SERVICES" title="Find a service" />
        <ServiceGrid
          services={filteredServices.slice(0, 8).map(s => ({ ...s, icon: getServiceIcon(s), image: getServiceImage(s) }))}
          onSelect={onService}
          showImages
        />
        {filteredServices.length === 0 && (
          <EmptyState icon="🔎" title="No service found" description="Try searching for another service." />
        )}

        <Suspense fallback={null}>
          <ImageAdCarousel />
        </Suspense>

        {popularProviders.length > 0 && (
          <>
            <SectionHeader label="POPULAR" title="Popular providers" />
            <div className="provider-list">
              {popularProviders.slice(0, 4).map((provider) => (
                <button
                  className="provider-card"
                  key={provider.id}
                  onClick={() => onProvider?.(provider)}
                >
                  <div className="provider-avatar">
                    {provider.business_name?.charAt(0)?.toUpperCase() || 'P'}
                  </div>
                  <div className="provider-info">
                    <h4>{provider.business_name}</h4>
                    {provider.verified && <span className="verified">✓ Verified provider</span>}
                    <p>⭐ {provider.rating ?? 'New'} rating</p>
                  </div>
                  <span className="arrow">→</span>
                </button>
              ))}
            </div>
          </>
        )}

        {favoriteProviders.length > 0 && (
          <>
            <SectionHeader label="SAVED" title="Saved providers" />
            <div className="provider-list">
              {favoriteProviders.slice(0, 4).map((provider) => (
                <button
                  className="provider-card"
                  key={provider.user_id}
                  onClick={() => onProvider?.(provider)}
                >
                  <div className="provider-avatar">
                    {provider.business_name?.charAt(0)?.toUpperCase() || 'P'}
                  </div>
                  <div className="provider-info">
                    <h4>{provider.business_name}</h4>
                    {provider.verified && <span className="verified">✓ Verified provider</span>}
                    <p>⭐ {provider.rating ?? 'New'} rating</p>
                  </div>
                  <span className="arrow">→</span>
                </button>
              ))}
            </div>
          </>
        )}

        <SectionHeader
          label="YOUR ACTIVITY"
          title="My bookings"
          action={<button className="dash-btn dash-btn-outline dash-btn-sm" onClick={onBookings}>View all →</button>}
        />
        {awaitingConfirmation.length > 0 && (
          <div className="dash-card" style={{ marginBottom: 12, borderColor: 'var(--nf-gold)', background: 'rgba(212,167,44,0.06)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div>
                <strong>✅ Your provider marked {awaitingConfirmation.length === 1 ? 'a service' : 'services'} as completed</strong>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--nf-text-muted)' }}>
                  Confirm when the work has been completed to your satisfaction.
                </p>
              </div>
              <button className="dash-btn dash-btn-primary dash-btn-sm" onClick={onBookings}>
                Confirm completion →
              </button>
            </div>
          </div>
        )}
        {activityLoading ? (
          <LoadingState text="Loading your activity..." />
        ) : recentBookings.length > 0 ? (
          <div>
            {upcomingBookings.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <p style={{ fontSize: 12, color: 'var(--nf-text-muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Upcoming</p>
                {upcomingBookings.map((booking) => (
                  <div key={booking.id} style={{ position: 'relative' }}>
                    {booking.status && String(booking.status).toLowerCase() === 'completed' && booking.reviewed && (
                      <span className="dash-status-badge dash-status-pending" style={{ marginBottom: 4 }}>✅ Reviewed</span>
                    )}
                    <BookingCard booking={booking} showActions={false} onConfirmCompletion={confirmCompletion} onReview={onReviewBooking} />
                  </div>
                ))}
              </div>
            )}
            {recentBookings.filter(b => !upcomingBookings.includes(b)).length > 0 && (
              <div>
                <p style={{ fontSize: 12, color: 'var(--nf-text-muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Past</p>
                {recentBookings.filter(b => !upcomingBookings.includes(b)).map((booking) => (
                  <div key={booking.id} style={{ position: 'relative' }}>
                    {booking.status && String(booking.status).toLowerCase() === 'completed' && booking.reviewed && (
                      <span className="dash-status-badge dash-status-pending" style={{ marginBottom: 4 }}>✅ Reviewed</span>
                    )}
                    {booking.status && String(booking.status).toLowerCase() === 'completed' && !booking.reviewed && (
                      <span className="dash-status-badge dash-status-declined" style={{ marginBottom: 4 }}>⏳ Awaiting review</span>
                    )}
                    <BookingCard booking={booking} showActions={false} onConfirmCompletion={confirmCompletion} onReview={onReviewBooking} />
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <EmptyState
            icon="📅"
            title="No bookings yet"
            description="Your service requests will appear here."
            action={
              <button className="dash-btn dash-btn-primary" onClick={() => onService(services[0] || { id: 'plumbing', name: 'Plumbing', category: 'Plumbing' })}>
                Find a provider
              </button>
            }
          />
        )}

        <SectionHeader label="QUOTES" title="Quotes received" />
        {activityLoading ? (
          <LoadingState text="Loading quotes..." />
        ) : customerQuotes.length === 0 ? (
          <EmptyState icon="💰" title="No quotes yet" description="Quotes sent by providers for your bookings will appear here." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {customerQuotes.map((quote) => {
              const booking = recentBookings.find((b) => b.id === quote.booking_id)
              const provider = providers.find((p) => p.user_id === quote.provider_user_id)
              const providerName = provider?.business_name || booking?.provider_name || 'Provider'
              const isPending = String(quote.status || '').toLowerCase() === 'pending'
              return (
                <div key={quote.id} style={{ border: '1px solid #e2e8e4', borderRadius: 10, padding: 12, background: 'var(--nf-bg)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <strong>{providerName}</strong>
                      <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--nf-text-muted)' }}>
                        {booking?.service_name || 'Service'} • Booking #{quote.booking_id}
                      </p>
                    </div>
                    <StatusBadge status={quote.status} />
                  </div>
                  <p style={{ margin: '8px 0', fontWeight: 800, color: 'var(--nf-navy)', fontSize: 18 }}>
                    ₦{Number(quote.amount).toLocaleString()}
                  </p>
                  {quote.description && <p style={{ margin: '4px 0', fontSize: 13 }}>{quote.description}</p>}
                  <small style={{ color: 'var(--nf-text-muted)', fontSize: 12 }}>
                    Sent {new Date(quote.created_at).toLocaleDateString()}
                  </small>
                  {isPending && (
                    <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                      <button
                        className="dash-btn dash-btn-primary dash-btn-sm"
                        disabled={actingOnQuoteId === quote.id}
                        onClick={() => respondToQuote(quote, 'accepted')}
                      >
                        {actingOnQuoteId === quote.id ? '…' : '✓ Accept'}
                      </button>
                      <button
                        className="dash-btn dash-btn-danger dash-btn-sm"
                        disabled={actingOnQuoteId === quote.id}
                        onClick={() => respondToQuote(quote, 'declined')}
                      >
                        {actingOnQuoteId === quote.id ? '…' : '✗ Decline'}
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <SectionHeader label="REVIEWS" title="My reviews" />
        {activityLoading ? (
          <LoadingState text="Loading reviews..." />
        ) : recentReviews.length === 0 ? (
          <EmptyState icon="⭐" title="No reviews yet" description="Reviews you leave for providers will appear here." />
        ) : (
          <div>
            {recentReviews.map((review) => (
              <div key={review.id} style={{ borderBottom: '1px solid #e2e8e4', padding: '10px 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>⭐ {review.rating}/5</strong>
                  <small style={{ color: 'var(--nf-text-muted)' }}>
                    {new Date(review.created_at).toLocaleDateString()}
                  </small>
                </div>
                {review.comment && <p style={{ margin: '4px 0', fontSize: 14 }}>{review.comment}</p>}
              </div>
            ))}
          </div>
        )}

        <SectionHeader label="SUPPORT" title="Your reports" />
        {activityLoading ? (
          <LoadingState text="Loading reports..." />
        ) : supportReports.length === 0 ? (
          <EmptyState icon="📋" title="No reports yet" description="Submit a support report below." />
        ) : (
          supportReports.map((report) => (
            <ReportCard key={report.id} report={report} reporterName={user?.name} />
          ))
        )}

        <SectionHeader label="SUPPORT" title="Help and support" />
        <DashboardCard>
          <ReportForm user={user} />
        </DashboardCard>

        {onLogout && (
          <DashboardCard>
            <button className="dash-btn dash-btn-danger dash-btn-full" onClick={onLogout}>
              Log out
            </button>
          </DashboardCard>
        )}

        <SectionHeader label="MESSAGES" title="Your conversations" />
        <EmptyState
          icon="💬"
          title="Message providers"
          description="Chat about your bookings and service requests."
          action={
            <button className="dash-btn dash-btn-primary" onClick={onConversations}>
              Open messages
            </button>
          }
        />
      </main>

      <BottomNav
        items={[
          { id: 'home', icon: '🏠', label: 'Home' },
          { id: 'services', icon: '🔍', label: 'Services' },
          { id: 'bookings', icon: '📅', label: 'Bookings' },
          { id: 'notifications', icon: '🔔', label: 'Alerts', badge: unreadNotifications },
          { id: 'profile', icon: '👤', label: 'Profile' },
        ]}
        active="home"
        onChange={(id) => {
          if (id === 'home') window.scrollTo({ top: 0, behavior: 'smooth' })
          else if (id === 'services') onService(services[0] || { id: 'plumbing', name: 'Plumbing', category: 'Plumbing' })
          else if (id === 'bookings') onBookings()
          else if (id === 'notifications') onNotifications()
          else if (id === 'profile') onProfile()
        }}
      />
    </div>
  )
}

function Services({
  service,
  providers,
  loading,
  onBack,
  onProvider,
  customerLocation,
}) {
  const [search, setSearch] = useState('')
  const [showMap, setShowMap] = useState(false)
  const [verifiedOnly, setVerifiedOnly] = useState(false)
  const [emergencyOnly, setEmergencyOnly] = useState(false)
  const [minRating, setMinRating] = useState(0)
  const [sortBy, setSortBy] = useState('default')
  const serviceCategory = normalizeCategory(
    normalizeCategory(service?.category) ===
      'home services'
      ? service?.name || service?.category || ''
      : service?.category || service?.name || ''
  )

  const searchText = search.trim().toLowerCase()
  let matchingProviders = providers.filter((provider) => {
    const providerCategory = normalizeCategory(
      provider.category
    )
    const providerText = [
      provider.business_name,
      provider.category,
      provider.location,
    ]
      .map((value) => String(value || '').toLowerCase())
      .join(' ')

    const matchesCategory =
      providerCategory === serviceCategory ||
      providerCategory.includes(serviceCategory) ||
      serviceCategory.includes(providerCategory)

    // A provider's real offering lives in provider_services (multi-service),
    // while providers.category is only a coarse fallback. Match the searched
    // service against the provider's actual service tokens too, so a
    // multi-service provider is discoverable even when their category is a
    // generic value such as "General".
    const matchesServiceToken =
      !serviceCategory ||
      Array.from(provider.serviceTokens || []).some((token) =>
        token === serviceCategory ||
        token.includes(serviceCategory) ||
        serviceCategory.includes(token)
      )

    const matchesSearch = !searchText || providerText.includes(searchText)
    const matchesVerified = !verifiedOnly || provider.verified
    const matchesEmergency = !emergencyOnly || provider.emergency_available
    const matchesRating =
      !minRating ||
      (typeof provider.rating === 'number' && provider.rating >= minRating)

    return (
      (matchesCategory || matchesServiceToken) &&
      matchesSearch &&
      matchesVerified &&
      matchesEmergency &&
      matchesRating
    )
  })

  if (sortBy === 'rating-desc') {
    matchingProviders = matchingProviders.slice().sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
  } else if (sortBy === 'name-asc') {
    matchingProviders = matchingProviders.slice().sort((a, b) =>
      String(a.business_name || '').localeCompare(String(b.business_name || '')),
    )
  } else if (sortBy === 'emergency-first') {
    matchingProviders = matchingProviders.slice().sort((a, b) =>
      (b.emergency_available ? 1 : 0) - (a.emergency_available ? 1 : 0),
    )
  }

  return (
    <div className="inner-page">
      <header className="inner-header">
        <button
          className="back-link"
          onClick={onBack}
        >
          ← Back
        </button>

        <Logo />
      </header>

      <main className="inner-content">
        <span className="section-label">
          SERVICE
        </span>

        <h2>
          {getServiceIcon(service)} {service?.name}
        </h2>

        <p>
          {service?.description ||
            'Find trusted providers for this service.'}
        </p>

        <section className="dashboard-search provider-search">
          <span>🔍</span>
          <input
            type="search"
            placeholder="Search providers or locations..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />
        </section>

        <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`dash-btn ${showMap ? 'dash-btn-outline' : 'dash-btn-primary'} dash-btn-sm`}
            onClick={() => setShowMap(false)}
          >
            📋 List
          </button>
          <button
            type="button"
            className={`dash-btn ${showMap ? 'dash-btn-primary' : 'dash-btn-outline'} dash-btn-sm`}
            onClick={() => setShowMap(true)}
          >
            🗺️ Map
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
            />
            ✓ Verified only
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={emergencyOnly}
              onChange={(e) => setEmergencyOnly(e.target.checked)}
            />
            🚨 Emergency
          </label>
          <select
            className="dash-form-input"
            style={{ width: 'auto', padding: '6px 10px', fontSize: 13 }}
            value={minRating}
            onChange={(e) => setMinRating(Number(e.target.value))}
          >
            <option value="0">Any rating</option>
            <option value="3">3+ stars</option>
            <option value="4">4+ stars</option>
            <option value="4.5">4.5+ stars</option>
          </select>
          <select
            className="dash-form-input"
            style={{ width: 'auto', padding: '6px 10px', fontSize: 13 }}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="default">Sort: Default</option>
            <option value="rating-desc">Sort: Top rated</option>
            <option value="name-asc">Sort: Name A-Z</option>
            <option value="emergency-first">Sort: Emergency first</option>
          </select>
        </div>

        {showMap && (
          <MapView providers={matchingProviders} onProviderSelect={onProvider} savedCustomerLocation={customerLocation} />
        )}

        {loading ? (
          <div className="empty-box large-empty">
            <span>⏳</span>

            <h4>Loading providers...</h4>

            <p>Please wait.</p>
          </div>
        ) : matchingProviders.length > 0 ? (
          <div className="provider-list">
            {matchingProviders.map((provider) => (
              <button
                className="provider-card"
                key={provider.id}
                onClick={() =>
                  onProvider(provider)
                }
              >
                <div className="provider-avatar">
                  {provider.business_name
                    ?.charAt(0)
                    ?.toUpperCase() || 'P'}
                </div>

                <div className="provider-info">
                  <h4>
                    {provider.business_name}
                  </h4>

                  {provider.verified && (
                    <span className="verified">
                      ✓ Verified provider
                    </span>
                  )}

                  {provider.emergency_available && (
                    <span className="verified" style={{ color: '#b52b2b' }}>
                      🚨 Emergency available
                    </span>
                  )}

                  <p>
                    📍{' '}
                    {provider.location ||
                      'Location not provided'}
                  </p>
                  {customerLocation?.latitude != null && customerLocation?.longitude != null && provider.latitude != null && provider.longitude != null && (
                    <p style={{ fontSize: 12, color: 'var(--nf-success)', margin: 0 }}>
                      📏 {formatDistanceKm(haversineDistanceKm(customerLocation.latitude, customerLocation.longitude, provider.latitude, provider.longitude))}
                    </p>
                  )}

                  <p>
                    ⭐ {provider.rating ?? 'New'} rating
                  </p>

                  {provider.phone && (
                    <p>
                      📞 {provider.phone}
                    </p>
                  )}
                </div>

                <span className="arrow">→</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="empty-box">
            <span>🛠️</span>

            <h4>No providers found</h4>

            <p>
              There are currently no providers listed
              in this category.
            </p>
          </div>
        )}

        <div style={{ marginTop: 20 }}>
          <Suspense fallback={null}>
          <ImageAdCarousel />
        </Suspense>
        </div>
      </main>
    </div>
  )
}

function ProviderDetails({
  provider,
  service,
  user,
  onBack,
  onRequest,
  onChat,
  onShare,
  reviewBookingId,
  customerLocation,
}) {
  const [samples, setSamples] = useState([])
  const [loadingSamples, setLoadingSamples] = useState(true)
  const [portfolio, setPortfolio] = useState([])
  const [loadingPortfolio, setLoadingPortfolio] = useState(true)
  const [lightboxUrl, setLightboxUrl] = useState('')
  const [lightboxAlt, setLightboxAlt] = useState('')
  const [reviews, setReviews] = useState([])
  const [loadingReviews, setLoadingReviews] = useState(true)
  const [isFavorite, setIsFavorite] = useState(false)
  const [favoriteLoading, setFavoriteLoading] = useState(false)
  const [packages, setPackages] = useState([])
  const [availability, setAvailability] = useState([])
  const [detailServices, setDetailServices] = useState([])
  const [coverImageUrl, setCoverImageUrl] = useState('')
  const [logoImageUrl, setLogoImageUrl] = useState('')
  const [reputation, setReputation] = useState(null)

  useEffect(() => {
    const loadSamples = async () => {
      if (!provider?.user_id) {
        setLoadingSamples(false)
        return
      }

      const { data, error } = await supabase
        .from('provider_work_samples')
        .select('*')
        .eq('provider_user_id', provider.user_id)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Failed to load work samples:', error)
        setSamples([])
      } else {
        const signed = []
        for (const sample of (data || [])) {
          try {
            const signedUrl = await getSignedStorageUrl('provider-work-samples', sample.image_url)
            signed.push({ ...sample, signedUrl })
          } catch (error) {
            console.error('Failed to load work sample:', error)
            signed.push({ ...sample, signedUrl: '' })
          }
        }
        setSamples(signed)
      }

      setLoadingSamples(false)
    }

    const loadPortfolio = async () => {
      if (!provider?.user_id) {
        setLoadingPortfolio(false)
        return
      }

      const { data, error } = await supabase
        .from('provider_portfolio_items')
        .select('*')
        .eq('provider_user_id', provider.user_id)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Failed to load portfolio:', error)
        setPortfolio([])
      } else {
        const signed = []
        for (const item of (data || [])) {
          try {
            const mainSigned = item.image_url ? await getSignedStorageUrl('provider-portfolio', item.image_url) : ''
            const beforeSigned = item.before_image_url ? await getSignedStorageUrl('provider-portfolio', item.before_image_url) : ''
            const afterSigned = item.after_image_url ? await getSignedStorageUrl('provider-portfolio', item.after_image_url) : ''
            signed.push({ ...item, signedUrl: mainSigned, beforeSignedUrl: beforeSigned, afterSignedUrl: afterSigned })
          } catch (error) {
            console.error('Failed to load portfolio item:', error)
            signed.push({ ...item, signedUrl: '', beforeSignedUrl: '', afterSignedUrl: '' })
          }
        }
        setPortfolio(signed)
      }

      setLoadingPortfolio(false)
    }

    const loadReviews = async () => {
      if (!provider?.user_id) {
        setLoadingReviews(false)
        return
      }

      const { data, error } = await supabase
        .from('reviews')
        .select('*')
        .eq('provider_user_id', provider.user_id)
        .order('created_at', { ascending: false })
        .limit(10)

      if (error) {
        console.error('Failed to load reviews:', error)
        setReviews([])
      } else {
        setReviews(data || [])
      }
      setLoadingReviews(false)
    }

    const loadFavorite = async () => {
      if (!provider?.user_id || !user?.user_id) {
        setIsFavorite(false)
        return
      }
      const { data } = await supabase
        .from('favorites')
        .select('id')
        .eq('customer_user_id', user.user_id)
        .eq('provider_user_id', provider.user_id)
        .maybeSingle()
      setIsFavorite(!!data)
    }

    const loadPackages = async () => {
      if (!provider?.user_id) {
        return
      }
      const { data, error } = await supabase
        .from('service_packages')
        .select('*')
        .eq('provider_user_id', provider.user_id)
        .order('price', { ascending: true })

      if (error) {
        console.error('Failed to load packages:', error)
        setPackages([])
      } else {
        setPackages(data || [])
      }
    }

    const loadAvailability = async () => {
      if (!provider?.user_id) {
        setAvailability([])
        return
      }
      const { data, error } = await supabase
        .from('provider_availability')
        .select('*')
        .eq('provider_user_id', provider.user_id)

      if (error) {
        console.error('Failed to load availability:', error)
        setAvailability([])
      } else {
        setAvailability(data || [])
      }
    }

    const loadDetailServices = async () => {
      const { data, error } = await supabase
        .from('services')
        .select('id, name')
        .eq('active', true)
        .not('slug', 'is', null)
        .order('sort_order', { ascending: true })

      if (!error) {
        setDetailServices(data || [])
      }
    }

    const loadProviderImages = async () => {
      if (!provider?.cover_image_url && !provider?.logo_url) return
      try {
        if (provider.cover_image_url) {
          setCoverImageUrl(await getSignedStorageUrl('provider-media', provider.cover_image_url))
        }
        if (provider.logo_url) {
          setLogoImageUrl(await getSignedStorageUrl('provider-media', provider.logo_url))
        }
      } catch (error) {
        console.error('Failed to load provider images:', error)
      }
    }

    loadProviderImages()
    loadSamples()
    loadPortfolio()
    loadReviews()
    loadFavorite()
    loadPackages()
    loadAvailability()
    loadDetailServices()

    const loadReputation = async () => {
      if (!provider?.user_id) {
        return
      }
      try {
        const { data, error } = await supabase.rpc('get_provider_reputation', {
          p_provider_user_id: provider.user_id,
        })
        if (error) {
          console.error('Failed to load provider reputation:', error)
        } else {
          setReputation(data || null)
        }
      } catch (error) {
        console.error('Failed to load provider reputation:', error)
      }
    }

    loadReputation()
  }, [provider, user])

  // Close the lightbox with the Escape key on desktop.
  useEffect(() => {
    if (!lightboxUrl) return
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setLightboxUrl('')
        setLightboxAlt('')
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [lightboxUrl])

  const toggleFavorite = async () => {
    if (!provider?.user_id || !user?.user_id) {
      alert('Please log in to save providers.')
      return
    }
    setFavoriteLoading(true)
    try {
      if (isFavorite) {
        const { error } = await supabase
          .from('favorites')
          .delete()
          .eq('customer_user_id', user.user_id)
          .eq('provider_user_id', provider.user_id)
        if (error) throw error
        setIsFavorite(false)
      } else {
        const { error } = await supabase
          .from('favorites')
          .insert({
            customer_user_id: user.user_id,
            provider_user_id: provider.user_id,
          })
        if (error) throw error
        setIsFavorite(true)
      }
    } catch (error) {
      alert('Could not update favorites: ' + error.message)
    }
    setFavoriteLoading(false)
  }

  const averageRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / reviews.length).toFixed(1)
    : null

  if (!provider) {
    return null
  }

  return (
    <div className="inner-page">
      <header className="inner-header">
        <button
          className="back-link"
          onClick={onBack}
        >
          ← Back
        </button>

        <Logo />
      </header>

      <main className="provider-details">
        {coverImageUrl && (
          <div className="provider-cover-image">
            <img src={coverImageUrl} alt="" />
          </div>
        )}

        <div className="large-avatar">
          {logoImageUrl ? (
            <img src={logoImageUrl} alt={provider.business_name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} onError={(e) => { e.currentTarget.style.display = 'none' }} />
          ) : (
            provider.business_name?.charAt(0)?.toUpperCase() || 'P'
          )}
        </div>

        <h2>{provider.business_name}</h2>

        {provider.verified && (
          <span className="verified-badge">
            ✓ Verified provider
          </span>
        )}

        {averageRating && (
          <span className="verified-badge" style={{ background: '#fef3c7', color: '#92400e' }}>
            ⭐ {averageRating} ({reviews.length} review{reviews.length !== 1 ? 's' : ''})
          </span>
        )}

        {provider.emergency_available && (
          <span className="verified-badge" style={{ background: '#fee2e2', color: '#991b1b' }}>
            🚨 Emergency available
          </span>
        )}

        {(() => {
          const availableDays = availability.filter((a) => a.is_available).length
          if (availableDays > 0) {
            return (
              <span className="verified-badge" style={{ background: '#dcfce7', color: '#166534' }}>
                🟢 Available {availableDays} day{availableDays !== 1 ? 's' : ''}/week
              </span>
            )
          }
          return null
        })()}

        {averageRating && Number(averageRating) >= 4.5 && reviews.length >= 3 && (
          <span className="verified-badge" style={{ background: '#fef3c7', color: '#92400e' }}>
            🏆 Top rated
          </span>
        )}

        {reviews.length >= 10 && (
          <span className="verified-badge" style={{ background: '#e0f2fe', color: '#075985' }}>
            🧰 Experienced provider
          </span>
        )}

        <p className="provider-location">
          📍{' '}
          {provider.location ||
            'Location not provided'}
        </p>
        {provider.latitude != null && provider.longitude != null && (
          <p style={{ fontSize: 12, color: 'var(--nf-success)', margin: '4px 0 0' }}>
            ✓ Location available
          </p>
        )}
        {customerLocation?.latitude != null && customerLocation?.longitude != null && provider.latitude != null && provider.longitude != null && (
          <p style={{ fontSize: 12, color: 'var(--nf-success)', margin: '4px 0 0' }}>
            📏 {formatDistanceKm(haversineDistanceKm(customerLocation.latitude, customerLocation.longitude, provider.latitude, provider.longitude))}
          </p>
        )}

        {provider.phone && (
          <p className="provider-location">
            📞 {provider.phone}
          </p>
        )}

        <div className="stats-row">
          <div>
            <strong>
              ⭐ {provider.rating ?? averageRating ?? 'New'}
            </strong>

            <span>Rating</span>
          </div>

          <div>
            <strong>
              {provider.verified ? '✓' : '—'}
            </strong>

            <span>Verified</span>
          </div>

          <div>
            <strong>
              {service?.name || 'Service'}
            </strong>

            <span>Category</span>
          </div>
        </div>

        {reputation && (
          <section className="details-card">
            <h3>Platform activity</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
              <div style={{ background: 'var(--nf-bg)', padding: 10, borderRadius: 8 }}>
                <div style={{ fontWeight: 800, color: 'var(--nf-navy)' }}>{reputation.completed_bookings}</div>
                <div style={{ fontSize: 11, color: 'var(--nf-text-muted)' }}>Completed jobs</div>
              </div>
              <div style={{ background: 'var(--nf-bg)', padding: 10, borderRadius: 8 }}>
                <div style={{ fontWeight: 800, color: 'var(--nf-navy)' }}>{reputation.total_bookings}</div>
                <div style={{ fontSize: 11, color: 'var(--nf-text-muted)' }}>Total requests</div>
              </div>
              <div style={{ background: 'var(--nf-bg)', padding: 10, borderRadius: 8 }}>
                <div style={{ fontWeight: 800, color: 'var(--nf-navy)' }}>{reputation.review_count}</div>
                <div style={{ fontSize: 11, color: 'var(--nf-text-muted)' }}>Reviews</div>
              </div>
              <div style={{ background: 'var(--nf-bg)', padding: 10, borderRadius: 8 }}>
                <div style={{ fontWeight: 800, color: 'var(--nf-navy)' }}>{reputation.favorite_count}</div>
                <div style={{ fontSize: 11, color: 'var(--nf-text-muted)' }}>Saved by customers</div>
              </div>
            </div>
            {reputation.total_bookings > 0 && (
              <p style={{ marginTop: 10, fontSize: 12, color: 'var(--nf-text-muted)' }}>
                Completion rate: {Math.round((reputation.completed_bookings / reputation.total_bookings) * 100)}% from {reputation.total_bookings} recorded requests.
              </p>
            )}
          </section>
        )}

        <section className="details-card">
          <h3>About this provider</h3>

          <p>
            {provider.description ||
              'This provider has not added a description yet.'}
          </p>

          <p>
            Service:{' '}
            {service?.name ||
              provider.category ||
              'Local service'}
          </p>
        </section>

        {packages.length > 0 && (
          <section className="details-card">
            <h3>Service packages</h3>
            <div className="sample-grid">
              {packages.map((pkg) => (
                <div key={pkg.id} style={{ background: 'var(--nf-bg)', padding: 12, borderRadius: 10 }}>
                  <strong>{pkg.name}</strong>
                  <p style={{ margin: '4px 0', fontSize: 13 }}>{pkg.description}</p>
                  <p style={{ fontWeight: 800, color: 'var(--nf-navy)' }}>₦{Number(pkg.price).toLocaleString()}</p>
                  {pkg.estimated_duration && <p style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>Duration: {pkg.estimated_duration}</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="details-card">
          <h3>Work samples</h3>

          {loadingSamples ? (
            <div className="empty-box">
              <span>⏳</span>
              <h4>Loading samples...</h4>
            </div>
          ) : samples.length === 0 ? (
            <div className="empty-box">
              <span>🛠️</span>
              <h4>No work samples yet</h4>
            </div>
          ) : (
            <div className="sample-grid">
              {samples.map((sample) => (
                <div key={sample.id}>
                  {sample.signedUrl ? (
                    <img src={sample.signedUrl} alt={sample.caption || 'Work sample'} loading="lazy" style={{ cursor: 'pointer', width: '100%', height: 120, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--nf-border)' }} onClick={() => { setLightboxUrl(sample.signedUrl); setLightboxAlt(sample.caption || 'Work sample') }} />
                  ) : (
                    <div style={{ height: 120, background: 'var(--nf-bg)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--nf-text-muted)', fontSize: 12 }}>No image</div>
                  )}
                  {sample.caption && <p style={{ fontSize: 12, color: 'var(--nf-text-muted)', margin: '4px 0 0' }}>{sample.caption}</p>}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="details-card">
          <h3>Portfolio</h3>

          {loadingPortfolio ? (
            <div className="empty-box">
              <span>⏳</span>
              <h4>Loading portfolio...</h4>
            </div>
          ) : portfolio.length === 0 ? (
            <div className="empty-box">
              <span>🛠️</span>
              <h4>No portfolio items added yet.</h4>
            </div>
          ) : (
            <div className="sample-grid">
              {portfolio.map((item) => (
                <div key={item.id}>
                  {item.signedUrl ? (
                    <img src={item.signedUrl} alt={item.title} loading="lazy" />
                  ) : (
                    <div style={{ height: 120, background: 'var(--nf-bg)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--nf-text-muted)', fontSize: 12 }}>No image</div>
                  )}
                  <p style={{ fontWeight: 700, fontSize: 13, margin: '6px 0 2px' }}>{item.title}</p>
                  {item.service_id && (
                    <p style={{ fontSize: 11, color: 'var(--nf-text-muted)', margin: 0 }}>
                      {(detailServices || []).find((s) => s.id === item.service_id)?.name || 'Service'}
                    </p>
                  )}
                  {item.description && <p style={{ fontSize: 12, color: 'var(--nf-text-muted)', margin: '4px 0 0' }}>{item.description}</p>}
                  {(item.beforeSignedUrl || item.afterSignedUrl) && (
                    <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                      {item.beforeSignedUrl && (
                        <img src={item.beforeSignedUrl} alt="Before" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--nf-border)', cursor: 'pointer' }} onClick={() => { setLightboxUrl(item.beforeSignedUrl); setLightboxAlt('Before') }} />
                      )}
                      {item.afterSignedUrl && (
                        <img src={item.afterSignedUrl} alt="After" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--nf-border)', cursor: 'pointer' }} onClick={() => { setLightboxUrl(item.afterSignedUrl); setLightboxAlt('After') }} />
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {lightboxUrl && (
          <div onClick={() => { setLightboxUrl(''); setLightboxAlt('') }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: 20 }}>
            <div style={{ position: 'relative', maxWidth: '90vw', maxHeight: '85vh' }} onClick={(e) => e.stopPropagation()}>
              <img src={lightboxUrl} alt={lightboxAlt} style={{ maxWidth: '90vw', maxHeight: '85vh', objectFit: 'contain', borderRadius: 10 }} />
              {lightboxAlt && <p style={{ color: '#fff', textAlign: 'center', marginTop: 10 }}>{lightboxAlt}</p>}
              <button onClick={() => { setLightboxUrl(''); setLightboxAlt('') }} style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(0,0,0,0.6)', color: '#fff', border: 'none', borderRadius: '50%', width: 36, height: 36, cursor: 'pointer', fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
            </div>
          </div>
        )}

        <section className="details-card">
          <h3>Reviews</h3>
          {loadingReviews ? (
            <div className="empty-box">
              <span>⏳</span>
              <h4>Loading reviews...</h4>
            </div>
          ) : reviews.length === 0 ? (
            <div className="empty-box">
              <span>⭐</span>
              <h4>No reviews yet</h4>
            </div>
          ) : (
            <div>
              {reviews.map((review) => (
                <div key={review.id} style={{ borderBottom: '1px solid #e2e8e4', padding: '10px 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>⭐ {review.rating}/5</strong>
                    <small style={{ color: 'var(--nf-text-muted)' }}>
                      {new Date(review.created_at).toLocaleDateString()}
                    </small>
                  </div>
                  {review.comment && <p style={{ margin: '4px 0', fontSize: 14 }}>{review.comment}</p>}
                  {review.provider_response && (
                    <div style={{ background: 'var(--nf-navy-light)', padding: 8, borderRadius: 6, marginTop: 6 }}>
                      <strong style={{ fontSize: 12 }}>Provider response</strong>
                      <p style={{ margin: 0, fontSize: 13 }}>{review.provider_response}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <Suspense fallback={null}>
          <ImageAdCarousel />
        </Suspense>

        <section className="details-card">
          <h3>Leave a review</h3>
          {user && user.role === 'customer' ? (
            <ReviewForm providerUserId={provider.user_id} bookingId={reviewBookingId} user={user} onReviewSubmitted={() => {
              const loadReviews = async () => {
                const { data } = await supabase.from('reviews').select('*').eq('provider_user_id', provider.user_id).order('created_at', { ascending: false }).limit(10)
                setReviews(data || [])
              }
              loadReviews()
            }} />
          ) : (
            <p style={{ fontSize: 13, color: 'var(--nf-text-muted)' }}>Log in as a customer to leave a review.</p>
          )}
        </section>

        <button
          className="primary-full"
          onClick={onRequest}
        >
          Request this service
        </button>

        <button
          className="dash-btn dash-btn-outline dash-btn-full"
          onClick={toggleFavorite}
            disabled={favoriteLoading || !user}
            style={{ marginTop: 10 }}
          >
            {favoriteLoading ? 'Saving...' : isFavorite ? '❤️ Saved' : '🤍 Save provider'}
          </button>

        {onChat && (
          <button
            className="secondary-button"
            onClick={() => onChat(provider)}
            style={{ marginTop: 10 }}
          >
            Message provider
          </button>
        )}

        {onShare && (
          <button
            className="dash-btn dash-btn-outline dash-btn-full"
            onClick={onShare}
            style={{ marginTop: 10 }}
          >
            🔗 Share provider
          </button>
        )}
      </main>
    </div>
  )
}

function RequestService({
  provider,
  service,
  serviceSlugToIdMap,
  serviceNameToIdMap,
  user,
  onBack,
  onComplete,
}) {
  const [description, setDescription] =
    useState('')

  const [location, setLocation] =
    useState('')

  const [date, setDate] = useState('')

  const [preferredTime, setPreferredTime] = useState('')

  const [loading, setLoading] =
    useState(false)

  const [bookingPhotos, setBookingPhotos] = useState([])
  const [selectedPackage, setSelectedPackage] = useState(null)
  const [packages, setPackages] = useState([])
  const [isEmergency, setIsEmergency] = useState(false)

  useEffect(() => {
    const loadPackages = async () => {
      if (!provider?.user_id) {
        return
      }
      const { data } = await supabase
        .from('service_packages')
        .select('*')
        .eq('provider_user_id', provider.user_id)
        .order('price', { ascending: true })
      setPackages(data || [])
    }
    loadPackages()
  }, [provider])

  const addBookingPhoto = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      alert('Image must be smaller than 5MB.')
      return
    }
    const objectUrl = URL.createObjectURL(file)
    setBookingPhotos((current) => [...current, { id: Date.now() + Math.random(), file, preview: objectUrl }])
    event.target.value = ''
  }

  const removeBookingPhoto = (id) => {
    setBookingPhotos((current) => {
      const item = current.find((p) => p.id === id)
      if (item) URL.revokeObjectURL(item.preview)
      return current.filter((p) => p.id !== id)
    })
  }

  const resolveServiceId = (svc, slugToId, nameToId) => {
    if (!svc) return null

    if (Number.isInteger(svc.service_id)) return svc.service_id

    if (Number.isInteger(svc.id)) return svc.id

    if (svc.slug && typeof svc.slug === 'string' && slugToId[svc.slug]) {
      return slugToId[svc.slug]
    }

    if (typeof svc.id === 'string' && slugToId[svc.id]) {
      return slugToId[svc.id]
    }

    if (svc.name && typeof svc.name === 'string' && nameToId[svc.name]) {
      return nameToId[svc.name]
    }

    return null
  }

  const uploadBookingPhotos = async (bookingId) => {
    for (const photo of bookingPhotos) {
      try {
        const path = await uploadPrivateFile('booking-photos', user?.user_id || 'anon', photo.file)
        await supabase.from('booking_photos').insert({
          booking_id: bookingId,
          uploader_user_id: user?.user_id,
          file_path: path,
        })
      } catch (error) {
        console.error('Failed to upload booking photo:', error)
      }
    }
  }

  const submitRequest = async (event) => {
    event.preventDefault()

    if (
      !description.trim() ||
      !location.trim() ||
      !date
    ) {
      alert(
        'Please fill in all the service request fields.'
      )
      return
    }

    if (!user?.name) {
      alert(
        'Please log in again before requesting a service.'
      )
      return
    }

    setLoading(true)

    try {
      const {
        data: { user: authenticatedUser },
        error: authError,
      } = await supabase.auth.getUser()

      if (authError || !authenticatedUser?.id) {
        console.error(
          'Failed to load authenticated user for booking:',
          authError || 'No authenticated user found'
        )
        alert(
          'Please log in again before requesting a service.'
        )
        setLoading(false)
        return
      }

      const resolvedServiceId = resolveServiceId(
        service,
        serviceSlugToIdMap,
        serviceNameToIdMap
      )

      const serviceNameForDisplay =
        service?.name || provider?.category || 'Service'

      const isUnresolvableCatalogService =
        service && service.name && resolvedServiceId === null

      if (isUnresolvableCatalogService) {
        console.error('Service ID resolution failed:', {
          serviceName: service.name,
          serviceId: service.id,
          serviceSlug: service.slug,
          service_id: service.service_id,
        })
        alert(
          `Unable to resolve service ID for "${service.name}". ` +
          'Please try selecting a different service or contact support.'
        )
        setLoading(false)
        return
      }

      const { data, error } =
        await supabase
          .from('bookings')
          .insert({
            customer_name: user.name,
            customer_user_id: authenticatedUser.id,
            provider_name:
              provider?.business_name || null,
            service_name: serviceNameForDisplay,
            service_id: resolvedServiceId,
            booking_date: date,
            preferred_time: preferredTime || null,
            status: 'Pending',
            notes: description.trim(),
            total_price: selectedPackage ? selectedPackage.price : null,
            package_id: selectedPackage ? selectedPackage.id : null,
            service_location:
              location.trim(),
            provider_user_id: provider?.user_id || null,
            emergency: isEmergency,
          })
          .select('*')

      if (error) {
        console.error(
          'Booking submission failed:',
          error
        )

        alert(
          'Could not submit service request: ' +
            error.message
        )

        setLoading(false)
        return
      }

      if (data?.[0]?.id) {
        await uploadBookingPhotos(data[0].id)

        if (provider?.user_id) {
          const { error: notificationError } =
            await supabase.rpc('create_booking_notification', {
              p_booking_id: data[0].id,
              p_event: 'new_booking',
            })

          if (notificationError) {
            console.error(
              'Failed to create provider notification:',
              notificationError
            )
          }
        }
      }

      alert(
        'Service request submitted successfully!'
      )

      setLoading(false)
      onComplete()
    } catch (error) {
      console.error(
        'Unexpected booking error:',
        error
      )

      alert(
        'Something went wrong: ' +
          (error?.message || 'Unknown error')
      )

      setLoading(false)
    }
  }

  return (
    <div className="inner-page">
      <header className="inner-header">
        <button
          className="back-link"
          onClick={onBack}
        >
          ← Back
        </button>

        <Logo />
      </header>

      <main className="form-page">
        <span className="section-label">
          REQUEST SERVICE
        </span>

        <h2>
          Request{' '}
          {provider?.business_name ||
            'this provider'}
        </h2>

        <p>
          Tell the provider what you need.
        </p>

        <form
          className="request-form"
          onSubmit={submitRequest}
        >
          <label>What do you need?</label>

          <textarea
            placeholder="Describe the problem or service you need..."
            value={description}
            onChange={(event) =>
              setDescription(
                event.target.value
              )
            }
          />

          <label>Service location</label>

          <input
            type="text"
            placeholder="e.g. Ikeja, Lagos"
            value={location}
            onChange={(event) =>
              setLocation(
                event.target.value
              )
            }
          />

          <label>Preferred date</label>

          <input
            type="date"
            value={date}
            onChange={(event) =>
              setDate(event.target.value)
            }
          />

          <label>Preferred time (optional)</label>

          <select
            value={preferredTime}
            onChange={(event) =>
              setPreferredTime(event.target.value)
            }
          >
            <option value="">Select a time</option>
            <option value="09:00">9:00 AM</option>
            <option value="12:00">12:00 PM</option>
            <option value="15:00">3:00 PM</option>
            <option value="18:00">6:00 PM</option>
          </select>

          {packages.length > 0 && (
            <>
              <label>Service package (optional)</label>
              <select
                value={selectedPackage?.id || ''}
                onChange={(event) => {
                  const pkg = packages.find((p) => String(p.id) === event.target.value)
                  setSelectedPackage(pkg || null)
                }}
              >
                <option value="">Select a package</option>
                {packages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name} — ₦{Number(pkg.price).toLocaleString()}
                  </option>
                ))}
              </select>
            </>
          )}

          <label>Attach photos (optional)</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            {bookingPhotos.map((photo) => (
              <div key={photo.id} style={{ position: 'relative', width: 80, height: 80, borderRadius: 8, overflow: 'hidden', border: '1px solid #e2e8e4' }}>
                <img src={photo.preview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                <button
                  type="button"
                  onClick={() => removeBookingPhoto(photo.id)}
                  style={{ position: 'absolute', top: 2, right: 2, background: 'rgba(0,0,0,0.6)', color: 'white', border: 0, borderRadius: '50%', width: 20, height: 20, fontSize: 12, cursor: 'pointer' }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <label className="dash-btn dash-btn-outline dash-btn-full" style={{ marginBottom: 10 }}>
            Add photo
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={loading} onChange={addBookingPhoto} />
          </label>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 0', fontSize: 14, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={isEmergency}
              onChange={(e) => setIsEmergency(e.target.checked)}
            />
            🚨 Mark as emergency request
          </label>

          <button
            className="primary-full"
            type="submit"
            disabled={loading}
          >
            {loading
              ? 'Submitting...'
              : 'Submit service request'}
          </button>
        </form>
      </main>
    </div>
  )
}

function Bookings({ user, onBack, onChat, onRebook, dbProviders, onReviewBooking }) {
  const [bookings, setBookings] =
    useState([])

  const [payments, setPayments] =
    useState([])

  const [payouts, setPayouts] =
    useState([])

  const [paymentView, setPaymentView] =
    useState('bookings')

  const [paymentLoading, setPaymentLoading] =
    useState(false)

  const [payoutBusy, setPayoutBusy] =
    useState(null)

  const [loading, setLoading] =
    useState(true)

  const refreshPayments = useCallback(async () => {
    if (!user?.user_id) {
      setPayments([])
      setPayouts([])
      return
    }

    setPaymentLoading(true)

    const { data: paymentData, error: paymentError } = await supabase
      .from('payments')
      .select('*')
      .eq('customer_user_id', user.user_id)
      .order('created_at', {
        ascending: false,
      })

    if (paymentError) {
      console.error('Failed to load payments:', paymentError)
      setPayments([])
      setPayouts([])
      setPaymentLoading(false)
      return
    }

    setPayments(paymentData || [])

    const paymentIds = (paymentData || []).map((payment) => payment.id)
    let payoutData = []

    if (paymentIds.length > 0) {
      const { data: payoutResult, error: payoutError } = await supabase
        .from('provider_payouts')
        .select('*')
        .in('payment_id', paymentIds)

      if (payoutError) {
        console.error('Failed to load provider payouts:', payoutError)
      } else {
        payoutData = payoutResult || []
      }
    }

    setPayouts(payoutData)
    setPaymentLoading(false)
  }, [user?.user_id])

  useEffect(() => {
    refreshPayments()
  }, [refreshPayments])

  useEffect(() => {
    const loadBookings = async () => {
      if (!user?.user_id) {
        setBookings([])
        setLoading(false)
        return
      }

      const { data, error } = await supabase
        .from('bookings')
        .select('*')
        .eq('customer_user_id', user.user_id)
        .order('created_at', {
          ascending: false,
        })

      if (error) {
        console.error(
          'Failed to load bookings:',
          error
        )

        setLoading(false)
        return
      }

      setBookings(data || [])
      setLoading(false)
    }

    loadBookings()
  }, [user])

  const handleRebook = async (booking) => {
    if (!onRebook) return
    const provider = dbProviders.find((p) => p.business_name === booking.provider_name)
    if (provider) {
      onRebook(provider, booking.service_name, booking.service_id)
    } else {
      alert('Provider not found for rebooking.')
    }
  }

  const confirmCompletion = async (booking) => {
    if (!booking?.id) return

    // The final Completed transition is authorized server-side by
    // confirm_booking_completion, which requires the authenticated customer
    // to own the booking AND the provider to have marked it complete first.
    // This client call is idempotent: a second press hits the already-Completed
    // branch in the function and produces no duplicate side effects.
    const { data, error } = await supabase.rpc(
      'confirm_booking_completion',
      {
        p_booking_id: booking.id,
      }
    )

    if (error) {
      alert('Could not confirm completion: ' + error.message)
      return
    }

    setBookings((current) =>
      current.map((b) =>
        b.id === booking.id
          ? {
              ...b,
              status: 'Completed',
              completed_at: data?.completed_at || new Date().toISOString(),
              provider_completed_at:
                b.provider_completed_at ||
                booking.provider_completed_at ||
                new Date().toISOString(),
            }
          : b
      )
    )

    // The customer has now authorized the release. Process the payout immediately
    // (and re-enqueue if the customer returned to this page after a completion
    // that was already recorded but not yet processed).
    const payoutResponse = await supabase.functions
      .invoke('provider-payout', {
        body: { booking_id: booking.id, mode: 'process' },
      })
      .catch((payoutError) => {
        console.error('Payout processing failed:', payoutError)
        return { data: null, error: payoutError }
      })

    await refreshPayments()

    const payoutStatus = String(payoutResponse?.data?.status || '').toLowerCase()
    if (payoutResponse?.error) {
      alert(
        'Completion confirmed, but the payout could not be started yet. It will continue through reconciliation.'
      )
    } else if (payoutStatus === 'succeeded') {
      alert('Completion confirmed and the provider payout was completed.')
    } else if (payoutStatus === 'failed') {
      alert(
        'Completion confirmed, but the provider payout failed. Please contact support.'
      )
    } else {
      alert(
        'Completion confirmed. The payout is pending review/processing and will be released shortly.'
      )
    }
  }

  const acceptProposedTime = async (booking) => {
    if (!booking?.id) return
    const { error } = await supabase
      .from('bookings')
      .update({ time_accepted: true })
      .eq('id', booking.id)
      .eq('customer_user_id', user.user_id)
    if (error) {
      alert('Could not accept proposed time: ' + error.message)
    } else {
      setBookings((current) => current.map((b) => b.id === booking.id ? { ...b, time_accepted: true } : b))
    }
  }

  const rejectProposedTime = async (booking) => {
    if (!booking?.id) return
    const { error } = await supabase
      .from('bookings')
      .update({ proposed_time: null })
      .eq('id', booking.id)
      .eq('customer_user_id', user.user_id)
    if (error) {
      alert('Could not reject proposed time: ' + error.message)
    } else {
      setBookings((current) => current.map((b) => b.id === booking.id ? { ...b, proposed_time: null } : b))
    }
  }

  const cancelBooking = async (booking) => {
    if (!booking?.id) return
    const status = String(booking.status || '').toLowerCase()
    if (status === 'completed' || status === 'cancelled' || status === 'declined') {
      alert('This booking can no longer be cancelled.')
      return
    }
    const confirmed = window.confirm('Are you sure you want to cancel this booking?')
    if (!confirmed) return
    const { error } = await supabase
      .from('bookings')
      .update({ status: 'Cancelled', cancel_reason: 'Cancelled by customer' })
      .eq('id', booking.id)
      .eq('customer_user_id', user.user_id)
    if (error) {
      alert('Could not cancel booking: ' + error.message)
    } else {
      setBookings((current) => current.map((b) => b.id === booking.id ? { ...b, status: 'Cancelled' } : b))
      if (booking.provider_user_id) {
        const { error: notificationError } = await supabase.rpc('create_notification', {
          p_user_id: booking.provider_user_id,
          p_type: 'booking',
          p_title: 'Booking cancelled',
          p_message: `${booking.customer_name || 'A customer'} cancelled their booking.`,
        })
        if (notificationError) {
          console.error('Failed to create cancellation notification:', notificationError)
        }
      }
    }
  }

  const handleRetryPayout = async (payout) => {
    if (!payout?.id) return
    setPayoutBusy(payout.id)
    try {
      const { data, error } = await supabase.functions.invoke('provider-payout', {
        body: { payout_id: payout.id, mode: 'process' },
      })
      if (error) throw error
      if (data?.status === 'failed') {
        alert('Payout failed: ' + (data.failure_reason || 'Please contact support.'))
      } else if (data?.status === 'processing') {
        alert('Payout is still processing. Please refresh shortly.')
      } else {
        alert('Payout initiated.')
      }
      await refreshPayments()
    } catch (err) {
      alert('Could not retry payout: ' + (err.message || 'Unknown error'))
    } finally {
      setPayoutBusy(null)
    }
  }

  const handlePayment = useCallback(async (booking, provider = 'paystack') => {
    if (!booking?.id) return
    try {
      const { data: paymentData, error: paymentError } = await supabase.rpc('create_payment_for_booking', { p_booking_id: booking.id })
      if (paymentError) throw paymentError
      if (!paymentData?.id) throw new Error('No payment returned')

      const hasProviderReference = Boolean(
        paymentData.paystack_reference || paymentData.nomba_reference
      )

      if (['authorized', 'captured', 'released'].includes(paymentData.status)) {
        alert('This booking has already been paid.')
        return
      }

      // Never start a new provider transaction for a payment that already has
      // a provider reference: that would create a duplicate charge/attempt.
      if (paymentData.status === 'pending' && hasProviderReference) {
        alert(
          'A payment is already in progress. Please wait for it to complete or check your bookings.'
        )
        return
      }

      let idempotencyKey = paymentData.idempotency_key
      if (
        paymentData.status === 'unpaid' ||
        (paymentData.status === 'pending' && !hasProviderReference)
      ) {
        idempotencyKey = crypto.randomUUID()
        const { error: initiateError } = await supabase.rpc('initiate_payment', {
          p_booking_id: booking.id,
          p_idempotency_key: idempotencyKey,
        })
        if (initiateError) throw initiateError
      }

      if (provider === 'nomba') {
        const { data: nombaData, error: nombaError } = await supabase.functions.invoke('nomba-init', {
          body: { booking_id: booking.id, idempotency_key: idempotencyKey },
        })
        if (nombaError) throw nombaError
        if (nombaData.checkout_link) {
          window.location.href = nombaData.checkout_link
        } else {
          throw new Error(nombaData?.error || 'Nomba checkout initialization failed')
        }
      } else {
        const { data: paystackData, error: paystackError } = await supabase.functions.invoke('paystack-init', {
          body: { booking_id: booking.id, idempotency_key: idempotencyKey },
        })
        if (paystackError) throw paystackError
        if (paystackData.authorization_url) {
          window.location.href = paystackData.authorization_url
        } else {
          throw new Error(paystackData?.error || 'Paystack initialization failed')
        }
      }
    } catch (err) {
      let message = err?.message || 'Unknown error'
      const status = err?.context?.status
      if (err?.context && typeof err.context.json === 'function') {
        try {
          const body = await err.context.json()
          const parts = [body?.error, body?.detail].filter(Boolean)
          if (parts.length) message = parts.join(' — ')
        } catch (e) {
          // fall back to err.message
        }
      }
      alert('Payment failed: ' + (status ? `[${status}] ` : '') + message)
    }
  }, [])

  return (
    <div className="inner-page">
      <header className="inner-header">
        <button
          className="back-link"
          onClick={onBack}
        >
          ← Back
        </button>

        <Logo />
      </header>

      <main className="inner-content">
        <span className="section-label">
          YOUR ACTIVITY
        </span>

        <h2>My bookings</h2>

        <div style={{ display: 'flex', gap: 8, margin: '12px 0 16px', flexWrap: 'wrap' }}>
          <button
            className={`dash-btn ${paymentView === 'bookings' ? 'dash-btn-primary' : 'dash-btn-outline'}`}
            onClick={() => setPaymentView('bookings')}
          >
            Bookings
          </button>
          <button
            className={`dash-btn ${paymentView === 'history' ? 'dash-btn-primary' : 'dash-btn-outline'}`}
            onClick={() => setPaymentView('history')}
          >
            Payment history{payments.length > 0 ? ` (${payments.length})` : ''}
          </button>
        </div>

        {paymentView === 'history' ? (
          paymentLoading ? (
            <div className="empty-box large-empty">
              <span>⏳</span>
              <h4>Loading payments...</h4>
              <p>Please wait while we load your payment history.</p>
            </div>
          ) : payments.length === 0 ? (
            <div className="empty-box large-empty">
              <span>💳</span>
              <h4>No payments yet</h4>
              <p>Payments made for completed bookings will appear here.</p>
            </div>
          ) : (
            <div className="booking-list">
              {payments.map((payment) => {
                const booking = bookings.find((b) => b.id === payment.booking_id)
                const payout = payouts.find((p) => p.payment_id === payment.id)

                return (
                  <div className="booking-card" key={payment.id}>
                    <span className="booking-status">
                      {['authorized', 'captured', 'released'].includes(String(payment.status || '').toLowerCase())
                        ? 'PAID'
                        : String(payment.status || 'Unknown')}
                    </span>

                    <h3>{booking?.provider_name || 'Payment'}</h3>
                    <p>
                      🛠️ {booking?.service_name || 'Service'} • {booking?.booking_date || 'N/A'}
                    </p>
                    <p style={{ color: 'var(--nf-text-muted)', fontSize: 13 }}>
                      Booking #{payment.booking_id}
                    </p>

                    <PaymentSummary payment={payment} payout={payout} />
                  </div>
                )
              })}
            </div>
          )
        ) : loading ? (
          <div className="empty-box large-empty">
            <span>⏳</span>

            <h4>Loading bookings...</h4>

            <p>
              Please wait while we load your
              service requests.
            </p>
          </div>
        ) : bookings.length === 0 ? (
          <div className="empty-box large-empty">
            <span>📅</span>

            <h4>No bookings yet</h4>

            <p>
              Your service requests will appear
              here.
            </p>
          </div>
        ) : (
          <div className="booking-list">
            {bookings.map((booking) => {
              const payment = payments.find((p) => p.booking_id === booking.id)
              const payout = payment
                ? payouts.find((p) => p.payment_id === payment.id)
                : null

              return (
                <div
                  className="booking-card"
                  key={booking.id}
                >
                <span
                  className={`booking-status ${String(
                    booking.status || 'Pending'
                  ).toLowerCase()}`}
                >
                  {booking.status || 'Pending'}
                </span>

                <h3>
                  {booking.provider_name ||
                    'Service provider'}
                </h3>

                <p>
                  🛠️{' '}
                  {booking.service_name ||
                    'Service'}
                </p>

                <p>
                  📅 {booking.booking_date}
                </p>

                {booking.preferred_time && (
                  <p>
                    ⏰ Preferred: {booking.preferred_time}
                  </p>
                )}

                {booking.proposed_time && (
                  <p>
                    🔄 Proposed: {booking.proposed_time}
                  </p>
                )}

                {booking.service_location && (
                  <p>
                    📍{' '}
                    {booking.service_location}
                  </p>
                )}

                {booking.notes && (
                  <p>{booking.notes}</p>
                )}

                {booking.total_price !==
                  null &&
                  booking.total_price !==
                    undefined && (
                    <p>
                      💰 ₦
                      {booking.total_price}
                    </p>
                  )}
                  
                <PaymentSummary payment={payment} payout={payout} />

                {String(booking.status || '').toLowerCase() === 'accepted' && booking.total_price && (
                  <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      className="dash-btn dash-btn-primary"
                      onClick={() => handlePayment(booking, 'paystack')}
                      style={{ flex: '1 1 auto' }}
                    >
                      💳 Pay ₦{booking.total_price}
                    </button>
                    <button
                      className="dash-btn dash-btn-outline"
                      onClick={() => handlePayment(booking, 'nomba')}
                      style={{ flex: '1 1 auto' }}
                    >
                      💳 Pay with Nomba
                    </button>
                  </div>
                )}

                {onChat && (
                  <button
                    className="secondary-button"
                    onClick={() => onChat(booking)}
                    style={{ marginTop: 10 }}
                  >
                    Message provider
                  </button>
                )}

                {String(booking.status || '').toLowerCase() !== 'completed' && String(booking.status || '').toLowerCase() !== 'cancelled' && String(booking.status || '').toLowerCase() !== 'declined' && (
                  <button
                    className="dash-btn dash-btn-danger dash-btn-full"
                    onClick={() => cancelBooking(booking)}
                    style={{ marginTop: 8 }}
                  >
                    Cancel booking
                  </button>
                )}

                {onRebook && String(booking.status || '').toLowerCase() === 'completed' && (
                  <button
                    className="dash-btn dash-btn-outline dash-btn-full"
                    onClick={() => handleRebook(booking)}
                    style={{ marginTop: 8 }}
                  >
                    Book again
                  </button>
                )}
                {onReviewBooking && String(booking.status || '').toLowerCase() === 'completed' && !booking.reviewed && (
                  <button
                    className="dash-btn dash-btn-primary dash-btn-full"
                    onClick={() => onReviewBooking(booking)}
                    style={{ marginTop: 8 }}
                  >
                    ⭐ Leave a review
                  </button>
                )}

                {booking.proposed_time && !booking.time_accepted && String(booking.status || '').toLowerCase() !== 'cancelled' && String(booking.status || '').toLowerCase() !== 'declined' && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                    <button className="dash-btn dash-btn-primary" onClick={() => acceptProposedTime(booking)}>
                      ✓ Accept time
                    </button>
                    <button className="dash-btn dash-btn-danger" onClick={() => rejectProposedTime(booking)}>
                      Reject
                    </button>
                  </div>
                )}

                {booking.provider_completed_at && String(booking.status || '').toLowerCase() !== 'completed' && String(booking.status || '').toLowerCase() !== 'cancelled' && String(booking.status || '').toLowerCase() !== 'declined' && (
                  <div style={{ marginTop: 8 }}>
                    <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 6 }}>
                      ✅ Your provider marked this service as completed. Confirm when the work has been completed to your satisfaction.
                    </p>
                    <button
                      className="dash-btn dash-btn-primary dash-btn-full"
                      onClick={() => confirmCompletion(booking)}
                    >
                      Confirm completion
                    </button>
                  </div>
                )}
              </div>
                )
            })}
          </div>
        )}
      </main>
    </div>
  )
}

function Favorites({ user, onBack, onProvider }) {
  const [favorites, setFavorites] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadFavorites = async () => {
      if (!user?.user_id) {
        setFavorites([])
        setLoading(false)
        return
      }
      const { data, error } = await supabase
        .from('favorites')
        .select('*')
        .eq('customer_user_id', user.user_id)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Failed to load favorites:', error)
        setFavorites([])
      } else {
        const enriched = await Promise.all((data || []).map(async (fav) => {
          const { data: provider } = await supabase
            .from('providers')
            .select('*')
            .eq('user_id', fav.provider_user_id)
            .maybeSingle()
          return { ...fav, provider }
        }))
        setFavorites(enriched)
      }
      setLoading(false)
    }
    loadFavorites()
  }, [user])

  return (
    <div className="inner-page">
      <header className="inner-header">
        <button className="back-link" onClick={onBack}>← Back</button>
        <Logo />
      </header>
      <main className="inner-content">
        <span className="section-label">SAVED</span>
        <h2>Saved providers</h2>
        {loading ? (
          <div className="empty-box large-empty">
            <span>⏳</span>
            <h4>Loading favorites...</h4>
          </div>
        ) : favorites.length === 0 ? (
          <div className="empty-box large-empty">
            <span>❤️</span>
            <h4>No saved providers yet</h4>
            <p>Save providers you like to find them easily later.</p>
          </div>
        ) : (
          <div className="provider-list">
            {favorites.map((fav) => (
              fav.provider ? (
                <button
                  key={fav.id}
                  className="provider-card"
                  onClick={() => onProvider(fav.provider)}
                >
                  <div className="provider-avatar">
                    {fav.provider.business_name?.charAt(0)?.toUpperCase() || 'P'}
                  </div>
                  <div className="provider-info">
                    <h4>{fav.provider.business_name}</h4>
                    {fav.provider.verified && <span className="verified">✓ Verified provider</span>}
                    <p>📍 {fav.provider.location || 'Location not provided'}</p>
                    <p>⭐ {fav.provider.rating ?? 'New'} rating</p>
                  </div>
                  <span className="arrow">→</span>
                </button>
              ) : null
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

function Notifications({ user, onBack, onOpenBooking }) {
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const realtimeChannelRef = useRef(null)
  const seenNotificationIdsRef = useRef(new Set())

  useEffect(() => {
    if (!user?.user_id) {
      return
    }

    const channelName = `notifications-${user.user_id}`
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.user_id}`,
        },
        (payload) => {
          const newNotification = payload.new
          if (!newNotification?.id) return
          if (seenNotificationIdsRef.current.has(newNotification.id)) return
          seenNotificationIdsRef.current.add(newNotification.id)

          setNotifications((current) => {
            if (current.some((n) => n.id === newNotification.id)) return current
            return [newNotification, ...current]
          })
        }
      )
      .subscribe((status) => {
        if (
          status === 'SUBSCRIBED' ||
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          console.log('[NaijaFix Realtime] Notifications subscription:', status)
        }
      })

    realtimeChannelRef.current = channel

    return () => {
      if (realtimeChannelRef.current) {
        supabase.removeChannel(realtimeChannelRef.current)
        realtimeChannelRef.current = null
      }
    }
  }, [user?.user_id])

  useEffect(() => {
    const loadNotifications = async () => {
      if (!user?.user_id) {
        setNotifications([])
        setLoading(false)
        return
      }

      setLoading(true)

      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.user_id)
        .order('created_at', {
          ascending: false,
        })

      if (error) {
        console.error(
          'Failed to load notifications:',
          error
        )
        setNotifications([])
        setLoading(false)
        return
      }

      ;(data || []).forEach((n) => seenNotificationIdsRef.current.add(n.id))
      setNotifications(data || [])
      setLoading(false)

      const unreadIds = (data || [])
        .filter((n) => !n.is_read)
        .map((n) => n.id)

      if (unreadIds.length === 0) return

      try {
        const { error: updateError } = await supabase
          .from('notifications')
          .update({ is_read: true })
          .in('id', unreadIds)
          .eq('user_id', user.user_id)

        if (updateError) {
          console.error(
            'Failed to mark notifications as read:',
            updateError
          )
          return
        }

        setNotifications((current) =>
          current.map((n) =>
            unreadIds.includes(n.id) ? { ...n, is_read: true } : n
          )
        )
      } catch (err) {
        console.error(
          'Unexpected error marking notifications as read:',
          err
        )
      }
    }

    loadNotifications()
  }, [user])

  const getNotificationIcon = (type) => {
    const icons = {
      accepted: '✅',
      declined: '❌',
      booking: '📅',
      dispatch: '🚚',
      update: '🔔',
    }

    return icons[String(type || '').toLowerCase()] || '🔔'
  }

  return (
    <div className="inner-page">
      <header className="inner-header">
        <button
          className="back-link"
          onClick={onBack}
        >
          ← Back
        </button>

        <Logo />
      </header>

      <main className="inner-content">
        <span className="section-label">
          UPDATES
        </span>

        <h2>Notifications</h2>

        {loading ? (
          <div className="empty-box large-empty">
            <span>⏳</span>

            <h4>Loading notifications...</h4>

            <p>Please wait.</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="empty-box large-empty">
            <span>🔔</span>

            <h4>No notifications yet</h4>
          </div>
        ) : (
          <div>
            {notifications.map((notification) => {
              const bookingId =
                notification?.metadata?.booking_id || null
              const clickable = bookingId && onOpenBooking

              return (
                <div
                  className={`notification-card ${
                    notification.is_read ? 'read' : 'unread'
                  }${clickable ? ' notification-clickable' : ''}`}
                  key={notification.id}
                  onClick={
                    clickable
                      ? () => onOpenBooking(bookingId)
                      : undefined
                  }
                  role={clickable ? 'button' : undefined}
                  tabIndex={clickable ? 0 : undefined}
                  onKeyDown={
                    clickable
                      ? (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            onOpenBooking(bookingId)
                          }
                        }
                      : undefined
                  }
                >
                  <span>
                    {getNotificationIcon(notification.type)}
                  </span>

                  <div>
                    <strong>
                      {notification.title || 'Notification'}
                    </strong>

                    <p>
                      {notification.message || ''}
                    </p>

                    <small>
                      {notification.type || 'update'}{' '}
                      {notification.created_at
                        ? new Date(
                            notification.created_at
                          ).toLocaleString()
                        : ''}
                    </small>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}

function PaymentReturn({ user, onBack, setPage }) {
  const [status, setStatus] = useState('loading')
  const [message, setMessage] = useState('')
  const [bookingId, setBookingId] = useState('')
  const [payment, setPayment] = useState(null)
  const [payout, setPayout] = useState(null)
  const [booking, setBooking] = useState(null)

  const loadDetails = useCallback(async (paymentId, bookingValue) => {
    if (!paymentId && !bookingValue) return

    const paymentQuery = paymentId
      ? supabase.from('payments').select('*').eq('id', paymentId).maybeSingle()
      : supabase.from('payments').select('*').eq('booking_id', bookingValue).maybeSingle()

    const [paymentResult, bookingResult, payoutResult] = await Promise.all([
      paymentQuery,
      supabase.from('bookings').select('*').eq('id', bookingValue).maybeSingle(),
      paymentId
        ? supabase.from('provider_payouts').select('*').eq('payment_id', paymentId).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ])

    if (paymentResult.error) {
      console.error('Failed to load return payment:', paymentResult.error)
    }
    if (bookingResult.error) {
      console.error('Failed to load return booking:', bookingResult.error)
    }
    if (payoutResult.error) {
      console.error('Failed to load return payout:', payoutResult.error)
    }

    setPayment(paymentResult.data || null)
    setBooking(bookingResult.data || null)
    setPayout(payoutResult.data || null)
  }, [])

  useEffect(() => {
    const handleReturn = async () => {
      const hash = window.location.hash
      if (!hash.startsWith('#/payment-return')) {
        setStatus('failed')
        setMessage('Invalid return URL')
        return
      }

      const params = new URLSearchParams(hash.split('?')[1] || '')
      const bookingIdParam = params.get('booking_id')
      const paymentIdParam = params.get('payment_id')
      const reference = params.get('reference')
      const provider = params.get('provider') || 'paystack'

      if (provider === 'nomba') {
        if (!bookingIdParam && !paymentIdParam) {
          setStatus('failed')
          setMessage('Missing booking ID or payment ID')
          return
        }
      } else if (!bookingIdParam || !reference) {
        setStatus('failed')
        setMessage('Missing booking ID or reference')
        return
      }

      setBookingId(bookingIdParam)
      setStatus('verifying')
      setMessage('Verifying payment...')

      try {
        let verifyFn
        let verifyBody
        if (provider === 'nomba') {
          verifyFn = 'nomba-verify'
          verifyBody = {}
          if (bookingIdParam) verifyBody.booking_id = bookingIdParam
          if (paymentIdParam) verifyBody.payment_id = paymentIdParam
        } else {
          verifyFn = 'paystack-verify'
          verifyBody = { reference }
        }

        const { data, error } = await supabase.functions.invoke(verifyFn, {
          body: verifyBody,
        })

        if (error) throw error

        if (data?.pending) {
          setStatus('processing')
          setMessage('Payment is still processing with Nomba. It has not been confirmed yet. Please check your bookings or retry shortly.')
        } else if (data?.ok && data?.authorized) {
          setStatus('success')
          setMessage('Payment successful! Your booking is now confirmed.')
        } else if (data?.ok && !data?.authorized) {
          setStatus('failed')
          setMessage('Payment was not authorized. Please try again.')
        } else {
          setStatus('failed')
          setMessage(data?.error || 'Payment verification failed')
        }
      } catch (err) {
        setStatus('failed')
        setMessage('Payment verification failed: ' + (err.message || 'Unknown error'))
      }
    }

    handleReturn()
  }, [setStatus])

  return (
    <div className="inner-page">
      <header className="inner-header">
        <button className="back-link" onClick={onBack}>
          ← Back
        </button>
        <Logo />
      </header>

      <main className="inner-content" style={{ textAlign: 'center', padding: '40px 20px' }}>
        <div style={{ maxWidth: 400, margin: '0 auto' }}>
          {status === 'loading' && (
            <div className="empty-box large-empty">
              <span>⏳</span>
              <h4>Processing payment...</h4>
              <p>Please wait while we verify your payment.</p>
            </div>
          )}

          {status === 'verifying' && (
            <div className="empty-box large-empty">
              <span>🔄</span>
              <h4>Verifying payment...</h4>
              <p>Checking with payment provider.</p>
            </div>
          )}

          {status === 'processing' && (
            <div className="empty-box large-empty">
              <span>⏳</span>
              <h4>Payment still processing...</h4>
              <p>We have not confirmed this payment yet. Please check your bookings or try again shortly.</p>
            </div>
          )}

          {status === 'success' && (
            <div className="empty-box large-empty">
              <span style={{ fontSize: 48 }}>✅</span>
              <h4>Payment Successful!</h4>
              <p style={{ color: 'var(--nf-green)', fontWeight: 600 }}>{message}</p>
              <p style={{ marginTop: 16, fontSize: 14, color: 'var(--nf-text-muted)' }}>
                Your booking #{bookingId} is now confirmed. The provider has been notified.
              </p>
            </div>
          )}

          {status === 'failed' && (
            <div className="empty-box large-empty">
              <span style={{ fontSize: 48 }}>❌</span>
              <h4>Payment Failed</h4>
              <p style={{ color: 'var(--nf-red)', fontWeight: 600 }}>{message}</p>
              <p style={{ marginTop: 16, fontSize: 14, color: 'var(--nf-text-muted)' }}>
                You can retry the payment from your bookings page.
              </p>
            </div>
          )}

          <div style={{ marginTop: 24, display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="dash-btn dash-btn-primary" onClick={onBack}>
              Back to Dashboard
            </button>
            {bookingId && status !== 'loading' && (
              <button className="dash-btn dash-btn-outline" onClick={() => {
                setPage('bookings')
                onBack()
              }}>
                View Bookings
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

function Profile({ user, onBack, onLogout }) {
  const [profile, setProfile] =
    useState(null)

  const [loading, setLoading] =
    useState(true)

  const [avatarUrl, setAvatarUrl] = useState('')
  const [photoLoading, setPhotoLoading] = useState(false)

  useEffect(() => {
    const loadProfile = async () => {
      if (!user?.user_id) {
        setLoading(false)
        return
      }

      const { data, error } =
        await supabase
          .from('profiles')
          .select('*')
          .eq('user_id', user.user_id)
          .maybeSingle()

      if (error) {
        console.error(
          'Failed to load profile:',
          error
        )

        setLoading(false)
        return
      }

      setProfile(data)
      try {
        setAvatarUrl(await getSignedStorageUrl('profile-photos', data?.avatar_url))
      } catch (error) {
        console.error('Failed to load profile photo:', error)
        setAvatarUrl('')
      }
      setLoading(false)
    }

    loadProfile()
  }, [user])

  const updatePhoto = async (file) => {
    if (!file || !user?.user_id) return
    setPhotoLoading(true)
    try {
      const path = await uploadPrivateFile('profile-photos', user.user_id, file)
      const { error } = await supabase.from('profiles').update({ avatar_url: path }).eq('user_id', user.user_id)
      if (error) throw error
      setAvatarUrl(await getSignedStorageUrl('profile-photos', path))
      setProfile((current) => ({ ...current, avatar_url: path }))
    } catch (error) {
      console.error('Failed to update profile photo:', error)
      alert('Could not update profile photo: ' + error.message)
    }
    setPhotoLoading(false)
  }

  const removePhoto = async () => {
    setPhotoLoading(true)
    const { error } = await supabase.from('profiles').update({ avatar_url: null }).eq('user_id', user.user_id)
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

    // Validate optional customer coordinates before saving. Keep null rather
    // than inventing coordinates when the customer has not set them.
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
    const { error } = await supabase
      .from('profiles')
      .update({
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
      .eq('user_id', user.user_id)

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
    const loadCustomerVerification = async () => {
      if (!user?.user_id) {
        setCustomerVerification(null)
        return
      }

      const { data, error } = await supabase
        .from('customer_verifications')
        .select('*')
        .eq('customer_user_id', user.user_id)
        .order('submitted_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (error) {
        console.error('Failed to load customer verification:', error)
      } else {
        setCustomerVerification(data || null)
      }
    }

    loadCustomerVerification()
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

    if (cvDocPreview) {
      URL.revokeObjectURL(cvDocPreview)
    }

    const objectUrl = URL.createObjectURL(file)
    setCvDocPreview(objectUrl)
    setCvDocName(file.name)
    setCvDocFile(file)
    event.target.value = ''
  }

  const clearCvDoc = () => {
    if (cvDocPreview) {
      URL.revokeObjectURL(cvDocPreview)
    }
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

    if (cvResubmitPreview) {
      URL.revokeObjectURL(cvResubmitPreview)
    }

    const objectUrl = URL.createObjectURL(file)
    setCvResubmitPreview(objectUrl)
    setCvResubmitName(file.name)
    setCvResubmitFile(file)
    event.target.value = ''
  }

  const clearCvResubmit = () => {
    if (cvResubmitPreview) {
      URL.revokeObjectURL(cvResubmitPreview)
    }
    setCvResubmitPreview('')
    setCvResubmitName('')
    setCvResubmitFile(null)
  }

  const submitCustomerVerification = async (file) => {
    if (!file || !user?.user_id) return
    setCvLoading(true)
    try {
      const path = await uploadPrivateFile('customer-verification-documents', user.user_id, file)
      const { data, error } = await supabase.from('customer_verifications').insert({ customer_user_id: user.user_id, id_document_url: path, status: 'pending' }).select('*').single()
      if (error) throw error
      setCustomerVerification(data)

      const { data: adminProfiles } = await supabase
        .from('profiles')
        .select('user_id')
        .eq('role', 'admin')

      if (adminProfiles?.length > 0) {
        const title = 'New customer verification'
        const message = `${user.name || 'A customer'} has submitted an identity verification for review.`

        await Promise.allSettled(
          adminProfiles.map((admin) =>
            supabase.rpc('create_notification', {
              p_user_id: admin.user_id,
              p_type: 'verification',
              p_title: title,
              p_message: message,
            }).catch((notificationError) => {
              console.error('Failed to create customer verification notification for admin:', notificationError)
            })
          )
        )
      }

      setCvDocPreview('')
      setCvDocName('')
      setCvDocFile(null)
      alert('Identity verification submitted successfully.')
    } catch (error) {
      alert('Could not submit verification: ' + error.message)
    }
    setCvLoading(false)
  }

  const resubmitCustomerVerification = async (file) => {
    if (!file || !user?.user_id || !customerVerification?.id) return
    setCvLoading(true)
    try {
      const path = await uploadPrivateFile('customer-verification-documents', user.user_id, file)
      const { data, error } = await supabase.from('customer_verifications').update({ id_document_url: path, status: 'pending', rejection_reason: null, reviewed_at: null, reviewed_by: null, resubmitted_at: new Date().toISOString() }).eq('id', customerVerification.id).eq('customer_user_id', user.user_id).select('*')
      if (error) throw error

      const updatedRow = data?.[0]
      if (!updatedRow || updatedRow.status !== 'pending') {
        throw new Error('Verification update did not apply. Please try again or contact support.')
      }

      setCustomerVerification((current) => current ? { ...current, id_document_url: path, status: 'pending', rejection_reason: null, resubmitted_at: updatedRow.resubmitted_at } : null)

      const { data: adminProfiles } = await supabase
        .from('profiles')
        .select('user_id')
        .eq('role', 'admin')

      if (adminProfiles?.length > 0) {
        const title = 'Customer verification resubmitted'
        const message = `${user.name || 'A customer'} has resubmitted their identity verification.`

        await Promise.allSettled(
          adminProfiles.map((admin) =>
            supabase.rpc('create_notification', {
              p_user_id: admin.user_id,
              p_type: 'verification',
              p_title: title,
              p_message: message,
            }).catch((notificationError) => {
              console.error('Failed to create customer verification resubmission notification for admin:', notificationError)
            })
          )
        )
      }

      setCvResubmitPreview('')
      setCvResubmitName('')
      setCvResubmitFile(null)
      alert('Identity verification resubmitted successfully.')
    } catch (error) {
      alert('Could not resubmit verification: ' + error.message)
    }
    setCvLoading(false)
  }

  const displayName =
    profile?.full_name ||
    user?.full_name ||
    user?.name ||
    'Ewizzy Customer'

  const displayEmail =
    profile?.email ||
    user?.email ||
    'Not provided'

  const displayPhone =
    profile?.phone ||
    user?.phone ||
    'Not provided'

  const displayRole =
    profile?.role ||
    user?.role ||
    'customer'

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
              <p style={{ textTransform: 'capitalize' }}>{displayRole} account</p>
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
              <strong style={{ fontSize: 14, textTransform: 'capitalize' }}>{displayRole}</strong>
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
              <span className="dash-profile-field-value" style={{ textTransform: 'capitalize' }}>{displayRole}</span>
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
          <ImageAdCarousel />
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
                <button className="dash-btn dash-btn-primary dash-btn-full" onClick={() => resubmitCustomerVerification(cvResubmitFile)} disabled={cvLoading}>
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
              <button className="dash-btn dash-btn-primary dash-btn-full" onClick={() => submitCustomerVerification(cvDocFile)} disabled={cvLoading}>
                {cvLoading ? 'Submitting...' : 'Submit verification'}
              </button>
            </div>
          )}
          {customerVerification?.id_document_url && !cvDocPreview && customerVerification?.status !== 'rejected' && (
            <p style={{ marginTop: 8, fontSize: 13, color: 'var(--nf-navy)' }}>✓ Document submitted</p>
          )}
        </VerificationCard>

        <SectionHeader label="SUPPORT" title="Help and support" />
        <DashboardCard>
          <ReportForm user={user} />
        </DashboardCard>

        <button className="dash-btn dash-btn-danger dash-btn-full" onClick={onLogout}>
          Log out
        </button>
      </main>
    </div>
  )
}

function ReviewForm({ providerUserId, bookingId, user, onReviewSubmitted }) {
  const [rating, setRating] = useState(0)
  const [hoverRating, setHoverRating] = useState(0)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submitReview = async () => {
    if (rating === 0) {
      alert('Please select a rating.')
      return
    }
    setSubmitting(true)
    try {
      let pBookingId = bookingId
      if (!pBookingId) {
        // Backward-compatible fallback: only used when ReviewForm is opened
        // without an explicit booking context (e.g. from the provider page).
        const { data: completedBooking } = await supabase
          .from('bookings')
          .select('id')
          .eq('customer_user_id', user.user_id)
          .eq('provider_user_id', providerUserId)
          .eq('status', 'Completed')
          .limit(1)
          .maybeSingle()
        if (!completedBooking) {
          alert('You can only review providers after a completed booking.')
          setSubmitting(false)
          return
        }
        pBookingId = completedBooking.id
      }
      const { data: result, error: rpcError } = await supabase.rpc(
        'submit_customer_review',
        {
          p_booking_id: pBookingId,
          p_rating: rating,
          p_comment: comment.trim() || '',
        }
      )

      if (rpcError) {
        alert('Could not submit review: ' + rpcError.message)
        setSubmitting(false)
        return
      }

      if (result && result.already_reviewed) {
        alert(result.message || 'You have already reviewed this booking.')
        setRating(0)
        setComment('')
        onReviewSubmitted?.()
        setSubmitting(false)
        return
      }

      if (result && result.success) {
        alert('Review submitted successfully!')
        setRating(0)
        setComment('')
        onReviewSubmitted?.()

        const targetProviderId = result.provider_user_id || providerUserId

        try {
          const { error: notificationError } = await supabase.rpc('create_notification', {
            p_user_id: targetProviderId,
            p_type: 'review',
            p_title: 'New review',
            p_message: `${user.name || 'A customer'} left you a ${rating}-star review.`,
          })

          if (notificationError) {
            console.error('Failed to create review notification:', notificationError)
          }
        } catch {
          console.error('Failed to create review notification')
        }
      } else {
        alert('Could not submit review.')
      }
    } catch (error) {
      alert('Could not submit review: ' + error.message)
    }
    setSubmitting(false)
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div style={{ display: 'flex', gap: 4 }}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => setRating(star)}
            onMouseEnter={() => setHoverRating(star)}
            onMouseLeave={() => setHoverRating(0)}
            style={{
              background: 'none',
              border: 'none',
              fontSize: 24,
              cursor: 'pointer',
              color: star <= (hoverRating || rating) ? '#fbbf24' : '#d1d5db',
            }}
          >
            ★
          </button>
        ))}
      </div>
      <textarea
        className="dash-form-textarea"
        placeholder="Write your review..."
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      <button type="button" className="dash-btn dash-btn-primary dash-btn-full" onClick={submitReview} disabled={submitting || rating === 0}>
        {submitting ? 'Submitting...' : 'Submit review'}
      </button>
    </div>
  )
}

function ProviderDashboard({
  user,
  onNotifications,
  onConversations,
  onBookings,
  onProfile,
  onLogout,
  onFindService,
  onFood,
  riderApproved,
  onRiderDashboard,
}) {
  const [bookings, setBookings] = useState([])
  const [providerProfile, setProviderProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [updatingBookingId, setUpdatingBookingId] = useState(null)
  const [samples, setSamples] = useState([])
  const [verification, setVerification] = useState(null)
  const [photoUrl, setPhotoUrl] = useState('')
  const [coverImageUrl, setCoverImageUrl] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [featureLoading, setFeatureLoading] = useState(false)
  const [sampleCaption, setSampleCaption] = useState('')
  const [editingProvider, setEditingProvider] = useState(false)
  const [editBusinessName, setEditBusinessName] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editCategory, setEditCategory] = useState('')
  const [editLocation, setEditLocation] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editEmergencyAvailable, setEditEmergencyAvailable] = useState(false)
  const [editLatitude, setEditLatitude] = useState(null)
  const [editLongitude, setEditLongitude] = useState(null)
  const [editCountry, setEditCountry] = useState('')
  const [editState, setEditState] = useState('')
  const [editCity, setEditCity] = useState('')
  const [locatingProvider, setLocatingProvider] = useState(false)
  const [savingProvider, setSavingProvider] = useState(false)
  const [locationNotice, setLocationNotice] = useState('')
  const [providerServices, setProviderServices] = useState([])
  const [allAvailableServices, setAllAvailableServices] = useState([])
  const [verificationDocPreview, setVerificationDocPreview] = useState('')
  const [verificationDocName, setVerificationDocName] = useState('')
  const [verificationDocFile, setVerificationDocFile] = useState(null)
  const [resubmitDocPreview, setResubmitDocPreview] = useState('')
  const [resubmitDocName, setResubmitDocName] = useState('')
  const [resubmitDocFile, setResubmitDocFile] = useState(null)
  const [availability, setAvailability] = useState([])
  const [packages, setPackages] = useState([])
  const [editingPackageId, setEditingPackageId] = useState(null)
  const [editPackageName, setEditPackageName] = useState('')
  const [editPackageDescription, setEditPackageDescription] = useState('')
  const [editPackagePrice, setEditPackagePrice] = useState('')
  const [editPackageDuration, setEditPackageDuration] = useState('')
  const [editPackageIncludedServices, setEditPackageIncludedServices] = useState('')
  const [quotes, setQuotes] = useState([])
  const [quoteForm, setQuoteForm] = useState({
    bookingId: '',
    amount: '',
    description: '',
  })
  const [creatingQuote, setCreatingQuote] = useState(false)
  const [providerReviews, setProviderReviews] = useState([])
  const [responseText, setResponseText] = useState({})
  const [respondingTo, setRespondingTo] = useState(null)
  const [savingResponseId, setSavingResponseId] = useState(null)
  const [newPackageName, setNewPackageName] = useState('')
  const [newPackageDescription, setNewPackageDescription] = useState('')
  const [newPackagePrice, setNewPackagePrice] = useState('')
  const [newPackageDuration, setNewPackageDuration] = useState('')
  const [newPackageIncludedServices, setNewPackageIncludedServices] = useState('')
  const [proposedTimes, setProposedTimes] = useState({})
  const [portfolio, setPortfolio] = useState([])
  const [portfolioForm, setPortfolioForm] = useState({
    serviceId: '',
    title: '',
    description: '',
    imageFile: null,
    beforeFile: null,
    afterFile: null,
  })
  const [portfolioPreview, setPortfolioPreview] = useState({
    image: '',
    before: '',
    after: '',
  })
  const [editingPortfolioId, setEditingPortfolioId] = useState(null)
  const [reputation, setReputation] = useState(null)
  const [favoriteCount, setFavoriteCount] = useState(0)

  useEffect(() => {
    return () => {
      if (verificationDocPreview) {
        URL.revokeObjectURL(verificationDocPreview)
      }
      if (resubmitDocPreview) {
        URL.revokeObjectURL(resubmitDocPreview)
      }
    }
  }, [verificationDocPreview, resubmitDocPreview])

  const startEditingProvider = () => {
    if (!providerProfile) return
    setEditBusinessName(providerProfile.business_name || '')
    setEditDescription(providerProfile.description || '')
    setEditCategory(providerProfile.category || '')
    setEditLocation(providerProfile.location || '')
    setEditPhone(providerProfile.phone || '')
    setEditEmergencyAvailable(!!providerProfile.emergency_available)
    setEditLatitude(providerProfile.latitude || null)
    setEditLongitude(providerProfile.longitude || null)
    setEditCountry(providerProfile.country || '')
    setEditState(providerProfile.state || '')
    setEditCity(providerProfile.city || '')
    setLocationNotice('')
    setEditingProvider(true)
    // Scroll the edit form into view so the provider immediately sees it.
    setTimeout(() => {
      const el = document.getElementById('provider-edit-form')
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

  const saveProviderProfile = async () => {
    if (!providerProfile) return
    setSavingProvider(true)

    // Coordinates are only written when the provider explicitly captured a new
    // position during this edit session. Editing an unrelated field (phone,
    // description, ...) must never overwrite a location that is already saved,
    // and must never invent a default position when none exists.
    const updates = {
      business_name: editBusinessName.trim(),
      description: editDescription.trim(),
      category: editCategory.trim(),
      location: editLocation.trim(),
      phone: editPhone.trim(),
      emergency_available: editEmergencyAvailable,
    }

    let capturedCoordinates = null
    if (editLatitude !== null && String(editLatitude).trim() !== '') {
      const latNum = Number(editLatitude)
      if (isNaN(latNum) || latNum < -90 || latNum > 90) {
        alert('Latitude must be a number between -90 and 90.')
        setSavingProvider(false)
        return
      }
      capturedCoordinates = { latitude: latNum }
    }
    if (editLongitude !== null && String(editLongitude).trim() !== '') {
      const lngNum = Number(editLongitude)
      if (isNaN(lngNum) || lngNum < -180 || lngNum > 180) {
        alert('Longitude must be a number between -180 and 180.')
        setSavingProvider(false)
        return
      }
      capturedCoordinates = { ...(capturedCoordinates || {}), longitude: lngNum }
    }

    // Only a complete, newly captured pair is sent. Anything else leaves the
    // stored coordinates exactly as they are.
    if (capturedCoordinates && hasSavedCoordinates(capturedCoordinates)) {
      updates.latitude = capturedCoordinates.latitude
      updates.longitude = capturedCoordinates.longitude
    }

    // Human-readable country / state / city follow the same rule as the
    // coordinates: the three fields are seeded from the stored row when the
    // edit form opens, so they are written back unchanged unless the provider
    // actually picked new values. Nothing is ever derived or defaulted here.
    const country = editCountry.trim()
    const state = editState.trim()
    const city = editCity.trim()
    const storedPlace = {
      country: typeof providerProfile.country === 'string' ? providerProfile.country.trim() : '',
      state: typeof providerProfile.state === 'string' ? providerProfile.state.trim() : '',
      city: typeof providerProfile.city === 'string' ? providerProfile.city.trim() : '',
    }
    if (
      (country && country !== storedPlace.country) ||
      (state && state !== storedPlace.state) ||
      (city && city !== storedPlace.city)
    ) {
      // A provider clearing a field must not silently delete stored data, so
      // only the values they actually supplied are written.
      if (country) updates.country = country
      if (state) updates.state = state
      if (city) updates.city = city
    }

    const { error } = await supabase
      .from('providers')
      .update(updates)
      .eq('user_id', user.user_id)

    if (error) {
      console.error('Failed to update provider profile:', error)
      alert('Could not update provider profile: ' + error.message)
    } else {
      setProviderProfile((current) => ({ ...current, ...updates }))
      if (updates.latitude != null && updates.longitude != null) {
        setLocationNotice('✓ Location coordinates saved')
      } else if (updates.country || updates.state || updates.city) {
        setLocationNotice('✓ Location area saved')
      } else {
        setLocationNotice('')
      }
      alert('Provider profile updated successfully.')
      setEditingProvider(false)
    }

    setSavingProvider(false)
  }

  const useMyCurrentLocation = () => {
    setLocationNotice('')
    setLocatingProvider(true)
    requestBrowserLocation().then((result) => {
      setLocatingProvider(false)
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
        setLocationNotice('✓ Coordinates updated from your current location')
      } else {
        setLocationNotice(result.message)
      }
    })
  }

  const updateBookingStatus = async (bookingId, newStatus, reason) => {
    if (updatingBookingId !== null) {
      return
    }

    setUpdatingBookingId(bookingId)

    // Provider "Mark completed" records that the PROVIDER says the service is
    // done. It must NOT set the final Completed state, because customer
    // confirmation is still required. The final Completed transition is made
    // only by confirm_booking_completion (authenticated customer, gated).
    const isProviderCompletion =
      String(newStatus || '').toLowerCase() === 'completed'

    // Accept uses the atomic accept_booking RPC to prevent race conditions
    // where two providers could accept the same Pending booking simultaneously.
    // The RPC locks the row and guarantees only one acceptance succeeds.
    const isAccept = String(newStatus || '').toLowerCase() === 'accepted'

    if (isAccept) {
      try {
        const { data, error } = await supabase.rpc('accept_booking', {
          p_booking_id: bookingId,
        })

        if (error) {
          alert('Could not accept booking: ' + error.message)
          setUpdatingBookingId(null)
          return
        }

        if (data?.accepted) {
          setBookings((currentBookings) =>
            currentBookings.map((booking) =>
              booking.id === bookingId
                ? { ...booking, status: 'Accepted' }
                : booking
            )
          )
        } else {
          // Another provider accepted first, or the booking is no longer pending.
          alert(
            'Could not accept booking: ' +
              (data?.message || 'the booking is no longer available')
          )
          // Refresh the bookings list from the server so the UI reflects
          // the current state after a competing accept.
          const { data: refreshed } = await supabase
            .from('bookings')
            .select('*')
            .eq('provider_user_id', user.user_id)
            .order('created_at', { ascending: false })
          if (refreshed) {
            setBookings(refreshed)
          }
        }
      } catch (error) {
        alert('Could not accept booking: ' + (error?.message || 'Unknown error'))
      }

      setUpdatingBookingId(null)
      return
    }

    const updates = isProviderCompletion
      ? { provider_completed_at: new Date().toISOString() }
      : { status: newStatus }
    if (reason) {
      updates.decline_reason = reason
    }

    const { error } = await supabase
      .from('bookings')
      .update(updates)
      .eq('id', bookingId)

    if (error) {
      console.error(
        'Failed to update booking status:',
        error
      )
      alert(
        'Could not update booking status: ' +
          error.message
      )
    } else {
      const booking = bookings.find(
        (currentBooking) =>
          currentBooking.id === bookingId
      )

      setBookings((currentBookings) =>
        currentBookings.map((booking) =>
          booking.id === bookingId
            ? {
                ...booking,
                ...(isProviderCompletion
                  ? { provider_completed_at: new Date().toISOString() }
                  : { status: newStatus, decline_reason: reason || booking.decline_reason }),
              }
            : booking
        )
      )

      if (booking?.customer_user_id) {
        const { error: notificationError } =
          await supabase.rpc('create_booking_notification', {
            p_booking_id: booking.id,
            p_event: isProviderCompletion
              ? 'provider_completed'
              : newStatus.toLowerCase(),
          })

        if (notificationError) {
          console.error(
            'Failed to create customer notification:',
            notificationError
          )
        }
      }
    }

    setUpdatingBookingId(null)
  }

  const acceptScheduledTime = async (booking) => {
    if (!booking?.id) return
    setUpdatingBookingId(booking.id)
    const { error } = await supabase
      .from('bookings')
      .update({ time_accepted: true })
      .eq('id', booking.id)
    if (error) {
      alert('Could not accept time: ' + error.message)
    } else {
      setBookings((current) => current.map((b) => b.id === booking.id ? { ...b, time_accepted: true } : b))
    }
    setUpdatingBookingId(null)
  }

  const proposeAlternativeTime = async (booking) => {
    if (!booking?.id) return
    const proposed = proposedTimes[booking.id]?.trim()
    if (!proposed) {
      alert('Please enter a proposed time.')
      return
    }
    setUpdatingBookingId(booking.id)
    const { error } = await supabase
      .from('bookings')
      .update({ proposed_time: proposed })
      .eq('id', booking.id)
    if (error) {
      alert('Could not propose time: ' + error.message)
    } else {
      setBookings((current) => current.map((b) => b.id === booking.id ? { ...b, proposed_time: proposed } : b))
      setProposedTimes((current) => { const next = { ...current }; delete next[booking.id]; return next })
    }
    setUpdatingBookingId(null)
  }

  const createQuote = async (booking) => {
    if (!booking?.id) return
    const amount = Number(quoteForm.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      alert('Please enter a valid quote amount.')
      return
    }
    const description = quoteForm.description.trim()
    if (!description) {
      alert('Please add a short description of the work.')
      return
    }

    setCreatingQuote(true)
    const { data, error } = await supabase
      .from('quotes')
      .insert({
        booking_id: booking.id,
        provider_user_id: user.user_id,
        amount,
        description,
        status: 'pending',
      })
      .select('*')

    if (error) {
      alert('Could not send quote: ' + error.message)
    } else if (data?.[0]) {
      setQuotes((current) => [data[0], ...current])
      setQuoteForm({ bookingId: '', amount: '', description: '' })
      try {
        await supabase.rpc('create_notification', {
          p_user_id: booking.customer_user_id,
          p_type: 'quote',
          p_title: 'New quote received',
          p_message: `${providerProfile?.business_name || 'A provider'} sent a quote of ₦${amount.toLocaleString()} for your service request.`,
        })
      } catch {
        console.error('Failed to create quote notification')
      }
    }
    setCreatingQuote(false)
  }

  useEffect(() => {
    const loadProviderBookings = async () => {
      if (!user?.user_id) {
        setProviderProfile(null)
        setBookings([])
        setLoading(false)
        return
      }

      setLoading(true)

      const { data: provider, error: providerError } = await supabase
        .from('providers')
        .select('*')
        .eq('user_id', user.user_id)
        .maybeSingle()

      if (providerError) {
        console.error('Failed to load provider profile:', providerError)
        setProviderProfile(null)
        setBookings([])
        setLoading(false)
        return
      }

      if (!provider) {
        setProviderProfile(null)
        setBookings([])
        setLoading(false)
        return
      }

      setProviderProfile(provider)
      try {
        if (provider.avatar_url) {
          setPhotoUrl(await getSignedStorageUrl('profile-photos', provider.avatar_url))
        } else {
          setPhotoUrl('')
        }
        if (provider.cover_image_url) {
          setCoverImageUrl(await getSignedStorageUrl('provider-media', provider.cover_image_url))
        } else {
          setCoverImageUrl('')
        }
        if (provider.logo_url) {
          setLogoUrl(await getSignedStorageUrl('provider-media', provider.logo_url))
        } else {
          setLogoUrl('')
        }
      } catch (error) {
        console.error('Failed to load provider images:', error)
        setPhotoUrl('')
        setCoverImageUrl('')
        setLogoUrl('')
      }

      const [samplesResult, verificationResult] = await Promise.all([
        supabase.from('provider_work_samples').select('*').eq('provider_user_id', user.user_id).order('created_at', { ascending: false }),
        supabase.from('provider_verifications').select('*').eq('provider_user_id', user.user_id).order('submitted_at', { ascending: false }).limit(1).maybeSingle(),
      ])
      const signedSamples = []
      for (const sample of (samplesResult.data || [])) {
        try {
          const signedUrl = await getSignedStorageUrl('provider-work-samples', sample.image_url)
          signedSamples.push({ ...sample, signedUrl })
        } catch (error) {
          console.error('Failed to load work sample:', error)
          signedSamples.push({ ...sample, signedUrl: '' })
        }
      }
      setSamples(signedSamples)
      setVerification(verificationResult.data || null)

      const { data, error } = await supabase
        .from('bookings')
        .select('*')
        .eq('provider_user_id', user.user_id)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Failed to load provider bookings:', error)
        setBookings([])
      } else {
        setBookings(data || [])
      }

      const { count: unreadCount, error: unreadError } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.user_id)
        .eq('is_read', false)

      if (unreadError) {
        console.error('Failed to load provider unread notifications:', unreadError)
      } else {
        setUnreadNotifications(unreadCount || 0)
      }

      const [availabilityResult, packagesResult, quotesResult, reviewsResult, providerServicesResult, allServicesResult] = await Promise.all([
        supabase.from('provider_availability').select('*').eq('provider_user_id', user.user_id),
        supabase.from('service_packages').select('*').eq('provider_user_id', user.user_id).order('price', { ascending: true }),
        supabase.from('quotes').select('*').eq('provider_user_id', user.user_id).order('created_at', { ascending: false }),
        supabase.from('reviews').select('*').eq('provider_user_id', user.user_id).order('created_at', { ascending: false }).limit(20),
        supabase.from('provider_services').select('*').eq('provider_user_id', user.user_id),
        supabase.from('services').select('*').eq('active', true).not('slug', 'is', null).order('sort_order', { ascending: true }),
      ])

      if (!availabilityResult.error) setAvailability(availabilityResult.data || [])
      if (!packagesResult.error) setPackages(packagesResult.data || [])
      if (!quotesResult.error) setQuotes(quotesResult.data || [])
      if (!reviewsResult.error) setProviderReviews(reviewsResult.data || [])
      if (!providerServicesResult.error) setProviderServices(providerServicesResult.data || [])
      if (!allServicesResult.error) setAllAvailableServices(allServicesResult.data || [])

      try {
        const { data: repData, error: repError } = await supabase.rpc('get_provider_reputation', {
          p_provider_user_id: user.user_id,
        })
        if (repError) {
          console.error('Failed to load provider reputation:', repError)
        } else {
          setReputation(repData || null)
        }
      } catch (error) {
        console.error('Failed to load provider reputation:', error)
      }

      try {
        const { count, error: favError } = await supabase
          .from('favorites')
          .select('id', { count: 'exact', head: true })
          .eq('provider_user_id', user.user_id)
        if (!favError) setFavoriteCount(count || 0)
      } catch (error) {
        console.error('Failed to load favorite count:', error)
      }

      const { data: portfolioData, error: portfolioError } = await supabase
        .from('provider_portfolio_items')
        .select('*')
        .eq('provider_user_id', user.user_id)
        .order('created_at', { ascending: false })

      if (portfolioError) {
        console.error('Failed to load portfolio:', portfolioError)
        setPortfolio([])
      } else {
        const signedPortfolio = []
        for (const item of (portfolioData || [])) {
          try {
            const mainSigned = item.image_url ? await getSignedStorageUrl('provider-portfolio', item.image_url) : ''
            const beforeSigned = item.before_image_url ? await getSignedStorageUrl('provider-portfolio', item.before_image_url) : ''
            const afterSigned = item.after_image_url ? await getSignedStorageUrl('provider-portfolio', item.after_image_url) : ''
            signedPortfolio.push({ ...item, signedUrl: mainSigned, beforeSignedUrl: beforeSigned, afterSignedUrl: afterSigned })
          } catch (error) {
            console.error('Failed to load portfolio item:', error)
            signedPortfolio.push({ ...item, signedUrl: '', beforeSignedUrl: '', afterSignedUrl: '' })
          }
        }
        setPortfolio(signedPortfolio)
      }

      setLoading(false)
    }

    loadProviderBookings()

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadProviderBookings()
      }
    }
    const handleFocus = () => {
      loadProviderBookings()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('focus', handleFocus)

      // Realtime subscription so the provider notification badge updates while
      // the dashboard is already mounted.
      const channelName = `provider-notifications-${user.user_id}`
      const channel = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${user.user_id}`,
          },
          (payload) => {
            const newNotification = payload.new
            if (!newNotification?.id) return
            if (!newNotification.is_read) {
              setUnreadNotifications((current) => current + 1)
            }
          }
        )
        .subscribe((status) => {
          if (
            status === 'SUBSCRIBED' ||
            status === 'CHANNEL_ERROR' ||
            status === 'TIMED_OUT' ||
            status === 'CLOSED'
          ) {
            console.log('[NaijaFix Realtime] Provider notifications subscription:', status)
          }
        })

      return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange)
        window.removeEventListener('focus', handleFocus)
        supabase.removeChannel(channel)
      }
    }, [user])

  const uploadProviderPhoto = async (file) => {
    if (!file || !user?.user_id || !providerProfile) return
    setFeatureLoading(true)
    try {
      const path = await uploadPrivateFile('profile-photos', user.user_id, file)
      const { error } = await supabase.from('providers').update({ avatar_url: path }).eq('user_id', user.user_id)
      if (error) throw error
      setPhotoUrl(await getSignedStorageUrl('profile-photos', path))
      setProviderProfile((current) => ({ ...current, avatar_url: path }))
    } catch (error) { alert('Could not update provider photo: ' + error.message) }
    setFeatureLoading(false)
  }

  const uploadProviderCover = async (file) => {
    if (!file || !user?.user_id || !providerProfile) return
    setFeatureLoading(true)
    try {
      const path = await uploadPrivateFile('provider-media', user.user_id, file)
      const { error } = await supabase.from('providers').update({ cover_image_url: path }).eq('user_id', user.user_id)
      if (error) throw error
      setCoverImageUrl(await getSignedStorageUrl('provider-media', path))
      setProviderProfile((current) => ({ ...current, cover_image_url: path }))
    } catch (error) { alert('Could not update cover image: ' + error.message) }
    setFeatureLoading(false)
  }

  const uploadProviderLogo = async (file) => {
    if (!file || !user?.user_id || !providerProfile) return
    setFeatureLoading(true)
    try {
      const path = await uploadPrivateFile('provider-media', user.user_id, file)
      const { error } = await supabase.from('providers').update({ logo_url: path }).eq('user_id', user.user_id)
      if (error) throw error
      setLogoUrl(await getSignedStorageUrl('provider-media', path))
      setProviderProfile((current) => ({ ...current, logo_url: path }))
    } catch (error) { alert('Could not update logo: ' + error.message) }
    setFeatureLoading(false)
  }

  const uploadPortfolioItem = async () => {
    if (!user?.user_id || featureLoading) return
    const { serviceId, title, description, imageFile } = portfolioForm
    if (!title.trim() || !imageFile) {
      alert('Please provide a title and main image.')
      return
    }

    setFeatureLoading(true)
    try {
      const imagePath = await uploadPrivateFile('provider-portfolio', user.user_id, imageFile)
      let beforePath = null
      let afterPath = null
      if (portfolioForm.beforeFile) {
        beforePath = await uploadPrivateFile('provider-portfolio', user.user_id, portfolioForm.beforeFile)
      }
      if (portfolioForm.afterFile) {
        afterPath = await uploadPrivateFile('provider-portfolio', user.user_id, portfolioForm.afterFile)
      }

      const payload = {
        provider_user_id: user.user_id,
        service_id: serviceId ? Number(serviceId) : null,
        title: title.trim(),
        description: description.trim() || null,
        image_url: imagePath,
        before_image_url: beforePath,
        after_image_url: afterPath,
      }

      const { data, error } = await supabase
        .from('provider_portfolio_items')
        .insert(payload)
        .select('*')
        .single()

      if (error) throw error

      const mainSigned = await getSignedStorageUrl('provider-portfolio', imagePath)
      const beforeSigned = beforePath ? await getSignedStorageUrl('provider-portfolio', beforePath) : ''
      const afterSigned = afterPath ? await getSignedStorageUrl('provider-portfolio', afterPath) : ''
      setPortfolio((current) => [{ ...data, signedUrl: mainSigned, beforeSignedUrl: beforeSigned, afterSignedUrl: afterSigned }, ...current])
      setPortfolioForm({ serviceId: '', title: '', description: '', imageFile: null, beforeFile: null, afterFile: null })
      setPortfolioPreview({ image: '', before: '', after: '' })
      setEditingPortfolioId(null)
      alert('Portfolio item added successfully.')
    } catch (error) {
      alert('Could not add portfolio item: ' + error.message)
    }
    setFeatureLoading(false)
  }

  const startEditingPortfolio = (item) => {
    setEditingPortfolioId(item.id)
    setPortfolioForm({
      serviceId: item.service_id || '',
      title: item.title || '',
      description: item.description || '',
      imageFile: null,
      beforeFile: null,
      afterFile: null,
    })
    setPortfolioPreview({
      image: item.signedUrl || '',
      before: item.beforeSignedUrl || '',
      after: item.afterSignedUrl || '',
    })
  }

  const cancelEditingPortfolio = () => {
    setEditingPortfolioId(null)
    setPortfolioForm({ serviceId: '', title: '', description: '', imageFile: null, beforeFile: null, afterFile: null })
    setPortfolioPreview({ image: '', before: '', after: '' })
  }

  const updatePortfolioItem = async () => {
    if (!user?.user_id || !editingPortfolioId || featureLoading) return
    const { serviceId, title, description, imageFile, beforeFile, afterFile } = portfolioForm
    if (!title.trim()) {
      alert('Please provide a title.')
      return
    }

    setFeatureLoading(true)
    try {
      let imagePath = null
      let beforePath = null
      let afterPath = null

      const existing = portfolio.find((p) => p.id === editingPortfolioId)
      if (existing) {
        imagePath = existing.image_url
        beforePath = existing.before_image_url
        afterPath = existing.after_image_url
      }

      if (imageFile) {
        imagePath = await uploadPrivateFile('provider-portfolio', user.user_id, imageFile)
      }
      if (beforeFile) {
        beforePath = await uploadPrivateFile('provider-portfolio', user.user_id, beforeFile)
      }
      if (afterFile) {
        afterPath = await uploadPrivateFile('provider-portfolio', user.user_id, afterFile)
      }

      const payload = {
        service_id: serviceId ? Number(serviceId) : null,
        title: title.trim(),
        description: description.trim() || null,
        image_url: imagePath,
        before_image_url: beforePath,
        after_image_url: afterPath,
        updated_at: new Date().toISOString(),
      }

      const { data, error } = await supabase
        .from('provider_portfolio_items')
        .update(payload)
        .eq('id', editingPortfolioId)
        .eq('provider_user_id', user.user_id)
        .select('*')
        .single()

      if (error) throw error

      const mainSigned = await getSignedStorageUrl('provider-portfolio', imagePath)
      const beforeSigned = beforePath ? await getSignedStorageUrl('provider-portfolio', beforePath) : ''
      const afterSigned = afterPath ? await getSignedStorageUrl('provider-portfolio', afterPath) : ''
      setPortfolio((current) => current.map((p) => p.id === editingPortfolioId ? { ...data, signedUrl: mainSigned, beforeSignedUrl: beforeSigned, afterSignedUrl: afterSigned } : p))
      cancelEditingPortfolio()
      alert('Portfolio item updated successfully.')
    } catch (error) {
      alert('Could not update portfolio item: ' + error.message)
    }
    setFeatureLoading(false)
  }

  const deletePortfolioItem = async (id) => {
    if (!user?.user_id) return
    setFeatureLoading(true)
    try {
      const { data: item, error: fetchError } = await supabase
        .from('provider_portfolio_items')
        .select('image_url, before_image_url, after_image_url')
        .eq('id', id)
        .eq('provider_user_id', user.user_id)
        .single()

      if (fetchError) throw fetchError

      const pathsToRemove = [item.image_url, item.before_image_url, item.after_image_url].filter(Boolean)
      if (pathsToRemove.length > 0) {
        const { error: storageError } = await supabase.storage
          .from('provider-portfolio')
          .remove(pathsToRemove)
        if (storageError) {
          console.error('Failed to remove portfolio storage files:', storageError)
        }
      }

      const { error } = await supabase
        .from('provider_portfolio_items')
        .delete()
        .eq('id', id)
        .eq('provider_user_id', user.user_id)

      if (error) throw error
      setPortfolio((current) => current.filter((p) => p.id !== id))
      if (editingPortfolioId === id) {
        cancelEditingPortfolio()
      }
    } catch (error) {
      alert('Could not delete portfolio item: ' + error.message)
    }
    setFeatureLoading(false)
  }

  const handlePortfolioFileSelect = (field, event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      alert('File size must be under 5MB.')
      event.target.value = ''
      return
    }
    const allowed = ['image/jpeg', 'image/png', 'image/webp']
    if (!allowed.includes(file.type)) {
      alert('Only JPEG, PNG, and WebP images are allowed.')
      event.target.value = ''
      return
    }
    setPortfolioForm((current) => ({ ...current, [field]: file }))
    setPortfolioPreview((current) => ({ ...current, [field]: URL.createObjectURL(file) }))
  }

  const clearPortfolioFile = (field) => {
    setPortfolioForm((current) => ({ ...current, [field]: null }))
    setPortfolioPreview((current) => {
      const next = { ...current }
      if (field === 'image') next.image = ''
      if (field === 'before') next.before = ''
      if (field === 'after') next.after = ''
      return next
    })
  }

  const providerServiceIds = new Set((providerServices || []).map((ps) => ps.service_id))
  const providerServiceOptions = (allAvailableServices || []).filter((s) => providerServiceIds.has(s.id))

  const submitVerification = async (file) => {
    if (!file || !user?.user_id) return
    setFeatureLoading(true)
    try {
      const path = await uploadPrivateFile('provider-verification-documents', user.user_id, file)
      const { data, error } = await supabase.from('provider_verifications').insert({ provider_user_id: user.user_id, id_document_url: path, status: 'pending' }).select('*').single()
      if (error) throw error
      setVerification(data)

      const { data: adminProfiles } = await supabase
        .from('profiles')
        .select('user_id')
        .eq('role', 'admin')

      if (adminProfiles?.length > 0) {
        const title = 'New verification submitted'
        const message = `${user.name || 'A provider'} has submitted a verification document for review.`

        await Promise.allSettled(
          adminProfiles.map((admin) =>
            supabase.rpc('create_notification', {
              p_user_id: admin.user_id,
              p_type: 'verification',
              p_title: title,
              p_message: message,
            }).catch((notificationError) => {
              console.error('Failed to create verification notification for admin:', notificationError)
            })
          )
        )
      }

      setVerificationDocPreview('')
      setVerificationDocName('')
      setVerificationDocFile(null)
    } catch (error) { alert('Could not submit verification: ' + error.message) }
    setFeatureLoading(false)
  }

  const resubmitVerification = async (file) => {
    if (!file || !user?.user_id || !verification?.id) return
    setFeatureLoading(true)
    try {
      const path = await uploadPrivateFile('provider-verification-documents', user.user_id, file)
      const { data, error } = await supabase.from('provider_verifications').update({ id_document_url: path, status: 'pending', rejection_reason: null, reviewed_at: null, reviewed_by: null, resubmitted_at: new Date().toISOString() }).eq('id', verification.id).eq('provider_user_id', user.user_id).select('*')
      if (error) throw error

      const updatedRow = data?.[0]
      if (!updatedRow || updatedRow.status !== 'pending') {
        throw new Error('Verification update did not apply. Please try again or contact support.')
      }

      setVerification((current) => current ? { ...current, id_document_url: path, status: 'pending', rejection_reason: null, resubmitted_at: updatedRow.resubmitted_at } : null)

      const { data: adminProfiles } = await supabase
        .from('profiles')
        .select('user_id')
        .eq('role', 'admin')

      if (adminProfiles?.length > 0) {
        const title = 'Verification resubmitted'
        const message = `${user.name || 'A provider'} has resubmitted their verification document and it is ready for review.`

        await Promise.allSettled(
          adminProfiles.map((admin) =>
            supabase.rpc('create_notification', {
              p_user_id: admin.user_id,
              p_type: 'verification',
              p_title: title,
              p_message: message,
            }).catch((notificationError) => {
              console.error('Failed to create verification resubmission notification for admin:', notificationError)
            })
          )
        )
      }

      setResubmitDocPreview('')
      setResubmitDocName('')
      setResubmitDocFile(null)
      alert('Verification resubmitted successfully. Your document is now pending review.')
    } catch (error) { alert('Could not resubmit verification: ' + error.message) }
    setFeatureLoading(false)
  }

  const saveAvailability = async () => {
    if (!user?.user_id) return
    setFeatureLoading(true)
    try {
      const rows = []
      let hasError = false
      for (let day = 0; day < 7; day++) {
        const existing = availability.find((a) => a.day_of_week === day)
        const start = (existing?.start_time || '09:00:00').slice(0, 8)
        const end = (existing?.end_time || '17:00:00').slice(0, 8)
        // Validate time range only for available days.
        if (existing?.is_available && start && end && start >= end) {
          alert(`Invalid time range for ${['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][day]}: start time must be before end time.`)
          hasError = true
          break
        }
        rows.push({
          provider_user_id: user.user_id,
          day_of_week: day,
          start_time: existing?.is_available ? start : null,
          end_time: existing?.is_available ? end : null,
          is_available: existing ? existing.is_available : true,
        })
      }
      if (hasError) {
        setFeatureLoading(false)
        return
      }
      const { error } = await supabase.from('provider_availability').upsert(rows, { onConflict: ['provider_user_id', 'day_of_week'] })
      if (error) throw error
      const { data } = await supabase.from('provider_availability').select('*').eq('provider_user_id', user.user_id)
      setAvailability(data || [])
      alert('Availability saved.')
    } catch (error) {
      alert('Could not save availability: ' + error.message)
    }
    setFeatureLoading(false)
  }

  const toggleDayAvailability = (day) => {
    setAvailability((current) => current.map((a) => a.day_of_week === day ? { ...a, is_available: !a.is_available } : a))
  }

  const updateAvailabilityTime = (day, field, value) => {
    setAvailability((current) => current.map((a) => {
      if (a.day_of_week !== day) return a
      // Ensure a row exists for this day even if it was never saved.
      const updated = { ...a }
      if (!updated.day_of_week && updated.day_of_week !== 0) {
        updated.day_of_week = day
        updated.provider_user_id = user?.user_id
        updated.start_time = '09:00:00'
        updated.end_time = '17:00:00'
        updated.is_available = true
      }
      updated[field] = value
      return updated
    }))
  }

  const addPackage = async () => {
    if (!newPackageName.trim() || !newPackagePrice) {
      alert('Please enter package name and price.')
      return
    }
    setFeatureLoading(true)
    const { data, error } = await supabase.from('service_packages').insert({
      provider_user_id: user.user_id,
      name: newPackageName.trim(),
      description: newPackageDescription.trim() || null,
      price: Number(newPackagePrice),
      estimated_duration: newPackageDuration.trim() || null,
      included_services: newPackageIncludedServices.trim() || null,
    }).select('*').single()
    if (error) {
      alert('Could not add package: ' + error.message)
    } else {
      setPackages((current) => [...current, data])
      setNewPackageName('')
      setNewPackageDescription('')
      setNewPackagePrice('')
      setNewPackageDuration('')
      setNewPackageIncludedServices('')
    }
    setFeatureLoading(false)
  }

  const deletePackage = async (id) => {
    setFeatureLoading(true)

    // Guard: do not delete a package that existing bookings still reference.
    // bookings.package_id uses ON DELETE RESTRICT, so a hard delete would
    // fail at the database level. Check first and give a clear message.
    //
    // The check is scoped to the provider's own bookings using the exact
    // same provider_user_id filter that ProviderDashboard already uses to
    // load its bookings (src/App.jsx:5247). A package belongs to the
    // provider, so any booking referencing it has provider_user_id = the
    // package owner. This never exposes another provider's bookings.
    const { count, error: referenceError } = await supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('provider_user_id', user.user_id)
      .eq('package_id', id)

    if (referenceError) {
      console.error('Could not verify booking references:', referenceError)
      alert('Could not verify booking references. Please try again.')
      setFeatureLoading(false)
      return
    }

    if (count > 0) {
      alert(
        'This package cannot be deleted because it is linked to ' +
          count +
          ' existing booking(s).'
      )
      setFeatureLoading(false)
      return
    }

    const { error } = await supabase.from('service_packages').delete().eq('id', id)
    if (error) {
      alert('Could not delete package: ' + error.message)
    } else {
      setPackages((current) => current.filter((p) => p.id !== id))
    }
    setFeatureLoading(false)
  }

  const startEditingPackage = (pkg) => {
    setEditingPackageId(pkg.id)
    setEditPackageName(pkg.name || '')
    setEditPackageDescription(pkg.description || '')
    setEditPackagePrice(pkg.price != null ? String(pkg.price) : '')
    setEditPackageDuration(pkg.estimated_duration || '')
    setEditPackageIncludedServices(pkg.included_services || '')
  }

  const cancelEditingPackage = () => {
    setEditingPackageId(null)
    setEditPackageName('')
    setEditPackageDescription('')
    setEditPackagePrice('')
    setEditPackageDuration('')
    setEditPackageIncludedServices('')
  }

  const updatePackage = async (id) => {
    if (!editPackageName.trim() || !editPackagePrice) {
      alert('Please enter package name and price.')
      return
    }
    setFeatureLoading(true)
    const { data, error } = await supabase.from('service_packages').update({
      name: editPackageName.trim(),
      description: editPackageDescription.trim() || null,
      price: Number(editPackagePrice),
      estimated_duration: editPackageDuration.trim() || null,
      included_services: editPackageIncludedServices.trim() || null,
    }).eq('id', id).select('*').single()
    if (error) {
      alert('Could not update package: ' + error.message)
    } else {
      setPackages((current) => current.map((p) => p.id === id ? data : p))
      cancelEditingPackage()
    }
    setFeatureLoading(false)
  }

  const pendingBookings = bookings.filter(b => String(b.status || 'Pending').toLowerCase() === 'pending')
  const acceptedBookings = bookings.filter(b => String(b.status || '').toLowerCase() === 'accepted')
  const declinedBookings = bookings.filter(b => String(b.status || '').toLowerCase() === 'declined')

  const createProviderProfile = async () => {
    if (!user?.user_id) return
    setFeatureLoading(true)
    try {
      const { data, error } = await supabase
        .from('providers')
        .upsert(
          {
            user_id: user.user_id,
            business_name: user.name || 'My Business',
            category: 'General',
            location: 'Nigeria',
            phone: user.phone || '',
            description: '',
            verified: false,
            rating: null,
            avatar_url: null,
            emergency_available: false,
          },
          { onConflict: 'user_id', ignoreDuplicates: false }
        )
        .select('*')
        .single()

      if (error) throw error
      setProviderProfile(data)
    } catch (error) {
      alert('Could not create provider profile: ' + error.message)
    }
    setFeatureLoading(false)
  }

  return (
    <div className="dash-shell-main" style={{ minHeight: '100vh', background: 'var(--nf-bg)' }}>
      <TopBar
        greeting="Ewizzy"
        name={`Welcome back, ${user?.name?.split(' ')[0] || 'provider'} 👋`}
        subtitle={providerProfile?.business_name || 'Manage your service business'}
        avatarUrl={photoUrl}
        onNotification={onNotifications}
        notificationCount={unreadNotifications}
        actions={
          <button className="dash-btn dash-btn-outline dash-btn-sm" onClick={onConversations}>
            💬 Messages
          </button>
        }
      />

      <main className="dash-shell-content" style={{ paddingBottom: 100 }}>
        {!loading && !providerProfile ? (
          <DashboardCard>
            <div style={{ textAlign: 'center', padding: '20px 0' }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>🏢</div>
              <h3 style={{ marginBottom: 8 }}>Complete Your Provider Profile</h3>
              <p style={{ color: 'var(--nf-text-muted)', marginBottom: 20, maxWidth: 400, margin: '0 auto 20px' }}>
                Set up your business profile to start receiving service requests from customers.
              </p>
              <button
                className="dash-btn dash-btn-primary"
                onClick={createProviderProfile}
                disabled={featureLoading}
              >
                {featureLoading ? 'Creating...' : 'Create Provider Profile'}
              </button>
            </div>
          </DashboardCard>
        ) : (
          <>
            <DashboardCard>
              <div className="dash-profile-header">
                <div className="dash-profile-avatar">
                  {photoUrl ? <img src={photoUrl} alt="Business" /> : providerProfile?.business_name?.charAt(0) || 'P'}
                </div>
                <div className="dash-profile-info">
                  <h3>{providerProfile?.business_name || user?.name || 'Provider'}</h3>
                  <p>{user?.email || ''}</p>
                  {providerProfile?.phone && <p>📞 {providerProfile.phone}</p>}
                  {providerProfile?.category && <p>🏷️ {providerProfile.category}</p>}
                  <StatusBadge status={verification?.status || 'unverified'} />
                </div>
              </div>
                <div className="dash-btn-group">
                  <button className="dash-btn dash-btn-primary dash-btn-full" onClick={onProfile}>
                    My Profile
                  </button>
                  <button className="dash-btn dash-btn-outline dash-btn-full" onClick={startEditingProvider}>
                    Edit Profile
                  </button>
                  <button className="dash-btn dash-btn-outline dash-btn-full" onClick={onNotifications}>
                    Notifications {unreadNotifications > 0 && `(${unreadNotifications})`}
                  </button>
                </div>
            </DashboardCard>

            <StatGrid>
              <StatCard icon="⏳" value={pendingBookings.length} label="Pending" color="yellow" />
              <StatCard icon="✅" value={acceptedBookings.length} label="Accepted" color="green" />
              <StatCard icon="❌" value={declinedBookings.length} label="Declined" color="red" />
              <StatCard icon="⭐" value={providerReviews.length} label="Reviews" color="blue" />
            </StatGrid>

            <DashboardCard>
              <div style={{ textAlign: 'center', padding: '10px 0' }}>
                <p style={{ color: 'var(--nf-text-muted)', fontSize: 13, marginBottom: 12 }}>
                  Need another service? Browse the marketplace as a customer.
                </p>
                 <button className="dash-btn dash-btn-primary dash-btn-full" onClick={onFindService}>
                   🔍 Find a Service
                 </button>
{onFood && (
                   <button className="dash-btn dash-btn-outline dash-btn-full" onClick={onFood} style={{ marginTop: 8 }}>
                     🍽️ Food & Restaurants
                   </button>
                  )}
                  {riderApproved && (
                    <button className="dash-btn dash-btn-outline dash-btn-full" onClick={onRiderDashboard} style={{ marginTop: 8 }}>
                      🏍️ Rider
                    </button>
                  )}
                </div>
            </DashboardCard>

            {reputation && (
              <DashboardCard>
                <h3 style={{ marginBottom: 12 }}>Performance overview</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
                  <div style={{ background: 'var(--nf-bg)', padding: 12, borderRadius: 10 }}>
                    <div style={{ fontWeight: 800, color: 'var(--nf-navy)' }}>{reputation.total_bookings}</div>
                    <div style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>Total requests</div>
                  </div>
                  <div style={{ background: 'var(--nf-bg)', padding: 12, borderRadius: 10 }}>
                    <div style={{ fontWeight: 800, color: 'var(--nf-navy)' }}>{reputation.completed_bookings}</div>
                    <div style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>Completed</div>
                  </div>
                  <div style={{ background: 'var(--nf-bg)', padding: 12, borderRadius: 10 }}>
                    <div style={{ fontWeight: 800, color: 'var(--nf-navy)' }}>{reputation.average_rating || 'New'}</div>
                    <div style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>Avg rating</div>
                  </div>
                  <div style={{ background: 'var(--nf-bg)', padding: 12, borderRadius: 10 }}>
                    <div style={{ fontWeight: 800, color: 'var(--nf-navy)' }}>{favoriteCount}</div>
                    <div style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>Saved by customers</div>
                  </div>
                </div>
                {bookings.reduce((sum, b) => sum + (Number(b.total_price) || 0), 0) > 0 && (
                  <p style={{ marginTop: 12, fontSize: 13, color: 'var(--nf-text-muted)' }}>
                    Booking value: ₦{bookings.reduce((sum, b) => sum + (Number(b.total_price) || 0), 0).toLocaleString()}
                  </p>
                )}
                <p style={{ marginTop: 8, fontSize: 11, color: 'var(--nf-text-muted)' }}>
                  Metrics are calculated from real platform activity. Ewizzy is not yet processing marketplace payments, so this is booking value, not earnings.
                </p>
              </DashboardCard>
            )}

            <SectionHeader label="REVIEWS" title="Customer reviews" />
            {providerReviews.length === 0 ? (
              <div className="dash-card">
                <p style={{ color: 'var(--nf-text-muted)', fontSize: 13 }}>No reviews yet.</p>
              </div>
            ) : (
              providerReviews.map((review) => (
                <div key={review.id} className="dash-card" style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>⭐ {review.rating}/5</strong>
                    <small style={{ color: 'var(--nf-text-muted)' }}>
                      {new Date(review.created_at).toLocaleDateString()}
                    </small>
                  </div>
                  {review.comment && <p style={{ margin: '6px 0 4px', fontSize: 14 }}>{review.comment}</p>}
                  {review.provider_response && (
                    <div style={{ background: 'var(--nf-navy-light)', padding: 8, borderRadius: 6, marginTop: 6 }}>
                      <strong style={{ fontSize: 12 }}>Your response</strong>
                      <p style={{ margin: 0, fontSize: 13 }}>{review.provider_response}</p>
                    </div>
                  )}
                  {review.provider_user_id === user.user_id && (
                    <div style={{ marginTop: 8 }}>
                      {respondingTo === review.id ? (
                        <div>
                          <textarea
                            className="dash-form-textarea"
                            placeholder="Respond to this review..."
                            value={responseText[review.id] ?? review.provider_response ?? ''}
                            onChange={(e) => setResponseText((current) => ({ ...current, [review.id]: e.target.value }))}
                          />
                          <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                            <button
                              className="dash-btn dash-btn-primary dash-btn-sm"
                              disabled={savingResponseId === review.id}
                              onClick={async () => {
                                const body = (responseText[review.id] ?? review.provider_response ?? '').trim()
                                if (!body) {
                                  alert('Please write a response before saving.')
                                  return
                                }
                                setSavingResponseId(review.id)
                                try {
                                  await supabase.rpc('update_review_provider_response', {
                                    p_review_id: review.id,
                                    p_provider_response: body,
                                  })
                                  setProviderReviews((current) =>
                                    current.map((r) =>
                                      r.id === review.id
                                        ? { ...r, provider_response: body, responded_at: new Date().toISOString() }
                                        : r
                                    )
                                  )
                                  setRespondingTo(null)
                                  setResponseText((current) => {
                                    const next = { ...current }
                                    delete next[review.id]
                                    return next
                                  })
                                } catch (error) {
                                  alert('Could not save response: ' + error.message)
                                } finally {
                                  setSavingResponseId(null)
                                }
                              }}
                            >
                              {savingResponseId === review.id ? 'Saving…' : 'Save response'}
                            </button>
                            <button
                              className="dash-btn dash-btn-outline dash-btn-sm"
                              disabled={savingResponseId === review.id}
                              onClick={() => {
                                setRespondingTo(null)
                                setResponseText((current) => {
                                  const next = { ...current }
                                  delete next[review.id]
                                  return next
                                })
                              }}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          className="dash-btn dash-btn-outline dash-btn-sm"
                          style={{ marginTop: 6 }}
                          disabled={savingResponseId === review.id}
                          onClick={() => {
                            setResponseText((current) => ({ ...current, [review.id]: review.provider_response || '' }))
                            setRespondingTo(review.id)
                          }}
                        >
                          {review.provider_response ? 'Edit response' : 'Respond to review'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}

            <Suspense fallback={null}>
          <ImageAdCarousel />
        </Suspense>

            <SectionHeader
              label="SERVICE REQUESTS"
              title="Recent requests"
              action={<button className="dash-btn dash-btn-outline dash-btn-sm" onClick={onBookings}>View all →</button>}
            />
            {loading ? (
              <LoadingState text="Loading requests..." />
            ) : bookings.length === 0 ? (
              <EmptyState
                icon="📅"
                title="No service requests yet"
                description="When customers request your services, they will appear here."
                action={
                  <button className="dash-btn dash-btn-primary" onClick={onConversations}>
                    Message customers
                  </button>
                }
              />
            ) : (
              bookings.slice(0, 5).map((booking) => {
                const status = String(booking.status || 'Pending').toLowerCase()
                const isPending = status === 'pending'
                const isAccepted = status === 'accepted'
                const isOnTheWay = status === 'provider on the way'
                const isInProgress = status === 'in progress'
                return (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    onAccept={isPending ? () => updateBookingStatus(booking.id, 'Accepted') : null}
                    onDecline={isPending ? () => {
                      const reason = window.prompt('Please provide a reason for declining this booking:')
                      if (reason === null) return
                      updateBookingStatus(booking.id, 'Declined', reason.trim() || 'No reason provided')
                    } : null}
                    onProviderOnTheWay={isAccepted ? () => updateBookingStatus(booking.id, 'Provider on the way') : null}
                    onMarkInProgress={isOnTheWay || isAccepted ? () => updateBookingStatus(booking.id, 'In progress') : null}
                    onMarkCompleted={isInProgress || isOnTheWay || isAccepted ? () => updateBookingStatus(booking.id, 'Completed') : null}
                    onAcceptTime={isAccepted && booking.preferred_time && !booking.time_accepted ? () => acceptScheduledTime(booking) : null}
                    onProposeTime={isAccepted && booking.preferred_time && !booking.time_accepted ? (time) => proposeAlternativeTime({ ...booking, proposed_time: time }) : null}
                    proposedTime={proposedTimes[booking.id]}
                    onProposedTimeChange={(value) => setProposedTimes((current) => ({ ...current, [booking.id]: value }))}
                  />
                )
              })
            )}

            <SectionHeader label="BUSINESS PROFILE" title="Your business" />
            <DashboardCard>
              {coverImageUrl && (
                <div style={{ width: '100%', height: 160, borderRadius: 12, overflow: 'hidden', marginBottom: 12, background: 'var(--nf-bg)' }}>
                  <img src={coverImageUrl} alt="Business cover" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
              )}
              {editingProvider ? (
                <div id="provider-edit-form">
                  <div className="dash-form-group">
                    <label className="dash-form-label">Business name</label>
                    <input className="dash-form-input" value={editBusinessName} onChange={(e) => setEditBusinessName(e.target.value)} />
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Description</label>
                    <input className="dash-form-input" value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Category</label>
                    <input className="dash-form-input" value={editCategory} onChange={(e) => setEditCategory(e.target.value)} />
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Location</label>
                    <input className="dash-form-input" value={editLocation} onChange={(e) => setEditLocation(e.target.value)} placeholder="e.g. Rumuola, Port Harcourt" />
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Service Area</label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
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
                        <input className="dash-form-input" value={editCity} onChange={(e) => setEditCity(e.target.value)} placeholder="e.g. Rumuola" />
                      </div>
                    </div>
                    <p style={{ fontSize: 11, color: 'var(--nf-text-muted)', margin: '6px 0 0' }}>
                      Optional. Pick your area manually if GPS is unavailable or inaccurate.
                    </p>
                    <OsmAttribution />
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Coordinates</label>
                    <p style={{ fontSize: 12, color: hasSavedCoordinates({ latitude: editLatitude, longitude: editLongitude }) ? 'var(--nf-success)' : 'var(--nf-text-muted)', margin: '0 0 8px' }}>
                      {hasSavedCoordinates({ latitude: editLatitude, longitude: editLongitude })
                        ? '✓ Location saved'
                        : 'No map location saved yet'}
                    </p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button type="button" className="dash-btn dash-btn-outline dash-btn-sm" onClick={useMyCurrentLocation} disabled={savingProvider || locatingProvider}>
                        {locatingProvider ? 'Locating...' : '📍 Use my current location'}
                      </button>
                    </div>
                    {locationNotice && (
                      <p style={{ fontSize: 12, color: locationNotice.startsWith('✓') ? '#16a34a' : 'var(--nf-text-muted)', margin: '6px 0 0' }}>
                        {locationNotice}
                      </p>
                    )}
                    <p style={{ fontSize: 11, color: 'var(--nf-text-muted)', margin: '6px 0 0' }}>
                      Optional. Tapping "Use my current location" records your device's coordinates so your service area can be shown on the map. This is never shown to customers as raw numbers.
                    </p>
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Phone</label>
                    <input className="dash-form-input" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Emergency available</label>
                    <select className="dash-form-select" value={editEmergencyAvailable ? 'true' : 'false'} onChange={(e) => setEditEmergencyAvailable(e.target.value === 'true')}>
                      <option value="false">No</option>
                      <option value="true">Yes</option>
                    </select>
                  </div>
                  <div className="dash-btn-group">
                    <button className="dash-btn dash-btn-primary" onClick={saveProviderProfile} disabled={savingProvider}>
                      {savingProvider ? 'Saving...' : 'Save'}
                    </button>
                    <button className="dash-btn dash-btn-outline" onClick={() => setEditingProvider(false)} disabled={savingProvider}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="dash-profile-header">
                    <div className="dash-profile-avatar">
                      {logoUrl ? <img src={logoUrl} alt="Logo" /> : photoUrl ? <img src={photoUrl} alt="Business" /> : providerProfile?.business_name?.charAt(0) || 'P'}
                    </div>
                    <div className="dash-profile-info">
                      <h3>{providerProfile?.business_name || 'Business name'}</h3>
                      {providerProfile?.description && <p>{providerProfile.description}</p>}
                      {providerProfile?.category && <p>🛠️ {providerProfile.category}</p>}
                      {providerProfile?.location && <p>📍 {providerProfile.location}</p>}
                      {formatReadablePlace(providerProfile) && (
                        <div>
                          <p>🗺️ Service area: {formatReadablePlace(providerProfile)}</p>
                          <OsmAttribution />
                        </div>
                      )}
                      {providerProfile?.phone && <p>📞 {providerProfile.phone}</p>}
                    </div>
                  </div>
                  <button className="dash-btn dash-btn-outline dash-btn-full" onClick={startEditingProvider}>
                    Edit profile
                  </button>
                </div>
              )}
              <label className="dash-btn dash-btn-outline dash-btn-full" style={{ marginTop: 10 }}>
                {featureLoading ? 'Uploading...' : 'Upload business photo'}
                <input type="file" accept="image/*" hidden disabled={featureLoading} onChange={(event) => uploadProviderPhoto(event.target.files?.[0])} />
              </label>
              <label className="dash-btn dash-btn-outline dash-btn-full" style={{ marginTop: 8 }}>
                {featureLoading ? 'Uploading...' : 'Upload cover image'}
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={featureLoading} onChange={(event) => uploadProviderCover(event.target.files?.[0])} />
              </label>
              <label className="dash-btn dash-btn-outline dash-btn-full" style={{ marginTop: 8 }}>
                {featureLoading ? 'Uploading...' : 'Upload logo'}
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={featureLoading} onChange={(event) => uploadProviderLogo(event.target.files?.[0])} />
              </label>
            </DashboardCard>

            <SectionHeader label="VERIFICATION" title="Identity verification" />
            <DashboardCard>
              <VerificationCard verification={verification} type="provider">
                {verification?.status === 'rejected' && (
                  <div style={{ marginTop: 12 }}>
                    <label className="dash-btn dash-btn-primary dash-btn-full">
                      Resubmit Verification
                      <input type="file" accept="image/*,.pdf" hidden disabled={featureLoading} onChange={(event) => { const f = event.target.files?.[0]; if (f) { setResubmitDocPreview(URL.createObjectURL(f)); setResubmitDocName(f.name); setResubmitDocFile(f); } }} />
                    </label>
                    {resubmitDocPreview && (
                      <DocPreview url={resubmitDocPreview} name={resubmitDocName} onClear={() => { setResubmitDocPreview(''); setResubmitDocName(''); setResubmitDocFile(null); }} />
                    )}
                    {resubmitDocFile && (
                      <button className="dash-btn dash-btn-primary dash-btn-full" onClick={() => resubmitVerification(resubmitDocFile)} disabled={featureLoading}>
                        {featureLoading ? 'Submitting...' : 'Submit new verification'}
                      </button>
                    )}
                  </div>
                )}
                {!verification && (
                  <div style={{ marginTop: 12 }}>
                    <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 10 }}>Verify your identity to build trust with customers.</p>
                    <label className="dash-btn dash-btn-outline dash-btn-full">
                      Verify identity
                      <input type="file" accept="image/*,.pdf" hidden disabled={featureLoading} onChange={(event) => { const f = event.target.files?.[0]; if (f) { setVerificationDocPreview(URL.createObjectURL(f)); setVerificationDocName(f.name); setVerificationDocFile(f); } }} />
                    </label>
                  </div>
                )}
                {verificationDocPreview && verification?.status !== 'rejected' && (
                  <div style={{ marginTop: 12 }}>
                    <DocPreview url={verificationDocPreview} name={verificationDocName} onClear={() => { setVerificationDocPreview(''); setVerificationDocName(''); setVerificationDocFile(null); }} />
                    <button className="dash-btn dash-btn-primary dash-btn-full" onClick={() => submitVerification(verificationDocFile)} disabled={featureLoading}>
                      {featureLoading ? 'Submitting...' : 'Submit verification'}
                    </button>
                  </div>
                )}
                {verification?.id_document_url && !verificationDocPreview && verification?.status !== 'rejected' && (
                  <p style={{ marginTop: 8, fontSize: 13, color: 'var(--nf-navy)' }}>✓ Document submitted</p>
                )}
              </VerificationCard>
            </DashboardCard>

            <SectionHeader label="SERVICES" title="Services you offer" />
            <DashboardCard>
              <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 12 }}>
                Select the services you offer so customers can find you.
              </p>
              <div className="nf-provider-services">
                {allAvailableServices.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--nf-text-muted)' }}>No services available.</p>
                ) : (
                  allAvailableServices.map((service) => {
                    const isSelected = providerServices.some((ps) => ps.service_id === service.id)
                    return (
                      <button
                        key={service.id}
                        className={`nf-service-toggle ${isSelected ? 'nf-service-toggle--active' : ''}`}
                        onClick={async () => {
                          if (featureLoading) return
                          setFeatureLoading(true)
                          try {
                            if (isSelected) {
                              const { error } = await supabase
                                .from('provider_services')
                                .delete()
                                .eq('provider_user_id', user.user_id)
                                .eq('service_id', service.id)
                              if (!error) {
                                setProviderServices((current) => current.filter((ps) => ps.service_id !== service.id))
                              }
                            } else {
                              const { data, error } = await supabase
                                .from('provider_services')
                                .insert({ provider_user_id: user.user_id, service_id: service.id })
                                .select('*')
                                .single()
                              if (!error && data) {
                                setProviderServices((current) => [...current, data])
                              }
                            }
                          } catch (err) {
                            console.error('Failed to update service:', err)
                          }
                          setFeatureLoading(false)
                        }}
                      >
                        {service.name}
                      </button>
                    )
                  })
                )}
              </div>
            </DashboardCard>

            <SectionHeader label="WORK SAMPLES" title="Your work samples" />
            <DashboardCard>
              <div className="dash-form-group">
                <label className="dash-form-label">Caption</label>
                <input className="dash-form-input" value={sampleCaption} onChange={(e) => setSampleCaption(e.target.value)} placeholder="Describe this work sample..." />
              </div>
              <label className="dash-btn dash-btn-outline dash-btn-full" style={{ marginTop: 8 }}>
                {featureLoading ? 'Uploading...' : 'Upload work sample'}
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={featureLoading} onChange={async (event) => {
                  const file = event.target.files?.[0]
                  if (!file || !user?.user_id) return
                  setFeatureLoading(true)
                  try {
                    const path = await uploadPrivateFile('provider-work-samples', user.user_id, file)
                    const { data, error } = await supabase.from('provider_work_samples').insert({ provider_user_id: user.user_id, image_url: path, caption: sampleCaption || null }).select('*').single()
                    if (error) throw error
                    const signedUrl = await getSignedStorageUrl('provider-work-samples', path)
                    setSamples((current) => [{ ...data, signedUrl }, ...current])
                    setSampleCaption('')
                    event.target.value = ''
                    alert('Work sample uploaded.')
                  } catch (err) {
                    alert('Could not upload work sample: ' + err.message)
                  }
                  setFeatureLoading(false)
                }} />
              </label>
              {samples.length > 0 && (
                <div className="sample-grid" style={{ marginTop: 12 }}>
                  {samples.map((sample) => (
                    <div key={sample.id} style={{ background: 'var(--nf-bg)', padding: 10, borderRadius: 10 }}>
                      {sample.signedUrl ? (
                        <img src={sample.signedUrl} alt={sample.caption || 'Work sample'} loading="lazy" />
                      ) : (
                        <div style={{ height: 120, background: 'var(--nf-bg)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--nf-text-muted)', fontSize: 12 }}>No image</div>
                      )}
                      {sample.caption && <p style={{ fontSize: 12, color: 'var(--nf-text-muted)', margin: '4px 0 0' }}>{sample.caption}</p>}
                    </div>
                  ))}
                </div>
              )}
            </DashboardCard>

            <SectionHeader label="PORTFOLIO" title="Portfolio" />

            <DashboardCard>
              {editingPortfolioId ? (
                <div>
                  <h4 style={{ marginBottom: 12 }}>Edit Work Sample</h4>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Service</label>
                    <select
                      className="dash-form-input"
                      value={portfolioForm.serviceId}
                      onChange={(e) => setPortfolioForm((current) => ({ ...current, serviceId: e.target.value }))}
                    >
                      <option value="">Select a service</option>
                      {providerServiceOptions.map((service) => (
                        <option key={service.id} value={service.id}>{service.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Title</label>
                    <input className="dash-form-input" value={portfolioForm.title} onChange={(e) => setPortfolioForm((current) => ({ ...current, title: e.target.value }))} />
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Description</label>
                    <textarea className="dash-form-input" rows={3} value={portfolioForm.description} onChange={(e) => setPortfolioForm((current) => ({ ...current, description: e.target.value }))} />
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Main Image</label>
                    {portfolioPreview.image ? (
                      <div style={{ position: 'relative', display: 'inline-block' }}>
                        <img src={portfolioPreview.image} alt="Preview" style={{ maxHeight: 120, borderRadius: 8, border: '1px solid var(--nf-border)' }} />
                        <button type="button" className="dash-btn dash-btn-outline dash-btn-sm" style={{ marginLeft: 8, position: 'absolute', top: -8, right: -8 }} onClick={() => clearPortfolioFile('image')}>✕</button>
                      </div>
                    ) : (
                      <label className="dash-btn dash-btn-outline dash-btn-full">
                        {featureLoading ? 'Busy...' : 'Choose Main Image'}
                        <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={featureLoading} onChange={(e) => handlePortfolioFileSelect('image', e)} />
                      </label>
                    )}
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Before Image (optional)</label>
                    {portfolioPreview.before ? (
                      <div style={{ position: 'relative', display: 'inline-block' }}>
                        <img src={portfolioPreview.before} alt="Before preview" style={{ maxHeight: 120, borderRadius: 8, border: '1px solid var(--nf-border)' }} />
                        <button type="button" className="dash-btn dash-btn-outline dash-btn-sm" style={{ marginLeft: 8, position: 'absolute', top: -8, right: -8 }} onClick={() => clearPortfolioFile('before')}>✕</button>
                      </div>
                    ) : (
                      <label className="dash-btn dash-btn-outline dash-btn-full">
                        {featureLoading ? 'Busy...' : 'Choose Before Image'}
                        <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={featureLoading} onChange={(e) => handlePortfolioFileSelect('before', e)} />
                      </label>
                    )}
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">After Image (optional)</label>
                    {portfolioPreview.after ? (
                      <div style={{ position: 'relative', display: 'inline-block' }}>
                        <img src={portfolioPreview.after} alt="After preview" style={{ maxHeight: 120, borderRadius: 8, border: '1px solid var(--nf-border)' }} />
                        <button type="button" className="dash-btn dash-btn-outline dash-btn-sm" style={{ marginLeft: 8, position: 'absolute', top: -8, right: -8 }} onClick={() => clearPortfolioFile('after')}>✕</button>
                      </div>
                    ) : (
                      <label className="dash-btn dash-btn-outline dash-btn-full">
                        {featureLoading ? 'Busy...' : 'Choose After Image'}
                        <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={featureLoading} onChange={(e) => handlePortfolioFileSelect('after', e)} />
                      </label>
                    )}
                  </div>
                  <div className="dash-btn-group">
                    <button className="dash-btn dash-btn-primary" onClick={updatePortfolioItem} disabled={featureLoading}>
                      {featureLoading ? 'Saving...' : 'Save Changes'}
                    </button>
                    <button className="dash-btn dash-btn-outline" onClick={cancelEditingPortfolio} disabled={featureLoading}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  {providerServiceOptions.length === 0 && (
                    <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 12 }}>
                      Select the services you offer above before adding work samples.
                    </p>
                  )}
                  <div className="dash-form-group">
                    <label className="dash-form-label">Service</label>
                    <select
                      className="dash-form-input"
                      value={portfolioForm.serviceId}
                      onChange={(e) => setPortfolioForm((current) => ({ ...current, serviceId: e.target.value }))}
                    >
                      <option value="">Select a service</option>
                      {providerServiceOptions.map((service) => (
                        <option key={service.id} value={service.id}>{service.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Title</label>
                    <input className="dash-form-input" value={portfolioForm.title} onChange={(e) => setPortfolioForm((current) => ({ ...current, title: e.target.value }))} placeholder="e.g. Kitchen renovation" />
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Description</label>
                    <textarea className="dash-form-input" rows={3} value={portfolioForm.description} onChange={(e) => setPortfolioForm((current) => ({ ...current, description: e.target.value }))} placeholder="Describe the work done..." />
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Main Image</label>
                    {portfolioPreview.image ? (
                      <div style={{ position: 'relative', display: 'inline-block' }}>
                        <img src={portfolioPreview.image} alt="Preview" style={{ maxHeight: 120, borderRadius: 8, border: '1px solid var(--nf-border)' }} />
                        <button type="button" className="dash-btn dash-btn-outline dash-btn-sm" style={{ marginLeft: 8, position: 'absolute', top: -8, right: -8 }} onClick={() => clearPortfolioFile('image')}>✕</button>
                      </div>
                    ) : (
                      <label className="dash-btn dash-btn-outline dash-btn-full">
                        {featureLoading ? 'Busy...' : 'Choose Main Image'}
                        <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={featureLoading} onChange={(e) => handlePortfolioFileSelect('image', e)} />
                      </label>
                    )}
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Before Image (optional)</label>
                    {portfolioPreview.before ? (
                      <div style={{ position: 'relative', display: 'inline-block' }}>
                        <img src={portfolioPreview.before} alt="Before preview" style={{ maxHeight: 120, borderRadius: 8, border: '1px solid var(--nf-border)' }} />
                        <button type="button" className="dash-btn dash-btn-outline dash-btn-sm" style={{ marginLeft: 8, position: 'absolute', top: -8, right: -8 }} onClick={() => clearPortfolioFile('before')}>✕</button>
                      </div>
                    ) : (
                      <label className="dash-btn dash-btn-outline dash-btn-full">
                        {featureLoading ? 'Busy...' : 'Choose Before Image'}
                        <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={featureLoading} onChange={(e) => handlePortfolioFileSelect('before', e)} />
                      </label>
                    )}
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">After Image (optional)</label>
                    {portfolioPreview.after ? (
                      <div style={{ position: 'relative', display: 'inline-block' }}>
                        <img src={portfolioPreview.after} alt="After preview" style={{ maxHeight: 120, borderRadius: 8, border: '1px solid var(--nf-border)' }} />
                        <button type="button" className="dash-btn dash-btn-outline dash-btn-sm" style={{ marginLeft: 8, position: 'absolute', top: -8, right: -8 }} onClick={() => clearPortfolioFile('after')}>✕</button>
                      </div>
                    ) : (
                      <label className="dash-btn dash-btn-outline dash-btn-full">
                        {featureLoading ? 'Busy...' : 'Choose After Image'}
                        <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={featureLoading} onChange={(e) => handlePortfolioFileSelect('after', e)} />
                      </label>
                    )}
                  </div>
                  <button className="dash-btn dash-btn-primary dash-btn-full" onClick={uploadPortfolioItem} disabled={featureLoading}>
                    {featureLoading ? 'Uploading...' : 'Add Work Sample'}
                  </button>
                </div>
              )}
            </DashboardCard>

            {portfolio.length > 0 && (
              <DashboardCard>
                <h4 style={{ marginBottom: 12 }}>Your Work Samples</h4>
                <div className="sample-grid">
                  {portfolio.map((item) => (
                    <div key={item.id} style={{ background: 'var(--nf-bg)', padding: 10, borderRadius: 10 }}>
                      {item.signedUrl ? (
                        <img src={item.signedUrl} alt={item.title} loading="lazy" />
                      ) : (
                        <div style={{ height: 120, background: 'var(--nf-bg)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--nf-text-muted)', fontSize: 12 }}>No image</div>
                      )}
                      <p style={{ fontWeight: 700, fontSize: 13, margin: '6px 0 2px' }}>{item.title}</p>
                      {item.service_id && (
                        <p style={{ fontSize: 11, color: 'var(--nf-text-muted)', margin: 0 }}>
                          {(allAvailableServices || []).find((s) => s.id === item.service_id)?.name || 'Service'}
                        </p>
                      )}
                      {item.description && <p style={{ fontSize: 12, color: 'var(--nf-text-muted)', margin: '4px 0 0' }}>{item.description}</p>}
                      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                        <button className="dash-btn dash-btn-outline dash-btn-sm" onClick={() => startEditingPortfolio(item)} disabled={featureLoading}>Edit</button>
                        <button className="dash-btn dash-btn-outline dash-btn-sm" style={{ color: '#dc2626', borderColor: '#dc2626' }} onClick={() => deletePortfolioItem(item.id)} disabled={featureLoading}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              </DashboardCard>
            )}

            <SectionHeader label="AVAILABILITY" title="Your availability" />
            <DashboardCard>
              <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 12 }}>
                Set your weekly availability so customers know when you're reachable.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((dayName, index) => {
                  const dayAvailability = availability.find((a) => a.day_of_week === index)
                  const isAvailable = dayAvailability?.is_available ?? true
                  return (
                    <div key={index} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: 'var(--nf-bg)', borderRadius: 8, flexWrap: 'wrap', gap: 8 }}>
                      <span style={{ fontWeight: 600, fontSize: 14 }}>{dayName}</span>
                      <label className="dash-btn dash-btn-outline dash-btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                        <input type="checkbox" checked={isAvailable} onChange={() => toggleDayAvailability(index)} style={{ marginRight: 6 }} />
                        {isAvailable ? 'Available' : 'Unavailable'}
                      </label>
                      {isAvailable && (
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <input
                            type="time"
                            className="dash-form-input"
                            style={{ width: 130 }}
                            value={(dayAvailability?.start_time || '09:00:00').slice(0, 5)}
                            onChange={(e) => updateAvailabilityTime(index, 'start_time', e.target.value + ':00')}
                          />
                          <span style={{ color: 'var(--nf-text-muted)' }}>to</span>
                          <input
                            type="time"
                            className="dash-form-input"
                            style={{ width: 130 }}
                            value={(dayAvailability?.end_time || '17:00:00').slice(0, 5)}
                            onChange={(e) => updateAvailabilityTime(index, 'end_time', e.target.value + ':00')}
                          />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              <button className="dash-btn dash-btn-primary dash-btn-full" onClick={saveAvailability} disabled={featureLoading} style={{ marginTop: 12 }}>
                {featureLoading ? 'Saving...' : 'Save availability'}
              </button>
            </DashboardCard>

            <SectionHeader label="PACKAGES" title="Service packages" />
            <DashboardCard>
              <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 12 }}>
                Create service packages with fixed pricing for customers.
              </p>
              {packages.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                  {packages.map((pkg) => (
                    <div key={pkg.id} style={{ background: 'var(--nf-bg)', padding: 12, borderRadius: 10 }}>
                      {editingPackageId === pkg.id ? (
                        <div>
                          <div className="dash-form-group">
                            <label className="dash-form-label">Package name</label>
                            <input className="dash-form-input" value={editPackageName} onChange={(e) => setEditPackageName(e.target.value)} />
                          </div>
                          <div className="dash-form-group">
                            <label className="dash-form-label">Description</label>
                            <textarea className="dash-form-input" rows={2} value={editPackageDescription} onChange={(e) => setEditPackageDescription(e.target.value)} />
                          </div>
                          <div className="dash-form-group">
                            <label className="dash-form-label">Price (₦)</label>
                            <input className="dash-form-input" type="number" value={editPackagePrice} onChange={(e) => setEditPackagePrice(e.target.value)} />
                          </div>
                          <div className="dash-form-group">
                            <label className="dash-form-label">Duration</label>
                            <input className="dash-form-input" value={editPackageDuration} onChange={(e) => setEditPackageDuration(e.target.value)} placeholder="e.g. 2 hours" />
                          </div>
                          <div className="dash-form-group">
                            <label className="dash-form-label">Included services</label>
                            <input className="dash-form-input" value={editPackageIncludedServices} onChange={(e) => setEditPackageIncludedServices(e.target.value)} placeholder="e.g. Plumbing, Electrical" />
                          </div>
                          <div className="dash-btn-group">
                            <button className="dash-btn dash-btn-primary" onClick={() => updatePackage(pkg.id)} disabled={featureLoading}>Save</button>
                            <button className="dash-btn dash-btn-outline" onClick={cancelEditingPackage} disabled={featureLoading}>Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div>
                              <strong>{pkg.name}</strong>
                              <p style={{ fontSize: 12, color: 'var(--nf-text-muted)', margin: '4px 0' }}>{pkg.description || 'No description'}</p>
                              <p style={{ fontWeight: 800, color: 'var(--nf-navy)' }}>₦{Number(pkg.price).toLocaleString()}</p>
                              {pkg.estimated_duration && <p style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>Duration: {pkg.estimated_duration}</p>}
                              {pkg.included_services && <p style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>Includes: {pkg.included_services}</p>}
                            </div>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button className="dash-btn dash-btn-outline dash-btn-sm" onClick={() => startEditingPackage(pkg)} disabled={featureLoading}>Edit</button>
                              <button className="dash-btn dash-btn-outline dash-btn-sm" style={{ color: '#dc2626', borderColor: '#dc2626' }} onClick={() => deletePackage(pkg.id)} disabled={featureLoading}>Delete</button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input className="dash-form-input" value={newPackageName} onChange={(e) => setNewPackageName(e.target.value)} placeholder="Package name" style={{ flex: 1, minWidth: 120 }} />
                <input className="dash-form-input" value={newPackagePrice} onChange={(e) => setNewPackagePrice(e.target.value)} placeholder="Price (₦)" type="number" style={{ flex: 1, minWidth: 100 }} />
                <input className="dash-form-input" value={newPackageDuration} onChange={(e) => setNewPackageDuration(e.target.value)} placeholder="Duration" style={{ flex: 1, minWidth: 100 }} />
                <button className="dash-btn dash-btn-primary dash-btn-sm" onClick={addPackage} disabled={featureLoading}>Add</button>
              </div>
              <textarea className="dash-form-textarea" value={newPackageDescription} onChange={(e) => setNewPackageDescription(e.target.value)} placeholder="Description (optional)" rows={2} style={{ marginTop: 8 }} />
              <input className="dash-form-input" value={newPackageIncludedServices} onChange={(e) => setNewPackageIncludedServices(e.target.value)} placeholder="Included services (e.g. Plumbing, Electrical)" style={{ marginTop: 8, width: '100%' }} />
            </DashboardCard>

            <SectionHeader label="SEND A QUOTE" title="Send a quote to a customer" />
            <DashboardCard>
              {bookings.filter((b) => String(b.status || '').toLowerCase() !== 'completed' && String(b.status || '').toLowerCase() !== 'cancelled' && String(b.status || '').toLowerCase() !== 'declined').length === 0 ? (
                <EmptyState icon="💰" title="No active bookings" description="Quotes can only be sent for bookings that are still in progress." />
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Booking</label>
                    <select className="dash-form-input" value={quoteForm.bookingId} onChange={(e) => setQuoteForm((current) => ({ ...current, bookingId: e.target.value }))}>
                      <option value="">Select a booking…</option>
                      {bookings.filter((b) => String(b.status || '').toLowerCase() !== 'completed' && String(b.status || '').toLowerCase() !== 'cancelled' && String(b.status || '').toLowerCase() !== 'declined').map((b) => (
                        <option key={b.id} value={b.id}>#{b.id} — {b.service_name || 'Service'} ({b.status})</option>
                      ))}
                    </select>
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Amount (₦)</label>
                    <input className="dash-form-input" type="number" min="1" value={quoteForm.amount} onChange={(e) => setQuoteForm((current) => ({ ...current, amount: e.target.value }))} placeholder="e.g. 25000" />
                  </div>
                  <div className="dash-form-group">
                    <label className="dash-form-label">Description</label>
                    <textarea className="dash-form-textarea" rows={3} value={quoteForm.description} onChange={(e) => setQuoteForm((current) => ({ ...current, description: e.target.value }))} placeholder="Describe the work and what is included…" />
                  </div>
                  <button className="dash-btn dash-btn-primary dash-btn-full" onClick={() => { const booking = bookings.find((b) => b.id === Number(quoteForm.bookingId)); if (booking) createQuote(booking) }} disabled={creatingQuote || !quoteForm.bookingId}>
                    {creatingQuote ? 'Sending…' : 'Send quote'}
                  </button>
                </div>
              )}
            </DashboardCard>

            <SectionHeader label="QUOTES" title="Your quotes" />
            <DashboardCard>
              {quotes.length === 0 ? (
                <EmptyState icon="💰" title="No quotes yet" description="Quotes you send to customers will appear here." />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {quotes.map((quote) => (
                    <div key={quote.id} style={{ background: 'var(--nf-bg)', padding: 12, borderRadius: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>₦{Number(quote.amount).toLocaleString()}</strong>
                        <StatusBadge status={quote.status} />
                      </div>
                      <p style={{ fontSize: 13 }}>{quote.description}</p>
                      <small style={{ color: 'var(--nf-text-muted)' }}>Booking #{quote.booking_id} • {new Date(quote.created_at).toLocaleDateString()}</small>
                    </div>
                  ))}
                </div>
              )}
            </DashboardCard>

            <SectionHeader label="SUPPORT" title="Help and support" />
            <DashboardCard>
              <ReportForm user={user} />
            </DashboardCard>

            <SectionHeader label="MESSAGES" title="Your conversations" />
            <EmptyState
              icon="💬"
              title="Message customers"
              description="Chat with customers who booked your services."
              action={
                <button className="dash-btn dash-btn-primary" onClick={onConversations}>
                  Open messages
                </button>
              }
            />
          </>
        )}

        {onLogout && (
          <DashboardCard>
            <button className="dash-btn dash-btn-danger dash-btn-full" onClick={onLogout}>
              Log out
            </button>
          </DashboardCard>
        )}
      </main>

      <BottomNav
        items={[
          { id: 'home', icon: '🏠', label: 'Home' },
          { id: 'bookings', icon: '📅', label: 'Requests' },
          { id: 'messages', icon: '💬', label: 'Messages' },
          { id: 'notifications', icon: '🔔', label: 'Alerts', badge: unreadNotifications },
          { id: 'profile', icon: '👤', label: 'Profile' },
        ]}
        active="home"
        onChange={(id) => {
          if (id === 'home') window.scrollTo({ top: 0, behavior: 'smooth' })
          else if (id === 'bookings') onBookings()
          else if (id === 'messages') onConversations()
          else if (id === 'notifications') onNotifications()
          else if (id === 'profile') onProfile()
        }}
      />
    </div>
  )
}

function AdminDashboard({ user, onLogout, onHome, onProfile }) {
  const [verifications, setVerifications] = useState([])
  const [customerVerifications, setCustomerVerifications] = useState([])
  const [riderVerifications, setRiderVerifications] = useState([])
  const [reports, setReports] = useState([])
  const [notifications, setNotifications] = useState([])
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [reviews, setReviews] = useState([])
  const [quotes, setQuotes] = useState([])
  const [users, setUsers] = useState([])
  const [providers, setProviders] = useState([])
  const [bookings, setBookings] = useState([])
  const [services, setServices] = useState([])
  const [restaurants, setRestaurants] = useState([])
  const [dispatchBookings, setDispatchBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [verificationLoading, setVerificationLoading] = useState(false)
  const [reportLoading, setReportLoading] = useState(false)
  const [rejectReason, setRejectReason] = useState({})
  const [providerNames, setProviderNames] = useState({})
  const [customerNames, setCustomerNames] = useState({})
  const [riderNames, setRiderNames] = useState({})
  const [riderVerificationsError, setRiderVerificationsError] = useState(null)

  const resolveProviderName = (booking) => {
    if (booking.provider_name) return booking.provider_name
    if (booking.provider_user_id) {
      const provider = providers.find((p) => p.user_id === booking.provider_user_id)
      if (provider?.business_name) return provider.business_name
    }
    // Historical fallback: recover the provider from the deterministic
    // bookings.id -> reviews.booking_id (UNIQUE) -> reviews.provider_user_id
    // -> providers.user_id -> providers.business_name relationship.
    // Safe because reviews.booking_id is unique (one review per booking) and
    // providers.user_id is unique, so this never guesses or assigns the wrong provider.
    const review = (reviews || []).find((r) => r.booking_id === booking.id)
    if (review?.provider_user_id) {
      const provider = providers.find((p) => p.user_id === review.provider_user_id)
      if (provider?.business_name) return provider.business_name
    }
    return 'Unknown'
  }
  const resolveCustomerName = (customerUserId) => {
    if (!customerUserId) return null
    if (customerNames[customerUserId]) return customerNames[customerUserId]
    const profile = (users || []).find((p) => p.user_id === customerUserId)
    return profile?.full_name || null
  }
  const resolveRiderName = (riderId) => {
    if (!riderId) return null
    if (riderNames[riderId]) return riderNames[riderId]
    return null
  }
  const [reporterNames, setReporterNames] = useState({})
  const [reportedNames, setReportedNames] = useState({})
  const [reportStatus, setReportStatus] = useState({})
  const [reportResponse, setReportResponse] = useState({})
  const [reportEvidenceUrls, setReportEvidenceUrls] = useState({})
  const [viewingDocUrl, setViewingDocUrl] = useState('')
  const [viewingEvidenceUrl, setViewingEvidenceUrl] = useState('')
  const [loadingDoc, setLoadingDoc] = useState(false)
  const [serviceImageUploading, setServiceImageUploading] = useState({})
  const [adImageUploading, setAdImageUploading] = useState(false)
  const [ads, setAds] = useState([])
  const [adsLoading, setAdsLoading] = useState(true)
  const [settings, setSettings] = useState(null)
  const [settingsLoading, setSettingsLoading] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)

  const loadAdminDataRef = useRef(null)

  useEffect(() => {
    loadAdminDataRef.current = async () => {
      setLoading(true)

      const [verificationsResult, customerVerificationsResult, riderVerificationsResult, reportsResult, notificationsResult, reviewsResult, quotesResult, usersResult, providersResult, bookingsResult, servicesResult, restaurantsResult, dispatchBookingsResult] = await Promise.all([
        supabase
          .from('provider_verifications')
          .select('*')
          .order('submitted_at', { ascending: false }),
        supabase
          .from('customer_verifications')
          .select('*')
          .order('submitted_at', { ascending: false }),
        supabase
          .from('rider_verifications')
          .select('*')
          .order('submitted_at', { ascending: false }),
        supabase
          .from('support_reports')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('notifications')
          .select('*')
          .eq('user_id', user?.user_id)
          .order('created_at', { ascending: false }),
        supabase
          .from('reviews')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('quotes')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('providers')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('bookings')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('services')
          .select('*')
          .eq('active', true)
          .order('name', { ascending: true }),
        supabase
          .from('restaurants')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('dispatch_bookings')
          .select('*')
          .order('created_at', { ascending: false }),
      ])

      if (verificationsResult.error) {
        console.error('Failed to load verifications:', verificationsResult.error)
      } else {
        setVerifications(verificationsResult.data || [])
        const providerUserIds = [...new Set((verificationsResult.data || []).map((v) => v.provider_user_id))]
        if (providerUserIds.length > 0) {
          const { data: profiles } = await supabase
            .from('profiles')
            .select('user_id, full_name')
            .in('user_id', providerUserIds)
          if (profiles) {
            const names = {}
            profiles.forEach((p) => {
              names[p.user_id] = p.full_name
            })
            setProviderNames(names)
          }
        }
      }

      if (customerVerificationsResult.error) {
        console.error('Failed to load customer verifications:', customerVerificationsResult.error)
      } else {
        setCustomerVerifications(customerVerificationsResult.data || [])
        const customerUserIds = [...new Set((customerVerificationsResult.data || []).map((v) => v.customer_user_id))]
        if (customerUserIds.length > 0) {
          const { data: profiles } = await supabase
            .from('profiles')
            .select('user_id, full_name')
            .in('user_id', customerUserIds)
          if (profiles) {
            const names = {}
            profiles.forEach((p) => {
              names[p.user_id] = p.full_name
            })
            setCustomerNames(names)
          }
        }
      }

      if (riderVerificationsResult.error) {
        console.error('Failed to load rider verifications:', riderVerificationsResult.error)
        setRiderVerificationsError(riderVerificationsResult.error.message)
        setRiderVerifications([])
      } else {
        setRiderVerificationsError(null)
        const riderVerificationsData = riderVerificationsResult.data || []
        setRiderVerifications(riderVerificationsData)
        // Fetch rider names separately to avoid RLS join issues on profiles
        const riderUserIds = [...new Set((riderVerificationsData || []).map((v) => v.rider_user_id))]
        if (riderUserIds.length > 0) {
          const { data: riderProfiles } = await supabase
            .from('profiles')
            .select('user_id, full_name')
            .in('user_id', riderUserIds)
          if (riderProfiles) {
            const names = {}
            riderProfiles.forEach((p) => {
              names[p.user_id] = p.full_name
            })
            setRiderNames(names)
          }
        }
      }

      if (reportsResult.error) {
        console.error('Failed to load reports:', reportsResult.error)
      } else {
        setReports(reportsResult.data || [])
        const reporterUserIds = [...new Set((reportsResult.data || []).map((r) => r.reporter_user_id))]
        if (reporterUserIds.length > 0) {
          const { data: profiles } = await supabase
            .from('profiles')
            .select('user_id, full_name')
            .in('user_id', reporterUserIds)
          if (profiles) {
            const names = {}
            profiles.forEach((p) => {
              names[p.user_id] = p.full_name
            })
            setReporterNames(names)
          }
        }
        // Fetch reported user names (for Provider/Customer issue reports)
        const reportedUserIds = [...new Set((reportsResult.data || []).map((r) => r.reported_user_id).filter(Boolean))]
        if (reportedUserIds.length > 0) {
          const { data: reportedProfiles } = await supabase
            .from('profiles')
            .select('user_id, full_name')
            .in('user_id', reportedUserIds)
          if (reportedProfiles) {
            const reportedNamesMap = {}
            reportedProfiles.forEach((p) => {
              reportedNamesMap[p.user_id] = p.full_name
            })
            // Also check providers table for business names
            const { data: reportedProviders } = await supabase
              .from('providers')
              .select('user_id, business_name')
              .in('user_id', reportedUserIds)
            if (reportedProviders) {
              reportedProviders.forEach((p) => {
                if (p.business_name) reportedNamesMap[p.user_id] = p.business_name
              })
            }
            setReportedNames(reportedNamesMap)
          }
        }
        // Load evidence image URLs for reports that have evidence_path
        const reportsWithEvidence = (reportsResult.data || []).filter((r) => r.evidence_path)
        if (reportsWithEvidence.length > 0) {
          const evidenceUrls = {}
          for (const report of reportsWithEvidence) {
            try {
              const signedUrl = await getSignedStorageUrl('booking-photos', report.evidence_path)
              evidenceUrls[report.id] = signedUrl
            } catch (error) {
              console.error(`Failed to load evidence for report ${report.id}:`, error)
            }
          }
          setReportEvidenceUrls(evidenceUrls)
        }
      }

      if (notificationsResult.error) {
        console.error('Failed to load admin notifications:', notificationsResult.error)
      } else {
        setNotifications(notificationsResult.data || [])
        setUnreadNotifications((notificationsResult.data || []).filter((n) => !n.is_read).length)
      }

      if (reviewsResult.error) {
        console.error('Failed to load reviews:', reviewsResult.error)
      } else {
        const reviewList = reviewsResult.data || []
        setReviews(reviewList)

        // Resolve the reviewer from the authoritative profiles table:
        //   reviews.customer_user_id -> profiles.user_id -> profiles.full_name
        // customer_verifications is deliberately NOT used here: most reviewers
        // never submit one, so relying on it left those reviews showing
        // "Unknown". profiles.user_id is the Supabase auth user id for BOTH
        // email-created and phone-OTP customers, so this resolves either.
        // The already-loaded profiles result is reused; the extra query is only
        // a fallback for ids missing from it.
        const profileNames = {}
        const profileRows = usersResult.data || []
        profileRows.forEach((profile) => {
          if (profile?.user_id && profile?.full_name) {
            profileNames[profile.user_id] = profile.full_name
          }
        })

        const reviewCustomerIds = [
          ...new Set(reviewList.map((review) => review.customer_user_id).filter(Boolean)),
        ]
        if (reviewCustomerIds.length > 0) {
          const unresolvedIds = reviewCustomerIds.filter((id) => !profileNames[id])
          if (unresolvedIds.length > 0) {
            const { data: missingProfiles } = await supabase
              .from('profiles')
              .select('user_id, full_name')
              .in('user_id', unresolvedIds)
            const missingRows = missingProfiles || []
            missingRows.forEach((profile) => {
              if (profile?.user_id && profile?.full_name) {
                profileNames[profile.user_id] = profile.full_name
              }
            })
          }

          setCustomerNames((current) => {
            const merged = { ...current }
            reviewCustomerIds.forEach((id) => {
              if (profileNames[id]) merged[id] = profileNames[id]
            })
            return merged
          })
        }
      }

      if (quotesResult.error) {
        console.error('Failed to load quotes:', quotesResult.error)
      } else {
        setQuotes(quotesResult.data || [])
      }

      if (usersResult.error) {
        console.error('Failed to load users:', usersResult.error)
      } else {
        setUsers(usersResult.data || [])
      }

      if (providersResult.error) {
        console.error('Failed to load providers:', providersResult.error)
      } else {
        const providerList = providersResult.data || []
        setProviders(providerList)
        // Build the admin name map from the authoritative providers table so
        // that reviews and quotes can resolve every provider, including ones
        // that have no provider_verifications row.
        const providerNamesMap = {}
        providerList.forEach((p) => {
          if (p.user_id && p.business_name) {
            providerNamesMap[p.user_id] = p.business_name
          }
        })
        setProviderNames(providerNamesMap)
      }

      if (bookingsResult.error) {
        console.error('Failed to load bookings:', bookingsResult.error)
      } else {
        setBookings(bookingsResult.data || [])
      }

if (servicesResult.error) {
          console.error('Failed to load services:', servicesResult.error)
        } else {
          setServices(dedupeServices(servicesResult.data || []))
        }

if (restaurantsResult.error) {
          console.error('Failed to load restaurants:', restaurantsResult.error)
        } else {
          setRestaurants(restaurantsResult.data || [])
        }

        if (dispatchBookingsResult.error) {
          console.error('Failed to load dispatch bookings:', dispatchBookingsResult.error)
        } else {
          setDispatchBookings(dispatchBookingsResult.data || [])
        }

        setLoading(false)
    }

    loadAdminDataRef.current()

    const loadAds = async () => {
      setAdsLoading(true)
      try {
        const { data, error } = await supabase
          .from('advertisements')
          .select('*')
          .order('sort_order', { ascending: true })

        if (error) throw error
        setAds(data || [])
      } catch (err) {
        console.error('Failed to load ads:', err)
      } finally {
        setAdsLoading(false)
      }
    }

    loadAds()
  }, [user])

  // Realtime subscription for admin notifications so new alerts appear
  // without refreshing the dashboard.
  useEffect(() => {
    if (!user?.user_id) {
      return
    }

    const channelName = `admin-notifications-${user.user_id}`
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.user_id}`,
        },
        (payload) => {
          const newNotification = payload.new
          if (!newNotification?.id) return
          setNotifications((current) => {
            if (current.some((n) => n.id === newNotification.id)) return current
            return [newNotification, ...current]
          })
          if (!newNotification.is_read) {
            setUnreadNotifications((current) => current + 1)
          }
        }
      )
      .subscribe((status) => {
        if (
          status === 'SUBSCRIBED' ||
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          console.log('[NaijaFix Realtime] Admin notifications subscription:', status)
        }
      })

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user?.user_id])

  const uploadServiceImage = async (serviceId, file) => {
    if (!file || !user?.user_id) return
    setServiceImageUploading((current) => ({ ...current, [serviceId]: true }))
    try {
      const path = await uploadPrivateFile('service-images', 'admin', file)
      const { error } = await supabase.from('services').update({ image_url: path }).eq('id', serviceId)
      if (error) throw error
      setServices((current) => current.map((s) => s.id === serviceId ? { ...s, image_url: path } : s))
    } catch (err) {
      alert('Could not upload service image: ' + err.message)
    }
    setServiceImageUploading((current) => ({ ...current, [serviceId]: false }))
  }

  const removeServiceImage = async (serviceId) => {
    if (!user?.user_id) return
    try {
      const { error } = await supabase.from('services').update({ image_url: null }).eq('id', serviceId)
      if (error) throw error
      setServices((current) => current.map((s) => s.id === serviceId ? { ...s, image_url: null } : s))
    } catch (err) {
      alert('Could not remove service image: ' + err.message)
    }
  }

  const createAd = async () => {
    if (!user?.user_id) return
    setAdImageUploading(true)
    try {
      const title = window.prompt('Ad title:')
      if (!title) { setAdImageUploading(false); return }
      const description = window.prompt('Ad description:') || ''
      const ctaText = window.prompt('Call-to-action text:') || ''
      const { data, error } = await supabase.from('advertisements').insert({
        title,
        description,
        cta_text: ctaText,
        label: 'Sponsored',
        position: 'inline',
        sort_order: ads.length,
        active: true,
      }).select('*').single()
      if (error) throw error
      setAds((current) => [...current, data])
    } catch (err) {
      alert('Could not create ad: ' + err.message)
    }
    setAdImageUploading(false)
  }

  const toggleAdStatus = async (adId, currentStatus) => {
    try {
      const { error } = await supabase.from('advertisements').update({ active: !currentStatus }).eq('id', adId)
      if (error) throw error
      setAds((current) => current.map((a) => a.id === adId ? { ...a, active: !currentStatus } : a))
    } catch (err) {
      alert('Could not update ad: ' + err.message)
    }
  }

  const deleteAd = async (adId) => {
    try {
      const { error } = await supabase.from('advertisements').delete().eq('id', adId)
      if (error) throw error
      setAds((current) => current.filter((a) => a.id !== adId))
    } catch (err) {
      alert('Could not delete ad: ' + err.message)
    }
  }

  const uploadAdImage = async (adId, file) => {
    if (!file || !user?.user_id) return
    setAdImageUploading(true)
    try {
      const path = await uploadPrivateFile('ad-images', 'admin', file)
      const { error } = await supabase.from('advertisements').update({ image_url: path }).eq('id', adId)
      if (error) throw error
      setAds((current) => current.map((a) => a.id === adId ? { ...a, image_url: path } : a))
    } catch (err) {
      alert('Could not upload ad image: ' + err.message)
    }
    setAdImageUploading(false)
  }

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadAdminDataRef.current?.()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  const updateVerification = async (verificationId, newStatus) => {
    if (verificationLoading) return
    setVerificationLoading(true)

    const updates = {
      status: newStatus,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user.user_id,
    }

    if (newStatus === 'rejected') {
      const reason = rejectReason[verificationId]?.trim()
      if (!reason) {
        alert('Please provide a rejection reason.')
        setVerificationLoading(false)
        return
      }
      updates.rejection_reason = reason
    }

    const { error } = await supabase
      .from('provider_verifications')
      .update(updates)
      .eq('id', verificationId)

    if (error) {
      console.error('Failed to update verification:', error)
      alert('Could not update verification: ' + error.message)
      setVerificationLoading(false)
      return
    }

    const verification = verifications.find((v) => v.id === verificationId)
    if (verification?.provider_user_id) {
      const title = newStatus === 'approved' ? 'Verification approved' : 'Verification rejected'
      const message = newStatus === 'approved'
        ? 'Your provider verification has been approved.'
        : `Your provider verification was rejected. Reason: ${updates.rejection_reason || 'Not provided'}`

      const { error: notificationError } = await supabase.rpc('create_verification_notification', {
        p_user_id: verification.provider_user_id,
        p_type: newStatus,
        p_title: title,
        p_message: message,
      })

      if (notificationError) {
        console.error('Failed to create verification notification:', notificationError)
      }
    }

    setVerifications((current) =>
      current.map((v) =>
        v.id === verificationId ? { ...v, ...updates } : v
      )
    )
    setRejectReason((current) => {
      const next = { ...current }
      delete next[verificationId]
      return next
    })

    setVerificationLoading(false)
  }

  const updateReport = async (reportId) => {
    if (reportLoading) return
    const newStatus = reportStatus[reportId]
    const response = reportResponse[reportId]?.trim()

    if (!newStatus && !response && response !== '') {
      return
    }

    setReportLoading(true)

    const updates = {
      admin_response: response || null,
    }

    if (newStatus) {
      updates.status = newStatus
    }

    if (newStatus === 'resolved' || newStatus === 'closed') {
      updates.resolved_at = new Date().toISOString()
    }

    const { error } = await supabase
      .from('support_reports')
      .update(updates)
      .eq('id', reportId)

    if (error) {
      console.error('Failed to update report:', error)
      alert('Could not update report: ' + error.message)
    } else {
      setReports((current) =>
        current.map((r) =>
          r.id === reportId ? { ...r, ...updates } : r
        )
      )

      const report = reports.find((r) => r.id === reportId)
      if (report?.reporter_user_id) {
        const title = 'Support report updated'
        const message = newStatus
          ? `Your support report has been updated to ${newStatus}.`
          : 'An admin has responded to your support report.'

        try {
          const { error: notificationError } = await supabase.rpc('create_notification', {
            p_user_id: report.reporter_user_id,
            p_type: 'support_update',
            p_title: title,
            p_message: message,
          })

          if (notificationError) {
            console.error('Failed to create support report notification:', notificationError)
          }
        } catch (notificationError) {
          console.error('Failed to create support report notification:', notificationError)
        }
      }
    }

    setReportLoading(false)
  }

  const updateCustomerVerification = async (verificationId, newStatus) => {
    if (verificationLoading) return
    setVerificationLoading(true)

    const updates = {
      status: newStatus,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user.user_id,
    }

    if (newStatus === 'rejected') {
      const reason = rejectReason[verificationId]?.trim()
      if (!reason) {
        alert('Please provide a rejection reason.')
        setVerificationLoading(false)
        return
      }
      updates.rejection_reason = reason
    }

    const { error } = await supabase
      .from('customer_verifications')
      .update(updates)
      .eq('id', verificationId)

    if (error) {
      console.error('Failed to update customer verification:', error)
      alert('Could not update verification: ' + error.message)
      setVerificationLoading(false)
      return
    }

    const verification = customerVerifications.find((v) => v.id === verificationId)
    if (verification?.customer_user_id) {
      const title = newStatus === 'approved' ? 'Identity verification approved' : 'Identity verification rejected'
      const message = newStatus === 'approved'
        ? 'Your Ewizzy identity verification has been approved.'
        : `Your identity verification was rejected. Reason: ${updates.rejection_reason || 'Not provided'}`

      const { error: notificationError } = await supabase.rpc('create_notification', {
        p_user_id: verification.customer_user_id,
        p_type: newStatus,
        p_title: title,
        p_message: message,
      })

      if (notificationError) {
        console.error('Failed to create customer verification notification:', notificationError)
      }
    }

    setCustomerVerifications((current) =>
      current.map((v) =>
        v.id === verificationId ? { ...v, ...updates } : v
      )
    )
    setRejectReason((current) => {
      const next = { ...current }
      delete next[verificationId]
      return next
    })

    setVerificationLoading(false)
  }

  const markReportsAsViewed = useCallback(async () => {
    const unviewedReports = reports.filter((r) => !r.viewed_by_admin)
    if (unviewedReports.length === 0) return

    const unviewedIds = unviewedReports.map((r) => r.id)

    try {
      const { error } = await supabase
        .from('support_reports')
        .update({ viewed_by_admin: true })
        .in('id', unviewedIds)

      if (error) {
        console.error('Failed to mark reports as viewed:', error)
        return
      }

      setReports((current) =>
        current.map((r) =>
          unviewedIds.includes(r.id) ? { ...r, viewed_by_admin: true } : r
        )
      )
    } catch (err) {
      console.error('Unexpected error marking reports as viewed:', err)
    }
  }, [reports])

  const markDispatchNotificationsAsRead = useCallback(async () => {
    const unreadIds = notifications
      .filter((n) => !n.is_read && n.type === 'dispatch')
      .map((n) => n.id)
    if (unreadIds.length === 0) return
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .in('id', unreadIds)
        .eq('user_id', user?.user_id)
      if (error) {
        console.error('Failed to mark dispatch notifications as read:', error)
        return
      }
      setNotifications((current) =>
        current.map((n) => (unreadIds.includes(n.id) ? { ...n, is_read: true } : n))
      )
      setUnreadNotifications((current) => Math.max(0, current - unreadIds.length))
    } catch (err) {
      console.error('Unexpected error marking dispatch notifications as read:', err)
    }
  }, [notifications, user])
  const markNotificationsAsRead = useCallback(async () => {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id)
    if (unreadIds.length === 0) return

    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .in('id', unreadIds)
        .eq('user_id', user?.user_id)

      if (error) {
        console.error('Failed to mark notifications as read:', error)
        return
      }

      setNotifications((current) =>
        current.map((n) =>
          unreadIds.includes(n.id) ? { ...n, is_read: true } : n
        )
      )
      setUnreadNotifications(0)
    } catch (err) {
      console.error('Unexpected error marking notifications as read:', err)
    }
  }, [notifications, user])

  const [activeTab, setActiveTab] = useState('overview')

  const loadSettings = useCallback(async () => {
    setSettingsLoading(true)
    try {
      const { data, error } = await supabase
        .from('marketplace_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle()
      if (error) {
        console.error('Failed to load marketplace settings:', error)
      } else {
        setSettings(data || null)
      }
    } catch (error) {
      console.error('Failed to load marketplace settings:', error)
    }
    setSettingsLoading(false)
  }, [setSettings, setSettingsLoading])

  const saveSettings = async () => {
    if (!settings) return
    setSavingSettings(true)
    try {
      const { error } = await supabase
        .from('marketplace_settings')
        .update({
          service_commission_percent: Number(settings.service_commission_percent) || 0,
          restaurant_commission_percent: Number(settings.restaurant_commission_percent) || 0,
          delivery_margin_percent: Number(settings.delivery_margin_percent) || 0,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1)
      if (error) {
        alert('Could not save marketplace settings: ' + error.message)
      } else {
        alert('Marketplace settings saved.')
        loadSettings()
      }
    } catch (error) {
      alert('Could not save marketplace settings: ' + (error?.message || 'Unknown error'))
    }
    setSavingSettings(false)
  }

  const handleTabChange = useCallback((tabId) => {
    setActiveTab(tabId)
    if (tabId === 'support-reports') {
      setTimeout(() => markReportsAsViewed(), 0)
    } else if (tabId === 'notifications') {
      setTimeout(() => markNotificationsAsRead(), 0)
    } else if (tabId === 'dispatches') {
      setTimeout(() => markDispatchNotificationsAsRead(), 0)
    } else if (tabId === 'settings') {
      setTimeout(() => loadSettings(), 0)
    }
  }, [markReportsAsViewed, markNotificationsAsRead, markDispatchNotificationsAsRead, loadSettings])

  const updateRiderVerification = async (verificationId, newStatus) => {
    if (verificationLoading) return
    if (!user || user.role !== 'admin') {
      alert('Only an admin can approve or reject rider verifications.')
      setVerificationLoading(false)
      return
    }
    setVerificationLoading(true)

    const updates = {
      status: newStatus,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user.user_id,
    }

    if (newStatus === 'rejected') {
      const reason = rejectReason[verificationId]?.trim()
      if (!reason) {
        alert('Please provide a rejection reason.')
        setVerificationLoading(false)
        return
      }
      updates.rejection_reason = reason
    }

    const { error } = await supabase
      .from('rider_verifications')
      .update(updates)
      .eq('id', verificationId)

    if (error) {
      console.error('Failed to update rider verification:', error)
      alert('Could not update rider verification: ' + error.message)
      setVerificationLoading(false)
      return
    }

    const verification = riderVerifications.find((v) => v.id === verificationId)
    if (verification?.rider_user_id) {
      const title = newStatus === 'approved' ? 'Rider verification approved' : 'Rider verification rejected'
      const message = newStatus === 'approved'
        ? 'Your Ewizzy rider account is verified. You can now receive delivery requests.'
        : `Your rider verification was rejected. Reason: ${updates.rejection_reason || 'Not provided'}`

      const { error: notificationError } = await supabase.rpc('create_notification', {
        p_user_id: verification.rider_user_id,
        p_type: newStatus,
        p_title: title,
        p_message: message,
      })

      if (notificationError) {
        console.error('Failed to create rider verification notification:', notificationError)
      }
    }

    setRiderVerifications((current) =>
      current.map((v) =>
        v.id === verificationId ? { ...v, ...updates } : v
      )
    )

    setVerificationLoading(false)
  }

  const toggleRestaurantActive = async (restaurantId, newActiveStatus) => {
    if (savingSettings) return
    setSavingSettings(true)

    try {
      const { error } = await supabase
        .from('restaurants')
        .update({ is_active: newActiveStatus })
        .eq('id', restaurantId)

      if (error) {
        console.error('Failed to update restaurant status:', error)
        alert('Could not update restaurant status: ' + error.message)
        setSavingSettings(false)
        return
      }

      setRestaurants((current) =>
        current.map((r) =>
          r.id === restaurantId ? { ...r, is_active: newActiveStatus } : r
        )
      )

      const restaurant = restaurants.find((r) => r.id === restaurantId)
      if (restaurant?.owner_user_id) {
        const title = newActiveStatus ? 'Restaurant activated' : 'Restaurant deactivated'
        const message = newActiveStatus
          ? 'Your restaurant has been activated and is now visible to customers.'
          : 'Your restaurant has been deactivated and is no longer visible to customers.'

        try {
          const { error: notificationError } = await supabase.rpc('create_notification', {
            p_user_id: restaurant.owner_user_id,
            p_type: newActiveStatus ? 'approved' : 'rejected',
            p_title: title,
            p_message: message,
          })

          if (notificationError) {
            console.error('Failed to create restaurant status notification:', notificationError)
          }
        } catch (notificationError) {
          console.error('Failed to create restaurant status notification:', notificationError)
        }
      }
    } catch (err) {
      console.error('Unexpected error updating restaurant status:', err)
      alert('Something went wrong: ' + (err?.message || 'Unknown error'))
    }

    setSavingSettings(false)
  }

  const openVerificationDocument = async (path, type) => {
    if (!path) return
    setLoadingDoc(true)
    try {
      const bucket =
        type === 'customer'
          ? 'customer-verification-documents'
          : type === 'rider'
          ? 'rider-verification-documents'
          : 'provider-verification-documents'
      const signedUrl = await getSignedStorageUrl(bucket, path)
      setViewingDocUrl(signedUrl)
    } catch (error) {
      console.error('Could not load verification document:', error)
      alert('Could not load document: ' + (error?.message || 'Unknown error'))
    }
    setLoadingDoc(false)
  }

  const closeVerificationDocument = () => {
    setViewingDocUrl('')
  }

  const pendingProvider = verifications.filter(v => v.status === 'pending').length
  const pendingCustomer = customerVerifications.filter(v => v.status === 'pending').length
  const pendingRider = riderVerifications.filter(v => v.status === 'pending').length
  const openReports = reports.filter(r => r.status === 'open' || r.status === 'in_review').length

  const tabs = [
    { id: 'overview', icon: '📊', label: 'Overview' },
    { id: 'analytics', icon: '📈', label: 'Analytics' },
    { id: 'users', icon: '👥', label: 'Users' },
    { id: 'providers', icon: '🛠️', label: 'Providers' },
    { id: 'bookings', icon: '📅', label: 'Bookings' },
    { id: 'services', icon: '🏷️', label: 'Services' },
    { id: 'restaurants', icon: '🏪', label: 'Restaurants' },
    { id: 'ads', icon: '📢', label: 'Ads' },
    { id: 'settings', icon: '⚙️', label: 'Settings' },
    { id: 'provider-verifications', icon: '🪪', label: 'Providers', badge: pendingProvider },
    { id: 'customer-verifications', icon: '🆔', label: 'Customers', badge: pendingCustomer },
    { id: 'rider-verifications', icon: '🏍️', label: 'Riders', badge: pendingRider },
    { id: 'support-reports', icon: '📋', label: 'Reports', badge: openReports },
    { id: 'reviews', icon: '⭐', label: 'Reviews' },
{ id: 'quotes', icon: '💰', label: 'Quotes' },
       { id: 'dispatches', icon: '🚚', label: 'Dispatches', badge: notifications.filter((n) => !n.is_read && n.type === 'dispatch').length },
      { id: 'notifications', icon: '🔔', label: 'Alerts', badge: unreadNotifications },
  ]

  // Admin analytics computed from existing platform data.
  const totalUsers = users.length
  const totalProviders = providers.length
  const totalBookings = bookings.length
  const completedBookings = bookings.filter(b => String(b.status || '').toLowerCase() === 'completed').length
  const pendingBookingsCount = bookings.filter(b => String(b.status || '').toLowerCase() === 'pending').length
  const acceptedBookingsCount = bookings.filter(b => String(b.status || '').toLowerCase() === 'accepted').length
  const declinedBookingsCount = bookings.filter(b => String(b.status || '').toLowerCase() === 'declined').length
  const cancelledBookingsCount = bookings.filter(b => String(b.status || '').toLowerCase() === 'cancelled').length
  const inProgressBookingsCount = bookings.filter(b => String(b.status || '').toLowerCase() === 'in progress').length
  const onTheWayBookingsCount = bookings.filter(b => String(b.status || '').toLowerCase() === 'provider on the way').length
  const emergencyBookingsCount = bookings.filter(b => b.emergency).length
  const totalServices = services.length
  const totalReviews = reviews.length
  const totalQuotes = quotes.length
  const totalDispatches = dispatchBookings.length
  const pendingDispatches = dispatchBookings.filter((d) => d.status === 'pending' || d.status === 'searching_for_rider').length
  const acceptedDispatches = dispatchBookings.filter((d) => d.status === 'accepted').length
  const activeDispatches = dispatchBookings.filter((d) => ['picked_up', 'in_transit'].includes(d.status)).length
  const completedDispatches = dispatchBookings.filter((d) => d.status === 'delivered').length
  const approvedProviderVerifications = verifications.filter(v => v.status === 'approved').length
  const approvedCustomerVerifications = customerVerifications.filter(v => v.status === 'approved').length
  const emergencyProvidersCount = providers.filter(p => p.emergency_available).length
  const verifiedProvidersCount = providers.filter(p => p.verified).length

  const renderVerificationCard = (verification, names, type) => {
    const reviewAction = (newStatus) => {
      if (type === 'provider') return updateVerification(verification.id, newStatus)
      if (type === 'rider') return updateRiderVerification(verification.id, newStatus)
      return updateCustomerVerification(verification.id, newStatus)
    }

    return (
    <div className="dash-card dash-verification-card" key={`${type}-${verification.id}`}>
      <div className="dash-verification-header">
        <h4>{names[type === 'provider' ? verification.provider_user_id : type === 'rider' ? verification.rider_user_id : verification.customer_user_id] || 'Unknown user'}</h4>
        <div className="dash-verification-badges">
          <StatusBadge status={verification.status} />
          {verification.resubmitted_at && <span className="dash-resubmit-badge">Resubmitted</span>}
        </div>
      </div>
      <div className="dash-verification-body">
        <p><strong>Submitted:</strong> {verification.submitted_at ? new Date(verification.submitted_at).toLocaleString() : 'N/A'}</p>
        {verification.resubmitted_at && <p><strong>Resubmitted:</strong> {new Date(verification.resubmitted_at).toLocaleString()}</p>}
        {verification.rejection_reason && <p className="dash-rejection-reason"><strong>Reason:</strong> {verification.rejection_reason}</p>}
        {type === 'rider' && verification.emergency_contact_name && (
          <p><strong>Emergency contact:</strong> {verification.emergency_contact_name} ({verification.emergency_contact_phone || 'no phone'})</p>
        )}
        {verification.id_document_url && (
          <button type="button" className="dash-btn dash-btn-outline dash-btn-sm" onClick={() => openVerificationDocument(verification.id_document_url, type)} disabled={loadingDoc}>
            {loadingDoc ? 'Loading...' : 'View document'}
          </button>
        )}
        {verification.id_document_path && (
          <button type="button" className="dash-btn dash-btn-outline dash-btn-sm" onClick={() => openVerificationDocument(verification.id_document_path, type)} disabled={loadingDoc}>
            {loadingDoc ? 'Loading...' : 'View rider ID'}
          </button>
        )}
      </div>
      {verification.status === 'pending' && (
        <div className="dash-report-actions">
          <input
            className="dash-form-input"
            placeholder="Rejection reason (required if rejecting)"
            value={rejectReason[verification.id] || ''}
            onChange={(e) => setRejectReason((current) => ({ ...current, [verification.id]: e.target.value }))}
          />
          <div className="dash-btn-group">
            <button type="button" className="dash-btn dash-btn-primary" onClick={() => reviewAction('approved')} disabled={verificationLoading}>
              {verificationLoading ? 'Updating...' : 'Approve'}
            </button>
            <button type="button" className="dash-btn dash-btn-danger" onClick={() => reviewAction('rejected')} disabled={verificationLoading}>
              Reject
            </button>
          </div>
        </div>
      )}
    </div>
    )
  }

  return (
    <>
      <DashboardShell
        sidebar={
          <AdminSidebar
            active={activeTab}
            onChange={setActiveTab}
            stats={{ pendingProvider, pendingCustomer, pendingRider, openReports, unreadNotifications, onLogout }}
          />
        }
        header={
          <div className="dash-admin-header">
            <div>
              <h2>Admin Control Center</h2>
              <p>Manage verifications, reports, and platform activity.</p>
            </div>
            <button
              className="dash-btn dash-btn-outline dash-btn-sm"
              onClick={() => loadAdminDataRef.current?.()}
              disabled={loading}
            >
              {loading ? 'Refreshing...' : '↻ Refresh'}
            </button>
          </div>
        }
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={handleTabChange}
      >
         {activeTab === 'overview' && (
          <>
            <StatGrid>
              <StatCard icon="🪪" value={pendingProvider} label="Pending providers" color="yellow" />
              <StatCard icon="🆔" value={pendingCustomer} label="Pending customers" color="yellow" />
              <StatCard icon="🏍️" value={pendingRider} label="Pending riders" color="yellow" />
              <StatCard icon="📋" value={openReports} label="Open reports" color="red" />
              <StatCard icon="✅" value={verifications.filter(v => v.status === 'approved').length + customerVerifications.filter(v => v.status === 'approved').length} label="Approved" color="green" />
              <StatCard icon="🚚" value={totalDispatches} label="Dispatch bookings" color="indigo" />
              <StatCard icon="⏳" value={pendingDispatches} label="Pending dispatches" color="yellow" />
              <StatCard icon="✅" value={acceptedDispatches} label="Accepted dispatches" color="teal" />
              <StatCard icon="📦" value={activeDispatches} label="In-progress dispatches" color="amber" />
              <StatCard icon="🏁" value={completedDispatches} label="Delivered dispatches" color="green" />
            </StatGrid>
            <SectionHeader label="RECENT ACTIVITY" title="Latest provider verifications" />
            {loading ? (
              <LoadingState text="Loading data..." />
            ) : verifications.length === 0 ? (
              <EmptyState icon="✅" title="No provider verifications yet" />
            ) : (
              verifications.slice(0, 3).map((v) => renderVerificationCard(v, providerNames, 'provider'))
            )}
          </>
        )}

        {activeTab === 'analytics' && (
          <>
            <SectionHeader label="ANALYTICS" title="Platform analytics" />
            <StatGrid>
              <StatCard icon="👥" value={totalUsers} label="Total users" color="blue" />
              <StatCard icon="🛠️" value={totalProviders} label="Total providers" color="purple" />
              <StatCard icon="📅" value={totalBookings} label="Total bookings" color="navy" />
              <StatCard icon="✅" value={completedBookings} label="Completed" color="green" />
              <StatCard icon="⏳" value={pendingBookingsCount} label="Pending" color="yellow" />
              <StatCard icon="✅" value={acceptedBookingsCount} label="Accepted" color="green" />
              <StatCard icon="❌" value={declinedBookingsCount} label="Declined" color="red" />
              <StatCard icon="🚫" value={cancelledBookingsCount} label="Cancelled" color="red" />
              <StatCard icon="🔧" value={inProgressBookingsCount} label="In progress" color="blue" />
              <StatCard icon="🚗" value={onTheWayBookingsCount} label="On the way" color="purple" />
              <StatCard icon="🚨" value={emergencyBookingsCount} label="Emergency bookings" color="red" />
              <StatCard icon="🏷️" value={totalServices} label="Services" color="teal" />
              <StatCard icon="⭐" value={totalReviews} label="Reviews" color="amber" />
              <StatCard icon="💰" value={totalQuotes} label="Quotes" color="green" />
              <StatCard icon="🪪" value={approvedProviderVerifications} label="Approved providers" color="green" />
              <StatCard icon="🆔" value={approvedCustomerVerifications} label="Approved customers" color="green" />
              <StatCard icon="✓" value={verifiedProvidersCount} label="Verified providers" color="green" />
              <StatCard icon="🚨" value={emergencyProvidersCount} label="Emergency providers" color="red" />
            </StatGrid>
          </>
        )}

        {activeTab === 'users' && (
          <>
            <SectionHeader label="USERS" title="All users" />
            {loading ? (
              <LoadingState text="Loading users..." />
            ) : users.length === 0 ? (
              <EmptyState icon="👥" title="No users yet" />
            ) : (
              users.map((u) => (
                <div key={u.id} className="dash-card" style={{ padding: 12, marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{u.full_name || 'Unnamed'}</strong>
                    <StatusBadge status={u.role} />
                  </div>
                  <p>{u.email}</p>
                  <p style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>{u.phone || 'No phone'}</p>
                </div>
              ))
            )}
          </>
        )}

        {activeTab === 'providers' && (
          <>
            <SectionHeader label="PROVIDERS" title="All providers" />
            {loading ? (
              <LoadingState text="Loading providers..." />
            ) : providers.length === 0 ? (
              <EmptyState icon="🛠️" title="No providers yet" />
            ) : (
              providers.map((p) => (
                <div key={p.id} className="dash-card" style={{ padding: 12, marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{p.business_name || 'Unnamed'}</strong>
                    {p.verified && <span className="verified">✓ Verified</span>}
                  </div>
                  <p>{p.category}</p>
                  <p style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>{p.location || 'No location'}</p>
                  <p style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>⭐ {p.rating ?? 'New'} rating</p>
                </div>
              ))
            )}
          </>
        )}

        {activeTab === 'bookings' && (
          <>
            <SectionHeader label="BOOKINGS" title="All bookings" />
            {loading ? (
              <LoadingState text="Loading bookings..." />
            ) : bookings.length === 0 ? (
              <EmptyState icon="📅" title="No bookings yet" />
            ) : (
              bookings.map((b) => (
                <div key={b.id} className="dash-card" style={{ padding: 12, marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>#{b.id}</strong>
                    <StatusBadge status={b.status} />
                  </div>
                  <p><strong>Customer:</strong> {b.customer_name || 'Unknown'}</p>
                  <p><strong>Provider:</strong> {resolveProviderName(b)}</p>
                  <p style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>{b.booking_date} {b.preferred_time || ''}</p>
                </div>
              ))
            )}
          </>
        )}

        {activeTab === 'dispatches' && (
          <>
            <SectionHeader label="DISPATCHES" title="All dispatch bookings" />
            {loading ? (
              <LoadingState text="Loading dispatch bookings..." />
            ) : dispatchBookings.length === 0 ? (
              <EmptyState icon="🚚" title="No dispatch bookings yet" />
            ) : (
              dispatchBookings.map((d) => {
                const customerName = resolveCustomerName(d.customer_user_id)
                const riderName = resolveRiderName(d.rider_id)
                return (
                  <div key={d.id} className="dash-card" style={{ padding: 12, marginBottom: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>DISP-{100000 + d.id}</strong>
                      <StatusBadge status={d.status} />
                    </div>
                    <p><strong>Customer:</strong> {customerName || 'Unknown'}</p>
                    {d.rider_id ? (
                      <p><strong>Rider:</strong> {riderName || `ID ${d.rider_id}`}</p>
                    ) : null}
                    <p><strong>From:</strong> {d.pickup_address || 'Unknown'}</p>
                    <p><strong>To:</strong> {d.dropoff_address || 'Unknown'}</p>
                    <p style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>
                      Created {d.created_at ? new Date(d.created_at).toLocaleString() : 'N/A'}
                      {d.accepted_at ? ' • Accepted ' + new Date(d.accepted_at).toLocaleTimeString() : ''}
                      {d.picked_up_at ? ' • Picked up ' + new Date(d.picked_up_at).toLocaleTimeString() : ''}
                      {d.delivered_at ? ' • Delivered ' + new Date(d.delivered_at).toLocaleTimeString() : ''}
                    </p>
                    {d.cancel_reason ? (
                      <p style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>Reason: {d.cancel_reason}</p>
                    ) : null}
                  </div>
                )
              })
            )}
          </>
        )}

        {activeTab === 'services' && (
          <>
            <SectionHeader label="SERVICES" title="All services" />
            {loading ? (
              <LoadingState text="Loading services..." />
            ) : services.length === 0 ? (
              <EmptyState icon="🏷️" title="No services yet" />
            ) : (
              <div className="admin-services-grid">
                {services.map((s) => (
                  <div key={s.id} className="dash-card" style={{ padding: 12, marginBottom: 8 }}>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                      <div style={{ width: 64, height: 64, borderRadius: 8, overflow: 'hidden', background: 'var(--nf-bg)', flexShrink: 0 }}>
                        {getServiceImage(s) ? (
                          <img src={getServiceImage(s)} alt={s.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                        ) : (
                          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }}>🛠️</div>
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <strong>{s.name}</strong>
                        <p style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>{s.category}</p>
                        {s.description && <p style={{ fontSize: 13 }}>{s.description}</p>}
                        <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                          <label className="dash-btn dash-btn-outline dash-btn-sm" style={{ cursor: 'pointer' }}>
                            {serviceImageUploading[s.id] ? 'Uploading...' : 'Upload Image'}
                            <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={serviceImageUploading[s.id]} onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadServiceImage(s.id, f); e.target.value = '' }} />
                          </label>
                          {s.image_url && (
                            <button className="dash-btn dash-btn-outline dash-btn-sm" style={{ color: '#dc2626', borderColor: '#dc2626' }} onClick={() => removeServiceImage(s.id)}>Remove</button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'restaurants' && (
          <>
            <SectionHeader label="RESTAURANTS" title="All restaurants" />
            {loading ? (
              <LoadingState text="Loading restaurants..." />
            ) : restaurants.length === 0 ? (
              <EmptyState icon="🏪" title="No restaurants yet" description="Restaurants will appear here once registered." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {restaurants.map((restaurant) => {
                  const owner = users.find((u) => u.user_id === restaurant.owner_user_id)
                  const isActive = restaurant.is_active !== false
                  const isOpen = restaurant.is_open !== false
                  return (
                    <div key={restaurant.id} className="dash-card" style={{ padding: 14 }}>
                      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                        <div style={{ flex: 1, minWidth: 260 }}>
                          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
                            <strong style={{ fontSize: 16 }}>{restaurant.name}</strong>
                            <span className={`dash-status-badge ${isActive ? 'dash-status-approved' : 'dash-status-declined'}`}>
                              {isActive ? 'Active' : 'Inactive'}
                            </span>
                            <span className={`dash-status-badge ${isOpen ? 'dash-status-accepted' : 'dash-status-pending'}`}>
                              {isOpen ? 'Open' : 'Closed'}
                            </span>
                          </div>
                          <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', margin: '2px 0' }}>
                            🍽️ {restaurant.cuisine || 'Not specified'}
                          </p>
                          <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', margin: '2px 0' }}>
                            📍 {restaurant.address || ''} {restaurant.city ? `, ${restaurant.city}` : ''}
                          </p>
                          {restaurant.phone && (
                            <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', margin: '2px 0' }}>
                              📞 {restaurant.phone}
                            </p>
                          )}
                          {restaurant.email && (
                            <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', margin: '2px 0' }}>
                              📧 {restaurant.email}
                            </p>
                          )}
                          <p style={{ fontSize: 12, color: 'var(--nf-text-muted)', margin: '6px 0 0' }}>
                            Owner: {owner?.full_name || owner?.email || restaurant.owner_user_id || 'Unknown'}
                            {restaurant.delivery_fee && <span style={{ marginLeft: 12 }}>💰 Delivery: ₦{Number(restaurant.delivery_fee).toLocaleString()}</span>}
                            {restaurant.estimated_delivery_minutes && <span style={{ marginLeft: 12 }}>⏱️ {restaurant.estimated_delivery_minutes} min</span>}
                          </p>
                          <p style={{ fontSize: 11, color: 'var(--nf-text-muted)', margin: '4px 0 0' }}>
                            Created: {restaurant.created_at ? new Date(restaurant.created_at).toLocaleString() : 'N/A'}
                          </p>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end' }}>
                          <button
                            className={`dash-btn dash-btn-sm ${isActive ? 'dash-btn-danger' : 'dash-btn-primary'}`}
                            onClick={() => toggleRestaurantActive(restaurant.id, !isActive)}
                            disabled={savingSettings}
                          >
                            {isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}

        {activeTab === 'provider-verifications' && (
          <>
            <SectionHeader label="VERIFICATIONS" title="Provider verifications" />
            {loading ? (
              <LoadingState text="Loading verifications..." />
            ) : verifications.length === 0 ? (
              <EmptyState icon="✅" title="No provider verifications yet" />
            ) : (
              verifications.map((v) => renderVerificationCard(v, providerNames, 'provider'))
            )}
          </>
        )}

        {activeTab === 'customer-verifications' && (
          <>
            <SectionHeader label="VERIFICATIONS" title="Customer verifications" />
            {loading ? (
              <LoadingState text="Loading verifications..." />
            ) : customerVerifications.length === 0 ? (
              <EmptyState icon="✅" title="No customer verifications yet" />
            ) : (
              customerVerifications.map((v) => renderVerificationCard(v, customerNames, 'customer'))
            )}
          </>
        )}

        {activeTab === 'rider-verifications' && (
          <>
            <SectionHeader label="VERIFICATIONS" title="Rider verifications" />
            {riderVerificationsError && (
              <div className="dash-card dash-error-card">
                <p className="dash-error-text">Failed to load rider verifications: {riderVerificationsError}</p>
                <button type="button" className="dash-btn dash-btn-outline dash-btn-sm" onClick={() => loadAdminDataRef.current?.()}>
                  Retry
                </button>
              </div>
            )}
            {loading ? (
              <LoadingState text="Loading verifications..." />
            ) : riderVerifications.length === 0 ? (
              <EmptyState icon="✅" title="No rider verifications yet" />
            ) : (
              riderVerifications.map((v) => renderVerificationCard(v, riderNames, 'rider'))
            )}
          </>
        )}

        {activeTab === 'support-reports' && (
          <>
            <SectionHeader label="SUPPORT REPORTS" title="Reports & complaints" />
            {loading ? (
              <LoadingState text="Loading reports..." />
            ) : reports.length === 0 ? (
              <EmptyState icon="📋" title="No reports yet" />
            ) : (
              reports.map((report) => {
                const evidenceUrl = reportEvidenceUrls[report.id]
                const reportedName = reportedNames[report.reported_user_id]
                return (
                  <div className={`dash-card dash-report-card ${report.viewed_by_admin ? 'dash-report-viewed' : 'dash-report-unviewed'}`} key={report.id}>
                    <div className="dash-report-header">
                      <h4>{report.subject}</h4>
                      <div className="dash-verification-badges">
                        <StatusBadge status={report.status} />
                        {!report.viewed_by_admin && <span className="dash-unread-badge">New</span>}
                      </div>
                    </div>
                    <div className="dash-report-body">
                      <p><strong>Category:</strong> {report.category}</p>
                      <p><strong>Reporter:</strong> {reporterNames[report.reporter_user_id] || 'Unknown user'}</p>
                      {reportedName && (
                        <p><strong>Reported:</strong> {reportedName}</p>
                      )}
                      <p className="dash-report-desc">{report.description}</p>
                      <p><strong>Created:</strong> {new Date(report.created_at).toLocaleString()}</p>
                      {report.admin_response && (
                        <div className="dash-admin-response">
                          <strong>Admin response:</strong>
                          <p>{report.admin_response}</p>
                        </div>
                      )}
                    </div>
                    {evidenceUrl && (
                      <div className="dash-report-evidence" style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--nf-border)' }}>
                        <p style={{ fontWeight: 600, marginBottom: 8, fontSize: 13, color: 'var(--nf-text-muted)' }}>Evidence photo</p>
                        <img
                          src={evidenceUrl}
                          alt="Report evidence"
                          style={{
                            maxWidth: '100%',
                            maxHeight: 300,
                            objectFit: 'contain',
                            borderRadius: 8,
                            border: '1px solid var(--nf-border)',
                            background: 'var(--nf-bg)',
                            cursor: 'zoom-in',
                          }}
                          onError={(e) => { e.currentTarget.style.display = 'none' }}
                          onClick={() => setViewingEvidenceUrl(evidenceUrl)}
                        />
                      </div>
                    )}
                    <div className="dash-report-actions">
                      <select
                        className="dash-form-select"
                        value={reportStatus[report.id] || report.status}
                        onChange={(e) => setReportStatus((current) => ({ ...current, [report.id]: e.target.value }))}
                      >
                        <option value="open">Open</option>
                        <option value="in_review">In review</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                      <textarea
                        className="dash-form-textarea"
                        placeholder="Admin response"
                        value={reportResponse[report.id] ?? report.admin_response ?? ''}
                        onChange={(e) => setReportResponse((current) => ({ ...current, [report.id]: e.target.value }))}
                      />
                      <button
                        type="button"
                        className="dash-btn dash-btn-primary dash-btn-full"
                        onClick={() => updateReport(report.id)}
                        disabled={reportLoading}
                      >
                        {reportLoading ? 'Updating...' : 'Update Report'}
                      </button>
                    </div>
                  </div>
                )
              })
            )}
          </>
        )}

        {activeTab === 'ads' && (
          <>
            <SectionHeader label="ADVERTISEMENTS" title="All ads" action={
              <button className="dash-btn dash-btn-primary dash-btn-sm" onClick={createAd} disabled={adImageUploading}>
                {adImageUploading ? 'Creating...' : '+ New Ad'}
              </button>
            } />
            {adsLoading ? (
              <LoadingState text="Loading ads..." />
            ) : ads.length === 0 ? (
              <EmptyState icon="📢" title="No ads yet" />
            ) : (
              <div className="admin-services-grid">
                {ads.map((ad) => (
                  <div key={ad.id} className="dash-card" style={{ padding: 12, marginBottom: 8 }}>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                      <div style={{ width: 80, height: 60, borderRadius: 8, overflow: 'hidden', background: 'var(--nf-bg)', flexShrink: 0 }}>
                        {ad.image_url ? (
                          <img src={ad.image_url.startsWith('http') ? ad.image_url : ''} alt={ad.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>📢</div>
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <strong>{ad.title}</strong>
                        <p style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>{ad.description}</p>
                        <p style={{ fontSize: 11, color: 'var(--nf-text-muted)' }}>{ad.label} • {ad.active ? 'Active' : 'Inactive'}</p>
                        <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                          <label className="dash-btn dash-btn-outline dash-btn-sm" style={{ cursor: 'pointer' }}>
                            {adImageUploading ? 'Uploading...' : 'Upload Image'}
                            <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={adImageUploading} onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadAdImage(ad.id, f); e.target.value = '' }} />
                          </label>
                          <button className="dash-btn dash-btn-outline dash-btn-sm" onClick={() => toggleAdStatus(ad.id, ad.active)}>
                            {ad.active ? 'Deactivate' : 'Activate'}
                          </button>
                          <button className="dash-btn dash-btn-outline dash-btn-sm" style={{ color: '#dc2626', borderColor: '#dc2626' }} onClick={() => deleteAd(ad.id)}>Delete</button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'settings' && (
          <>
            <SectionHeader label="SETTINGS" title="Marketplace settings" action={
              <button className="dash-btn dash-btn-primary dash-btn-sm" onClick={loadSettings} disabled={settingsLoading}>
                {settingsLoading ? 'Loading...' : '↻ Refresh'}
              </button>
            } />
            {settingsLoading || !settings ? (
              <LoadingState text="Loading marketplace settings..." />
            ) : (
              <DashboardCard>
                <p style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginBottom: 16 }}>
                  Configure marketplace commission rates. These values are configuration only — no payments are collected in this phase.
                </p>
                <div className="dash-form-group">
                  <label className="dash-form-label">Service commission (%)</label>
                  <input className="dash-form-input" type="number" min="0" max="100" step="0.01" value={settings.service_commission_percent ?? 0} onChange={(e) => setSettings((current) => ({ ...current, service_commission_percent: Number(e.target.value) || 0 }))} />
                </div>
                <div className="dash-form-group">
                  <label className="dash-form-label">Restaurant commission (%)</label>
                  <input className="dash-form-input" type="number" min="0" max="100" step="0.01" value={settings.restaurant_commission_percent ?? 0} onChange={(e) => setSettings((current) => ({ ...current, restaurant_commission_percent: Number(e.target.value) || 0 }))} />
                </div>
                <div className="dash-form-group">
                  <label className="dash-form-label">Delivery margin (%)</label>
                  <input className="dash-form-input" type="number" min="0" max="100" step="0.01" value={settings.delivery_margin_percent ?? 0} onChange={(e) => setSettings((current) => ({ ...current, delivery_margin_percent: Number(e.target.value) || 0 }))} />
                </div>
                <p style={{ fontSize: 12, color: 'var(--nf-text-muted)', marginTop: 8 }}>
                  Last updated: {settings.updated_at ? new Date(settings.updated_at).toLocaleString() : 'Not set'}
                </p>
                <button className="dash-btn dash-btn-primary dash-btn-full" onClick={saveSettings} disabled={savingSettings} style={{ marginTop: 12 }}>
                  {savingSettings ? 'Saving...' : 'Save settings'}
                </button>
              </DashboardCard>
            )}
          </>
        )}

        {activeTab === 'reviews' && (
          <>
            <SectionHeader label="REVIEWS" title="All reviews" />
            {loading ? (
              <LoadingState text="Loading reviews..." />
            ) : reviews.length === 0 ? (
              <EmptyState icon="⭐" title="No reviews yet" />
            ) : (
              reviews.map((review) => (
                <div key={review.id} className="dash-card" style={{ padding: 12, marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>⭐ {review.rating}/5</strong>
                    <small style={{ color: 'var(--nf-text-muted)' }}>{new Date(review.created_at).toLocaleString()}</small>
                  </div>
                  <p><strong>Customer:</strong> {customerNames[review.customer_user_id] || 'Unknown'}</p>
                  <p><strong>Provider:</strong> {providerNames[review.provider_user_id] || 'Unknown'}</p>
                  {review.comment && <p>{review.comment}</p>}
                  {review.provider_response && <div style={{ background: 'var(--nf-navy-light)', padding: 8, borderRadius: 6, marginTop: 6 }}><strong>Provider response:</strong> <p style={{ margin: 0 }}>{review.provider_response}</p></div>}
                </div>
              ))
            )}
          </>
        )}

        {activeTab === 'quotes' && (
          <>
            <SectionHeader label="QUOTES" title="All quotes" />
            {loading ? (
              <LoadingState text="Loading quotes..." />
            ) : quotes.length === 0 ? (
              <EmptyState icon="💰" title="No quotes yet" />
            ) : (
              quotes.map((quote) => (
                <div key={quote.id} className="dash-card" style={{ padding: 12, marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>₦{Number(quote.amount).toLocaleString()}</strong>
                    <StatusBadge status={quote.status} />
                  </div>
                  <p>{quote.description}</p>
                  <small style={{ color: 'var(--nf-text-muted)' }}>Booking ID: {quote.booking_id} • Provider: {providerNames[quote.provider_user_id] || 'Unknown'}</small>
                </div>
              ))
            )}
          </>
        )}

        {activeTab === 'notifications' && (
          <>
            <SectionHeader label="NOTIFICATIONS" title="Admin notifications" />
            {loading ? (
              <LoadingState text="Loading notifications..." />
            ) : notifications.length === 0 ? (
              <EmptyState icon="🔔" title="No notifications" description="Platform notifications will appear here." />
            ) : (
              <div>
                {notifications.map((notification) => (
                  <div
                    className={`dash-notification-item ${notification.is_read ? 'dash-notification-read' : 'dash-notification-unread'}`}
                    key={notification.id}
                  >
                    <span className="dash-notification-icon">
{notification.type === 'verification' ? '🪪' :
                        notification.type === 'support_update' ? '📋' :
                        notification.type === 'message' ? '💬' :
                        notification.type === 'booking' ? '📅' :
                        notification.type === 'dispatch' ? '🚚' :
                        notification.type === 'review' ? '⭐' :
                        notification.type === 'accepted' ? '✅' :
                        notification.type === 'declined' ? '❌' : '🔔'}
                    </span>
                    <div className="dash-notification-content">
                      <strong>{notification.title || 'Notification'}</strong>
                      <p>{notification.message || ''}</p>
                      <small>
                        {notification.type || 'update'}
                        {notification.created_at ? ' • ' + new Date(notification.created_at).toLocaleString() : ''}
                      </small>
                    </div>
                    {!notification.is_read && <span className="dash-notification-dot" />}
                  </div>
                ))}
              </div>
            )}
            <div style={{ marginTop: 20 }}>
              <button className="dash-btn dash-btn-outline" onClick={onHome}>
                ← Back to Ewizzy
              </button>
            </div>
          </>
        )}
      </DashboardShell>

      {viewingDocUrl && (
        <ImageModal url={viewingDocUrl} onClose={closeVerificationDocument} />
      )}
      {viewingEvidenceUrl && (
        <ImageModal url={viewingEvidenceUrl} onClose={() => setViewingEvidenceUrl('')} />
      )}
    </>
  )
}

function ConversationList({ user, onBack, onChat }) {
  const [conversations, setConversations] = useState([])
  const [conversationMessages, setConversationMessages] = useState({})
  const [loading, setLoading] = useState(true)
  const realtimeChannelRef = useRef(null)

  const loadConversations = useCallback(async () => {
    if (!user?.user_id) {
      setConversations([])
      setConversationMessages({})
      setLoading(false)
      return
    }

    setLoading(true)

    const { data: conversationsData, error: conversationsError } = await supabase
      .from('conversations')
      .select('*')
      .or(`customer_user_id.eq.${user.user_id},provider_user_id.eq.${user.user_id}`)
      .order('updated_at', { ascending: false })

    if (conversationsError) {
      console.error('Failed to load conversations:', conversationsError)
      setConversations([])
      setConversationMessages({})
      setLoading(false)
      return
    }

    setConversations(conversationsData || [])

    if (conversationsData && conversationsData.length > 0) {
      const conversationIds = conversationsData.map((c) => c.id)
      const { data: messagesData } = await supabase
        .from('messages')
        .select('*')
        .in('conversation_id', conversationIds)
        .order('created_at', { ascending: true })

      const messageMap = {}
      for (const message of messagesData || []) {
        if (!messageMap[message.conversation_id]) {
          messageMap[message.conversation_id] = []
        }
        messageMap[message.conversation_id].push(message)
      }
      setConversationMessages(messageMap)
    } else {
      setConversationMessages({})
    }

    setLoading(false)
  }, [user])

  // Subscribe to realtime conversation updates so the list refreshes
  // without manual polling when a new message arrives.
  useEffect(() => {
    if (!user?.user_id) {
      return
    }

    const channelName = `chat-conversations-${user.user_id}`
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        () => {
          // Refresh the conversation list so the last-message preview updates.
          void loadConversations()
        }
      )
      .subscribe((status) => {
        if (
          status === 'SUBSCRIBED' ||
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          console.log('[NaijaFix Realtime] ConversationList messages subscription:', status)
        }
      })

    realtimeChannelRef.current = channel

    return () => {
      if (realtimeChannelRef.current) {
        supabase.removeChannel(realtimeChannelRef.current)
        realtimeChannelRef.current = null
      }
    }
  }, [loadConversations, user?.user_id])

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      await loadConversations()
      if (cancelled) return
    }
    run()
    return () => {
      cancelled = true
    }
  }, [loadConversations])

  const getPartnerName = (conversation) => {
    if (!user?.user_id) return 'User'
    if (conversation.customer_user_id === user.user_id) {
      return conversation.provider_name || 'Provider'
    }
    return conversation.customer_name || 'Customer'
  }

  const getConversationUnread = (conversation) => {
    const messages = conversationMessages[conversation.id] || []
    return messages.filter((m) => m.sender_user_id !== user?.user_id && !m.is_read).length
  }

  const getLastMessage = (conversation) => {
    const messages = conversationMessages[conversation.id] || []
    if (messages.length === 0) return null
    return messages[messages.length - 1]
  }

  const formatTime = (dateString) => {
    if (!dateString) return ''
    const date = new Date(dateString)
    const now = new Date()
    const diff = now - date
    if (diff < 86400000) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
    if (diff < 604800000) {
      return date.toLocaleDateString([], { weekday: 'short' })
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
  }

  return (
    <div className="conversation-list">
      <header className="inner-header">
        <button className="back-link" onClick={onBack}>
          ← Back
        </button>
        <Logo />
      </header>

      <main className="inner-content">
        <span className="section-label">MESSAGES</span>
        <h2>Your conversations</h2>

        {loading ? (
          <div className="empty-box large-empty">
            <span>⏳</span>
            <h4>Loading conversations...</h4>
          </div>
        ) : conversations.length === 0 ? (
          <div className="empty-box large-empty">
            <span>💬</span>
            <h4>No messages yet</h4>
            <p>Start a conversation with a provider after booking a service.</p>
          </div>
        ) : (
          <div>
            {conversations.map((conversation) => {
              const lastMessage = getLastMessage(conversation)
              const unreadCount = getConversationUnread(conversation)
              return (
                <button
                  key={conversation.id}
                  className="conversation-item"
                  onClick={() => onChat(conversation)}
                >
                  <div className="conversation-avatar">
                    {getPartnerName(conversation)?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <div className="conversation-body">
                    <h3>{getPartnerName(conversation)}</h3>
                    <p>
                      {lastMessage
                        ? lastMessage.message_type === 'image'
                          ? '📷 Photo'
                          : lastMessage.message_text || 'No content'
                        : 'Start a conversation'}
                    </p>
                  </div>
                  <div className="conversation-meta">
                    <time>{formatTime(lastMessage?.created_at || conversation.updated_at)}</time>
                    {unreadCount > 0 && (
                      <span className="conversation-unread">{unreadCount}</span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}

function ChatScreen({ user, conversation, partnerName, partnerAvatar, bookingContext, onBack }) {
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [photoPreview, setPhotoPreview] = useState('')
  const [photoFile, setPhotoFile] = useState(null)
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [imageModal, setImageModal] = useState('')
  const [chatImageUrls, setChatImageUrls] = useState({})
  const [loadingImageUrls, setLoadingImageUrls] = useState({})
  const messagesEndRef = useRef(null)
  const textInputRef = useRef(null)
  const realtimeChannelRef = useRef(null)
  const seenMessageIdsRef = useRef(new Set())

  useEffect(() => {
    return () => {
      if (photoPreview) {
        URL.revokeObjectURL(photoPreview)
      }
    }
  }, [photoPreview])

  // Subscribe to realtime message inserts for this conversation.
  useEffect(() => {
    if (!conversation?.id || !user?.user_id) {
      return
    }

    const channelName = `chat-conversation-${conversation.id}`
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversation.id}`,
        },
        (payload) => {
          const newMessage = payload.new
          if (!newMessage?.id) return
          // Guard against duplicate messages from multiple subscriptions.
          if (seenMessageIdsRef.current.has(newMessage.id)) return
          seenMessageIdsRef.current.add(newMessage.id)
          setMessages((current) => {
            if (current.some((m) => m.id === newMessage.id)) return current
            return [...current, newMessage]
          })
        }
      )
      .subscribe((status) => {
        if (
          status === 'SUBSCRIBED' ||
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          console.log('[NaijaFix Realtime] ChatScreen messages subscription (conversation ' + conversation.id + '):', status)
        }
      })

    realtimeChannelRef.current = channel

    return () => {
      if (realtimeChannelRef.current) {
        supabase.removeChannel(realtimeChannelRef.current)
        realtimeChannelRef.current = null
      }
    }
  }, [conversation?.id, user?.user_id])

  useEffect(() => {
    const loadMessages = async () => {
      if (!conversation?.id) {
        setLoading(false)
        return
      }

      setLoading(true)

      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversation.id)
        .order('created_at', { ascending: true })

      if (error) {
        console.error('Failed to load messages:', error)
      } else {
        const loaded = data || []
        loaded.forEach((m) => seenMessageIdsRef.current.add(m.id))
        setMessages(loaded)
      }

      setLoading(false)

      supabase
        .from('messages')
        .update({ is_read: true })
        .eq('conversation_id', conversation.id)
        .neq('sender_user_id', user?.user_id)
        .then(({ error }) => {
          if (error) {
            console.error('Failed to mark messages as read:', error)
          }
        })
        .catch((error) => {
          console.error('Failed to mark messages as read:', error)
        })
    }

    loadMessages()
  }, [conversation, user])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    const loadImageUrls = async () => {
      const imageMessages = messages.filter((m) => m.message_type === 'image' && m.attachment_path)
      if (imageMessages.length === 0) {
        setChatImageUrls({})
        return
      }

      const urlMap = {}
      const loadingSet = new Set()

      await Promise.allSettled(
        imageMessages.map(async (message) => {
          loadingSet.add(message.id)
          setLoadingImageUrls((current) => ({ ...current, [message.id]: true }))

          try {
            const signedUrl = await getSignedStorageUrl('chat-attachments', message.attachment_path)
            urlMap[message.id] = signedUrl
          } catch (error) {
            console.error('Failed to load chat image:', error)
            urlMap[message.id] = ''
          } finally {
            loadingSet.delete(message.id)
            setLoadingImageUrls((current) => {
              const next = { ...current }
              delete next[message.id]
              return next
            })
          }
        })
      )

      setChatImageUrls(urlMap)
    }

    loadImageUrls()
  }, [messages])

  const handlePhotoSelect = (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Image must be smaller than 5MB.')
      return
    }

    if (photoPreview) {
      URL.revokeObjectURL(photoPreview)
    }

    const objectUrl = URL.createObjectURL(file)
    setPhotoPreview(objectUrl)
    setPhotoFile(file)
    event.target.value = ''
  }

  const clearPhoto = () => {
    if (photoPreview) {
      URL.revokeObjectURL(photoPreview)
    }
    setPhotoPreview('')
    setPhotoFile(null)
  }

  const uploadPhoto = async (file) => {
    if (!conversation?.id || !user?.user_id) return null
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
    const path = `${conversation.id}/${Date.now()}-${safeName}`
    const { error } = await supabase.storage
      .from('chat-attachments')
      .upload(path, file, { upsert: false })

    if (error) {
      throw error
    }

    return path
  }

  const sendMessage = async () => {
    const trimmed = text.trim()
    if (!trimmed && !photoFile) return
    if (!conversation?.id || !user?.user_id) return

    setSending(true)

    try {
      let attachmentPath = null

      if (photoFile) {
        attachmentPath = await uploadPhoto(photoFile)
      }

      const { data, error } = await supabase
        .from('messages')
        .insert({
          conversation_id: conversation.id,
          sender_user_id: user.user_id,
          message_type: photoFile ? 'image' : 'text',
          message_text: trimmed || null,
          attachment_path: attachmentPath,
        })
        .select('*')
        .single()

      if (error) {
        throw error
      }

      setMessages((current) => [...current, data])

      await supabase
        .from('conversations')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', conversation.id)

      const recipientId = conversation.customer_user_id === user.user_id
        ? conversation.provider_user_id
        : conversation.customer_user_id

      if (recipientId) {
        const otherName = conversation.customer_user_id === user.user_id
          ? conversation.provider_name
          : conversation.customer_name

        try {
          const { error: notificationError } = await supabase.rpc('create_notification', {
            p_user_id: recipientId,
            p_type: 'message',
            p_title: 'New message',
            p_message: `${user.name || 'Someone'} sent you a message${otherName ? ' about ' + otherName : ''}.`,
          })

          if (notificationError) {
            console.error('Failed to create message notification:', notificationError)
          }
        } catch (notificationError) {
          console.error('Failed to create message notification:', notificationError)
        }
      }

      setText('')
      clearPhoto()
    } catch (error) {
      console.error('Failed to send message:', error)
      alert('Could not send message: ' + error.message)
    }

    setSending(false)
    textInputRef.current?.focus()
  }

  const otherPartyName = partnerName || 'User'

  return (
    <div className="chat-screen">
      <header className="chat-header">
        <button className="back-link" onClick={onBack}>← Back</button>
        <div className="chat-header-info">
          <div className="chat-header-avatar">
            {partnerAvatar ? <img src={partnerAvatar} alt={otherPartyName} /> : otherPartyName?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div className="chat-header-text">
            <h3>{otherPartyName}</h3>
            {bookingContext && <span>{bookingContext}</span>}
          </div>
        </div>
      </header>

      <div className="chat-messages">
        {loading ? (
          <div className="chat-empty">
            <span>⏳</span>
            <h4>Loading messages...</h4>
          </div>
        ) : messages.length === 0 ? (
          <div className="chat-empty">
            <span>💬</span>
            <h4>No messages yet</h4>
            <p>Send a message to start the conversation.</p>
          </div>
        ) : (
          messages.map((message) => {
            const isSent = message.sender_user_id === user?.user_id
            return (
              <div
                key={message.id}
                className={`chat-message ${isSent ? 'sent' : 'received'}`}
              >
                {message.message_type === 'image' && message.attachment_path && (
                  <div className="chat-image-wrapper">
                    {loadingImageUrls[message.id] ? (
                      <div className="chat-image-loading">Loading photo...</div>
                    ) : chatImageUrls[message.id] ? (
                      <img
                        src={chatImageUrls[message.id]}
                        alt="Shared photo"
                        className="chat-message-image"
                        onClick={() => setImageModal(chatImageUrls[message.id])}
                      />
                    ) : (
                      <div className="chat-image-error">Unable to load photo</div>
                    )}
                  </div>
                )}
                {message.message_text && <p>{message.message_text}</p>}
                <div className="chat-message-time">
                  {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            )
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {photoPreview && (
        <div className="chat-photo-preview">
          <img src={photoPreview} alt="Preview" />
          <button type="button" onClick={clearPhoto}>Remove</button>
        </div>
      )}

      <div className="chat-composer">
        <input
          ref={textInputRef}
          type="text"
          placeholder="Type a message..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              sendMessage()
            }
          }}
        />
        <label className="photo-button" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '10px 14px', borderRadius: '20px', border: '1px solid var(--nf-border)', background: 'white', color: 'var(--nf-navy)', fontWeight: 800, fontSize: 14 }}>
          📷
          <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={sending} onChange={handlePhotoSelect} />
        </label>
        <button type="button" onClick={sendMessage} disabled={sending || (!text.trim() && !photoFile)}>
          {sending ? 'Sending...' : 'Send'}
        </button>
      </div>

      {imageModal && (
        <div className="image-modal" onClick={() => setImageModal('')}>
          <button type="button" className="image-modal-close" onClick={() => setImageModal('')}>×</button>
          <img src={imageModal} alt="Full size" />
        </div>
      )}
    </div>
  )
}

function Rewards({ user, onBack }) {
  const [rewards, setRewards] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadRewards = async () => {
      if (!user?.user_id) {
        setLoading(false)
        return
      }

      setLoading(true)
      try {
        const { data, error } = await supabase.rpc('get_customer_rewards', {
          p_customer_user_id: user.user_id,
        })

        if (error) {
          console.error('Failed to load rewards:', error)
        } else {
          setRewards(data || null)
        }
      } catch (error) {
        console.error('Failed to load rewards:', error)
      }

      try {
        const { data: txData } = await supabase
          .from('customer_reward_transactions')
          .select('*')
          .eq('customer_user_id', user.user_id)
          .order('created_at', { ascending: false })
          .limit(20)
        setTransactions(txData || [])
      } catch (error) {
        console.error('Failed to load reward transactions:', error)
      }

      setLoading(false)
    }

    loadRewards()
  }, [user])

  return (
    <div className="inner-page">
      <header className="inner-header">
        <button className="back-link" onClick={onBack}>← Back</button>
        <Logo />
      </header>
      <main className="inner-content">
        <span className="section-label">LOYALTY</span>
        <h2>Your rewards</h2>

        {loading ? (
          <div className="empty-box large-empty">
            <span>⏳</span>
            <h4>Loading rewards...</h4>
          </div>
        ) : (
          <>
            <div className="details-card" style={{ textAlign: 'center', padding: 24 }}>
              <div style={{ fontSize: 14, color: 'var(--nf-text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Points balance</div>
              <div style={{ fontSize: 48, fontWeight: 800, color: 'var(--nf-navy)', marginTop: 4 }}>
                {rewards?.points_balance ?? 0}
              </div>
              <div style={{ fontSize: 13, color: 'var(--nf-text-muted)', marginTop: 6 }}>
                Lifetime points: {rewards?.lifetime_points ?? 0}
              </div>
              <p style={{ fontSize: 12, color: 'var(--nf-text-muted)', marginTop: 12, maxWidth: 320, marginInline: 'auto' }}>
                Ewizzy rewards are a loyalty foundation. Points are not yet redeemable for cash and no marketplace payments are active.
              </p>
            </div>

            <SectionHeader label="ACTIVITY" title="Recent activity" />
            {transactions.length === 0 ? (
              <div className="empty-box">
                <span>🎁</span>
                <h4>No reward activity yet</h4>
                <p>Complete bookings and refer friends to earn points in the future.</p>
              </div>
            ) : (
              <div className="details-card">
                {transactions.map((tx) => (
                  <div key={tx.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #e2e8e4' }}>
                    <div>
                      <strong style={{ color: tx.points_delta >= 0 ? '#166534' : '#991b1b' }}>
                        {tx.points_delta >= 0 ? '+' : ''}{tx.points_delta} pts
                      </strong>
                      {tx.reason && <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--nf-text-muted)' }}>{tx.reason}</p>}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 12, color: 'var(--nf-text-muted)' }}>Balance</div>
                      <strong style={{ fontSize: 14 }}>{tx.balance_after}</strong>
                      <div style={{ fontSize: 11, color: 'var(--nf-text-muted)' }}>{new Date(tx.created_at).toLocaleDateString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

function ProviderOnboarding({ user, onBack, onComplete }) {
  const [step, setStep] = useState(0)
  const [providerProfile, setProviderProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [capturedLocation, setCapturedLocation] = useState(null)
  const [locationNotice, setLocationNotice] = useState('')
  const [locating, setLocating] = useState(false)

  const steps = [
    { id: 'business', label: 'Business', icon: '🏢' },
    { id: 'services', label: 'Services', icon: '🛠️' },
    { id: 'packages', label: 'Packages', icon: '📦' },
    { id: 'portfolio', label: 'Portfolio', icon: '📸' },
    { id: 'profile', label: 'Profile', icon: '👤' },
    { id: 'location', label: 'Location', icon: '📍' },
    { id: 'verification', label: 'Verify', icon: '🪪' },
    { id: 'availability', label: 'Schedule', icon: '⏰' },
    { id: 'emergency', label: 'Emergency', icon: '🚨' },
    { id: 'review', label: 'Review', icon: '✅' },
  ]

  // Location already stored on the provider row (loaded on mount), or the one
  // just captured in this session. Either counts as "has a location".
  const onboardingCoordinates = capturedLocation || providerProfile
  const onboardingHasLocation = hasSavedCoordinates(onboardingCoordinates)

  const captureOnboardingLocation = () => {
    setLocationNotice('')
    setLocating(true)
    requestBrowserCoordinates().then((result) => {
      setLocating(false)
      if (!result.ok) {
        setLocationNotice(result.message)
        return
      }
      setCapturedLocation({ latitude: result.latitude, longitude: result.longitude })
      setLocationNotice('✓ Location captured. It will be saved when you complete onboarding.')
    })
  }

  // Only writes coordinates that were actually captured in this session. When
  // the provider skips the step, nothing is sent and any location already on
  // the row is left untouched.
  const saveOnboardingLocation = async () => {
    if (!user?.user_id || !capturedLocation) return
    const { error } = await supabase
      .from('providers')
      .update({ latitude: capturedLocation.latitude, longitude: capturedLocation.longitude })
      .eq('user_id', user.user_id)
    if (error) {
      console.error('Failed to save provider location:', error)
      setLocationNotice('Could not save your location. You can retry or add it later from your dashboard.')
    }
  }

  const progress = Math.round(((step + 1) / steps.length) * 100)

  const isComplete = (stepId) => {
    if (!providerProfile) return false
    switch (stepId) {
      case 'business':
        return !!(providerProfile.business_name && providerProfile.category)
      case 'services':
        return (providerProfile.providerServices || []).length > 0
      case 'packages':
        return (providerProfile.packages || []).length > 0
      case 'portfolio':
        return (providerProfile.portfolio || []).length > 0
      case 'profile':
        return !!(providerProfile.logo_url || providerProfile.avatar_url)
      case 'location':
        return onboardingHasLocation
      case 'verification':
        return providerProfile.verification?.status === 'approved'
      case 'availability':
        return (providerProfile.availability || []).some((a) => a.is_available)
      case 'emergency':
        return true
      case 'review':
        return true
      default:
        return false
    }
  }

  useEffect(() => {
    const load = async () => {
      if (!user?.user_id) {
        setLoading(false)
        return
      }
      try {
        const [providerRes, servicesRes, packagesRes, availabilityRes, portfolioRes, verificationRes] = await Promise.all([
          supabase.from('providers').select('*').eq('user_id', user.user_id).maybeSingle(),
          supabase.from('provider_services').select('service_id, services(id, name)').eq('provider_user_id', user.user_id),
          supabase.from('service_packages').select('*').eq('provider_user_id', user.user_id),
          supabase.from('provider_availability').select('*').eq('provider_user_id', user.user_id),
          supabase.from('provider_work_samples').select('*').eq('provider_user_id', user.user_id),
          supabase.from('provider_verifications').select('*').eq('provider_user_id', user.user_id).maybeSingle(),
        ])
        setProviderProfile({
          ...providerRes.data,
          providerServices: servicesRes.data || [],
          packages: packagesRes.data || [],
          availability: availabilityRes.data || [],
          portfolio: portfolioRes.data || [],
          verification: verificationRes.data || null,
        })
      } catch (error) {
        console.error('Failed to load onboarding data:', error)
      }
      setLoading(false)
    }
    load()
  }, [user?.user_id])

  const nextStep = () => setStep((s) => Math.min(s + 1, steps.length - 1))
  const prevStep = () => setStep((s) => Math.max(s - 1, 0))

  if (loading) {
    return (
      <div className="inner-page">
        <header className="inner-header">
          <button className="back-link" onClick={onBack}>← Back</button>
          <Logo />
        </header>
        <main className="inner-content">
          <div className="empty-box large-empty">
            <span>⏳</span>
            <h4>Loading onboarding...</h4>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="inner-page">
      <header className="inner-header">
        <button className="back-link" onClick={onBack}>← Back</button>
        <Logo />
      </header>
      <main className="inner-content">
        <span className="section-label">ONBOARDING</span>
        <h2>Provider onboarding</h2>
        <p style={{ color: 'var(--nf-text-muted)', marginBottom: 16 }}>
          Complete your setup to start receiving service requests.
        </p>

        <div style={{ marginBottom: 20 }}>
          <div style={{ height: 8, background: 'var(--nf-bg)', borderRadius: 4, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${progress}%`, background: 'var(--nf-navy)', transition: 'width 0.3s' }} />
          </div>
          <p style={{ fontSize: 12, color: 'var(--nf-text-muted)', marginTop: 6 }}>{progress}% complete</p>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 20 }}>
          {steps.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={`dash-btn ${i === step ? 'dash-btn-primary' : 'dash-btn-outline'} dash-btn-sm`}
              onClick={() => setStep(i)}
              style={{ opacity: isComplete(s.id) ? 1 : 0.6 }}
            >
              {s.icon} {s.label}
            </button>
          ))}
        </div>

        <div className="dash-card" style={{ padding: 20 }}>
          <h3 style={{ marginBottom: 8 }}>{steps[step].icon} {steps[step].label}</h3>
          {step === 0 && (
            <p style={{ color: 'var(--nf-text-muted)', fontSize: 13 }}>
              Set up your business details. You can edit these later from your provider dashboard.
            </p>
          )}
          {step === 1 && (
            <p style={{ color: 'var(--nf-text-muted)', fontSize: 13 }}>
              Select the services you offer so customers can find you.
            </p>
          )}
          {step === 2 && (
            <p style={{ color: 'var(--nf-text-muted)', fontSize: 13 }}>
              Create service packages with fixed pricing for customers.
            </p>
          )}
          {step === 3 && (
            <p style={{ color: 'var(--nf-text-muted)', fontSize: 13 }}>
              Upload work samples to showcase your quality.
            </p>
          )}
          {step === 4 && (
            <p style={{ color: 'var(--nf-text-muted)', fontSize: 13 }}>
              Add a profile photo and cover image.
            </p>
          )}
          {step === 5 && (
            <div>
              <p style={{ color: 'var(--nf-text-muted)', fontSize: 13 }}>
                Optional. Add your map location so customers nearby can find you on the map. You can skip this and add it later from your dashboard.
              </p>
              <p style={{ fontSize: 12, color: onboardingHasLocation ? 'var(--nf-success)' : 'var(--nf-text-muted)', margin: '12px 0 8px' }}>
                {onboardingHasLocation ? '✓ Location saved' : 'No map location saved yet'}
              </p>
              <button type="button" className="dash-btn dash-btn-outline" onClick={captureOnboardingLocation} disabled={locating}>
                {locating ? 'Locating...' : '📍 Use my current location'}
              </button>
              {locationNotice && (
                <p style={{ fontSize: 12, color: locationNotice.startsWith('✓') ? '#16a34a' : 'var(--nf-text-muted)', margin: '8px 0 0' }}>
                  {locationNotice}
                </p>
              )}
            </div>
          )}
          {step === 6 && (
            <p style={{ color: 'var(--nf-text-muted)', fontSize: 13 }}>
              Submit identity verification to build trust.
            </p>
          )}
          {step === 7 && (
            <p style={{ color: 'var(--nf-text-muted)', fontSize: 13 }}>
              Set your weekly availability schedule.
            </p>
          )}
          {step === 8 && (
            <p style={{ color: 'var(--nf-text-muted)', fontSize: 13 }}>
              Enable emergency availability if you offer urgent services.
            </p>
          )}
          {step === 8 && (
            <p style={{ color: 'var(--nf-text-muted)', fontSize: 13 }}>
              Review your setup and complete onboarding.
            </p>
          )}

          <div style={{ marginTop: 16, display: 'flex', gap: 8, justifyContent: 'space-between' }}>
            <button className="dash-btn dash-btn-outline" onClick={prevStep} disabled={step === 0}>← Previous</button>
            {step < steps.length - 1 ? (
              <button className="dash-btn dash-btn-primary" onClick={nextStep}>Next →</button>
            ) : (
              <button className="dash-btn dash-btn-primary" onClick={async () => {
                setSaving(true)
                await saveOnboardingLocation()
                setSaving(false)
                onComplete()
              }}>
                {saving ? 'Completing...' : 'Complete onboarding'}
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

function App() {
  const [page, setPage] =
    useState('home')


  const [dbServices, setDbServices] =
    useState(defaultServices)

  const [dbProviders, setDbProviders] =
    useState([])

  const [serviceSlugToIdMap, setServiceSlugToIdMap] =
    useState({})

  const [serviceNameToIdMap, setServiceNameToIdMap] =
    useState({})

  const [selectedService, setSelectedService] =
    useState(null)

  const [selectedProvider, setSelectedProvider] =
    useState(null)

  const [shareableProvider, setShareableProvider] = useState(null)

  const [reviewBookingId, setReviewBookingId] = useState(null)

  const [user, setCurrentUser] =
    useState(null)

  const [loadingData, setLoadingData] =
    useState(true)

  const [selectedConversation, setSelectedConversation] = useState(null)
  const [chatPartner, setChatPartner] = useState(null)
  const [customerLocation, setCustomerLocation] = useState(null)

  const [foodCart, setFoodCart] = useState([])
  const [foodRestaurant, setFoodRestaurant] = useState(null)
  const [foodPlacedOrderId, setFoodPlacedOrderId] = useState(null)
  const [dispatchBookingId, setDispatchBookingId] = useState(null)
const [foodBackPage, setFoodBackPage] = useState('home')
const [marketplaceBackPage, setMarketplaceBackPage] = useState('home')
const [selectedServiceCategory, setSelectedServiceCategory] = useState('')

// Rider-access tracking for providers who signed up via the Dispatch Riders
// service. Such providers stay on the 'provider' role but, after their rider
// verification is approved, gain access to the rider dashboard too.
const [riderOnboarding, setRiderOnboarding] = useState(false)
const [riderApproved, setRiderApproved] = useState(false)
const [riderHasRow, setRiderHasRow] = useState(false)

const loadRiderAccess = useCallback(async (userId) => {
  if (!userId) {
    setRiderApproved(false)
    setRiderHasRow(false)
    return
  }
  const { data: rider } = await supabase
    .from('riders')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle()
  setRiderHasRow(!!rider)
  if (!rider) {
    setRiderApproved(false)
    return
  }
  const { data: ver } = await supabase
    .from('rider_verifications')
    .select('status')
    .eq('rider_user_id', userId)
    .maybeSingle()
  setRiderApproved(ver?.status === 'approved')
}, [])

const canRiderDashboard =
  user?.role === 'rider' ||
  (user?.role === 'provider' && (riderOnboarding || riderHasRow || riderApproved))

useEffect(() => {
  if (user?.user_id) {
    loadRiderAccess(user.user_id)
  } else {
    setRiderApproved(false)
    setRiderHasRow(false)
  }
}, [user, loadRiderAccess])

  const openVerifiedDashboard = async () => {
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser()

    if (!authUser) {
      setCurrentUser(null)
      localStorage.removeItem('naijafixUser')
      setPage('login')
      return
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', authUser.id)
      .maybeSingle()

    if (profileError || !profile) {
      console.error('Could not resolve dashboard profile:', profileError)

      setCurrentUser(null)
      localStorage.removeItem('naijafixUser')
      setPage('login')
      return
    }

    const appUser = buildAppUser(profile, authUser)
    saveLocalAppUser(appUser)
    setCurrentUser(appUser)

    const role = String(appUser.role || 'customer').trim().toLowerCase()

    setPage(
      role === 'admin'
        ? 'admin-dashboard'
        : role === 'provider'
          ? 'provider-dashboard'
          : role === 'rider'
            ? 'rider-dashboard'
            : role === 'restaurant'
              ? 'restaurant-dashboard'
              : 'dashboard'
    )
  }

  const isInitialLoad = useRef(true)

  const getOrCreateConversation = async (otherUserId, otherUserName, otherUserAvatar, bookingId, dispatchBookingId = null) => {
    if (!user?.user_id) return null

    // Dispatch chat is keyed only by dispatch_booking_id. Participants are
    // derived from the booking and assigned rider; caller-supplied IDs are
    // never trusted for dispatch conversations.
    if (dispatchBookingId != null) {
      const { data: booking, error: bookingError } = await supabase
        .from('dispatch_bookings')
        .select('id, customer_user_id, rider_id')
        .eq('id', dispatchBookingId)
        .maybeSingle()

      if (bookingError || !booking) {
        alert('Could not load this dispatch booking for chat.')
        return null
      }

      let riderUserId = null
      if (booking.rider_id != null) {
        const { data: rider, error: riderError } = await supabase
          .from('riders')
          .select('user_id')
          .eq('id', booking.rider_id)
          .maybeSingle()
        if (riderError) {
          alert('Could not verify the assigned rider for this dispatch booking.')
          return null
        }
        riderUserId = rider?.user_id || null
      }

      const isCustomer = user.user_id === booking.customer_user_id
      const isRider = !!riderUserId && user.user_id === riderUserId
      if (!isCustomer && !isRider) {
        alert('You are not allowed to chat for this dispatch booking.')
        return null
      }
      if (!riderUserId) {
        alert('Chat is available after a rider is assigned to this dispatch booking.')
        return null
      }

      const otherId = isCustomer ? riderUserId : booking.customer_user_id
      const otherName = isCustomer ? 'Assigned rider' : 'Customer'

      const { data: existing, error: existingError } = await supabase
        .from('conversations')
        .select('*')
        .eq('dispatch_booking_id', dispatchBookingId)
        .maybeSingle()

      if (existingError) {
        if (/column .*dispatch_booking_id/i.test(existingError.message || '') || /does not exist/i.test(existingError.message || '')) {
          alert('Dispatch chat is not available until the dispatch chat migration is applied.')
        } else {
          alert('Could not start conversation: ' + existingError.message)
        }
        return null
      }
      if (existing) return existing

      const { data, error } = await supabase
        .from('conversations')
        .insert({
          dispatch_booking_id: dispatchBookingId,
          customer_user_id: booking.customer_user_id,
          provider_user_id: riderUserId,
          customer_name: isCustomer ? (user.name || 'Customer') : otherName,
          provider_name: isCustomer ? otherName : (user.name || 'Rider'),
        })
        .select('*')
        .single()

      if (error) {
        if (/column .*dispatch_booking_id/i.test(error.message || '') || /does not exist/i.test(error.message || '')) {
          alert('Dispatch chat is not available until the dispatch chat migration is applied.')
        } else {
          console.error('Failed to create dispatch conversation:', error)
          alert('Could not start conversation: ' + error.message)
        }
        return null
      }
      return data
    }

    if (!otherUserId) {
      alert('Unable to start conversation: this provider profile is incomplete. Please contact Ewizzy support.')
      return null
    }

    const { data: existing } = await supabase
      .from('conversations')
      .select('*')
      .or(`and(customer_user_id.eq.${user.user_id},provider_user_id.eq.${otherUserId}),and(provider_user_id.eq.${user.user_id},customer_user_id.eq.${otherUserId})`)
      .maybeSingle()

    if (existing) {
      return existing
    }

    const isCustomer = user.role === 'customer'
    const { data, error } = await supabase
      .from('conversations')
      .insert({
        booking_id: bookingId || null,
        customer_user_id: isCustomer ? user.user_id : otherUserId,
        provider_user_id: isCustomer ? otherUserId : user.user_id,
        customer_name: isCustomer ? user.name : otherUserName,
        provider_name: isCustomer ? otherUserName : user.name,
      })
      .select('*')
      .single()

    if (error) {
      console.error('Failed to create conversation:', error)
      alert('Could not start conversation: ' + error.message)
      return null
    }

    return data
  }

  useEffect(() => {
    const loadInitialData = async () => {
      setLoadingData(true)

      const [servicesResult, providersResult, providerServicesResult] =
        await Promise.all([
          supabase
            .from('services')
            .select('*')
            .eq('active', true)
            .order('name', {
              ascending: true,
            }),

          supabase
            .from('providers')
            .select('*')
            .order('business_name', {
              ascending: true,
            }),

          // Provider service relationships. Customers can read these
          // (RLS: "Anyone can view provider-service relationships").
          supabase
            .from('provider_services')
            .select('provider_user_id, service_id'),
        ])

        if (
          !servicesResult.error &&
          servicesResult.data &&
          servicesResult.data.length > 0
        ) {
          const slugMap = {}
          const nameMap = {}
          servicesResult.data.forEach((s) => {
            if (s.slug) slugMap[s.slug] = s.id
            if (s.name) nameMap[s.name] = s.id
          })
          setServiceSlugToIdMap(slugMap)
          setServiceNameToIdMap(nameMap)
          setDbServices(
            dedupeServices([...defaultServices, ...servicesResult.data])
          )
        }

      if (servicesResult.error) {
        console.error(
          'Failed to load services:',
          servicesResult.error
        )
      }

      // Enrich each provider with the normalized service tokens they actually
      // offer (from provider_services). A provider's providers.category is
      // only a coarse fallback; their real, multi-service offering lives in
      // provider_services. Without this, a provider whose category is
      // "General" is invisible to customers browsing by service.
      const serviceById = new Map(
        (servicesResult.data || []).map((s) => [s.id, s])
      )
      const serviceTokenByProvider = new Map()
      ;(providerServicesResult.data || []).forEach((ps) => {
        const service = serviceById.get(ps.service_id)
        if (!service) return
        const tokens =
          serviceTokenByProvider.get(ps.provider_user_id) || new Set()
        tokens.add(normalizeCategory(service.name))
        tokens.add(normalizeCategory(service.category))
        serviceTokenByProvider.set(ps.provider_user_id, tokens)
      })

      if (providersResult.error) {
        console.error(
          'Failed to load providers:',
          providersResult.error
        )
      } else {
        setDbProviders(
          (providersResult.data || []).map((provider) => ({
            ...provider,
            serviceTokens:
              serviceTokenByProvider.get(provider.user_id) || new Set(),
          }))
        )
      }

      setLoadingData(false)
    }

    loadInitialData()
  }, [])

  useEffect(() => {
    const loadCurrentUser = async () => {
      const shouldSetInitialPage = isInitialLoad.current
      isInitialLoad.current = false

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        setCurrentUser(null)
        return
      }

      const { data: profile, error: profileError } =
        await supabase
          .from('profiles')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle()

      if (profileError) {
        // Distinguish temporary/network errors from genuine permission errors.
        const transient =
          /fetch|network|timeout|connection|connection refused|connection terminated/i
            .test(profileError.message || '')

        console.error(
          'Failed to load user profile during bootstrap:',
          profileError
        )

        if (transient) {
          // Retry after a short delay instead of dead-ending the user.
          await new Promise((resolve) => setTimeout(resolve, 800))
          const retry = await supabase
            .from('profiles')
            .select('*')
            .eq('user_id', user.id)
            .maybeSingle()

          if (!retry.error && retry.data) {
const appUser = {
        id: retry.data.id,
        user_id: user.id,
        name: retry.data.full_name || '',
        email: retry.data.email || user.email || '',
        phone: retry.data.phone || '',
        role: String(retry.data.role || 'customer').trim().toLowerCase(),
        avatar_url: retry.data.avatar_url || '',
      }

      setCurrentUser(appUser)
      localStorage.setItem('naijafixUser', JSON.stringify(appUser))

      if (retry.data.latitude != null && retry.data.longitude != null) {
        setCustomerLocation({
          latitude: retry.data.latitude,
          longitude: retry.data.longitude,
          location: retry.data.location || '',
        })
      }

const targetPage =
              appUser.role === 'admin'
                ? 'admin-dashboard'
                : appUser.role === 'provider'
                ? 'provider-dashboard'
                : appUser.role === 'rider'
                ? 'rider-dashboard'
                : appUser.role === 'restaurant'
                ? 'restaurant-dashboard'
                : 'dashboard'

            // Always route to the correct dashboard when the current page
            // is a dashboard page, not just on initial load. This ensures
            // role changes (e.g. customer -> rider) take effect after login
            // or page refresh without needing a manual page navigation.
            if (shouldSetInitialPage || page === 'dashboard' || page === 'provider-dashboard' || page === 'rider-dashboard' || page === 'restaurant-dashboard' || page === 'admin-dashboard') {
              setPage(targetPage)
            }
            return
          }
        }

        alert(
          'Your account is signed in, but your Ewizzy profile could not be loaded: ' +
          profileError.message
        )

        setCurrentUser(null)
        return
      }

      if (!profile) {
        // The database trigger should guarantee a profile exists. If we
        // still see none, retry once before surfacing a permanent error —
        // this covers the brief window where the trigger has not committed.
        await new Promise((resolve) => setTimeout(resolve, 800))
        const retry = await supabase
          .from('profiles')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle()

        if (retry.data) {
          const appUser = {
            id: retry.data.id,
            user_id: user.id,
            name: retry.data.full_name || '',
            email: retry.data.email || user.email || '',
            phone: retry.data.phone || '',
            role: String(retry.data.role || 'customer').trim().toLowerCase(),
            avatar_url: retry.data.avatar_url || '',
          }

          setCurrentUser(appUser)
          localStorage.setItem('naijafixUser', JSON.stringify(appUser))

          const targetPage =
            appUser.role === 'admin'
              ? 'admin-dashboard'
              : appUser.role === 'provider'
              ? 'provider-dashboard'
              : appUser.role === 'rider'
              ? 'rider-dashboard'
              : appUser.role === 'restaurant'
              ? 'restaurant-dashboard'
              : 'dashboard'

          if (shouldSetInitialPage || page === 'dashboard' || page === 'provider-dashboard' || page === 'rider-dashboard' || page === 'restaurant-dashboard' || page === 'admin-dashboard') {
            setPage(targetPage)
          }
          return
        }

        console.error(
          'No NaijaFix profile found for authenticated user after retry:',
          user.id
        )

        alert(
          'You are signed in to Ewizzy, but no Ewizzy profile was found for this account. Please contact support.'
        )

        setCurrentUser(null)
        return
      }

      const appUser = {
        id: profile.id,
        user_id: user.id,
        name:
          profile.full_name || '',
        email:
          profile.email ||
          user.email ||
          '',
        phone:
          profile.phone || '',
        role:
          String(profile.role || 'customer').trim().toLowerCase(),
        avatar_url:
          profile.avatar_url ||
          '',
      }

      setCurrentUser(appUser)

      localStorage.setItem(
        'naijafixUser',
        JSON.stringify(appUser)
      )

      if (profile.latitude != null && profile.longitude != null) {
        setCustomerLocation({
          latitude: profile.latitude,
          longitude: profile.longitude,
          location: profile.location || '',
        })
      }

      const targetPage =
        appUser.role === 'admin'
          ? 'admin-dashboard'
          : appUser.role === 'provider'
          ? 'provider-dashboard'
          : appUser.role === 'rider'
          ? 'rider-dashboard'
          : appUser.role === 'restaurant'
          ? 'restaurant-dashboard'
          : 'dashboard'

      if (shouldSetInitialPage || page === 'dashboard' || page === 'provider-dashboard' || page === 'rider-dashboard' || page === 'restaurant-dashboard' || page === 'admin-dashboard') {
        setPage(targetPage)
      }
    }

    loadCurrentUser()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        // A phone OTP flow publishes its own finished profile, so skip the
        // generic bootstrap for that window rather than racing it.
        if (isPhoneAuthHandoffActive()) return

        loadCurrentUser()
      } else if (event === 'SIGNED_OUT') {
        setCurrentUser(null)
        localStorage.removeItem('naijafixUser')
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const goToService = (service) => {
    setSelectedService(service)
    setPage('services')
  }

  // Open a booking from a notification. Routes to the bookings view that the
  // user is allowed to see; the booking itself is still guarded by RLS, so a
  // user can never be routed to a booking they cannot read.
  const openBookingFromNotification = (bookingId) => {
    if (!bookingId) return
    if (user?.role === 'provider') {
      setPage('provider-dashboard')
    } else if (user?.role === 'admin') {
      setPage('admin-dashboard')
    } else {
      setPage('bookings')
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()

    localStorage.removeItem(
      'naijafixUser'
    )

    setCurrentUser(null)
    setSelectedService(null)
    setSelectedProvider(null)
    setPage('home')
  }

  const dashboardPageByRole =
    user?.role === 'admin'
      ? 'admin-dashboard'
      : user?.role === 'provider'
      ? 'provider-dashboard'
      : user?.role === 'rider'
      ? 'rider-dashboard'
      : user?.role === 'restaurant'
      ? 'restaurant-dashboard'
      : 'dashboard'

  const effectivePage = !user
    ? page
    : page === 'admin-dashboard' && user?.role !== 'admin'
    ? 'home'
    : page === 'admin-profile' && user?.role !== 'admin'
    ? 'home'
    : page === 'provider-profile' && user?.role !== 'provider'
    ? 'home'
    : page === 'restaurant-profile' && user?.role !== 'restaurant'
    ? 'home'
    : page === 'rider-dashboard' && canRiderDashboard
    ? 'rider-dashboard'
    : page === 'dashboard' || page === 'provider-dashboard' || page === 'rider-dashboard' || page === 'restaurant-dashboard'
    ? dashboardPageByRole
    : page

  if (effectivePage === 'login') {
    return (
      <>

        <Login
          setPage={setPage}
          onBack={() => setPage('home')}
          onSignup={() =>
            setPage('signup')
          }
          onDashboard={() => {
            void openVerifiedDashboard()
          }}
        />
      </>
    )
  }

  if (effectivePage === 'signup') {
    return (
      <Signup
        onBack={() => setPage('home')}
        onLogin={() => {
          void openVerifiedDashboard()
        }}
      />
    )
  }

  if (effectivePage === 'provider-onboarding') {
    return (
      <ProviderOnboarding
        user={user}
        onBack={() => setPage('provider-dashboard')}
        onComplete={() => setPage('provider-dashboard')}
      />
    )
  }

  if (effectivePage === 'provider-signup') {
    return (
      <Signup
        initialRole="provider"
        onBack={() => setPage('home')}
        onLogin={() => {
          void openVerifiedDashboard()
        }}
        onDispatchRiderSignup={() => {
          setRiderOnboarding(true)
          void openVerifiedDashboard().then(() => setPage('rider-dashboard'))
        }}
      />
    )
  }


  if (effectivePage === 'restaurant-signup') {
    return (
      <Suspense fallback={<LoadingState text="Loading restaurant signup..." />}>
        <RestaurantSignup
          user={user}
          onBack={() => setPage('home')}
          onSuccess={() => setPage('restaurant-dashboard')}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'admin-dashboard') {
    return (
      <AdminDashboard
        key="admin-dashboard"
        user={user}
        onLogout={handleLogout}
        onHome={() => setPage('home')}
        onProfile={() => setPage('admin-profile')}
      />
    )
  }

  if (effectivePage === 'provider-dashboard') {
    return (
      <ProviderDashboard
        key="provider-dashboard"
        user={user}
        onHome={() => setPage('home')}
        onNotifications={() =>
          setPage('provider-notifications')
        }
        onConversations={() =>
          setPage('conversations')
        }
        onBookings={() =>
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }
        onProfile={() => setPage('provider-profile')}
        onLogout={handleLogout}
         onFindService={() => {
           setMarketplaceBackPage('provider-dashboard')
           setPage('all-services')
         }}
onFood={() => { setFoodBackPage('provider-dashboard'); setPage('food') }}
        riderApproved={riderApproved}
        onRiderDashboard={() => setPage('rider-dashboard')}
      />
    )
  }

  if (effectivePage === 'provider-profile') {
    return (
      <Suspense fallback={<LoadingState text="Loading provider profile..." />}>
        <ProviderProfile
          key="provider-profile"
          user={user}
          onBack={() => setPage('provider-dashboard')}
          onLogout={handleLogout}
          setPage={setPage}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'restaurant-profile') {
    return (
      <Suspense fallback={<LoadingState text="Loading restaurant profile..." />}>
        <RestaurantProfile
          key="restaurant-profile"
          user={user}
          onBack={() => setPage('restaurant-dashboard')}
          onLogout={handleLogout}
          setPage={setPage}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'admin-profile') {
    return (
      <Suspense fallback={<LoadingState text="Loading admin profile..." />}>
        <AdminProfile
          key="admin-profile"
          user={user}
          onBack={() => setPage('admin-dashboard')}
          onLogout={handleLogout}
          setPage={setPage}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'user-settings') {
    return (
      <Suspense fallback={<LoadingState text="Loading settings..." />}>
        <UserSettings
          key="user-settings"
          user={user}
          onBack={() => setPage('profile')}
          onLogout={handleLogout}
          setPage={setPage}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'account-management') {
    return (
      <Suspense fallback={<LoadingState text="Loading account..." />}>
        <AccountManagement
          key="account-management"
          user={user}
          onBack={() => setPage('profile')}
          onLogout={handleLogout}
          setPage={setPage}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'unified-onboarding') {
    return (
      <Suspense fallback={<LoadingState text="Loading onboarding..." />}>
        <UnifiedOnboarding
          key="unified-onboarding"
          user={user}
          onBack={() => setPage('dashboard')}
          onComplete={() => setPage('profile')}
          setPage={setPage}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'verification-flow') {
    return (
      <Suspense fallback={<LoadingState text="Loading verification..." />}>
        <VerificationFlow
          key="verification-flow"
          user={user}
          onBack={() => setPage('profile')}
          type={user?.role === 'provider' ? 'provider' : 'customer'}
          setPage={setPage}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'privacy-sharing') {
    return (
      <Suspense fallback={<LoadingState text="Loading privacy..." />}>
        <PrivacySharing
          key="privacy-sharing"
          user={user}
          onBack={() => setPage('profile')}
          setPage={setPage}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'profile-completion') {
    return (
      <Suspense fallback={<LoadingState text="Loading profile..." />}>
        <ProfileCompletion
          key="profile-completion"
          user={user}
          onBack={() => setPage('profile')}
          setPage={setPage}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'dashboard') {
    return (
      <Dashboard
        key="dashboard"
        user={user}
        services={dbServices}
        providers={dbProviders}
        onService={goToService}
        onBookings={() =>
          setPage('bookings')
        }
        onNotifications={() =>
          setPage('notifications')
        }
        onProfile={() =>
          setPage('profile')
        }
        onProviderDashboard={() =>
          setPage('provider-dashboard')
        }
        onAdminDashboard={() =>
          setPage('admin-dashboard')
        }
        onRiderDashboard={() =>
          setPage('rider-dashboard')
        }
        onRestaurantDashboard={() =>
          setPage('restaurant-dashboard')
        }
        onConversations={() =>
          setPage('conversations')
        }
        onFavorites={() =>
          setPage('favorites')
        }
         onRewards={() => setPage('rewards')}
         onFood={() => { setFoodBackPage('dashboard'); setPage('food') }}
        onReviewBooking={(booking) => {
          setReviewBookingId(booking.id)
          setSelectedProvider(null)
          void supabase
            .from('providers')
            .select('*')
            .eq('user_id', booking.provider_user_id)
            .maybeSingle()
            .then((result) => {
              if (result.data) {
                setSelectedProvider(result.data)
                setPage('provider')
              } else if (booking.provider_name) {
                setSelectedProvider({
                  user_id: booking.provider_user_id,
                  business_name: booking.provider_name,
                })
                setPage('provider')
              }
            })
        }}
        onProvider={(provider) => {
          setReviewBookingId(null)
          setSelectedProvider(provider)
          setPage('provider')
        }}
        onLogout={handleLogout}
      />
    )
  }

  if (effectivePage === 'services') {
    return (
      <Services
        service={selectedService}
        providers={dbProviders}
        loading={loadingData}
        customerLocation={customerLocation}
        onBack={() =>
          setPage('dashboard')
        }
        onProvider={(provider) => {
          setReviewBookingId(null)
          setSelectedProvider(provider)
          setPage('provider')
        }}
      />
    )
  }

  if (effectivePage === 'provider') {
    return (
      <ProviderDetails
        provider={selectedProvider}
        service={selectedService}
        user={user}
        customerLocation={customerLocation}
        reviewBookingId={reviewBookingId}
        onShare={() => {
          setShareableProvider(selectedProvider)
          setPage('share-provider')
        }}
        onBack={() => {
          setReviewBookingId(null)
          setPage('services')
        }}
        onRequest={() => {
          setReviewBookingId(null)
          setPage('request')
        }}
        onChat={(provider) => {
          setReviewBookingId(null)
          const conversationPromise = getOrCreateConversation(
            provider.user_id,
            provider.business_name,
            provider.avatar_url,
            null
          )
          conversationPromise.then((conversation) => {
            if (conversation) {
              setSelectedConversation(conversation)
              setChatPartner({
                user_id: provider.user_id,
                name: provider.business_name,
                avatar_url: provider.avatar_url,
              })
              setPage('chat')
            }
          }).catch((error) => {
            console.error('Failed to start conversation:', error)
          })
        }}
      />
    )
  }

  if (effectivePage === 'request') {
    return (
      <RequestService
        provider={selectedProvider}
        service={selectedService}
        serviceSlugToIdMap={serviceSlugToIdMap}
        serviceNameToIdMap={serviceNameToIdMap}
        user={user}
        onBack={() =>
          setPage('provider')
        }
        onComplete={() =>
          setPage('bookings')
        }
      />
    )
  }

  if (effectivePage === 'bookings') {
    return (
      <Bookings
        user={user}
        dbProviders={dbProviders}
        onReviewBooking={(booking) => {
          setReviewBookingId(booking.id)
          setSelectedProvider(null)
          void supabase
            .from('providers')
            .select('*')
            .eq('user_id', booking.provider_user_id)
            .maybeSingle()
            .then((result) => {
              if (result.data) {
                setSelectedProvider(result.data)
                setPage('provider')
              } else if (booking.provider_name) {
                setSelectedProvider({
                  user_id: booking.provider_user_id,
                  business_name: booking.provider_name,
                })
                setPage('provider')
              }
            })
        }}
        onBack={() =>
          setPage('dashboard')
        }
        onChat={async (booking) => {
          let providerId = booking.provider_user_id
          if (!providerId && booking.provider_name) {
            const { data } = await supabase
              .from('providers')
              .select('user_id')
              .eq('business_name', booking.provider_name)
              .maybeSingle()
            providerId = data?.user_id
          }
          if (!providerId) {
            alert('Provider not found for this booking.')
            return
          }
          const conversation = await getOrCreateConversation(
            providerId,
            booking.provider_name,
            null,
            booking.id
          )
          if (conversation) {
            setSelectedConversation(conversation)
            setChatPartner({
              user_id: providerId,
              name: booking.provider_name,
            })
            setPage('chat')
          }
        }}
        onRebook={(provider, serviceName, serviceId) => {
          setSelectedProvider(provider)
          setSelectedService({ id: serviceName || provider.category, name: serviceName || provider.category, category: provider.category, service_id: serviceId || null })
          setPage('request')
        }}
      />
    )
  }

  if (effectivePage === 'notifications') {
    return (
      <Notifications
        user={user}
        onBack={() => setPage('dashboard')}
        onOpenBooking={openBookingFromNotification}
      />
    )
  }

  if (effectivePage === 'favorites') {
    return (
      <Favorites
        user={user}
        onBack={() =>
          setPage('dashboard')
        }
        onProvider={(provider) => {
          setSelectedProvider(provider)
          setPage('provider')
        }}
      />
    )
  }

  if (effectivePage === 'rewards') {
    return (
      <Rewards
        user={user}
        onBack={() => setPage('dashboard')}
      />
    )
  }

  if (effectivePage === 'provider-notifications') {
    return (
      <Notifications
        user={user}
        onBack={() =>
          setPage('provider-dashboard')
        }
        onOpenBooking={openBookingFromNotification}
      />
    )
  }

  if (effectivePage === 'profile') {
    return (
      <CustomerProfile
        user={user}
        onBack={() =>
          setPage('dashboard')
        }
        onLogout={handleLogout}
        ReportForm={ReportForm}
        setPage={setPage}
      />
    )
  }

  if (effectivePage === 'payment-return') {
    return (
      <PaymentReturn
        user={user}
        onBack={() => setPage('dashboard')}
        setPage={setPage}
      />
    )
  }

  if (effectivePage === 'conversations') {
    return (
      <ConversationList
        user={user}
        onBack={() => setPage('dashboard')}
        onChat={(conversation) => {
          const partnerId = conversation.customer_user_id === user?.user_id
            ? conversation.provider_user_id
            : conversation.customer_user_id
          const partnerName = conversation.customer_user_id === user?.user_id
            ? conversation.provider_name
            : conversation.customer_name
          setSelectedConversation(conversation)
          setChatPartner({ user_id: partnerId, name: partnerName })
          setPage('chat')
        }}
      />
    )
  }

  if (effectivePage === 'chat') {
    return (
      <ChatScreen
        user={user}
        conversation={selectedConversation}
        partnerName={chatPartner?.name}
        partnerAvatar={chatPartner?.avatar_url}
        bookingContext={
          selectedConversation?.dispatch_booking_id
            ? 'Dispatch Booking #' + selectedConversation.dispatch_booking_id
            : selectedConversation?.booking_id
              ? 'Booking #' + selectedConversation.booking_id
              : null
        }
        onBack={() => {
          setSelectedConversation(null)
          setChatPartner(null)
          setPage('conversations')
        }}
      />
    )
  }

  if (effectivePage === 'all-services') {
    return (
      <Suspense fallback={<LoadingState text="Loading services..." />}>
        <ViewAllServices
          initialCategory={selectedServiceCategory}
          onBack={() => {
            setPage(marketplaceBackPage)
            setMarketplaceBackPage('home')
          }}
          onService={goToService}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'food') {
    return (
      <Suspense fallback={<LoadingState text="Loading food marketplace..." />}>
        <FoodMarketplace
          onBack={() => setPage(foodBackPage)}
          onViewCart={() => setPage('food-cart')}
          onViewOrders={() => setPage('food-orders')}
          cart={foodCart}
          onUpdateCart={setFoodCart}
          onRestaurantChange={setFoodRestaurant}
          onRestaurantDashboard={() => setPage('restaurant-dashboard')}
          onRiderDashboard={() => setPage('rider-dashboard')}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'food-cart') {
    return (
      <Suspense fallback={<LoadingState text="Loading cart..." />}>
        <FoodCart
          cart={foodCart}
          restaurant={foodRestaurant}
          deliveryFee={foodCart[0]?.deliveryFee || 0}
          user={user}
          onUpdateCart={setFoodCart}
          onBack={() => setPage('food')}
          onProceed={() => setPage('food-checkout')}
          onSignIn={() => setPage('login')}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'food-checkout') {
    return (
      <Suspense fallback={<LoadingState text="Loading checkout..." />}>
        <FoodCheckout
          cart={foodCart}
          restaurant={foodRestaurant}
          deliveryFee={foodCart[0]?.deliveryFee || 0}
          user={user}
          customerLocation={customerLocation}
          onBack={() => setPage('food-cart')}
          onSignIn={() => setPage('login')}
          onPlaced={({ order }) => {
            setFoodPlacedOrderId(order.id)
            setFoodCart([])
            setFoodRestaurant(null)
            setPage('food-order-placed')
          }}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'food-order-placed') {
    return (
      <Suspense fallback={<LoadingState text="Loading order..." />}>
        <FoodOrderStatus
          orderId={foodPlacedOrderId}
          user={user}
          onBack={() => setPage('food')}
          onBrowseFood={() => setPage('food')}
          onViewOrders={() => setPage('food-orders')}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'food-orders') {
    return (
      <Suspense fallback={<LoadingState text="Loading your food orders..." />}>
        <FoodOrderHistory
          user={user}
          onBack={() => setPage('food')}
          onBrowseFood={() => setPage('food')}
          onOpenOrder={(id) => {
            setFoodPlacedOrderId(id)
            setPage('food-order-placed')
          }}
          onSignIn={() => setPage('login')}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'restaurant-dashboard') {
    return (
      <Suspense fallback={<LoadingState text="Loading restaurant dashboard..." />}>
        <RestaurantDashboard
          user={user}
          onBack={() => setPage('home')}
          onRegister={() => setPage('restaurant-signup')}
          onProfile={() => setPage('restaurant-profile')}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'rider-dashboard') {
    return (
      <Suspense fallback={<LoadingState text="Loading rider dashboard..." />}>
        <RiderDashboard
          user={user}
          onBack={() => setPage('home')}
          onLogin={() => setPage('login')}
          onSignup={() => setPage('provider-signup')}
          onLogout={() => setPage('login')}
          onChatDispatch={async (dispatchBookingId) => {
            const conversation = await getOrCreateConversation(null, null, null, null, dispatchBookingId)
            if (conversation) {
              setSelectedConversation(conversation)
              setChatPartner({
                user_id:
                  conversation.provider_user_id === user?.user_id
                    ? conversation.customer_user_id
                    : conversation.provider_user_id,
                name: user?.role === 'rider' ? 'Customer' : 'Assigned rider',
              })
              setPage('chat')
            }
          }}
        />
      </Suspense>
    )
  }

  if (effectivePage === 'terms') {
    return (
      <Suspense fallback={<LoadingState text="Loading terms..." />}>
        <TermsOfService />
      </Suspense>
    )
  }

  if (effectivePage === 'privacy') {
    return (
      <Suspense fallback={<LoadingState text="Loading privacy policy..." />}>
        <PrivacyPolicy />
      </Suspense>
    )
  }

  if (effectivePage === 'cancellation') {
    return (
      <Suspense fallback={<LoadingState text="Loading cancellation policy..." />}>
        <CancellationPolicy />
      </Suspense>
    )
  }

  if (effectivePage === 'acceptable-use') {
    return (
      <Suspense fallback={<LoadingState text="Loading acceptable use policy..." />}>
        <AcceptableUsePolicy />
      </Suspense>
    )
  }

  if (effectivePage === 'dispute-policy') {
    return (
      <Suspense fallback={<LoadingState text="Loading dispute policy..." />}>
        <DisputePolicy />
      </Suspense>
    )
  }

  if (effectivePage === 'share-provider') {
    return (
      <Suspense fallback={<LoadingState text="Loading provider profile..." />}>
        <ShareableProvider
          provider={shareableProvider}
          onBack={() => {
            setShareableProvider(null)
            setPage('provider')
          }}
        />
      </Suspense>
    )
  }

  return (
    <Home
      services={dbServices}
      onLogin={() =>
        setPage('login')
      }
      onSignup={() =>
        setPage('signup')
      }
      onProviderSignup={() =>
        setPage('provider-signup')
      }
      onRestaurantSignup={() =>
        setPage('restaurant-signup')
      }
      onService={goToService}
      onViewAllServices={(categoryId) => {
        setSelectedServiceCategory(categoryId || '')
        setPage('all-services')
      }}
      onFood={() => setPage('food')}
      setPage={setPage}
      onDispatch={() => setPage('dispatch')}
      user={user}
    />
  )
}

export default App



