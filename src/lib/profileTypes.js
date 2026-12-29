export const PROFILE_ROLES = {
  customer: 'customer',
  provider: 'provider',
  restaurant: 'restaurant',
  admin: 'admin',
}

export const PROFILE_ROLE_LABELS = {
  customer: 'Customer',
  provider: 'Service Provider',
  restaurant: 'Restaurant',
  admin: 'Administrator',
}

export const PROFILE_ROLE_ICONS = {
  customer: '👤',
  provider: '🛠️',
  restaurant: '🏪',
  admin: '⚙️',
}

export const VERIFICATION_STATUSES = {
  pending: 'pending',
  approved: 'approved',
  rejected: 'rejected',
  notSubmitted: 'not-submitted',
}

export const STORAGE_BUCKETS = {
  profilePhotos: 'profile-photos',
  customerVerificationDocs: 'customer-verification-documents',
  providerVerificationDocs: 'provider-verification-documents',
  providerWorkSamples: 'provider-work-samples',
}

export const PROFILE_FIELDS = {
  customer: [
    { key: 'full_name', label: 'Full name', type: 'text', required: true },
    { key: 'phone', label: 'Phone', type: 'tel', required: true },
    { key: 'email', label: 'Email', type: 'email', required: false, readOnly: true },
    { key: 'location', label: 'My Location', type: 'text', required: false },
    { key: 'country', label: 'Country', type: 'select', required: false },
    { key: 'state', label: 'State', type: 'select', required: false },
    { key: 'city', label: 'City', type: 'text', required: false },
  ],
  provider: [
    { key: 'business_name', label: 'Business name', type: 'text', required: true },
    { key: 'category', label: 'Category', type: 'select', required: true },
    { key: 'phone', label: 'Phone', type: 'tel', required: true },
    { key: 'email', label: 'Email', type: 'email', required: false },
    { key: 'description', label: 'Description', type: 'textarea', required: false },
    { key: 'location', label: 'Service Location', type: 'text', required: false },
    { key: 'country', label: 'Country', type: 'select', required: false },
    { key: 'state', label: 'State', type: 'select', required: false },
    { key: 'city', label: 'City', type: 'text', required: false },
  ],
  restaurant: [
    { key: 'name', label: 'Restaurant name', type: 'text', required: true },
    { key: 'cuisine', label: 'Cuisine', type: 'text', required: true },
    { key: 'phone', label: 'Phone', type: 'tel', required: true },
    { key: 'email', label: 'Email', type: 'email', required: false },
    { key: 'address', label: 'Address', type: 'text', required: false },
    { key: 'city', label: 'City', type: 'text', required: false },
    { key: 'delivery_fee', label: 'Delivery fee', type: 'number', required: false },
    { key: 'estimated_delivery_minutes', label: 'Est. delivery (minutes)', type: 'number', required: false },
  ],
  admin: [
    { key: 'full_name', label: 'Full name', type: 'text', required: true },
    { key: 'email', label: 'Email', type: 'email', required: false, readOnly: true },
    { key: 'phone', label: 'Phone', type: 'tel', required: false },
  ],
}

export function getProfileFields(role) {
  return PROFILE_FIELDS[role] || PROFILE_FIELDS.customer
}

export function getRoleLabel(role) {
  return PROFILE_ROLE_LABELS[role] || role
}

export function getRoleIcon(role) {
  return PROFILE_ROLE_ICONS[role] || '👤'
}

export const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue',
  'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'Gombe',
  'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara',
  'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau',
  'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara', 'FCT - Abuja',
]

export const LOCATION_COUNTRIES = ['Nigeria']

export function formatReadablePlace(profile) {
  if (!profile) return ''
  const parts = [profile.city, profile.state, profile.country].filter(Boolean)
  return parts.join(', ')
}

export function buildLocationLabel(place) {
  const parts = [place.city, place.state, place.country].filter(Boolean)
  return parts.join(', ')
}
