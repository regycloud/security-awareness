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

  const [formData, setFormData] = useState({
    name: '',
    employeeId: '',
    email: '',
    phone: '',
    employmentStatus: '',
    position: '',
    department: '',
  })

  const updateFormField = (field, value) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  // Record landing-page visit.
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
        console.error('Tracking error:', error)
        clickedRef.current = false
        setStatus('error')
        setMessage('Unable to load the page. Please try again later.')
      })
  }, [token])

  // Record form completion metadata only.
  const handleFormSubmit = async (event) => {
    event.preventDefault()

    if (submitting || formInteracted || !token) return

    setSubmitting(true)
    setMessage('')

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
        throw new Error('Unable to record form assessment.')
      }

      setFormInteracted(true)

      const completed =
        response.data?.data?.fields_completed ?? 0

      setMessage(
        `Your interaction has been recorded. ${completed} of 7 fields were completed.`
      )
    } catch (error) {
      console.error('Form assessment error:', error)

      setMessage(
        error.response?.data?.message ||
        'Unable to process your request. Please try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  // Record document-request interaction.
  const handleUploadInteraction = async () => {
    if (uploading || uploadInteracted || !token) return

    setUploading(true)
    setMessage('')

    try {
      await api.post('/tracking/index.php', {
        token,
        event_type: 'upload_demo_interacted',
      })

      setUploadInteracted(true)
      setMessage('Your interaction has been recorded.')
    } catch (error) {
      console.error('Document interaction error:', error)
      setMessage('Unable to record your interaction. Please retry.')
    } finally {
      setUploading(false)
    }
  }

  // Record suspicious-email report interaction.
  const handleReportEmail = async () => {
    if (reporting || reported || !token) return

    setReporting(true)
    setMessage('')

    try {
      await api.post('/tracking/index.php', {
        token,
        event_type: 'reported_email',
      })

      setReported(true)
      setMessage('Your report has been recorded. Thank you.')
    } catch (error) {
      console.error('Report error:', error)
      setMessage('Unable to record your report. Please retry.')
    } finally {
      setReporting(false)
    }
  }

  if (status === 'loading') {
    return (
      <div style={styles.centerPage}>
        <div style={styles.loadingCard}>
          <div style={styles.spinner} />
          <p>Loading employee information page...</p>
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

  const inputStyle = (hasError = false) => ({
    width: '100%',
    boxSizing: 'border-box',
    minHeight: '46px',
    padding: '11px 13px',
    border: `1px solid ${hasError ? '#dc2626' : '#d1d5db'}`,
    borderRadius: '7px',
    background: '#fff',
    color: '#1f2937',
    fontSize: '14px',
    outlineColor: '#1d4ed8',
  })

  const buttonStyle = {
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
  }

  const disabledButtonStyle = {
    ...buttonStyle,
    background: '#9ca3af',
    cursor: 'not-allowed',
  }

  const fields = [
    {
      key: 'name',
      label: 'Full Name',
      type: 'text',
      placeholder: 'Enter full name',
    },
    {
      key: 'employeeId',
      label: 'Employee ID',
      type: 'text',
      placeholder: 'Enter employee ID',
    },
    {
      key: 'email',
      label: 'Corporate Email',
      type: 'email',
      placeholder: 'name@company.com',
    },
    {
      key: 'phone',
      label: 'Mobile Number',
      type: 'tel',
      placeholder: 'Enter mobile number',
    },
    {
      key: 'position',
      label: 'Position',
      type: 'text',
      placeholder: 'Enter position',
    },
    {
      key: 'department',
      label: 'Department / Business Unit',
      type: 'text',
      placeholder: 'Enter department',
    },
  ]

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

          <div style={styles.headerRight}>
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

          <h1 style={styles.title}>
            Employee Information Update
          </h1>

          <p style={styles.introText}>
            Review the employee information fields below.
            Please use sample information for this exercise.
          </p>
        </section>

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
              Required fields
            </span>
          </div>

          <form onSubmit={handleFormSubmit}>
            <div style={styles.formGrid}>
              {fields.slice(0, 4).map((field) => (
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
                      updateFormField(field.key, event.target.value)
                    }
                    autoComplete="off"
                    style={inputStyle()}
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
                  style={inputStyle()}
                >
                  <option value="">Select employment status</option>
                  <option value="permanent">Permanent</option>
                  <option value="contract">Contract</option>
                  <option value="outsourcing">Outsourcing</option>
                </select>
              </div>

              {fields.slice(4).map((field) => (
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
                      updateFormField(field.key, event.target.value)
                    }
                    autoComplete="off"
                    style={inputStyle()}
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
                  ? disabledButtonStyle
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

        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>
            Supporting Documents
          </h2>

          <p style={styles.sectionDescription}>
            Review document requests carefully and verify
            the destination before sharing company files.
          </p>

          <button
            type="button"
            onClick={handleUploadInteraction}
            disabled={uploading || uploadInteracted}
            style={
              uploading || uploadInteracted
                ? disabledButtonStyle
                : buttonStyle
            }
          >
            {uploading
              ? 'Processing...'
              : uploadInteracted
                ? 'Interaction Recorded'
                : 'Review Document Request'}
          </button>
        </section>

        <section style={styles.reportCard}>
          <div>
            <h2 style={styles.sectionTitle}>
              Report Suspicious Email
            </h2>

            <p style={styles.sectionDescription}>
              Verify unexpected email requests before sharing
              company or personal information.
            </p>
          </div>

          <button
            type="button"
            onClick={handleReportEmail}
            disabled={reporting || reported}
            style={{
              ...(
                reporting || reported
                  ? disabledButtonStyle
                  : buttonStyle
              ),
              background: reported ? '#15803d' : '#b91c1c',
            }}
          >
            {reporting
              ? 'Processing...'
              : reported
                ? 'Report Recorded'
                : 'Report Email'}
          </button>
        </section>

        {message && (
          <div
            role="status"
            aria-live="polite"
            style={styles.feedback}
          >
            {message}
          </div>
        )}

        <footer style={styles.footer}>
          <strong>PGAS Telecommunications International</strong>

          <p>
            Internal Information Security Program
          </p>

          <p>
            For this exercise, use sample information only.
            No personal information or documents are collected.
          </p>
        </footer>
      </main>
    </div>
  )
}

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

  headerRight: {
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

  title: {
    fontSize: '27px',
    color: '#17365d',
    margin: '10px 0',
    lineHeight: 1.3,
  },

  introText: {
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
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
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

  reportCard: {
    background: '#fff',
    border: '1px solid #e5e7eb',
    borderRadius: '10px',
    padding: '25px',
    marginBottom: '18px',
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

  footer: {
    padding: '25px 10px',
    textAlign: 'center',
    fontSize: '12px',
    lineHeight: 1.8,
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
    animation: 'securetrack-spin 1s linear infinite',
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