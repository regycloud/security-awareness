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

  const [uploadInteracted, setUploadInteracted] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)

  const [reported, setReported] = useState(false)
  const [reporting, setReporting] = useState(false)

  const clickedRef = useRef(false)
  const uploadTimerRef = useRef(null)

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
  // Form state
  // --------------------------------------------------

  const updateFormField = (field, value) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  const showMessage = (text, type = 'info') => {
    setMessage(text)
    setMessageType(type)
  }

  // --------------------------------------------------
  // Landing page tracking
  // --------------------------------------------------

  useEffect(() => {
    if (!token) {
      setStatus('error')
      setMessage('The access link is invalid or incomplete.')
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
        setMessage(
          'Unable to load this page. Please try again later.'
        )
      })

    return () => {
      if (uploadTimerRef.current) {
        clearInterval(uploadTimerRef.current)
      }
    }
  }, [token])

  // --------------------------------------------------
  // Form assessment
  // Only metadata is sent to the backend.
  // Actual input values remain in the browser.
  // --------------------------------------------------

  const handleFormSubmit = async (event) => {
    event.preventDefault()

    if (submitting || formInteracted || !token) return

    setSubmitting(true)
    showMessage('')

    const emailValue = formData.email.trim()
    const phoneDigits = formData.phone.replace(/\D/g, '')

    const emailValid = emailValue
      ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)
      : null

    const phoneValid = phoneDigits
      ? phoneDigits.length >= 9 && phoneDigits.length <= 15
      : null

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
        throw new Error(
          response.data?.message || 'Form assessment failed.'
        )
      }

      setFormInteracted(true)

      const completed =
        response.data?.data?.fields_completed ?? 0

      showMessage(
        `Your interaction has been recorded. ${completed} of 7 fields were completed.`,
        'success'
      )
    } catch (error) {
      console.error('Form assessment error:', error)

      showMessage(
        error.response?.data?.message ||
        'Unable to process your request. Please try again.',
        'error'
      )
    } finally {
      setSubmitting(false)
    }
  }

  // --------------------------------------------------
  // Upload interaction with progress bar
  // No actual file is uploaded or stored.
  // --------------------------------------------------

  const handleUploadInteraction = async () => {
    if (uploading || uploadInteracted || !token) return

    setUploading(true)
    setUploadProgress(0)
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

      showMessage(
        'The document interaction has been recorded.',
        'success'
      )
    } catch (error) {
      if (uploadTimerRef.current) {
        clearInterval(uploadTimerRef.current)
        uploadTimerRef.current = null
      }

      console.error('Upload interaction error:', error)

      setUploadProgress(0)

      showMessage(
        'Unable to record this interaction. Please try again.',
        'error'
      )
    } finally {
      setUploading(false)
    }
  }

  // --------------------------------------------------
  // Report interaction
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

      showMessage(
        'Your report has been recorded. Thank you.',
        'success'
      )
    } catch (error) {
      console.error('Report tracking error:', error)

      showMessage(
        'Unable to record your report. Please try again.',
        'error'
      )
    } finally {
      setReporting(false)
    }
  }

  // --------------------------------------------------
  // Loading and error states
  // --------------------------------------------------

  if (status === 'loading') {
    return (
      <div style={styles.centerPage}>
        <div style={styles.loadingCard}>
          <div style={styles.spinner} />
          <p>Loading page...</p>
        </div>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div style={styles.centerPage}>
        <div style={styles.errorCard}>
          <h2>Page Unavailable</h2>
          <p>{message}</p>
        </div>
      </div>
    )
  }

  // --------------------------------------------------
  // Form fields
  // --------------------------------------------------

  const textFields = [
    {
      key: 'name',
      label: 'Full Name',
      placeholder: 'Enter full name',
      type: 'text',
    },
    {
      key: 'employeeId',
      label: 'Employee ID',
      placeholder: 'Enter employee ID',
      type: 'text',
    },
    {
      key: 'email',
      label: 'Corporate Email',
      placeholder: 'Enter corporate email',
      type: 'email',
    },
    {
      key: 'phone',
      label: 'Mobile Number',
      placeholder: 'Enter mobile number',
      type: 'tel',
    },
    {
      key: 'position',
      label: 'Position',
      placeholder: 'Enter position',
      type: 'text',
    },
    {
      key: 'department',
      label: 'Department / Business Unit',
      placeholder: 'Enter department',
      type: 'text',
    },
  ]

  const buttonStyle = {
    ...styles.primaryButton,
  }

  // --------------------------------------------------
  // Main page
  // --------------------------------------------------

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div style={styles.headerInner}>
          <div style={styles.brand}>
            <div style={styles.brandMark}>PGAS</div>

            <div>
              <div style={styles.companyName}>
                PGAS Telecommunications International
              </div>

              <div style={styles.brandSubtitle}>
                Employee Information Portal
              </div>
            </div>
          </div>

          <div style={styles.headerBadge}>
            INTERNAL INFORMATION
          </div>
        </div>
      </header>

      <main style={styles.container}>
        <div style={styles.breadcrumb}>
          Home <span>/</span> Employee Information
        </div>

        <section style={styles.intro}>
          <div style={styles.introLabel}>
            EMPLOYEE INFORMATION
          </div>

          <h1 style={styles.pageTitle}>
            Employee Information Update
          </h1>

          <p style={styles.introDescription}>
            Review the information fields below. Please use
            sample information only.
          </p>
        </section>

        {/* EMPLOYEE INFORMATION FORM */}

        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2 style={styles.sectionTitle}>
                Personal Information
              </h2>

              <p style={styles.sectionDescription}>
                Employee information fields
              </p>
            </div>

            <span style={styles.requiredBadge}>
              Information Fields
            </span>
          </div>

          <form onSubmit={handleFormSubmit}>
            <div style={styles.formGrid}>
              {textFields.slice(0, 4).map((field) => (
                <div key={field.key}>
                  <label
                    htmlFor={field.key}
                    style={styles.label}
                  >
                    {field.label}
                  </label>

                  <input
                    id={field.key}
                    type={field.type}
                    placeholder={field.placeholder}
                    value={formData[field.key]}
                    onChange={(event) =>
                      updateFormField(
                        field.key,
                        event.target.value
                      )
                    }
                    autoComplete="off"
                    style={styles.input}
                    disabled={formInteracted || submitting}
                  />
                </div>
              ))}

              <div>
                <label
                  htmlFor="employmentStatus"
                  style={styles.label}
                >
                  Employment Status
                </label>

                <select
                  id="employmentStatus"
                  value={formData.employmentStatus}
                  onChange={(event) =>
                    updateFormField(
                      'employmentStatus',
                      event.target.value
                    )
                  }
                  style={styles.input}
                  disabled={formInteracted || submitting}
                >
                  <option value="">
                    Select employment status
                  </option>

                  <option value="permanent">
                    Permanent
                  </option>

                  <option value="contract">
                    Contract
                  </option>

                  <option value="outsourcing">
                    Outsourcing
                  </option>
                </select>
              </div>

              {textFields.slice(4).map((field) => (
                <div key={field.key}>
                  <label
                    htmlFor={field.key}
                    style={styles.label}
                  >
                    {field.label}
                  </label>

                  <input
                    id={field.key}
                    type={field.type}
                    placeholder={field.placeholder}
                    value={formData[field.key]}
                    onChange={(event) =>
                      updateFormField(
                        field.key,
                        event.target.value
                      )
                    }
                    autoComplete="off"
                    style={styles.input}
                    disabled={formInteracted || submitting}
                  />
                </div>
              ))}
            </div>

            <div style={styles.privacyNotice}>
              <strong>Information Notice</strong>

              <p>
                Please use sample information only. The values
                entered into this exercise are not transmitted
                or stored. Only field completion status and
                format-validation results are recorded.
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting || formInteracted}
              style={
                submitting || formInteracted
                  ? styles.disabledButton
                  : buttonStyle
              }
            >
              {submitting
                ? 'Processing...'
                : formInteracted
                  ? 'Submission Recorded'
                  : 'Submit Information'}
            </button>
          </form>
        </section>

        {/* DOCUMENT INTERACTION */}

        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>
            Supporting Documents
          </h2>

          <p style={styles.sectionDescription}>
            Review the document submission process and its
            requirements. No actual document is uploaded.
          </p>

          {!uploading && !uploadInteracted && (
            <button
              type="button"
              onClick={handleUploadInteraction}
              style={buttonStyle}
            >
              Start Document Process
            </button>
          )}

          {(uploading || uploadInteracted) && (
            <div style={styles.progressContainer}>
              <div style={styles.progressHeader}>
                <span>
                  {uploadInteracted
                    ? 'Process completed'
                    : 'Processing...'}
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
                  ✓ Process Completed
                </div>
              )}
            </div>
          )}
        </section>

        {/* REPORT PAGE - SEPARATE SECTION AT BOTTOM */}

        <section style={styles.reportCard}>
          <div style={styles.reportIcon}>
            !
          </div>

          <h2 style={styles.sectionTitle}>
            Laporkan Halaman Ini
          </h2>

          <p style={styles.sectionDescription}>
            Jika menemukan halaman yang mencurigakan atau
            permintaan informasi yang tidak terverifikasi,
            gunakan fitur pelaporan ini.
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
              ? 'Processing...'
              : reported
                ? 'Report Recorded'
                : 'Laporkan Halaman Ini'}
          </button>
        </section>

        {/* FEEDBACK */}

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
// Styles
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

  brandMark: {
    width: '48px',
    height: '48px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '1px solid rgba(255,255,255,.5)',
    borderRadius: '8px',
    fontWeight: '700',
    fontSize: '13px',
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

  introDescription: {
    fontSize: '14px',
    lineHeight: 1.7,
    color: '#6b7280',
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
    outlineColor: '#1d4ed8',
  },

  privacyNotice: {
    padding: '14px',
    marginBottom: '20px',
    background: '#eff6ff',
    border: '1px solid #bfdbfe',
    borderRadius: '7px',
    color: '#1e40af',
    fontSize: '12px',
    lineHeight: 1.7,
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
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'not-allowed',
  },

  progressContainer: {
    marginTop: '22px',
  },

  progressHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '10px',
    fontSize: '13px',
    color: '#374151',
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
    fontSize: '14px',
    fontWeight: '600',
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