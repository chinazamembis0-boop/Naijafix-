import { useEffect, useState, useCallback, useRef } from 'react'
import { supabase, getSignedStorageUrl } from '../supabase.js'
import { Logo } from './Logo.jsx'
import { STORAGE_BUCKETS } from '../lib/profileTypes.js'
import { refreshSignedUrl } from '../lib/mediaUtils.js'
import { ImageModal } from './DashboardUI.jsx'

function readProviderIdFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search.slice(1))
    const id = params.get('provider')
    if (id) return id
  } catch {
    // ignore
  }
  return null
}

export default function ShareableProvider({ provider, onBack }) {
  const [samples, setSamples] = useState([])
  const [packages, setPackages] = useState([])
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState(provider || null)

  const [coverUrl, setCoverUrl] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [modalImage, setModalImage] = useState('')

  const coverPathRef = useRef('')
  const avatarPathRef = useRef('')
  const samplesRef = useRef([])
  const lastRefreshRef = useRef(0)

  useEffect(() => {
    let cancelled = false

    const resolveProfile = async () => {
      // Prefer the prop (in-app navigation), but fall back to the URL so a
      // cold-loaded shared link can resolve the provider without state.
      let target = provider
      if (!target?.user_id) {
        const urlId = readProviderIdFromUrl()
        if (urlId) {
          const { data } = await supabase
            .from('providers')
            .select('*')
            .eq('user_id', urlId)
            .maybeSingle()
          if (!cancelled && data) {
            target = data
          }
        }
      }

      if (!target?.user_id) {
        if (!cancelled) {
          setProfile(null)
          setLoading(false)
        }
        return
      }

      if (!cancelled) {
        setProfile(target)
      }

      // Generate signed URL for cover image
      if (target.cover_image_url) {
        coverPathRef.current = target.cover_image_url
        try {
          const url = await getSignedStorageUrl('profile-photos', target.cover_image_url)
          if (!cancelled) setCoverUrl(url)
        } catch {
          if (!cancelled) setCoverUrl('')
        }
      }

      if (target.avatar_url) {
        avatarPathRef.current = target.avatar_url
        try {
          const url = await getSignedStorageUrl('profile-photos', target.avatar_url)
          if (!cancelled) setAvatarUrl(url)
        } catch {
          if (!cancelled) setAvatarUrl('')
        }
      }

      try {
        const [samplesRes, packagesRes, reviewsRes] = await Promise.all([
          supabase.from('provider_work_samples').select('*').eq('provider_user_id', target.user_id).order('sort_order', { ascending: true }).order('created_at', { ascending: false }),
          supabase.from('service_packages').select('*').eq('provider_user_id', target.user_id),
          supabase.from('reviews').select('*').eq('provider_user_id', target.user_id).order('created_at', { ascending: false }).limit(10),
        ])

        const signedSamples = []
        for (const s of (samplesRes.data || [])) {
          try {
            const url = await getSignedStorageUrl('provider-work-samples', s.image_url)
            signedSamples.push({ ...s, signedUrl: url })
          } catch {
            signedSamples.push({ ...s, signedUrl: '' })
          }
        }

        if (!cancelled) {
          samplesRef.current = samplesRes.data || []
          setSamples(signedSamples)
          setPackages(packagesRes.data || [])
          setReviews(reviewsRes.data || [])
        }
      } catch (error) {
        console.error('Failed to load shareable profile:', error)
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    resolveProfile()

    return () => {
      cancelled = true
    }
  }, [provider, provider?.user_id])

  // Auto-refresh signed URLs before they expire (1 hour) and when returning to the app
  const refreshAllUrls = useCallback(async () => {
    const now = Date.now()
    if (now - lastRefreshRef.current < 2 * 60 * 1000) return
    lastRefreshRef.current = now

    if (coverPathRef.current) {
      try {
        const newUrl = await refreshSignedUrl(STORAGE_BUCKETS.profilePhotos, coverPathRef.current)
        setCoverUrl(newUrl)
      } catch {
        // Graceful failure
      }
    }

    if (avatarPathRef.current) {
      try {
        const newUrl = await refreshSignedUrl(STORAGE_BUCKETS.profilePhotos, avatarPathRef.current)
        setAvatarUrl(newUrl)
      } catch {
        // Graceful failure
      }
    }

    const refreshed = await Promise.all(
      samplesRef.current.map(async (sample) => {
        try {
          const newUrl = await refreshSignedUrl(STORAGE_BUCKETS.providerWorkSamples, sample.image_url)
          return { ...sample, signedUrl: newUrl }
        } catch {
          return sample
        }
      })
    )
    setSamples(refreshed)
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

  const activeProfile = profile

  const handleShare = async () => {
    const target = activeProfile
    if (!target?.user_id) return
    const url = window.location.origin + '/share-provider?provider=' + target.user_id
    if (navigator.share) {
      try {
        await navigator.share({ title: target.business_name, text: target.description || '', url })
        return
      } catch {
        // fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      alert('Link copied to clipboard')
    } catch {
      alert(url)
    }
  }

  if (loading || !activeProfile) {
    return (
      <div className="inner-page">
        <header className="inner-header">
          <button className="back-link" onClick={onBack}>Back</button>
          <Logo size="small" showTagline={false} />
        </header>
        <main className="inner-content"><div className="empty-box large-empty"><span>⏳</span><h4>Loading provider...</h4></div></main>
      </div>
    )
  }

  const averageRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length).toFixed(1)
    : null

  return (
    <div className="inner-page">
      <header className="inner-header">
        <button className="back-link" onClick={onBack}>Back</button>
        <Logo size="small" showTagline={false} />
      </header>
      <main className="provider-details">
        {coverUrl && (
          <div style={{ width: '100%', height: 180, borderRadius: 12, overflow: 'hidden', marginBottom: 16 }}>
            <img src={coverUrl} alt="Cover" style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'pointer' }} onClick={() => setModalImage(coverUrl)} />
          </div>
        )}
        <div className="large-avatar">
          {avatarUrl ? (
            <img src={avatarUrl} alt={activeProfile.business_name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%', cursor: 'pointer' }} onClick={() => setModalImage(avatarUrl)} />
          ) : (
            activeProfile.business_name?.charAt(0)?.toUpperCase() || 'P'
          )}
        </div>
        <h2>{activeProfile.business_name}</h2>
        {activeProfile.verified && <span className="verified-badge">Verified provider</span>}
        {averageRating && <span className="verified-badge" style={{ background: '#fef3c7', color: '#92400e' }}>Star {averageRating} ({reviews.length} reviews)</span>}
        {activeProfile.emergency_available && <span className="verified-badge" style={{ background: '#fee2e2', color: '#991b1b' }}>Emergency available</span>}
        <p className="provider-location">Location {activeProfile.location || 'not provided'}</p>
        <section className="details-card">
          <h3>About this provider</h3>
          <p>{activeProfile.description || 'This provider has not added a description yet.'}</p>
        </section>
        {packages.length > 0 && (
          <section className="details-card">
            <h3>Service packages</h3>
            <div className="sample-grid">
              {packages.map((pkg) => (
                <div key={pkg.id} style={{ background: 'var(--nf-bg)', padding: 12, borderRadius: 10 }}>
                  <strong>{pkg.name}</strong>
                  <p style={{ margin: '4px 0', fontSize: 13 }}>{pkg.description}</p>
                  <p style={{ fontWeight: 800, color: 'var(--nf-navy)' }}>N{Number(pkg.price).toLocaleString()}</p>
                </div>
              ))}
            </div>
          </section>
        )}
        {samples.length > 0 && (
          <section className="details-card">
            <h3>Portfolio</h3>
            <div className="sample-grid">
              {samples.map((s) => (
                <div key={s.id} style={{ background: 'var(--nf-bg)', borderRadius: 10, overflow: 'hidden' }}>
                  {s.signedUrl ? <img src={s.signedUrl} alt={s.title || s.caption || 'Work sample'} loading="lazy" style={{ width: '100%', height: 160, objectFit: 'cover' }} /> : null}
                  {(s.title || s.caption) && <p style={{ margin: '8px 12px 4px', fontWeight: 600, fontSize: 13 }}>{s.title || s.caption}</p>}
                  {s.description && <p style={{ margin: '0 12px 8px', fontSize: 12, color: 'var(--nf-text-muted)' }}>{s.description}</p>}
                </div>
              ))}
            </div>
          </section>
        )}
        {reviews.length > 0 && (
          <section className="details-card">
            <h3>Reviews</h3>
            {reviews.map((r) => (
              <div key={r.id} style={{ borderBottom: '1px solid #e2e8e4', padding: '10px 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><strong>Star {r.rating}/5</strong><small style={{ color: 'var(--nf-text-muted)' }}>{new Date(r.created_at).toLocaleDateString()}</small></div>
                {r.comment && <p style={{ margin: '4px 0', fontSize: 14 }}>{r.comment}</p>}
                {r.provider_response && <div style={{ background: 'var(--nf-navy-light)', padding: 8, borderRadius: 6, marginTop: 6 }}><strong style={{ fontSize: 12 }}>Provider response</strong><p style={{ margin: 0, fontSize: 13 }}>{r.provider_response}</p></div>}
              </div>
            ))}
          </section>
        )}
        <button className="primary-full" onClick={handleShare} style={{ marginTop: 16 }}>Share provider</button>
      </main>
      {modalImage && (
        <ImageModal url={modalImage} onClose={() => setModalImage('')} />
      )}
    </div>
  )
}