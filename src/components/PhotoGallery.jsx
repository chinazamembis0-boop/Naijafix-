import { useState, useRef } from 'react'
import { Logo } from './Logo.jsx'

function PhotoGallery({ photos = [], onPhotoClick, onUpload, onDelete, onToggleVisibility, onReorder, uploading = false, editable = true, columns = 3 }) {
  const [lightboxIndex, setLightboxIndex] = useState(null)
  const [dragIndex, setDragIndex] = useState(null)
  const fileInputRef = useRef(null)

  const handleFileSelect = (event) => {
    const file = event.target.files?.[0]
    if (file && onUpload) {
      onUpload(file)
    }
    event.target.value = ''
  }

  const handleDragStart = (index) => {
    if (!editable || !onReorder) return
    setDragIndex(index)
  }

  const handleDragOver = (event, index) => {
    if (!editable || !onReorder || dragIndex === null) return
    event.preventDefault()
  }

  const handleDrop = (index) => {
    if (!editable || !onReorder || dragIndex === null || dragIndex === index) {
      setDragIndex(null)
      return
    }
    const reordered = [...photos]
    const [moved] = reordered.splice(dragIndex, 1)
    reordered.splice(index, 0, moved)
    onReorder(reordered.map((p) => p.id))
    setDragIndex(null)
  }

  const openLightbox = (index) => {
    setLightboxIndex(index)
  }

  const closeLightbox = () => {
    setLightboxIndex(null)
  }

  const nextPhoto = () => {
    if (lightboxIndex !== null && lightboxIndex < photos.length - 1) {
      setLightboxIndex(lightboxIndex + 1)
    }
  }

  const prevPhoto = () => {
    if (lightboxIndex !== null && lightboxIndex > 0) {
      setLightboxIndex(lightboxIndex - 1)
    }
  }

  return (
    <div style={{ width: '100%' }}>
      {editable && (
        <div style={{ marginBottom: 12 }}>
          <button
            className="dash-btn dash-btn-outline dash-btn-full"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            style={{ margin: 0 }}
          >
            {uploading ? 'Uploading...' : '+ Add Photo'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            disabled={uploading}
            onChange={handleFileSelect}
          />
        </div>
      )}

      {photos.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--nf-text-muted)', fontSize: 14 }}>
          No photos yet. {editable ? 'Upload your first photo above.' : ''}
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns}, 1fr)`,
            gap: 8,
          }}
        >
          {photos.map((photo, index) => (
            <div
              key={photo.id}
              draggable={editable && !!onReorder}
              onDragStart={() => handleDragStart(index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDrop={() => handleDrop(index)}
              style={{
                position: 'relative',
                aspectRatio: '1',
                borderRadius: 8,
                overflow: 'hidden',
                border: '1px solid var(--nf-border)',
                background: 'var(--nf-bg)',
                cursor: 'pointer',
                opacity: dragIndex === index ? 0.5 : 1,
              }}
            >
              {photo.signedUrl || photo.url ? (
                <img
                  src={photo.signedUrl || photo.url}
                  alt={photo.caption || 'Photo'}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  onClick={() => openLightbox(index)}
                  loading="lazy"
                />
              ) : (
                <div
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: 24, color: 'var(--nf-text-muted)' }}
                  onClick={() => openLightbox(index)}
                >
                  📷
                </div>
              )}
              {editable && (
                <div
                  style={{
                    position: 'absolute',
                    top: 4,
                    right: 4,
                    display: 'flex',
                    gap: 4,
                  }}
                >
                  {onDelete && (
                    <button
                      onClick={(e) => { e.stopPropagation(); onDelete(photo) }}
                      style={{
                        background: 'rgba(220,38,38,0.9)',
                        color: 'white',
                        border: 'none',
                        borderRadius: 4,
                        padding: '2px 6px',
                        fontSize: 10,
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                      title="Delete"
                    >
                      ✕
                    </button>
                  )}
                </div>
              )}
              {photo.caption && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    left: 0,
                    right: 0,
                    background: 'linear-gradient(transparent, rgba(0,0,0,0.6))',
                    color: 'white',
                    fontSize: 11,
                    padding: '8px 6px 4px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {photo.caption}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightboxIndex !== null && photos[lightboxIndex] && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.9)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'column',
          }}
          onClick={closeLightbox}
        >
          <button
            onClick={closeLightbox}
            style={{
              position: 'absolute',
              top: 16,
              right: 16,
              background: 'rgba(255,255,255,0.2)',
              color: 'white',
              border: 'none',
              borderRadius: 8,
              padding: '8px 12px',
              fontSize: 18,
              cursor: 'pointer',
              zIndex: 1001,
            }}
          >
            ✕
          </button>
          {photos.length > 1 && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); prevPhoto() }}
                disabled={lightboxIndex === 0}
                style={{
                  position: 'absolute',
                  left: 16,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'rgba(255,255,255,0.2)',
                  color: 'white',
                  border: 'none',
                  borderRadius: 8,
                  padding: '12px 16px',
                  fontSize: 24,
                  cursor: lightboxIndex === 0 ? 'not-allowed' : 'pointer',
                  opacity: lightboxIndex === 0 ? 0.3 : 1,
                  zIndex: 1001,
                }}
              >
                ‹
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); nextPhoto() }}
                disabled={lightboxIndex === photos.length - 1}
                style={{
                  position: 'absolute',
                  right: 16,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'rgba(255,255,255,0.2)',
                  color: 'white',
                  border: 'none',
                  borderRadius: 8,
                  padding: '12px 16px',
                  fontSize: 24,
                  cursor: lightboxIndex === photos.length - 1 ? 'not-allowed' : 'pointer',
                  opacity: lightboxIndex === photos.length - 1 ? 0.3 : 1,
                  zIndex: 1001,
                }}
              >
                ›
              </button>
            </>
          )}
          <img
            src={photos[lightboxIndex].signedUrl || photos[lightboxIndex].url}
            alt={photos[lightboxIndex].caption || 'Photo'}
            style={{
              maxWidth: '90vw',
              maxHeight: '80vh',
              objectFit: 'contain',
              borderRadius: 8,
            }}
            onClick={(e) => e.stopPropagation()}
          />
          {photos[lightboxIndex].caption && (
            <p
              style={{
                color: 'white',
                marginTop: 12,
                fontSize: 14,
                textAlign: 'center',
                maxWidth: '80vw',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {photos[lightboxIndex].caption}
            </p>
          )}
          <p
            style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, marginTop: 8 }}
            onClick={(e) => e.stopPropagation()}
          >
            {lightboxIndex + 1} / {photos.length}
          </p>
        </div>
      )}
    </div>
  )
}

export { PhotoGallery }
export default PhotoGallery