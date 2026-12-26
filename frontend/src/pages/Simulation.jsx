import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../services/api'

export default function Simulation() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  const [status, setStatus] = useState('loading')
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('info')

  const [formInteracted, setFormInteracted] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [selectedFile, setSelectedFile] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadInteracted, setUploadInteracted] = useState(false)

  const [uploadNotice, setUploadNotice] = useState('')

  const [reported, setReported] = useState(false)
  const [reporting, setReporting] = useState(false)

  const clickedRef = useRef(false)
  const uploadTimerRef = useRef(null)
  const documentSectionRef = useRef(null)

  const [formData, setFormData] = useState({
    name: '',
    employeeId: '',
    email: '',
    phone: '',
    employmentStatus: '',
    position: '',
    department: '',
  })

  // --------------------------------------------------
  // FORM FIELDS
  // --------------------------------------------------

  const textFields = [
    {
      key: 'name',
      label: 'Nama Lengkap',
      placeholder: 'Masukkan nama  ',
      type: 'text',
    },
    {
      key: 'employeeId',
      label: 'Nomor Induk Karyawan',
      placeholder: 'Masukkan nomor  ',
      type: 'text',
    },
    {
      key: 'email',
      label: 'Email Perusahaan',
      placeholder: 'Masukkan email  ',
      type: 'email',
    },
    {
      key: 'phone',
      label: 'Nomor Ponsel',
      placeholder: 'Masukkan nomor  ',
      type: 'tel',
    },
    {
      key: 'position',
      label: 'Jabatan',
      placeholder: 'Masukkan jabatan  ',
      type: 'text',
    },
    {
      key: 'department',
      label: 'Departemen / Unit Bisnis',
      placeholder: 'Masukkan departemen  ',
      type: 'text',
    },
  ]

  // --------------------------------------------------
  // HELPERS
  // --------------------------------------------------

  const showMessage = (text, type = 'info') => {
    setMessage(text)
    setMessageType(type)
  }

  const updateFormField = (field, value) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  const showUploadNotice = (text) => {
    setUploadNotice(text)

    documentSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    })
  }

  // --------------------------------------------------
  // PAGE TRACKING
  // --------------------------------------------------

  useEffect(() => {
    if (!token) {
      setStatus('error')
      setMessage('Tautan akses tidak valid atau tidak lengkap.')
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
        setMessage('Halaman tidak dapat dimuat. Silakan coba kembali.')
      })

    return () => {
      if (uploadTimerRef.current) {
        clearInterval(uploadTimerRef.current)
        uploadTimerRef.current = null
      }
    }
  }, [token])

  // --------------------------------------------------
  // FORM ASSESSMENT
  // Only completion metadata is sent to backend.
  // Actual input values are not transmitted.
  // --------------------------------------------------

  const handleFormSubmit = async (event) => {
    event.preventDefault()

    if (submitting || formInteracted || !token) return

    // Check document selection
    if (!selectedFile) {
      showUploadNotice(
        'Dokumen pendukung wajib dipilih. Silakan pilih berkas   terlebih dahulu.'
      )
      return
    }

    // Check simulated upload interaction
    if (!uploadInteracted) {
      showUploadNotice(
        'Silakan selesaikan simulasi dokumen terlebih dahulu sebelum melanjutkan.'
      )
      return
    }

    setSubmitting(true)
    showMessage('')

    const emailValue = formData.email.trim()
    const phoneDigits = formData.phone.replace(/\D/g, '')

    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)
    const phoneValid =
      phoneDigits.length >= 9 && phoneDigits.length <= 15

    if (!emailValid) {
      showMessage('Format email tidak valid.', 'error')
      setSubmitting(false)
      return
    }

    if (!phoneValid) {
      showMessage('Format nomor ponsel tidak valid.', 'error')
      setSubmitting(false)
      return
    }

    const assessment = {
      name_filled: Boolean(formData.name.trim()),
      employee_id_filled: Boolean(formData.employeeId.trim()),
      email_filled: Boolean(emailValue),
      phone_filled: Boolean(formData.phone.trim()),
      employment_status_filled: Boolean(formData.employmentStatus),
      position_filled: Boolean(formData.position.trim()),
      department_filled: Boolean(formData.department.trim()),
      email_format_valid: emailValid,
      phone_format_valid: phoneValid,
    }

    try {
      const response = await api.post(
        '/tracking/form-assessment.php',
        {
          token,
          assessment,
        }
      )

      if (response.data?.status !== 'success') {
        throw new Error('Penilaian formulir gagal.')
      }

      setFormInteracted(true)

      const completed =
        response.data?.data?.fields_completed ?? 7

      showMessage(
        `Data updated. ${completed} dari 7 isian telah terisi.`,
        'success'
      )
    } catch (error) {
      console.error('Form assessment error:', error)

      showMessage(
        error.response?.data?.message ||
        'Tidak dapat memproses permintaan.',
        'error'
      )
    } finally {
      setSubmitting(false)
    }
  }

  // --------------------------------------------------
  // LOCAL FILE PICKER
  // No file content is read or uploaded.
  // --------------------------------------------------

  const handleFileChange = (event) => {
    const file = event.target.files?.[0]

    if (!file) return

    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
    ]

    if (!allowedTypes.includes(file.type)) {
      setSelectedFile('')
      setUploadInteracted(false)
      setUploadProgress(0)

      setUploadNotice(
        'Format berkas tidak didukung. Gunakan PDF, JPG, atau PNG.'
      )

      event.target.value = ''
      return
    }

    setSelectedFile(file.name)
    setUploadProgress(0)
    setUploadInteracted(false)
    setUploadNotice('')

    showMessage('Berkas   berhasil dipilih secara lokal.', 'success')
  }

  const handleRemoveFile = () => {
    setSelectedFile('')
    setUploadProgress(0)
    setUploadInteracted(false)
    setUploadNotice('')

    const input = document.getElementById('employeeDocument')

    if (input) {
      input.value = ''
    }
  }

  // --------------------------------------------------
  // DOCUMENT INTERACTION
  // Simulated progress only. No actual upload.
  // --------------------------------------------------

  const handleUploadInteraction = async () => {
    if (
      uploading ||
      uploadInteracted ||
      !selectedFile ||
      !token
    ) return

    setUploading(true)
    setUploadProgress(0)
    setUploadNotice('')
    showMessage('')

    const duration = 2000
    const intervalTime = 40
    const totalSteps = duration / intervalTime

    let currentStep = 0

    const animationPromise = new Promise((resolve) => {
      uploadTimerRef.current = setInterval(() => {
        currentStep++

        const progress = Math.min(
          Math.round((currentStep / totalSteps) * 100),
          100
        )

        setUploadProgress(progress)

        if (progress >= 100) {
          clearInterval(uploadTimerRef.current)
          uploadTimerRef.current = null
          resolve()
        }
      }, intervalTime)
    })

    try {
      const trackingPromise = api.post('/tracking/index.php', {
        token,
        event_type: 'upload_demo_interacted',
      })

      await Promise.all([
        animationPromise,
        trackingPromise,
      ])

      setUploadInteracted(true)

      showMessage('', 'success')
    } catch (error) {
      console.error('Document interaction error:', error)

      if (uploadTimerRef.current) {
        clearInterval(uploadTimerRef.current)
        uploadTimerRef.current = null
      }

      setUploadProgress(0)

      showMessage(
        'Tidak dapat mencatat interaksi. Silakan coba kembali.',
        'error'
      )
    } finally {
      setUploading(false)
    }
  }

  // --------------------------------------------------
  // REPORT PAGE
  // --------------------------------------------------

  const handleReportPage = async () => {
    if (reporting || reported || !token) return

    setReporting(true)
    showMessage('')

    try {
      await api.post('/tracking/index.php', {
        token,
        event_type: 'reported_email',
      })

      setReported(true)

      showMessage('Laporan berhasil dicatat. Terima kasih.', 'success')
    } catch (error) {
      console.error('Report tracking error:', error)

      showMessage(
        'Laporan tidak dapat diproses. Silakan coba kembali.',
        'error'
      )
    } finally {
      setReporting(false)
    }
  }

  // --------------------------------------------------
  // LOADING STATE
  // --------------------------------------------------

  if (status === 'loading') {
    return (
      <div style={styles.centerPage}>
        <div style={styles.loadingCard}>
          <div style={styles.spinner} />
          <p>Memuat halaman...</p>
        </div>
      </div>
    )
  }

  // --------------------------------------------------
  // ERROR STATE
  // --------------------------------------------------

  if (status === 'error') {
    return (
      <div style={styles.centerPage}>
        <div style={styles.errorCard}>
          <h2>Halaman Tidak Tersedia</h2>
          <p>{message}</p>
        </div>
      </div>
    )
  }

  // --------------------------------------------------
  // MAIN PAGE
  // --------------------------------------------------

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div style={styles.headerInner}>
          <div style={styles.brand}>
            <img
              src="/pgas-logo.png"
              alt="Logo PGAS"
              style={styles.brandLogo}
            />

            <div>
              <div style={styles.companyName}>
                PGAS Telecommunications International
              </div>

              <div style={styles.brandSubtitle}>
                Portal Informasi Karyawan
              </div>
            </div>
          </div>

          <div style={styles.headerBadge}>
            Business Support 2026
          </div>
        </div>
      </header>

      <main style={styles.container}>

        <div style={styles.breadcrumb}>
          Beranda <span>/</span> Informasi Karyawan
        </div>

        <section style={styles.intro}>
          <div style={styles.introLabel}>
            INFORMASI KARYAWAN
          </div>

          <h1 style={styles.pageTitle}>
            Pembaruan Informasi Karyawan
          </h1>
        </section>

        {/* MAIN FORM CARD */}

        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <h2 style={styles.sectionTitle}>
              Informasi Pribadi
            </h2>

            <span style={styles.requiredBadge}>
              Wajib Diisi *
            </span>
          </div>

          <form onSubmit={handleFormSubmit}>
            <fieldset
              disabled={formInteracted || submitting}
              style={styles.formFieldset}
            >
              {/* PERSONAL INFORMATION */}

              <div style={styles.formGrid}>
                {textFields.slice(0, 4).map((field) => (
                  <div key={field.key}>
                    <label htmlFor={field.key} style={styles.label}>
                      {field.label}
                      <span style={styles.requiredMark}> *</span>
                    </label>

                    <input
                      id={field.key}
                      type={field.type}
                      placeholder={field.placeholder}
                      value={formData[field.key]}
                      onChange={(event) =>
                        updateFormField(field.key, event.target.value)
                      }
                      autoComplete="off"
                      style={styles.input}
                      disabled={formInteracted || submitting}
                      required
                    />
                  </div>
                ))}

                <div>
                  <label htmlFor="employmentStatus" style={styles.label}>
                    Status Kepegawaian
                    <span style={styles.requiredMark}> *</span>
                  </label>

                  <select
                    id="employmentStatus"
                    value={formData.employmentStatus}
                    onChange={(event) =>
                      updateFormField('employmentStatus', event.target.value)
                    }
                    style={styles.input}
                    disabled={formInteracted || submitting}
                    required
                  >
                    <option value="">Pilih status kepegawaian</option>
                    <option value="permanent">Karyawan Tetap</option>
                    <option value="contract">Karyawan Kontrak</option>
                    <option value="outsourcing">Alih Daya</option>
                  </select>
                </div>

                {textFields.slice(4).map((field) => (
                  <div key={field.key}>
                    <label htmlFor={field.key} style={styles.label}>
                      {field.label}
                      <span style={styles.requiredMark}> *</span>
                    </label>

                    <input
                      id={field.key}
                      type={field.type}
                      placeholder={field.placeholder}
                      value={formData[field.key]}
                      onChange={(event) =>
                        updateFormField(field.key, event.target.value)
                      }
                      autoComplete="off"
                      style={styles.input}
                      disabled={formInteracted || submitting}
                      required
                    />
                  </div>
                ))}
              </div>

              {/* GENERAL FEEDBACK */}

              {message && (
                <div
                  role="status"
                  aria-live="polite"
                  style={{
                    ...styles.feedback,
                    ...(messageType === 'success'
                      ? styles.feedbackSuccess
                      : {}),
                    ...(messageType === 'error'
                      ? styles.feedbackError
                      : {}),
                  }}
                >
                  {message}
                </div>
              )}

              {/* DIVIDER */}

              <div style={styles.sectionDivider} />

              {/* DOCUMENT SECTION */}

              <div
                ref={documentSectionRef}
                style={styles.documentSection}
              >
                <div style={styles.documentHeader}>
                  <h2 style={styles.sectionTitle}>
                    Dokumen Pendukung
                  </h2>

                  <p style={styles.sectionDescription}>
                    Pilih berkas   untuk perbarui data. Format yang didukung: PDF, JPG, dan PNG.
                  </p>
                </div>

                <div
                  style={{
                    ...styles.uploadBox,
                    ...(uploadNotice ? styles.uploadBoxError : {}),
                  }}
                >
                  <div style={styles.documentIcon}>
                    PDF
                  </div>

                  <div style={styles.uploadText}>
                    <strong>
                      ID Card
                      <span style={styles.requiredMark}> *</span>
                    </strong>

                    <span>
                      Format: PDF, JPG, atau PNG
                    </span>
                  </div>

                  <label
                    htmlFor="employeeDocument"
                    style={{
                      ...styles.secondaryButton,
                      opacity: uploading || uploadInteracted || formInteracted
                        ? 0.5
                        : 1,
                      cursor: uploading || uploadInteracted || formInteracted
                        ? 'not-allowed'
                        : 'pointer',
                    }}
                  >
                    Pilih Berkas
                  </label>

                  <input
                    id="employeeDocument"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={handleFileChange}
                    disabled={uploading || uploadInteracted || formInteracted}
                    style={styles.hiddenFileInput}
                  />
                </div>

                {/* INLINE VALIDATION NOTICE */}

                {uploadNotice && (
                  <div
                    role="alert"
                    aria-live="assertive"
                    style={styles.uploadNotice}
                  >
                    <span style={styles.noticeIcon}>!</span>

                    <div>
                      <strong>Dokumen belum lengkap</strong>
                      <p>{uploadNotice}</p>
                    </div>
                  </div>
                )}

                {/* SELECTED FILE */}

                {selectedFile && (
                  <div style={styles.selectedFile}>
                    <div style={styles.selectedFileName}>
                      <span>📄</span>
                      <span>{selectedFile}</span>
                    </div>

                    <button
                      type="button"
                      onClick={handleRemoveFile}
                      disabled={uploading || uploadInteracted || formInteracted}
                      style={styles.removeFileButton}
                    >
                      Hapus
                    </button>
                  </div>
                )}

                {/* SIMULATED UPLOAD */}

                {selectedFile && !uploadInteracted && (
                  <button
                    type="button"
                    onClick={handleUploadInteraction}
                    disabled={uploading || formInteracted}
                    style={{
                      ...styles.primaryButton,
                      marginTop: '18px',
                    }}
                  >
                    {uploading
                      ? 'Memproses...'
                      : 'Upload'}
                  </button>
                )}

                {/* PROGRESS BAR */}

                {(uploading || uploadInteracted) && (
                  <div style={styles.progressContainer}>
                    <div style={styles.progressHeader}>
                      <span>
                        {uploadInteracted
                          ? 'Proses selesai'
                          : 'Sedang memproses...'}
                      </span>

                      <strong>{uploadProgress}%</strong>
                    </div>

                    <div
                      style={styles.progressTrack}
                      role="progressbar"
                      aria-valuenow={uploadProgress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        style={{
                          ...styles.progressFill,
                          width: `${uploadProgress}%`,
                        }}
                      />
                    </div>

                    {uploadInteracted && (
                      <div style={styles.completedStatus}>
                        ✓ Done.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* SUBMIT BUTTON */}

              <button
                type="submit"
                disabled={submitting || formInteracted}
                style={{
                  ...(submitting || formInteracted
                    ? styles.disabledButton
                    : styles.primaryButton),
                  marginTop: '28px',
                }}
              >
                {submitting
                  ? 'Memproses...'
                  : formInteracted
                    ? 'Data Updated'
                    : 'Kirim Informasi'}
              </button>
            </fieldset>
          </form>
        </section>

        {/* REPORT SECTION */}

        <section style={styles.reportCard}>
          <div style={styles.reportIcon}>!</div>

          <h2 style={styles.sectionTitle}>
            Laporkan Halaman Ini
          </h2>

          <p style={styles.sectionDescription}>
            Jika menemukan halaman mencurigakan atau permintaan
            informasi yang tidak terverifikasi, gunakan fitur
            pelaporan berikut.
          </p>

          <button
            type="button"
            onClick={handleReportPage}
            disabled={reporting || reported}
            style={
              reported || reporting
                ? styles.disabledReportButton
                : styles.reportButton
            }
          >
            {reporting
              ? 'Memproses...'
              : reported
                ? 'Laporan Tercatat'
                : 'Laporkan Halaman Ini'}
          </button>
        </section>

        {/* FOOTER */}

        <footer style={styles.footer}>
          <strong>
            PGAS Telecommunications International Pte. Ltd.
          </strong>
        </footer>
      </main>
    </div>
  )
}

// --------------------------------------------------
// STYLES
// --------------------------------------------------

const styles = {
  page: {
    minHeight: '100vh',
    background: '#f4f6f9',
    fontFamily: 'Arial, Helvetica, sans-serif',
    color: '#1f2937',
  },

  header: {
    background: '#17365d',
    color: '#fff',
    padding: '18px 22px',
  },

  headerInner: {
    maxWidth: '960px',
    margin: '0 auto',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '15px',
    flexWrap: 'wrap',
  },

  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: '13px',
  },

  brandLogo: {
    width: '52px',
    height: '52px',
    objectFit: 'contain',
  },

  companyName: {
    fontWeight: '700',
    fontSize: '16px',
  },

  brandSubtitle: {
    marginTop: '5px',
    fontSize: '12px',
    color: '#dbeafe',
  },

  headerBadge: {
    fontSize: '10px',
    letterSpacing: '1px',
    color: '#dbeafe',
  },

  container: {
    maxWidth: '760px',
    margin: '0 auto',
    padding: '28px 18px',
  },

  trainingBanner: {
    background: '#fff7ed',
    border: '1px solid #fed7aa',
    color: '#9a3412',
    padding: '12px 15px',
    borderRadius: '7px',
    fontSize: '11px',
    fontWeight: '700',
    letterSpacing: '.5px',
    marginBottom: '22px',
  },

  breadcrumb: {
    fontSize: '12px',
    color: '#6b7280',
    marginBottom: '26px',
  },

  intro: {
    marginBottom: '22px',
  },

  introLabel: {
    color: '#1d4ed8',
    fontSize: '11px',
    fontWeight: '700',
    letterSpacing: '1px',
  },

  pageTitle: {
    fontSize: '27px',
    color: '#17365d',
    margin: '10px 0',
    lineHeight: 1.3,
  },

  card: {
    background: '#fff',
    border: '1px solid #e5e7eb',
    borderRadius: '10px',
    padding: '26px',
    marginBottom: '18px',
  },

  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '12px',
    flexWrap: 'wrap',
    marginBottom: '24px',
  },

  sectionTitle: {
    margin: '0 0 8px',
    fontSize: '18px',
    color: '#17365d',
  },

  sectionDescription: {
    margin: '0 0 18px',
    fontSize: '13px',
    lineHeight: 1.7,
    color: '#6b7280',
  },

  requiredBadge: {
    background: '#eff6ff',
    color: '#1d4ed8',
    padding: '7px 10px',
    borderRadius: '5px',
    fontSize: '11px',
  },

  requiredMark: {
    color: '#dc2626',
    fontWeight: '700',
  },

  formFieldset: {
    border: 'none',
    padding: 0,
    margin: 0,
    minWidth: 0,
  },

  formGrid: {
    display: 'grid',
    gridTemplateColumns:
      'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
    gap: '19px',
    marginBottom: '23px',
  },

  label: {
    display: 'block',
    marginBottom: '8px',
    fontSize: '13px',
    fontWeight: '600',
    color: '#374151',
  },

  input: {
    width: '100%',
    boxSizing: 'border-box',
    minHeight: '46px',
    padding: '11px 13px',
    border: '1px solid #d1d5db',
    borderRadius: '7px',
    background: '#fff',
    color: '#1f2937',
    fontSize: '14px',
  },

  primaryButton: {
    width: '100%',
    minHeight: '46px',
    padding: '12px 18px',
    border: 'none',
    borderRadius: '7px',
    background: '#17365d',
    color: '#fff',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
  },

  disabledButton: {
    width: '100%',
    minHeight: '46px',
    padding: '12px 18px',
    border: 'none',
    borderRadius: '7px',
    background: '#9ca3af',
    color: '#fff',
    cursor: 'not-allowed',
  },

  sectionDivider: {
    border: 0,
    borderTop: '1px solid #e5e7eb',
    margin: '28px 0',
  },

  documentSection: {
    scrollMarginTop: '30px',
  },

  documentHeader: {
    marginBottom: '18px',
  },

  uploadBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    flexWrap: 'wrap',
    padding: '18px',
    border: '1px dashed #9ca3af',
    borderRadius: '8px',
    background: '#f9fafb',
    transition: 'all 0.2s ease',
  },

  uploadBoxError: {
    border: '1px dashed #dc2626',
    background: '#fff7f7',
  },

  documentIcon: {
    width: '43px',
    height: '48px',
    background: '#fee2e2',
    color: '#b91c1c',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '12px',
    fontWeight: '700',
    borderRadius: '5px',
  },

  uploadText: {
    flex: 1,
    minWidth: '150px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    fontSize: '13px',
  },

  secondaryButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '11px 15px',
    border: '1px solid #17365d',
    borderRadius: '6px',
    color: '#17365d',
    background: '#fff',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
  },

  hiddenFileInput: {
    display: 'none',
  },

  uploadNotice: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '11px',
    marginTop: '13px',
    padding: '13px 15px',
    borderRadius: '7px',
    border: '1px solid #fecaca',
    background: '#fef2f2',
    color: '#991b1b',
    fontSize: '13px',
    lineHeight: 1.6,
    animation: 'fadeIn 0.2s ease',
  },

  noticeIcon: {
    width: '21px',
    height: '21px',
    minWidth: '21px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '50%',
    background: '#dc2626',
    color: '#fff',
    fontWeight: '700',
    fontSize: '13px',
  },

  selectedFile: {
    marginTop: '14px',
    padding: '13px',
    background: '#eff6ff',
    border: '1px solid #bfdbfe',
    borderRadius: '7px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '10px',
    flexWrap: 'wrap',
    fontSize: '13px',
  },

  selectedFileName: {
    display: 'flex',
    alignItems: 'center',
    gap: '9px',
    overflowWrap: 'anywhere',
  },

  removeFileButton: {
    border: 'none',
    background: 'transparent',
    color: '#b91c1c',
    cursor: 'pointer',
    fontWeight: '600',
  },

  progressContainer: {
    marginTop: '22px',
  },

  progressHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: '10px',
    fontSize: '13px',
  },

  progressTrack: {
    width: '100%',
    height: '10px',
    background: '#e5e7eb',
    borderRadius: '10px',
    overflow: 'hidden',
  },

  progressFill: {
    height: '100%',
    background: '#15803d',
    borderRadius: '10px',
    transition: 'width 40ms linear',
  },

  completedStatus: {
    marginTop: '12px',
    color: '#15803d',
    fontWeight: '600',
    fontSize: '13px',
    lineHeight: 1.6,
  },

  reportCard: {
    background: '#fff',
    border: '1px solid #e5e7eb',
    borderRadius: '10px',
    padding: '26px',
    marginTop: '25px',
  },

  reportIcon: {
    width: '35px',
    height: '35px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '50%',
    background: '#fee2e2',
    color: '#b91c1c',
    fontWeight: '700',
    marginBottom: '15px',
  },

  reportButton: {
    width: '100%',
    minHeight: '46px',
    padding: '12px 18px',
    border: 'none',
    borderRadius: '7px',
    background: '#b91c1c',
    color: '#fff',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
  },

  disabledReportButton: {
    width: '100%',
    minHeight: '46px',
    padding: '12px 18px',
    border: 'none',
    borderRadius: '7px',
    background: '#9ca3af',
    color: '#fff',
    cursor: 'not-allowed',
  },

  feedback: {
    padding: '14px',
    marginTop: '18px',
    borderRadius: '7px',
    background: '#eff6ff',
    color: '#1e40af',
    fontSize: '13px',
    lineHeight: 1.6,
  },

  feedbackSuccess: {
    background: '#f0fdf4',
    color: '#166534',
    border: '1px solid #bbf7d0',
  },

  feedbackError: {
    background: '#fef2f2',
    color: '#991b1b',
    border: '1px solid #fecaca',
  },

  footer: {
    padding: '30px 10px',
    textAlign: 'center',
    fontSize: '12px',
    color: '#6b7280',
  },

  centerPage: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#f4f6f9',
    fontFamily: 'Arial, sans-serif',
  },

  loadingCard: {
    textAlign: 'center',
    padding: '30px',
    color: '#6b7280',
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
    background: '#fff',
    border: '1px solid #fecaca',
    borderRadius: '10px',
    textAlign: 'center',
    color: '#991b1b',
  },
}