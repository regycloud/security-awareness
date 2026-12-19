import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../services/api'

export default function Simulation() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  const [status, setStatus] = useState('loading')
  const [message, setMessage] = useState('')

  const [formInteracted, setFormInteracted] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [uploadInteracted, setUploadInteracted] = useState(false)
  const [uploading, setUploading] = useState(false)

  const [reported, setReported] = useState(false)
  const [reporting, setReporting] = useState(false)

  const openedRef = useRef(false)

  // Track email opened
  useEffect(() => {
    if (!token) {
      setStatus('error')
      setMessage('Tracking link tidak valid.')
      return
    }

    const storageKey = `email_opened_${token}`

    if (
      openedRef.current ||
      sessionStorage.getItem(storageKey)
    ) {
      setStatus('success')
      return
    }

    openedRef.current = true

    api.post('/tracking/index.php', {
      token,
      event_type: 'email_opened',
    })
      .then(() => {
        sessionStorage.setItem(storageKey, '1')
        setStatus('success')
      })
      .catch((error) => {
        console.error('Email tracking error:', error)
        openedRef.current = false
        setStatus('error')
        setMessage('Simulasi tidak dapat dimuat.')
      })
  }, [token])

  // Track link clicked
  const handleClick = async () => {
    try {
      await api.post('/tracking/index.php', {
        token,
        event_type: 'link_clicked',
      })

      setMessage('Aktivitas klik berhasil dicatat.')
    } catch (error) {
      console.error('Click tracking error:', error)
      setMessage('Aktivitas klik tidak dapat dicatat.')
    }
  }

  // Track form interaction
  const handleFormInteraction = async (event) => {
    event.preventDefault()

    if (formInteracted || submitting) return

    setSubmitting(true)

    try {
      await api.post('/tracking/index.php', {
        token,
        event_type: 'form_demo_interacted',
      })

      setFormInteracted(true)
      setMessage('Interaksi form simulasi berhasil dicatat.')
    } catch (error) {
      console.error('Form tracking error:', error)
      setMessage('Interaksi form tidak dapat dicatat.')
    } finally {
      setSubmitting(false)
    }
  }

  // Track upload demo interaction
  const handleUploadDemo = async () => {
    if (uploadInteracted || uploading) return

    setUploading(true)

    try {
      await api.post('/tracking/index.php', {
        token,
        event_type: 'upload_demo_interacted',
      })

      setUploadInteracted(true)
      setMessage('Interaksi upload simulasi berhasil dicatat.')
    } catch (error) {
      console.error('Upload tracking error:', error)
      setMessage('Interaksi upload tidak dapat dicatat.')
    } finally {
      setUploading(false)
    }
  }

  // Report suspicious email
  const handleReportEmail = async () => {
    if (reported || reporting) return

    setReporting(true)

    try {
      await api.post('/tracking/index.php', {
        token,
        event_type: 'reported_email',
      })

      setReported(true)
      setMessage('Laporan email berhasil dicatat. Terima kasih!')
    } catch (error) {
      console.error('Report email error:', error)
      setMessage('Laporan email tidak dapat dicatat.')
    } finally {
      setReporting(false)
    }
  }

  if (status === 'loading') {
    return <div>Memuat simulasi...</div>
  }

  if (status === 'error') {
    return <div>{message}</div>
  }

  return (
    <div
      style={{
        maxWidth: '700px',
        margin: '60px auto',
        padding: '30px',
        fontFamily: 'Arial, sans-serif',
        border: '1px solid #ddd',
        borderRadius: '12px',
      }}
    >
      <h1>Security Awareness Simulation</h1>

      <p>
        Ini adalah halaman simulasi internal untuk program
        Security Awareness.
      </p>

      <p>
        Tujuan simulasi adalah membantu peserta mengenali
        karakteristik email mencurigakan.
      </p>

      {/* Link Interaction */}
      <button
        type="button"
        onClick={handleClick}
        style={{
          padding: '12px 20px',
          cursor: 'pointer',
        }}
      >
        Pelajari indikator keamanan email
      </button>

      <hr style={{ margin: '30px 0' }} />

      {/* Form Interaction */}
      <h2>Form Simulasi</h2>

      <p>
        Contoh form interaksi untuk pengujian Security Awareness.
        Jangan masukkan password atau informasi pribadi.
      </p>

      <form
        onSubmit={handleFormInteraction}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <label htmlFor="demo-name">Nama simulasi</label>

        <input
          id="demo-name"
          type="text"
          placeholder="Contoh: Peserta 001"
          autoComplete="off"
          style={{
            padding: '12px',
            border: '1px solid #ccc',
            borderRadius: '6px',
          }}
        />

        <label htmlFor="demo-choice">Pilihan simulasi</label>

        <select
          id="demo-choice"
          defaultValue=""
          style={{
            padding: '12px',
            border: '1px solid #ccc',
            borderRadius: '6px',
          }}
        >
          <option value="" disabled>Pilih jawaban</option>
          <option value="safe">
            Saya akan memeriksa email terlebih dahulu
          </option>
          <option value="suspicious">
            Saya akan melaporkan email mencurigakan
          </option>
        </select>

        <button
          type="submit"
          disabled={submitting || formInteracted}
          style={{
            padding: '12px 20px',
            cursor: submitting || formInteracted
              ? 'not-allowed'
              : 'pointer',
            opacity: submitting || formInteracted ? 0.6 : 1,
          }}
        >
          {submitting
            ? 'Mencatat...'
            : formInteracted
              ? 'Interaksi Tercatat'
              : 'Submit Simulasi'}
        </button>
      </form>

      <hr style={{ margin: '30px 0' }} />

      {/* Upload Interaction */}
      <h2>Upload Simulasi</h2>

      <p>
        Area ini merupakan simulasi interaksi upload.
        Tidak ada file yang benar-benar diunggah atau disimpan.
      </p>

      <button
        type="button"
        onClick={handleUploadDemo}
        disabled={uploading || uploadInteracted}
        style={{
          padding: '12px 20px',
          cursor: uploading || uploadInteracted
            ? 'not-allowed'
            : 'pointer',
          opacity: uploading || uploadInteracted ? 0.6 : 1,
        }}
      >
        {uploading
          ? 'Mencatat...'
          : uploadInteracted
            ? 'Interaksi Tercatat'
            : 'Simulasikan Upload File'}
      </button>

      <hr style={{ margin: '30px 0' }} />

      {/* Report Suspicious Email */}
      <h2>Laporkan Email</h2>

      <p>
        Jika menurut Anda email ini mencurigakan,
        gunakan tombol berikut untuk melaporkannya.
      </p>

      <button
        type="button"
        onClick={handleReportEmail}
        disabled={reporting || reported}
        style={{
          padding: '12px 20px',
          cursor: reporting || reported
            ? 'not-allowed'
            : 'pointer',
          opacity: reporting || reported ? 0.6 : 1,
          backgroundColor: '#b91c1c',
          color: '#fff',
          border: 'none',
          borderRadius: '6px',
        }}
      >
        {reporting
          ? 'Mengirim laporan...'
          : reported
            ? 'Email Berhasil Dilaporkan'
            : 'Report This Email'}
      </button>

      {/* Feedback */}
      {message && (
        <p style={{ marginTop: '20px' }}>
          {message}
        </p>
      )}

      <p
        style={{
          marginTop: '30px',
          fontSize: '12px',
          color: '#777',
        }}
      >
        Ini merupakan simulasi edukasi internal.
        Input form tidak dikirim atau disimpan.
        Tidak ada file yang diunggah ke server.
      </p>
    </div>
  )
}