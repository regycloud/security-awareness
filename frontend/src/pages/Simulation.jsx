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

  const clickedRef = useRef(false)

  // Track link clicked when landing page is opened
  useEffect(() => {
    if (!token) {
      setStatus('error')
      setMessage('Tracking link tidak valid.')
      return
    }

    if (clickedRef.current) return

    clickedRef.current = true

    api.post('/tracking/index.php', {
      token,
      event_type: 'link_clicked',
    })
      .then(() => {
        setStatus('success')
      })
      .catch((error) => {
        console.error('Link tracking error:', error)
        clickedRef.current = false
        setStatus('error')
        setMessage('Simulasi tidak dapat dimuat. Silakan hubungi administrator.')
      })
  }, [token])

  // Track form demo interaction
  const handleFormInteraction = async (event) => {
    event.preventDefault()

    if (formInteracted || submitting) return

    setSubmitting(true)
    setMessage('')

    try {
      await api.post('/tracking/index.php', {
        token,
        event_type: 'form_demo_interacted',
      })

      setFormInteracted(true)
      setMessage('Interaksi formulir simulasi berhasil dicatat.')
    } catch (error) {
      console.error('Form tracking error:', error)
      setMessage('Interaksi formulir tidak dapat dicatat. Silakan coba lagi.')
    } finally {
      setSubmitting(false)
    }
  }

  // Track upload demo interaction
  const handleUploadDemo = async () => {
    if (uploadInteracted || uploading) return

    setUploading(true)
    setMessage('')

    try {
      await api.post('/tracking/index.php', {
        token,
        event_type: 'upload_demo_interacted',
      })

      setUploadInteracted(true)
      setMessage('Interaksi upload simulasi berhasil dicatat.')
    } catch (error) {
      console.error('Upload tracking error:', error)
      setMessage('Interaksi upload tidak dapat dicatat. Silakan coba lagi.')
    } finally {
      setUploading(false)
    }
  }

  // Report suspicious email
  const handleReportEmail = async () => {
    if (reported || reporting) return

    setReporting(true)
    setMessage('')

    try {
      await api.post('/tracking/index.php', {
        token,
        event_type: 'reported_email',
      })

      setReported(true)
      setMessage('Laporan simulasi berhasil dicatat. Terima kasih!')
    } catch (error) {
      console.error('Report email error:', error)
      setMessage('Laporan tidak dapat dicatat. Silakan coba lagi.')
    } finally {
      setReporting(false)
    }
  }

  const buttonStyle = {
    padding: '12px 20px',
    border: 'none',
    borderRadius: '7px',
    backgroundColor: '#17365d',
    color: '#ffffff',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
  }

  const disabledButtonStyle = {
    ...buttonStyle,
    backgroundColor: '#9ca3af',
    cursor: 'not-allowed',
  }

  const inputStyle = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '12px',
    border: '1px solid #d1d5db',
    borderRadius: '7px',
    fontSize: '14px',
    backgroundColor: '#f9fafb',
  }

  if (status === 'loading') {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.loadingCard}>
          <div style={styles.spinner} />
          <p>Memuat halaman simulasi...</p>
        </div>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.errorCard}>
          <h2>Halaman Tidak Dapat Dibuka</h2>
          <p>{message}</p>
        </div>
      </div>
    )
  }

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div style={styles.headerInner}>
          <div>
            <h2 style={styles.companyName}>
              PGAS Telecommunications International
            </h2>
            <p style={styles.headerSubtitle}>
              Internal Security Awareness Program
            </p>
          </div>

          <span style={styles.headerBadge}>
            SECURITY AWARENESS
          </span>
        </div>
      </header>

      <main style={styles.container}>
        <div style={styles.notice}>
          <strong>Security Awareness Simulation</strong>
          <p>
            Halaman ini merupakan bagian dari program edukasi
            keamanan informasi internal.
          </p>
        </div>

        <section style={styles.card}>
          <div style={styles.iconCircle}>i</div>

          <h1 style={styles.title}>
            Employee Information Update
          </h1>

          <p style={styles.description}>
            Anda sedang melihat halaman simulasi pembaruan
            informasi pekerja. Aktivitas pada halaman ini
            digunakan untuk membantu meningkatkan kesadaran
            terhadap keamanan informasi.
          </p>

          <div style={styles.divider} />

          <h2 style={styles.sectionTitle}>
            Simulasi Formulir
          </h2>

          <p style={styles.description}>
            Silakan coba berinteraksi dengan formulir demonstrasi
            berikut. Gunakan data contoh saja.
          </p>

          <form
            onSubmit={handleFormInteraction}
            style={styles.form}
          >
            <div>
              <label htmlFor="demo-name" style={styles.label}>
                Nama peserta (contoh)
              </label>

              <input
                id="demo-name"
                type="text"
                placeholder="Contoh: Peserta 001"
                autoComplete="off"
                style={inputStyle}
              />
            </div>

            <div>
              <label htmlFor="demo-choice" style={styles.label}>
                Tindakan yang akan Anda ambil
              </label>

              <select
                id="demo-choice"
                defaultValue=""
                style={inputStyle}
              >
                <option value="" disabled>
                  Pilih jawaban
                </option>

                <option value="verify">
                  Memeriksa kebenaran informasi terlebih dahulu
                </option>

                <option value="report">
                  Melaporkan pesan kepada tim IT
                </option>
              </select>
            </div>

            <button
              type="submit"
              disabled={submitting || formInteracted}
              style={
                submitting || formInteracted
                  ? disabledButtonStyle
                  : buttonStyle
              }
            >
              {submitting
                ? 'Mencatat interaksi...'
                : formInteracted
                  ? 'Interaksi Tercatat'
                  : 'Submit Simulasi'}
            </button>
          </form>

          <div style={styles.divider} />

          <h2 style={styles.sectionTitle}>
            Simulasi Upload Dokumen
          </h2>

          <p style={styles.description}>
            Bagian ini hanya mensimulasikan interaksi dengan
            fitur upload. Tidak ada file yang benar-benar
            dipilih, diunggah, atau disimpan.
          </p>

          <button
            type="button"
            onClick={handleUploadDemo}
            disabled={uploading || uploadInteracted}
            style={
              uploading || uploadInteracted
                ? disabledButtonStyle
                : buttonStyle
            }
          >
            {uploading
              ? 'Mencatat interaksi...'
              : uploadInteracted
                ? 'Interaksi Tercatat'
                : 'Simulasikan Upload'}
          </button>

          <div style={styles.divider} />

          <h2 style={styles.sectionTitle}>
            Laporkan Email Mencurigakan
          </h2>

          <p style={styles.description}>
            Jika menerima email yang mencurigakan, jangan
            langsung mengeklik tautan atau memberikan informasi.
            Verifikasi pengirim dan laporkan kepada tim IT.
          </p>

          <button
            type="button"
            onClick={handleReportEmail}
            disabled={reporting || reported}
            style={{
              ...(reporting || reported
                ? disabledButtonStyle
                : buttonStyle),
              backgroundColor: reported
                ? '#15803d'
                : '#b91c1c',
            }}
          >
            {reporting
              ? 'Mencatat laporan...'
              : reported
                ? 'Laporan Tercatat'
                : 'Laporkan Email'}
          </button>

          {message && (
            <div style={styles.feedback}>
              {message}
            </div>
          )}
        </section>

        <section style={styles.educationCard}>
          <h2 style={styles.educationTitle}>
            Tips Keamanan Informasi
          </h2>

          <ul style={styles.tipsList}>
            <li>
              Periksa alamat email pengirim sebelum merespons.
            </li>
            <li>
              Waspadai pesan yang meminta pembaruan informasi
              secara mendesak.
            </li>
            <li>
              Jangan memasukkan password atau informasi sensitif
              melalui tautan yang tidak terverifikasi.
            </li>
            <li>
              Laporkan email mencurigakan kepada tim IT.
            </li>
          </ul>
        </section>

        <footer style={styles.footer}>
          <p>
            Internal Security Awareness Simulation
          </p>

          <p>
            Seluruh interaksi pada halaman ini hanya digunakan
            untuk keperluan edukasi. Tidak ada informasi pribadi
            atau dokumen yang dikumpulkan.
          </p>
        </footer>
      </main>
    </div>
  )
}

const styles = {
  page: {
    minHeight: '100vh',
    backgroundColor: '#f3f4f6',
    fontFamily: 'Arial, Helvetica, sans-serif',
    color: '#1f2937',
  },

  header: {
    backgroundColor: '#17365d',
    color: '#ffffff',
    padding: '22px 24px',
  },

  headerInner: {
    maxWidth: '900px',
    margin: '0 auto',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '16px',
    flexWrap: 'wrap',
  },

  companyName: {
    margin: 0,
    fontSize: '19px',
    fontWeight: '700',
  },

  headerSubtitle: {
    margin: '7px 0 0',
    fontSize: '12px',
    color: '#dbeafe',
  },

  headerBadge: {
    padding: '7px 12px',
    border: '1px solid rgba(255,255,255,0.5)',
    borderRadius: '20px',
    fontSize: '10px',
    fontWeight: '700',
    letterSpacing: '1px',
  },

  container: {
    maxWidth: '760px',
    margin: '35px auto',
    padding: '0 18px',
  },

  notice: {
    padding: '18px 22px',
    marginBottom: '20px',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    borderRadius: '10px',
    color: '#1e40af',
  },

  card: {
    padding: '32px',
    backgroundColor: '#ffffff',
    border: '1px solid #e5e7eb',
    borderRadius: '12px',
    boxShadow: '0 4px 15px rgba(0,0,0,0.04)',
  },

  iconCircle: {
    width: '38px',
    height: '38px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#dbeafe',
    color: '#1d4ed8',
    borderRadius: '50%',
    fontSize: '22px',
    fontWeight: '700',
  },

  title: {
    margin: '20px 0 12px',
    fontSize: '25px',
    color: '#17365d',
    lineHeight: 1.3,
  },

  description: {
    fontSize: '14px',
    lineHeight: 1.7,
    color: '#4b5563',
  },

  divider: {
    height: '1px',
    backgroundColor: '#e5e7eb',
    margin: '28px 0',
  },

  sectionTitle: {
    fontSize: '18px',
    color: '#17365d',
    marginBottom: '10px',
  },

  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '17px',
    marginTop: '20px',
  },

  label: {
    display: 'block',
    marginBottom: '8px',
    fontSize: '13px',
    fontWeight: '600',
    color: '#374151',
  },

  feedback: {
    marginTop: '22px',
    padding: '13px 15px',
    backgroundColor: '#eff6ff',
    color: '#1e40af',
    borderRadius: '7px',
    fontSize: '13px',
  },

  educationCard: {
    marginTop: '22px',
    padding: '25px 30px',
    backgroundColor: '#ffffff',
    border: '1px solid #e5e7eb',
    borderRadius: '12px',
  },

  educationTitle: {
    marginTop: 0,
    color: '#17365d',
    fontSize: '18px',
  },

  tipsList: {
    paddingLeft: '20px',
    color: '#4b5563',
    fontSize: '13px',
    lineHeight: 2,
  },

  footer: {
    padding: '25px 10px',
    textAlign: 'center',
    color: '#6b7280',
    fontSize: '11px',
    lineHeight: 1.7,
  },

  loadingContainer: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f3f4f6',
    fontFamily: 'Arial, sans-serif',
  },

  loadingCard: {
    textAlign: 'center',
    padding: '30px',
    color: '#4b5563',
  },

  spinner: {
    width: '30px',
    height: '30px',
    margin: '0 auto 15px',
    border: '3px solid #dbeafe',
    borderTop: '3px solid #17365d',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },

  errorCard: {
    maxWidth: '420px',
    margin: '20px',
    padding: '30px',
    backgroundColor: '#ffffff',
    border: '1px solid #fecaca',
    borderRadius: '10px',
    textAlign: 'center',
    color: '#991b1b',
  },
}