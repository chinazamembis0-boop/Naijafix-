import { useState, useRef } from 'react'
import { ImageModal } from './DashboardUI.jsx'

function PortfolioEditor({ samples = [], onUpload, onUpdate, onDelete, onReorder, uploading = false }) {
  const [editingId, setEditingId] = useState(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editPublic, setEditPublic] = useState(true)
  const fileInputRef = useRef(null)
  const [dragIndex, setDragIndex] = useState(null)
  const [modalImage, setModalImage] = useState('')

  const startEdit = (sample) => {
    setEditingId(sample.id)
    setEditTitle(sample.title || sample.caption || '')
    setEditDescription(sample.description || '')
    setEditPublic(sample.is_public !== false)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditTitle('')
    setEditDescription('')
    setEditPublic(true)
  }

  const saveEdit = () => {
    if (!editingId) return
    onUpdate(editingId, {
      title: editTitle || null,
      description: editDescription || null,
      caption: editTitle || null,
      is_public: editPublic,
    })
    cancelEdit()
  }

  const handleFileSelect = (event) => {
    const file = event.target.files?.[0]
    if (file && onUpload) {
      onUpload(file)
    }
    event.target.value = ''
  }

  const handleDragStart = (index) => {
    if (!onReorder) return
    setDragIndex(index)
  }

  const handleDrop = (index) => {
    if (dragIndex === null || dragIndex === index || !onReorder) {
      setDragIndex(null)
      return
    }
    const reordered = [...samples]
    const [moved] = reordered.splice(dragIndex, 1)
    reordered.splice(index, 0, moved)
    onReorder(reordered.map((s) => s.id))
    setDragIndex(null)
  }

  return (
    <div style={{ width: '100%' }}>
      <div style={{ marginBottom: 12 }}>
        <button
          className="dash-btn dash-btn-outline dash-btn-full"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          style={{ margin: 0 }}
        >
          {uploading ? 'Uploading...' : '+ Add Work Sample'}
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

      {samples.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--nf-text-muted)', fontSize: 14 }}>
          No work samples yet. Upload your first work sample above.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
          {samples.map((sample, index) => (
            <div
              key={sample.id}
              draggable={!!onReorder}
              onDragStart={() => handleDragStart(index)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(index)}
              style={{
                border: '1px solid var(--nf-border)',
                borderRadius: 12,
                overflow: 'hidden',
                background: 'var(--nf-card)',
                opacity: dragIndex === index ? 0.5 : 1,
              }}
            >
              {sample.signedUrl || sample.url ? (
                  <img
                    src={sample.signedUrl || sample.url}
                    alt={sample.title || sample.caption || 'Work sample'}
                    style={{ width: '100%', height: 160, objectFit: 'cover', cursor: 'pointer' }}
                    loading="lazy"
                    onClick={() => setModalImage(sample.signedUrl || sample.url)}
                  />
              ) : (
                <div style={{ width: '100%', height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--nf-bg)', color: 'var(--nf-text-muted)', fontSize: 24 }}>
                  📷
                </div>
              )}
              <div style={{ padding: 10 }}>
                {editingId === sample.id ? (
                  <div style={{ display: 'grid', gap: 8 }}>
                    <input
                      className="dash-form-input"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="Title"
                      style={{ fontSize: 13 }}
                    />
                    <textarea
                      className="dash-form-input"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Description"
                      rows={2}
                      style={{ fontSize: 13 }}
                    />
                    <div style={{ fontSize: 12, color: 'var(--nf-text-muted)', marginBottom: 4 }}>
                      Visible to registered Ewizzy customers and providers.
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="dash-btn dash-btn-primary dash-btn-sm" onClick={saveEdit} style={{ flex: 1 }}>
                        Save
                      </button>
                      <button className="dash-btn dash-btn-outline dash-btn-sm" onClick={cancelEdit} style={{ flex: 1 }}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--nf-navy)', marginBottom: 4 }}>
                      {sample.title || sample.caption || 'Untitled'}
                    </div>
                    {sample.description && (
                      <p style={{ fontSize: 12, color: 'var(--nf-text-muted)', margin: '0 0 8px', lineHeight: 1.4 }}>
                        {sample.description}
                      </p>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
                    <span style={{ fontSize: 11, color: 'var(--nf-text-muted)' }}>
                      Visible to registered Ewizzy customers and providers.
                    </span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          className="dash-btn dash-btn-outline dash-btn-sm"
                          onClick={() => startEdit(sample)}
                          style={{ fontSize: 11, padding: '2px 8px' }}
                        >
                          Edit
                        </button>
                        {onDelete && (
                          <button
                            className="dash-btn dash-btn-danger dash-btn-sm"
                            onClick={() => onDelete(sample)}
                            style={{ fontSize: 11, padding: '2px 8px' }}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {modalImage && (
        <ImageModal url={modalImage} onClose={() => setModalImage('')} />
      )}
    </div>
  )
}

export { PortfolioEditor }
export default PortfolioEditor