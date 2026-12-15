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
} from 'lucide-react'

import AdminLayout from '../layouts/AdminLayout'
import {
  getCampaignParticipants,
  assignCampaignParticipants,
  removeCampaignParticipant,
} from '../services/campaignParticipants'

import './CampaignDetails.css'

export default function CampaignDetails({
  admin,
  onLogout,
  campaigns,
  setCampaigns,
  participants,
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

  const campaign = campaigns.find(
    (item) => Number(item.id) === Number(id)
  )

  // Load assigned participants from MySQL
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

  // Normalize assigned participant IDs
  const assignedIds = assignedEmployees.map(
    (person) => Number(person.participant_id)
  )

  // Available employees
  const availableEmployees = participants.filter((person) => {
    const keyword = search.toLowerCase()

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

  // Update campaign participant count in React state
  const updateCampaignCount = (count) => {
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

      await assignCampaignParticipants(
        campaign.id,
        selectedIds
      )

      // Reload assignments from MySQL
      const data = await getCampaignParticipants(campaign.id)

      setAssignedEmployees(data || [])
      updateCampaignCount(data.length)

      setSelectedIds([])
      setSearch('')
      setShowAssignModal(false)

      alert('Participants assigned successfully.')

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

  // Remove participant
  const handleRemove = async (employeeId) => {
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

      // Reload assignments from MySQL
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

  return (
    <AdminLayout admin={admin} onLogout={onLogout}>
      <div className="campaign-details-page">

        {/* Back Button */}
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
              <h1>{campaign.name}</h1>

              <span
                className={`campaign-status ${campaign.status.toLowerCase()}`}
              >
                {campaign.status}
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
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>

                {isLoading ? (
                  <tr>
                    <td colSpan="4" className="empty-assigned">
                      Loading participants...
                    </td>
                  </tr>
                ) : (
                  <>
                    {assignedEmployees.map((person) => (
                      <tr key={person.assignment_id}>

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
                          <button
                            className="remove-participant-button"
                            title="Remove participant"
                            onClick={() =>
                              handleRemove(person.participant_id)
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
                    ))}

                    {assignedEmployees.length === 0 && (
                      <tr>
                        <td colSpan="4" className="empty-assigned">
                          No participants assigned yet.
                        </td>
                      </tr>
                    )}
                  </>
                )}

              </tbody>

            </table>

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
                <span>
                  {selectedIds.length} selected
                </span>

                <span>
                  {50 - assignedIds.length} slots available
                </span>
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
                  disabled={
                    selectedIds.length === 0 || isSaving
                  }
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