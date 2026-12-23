import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Users,
  Search,
  Plus,
  X,
  Trash2,
  CalendarDays,
  UserPlus,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  Mail,
  Eye,
  Save,
  AlertCircle,
  ShieldCheck,
  ShieldX,
} from 'lucide-react'

import AdminLayout from '../layouts/AdminLayout'

import {
  getCampaignParticipants,
  assignCampaignParticipants,
  removeCampaignParticipant,
  regenerateTrackingToken,
} from '../services/campaignParticipants'

import {
  getCampaignEmailSettings,
  saveCampaignEmailSettings,
} from '../services/campaignEmailSettings'

import {
  approveCampaignEmail,
  rejectCampaignEmail,
} from '../services/campaignEmailApproval'

import {
  runCampaignEmailDryRun,
} from '../services/campaignEmailDryRun'

import {
  sendCampaignEmails,
} from '../services/campaignEmailSend'

import {
  resendCampaignEmails,
} from '../services/campaignEmailResend'

import {
  getEmailTemplates,
  getEmailTemplate,
} from '../services/emailTemplates'

import './CampaignDetails.css'

export default function CampaignDetails({
  admin,
  onLogout,
  campaigns = [],
  setCampaigns,
  participants = [],
}) {
  const { id } = useParams()
  const navigate = useNavigate()

  const [search, setSearch] = useState('')
  const [showAssignModal, setShowAssignModal] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])

  const [assignedEmployees, setAssignedEmployees] = useState([])

  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [regeneratingId, setRegeneratingId] = useState(null)

  const [trackingTokens, setTrackingTokens] = useState({})
  const [copiedId, setCopiedId] = useState(null)

  // Email configuration states
  const [emailTemplates, setEmailTemplates] = useState([])
  const [emailConfiguration, setEmailConfiguration] = useState(null)
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [selectedTemplate, setSelectedTemplate] = useState(null)
  const [subjectOverride, setSubjectOverride] = useState('')

  const [isLoadingEmail, setIsLoadingEmail] = useState(true)
  const [isSavingEmail, setIsSavingEmail] = useState(false)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false)

  // Approval states
  const [isApproving, setIsApproving] = useState(false)
  const [isRejecting, setIsRejecting] = useState(false)
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [rejectionReason, setRejectionReason] = useState('')

  // Dry-run states
  const [isRunningDryRun, setIsRunningDryRun] = useState(false)
  const [dryRunResult, setDryRunResult] = useState(null)
  const [dryRunError, setDryRunError] = useState('')

  // Campaign email sending states
  const [isSendingCampaign, setIsSendingCampaign] = useState(false)

  const [sendProgress, setSendProgress] = useState({
    sent: 0,
    failed: 0,
    processed: 0,
    remaining: 0,
  })

  const [sendResult, setSendResult] = useState(null)
  const [sendError, setSendError] = useState('')

  // Campaign email resend states
  const [isResendingCampaign, setIsResendingCampaign] = useState(false)

  const [resendProgress, setResendProgress] = useState({
    sent: 0,
    failed: 0,
    processed: 0,
    remaining: 0,
    totalRecipients: 0,
  })

  const [resendResult, setResendResult] = useState(null)
  const [resendError, setResendError] = useState('')

  const campaign = campaigns.find(
    (item) => Number(item.id) === Number(id)
  )

  // Load assigned participants
  const loadAssignedParticipants = async () => {
    if (!campaign) return

    try {
      setIsLoading(true)

      const data = await getCampaignParticipants(campaign.id)

      setAssignedEmployees(data || [])
    } catch (error) {
      console.error('Failed to load campaign participants:', error)

      alert(
        error.response?.data?.message ||
        'Failed to load assigned participants.'
      )
    } finally {
      setIsLoading(false)
    }
  }

  // Load email templates and configuration
  const loadEmailConfiguration = async () => {
    if (!campaign) return

    try {
      setIsLoadingEmail(true)

      const [templates, configuration] = await Promise.all([
        getEmailTemplates(),
        getCampaignEmailSettings(campaign.id),
      ])

      const activeTemplates = (templates || []).filter(
        (template) => template.status === 'active'
      )

      setEmailTemplates(activeTemplates)
      setEmailConfiguration(configuration)

      if (configuration) {
        setSelectedTemplateId(String(configuration.template_id))
        setSubjectOverride(configuration.subject_override || '')

        const detail = await getEmailTemplate(
          configuration.template_id
        )

        setSelectedTemplate(detail)
      } else {
        setSelectedTemplateId('')
        setSubjectOverride('')
        setSelectedTemplate(null)
      }
    } catch (error) {
      console.error('Failed to load email configuration:', error)

      alert(
        error.response?.data?.message ||
        'Failed to load email configuration.'
      )
    } finally {
      setIsLoadingEmail(false)
    }
  }

  useEffect(() => {
    if (campaign) {
      loadAssignedParticipants()
      loadEmailConfiguration()
    }
  }, [campaign?.id])

  // Assigned participant IDs
  const assignedIds = assignedEmployees.map(
    (person) => Number(person.participant_id)
  )

  // Available employees
  const availableEmployees = participants.filter((person) => {
    const keyword = search.toLowerCase().trim()

    const employeeName = (person.employee_name || '').toLowerCase()
    const employeeId = (person.employee_id || '').toLowerCase()
    const department = (person.department || '').toLowerCase()

    const matchesSearch =
      employeeName.includes(keyword) ||
      employeeId.includes(keyword) ||
      department.includes(keyword)

    return (
      !assignedIds.includes(Number(person.id)) &&
      matchesSearch
    )
  })

  // Update campaign participant count
  const updateCampaignCount = (count) => {
    if (typeof setCampaigns !== 'function' || !campaign) return

    setCampaigns((prev) =>
      prev.map((item) =>
        Number(item.id) === Number(campaign.id)
          ? {
              ...item,
              participants: count,
            }
          : item
      )
    )
  }

  // Toggle employee selection
  const toggleEmployee = (employeeId) => {
    const normalizedId = Number(employeeId)

    setSelectedIds((prev) =>
      prev.includes(normalizedId)
        ? prev.filter((id) => id !== normalizedId)
        : [...prev, normalizedId]
    )
  }

  // Assign participants
  const handleAssign = async () => {
    if (selectedIds.length === 0) return

    const remainingSlots = 50 - assignedIds.length

    if (selectedIds.length > remainingSlots) {
      alert(`Only ${remainingSlots} participant slots remaining.`)
      return
    }

    try {
      setIsSaving(true)

      const result = await assignCampaignParticipants(
        campaign.id,
        selectedIds
      )

      const newAssignments = result.data?.assignments || []
      const newTokens = {}

      newAssignments.forEach((assignment) => {
        if (assignment.tracking_token) {
          newTokens[assignment.assignment_id] =
            assignment.tracking_token
        }
      })

      setTrackingTokens((prev) => ({
        ...prev,
        ...newTokens,
      }))

      const data = await getCampaignParticipants(campaign.id)

      setAssignedEmployees(data || [])
      updateCampaignCount(data.length)

      setSelectedIds([])
      setSearch('')
      setShowAssignModal(false)

      if (newAssignments.length > 0) {
        alert(
          `${newAssignments.length} participant(s) assigned successfully.\n\n` +
          'Copy and save the tracking URLs now.'
        )
      } else {
        alert('No new participants were assigned.')
      }
    } catch (error) {
      console.error('Failed to assign participants:', error)

      alert(
        error.response?.data?.message ||
        'Failed to assign participants.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  // Generate tracking URL
  const getTrackingUrl = (token) => {
    if (!token) return null

    return `${window.location.origin}/simulation/email?token=${encodeURIComponent(token)}`
  }

  // Copy tracking URL
  const handleCopyTrackingUrl = async (assignmentId) => {
    const token = trackingTokens[assignmentId]

    if (!token) {
      alert('Tracking token is not available. Regenerate it first.')
      return
    }

    try {
      await navigator.clipboard.writeText(getTrackingUrl(token))

      setCopiedId(assignmentId)

      setTimeout(() => {
        setCopiedId(null)
      }, 2000)
    } catch (error) {
      console.error('Failed to copy tracking URL:', error)

      alert('Unable to copy URL. Check browser clipboard permissions.')
    }
  }

  // Open tracking URL
  const handleOpenTrackingUrl = (assignmentId) => {
    const token = trackingTokens[assignmentId]

    if (!token) {
      alert('Tracking token is not available.')
      return
    }

    window.open(
      getTrackingUrl(token),
      '_blank',
      'noopener,noreferrer'
    )
  }

  // Regenerate tracking token
  const handleRegenerateToken = async (assignmentId) => {
    const confirmed = window.confirm(
      'Regenerate tracking URL for this participant?\n\n' +
      'The previous URL will stop working. Existing tracking history will remain.'
    )

    if (!confirmed) return

    try {
      setRegeneratingId(Number(assignmentId))

      const result = await regenerateTrackingToken(assignmentId)

      const newToken = result.data?.tracking_token

      if (!newToken) {
        throw new Error('New tracking token was not returned.')
      }

      setTrackingTokens((prev) => ({
        ...prev,
        [assignmentId]: newToken,
      }))

      alert(
        'Tracking URL regenerated successfully.\n\n' +
        'Copy and save the new URL now.'
      )
    } catch (error) {
      console.error('Failed to regenerate tracking token:', error)

      alert(
        error.response?.data?.message ||
        error.message ||
        'Failed to regenerate tracking URL.'
      )
    } finally {
      setRegeneratingId(null)
    }
  }

  // Remove participant
  const handleRemove = async (employeeId, assignmentId) => {
    const confirmed = window.confirm(
      'Remove this employee from the campaign?\n\n' +
      'Their campaign tracking events will also be deleted.'
    )

    if (!confirmed) return

    try {
      setDeletingId(Number(employeeId))

      await removeCampaignParticipant(
        campaign.id,
        employeeId
      )

      setTrackingTokens((prev) => {
        const updated = { ...prev }
        delete updated[assignmentId]
        return updated
      })

      const data = await getCampaignParticipants(campaign.id)

      setAssignedEmployees(data || [])
      updateCampaignCount(data.length)

      setDryRunResult(null)
      setDryRunError('')
    } catch (error) {
      console.error('Failed to remove participant:', error)

      alert(
        error.response?.data?.message ||
        'Failed to remove participant.'
      )
    } finally {
      setDeletingId(null)
    }
  }

  // Handle template selection
  const handleTemplateChange = async (templateId) => {
    setSelectedTemplateId(templateId)
    setSubjectOverride('')
    setSelectedTemplate(null)

    setDryRunResult(null)
    setDryRunError('')

    if (!templateId) return

    try {
      const detail = await getEmailTemplate(templateId)
      setSelectedTemplate(detail)
    } catch (error) {
      console.error('Failed to load selected template:', error)

      alert(
        error.response?.data?.message ||
        'Failed to load selected email template.'
      )
    }
  }

  // Save email configuration
  const handleSaveEmailConfiguration = async () => {
    if (!selectedTemplateId || !selectedTemplate) {
      alert('Please select an active email template.')
      return
    }

    const confirmed = window.confirm(
      'Save this email configuration?\n\n' +
      'The current approval status will be reset to Pending.'
    )

    if (!confirmed) return

    try {
      setIsSavingEmail(true)

      const result = await saveCampaignEmailSettings({
        campaign_id: Number(campaign.id),
        template_id: Number(selectedTemplateId),
        subject_override: subjectOverride.trim(),
      })

      setEmailConfiguration({
        ...emailConfiguration,
        campaign_id: Number(campaign.id),
        template_id: Number(selectedTemplateId),
        subject_override: subjectOverride.trim(),
        approval_status: 'pending',
        approved_at: null,
        approved_by: null,
        rejection_reason: null,
      })

      setDryRunResult(null)
      setDryRunError('')

      alert(
        result.message ||
        'Email configuration saved successfully. Approval status: Pending.'
      )
    } catch (error) {
      console.error('Failed to save email configuration:', error)

      alert(
        error.response?.data?.message ||
        'Failed to save email configuration.'
      )
    } finally {
      setIsSavingEmail(false)
    }
  }

  // Approve email configuration
  const handleApproveEmail = async () => {
    const confirmed = window.confirm(
      'Approve this email configuration?\n\n' +
      'Approval will not send any email.'
    )

    if (!confirmed) return

    try {
      setIsApproving(true)

      await approveCampaignEmail(campaign.id)

      await loadEmailConfiguration()

      setDryRunResult(null)
      setDryRunError('')

      alert('Email configuration approved successfully.')
    } catch (error) {
      console.error('Failed to approve email configuration:', error)

      alert(
        error.response?.data?.message ||
        'Failed to approve email configuration.'
      )
    } finally {
      setIsApproving(false)
    }
  }

  // Reject email configuration
  const handleRejectEmail = async () => {
    const reason = rejectionReason.trim()

    if (!reason) {
      alert('Please provide a rejection reason.')
      return
    }

    try {
      setIsRejecting(true)

      await rejectCampaignEmail(
        campaign.id,
        reason
      )

      setShowRejectModal(false)
      setRejectionReason('')

      await loadEmailConfiguration()

      setDryRunResult(null)
      setDryRunError('')

      alert('Email configuration rejected.')
    } catch (error) {
      console.error('Failed to reject email configuration:', error)

      alert(
        error.response?.data?.message ||
        'Failed to reject email configuration.'
      )
    } finally {
      setIsRejecting(false)
    }
  }

  // Run email campaign dry-run
  const handleRunDryRun = async () => {
    if (!emailConfiguration) {
      alert('Please save an email configuration first.')
      return
    }

    if (approvalStatus !== 'approved') {
      alert(
        'Email configuration must be approved before running dry-run.'
      )
      return
    }

    try {
      setIsRunningDryRun(true)
      setDryRunResult(null)
      setDryRunError('')

      const result = await runCampaignEmailDryRun(campaign.id)

      setDryRunResult(result.data || result)
    } catch (error) {
      console.error('Failed to run email dry-run:', error)

      setDryRunError(
        error.response?.data?.message ||
        'Failed to run email dry-run.'
      )
    } finally {
      setIsRunningDryRun(false)
    }
  }

  // Send campaign emails
  const handleSendCampaign = async () => {
    if (!dryRunReady) {
      alert('Please complete a successful dry-run first.')
      return
    }

    if (approvalStatus !== 'approved') {
      alert('Email configuration must be approved.')
      return
    }

    if (String(campaign.status).toLowerCase() !== 'active') {
      alert('Campaign must be active before sending.')
      return
    }

    const totalRecipients =
      dryRunData?.recipient_summary?.total ?? 0

    const confirmed = window.confirm(
      `You are about to send campaign emails to ${totalRecipients} recipients.\n\n` +
      'This action will send real emails to the assigned participants.\n\n' +
      'Do you want to continue?'
    )

    if (!confirmed) return

    try {
      setIsSendingCampaign(true)
      setSendError('')
      setSendResult(null)

      setSendProgress({
        sent: 0,
        failed: 0,
        processed: 0,
        remaining: totalRecipients,
      })

      const result = await sendCampaignEmails(
        campaign.id,
        (progress) => {
          setSendProgress(progress)
        }
      )

      setSendResult(result)

      alert(
        `Campaign email processing completed.\n\n` +
        `Sent: ${result.sent}\n` +
        `Failed: ${result.failed}`
      )
    } catch (error) {
      console.error('Campaign email sending error:', error)

      setSendError(
        error.response?.data?.message ||
        error.message ||
        'Campaign email sending failed.'
      )
    } finally {
      setIsSendingCampaign(false)
    }
  }

  // Resend campaign emails
  const handleResendCampaign = async () => {
    if (isSendingCampaign || isResendingCampaign) return

    if (!dryRunReady) {
      alert('Please complete a successful dry-run first.')
      return
    }

    if (approvalStatus !== 'approved') {
      alert('Email configuration must be approved.')
      return
    }

    if (String(campaign.status).toLowerCase() !== 'active') {
      alert('Campaign must be active before resending.')
      return
    }

    const confirmed = window.confirm(
      'You are about to resend campaign emails to all participants with previous sent or failed deliveries.\n\n' +
      'Each resend will create a new delivery attempt and tracking token.\n\n' +
      'This action will send real emails. Do you want to continue?'
    )

    if (!confirmed) return

    try {
      setIsResendingCampaign(true)
      setResendError('')
      setResendResult(null)

      setResendProgress({
        sent: 0,
        failed: 0,
        processed: 0,
        remaining: 0,
        totalRecipients: 0,
      })

      const result = await resendCampaignEmails(
        campaign.id,
        (progress) => {
          setResendProgress(progress)
        }
      )

      setResendResult(result)

      alert(
        `Campaign resend completed.\n\n` +
        `Processed: ${result.processed}\n` +
        `Sent: ${result.sent}\n` +
        `Failed: ${result.failed}`
      )
    } catch (error) {
      console.error('Campaign resend error:', error)

      setResendError(
        error.response?.data?.message ||
        error.message ||
        'Campaign resend failed.'
      )
    } finally {
      setIsResendingCampaign(false)
    }
  }

  // Campaign not found
  if (!campaign) {
    return (
      <AdminLayout admin={admin} onLogout={onLogout}>
        <div className="campaign-details-page">
          <h2>Campaign not found</h2>

          <button
            className="secondary-button"
            onClick={() => navigate('/campaigns')}
          >
            Back to Campaigns
          </button>
        </div>
      </AdminLayout>
    )
  }

  const campaignStatus = campaign.status || 'Draft'

  const emailSubject =
    subjectOverride.trim() ||
    selectedTemplate?.subject ||
    ''

  const approvalStatus =
    emailConfiguration?.approval_status || 'pending'

  const canReviewEmail =
    Boolean(emailConfiguration) &&
    approvalStatus === 'pending'

  // Dry-run response values
  const dryRunData = dryRunResult?.data || dryRunResult

  const dryRunChecks = Array.isArray(dryRunData?.checks)
    ? dryRunData.checks
    : []

  const dryRunReady =
    dryRunData?.ready_for_next_stage === true

  return (
    <AdminLayout admin={admin} onLogout={onLogout}>
      <div className="campaign-details-page">

        <button
          className="back-button"
          onClick={() => navigate('/campaigns')}
        >
          <ArrowLeft size={17} />
          Back to Campaigns
        </button>

        {/* Campaign Header */}
        <div className="campaign-detail-header">

          <div>
            <div className="detail-title-row">
              <h1>{campaign.name || campaign.campaign_name}</h1>

              <span
                className={`campaign-status ${String(campaignStatus).toLowerCase()}`}
              >
                {campaignStatus}
              </span>
            </div>

            <p>
              {campaign.description || 'No description provided.'}
            </p>
          </div>

          <button
            className="primary-button"
            onClick={() => setShowAssignModal(true)}
            disabled={assignedIds.length >= 50}
          >
            <UserPlus size={18} />
            Assign Participants
          </button>

        </div>

        {/* Campaign Information */}
        <div className="campaign-detail-summary">

          <div className="detail-summary-card">
            <CalendarDays size={21} />

            <div>
              <span>Start Date</span>
              <strong>{campaign.start_date}</strong>
            </div>
          </div>

          <div className="detail-summary-card">
            <CalendarDays size={21} />

            <div>
              <span>End Date</span>
              <strong>{campaign.end_date}</strong>
            </div>
          </div>

          <div className="detail-summary-card">
            <Users size={21} />

            <div>
              <span>Assigned Participants</span>
              <strong>{assignedIds.length} / 50</strong>
            </div>
          </div>

        </div>

        {/* Email Configuration */}
        <div className="email-configuration-card">

          <div className="email-configuration-header">
            <div className="email-configuration-title">
              <div className="email-configuration-icon">
                <Mail size={21} />
              </div>

              <div>
                <h3>Email Configuration</h3>
                <p>
                  Configure and review the email template for this campaign.
                </p>
              </div>
            </div>

            <span className={`approval-badge ${approvalStatus}`}>
              {approvalStatus.toUpperCase()}
            </span>
          </div>

          {isLoadingEmail ? (
            <div className="email-loading">
              Loading email configuration...
            </div>
          ) : (
            <>
              <div className="email-configuration-form">

                <label>
                  Email Template

                  <select
                    value={selectedTemplateId}
                    onChange={(e) =>
                      handleTemplateChange(e.target.value)
                    }
                  >
                    <option value="">
                      Select an active email template
                    </option>

                    {emailTemplates.map((template) => (
                      <option
                        key={template.id}
                        value={template.id}
                      >
                        {template.template_name}
                      </option>
                    ))}
                  </select>

                  {emailTemplates.length === 0 && (
                    <small>
                      No active email templates available.
                      Activate a template first.
                    </small>
                  )}
                </label>

                <label>
                  Email Subject

                  <input
                    type="text"
                    placeholder="Use template subject or enter an override"
                    value={subjectOverride}
                    onChange={(e) =>
                      setSubjectOverride(e.target.value)
                    }
                    maxLength={255}
                    disabled={!selectedTemplate}
                  />

                  <small>
                    Leave empty to use the original template subject.
                  </small>
                </label>

                {selectedTemplate && (
                  <div className="selected-template-info">
                    <div>
                      <span>Selected template</span>
                      <strong>
                        {selectedTemplate.template_name}
                      </strong>
                    </div>

                    <div>
                      <span>Template status</span>
                      <strong className="template-active-label">
                        Active
                      </strong>
                    </div>

                    <div>
                      <span>Effective subject</span>
                      <strong>{emailSubject || '-'}</strong>
                    </div>
                  </div>
                )}

              </div>

              <div className="email-configuration-actions">

                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setIsPreviewOpen(true)}
                  disabled={!selectedTemplate?.body_html}
                >
                  <Eye size={16} />
                  Preview Email
                </button>

                <button
                  type="button"
                  className="primary-button"
                  onClick={handleSaveEmailConfiguration}
                  disabled={!selectedTemplate || isSavingEmail}
                >
                  <Save size={16} />

                  {isSavingEmail
                    ? 'Saving...'
                    : 'Save Configuration'}
                </button>

              </div>

              {/* Approval Information */}
              {emailConfiguration && (
                <div className={`email-approval-details ${approvalStatus}`}>

                  {approvalStatus === 'pending' && (
                    <>
                      <div className="approval-info-row">
                        <AlertCircle size={18} />

                        <div>
                          <strong>Awaiting Approval</strong>
                          <p>
                            Review the email configuration before approving it.
                          </p>
                        </div>
                      </div>

                      <div className="approval-action-buttons">

                        <button
                          type="button"
                          className="approve-email-button"
                          onClick={handleApproveEmail}
                          disabled={isApproving || isRejecting}
                        >
                          <ShieldCheck size={17} />

                          {isApproving
                            ? 'Approving...'
                            : 'Approve Configuration'}
                        </button>

                        <button
                          type="button"
                          className="reject-email-button"
                          onClick={() => setShowRejectModal(true)}
                          disabled={isApproving || isRejecting}
                        >
                          <ShieldX size={17} />
                          Reject Configuration
                        </button>

                      </div>
                    </>
                  )}

                  {approvalStatus === 'approved' && (
                    <div className="approval-info-row">
                      <ShieldCheck size={20} />

                      <div>
                        <strong>Configuration Approved</strong>
                        <p>
                          Approved at:{' '}
                          {emailConfiguration.approved_at || '-'}
                        </p>
                      </div>
                    </div>
                  )}

                  {approvalStatus === 'rejected' && (
                    <div className="approval-info-row">
                      <ShieldX size={20} />

                      <div>
                        <strong>Configuration Rejected</strong>

                        <p>
                          Rejection reason:
                        </p>

                        <div className="rejection-reason-text">
                          {emailConfiguration.rejection_reason ||
                            'No rejection reason provided.'}
                        </div>
                      </div>
                    </div>
                  )}

                </div>
              )}

              <div className="email-approval-note">
                <AlertCircle size={17} />

                <span>
                  Saving or changing the email configuration resets
                  its approval status to Pending. Approval does not
                  send any email.
                </span>
              </div>

              {/* Email Campaign Dry-Run */}
              <div className="email-dry-run-section">

                <div className="dry-run-header">
                  <div>
                    <h4>Email Campaign Dry-Run</h4>
                    <p>
                      Validate campaign configuration and recipients
                      before proceeding.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="primary-button"
                    onClick={handleRunDryRun}
                    disabled={
                      isRunningDryRun ||
                      !emailConfiguration ||
                      approvalStatus !== 'approved'
                    }
                  >
                    <RefreshCw
                      size={16}
                      className={isRunningDryRun ? 'spin' : ''}
                    />

                    {isRunningDryRun
                      ? 'Validating...'
                      : 'Run Dry-Run'}
                  </button>
                </div>

                {approvalStatus !== 'approved' && (
                  <div className="dry-run-warning">
                    <AlertCircle size={17} />

                    <span>
                      Email configuration must be approved before
                      running dry-run.
                    </span>
                  </div>
                )}

                {dryRunError && (
                  <div className="dry-run-error">
                    <AlertCircle size={17} />
                    <span>{dryRunError}</span>
                  </div>
                )}

                {/* Dry-run result only */}
                {dryRunResult && (
                  <div className="dry-run-result">

                    <div className="dry-run-result-header">
                      <h4>Validation Results</h4>

                      <span
                        className={
                          dryRunReady
                            ? 'dry-run-status ready'
                            : 'dry-run-status not-ready'
                        }
                      >
                        {dryRunReady
                          ? 'READY FOR NEXT STAGE'
                          : 'NOT READY'}
                      </span>
                    </div>

                    {dryRunChecks.length > 0 && (
                      <div className="dry-run-checklist">

                        {dryRunChecks.map((check, index) => {
                          const passed =
                            check.passed === true ||
                            check.status === 'passed' ||
                            check.status === 'success'

                          return (
                            <div
                              className={`dry-run-check ${passed ? 'passed' : 'failed'}`}
                              key={index}
                            >
                              {passed ? (
                                <ShieldCheck size={18} />
                              ) : (
                                <ShieldX size={18} />
                              )}

                              <div>
                                <strong>
                                  {check.label ||
                                    check.name ||
                                    `Check ${index + 1}`}
                                </strong>

                                {check.message && (
                                  <p>{check.message}</p>
                                )}
                              </div>

                              <span>
                                {passed ? 'Passed' : 'Failed'}
                              </span>
                            </div>
                          )
                        })}

                      </div>
                    )}

                    <div className="dry-run-summary">

                      <div>
                        <span>Total Recipients</span>
                        <strong>
                          {dryRunData?.recipient_summary?.total ?? '-'}
                        </strong>
                      </div>

                      <div>
                        <span>Valid Emails</span>
                        <strong>
                          {dryRunData?.recipient_summary?.valid ?? '-'}
                        </strong>
                      </div>

                      <div>
                        <span>Invalid Emails</span>
                        <strong>
                          {dryRunData?.recipient_summary?.invalid ?? '-'}
                        </strong>
                      </div>

                    </div>

                    <div className="dry-run-safety-note">
                      <AlertCircle size={17} />

                      <span>
                        This is a validation-only process.
                        No emails have been sent.
                      </span>
                    </div>

                  </div>
                )}

              </div>

              {/* Campaign Email Delivery */}
              <div className="campaign-delivery-section">

                <div className="campaign-delivery-header">
                  <div>
                    <h4>Campaign Email Delivery</h4>
                    <p>
                      Send the approved security awareness campaign
                      to assigned participants.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="primary-button"
                    onClick={handleSendCampaign}
                    disabled={
                      isSendingCampaign ||
                      isResendingCampaign ||
                      !dryRunReady ||
                      approvalStatus !== 'approved' ||
                      String(campaign.status).toLowerCase() !== 'active'
                    }
                  >
                    <Mail size={16} />

                    {isSendingCampaign
                      ? 'Sending Campaign...'
                      : 'Send Campaign'}
                  </button>
                </div>

                {isSendingCampaign && (
                  <div className="campaign-send-progress">

                    <div className="send-progress-item">
                      <span>Processed</span>
                      <strong>{sendProgress.processed}</strong>
                    </div>

                    <div className="send-progress-item">
                      <span>Sent</span>
                      <strong>{sendProgress.sent}</strong>
                    </div>

                    <div className="send-progress-item">
                      <span>Failed</span>
                      <strong>{sendProgress.failed}</strong>
                    </div>

                    <div className="send-progress-item">
                      <span>Remaining</span>
                      <strong>{sendProgress.remaining}</strong>
                    </div>

                  </div>
                )}

                {sendError && (
                  <div className="dry-run-error">
                    <AlertCircle size={17} />
                    <span>{sendError}</span>
                  </div>
                )}

                {sendResult && (
                  <div className="campaign-send-result">

                    <h4>Delivery Summary</h4>

                    <div className="dry-run-summary">

                      <div>
                        <span>Processed</span>
                        <strong>{sendResult.processed}</strong>
                      </div>

                      <div>
                        <span>Successfully Sent</span>
                        <strong>{sendResult.sent}</strong>
                      </div>

                      <div>
                        <span>Failed</span>
                        <strong>{sendResult.failed}</strong>
                      </div>

                    </div>

                    <div className="dry-run-safety-note">
                      <AlertCircle size={17} />

                      <span>
                        Delivery results are recorded in the database.
                        Failed deliveries require manual review.
                      </span>
                    </div>

                  </div>
                )}

              </div>

              {/* Campaign Email Resend */}
              <div className="campaign-delivery-section">

                <div className="campaign-delivery-header">
                  <div>
                    <h4>Campaign Email Resend</h4>
                    <p>
                      Resend emails to participants with previous sent
                      or failed deliveries.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={handleResendCampaign}
                    disabled={
                      isResendingCampaign ||
                      isSendingCampaign ||
                      !dryRunReady ||
                      approvalStatus !== 'approved' ||
                      String(campaign.status).toLowerCase() !== 'active'
                    }
                  >
                    <RefreshCw
                      size={16}
                      className={isResendingCampaign ? 'spin' : ''}
                    />

                    {isResendingCampaign
                      ? 'Resending...'
                      : 'Resend Campaign'}
                  </button>
                </div>

                {isResendingCampaign && (
                  <div className="campaign-send-progress">

                    <div className="send-progress-item">
                      <span>Processed</span>
                      <strong>{resendProgress.processed}</strong>
                    </div>

                    <div className="send-progress-item">
                      <span>Sent</span>
                      <strong>{resendProgress.sent}</strong>
                    </div>

                    <div className="send-progress-item">
                      <span>Failed</span>
                      <strong>{resendProgress.failed}</strong>
                    </div>

                    <div className="send-progress-item">
                      <span>Remaining</span>
                      <strong>{resendProgress.remaining}</strong>
                    </div>

                  </div>
                )}

                {resendError && (
                  <div className="dry-run-error">
                    <AlertCircle size={17} />
                    <span>{resendError}</span>
                  </div>
                )}

                {resendResult && (
                  <div className="campaign-send-result">

                    <h4>Resend Summary</h4>

                    <div className="dry-run-summary">

                      <div>
                        <span>Processed</span>
                        <strong>{resendResult.processed}</strong>
                      </div>

                      <div>
                        <span>Successfully Sent</span>
                        <strong>{resendResult.sent}</strong>
                      </div>

                      <div>
                        <span>Failed</span>
                        <strong>{resendResult.failed}</strong>
                      </div>

                    </div>

                    <div className="dry-run-safety-note">
                      <AlertCircle size={17} />

                      <span>
                        Resend attempts are recorded separately from
                        the original delivery attempts.
                      </span>
                    </div>

                  </div>
                )}

              </div>

            </>
          )}

        </div>

        {/* Assigned Participants */}
        <div className="assigned-participants-card">

          <div className="assigned-header">
            <div>
              <h3>Assigned Participants</h3>
              <p>
                Employees participating in this campaign.
              </p>
            </div>

            <span className="assigned-count">
              {assignedIds.length} Employees
            </span>
          </div>

          <div className="assigned-table-wrapper">

            <table className="assigned-table">

              <thead>
                <tr>
                  <th>Employee ID</th>
                  <th>Employee Name</th>
                  <th>Department</th>
                  <th>Tracking URL</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>

                {isLoading ? (
                  <tr>
                    <td colSpan="5" className="empty-assigned">
                      Loading participants...
                    </td>
                  </tr>
                ) : (
                  <>
                    {assignedEmployees.map((person) => {
                      const assignmentId = Number(person.assignment_id)
                      const hasToken = Boolean(trackingTokens[assignmentId])
                      const isRegenerating = regeneratingId === assignmentId

                      return (
                        <tr key={assignmentId}>

                          <td>
                            <strong>{person.employee_id}</strong>
                          </td>

                          <td>
                            <div className="assigned-person">
                              <div className="participant-avatar">
                                {(person.employee_name || '?')
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>

                              {person.employee_name}
                            </div>
                          </td>

                          <td>
                            {person.department || '-'}
                          </td>

                          <td>
                            {hasToken ? (
                              <div className="tracking-actions">

                                <button
                                  className="secondary-button"
                                  onClick={() =>
                                    handleCopyTrackingUrl(assignmentId)
                                  }
                                >
                                  {copiedId === assignmentId ? (
                                    <Check size={15} />
                                  ) : (
                                    <Copy size={15} />
                                  )}

                                  {copiedId === assignmentId
                                    ? 'Copied'
                                    : 'Copy URL'}
                                </button>

                                <button
                                  className="secondary-button"
                                  onClick={() =>
                                    handleOpenTrackingUrl(assignmentId)
                                  }
                                  title="Open simulation"
                                >
                                  <ExternalLink size={15} />
                                </button>

                                <button
                                  className="secondary-button"
                                  onClick={() =>
                                    handleRegenerateToken(assignmentId)
                                  }
                                  title="Regenerate tracking URL"
                                  disabled={isRegenerating}
                                >
                                  <RefreshCw
                                    size={15}
                                    className={isRegenerating ? 'spin' : ''}
                                  />
                                </button>

                              </div>
                            ) : (
                              <div className="tracking-actions">

                                <span className="tracking-unavailable">
                                  Token unavailable
                                </span>

                                <button
                                  className="secondary-button"
                                  onClick={() =>
                                    handleRegenerateToken(assignmentId)
                                  }
                                  disabled={isRegenerating}
                                >
                                  <RefreshCw
                                    size={15}
                                    className={isRegenerating ? 'spin' : ''}
                                  />

                                  {isRegenerating
                                    ? 'Generating...'
                                    : 'Regenerate URL'}
                                </button>

                              </div>
                            )}
                          </td>

                          <td>
                            <button
                              className="remove-participant-button"
                              title="Remove participant"
                              onClick={() =>
                                handleRemove(
                                  person.participant_id,
                                  assignmentId
                                )
                              }
                              disabled={
                                deletingId === Number(person.participant_id)
                              }
                            >
                              <Trash2 size={16} />

                              {deletingId === Number(person.participant_id)
                                ? 'Removing...'
                                : 'Remove'}
                            </button>
                          </td>

                        </tr>
                      )
                    })}

                    {assignedEmployees.length === 0 && (
                      <tr>
                        <td colSpan="5" className="empty-assigned">
                          No participants assigned yet.
                        </td>
                      </tr>
                    )}
                  </>
                )}

              </tbody>

            </table>

          </div>

          <div className="tracking-note">
            <strong>Important:</strong> Tracking URLs are available
            immediately after assignment or regeneration. Copy and
            save them before leaving or refreshing this page.
          </div>

        </div>

        {/* Assign Participants Modal */}
        {showAssignModal && (
          <div className="modal-overlay">

            <div className="assign-modal">

              <div className="modal-header">
                <div>
                  <h2>Assign Participants</h2>
                  <p>Select employees for this campaign.</p>
                </div>

                <button
                  className="icon-button"
                  onClick={() => {
                    setShowAssignModal(false)
                    setSelectedIds([])
                    setSearch('')
                  }}
                  disabled={isSaving}
                >
                  <X size={20} />
                </button>
              </div>

              <div className="assign-search">
                <Search size={17} />

                <input
                  placeholder="Search employee..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="assign-selection-info">
                <span>{selectedIds.length} selected</span>
                <span>{50 - assignedIds.length} slots available</span>
              </div>

              <div className="assign-employee-list">

                {availableEmployees.map((person) => (
                  <label
                    key={person.id}
                    className="assign-employee-item"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(Number(person.id))}
                      onChange={() => toggleEmployee(person.id)}
                    />

                    <div className="participant-avatar">
                      {(person.employee_name || '?')
                        .charAt(0)
                        .toUpperCase()}
                    </div>

                    <div className="assign-employee-info">
                      <strong>{person.employee_name}</strong>

                      <span>
                        {person.employee_id} · {person.department}
                      </span>
                    </div>

                  </label>
                ))}

                {availableEmployees.length === 0 && (
                  <div className="empty-assignment">
                    No available employees found.
                  </div>
                )}

              </div>

              <div className="modal-actions">

                <button
                  className="secondary-button"
                  onClick={() => {
                    setShowAssignModal(false)
                    setSelectedIds([])
                    setSearch('')
                  }}
                  disabled={isSaving}
                >
                  Cancel
                </button>

                <button
                  className="primary-button"
                  onClick={handleAssign}
                  disabled={selectedIds.length === 0 || isSaving}
                >
                  <Plus size={17} />

                  {isSaving ? 'Assigning...' : 'Assign Selected'}
                </button>

              </div>

            </div>
          </div>
        )}

        {/* Email Preview Modal */}
        {isPreviewOpen && selectedTemplate && (
          <div
            className="modal-overlay"
            onClick={() => setIsPreviewOpen(false)}
          >
            <div
              className="email-preview-modal"
              onClick={(e) => e.stopPropagation()}
            >

              <div className="modal-header">
                <div>
                  <h2>Email Preview</h2>
                  <p>{emailSubject}</p>
                </div>

                <button
                  className="icon-button"
                  onClick={() => setIsPreviewOpen(false)}
                >
                  <X size={20} />
                </button>
              </div>

              <div className="email-preview-content">
                <iframe
                  title="Email template preview"
                  sandbox=""
                  srcDoc={selectedTemplate.body_html || ''}
                />
              </div>

              <div className="modal-actions">
                <button
                  className="secondary-button"
                  onClick={() => setIsPreviewOpen(false)}
                >
                  Close Preview
                </button>
              </div>

            </div>
          </div>
        )}

        {/* Reject Configuration Modal */}
        {showRejectModal && (
          <div
            className="modal-overlay"
            onClick={() => {
              if (!isRejecting) {
                setShowRejectModal(false)
              }
            }}
          >
            <div
              className="reject-email-modal"
              onClick={(e) => e.stopPropagation()}
            >

              <div className="modal-header">
                <div>
                  <h2>Reject Email Configuration</h2>
                  <p>
                    Provide a reason for rejecting this configuration.
                  </p>
                </div>

                <button
                  className="icon-button"
                  onClick={() => setShowRejectModal(false)}
                  disabled={isRejecting}
                >
                  <X size={20} />
                </button>
              </div>

              <label className="rejection-reason-label">
                Rejection Reason

                <textarea
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Explain why this email configuration is rejected..."
                  maxLength={5000}
                  rows={5}
                />

                <small>
                  {rejectionReason.length} / 5000 characters
                </small>
              </label>

              <div className="modal-actions">

                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    setShowRejectModal(false)
                    setRejectionReason('')
                  }}
                  disabled={isRejecting}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="reject-email-button"
                  onClick={handleRejectEmail}
                  disabled={
                    !rejectionReason.trim() ||
                    isRejecting
                  }
                >
                  <ShieldX size={17} />

                  {isRejecting
                    ? 'Rejecting...'
                    : 'Confirm Rejection'}
                </button>

              </div>

            </div>
          </div>
        )}

      </div>
    </AdminLayout>
  )
}