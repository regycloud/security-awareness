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
} from 'lucide-react'

import AdminLayout from '../layouts/AdminLayout'

import {
  getCampaignParticipants,
  assignCampaignParticipants,
  removeCampaignParticipant,
  regenerateTrackingToken,
} from '../services/campaignParticipants'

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

  // Temporary raw tracking tokens
  const [trackingTokens, setTrackingTokens] = useState({})

  const [copiedId, setCopiedId] = useState(null)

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

  useEffect(() => {
    if (campaign) {
      loadAssignedParticipants()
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

      // Capture newly generated tokens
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

      </div>
    </AdminLayout>
  )
}